from datetime import datetime, timedelta, timezone
import json
from typing import Iterable, Optional

import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import BitacoraAuditoria, Usuario

bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user: Usuario) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id_usuario),
        "email": user.correo,
        "role": user.rol.nombre if user.rol else "Guardaparque",
        "name": user.nombre_completo,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=settings.JWT_EXPIRE_HOURS)).timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token JWT expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token JWT inválido")


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Usuario:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Autenticación requerida")
    payload = decode_access_token(credentials.credentials)
    user = db.query(Usuario).filter(Usuario.id_usuario == int(payload["sub"])).first()
    if not user or not user.activo:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario inactivo o no encontrado")
    return user


def require_roles(allowed_roles: Iterable[str]):
    allowed = set(allowed_roles)

    def _checker(current_user: Usuario = Depends(get_current_user)) -> Usuario:
        role_name = current_user.rol.nombre if current_user.rol else ""
        if role_name not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Acceso denegado. Se requiere rol: {', '.join(sorted(allowed))}",
            )
        return current_user

    return _checker


def log_audit(
    db: Session,
    usuario_id: Optional[int],
    accion: str,
    entidad_afectada: str,
    id_registro_afectado: Optional[int] = None,
    detalle: Optional[dict] = None,
    request: Optional[Request] = None,
) -> None:
    ip = None
    if request and request.client:
        ip = request.client.host
    entry = BitacoraAuditoria(
        id_usuario=usuario_id,
        accion=accion,
        entidad_afectada=entidad_afectada,
        id_registro_afectado=id_registro_afectado,
        detalle_json=json.dumps(detalle, ensure_ascii=False, default=str) if detalle else None,
        ip_origen=ip,
    )
    db.add(entry)
