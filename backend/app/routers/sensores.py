from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Dispositivo, Medicion, Sensor, Usuario
from app.schemas import SENSOR_UNITS, SensorCreate, SensorUpdate
from app.security import get_current_user, log_audit, require_roles

router = APIRouter(prefix="/api/v1/sensores", tags=["Sensores"])


def _serialize_sensor(s: Sensor, latest: Optional[Medicion] = None) -> dict:
    return {
        "id_sensor": s.id_sensor,
        "id_dispositivo": s.id_dispositivo,
        "codigo_nodo": s.dispositivo.codigo_nodo if s.dispositivo else None,
        "dispositivo_nombre": s.dispositivo.nombre if s.dispositivo else None,
        "codigo_sensor": s.codigo_sensor,
        "tipo_sensor": s.tipo_sensor,
        "unidad_medida": s.unidad_medida,
        "rango_min_normal": float(s.rango_min_normal),
        "rango_max_normal": float(s.rango_max_normal),
        "activo": bool(s.activo),
        "ultima_lectura": float(latest.valor) if latest else None,
        "ultima_fecha_utc": latest.fecha_hora_utc.isoformat() + "Z" if latest else None,
        "ultima_es_anomalia_ia": bool(latest.es_anomalia_ia) if latest else False,
        "ultimo_puntaje_anomalia": float(latest.puntaje_anomalia) if latest else 0.0,
    }


@router.get("")
def list_sensores(
    id_departamento: Optional[int] = None,
    id_dispositivo: Optional[int] = None,
    tipo_sensor: Optional[str] = None,
    activo: Optional[bool] = None,
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    query = db.query(Sensor).join(Dispositivo)
    if id_departamento:
        query = query.filter(Dispositivo.id_departamento == id_departamento)
    if id_dispositivo:
        query = query.filter(Sensor.id_dispositivo == id_dispositivo)
    if tipo_sensor:
        query = query.filter(Sensor.tipo_sensor == tipo_sensor)
    if activo is not None:
        query = query.filter(Sensor.activo == activo)

    sensores = query.order_by(Sensor.id_sensor.asc()).all()
    out = []
    for s in sensores:
        latest = (
            db.query(Medicion)
            .filter(Medicion.id_sensor == s.id_sensor)
            .order_by(Medicion.fecha_hora_utc.desc())
            .first()
        )
        out.append(_serialize_sensor(s, latest))
    return out


@router.post("", status_code=status.HTTP_201_CREATED)
def create_sensor(
    payload: SensorCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    if payload.rango_min_normal >= payload.rango_max_normal:
        raise HTTPException(status_code=400, detail="rango_min_normal debe ser menor que rango_max_normal")
    if db.query(Sensor).filter(Sensor.codigo_sensor == payload.codigo_sensor.strip().upper()).first():
        raise HTTPException(status_code=409, detail="El código técnico de sensor ya existe")
    disp = db.query(Dispositivo).filter(Dispositivo.id_dispositivo == payload.id_dispositivo).first()
    if not disp:
        raise HTTPException(status_code=404, detail="Dispositivo padre no encontrado")

    unidad = payload.unidad_medida or SENSOR_UNITS.get(payload.tipo_sensor, "u")
    sensor = Sensor(
        id_dispositivo=payload.id_dispositivo,
        codigo_sensor=payload.codigo_sensor.strip().upper(),
        tipo_sensor=payload.tipo_sensor,
        unidad_medida=unidad,
        rango_min_normal=payload.rango_min_normal,
        rango_max_normal=payload.rango_max_normal,
        activo=payload.activo,
    )
    db.add(sensor)
    db.flush()
    log_audit(
        db,
        current_user.id_usuario,
        "CREAR_SENSOR",
        "sensores",
        sensor.id_sensor,
        {"codigo_sensor": sensor.codigo_sensor, "tipo": sensor.tipo_sensor},
        request,
    )
    db.commit()
    db.refresh(sensor)
    return _serialize_sensor(sensor)


@router.put("/{id_sensor}")
def update_sensor(
    id_sensor: int,
    payload: SensorUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador", "Biologo"])),
):
    sensor = db.query(Sensor).filter(Sensor.id_sensor == id_sensor).first()
    if not sensor:
        raise HTTPException(status_code=404, detail="Sensor no encontrado")
    rmin = payload.rango_min_normal if payload.rango_min_normal is not None else float(sensor.rango_min_normal)
    rmax = payload.rango_max_normal if payload.rango_max_normal is not None else float(sensor.rango_max_normal)
    if rmin >= rmax:
        raise HTTPException(status_code=400, detail="rango_min_normal debe ser menor que rango_max_normal")

    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(sensor, k, v)
    log_audit(db, current_user.id_usuario, "EDITAR_SENSOR", "sensores", sensor.id_sensor, updates, request)
    db.commit()
    db.refresh(sensor)
    return _serialize_sensor(sensor)


@router.patch("/{id_sensor}/toggle")
def toggle_sensor(
    id_sensor: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    sensor = db.query(Sensor).filter(Sensor.id_sensor == id_sensor).first()
    if not sensor:
        raise HTTPException(status_code=404, detail="Sensor no encontrado")
    sensor.activo = not bool(sensor.activo)
    log_audit(
        db,
        current_user.id_usuario,
        "TOGGLE_SENSOR",
        "sensores",
        sensor.id_sensor,
        {"activo": sensor.activo},
        request,
    )
    db.commit()
    return {"id_sensor": sensor.id_sensor, "activo": bool(sensor.activo)}
