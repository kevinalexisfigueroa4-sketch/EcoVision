import asyncio
import json
import logging
import random
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.ai_engine import evaluate_anomaly
from app.config import settings
from app.database import SessionLocal
from app.models import Alerta, Dispositivo, Especie, Medicion, RegistroBiotico, ReglaUmbral, Sensor, utcnow
from app.ws_manager import ws_manager

logger = logging.getLogger("ecovision.iot")


class SimulatorState:
    def __init__(self):
        self.running: bool = settings.SIMULATOR_AUTO_START
        self.interval_seconds: int = settings.SIMULATOR_INTERVAL_SECONDS
        self.last_heartbeat_utc: Optional[datetime] = datetime.now(timezone.utc)
        self.mqtt_connected: bool = False
        self.total_ingested: int = 0
        self._task: Optional[asyncio.Task] = None

    def is_bus_active(self) -> bool:
        if not self.last_heartbeat_utc:
            return False
        delta = (datetime.now(timezone.utc) - self.last_heartbeat_utc).total_seconds()
        return delta < 45.0


simulator_state = SimulatorState()


def _try_publish_mqtt(topic: str, payload: dict) -> bool:
    if not settings.MQTT_ENABLED:
        return False
    try:
        import paho.mqtt.publish as publish

        publish.single(
            topic,
            payload=json.dumps(payload),
            hostname=settings.MQTT_HOST,
            port=settings.MQTT_PORT,
        )
        simulator_state.mqtt_connected = True
        return True
    except Exception as exc:
        simulator_state.mqtt_connected = False
        logger.debug("MQTT broker no disponible localmente (usando ingesta directa): %s", exc)
        return False


async def ingest_measurement(
    db: Session,
    codigo_sensor: str,
    valor: float,
    bateria_pct: Optional[int] = None,
    origen_flujo: str = "MQTT_NodeRED",
) -> dict:
    sensor = db.query(Sensor).filter(Sensor.codigo_sensor == codigo_sensor).first()
    if not sensor:
        raise ValueError(f"Sensor '{codigo_sensor}' no encontrado")

    dispositivo = db.query(Dispositivo).filter(Dispositivo.id_dispositivo == sensor.id_dispositivo).first()
    now = utcnow()

    # Ventana móvil histórica de últimas 30 mediciones del sensor
    recent = (
        db.query(Medicion.valor)
        .filter(Medicion.id_sensor == sensor.id_sensor)
        .order_by(Medicion.fecha_hora_utc.desc())
        .limit(30)
        .all()
    )
    historial = [float(r[0]) for r in recent]

    es_anomalia, puntaje, severidad_ia, motivo_ia, ia_ms = evaluate_anomaly(
        valor=valor,
        historial=historial,
        rango_min=float(sensor.rango_min_normal),
        rango_max=float(sensor.rango_max_normal),
    )

    medicion = Medicion(
        id_sensor=sensor.id_sensor,
        valor=valor,
        es_anomalia_ia=es_anomalia,
        puntaje_anomalia=puntaje,
        origen_flujo=origen_flujo,
        fecha_hora_utc=now,
    )
    db.add(medicion)

    if dispositivo:
        dispositivo.ultima_comunicacion = now
        if dispositivo.estado_conexion != "Inactivo":
            dispositivo.estado_conexion = "En linea"
        if bateria_pct is not None:
            dispositivo.bateria_pct = max(0, min(100, int(bateria_pct)))

    db.flush()

    created_alerts = []
    if es_anomalia:
        nodo_code = dispositivo.codigo_nodo if dispositivo else f"DEV-{sensor.id_dispositivo}"
        estrato_txt = dispositivo.estrato if dispositivo else "General"
        msg_ia = (
            f"Anomalía IA detectada ({sensor.tipo_sensor}: {valor:.2f} {sensor.unidad_medida}) "
            f"en {nodo_code} ({estrato_txt}) — Score IA={puntaje:.2f}"
        )
        alerta_ia = Alerta(
            id_medicion=medicion.id_medicion,
            id_regla=None,
            origen="IA_Anomalia",
            severidad=severidad_ia,
            mensaje=msg_ia[:255],
            estado="Abierta",
            creada_en=now,
        )
        db.add(alerta_ia)
        db.flush()
        created_alerts.append(alerta_ia)

    # Evaluar reglas de umbral activas (RF-24)
    reglas = (
        db.query(ReglaUmbral)
        .filter(ReglaUmbral.id_sensor == sensor.id_sensor, ReglaUmbral.activa == True)
        .all()
    )
    for regla in reglas:
        lim = float(regla.valor_limite)
        triggered = (
            (regla.operador == ">" and valor > lim)
            or (regla.operador == "<" and valor < lim)
            or (regla.operador == "!=" and valor != lim)
        )
        if triggered:
            alerta_regla = Alerta(
                id_medicion=medicion.id_medicion,
                id_regla=regla.id_regla,
                origen="Regla_Umbral",
                severidad=regla.severidad,
                mensaje=f"Regla umbral [{sensor.codigo_sensor}]: {valor:.2f} {sensor.unidad_medida} {regla.operador} {lim:.2f}",
                estado="Abierta",
                creada_en=now,
            )
            db.add(alerta_regla)
            db.flush()
            created_alerts.append(alerta_regla)

    db.commit()
    simulator_state.last_heartbeat_utc = datetime.now(timezone.utc)
    simulator_state.total_ingested += 1

    # Broadcast en vivo vía WebSocket (< 2s RNF-08)
    ws_event = {
        "type": "measurement",
        "data": {
            "id_medicion": medicion.id_medicion,
            "id_sensor": sensor.id_sensor,
            "codigo_sensor": sensor.codigo_sensor,
            "tipo_sensor": sensor.tipo_sensor,
            "unidad_medida": sensor.unidad_medida,
            "id_dispositivo": sensor.id_dispositivo,
            "codigo_nodo": dispositivo.codigo_nodo if dispositivo else "",
            "id_departamento": dispositivo.id_departamento if dispositivo else None,
            "bateria_pct": dispositivo.bateria_pct if dispositivo else 100,
            "valor": float(medicion.valor),
            "es_anomalia_ia": bool(medicion.es_anomalia_ia),
            "puntaje_anomalia": float(medicion.puntaje_anomalia),
            "ia_latency_ms": ia_ms,
            "origen_flujo": medicion.origen_flujo,
            "fecha_hora_utc": medicion.fecha_hora_utc.isoformat() + "Z",
        },
    }
    await ws_manager.broadcast(ws_event)

    for a in created_alerts:
        await ws_manager.broadcast(
            {
                "type": "alert",
                "data": {
                    "id_alerta": a.id_alerta,
                    "id_medicion": a.id_medicion,
                    "origen": a.origen,
                    "severidad": a.severidad,
                    "mensaje": a.mensaje,
                    "estado": a.estado,
                    "codigo_sensor": sensor.codigo_sensor,
                    "codigo_nodo": dispositivo.codigo_nodo if dispositivo else "",
                    "creada_en": a.creada_en.isoformat() + "Z",
                },
            }
        )

    return {
        "id_medicion": medicion.id_medicion,
        "codigo_sensor": sensor.codigo_sensor,
        "valor": float(medicion.valor),
        "es_anomalia_ia": bool(medicion.es_anomalia_ia),
        "puntaje_anomalia": float(medicion.puntaje_anomalia),
        "ia_latency_ms": ia_ms,
        "alertas_generadas": len(created_alerts),
    }


async def run_scenario(db: Session, escenario: str, id_dispositivo: Optional[int] = None) -> dict:
    if escenario == "motosierra":
        sensor = db.query(Sensor).filter(Sensor.tipo_sensor == "Bioacustica").first()
        if not sensor:
            raise ValueError("No hay sensor de Bioacústica configurado")
        _try_publish_mqtt(f"ecovision/colombia/huila/{sensor.id_dispositivo}/telemetry", {"codigo_sensor": sensor.codigo_sensor, "valor": 86.4})
        return await ingest_measurement(db, sensor.codigo_sensor, 86.4, origen_flujo="Simulador_Escenario")

    if escenario == "pico_termico":
        sensor = db.query(Sensor).filter(Sensor.tipo_sensor == "Temperatura").first()
        if not sensor:
            raise ValueError("No hay sensor de Temperatura configurado")
        _try_publish_mqtt(f"ecovision/colombia/huila/{sensor.id_dispositivo}/telemetry", {"codigo_sensor": sensor.codigo_sensor, "valor": 43.2})
        return await ingest_measurement(db, sensor.codigo_sensor, 43.2, origen_flujo="Simulador_Escenario")

    if escenario == "bateria_baja":
        disp = (
            db.query(Dispositivo).filter(Dispositivo.id_dispositivo == id_dispositivo).first()
            if id_dispositivo
            else db.query(Dispositivo).first()
        )
        if not disp:
            raise ValueError("No hay dispositivos disponibles")
        sensor = db.query(Sensor).filter(Sensor.id_dispositivo == disp.id_dispositivo).first()
        disp.bateria_pct = 11
        db.commit()
        if sensor:
            mid = (float(sensor.rango_min_normal) + float(sensor.rango_max_normal)) / 2.0
            res = await ingest_measurement(db, sensor.codigo_sensor, round(mid, 2), bateria_pct=11, origen_flujo="Simulador_Escenario")
            res["bateria_pct"] = 11
            res["codigo_nodo"] = disp.codigo_nodo
            return res
        return {"codigo_nodo": disp.codigo_nodo, "bateria_pct": 11}

    if escenario == "avistamiento_ocelote":
        disp = (
            db.query(Dispositivo).filter(Dispositivo.id_dispositivo == id_dispositivo).first()
            if id_dispositivo
            else db.query(Dispositivo).first()
        )
        esp = db.query(Especie).filter(Especie.nombre_comun.ilike("%Ocelote%")).first() or db.query(Especie).first()
        if not disp or not esp:
            raise ValueError("No hay dispositivos o especies para simular avistamiento")
        reg = RegistroBiotico(
            id_dispositivo=disp.id_dispositivo,
            id_especie=esp.id_especie,
            tipo_evidencia="Imagen",
            ruta_archivo=f"sim_ocelote_{int(datetime.now().timestamp())}.jpg",
            confianza_ia_pct=97.4,
            estado_validacion="Pendiente",
            fecha_hora_utc=utcnow(),
        )
        db.add(reg)
        db.commit()
        await ws_manager.broadcast(
            {
                "type": "biotic_sighting",
                "data": {
                    "id_registro": reg.id_registro,
                    "especie": esp.nombre_comun,
                    "nombre_cientifico": esp.nombre_cientifico,
                    "codigo_nodo": disp.codigo_nodo,
                    "confianza_ia_pct": 97.4,
                    "fecha_hora_utc": reg.fecha_hora_utc.isoformat() + "Z",
                },
            }
        )
        return {"id_registro": reg.id_registro, "especie": esp.nombre_comun, "codigo_nodo": disp.codigo_nodo}

    # normal
    sensor = db.query(Sensor).filter(Sensor.activo == True).first()
    if not sensor:
        raise ValueError("No hay sensores activos")
    mid = (float(sensor.rango_min_normal) + float(sensor.rango_max_normal)) / 2.0
    val = round(mid + random.uniform(-1.0, 1.0), 2)
    return await ingest_measurement(db, sensor.codigo_sensor, val, origen_flujo="Simulador_Escenario")


async def background_simulator_loop():
    """Publica lecturas periódicas cada N segundos emulando estaciones del Huila (RF-10)."""
    while True:
        try:
            await asyncio.sleep(max(5, simulator_state.interval_seconds))
            if not simulator_state.running:
                continue
            db = SessionLocal()
            try:
                sensores = (
                    db.query(Sensor)
                    .join(Dispositivo)
                    .filter(Sensor.activo == True, Dispositivo.estado_conexion != "Inactivo")
                    .all()
                )
                if sensores:
                    s = random.choice(sensores)
                    rmin, rmax = float(s.rango_min_normal), float(s.rango_max_normal)
                    mid = (rmin + rmax) / 2.0
                    spread = max((rmax - rmin) * 0.22, 0.5)
                    # 8% probabilidad de anomalía natural simulada
                    if random.random() < 0.08:
                        val = round(rmax + spread * 1.8, 2)
                    else:
                        val = round(mid + random.uniform(-spread, spread), 2)
                    _try_publish_mqtt(
                        f"ecovision/colombia/huila/{s.id_dispositivo}/telemetry",
                        {"codigo_sensor": s.codigo_sensor, "valor": val},
                    )
                    await ingest_measurement(db, s.codigo_sensor, val, origen_flujo="MQTT_NodeRED")
            finally:
                db.close()
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.warning("Error en ciclo simulador: %s", exc)
