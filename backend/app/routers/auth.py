from datetime import timedelta
import secrets
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Rol, Usuario, utcnow
from app.schemas import (
    ChangePasswordRequest,
    DemoLoginRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from app.security import (
    create_access_token,
    get_current_user,
    hash_password,
    log_audit,
    verify_password,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Autenticación"])


def _serialize_user(user: Usuario) -> dict:
    return {
        "id_usuario": user.id_usuario,
        "nombre_completo": user.nombre_completo,
        "correo": user.correo,
        "rol": user.rol.nombre if user.rol else "Guardaparque",
        "id_rol": user.id_rol,
        "acepto_terminos": bool(user.acepto_terminos),
        "fecha_aceptacion_terminos": (
            user.fecha_aceptacion_terminos.isoformat() + "Z" if user.fecha_aceptacion_terminos else None
        ),
        "activo": bool(user.activo),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    if not payload.acepto_terminos:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Debe leer y aceptar los Términos y Condiciones (Ley 1581 de 2012)",
        )
    existing = db.query(Usuario).filter(Usuario.correo == payload.correo.lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="El correo electrónico ya está registrado")

    role_name = payload.rol if payload.rol in ("Biologo", "Guardaparque") else "Biologo"
    rol = db.query(Rol).filter(Rol.nombre == role_name).first()
    if not rol:
        raise HTTPException(status_code=500, detail="Rol no configurado en base de datos")

    now = utcnow()
    user = Usuario(
        id_rol=rol.id_rol,
        nombre_completo=payload.nombre_completo.strip(),
        correo=payload.correo.lower().strip(),
        password_hash=hash_password(payload.password),
        acepto_terminos=True,
        fecha_aceptacion_terminos=now,
        activo=True,
    )
    db.add(user)
    db.flush()
    log_audit(db, user.id_usuario, "REGISTRO_USUARIO", "usuarios", user.id_usuario, {"rol": role_name}, request)
    db.commit()
    db.refresh(user)
    token = create_access_token(user)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(Usuario).filter(Usuario.correo == payload.correo.lower().strip()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales inválidas")
    if not user.activo:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cuenta desactivada por un administrador")
    log_audit(db, user.id_usuario, "LOGIN", "usuarios", user.id_usuario, {"correo": user.correo}, request)
    db.commit()
    token = create_access_token(user)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/demo-login")
def demo_login(payload: DemoLoginRequest, request: Request, db: Session = Depends(get_db)):
    email_map = {
        "Administrador": "admin@ecovision.co",
        "Biologo": "biologo@ecovision.co",
        "Guardaparque": "guardaparque@ecovision.co",
    }
    user = db.query(Usuario).filter(Usuario.correo == email_map[payload.rol]).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario demo no encontrado")
    log_audit(db, user.id_usuario, "DEMO_LOGIN", "usuarios", user.id_usuario, {"rol": payload.rol}, request)
    db.commit()
    token = create_access_token(user)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(Usuario).filter(Usuario.correo == payload.correo.lower().strip()).first()
    if not user:
        raise HTTPException(status_code=404, detail="No existe una cuenta asociada a ese correo")
    token = secrets.token_urlsafe(32)
    user.token_recuperacion = token
    user.expiracion_token = utcnow() + timedelta(minutes=15)
    log_audit(db, user.id_usuario, "SOLICITUD_RECUPERACION", "usuarios", user.id_usuario, None, request)
    db.commit()
    return {
        "message": "Token de recuperación generado (válido por 15 minutos)",
        "reset_token": token,
        "demo_reset_link": f"/reset-password?token={token}",
        "expires_in_minutes": 15,
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(Usuario).filter(Usuario.token_recuperacion == payload.token).first()
    if not user or not user.expiracion_token or user.expiracion_token < utcnow():
        raise HTTPException(status_code=400, detail="Token de recuperación inválido o expirado")
    user.password_hash = hash_password(payload.nueva_password)
    user.token_recuperacion = None
    user.expiracion_token = None
    log_audit(db, user.id_usuario, "RESTABLECER_PASSWORD", "usuarios", user.id_usuario, None, request)
    db.commit()
    return {"message": "Contraseña actualizada correctamente"}


@router.get("/me")
def get_profile(current_user: Usuario = Depends(get_current_user)):
    return _serialize_user(current_user)


@router.put("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    current_user: Usuario = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.password_actual, current_user.password_hash):
        raise HTTPException(status_code=400, detail="La contraseña actual es incorrecta")
    current_user.password_hash = hash_password(payload.nueva_password)
    log_audit(db, current_user.id_usuario, "CAMBIO_PASSWORD", "usuarios", current_user.id_usuario, None, request)
    db.commit()
    return {"message": "Contraseña actualizada exitosamente"}
