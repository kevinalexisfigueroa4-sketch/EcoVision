import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Alerta, Departamento, Dispositivo, Medicion, Reserva, Sensor, Usuario
from app.schemas import ReservaCreate
from app.security import get_current_user, log_audit, require_roles

router = APIRouter(prefix="/api/v1/territorio", tags=["Territorio y Mapa"])


@router.get("/departamentos")
def list_departamentos(db: Session = Depends(get_db), _: Usuario = Depends(get_current_user)):
    deptos = db.query(Departamento).order_by(Departamento.nombre.asc()).all()
    return [
        {
            "id_departamento": d.id_departamento,
            "codigo_dane": d.codigo_dane,
            "nombre": d.nombre,
            "latitud_centro": float(d.latitud_centro),
            "longitud_centro": float(d.longitud_centro),
            "zoom_mapa": d.zoom_mapa,
            "activo": bool(d.activo),
            "estado_etiqueta": "Activo" if d.activo else "Próximamente",
        }
        for d in deptos
    ]


@router.get("/reservas")
def list_reservas(
    id_departamento: Optional[int] = None,
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    q = db.query(Reserva).filter(Reserva.activa == True)
    if id_departamento:
        q = q.filter(Reserva.id_departamento == id_departamento)
    reservas = q.order_by(Reserva.nombre.asc()).all()
    out = []
    for r in reservas:
        geojson = None
        if r.poligono_geojson:
            try:
                geojson = json.loads(r.poligono_geojson)
            except Exception:
                geojson = None
        out.append(
            {
                "id_reserva": r.id_reserva,
                "id_departamento": r.id_departamento,
                "nombre": r.nombre,
                "tipo_ecosistema": r.tipo_ecosistema,
                "area_hectareas": float(r.area_hectareas),
                "poligono_geojson": geojson,
                "activa": bool(r.activa),
            }
        )
    return out


@router.post("/reservas", status_code=status.HTTP_201_CREATED)
def create_reserva(
    payload: ReservaCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    depto = db.query(Departamento).filter(Departamento.id_departamento == payload.id_departamento).first()
    if not depto:
        raise HTTPException(status_code=404, detail="Departamento no encontrado")
    res = Reserva(
        id_departamento=payload.id_departamento,
        nombre=payload.nombre.strip(),
        tipo_ecosistema=payload.tipo_ecosistema.strip(),
        area_hectareas=payload.area_hectareas,
        poligono_geojson=payload.poligono_geojson,
        activa=True,
    )
    db.add(res)
    db.flush()
    log_audit(db, current_user.id_usuario, "CREAR_RESERVA", "reservas", res.id_reserva, {"nombre": res.nombre}, request)
    db.commit()
    db.refresh(res)
    return {"id_reserva": res.id_reserva, "nombre": res.nombre}


@router.get("/mapa-resumen")
def mapa_resumen(
    id_departamento: Optional[int] = None,
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    if not id_departamento:
        huila = db.query(Departamento).filter(Departamento.codigo_dane == "41").first()
        id_departamento = huila.id_departamento if huila else 1

    depto = db.query(Departamento).filter(Departamento.id_departamento == id_departamento).first()
    if not depto:
        raise HTTPException(status_code=404, detail="Departamento no encontrado")

    dispositivos = db.query(Dispositivo).filter(Dispositivo.id_departamento == id_departamento).all()
    reservas = db.query(Reserva).filter(Reserva.id_departamento == id_departamento, Reserva.activa == True).all()

    disp_ids = [d.id_dispositivo for d in dispositivos]
    sensores = db.query(Sensor).filter(Sensor.id_dispositivo.in_(disp_ids)).all() if disp_ids else []
    sensor_ids = [s.id_sensor for s in sensores]

    # Última medición por sensor
    latest_by_sensor = {}
    for s in sensores:
        m = (
            db.query(Medicion)
            .filter(Medicion.id_sensor == s.id_sensor)
            .order_by(Medicion.fecha_hora_utc.desc())
            .first()
        )
        if m:
            latest_by_sensor[s.id_sensor] = m

    # Alertas activas del departamento
    open_alerts = (
        db.query(Alerta)
        .join(Medicion, Alerta.id_medicion == Medicion.id_medicion)
        .filter(Medicion.id_sensor.in_(sensor_ids), Alerta.estado != "Resuelta")
        .order_by(Alerta.creada_en.desc())
        .all()
        if sensor_ids
        else []
    )
    alerts_by_device = {}
    sensor_to_device = {s.id_sensor: s.id_dispositivo for s in sensores}
    for a in open_alerts:
        d_id = sensor_to_device.get(a.medicion.id_sensor)
        if d_id:
            alerts_by_device.setdefault(d_id, []).append(a)

    markers = []
    for d in dispositivos:
        d_sens = [s for s in sensores if s.id_dispositivo == d.id_dispositivo]
        d_alerts = alerts_by_device.get(d.id_dispositivo, [])
        has_critical = any(a.severidad == "Critica" for a in d_alerts)
        has_warning = any(a.severidad == "Advertencia" for a in d_alerts) or d.bateria_pct < 20
        if d.estado_conexion == "Inactivo":
            status_color = "inactive"
        elif has_critical:
            status_color = "critical"
        elif has_warning or d.estado_conexion == "Desconectado":
            status_color = "warning"
        else:
            status_color = "normal"

        readings = []
        for s in d_sens:
            m = latest_by_sensor.get(s.id_sensor)
            readings.append(
                {
                    "id_sensor": s.id_sensor,
                    "codigo_sensor": s.codigo_sensor,
                    "tipo_sensor": s.tipo_sensor,
                    "unidad_medida": s.unidad_medida,
                    "valor": float(m.valor) if m else None,
                    "es_anomalia_ia": bool(m.es_anomalia_ia) if m else False,
                    "fecha_hora_utc": m.fecha_hora_utc.isoformat() + "Z" if m else None,
                }
            )
        markers.append(
            {
                "id_dispositivo": d.id_dispositivo,
                "codigo_nodo": d.codigo_nodo,
                "nombre": d.nombre,
                "reserva": d.reserva.nombre if d.reserva else "Sin reserva",
                "estrato": d.estrato,
                "latitud": float(d.latitud),
                "longitud": float(d.longitud),
                "bateria_pct": d.bateria_pct,
                "estado_conexion": d.estado_conexion,
                "status_color": status_color,
                "alertas_activas": len(d_alerts),
                "ultima_comunicacion": d.ultima_comunicacion.isoformat() + "Z" if d.ultima_comunicacion else None,
                "lecturas": readings,
            }
        )

    reservas_out = []
    for r in reservas:
        geojson = None
        if r.poligono_geojson:
            try:
                geojson = json.loads(r.poligono_geojson)
            except Exception:
                geojson = None
        reservas_out.append(
            {
                "id_reserva": r.id_reserva,
                "nombre": r.nombre,
                "tipo_ecosistema": r.tipo_ecosistema,
                "area_hectareas": float(r.area_hectareas),
                "poligono_geojson": geojson,
            }
        )

    anomalias_ia_count = sum(1 for a in open_alerts if a.origen == "IA_Anomalia")
    return {
        "departamento": {
            "id_departamento": depto.id_departamento,
            "codigo_dane": depto.codigo_dane,
            "nombre": depto.nombre,
            "latitud_centro": float(depto.latitud_centro),
            "longitud_centro": float(depto.longitud_centro),
            "zoom_mapa": depto.zoom_mapa,
            "activo": bool(depto.activo),
        },
        "kpis": {
            "dispositivos_totales": len(dispositivos),
            "dispositivos_en_linea": sum(1 for d in dispositivos if d.estado_conexion == "En linea"),
            "sensores_activos": sum(1 for s in sensores if s.activo),
            "alertas_activas": len(open_alerts),
            "anomalias_ia_activas": anomalias_ia_count,
        },
        "reservas": reservas_out,
        "dispositivos": markers,
        "feed_alertas": [
            {
                "id_alerta": a.id_alerta,
                "origen": a.origen,
                "severidad": a.severidad,
                "mensaje": a.mensaje,
                "estado": a.estado,
                "creada_en": a.creada_en.isoformat() + "Z",
            }
            for a in open_alerts[:12]
        ],
    }
