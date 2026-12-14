import csv
import io
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from sqlalchemy.orm import Session

from app.ai_engine import calculate_shannon_index
from app.database import get_db
from app.models import Dispositivo, Especie, Medicion, RegistroBiotico, Sensor, Usuario, utcnow
from app.schemas import EspecieCreate, ValidarRegistroBioticoRequest
from app.security import get_current_user, log_audit, require_roles

router = APIRouter(prefix="/api/v1/mediciones", tags=["Mediciones y Biodiversidad"])


def _apply_filters(query, id_departamento, id_dispositivo, id_sensor, solo_anomalias, rango_horas):
    if id_departamento:
        query = query.filter(Dispositivo.id_departamento == id_departamento)
    if id_dispositivo:
        query = query.filter(Sensor.id_dispositivo == id_dispositivo)
    if id_sensor:
        query = query.filter(Medicion.id_sensor == id_sensor)
    if solo_anomalias:
        query = query.filter(Medicion.es_anomalia_ia == True)
    if rango_horas:
        since = utcnow() - timedelta(hours=rango_horas)
        query = query.filter(Medicion.fecha_hora_utc >= since)
    return query


@router.get("")
def list_mediciones(
    id_departamento: Optional[int] = None,
    id_dispositivo: Optional[int] = None,
    id_sensor: Optional[int] = None,
    solo_anomalias: bool = False,
    rango_horas: Optional[int] = Query(default=None, ge=1, le=720),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=500),
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    q = db.query(Medicion, Sensor, Dispositivo).join(Sensor, Medicion.id_sensor == Sensor.id_sensor).join(
        Dispositivo, Sensor.id_dispositivo == Dispositivo.id_dispositivo
    )
    q = _apply_filters(q, id_departamento, id_dispositivo, id_sensor, solo_anomalias, rango_horas)
    total = q.count()
    rows = (
        q.order_by(Medicion.fecha_hora_utc.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    items = [
        {
            "id_medicion": m.id_medicion,
            "id_sensor": s.id_sensor,
            "codigo_sensor": s.codigo_sensor,
            "tipo_sensor": s.tipo_sensor,
            "unidad_medida": s.unidad_medida,
            "id_dispositivo": d.id_dispositivo,
            "codigo_nodo": d.codigo_nodo,
            "dispositivo_nombre": d.nombre,
            "estrato": d.estrato,
            "valor": float(m.valor),
            "es_anomalia_ia": bool(m.es_anomalia_ia),
            "puntaje_anomalia": float(m.puntaje_anomalia),
            "origen_flujo": m.origen_flujo,
            "fecha_hora_utc": m.fecha_hora_utc.isoformat() + "Z",
        }
        for m, s, d in rows
    ]
    return {"total": total, "page": page, "page_size": page_size, "items": items}


@router.get("/comparar")
def compare_sensors(
    sensor_ids: str = Query(..., description="IDs de sensores separados por coma (máx 4)"),
    rango_horas: int = Query(default=24, ge=1, le=720),
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    try:
        ids = [int(x.strip()) for x in sensor_ids.split(",") if x.strip()][:4]
    except ValueError:
        raise HTTPException(status_code=400, detail="sensor_ids inválidos")
    if not ids:
        return {"series": []}

    since = utcnow() - timedelta(hours=rango_horas)
    series = []
    for sid in ids:
        s = db.query(Sensor).filter(Sensor.id_sensor == sid).first()
        if not s:
            continue
        meds = (
            db.query(Medicion)
            .filter(Medicion.id_sensor == sid, Medicion.fecha_hora_utc >= since)
            .order_by(Medicion.fecha_hora_utc.asc())
            .limit(300)
            .all()
        )
        series.append(
            {
                "id_sensor": s.id_sensor,
                "codigo_sensor": s.codigo_sensor,
                "tipo_sensor": s.tipo_sensor,
                "unidad_medida": s.unidad_medida,
                "estrato": s.dispositivo.estrato if s.dispositivo else "",
                "puntos": [
                    {
                        "valor": float(m.valor),
                        "es_anomalia_ia": bool(m.es_anomalia_ia),
                        "puntaje_anomalia": float(m.puntaje_anomalia),
                        "fecha_hora_utc": m.fecha_hora_utc.isoformat() + "Z",
                    }
                    for m in meds
                ],
            }
        )
    return {"series": series}


@router.get("/biodiversidad/indices")
def get_biodiversity_indices(
    id_departamento: Optional[int] = None,
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    q = db.query(RegistroBiotico, Especie, Dispositivo).join(
        Especie, RegistroBiotico.id_especie == Especie.id_especie
    ).join(Dispositivo, RegistroBiotico.id_dispositivo == Dispositivo.id_dispositivo)
    if id_departamento:
        q = q.filter(Dispositivo.id_departamento == id_departamento)
    rows = q.filter(RegistroBiotico.estado_validacion != "Rechazado").all()

    counts = {}
    by_species = []
    for reg, esp, _ in rows:
        counts[esp.nombre_comun] = counts.get(esp.nombre_comun, 0) + 1

    indices = calculate_shannon_index(counts)
    for name, cnt in sorted(counts.items(), key=lambda x: -x[1]):
        by_species.append({"especie": name, "conteo": cnt})
    indices["distribucion_especies"] = by_species
    return indices


@router.get("/bioticos")
def list_registros_bioticos(
    id_departamento: Optional[int] = None,
    estado_validacion: Optional[str] = None,
    db: Session = Depends(get_db),
    _: Usuario = Depends(get_current_user),
):
    q = (
        db.query(RegistroBiotico, Especie, Dispositivo)
        .join(Especie, RegistroBiotico.id_especie == Especie.id_especie)
        .join(Dispositivo, RegistroBiotico.id_dispositivo == Dispositivo.id_dispositivo)
    )
    if id_departamento:
        q = q.filter(Dispositivo.id_departamento == id_departamento)
    if estado_validacion:
        q = q.filter(RegistroBiotico.estado_validacion == estado_validacion)
    rows = q.order_by(RegistroBiotico.fecha_hora_utc.desc()).limit(200).all()
    return [
        {
            "id_registro": r.id_registro,
            "id_dispositivo": d.id_dispositivo,
            "codigo_nodo": d.codigo_nodo,
            "dispositivo_nombre": d.nombre,
            "id_especie": e.id_especie,
            "nombre_cientifico": e.nombre_cientifico,
            "nombre_comun": e.nombre_comun,
            "grupo_biologico": e.grupo_biologico,
            "estado_conservacion": e.estado_conservacion,
            "tipo_evidencia": r.tipo_evidencia,
            "ruta_archivo": r.ruta_archivo,
            "confianza_ia_pct": float(r.confianza_ia_pct),
            "estado_validacion": r.estado_validacion,
            "validado_por": r.validador.nombre_completo if r.validador else None,
            "fecha_hora_utc": r.fecha_hora_utc.isoformat() + "Z",
        }
        for r, e, d in rows
    ]


@router.patch("/bioticos/{id_registro}/validar")
def validate_registro_biotico(
    id_registro: int,
    payload: ValidarRegistroBioticoRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador", "Biologo"])),
):
    reg = db.query(RegistroBiotico).filter(RegistroBiotico.id_registro == id_registro).first()
    if not reg:
        raise HTTPException(status_code=404, detail="Registro biótico no encontrado")
    if payload.id_especie:
        esp = db.query(Especie).filter(Especie.id_especie == payload.id_especie).first()
        if not esp:
            raise HTTPException(status_code=404, detail="Especie no encontrada")
        reg.id_especie = payload.id_especie
    reg.estado_validacion = payload.estado_validacion
    reg.validado_por = current_user.id_usuario
    log_audit(
        db,
        current_user.id_usuario,
        "VALIDAR_REGISTRO_BIOTICO",
        "registros_bioticos",
        reg.id_registro,
        {"estado": reg.estado_validacion, "id_especie": reg.id_especie},
        request,
    )
    db.commit()
    return {"id_registro": reg.id_registro, "estado_validacion": reg.estado_validacion}


@router.get("/especies")
def list_especies(db: Session = Depends(get_db), _: Usuario = Depends(get_current_user)):
    items = db.query(Especie).order_by(Especie.nombre_comun.asc()).all()
    return [
        {
            "id_especie": e.id_especie,
            "nombre_cientifico": e.nombre_cientifico,
            "nombre_comun": e.nombre_comun,
            "grupo_biologico": e.grupo_biologico,
            "estado_conservacion": e.estado_conservacion,
        }
        for e in items
    ]


@router.post("/especies", status_code=status.HTTP_201_CREATED)
def create_especie(
    payload: EspecieCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador", "Biologo"])),
):
    if db.query(Especie).filter(Especie.nombre_cientifico == payload.nombre_cientifico.strip()).first():
        raise HTTPException(status_code=409, detail="La especie (nombre científico) ya existe")
    esp = Especie(
        nombre_cientifico=payload.nombre_cientifico.strip(),
        nombre_comun=payload.nombre_comun.strip(),
        grupo_biologico=payload.grupo_biologico,
        estado_conservacion=payload.estado_conservacion.strip().upper(),
    )
    db.add(esp)
    db.flush()
    log_audit(db, current_user.id_usuario, "CREAR_ESPECIE", "especies", esp.id_especie, {"nombre": esp.nombre_cientifico}, request)
    db.commit()
    db.refresh(esp)
    return {
        "id_especie": esp.id_especie,
        "nombre_cientifico": esp.nombre_cientifico,
        "nombre_comun": esp.nombre_comun,
        "grupo_biologico": esp.grupo_biologico,
        "estado_conservacion": esp.estado_conservacion,
    }


@router.get("/export/csv")
def export_csv(
    id_departamento: Optional[int] = None,
    id_dispositivo: Optional[int] = None,
    id_sensor: Optional[int] = None,
    solo_anomalias: bool = False,
    rango_horas: Optional[int] = None,
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador", "Biologo"])),
):
    q = db.query(Medicion, Sensor, Dispositivo).join(Sensor, Medicion.id_sensor == Sensor.id_sensor).join(
        Dispositivo, Sensor.id_dispositivo == Dispositivo.id_dispositivo
    )
    q = _apply_filters(q, id_departamento, id_dispositivo, id_sensor, solo_anomalias, rango_horas)
    rows = q.order_by(Medicion.fecha_hora_utc.desc()).limit(5000).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "ID Medicion",
            "Dispositivo",
            "Sensor",
            "Tipo",
            "Valor",
            "Unidad",
            "Anomalia IA",
            "Puntaje IA",
            "Origen",
            "Fecha UTC",
        ]
    )
    for m, s, d in rows:
        writer.writerow(
            [
                m.id_medicion,
                d.codigo_nodo,
                s.codigo_sensor,
                s.tipo_sensor,
                float(m.valor),
                s.unidad_medida,
                "SI" if m.es_anomalia_ia else "NO",
                float(m.puntaje_anomalia),
                m.origen_flujo,
                m.fecha_hora_utc.isoformat() + "Z",
            ]
        )
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=ecovision_mediciones.csv"},
    )


@router.get("/export/pdf")
def export_pdf(
    id_departamento: Optional[int] = None,
    id_sensor: Optional[int] = None,
    rango_horas: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador", "Biologo"])),
):
    q = db.query(Medicion, Sensor, Dispositivo).join(Sensor, Medicion.id_sensor == Sensor.id_sensor).join(
        Dispositivo, Sensor.id_dispositivo == Dispositivo.id_dispositivo
    )
    q = _apply_filters(q, id_departamento, None, id_sensor, False, rango_horas)
    rows = q.order_by(Medicion.fecha_hora_utc.desc()).limit(200).all()

    vals = [float(m.valor) for m, _, _ in rows]
    anoms = sum(1 for m, _, _ in rows if m.es_anomalia_ia)

    # Índice Shannon
    bq = db.query(RegistroBiotico, Especie, Dispositivo).join(
        Especie, RegistroBiotico.id_especie == Especie.id_especie
    ).join(Dispositivo, RegistroBiotico.id_dispositivo == Dispositivo.id_dispositivo)
    if id_departamento:
        bq = bq.filter(Dispositivo.id_departamento == id_departamento)
    counts = {}
    for _, esp, _ in bq.all():
        counts[esp.nombre_comun] = counts.get(esp.nombre_comun, 0) + 1
    shannon = calculate_shannon_index(counts)

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    # Encabezado oficial Verde Bosque #065F46 (Manual de Marca EcoVision v1.0)
    c.setFillColorRGB(6 / 255, 95 / 255, 70 / 255)
    c.rect(0, 735, 612, 60, fill=1, stroke=0)
    c.setFillColorRGB(1, 1, 1)
    c.setFont("Helvetica-Bold", 15)
    c.drawString(50, 764, "EcoVision — Reporte Técnico de Monitoreo y Biodiversidad")
    c.setFont("Helvetica", 9.5)
    c.drawString(50, 747, "Plataforma Web IoT de Monitoreo de Biodiversidad y Medio Biótico · Manual de Marca v1.0")

    c.setFillColorRGB(15 / 255, 23 / 255, 42 / 255)
    c.setFont("Helvetica", 10)
    c.drawString(50, 718, f"Generado por: {current_user.nombre_completo} ({current_user.rol.nombre})")
    c.drawString(50, 704, f"Fecha UTC: {datetime.utcnow().isoformat()}Z")

    c.setFillColorRGB(6 / 255, 95 / 255, 70 / 255)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 680, "1. Resumen Estadístico de Mediciones")
    c.setFillColorRGB(15 / 255, 23 / 255, 42 / 255)
    c.setFont("Helvetica", 10)
    c.drawString(60, 662, f"Total registros analizados: {len(rows)}")
    if vals:
        c.drawString(
            60,
            648,
            f"Mínimo: {min(vals):.2f} | Máximo: {max(vals):.2f} | Promedio: {sum(vals)/len(vals):.2f} | Anomalías IA: {anoms}",
        )

    c.setFillColorRGB(6 / 255, 95 / 255, 70 / 255)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 622, "2. Indicadores de Biodiversidad (Índice de Shannon-Wiener)")
    c.setFillColorRGB(15 / 255, 23 / 255, 42 / 255)
    c.setFont("Helvetica", 10)
    c.drawString(
        60,
        604,
        f"Riqueza (S): {shannon['riqueza_especies_s']} | Abundancia (N): {shannon['abundancia_total_n']} | Shannon (H'): {shannon['indice_shannon_h']} | Pielou (J'): {shannon['equitatividad_pielou_j']}",
    )
    c.drawString(60, 590, f"Interpretación: {shannon['interpretacion']}")

    c.setFillColorRGB(6 / 255, 95 / 255, 70 / 255)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 562, "3. Últimas Mediciones Registradas")
    c.setFillColorRGB(15 / 255, 23 / 255, 42 / 255)
    c.setFont("Helvetica", 8.5)
    y = 544
    c.drawString(50, y, "Fecha UTC                 | Nodo        | Sensor      | Valor       | IA")
    y -= 14
    for m, s, d in rows[:30]:
        if y < 60:
            break
        flag = "ANOMALIA" if m.es_anomalia_ia else "Normal"
        line = f"{m.fecha_hora_utc.strftime('%Y-%m-%d %H:%M:%S')} | {d.codigo_nodo:11} | {s.codigo_sensor:11} | {float(m.valor):7.2f} {s.unidad_medida:5} | {flag}"
        c.drawString(50, y, line)
        y -= 13

    c.save()
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=ecovision_reporte_biodiversidad.pdf"},
    )
