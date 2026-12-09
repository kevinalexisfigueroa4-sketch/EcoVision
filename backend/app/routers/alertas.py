from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Alerta, Dispositivo, Medicion, ReglaUmbral, Sensor, Usuario, utcnow
from app.schemas import AlertaEstadoRequest, ReglaUmbralCreate, ReglaUmbralUpdate
from app.security import get_current_user, log_audit, require_roles

router = APIRouter(prefix="/api/v1/alertas", tags=["Alertas y Reglas"])


def _serialize_alert(a: Alerta, m: Medicion, s: Sensor, d: Dispositivo) -> dict:
    return {
        "id_alerta": a.id_alerta,
        "id_medicion": a.id_medicion,
        "id_regla": a.id_regla,
        "origen": a.origen,
        "severidad": a.severidad,
        "mensaje": a.mensaje,
        "estado": a.estado,
        "atendida_por": a.responsable.nombre_completo if a.responsable else None,
        "nota_resolucion": a.nota_resolucion,
        "creada_en": a.creada_en.isoformat() + "Z",
        "resuelta_en": a.resuelta_en.isoformat() + "Z" if a.resuelta_en else None,
        "valor_medicion": float(m.valor),
        "puntaje_anomalia": float(m.puntaje_anomalia),
        "codigo_sensor": s.codigo_sensor,
        "tipo_sensor": s.tipo_sensor,
        "unidad_medida": s.unidad_medida,
        "codigo_nodo": d.codigo_nodo,
        "dispositivo_nombre": d.nombre,
    }


@router.get("")
def list_alertas(
    id_departamento: Optional[int] = None,
    estado: Optional[str] = None,
    severidad: Optional[str] = None,
    origen: Optional[str] = None,
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    q = (
        db.query(Alerta, Medicion, Sensor, Dispositivo)
        .join(Medicion, Alerta.id_medicion == Medicion.id_medicion)
        .join(Sensor, Medicion.id_sensor == Sensor.id_sensor)
        .join(Dispositivo, Sensor.id_dispositivo == Dispositivo.id_dispositivo)
    )
    if id_departamento:
        q = q.filter(Dispositivo.id_departamento == id_departamento)

    all_rows = q.order_by(Alerta.creada_en.desc()).all()
    contadores = {
        "Abierta": sum(1 for a, _, _, _ in all_rows if a.estado == "Abierta"),
        "En Atencion": sum(1 for a, _, _, _ in all_rows if a.estado == "En Atencion"),
        "Resuelta": sum(1 for a, _, _, _ in all_rows if a.estado == "Resuelta"),
        "Total": len(all_rows),
    }

    filtered = []
    for a, m, s, d in all_rows:
        if estado and a.estado != estado:
            continue
        if severidad and a.severidad != severidad:
            continue
        if origen and a.origen != origen:
            continue
        filtered.append(_serialize_alert(a, m, s, d))

    return {"contadores": contadores, "items": filtered[:200]}


@router.patch("/{id_alerta}/estado")
def update_alerta_estado(
    id_alerta: int,
    payload: AlertaEstadoRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador", "Guardaparque", "Biologo"])),
):
    alerta = db.query(Alerta).filter(Alerta.id_alerta == id_alerta).first()
    if not alerta:
        raise HTTPException(status_code=404, detail="Alerta no encontrada")

    alerta.estado = payload.estado
    alerta.atendida_por = current_user.id_usuario
    alerta.nota_resolucion = payload.nota_resolucion.strip()
    if payload.estado == "Resuelta":
        alerta.resuelta_en = utcnow()
    log_audit(
        db,
        current_user.id_usuario,
        "ACTUALIZAR_ESTADO_ALERTA",
        "alertas",
        alerta.id_alerta,
        {"estado": alerta.estado, "nota": alerta.nota_resolucion},
        request,
    )
    db.commit()
    return {
        "id_alerta": alerta.id_alerta,
        "estado": alerta.estado,
        "atendida_por": current_user.nombre_completo,
        "nota_resolucion": alerta.nota_resolucion,
        "resuelta_en": alerta.resuelta_en.isoformat() + "Z" if alerta.resuelta_en else None,
    }


# --- REGLAS DE UMBRAL (RF-24) ---
@router.get("/reglas")
def list_reglas(
    id_departamento: Optional[int] = None,
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    q = (
        db.query(ReglaUmbral, Sensor, Dispositivo)
        .join(Sensor, ReglaUmbral.id_sensor == Sensor.id_sensor)
        .join(Dispositivo, Sensor.id_dispositivo == Dispositivo.id_dispositivo)
    )
    if id_departamento:
        q = q.filter(Dispositivo.id_departamento == id_departamento)
    rows = q.order_by(ReglaUmbral.id_regla.desc()).all()
    return [
        {
            "id_regla": r.id_regla,
            "id_sensor": r.id_sensor,
            "codigo_sensor": s.codigo_sensor,
            "tipo_sensor": s.tipo_sensor,
            "unidad_medida": s.unidad_medida,
            "codigo_nodo": d.codigo_nodo,
            "operador": r.operador,
            "valor_limite": float(r.valor_limite),
            "severidad": r.severidad,
            "activa": bool(r.activa),
        }
        for r, s, d in rows
    ]


@router.post("/reglas", status_code=status.HTTP_201_CREATED)
def create_regla(
    payload: ReglaUmbralCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    sensor = db.query(Sensor).filter(Sensor.id_sensor == payload.id_sensor).first()
    if not sensor:
        raise HTTPException(status_code=404, detail="Sensor no encontrado")
    regla = ReglaUmbral(
        id_sensor=payload.id_sensor,
        operador=payload.operador,
        valor_limite=payload.valor_limite,
        severidad=payload.severidad,
        activa=payload.activa,
    )
    db.add(regla)
    db.flush()
    log_audit(
        db,
        current_user.id_usuario,
        "CREAR_REGLA_UMBRAL",
        "reglas_umbral",
        regla.id_regla,
        {"sensor": sensor.codigo_sensor, "operador": regla.operador, "valor": float(regla.valor_limite)},
        request,
    )
    db.commit()
    db.refresh(regla)
    return {"id_regla": regla.id_regla, "activa": bool(regla.activa)}


@router.put("/reglas/{id_regla}")
def update_regla(
    id_regla: int,
    payload: ReglaUmbralUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    regla = db.query(ReglaUmbral).filter(ReglaUmbral.id_regla == id_regla).first()
    if not regla:
        raise HTTPException(status_code=404, detail="Regla no encontrada")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(regla, k, v)
    log_audit(db, current_user.id_usuario, "EDITAR_REGLA_UMBRAL", "reglas_umbral", regla.id_regla, updates, request)
    db.commit()
    return {"id_regla": regla.id_regla, "activa": bool(regla.activa)}
