from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    Alerta,
    BitacoraAuditoria,
    Dispositivo,
    Medicion,
    RegistroBiotico,
    Rol,
    Sensor,
    Usuario,
)
from app.schemas import UsuarioUpdateAdmin
from app.security import log_audit, require_roles

router = APIRouter(prefix="/api/v1/admin", tags=["Administración y Auditoría"])


@router.get("/roles")
def list_roles(
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador"])),
):
    return [{"id_rol": r.id_rol, "nombre": r.nombre, "descripcion": r.descripcion} for r in db.query(Rol).all()]


@router.get("/usuarios")
def list_usuarios(
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador"])),
):
    users = db.query(Usuario).order_by(Usuario.id_usuario.asc()).all()
    return [
        {
            "id_usuario": u.id_usuario,
            "nombre_completo": u.nombre_completo,
            "correo": u.correo,
            "id_rol": u.id_rol,
            "rol": u.rol.nombre if u.rol else None,
            "acepto_terminos": bool(u.acepto_terminos),
            "fecha_aceptacion_terminos": (
                u.fecha_aceptacion_terminos.isoformat() + "Z" if u.fecha_aceptacion_terminos else None
            ),
            "activo": bool(u.activo),
        }
        for u in users
    ]


@router.patch("/usuarios/{id_usuario}")
def update_usuario_admin(
    id_usuario: int,
    payload: UsuarioUpdateAdmin,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles(["Administrador"])),
):
    user = db.query(Usuario).filter(Usuario.id_usuario == id_usuario).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    updates = payload.model_dump(exclude_unset=True)
    if "id_rol" in updates:
        rol = db.query(Rol).filter(Rol.id_rol == updates["id_rol"]).first()
        if not rol:
            raise HTTPException(status_code=404, detail="Rol no encontrado")
        user.id_rol = rol.id_rol
    if "activo" in updates:
        user.activo = bool(updates["activo"])
    log_audit(db, current_user.id_usuario, "ACTUALIZAR_USUARIO", "usuarios", user.id_usuario, updates, request)
    db.commit()
    return {"id_usuario": user.id_usuario, "id_rol": user.id_rol, "activo": bool(user.activo)}


@router.get("/auditoria")
def list_auditoria(
    limit: int = 100,
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador"])),
):
    rows = db.query(BitacoraAuditoria).order_by(BitacoraAuditoria.fecha_hora_utc.desc()).limit(min(limit, 300)).all()
    return [
        {
            "id_auditoria": a.id_auditoria,
            "usuario": a.usuario.nombre_completo if a.usuario else "Sistema",
            "accion": a.accion,
            "entidad_afectada": a.entidad_afectada,
            "id_registro_afectado": a.id_registro_afectado,
            "detalle_json": a.detalle_json,
            "ip_origen": a.ip_origen,
            "fecha_hora_utc": a.fecha_hora_utc.isoformat() + "Z",
        }
        for a in rows
    ]


@router.get("/kpis")
def executive_kpis(
    db: Session = Depends(get_db),
    _: Usuario = Depends(require_roles(["Administrador"])),
):
    return {
        "total_usuarios": db.query(Usuario).count(),
        "total_dispositivos": db.query(Dispositivo).count(),
        "total_sensores": db.query(Sensor).count(),
        "total_mediciones": db.query(Medicion).count(),
        "anomalias_ia_detectadas": db.query(Medicion).filter(Medicion.es_anomalia_ia == True).count(),
        "alertas_abiertas": db.query(Alerta).filter(Alerta.estado == "Abierta").count(),
        "alertas_en_atencion": db.query(Alerta).filter(Alerta.estado == "En Atencion").count(),
        "alertas_resueltas": db.query(Alerta).filter(Alerta.estado == "Resuelta").count(),
        "registros_bioticos": db.query(RegistroBiotico).count(),
    }
