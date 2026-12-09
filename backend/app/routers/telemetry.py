from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Usuario
from app.schemas import SimulatorConfigRequest, SimulatorScenarioRequest, TelemetryIngestRequest
from app.security import get_current_user, log_audit, require_roles
from app.simulator_service import ingest_measurement, run_scenario, simulator_state

router = APIRouter(prefix="/api/v1/telemetry", tags=["Telemetría IoT y Simulador"])


@router.post("/ingest")
async def telemetry_ingest(payload: TelemetryIngestRequest, db: Session = Depends(get_db)):
    """Endpoint oficial de ingesta desde Node-RED / MQTT (RF-11, RF-18)."""
    try:
        return await ingest_measurement(
            db=db,
            codigo_sensor=payload.codigo_sensor,
            valor=payload.valor,
            bateria_pct=payload.bateria_pct,
            origen_flujo=payload.origen_flujo,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.get("/status")
def telemetry_status(_: Usuario = Depends(get_current_user)):
    """Estado en vivo del bus Node-RED / MQTT y del simulador (RF-13 / HU24)."""
    return {
        "bus_estado": "ACTIVO" if simulator_state.is_bus_active() else "DESCONECTADO",
        "simulator_running": simulator_state.running,
        "interval_seconds": simulator_state.interval_seconds,
        "mqtt_connected": simulator_state.mqtt_connected,
        "total_ingested": simulator_state.total_ingested,
        "last_heartbeat_utc": (
            simulator_state.last_heartbeat_utc.isoformat() if simulator_state.last_heartbeat_utc else None
        ),
    }


@router.post("/simulator/config")
def configure_simulator(
    payload: SimulatorConfigRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    if payload.running is not None:
        simulator_state.running = payload.running
    if payload.interval_seconds is not None:
        simulator_state.interval_seconds = payload.interval_seconds
    log_audit(
        db,
        current_user.id_usuario,
        "CONFIG_SIMULADOR",
        "simulador",
        None,
        {"running": simulator_state.running, "interval_seconds": simulator_state.interval_seconds},
        request,
    )
    db.commit()
    return {
        "simulator_running": simulator_state.running,
        "interval_seconds": simulator_state.interval_seconds,
    }


@router.post("/simulator/inject")
async def manual_inject(
    payload: TelemetryIngestRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    try:
        res = await ingest_measurement(
            db=db,
            codigo_sensor=payload.codigo_sensor,
            valor=payload.valor,
            bateria_pct=payload.bateria_pct,
            origen_flujo="Simulador_Manual",
        )
        log_audit(
            db,
            current_user.id_usuario,
            "INYECTAR_TELEMETRIA",
            "mediciones",
            res["id_medicion"],
            {"sensor": payload.codigo_sensor, "valor": payload.valor},
            request,
        )
        db.commit()
        return res
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/simulator/scenario")
async def trigger_scenario(
    payload: SimulatorScenarioRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    try:
        res = await run_scenario(db, payload.escenario, payload.id_dispositivo)
        log_audit(
            db,
            current_user.id_usuario,
            "EJECUTAR_ESCENARIO_IOT",
            "simulador",
            None,
            {"escenario": payload.escenario},
            request,
        )
        db.commit()
        return res
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
