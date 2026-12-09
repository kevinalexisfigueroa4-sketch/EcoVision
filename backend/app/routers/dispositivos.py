from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Departamento, Dispositivo, Medicion, Reserva, Sensor, Usuario, utcnow
from app.schemas import DispositivoCreate, DispositivoUpdate
from app.security import get_current_user, log_audit, require_roles

router = APIRouter(prefix="/api/v1/dispositivos", tags=["Dispositivos"])


def _serialize_device(d: Dispositivo) -> dict:
    return {
        "id_dispositivo": d.id_dispositivo,
        "id_departamento": d.id_departamento,
        "departamento_nombre": d.departamento.nombre if d.departamento else None,
        "id_reserva": d.id_reserva,
        "reserva_nombre": d.reserva.nombre if d.reserva else "Sin reserva",
        "codigo_nodo": d.codigo_nodo,
        "nombre": d.nombre,
        "estrato": d.estrato,
        "latitud": float(d.latitud),
        "longitud": float(d.longitud),
        "bateria_pct": d.bateria_pct,
        "estado_conexion": d.estado_conexion,
        "ultima_comunicacion": d.ultima_comunicacion.isoformat() + "Z" if d.ultima_comunicacion else None,
        "total_sensores": len(d.sensores) if d.sensores else 0,
    }


@router.get("")
def list_dispositivos(
    id_departamento: Optional[int] = None,
    q: Optional[str] = None,
    estado: Optional[str] = None,
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    query = db.query(Dispositivo)
    if id_departamento:
        query = query.filter(Dispositivo.id_departamento == id_departamento)
    if estado:
        query = query.filter(Dispositivo.estado_conexion == estado)
    if q:
        like = f"%{q.strip()}%"
        query = query.filter((Dispositivo.codigo_nodo.ilike(like)) | (Dispositivo.nombre.ilike(like)))
    items = query.order_by(Dispositivo.id_dispositivo.asc()).all()
    return [_serialize_device(d) for d in items]


@router.get("/{id_dispositivo}")
def get_dispositivo_detail(
    id_dispositivo: int,
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    d = db.query(Dispositivo).filter(Dispositivo.id_dispositivo == id_dispositivo).first()
    if not d:
        raise HTTPException(status_code=404, detail="Dispositivo no encontrado")
    data = _serialize_device(d)
    sensores_out = []
    for s in d.sensores:
        latest = (
            db.query(Medicion)
            .filter(Medicion.id_sensor == s.id_sensor)
            .order_by(Medicion.fecha_hora_utc.desc())
            .limit(12)
            .all()
        )
        sensores_out.append(
            {
                "id_sensor": s.id_sensor,
                "codigo_sensor": s.codigo_sensor,
                "tipo_sensor": s.tipo_sensor,
                "unidad_medida": s.unidad_medida,
                "rango_min_normal": float(s.rango_min_normal),
                "rango_max_normal": float(s.rango_max_normal),
                "activo": bool(s.activo),
                "recientes": [
                    {
                        "valor": float(m.valor),
                        "es_anomalia_ia": bool(m.es_anomalia_ia),
                        "fecha_hora_utc": m.fecha_hora_utc.isoformat() + "Z",
                    }
                    for m in reversed(latest)
                ],
            }
        )
    data["sensores"] = sensores_out
    return data


@router.post("", status_code=status.HTTP_201_CREATED)
def create_dispositivo(
    payload: DispositivoCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    if db.query(Dispositivo).filter(Dispositivo.codigo_nodo == payload.codigo_nodo.strip()).first():
        raise HTTPException(status_code=409, detail="El código de nodo ya existe")
    depto = db.query(Departamento).filter(Departamento.id_departamento == payload.id_departamento).first()
    if not depto:
        raise HTTPException(status_code=404, detail="Departamento no encontrado")
    if payload.id_reserva:
        res = db.query(Reserva).filter(Reserva.id_reserva == payload.id_reserva).first()
        if not res:
            raise HTTPException(status_code=404, detail="Reserva no encontrada")

    disp = Dispositivo(
        id_departamento=payload.id_departamento,
        id_reserva=payload.id_reserva,
        codigo_nodo=payload.codigo_nodo.strip().upper(),
        nombre=payload.nombre.strip(),
        estrato=payload.estrato,
        latitud=payload.latitud,
        longitud=payload.longitud,
        bateria_pct=payload.bateria_pct,
        estado_conexion="En linea",
        ultima_comunicacion=utcnow(),
    )
    db.add(disp)
    db.flush()
    log_audit(
        db,
        current_user.id_usuario,
        "CREAR_DISPOSITIVO",
        "dispositivos",
        disp.id_dispositivo,
        {"codigo_nodo": disp.codigo_nodo},
        request,
    )
    db.commit()
    db.refresh(disp)
    return _serialize_device(disp)


@router.put("/{id_dispositivo}")
def update_dispositivo(
    id_dispositivo: int,
    payload: DispositivoUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    disp = db.query(Dispositivo).filter(Dispositivo.id_dispositivo == id_dispositivo).first()
    if not disp:
        raise HTTPException(status_code=404, detail="Dispositivo no encontrado")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(disp, k, v)
    log_audit(db, current_user.id_usuario, "EDITAR_DISPOSITIVO", "dispositivos", disp.id_dispositivo, updates, request)
    db.commit()
    db.refresh(disp)
    return _serialize_device(disp)


@router.delete("/{id_dispositivo}")
def deactivate_dispositivo(
    id_dispositivo: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    """Borrado lógico (Inactivo) para preservar integridad científica histórica (RNF-16 / HU32)."""
    disp = db.query(Dispositivo).filter(Dispositivo.id_dispositivo == id_dispositivo).first()
    if not disp:
        raise HTTPException(status_code=404, detail="Dispositivo no encontrado")
    disp.estado_conexion = "Inactivo"
    log_audit(
        db,
        current_user.id_usuario,
        "BAJA_LOGICA_DISPOSITIVO",
        "dispositivos",
        disp.id_dispositivo,
        {"codigo_nodo": disp.codigo_nodo},
        request,
    )
    db.commit()
    return {"message": "Dispositivo marcado como Inactivo (historial preservado)", "id_dispositivo": id_dispositivo}
