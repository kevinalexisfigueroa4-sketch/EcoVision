import asyncio
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers import admin, alertas, auth, dispositivos, mediciones, sensores, telemetry, territorio
from app.seed import ensure_seed_data
from app.simulator_service import background_simulator_loop, simulator_state
from app.ws_manager import ws_manager

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("ecovision.api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_seed_data(db)
    finally:
        db.close()
    simulator_state._task = asyncio.create_task(background_simulator_loop())
    logger.info("EcoVision API iniciada correctamente (MySQL + IA + Simulador IoT)")
    yield
    if simulator_state._task:
        simulator_state._task.cancel()
        try:
            await simulator_state._task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title="EcoVision API — Monitoreo IoT de Biodiversidad y Medio Biótico",
    description=(
        "API REST y WebSocket de EcoVision (Colombia / Piloto Huila). "
        "Incluye Autenticación JWT + RBAC, Catálogo 32 Departamentos + Bogotá D.C., "
        "CRUD Dispositivos/Sensores, Ingesta MQTT/Node-RED, Motor IA de Anomalías (Z-Score/MAD), "
        "Índice de Shannon-Wiener y Exportación CSV/PDF."
    ),
    version="3.0.0",
    lifespan=lifespan,
)

origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(territorio.router)
app.include_router(dispositivos.router)
app.include_router(sensores.router)
app.include_router(mediciones.router)
app.include_router(alertas.router)
app.include_router(telemetry.router)
app.include_router(admin.router)


@app.get("/api/v1/health", tags=["Sistema"])
def health():
    return {"status": "ok", "service": "EcoVision API", "version": "3.0.0"}


@app.websocket("/ws/live")
async def websocket_live(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)
