from datetime import datetime, timezone
from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    DECIMAL,
    Enum,
    ForeignKey,
    Integer,
    SmallInteger,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Rol(Base):
    __tablename__ = "roles"

    id_rol = Column(Integer, primary_key=True, autoincrement=True)
    nombre = Column(String(30), nullable=False, unique=True)
    descripcion = Column(String(150), nullable=False)

    usuarios = relationship("Usuario", back_populates="rol")


class Usuario(Base):
    __tablename__ = "usuarios"

    id_usuario = Column(Integer, primary_key=True, autoincrement=True)
    id_rol = Column(Integer, ForeignKey("roles.id_rol"), nullable=False)
    nombre_completo = Column(String(100), nullable=False)
    correo = Column(String(120), nullable=False, unique=True)
    password_hash = Column(String(255), nullable=False)
    acepto_terminos = Column(Boolean, nullable=False, default=False)
    fecha_aceptacion_terminos = Column(DateTime, nullable=True)
    token_recuperacion = Column(String(255), nullable=True)
    expiracion_token = Column(DateTime, nullable=True)
    activo = Column(Boolean, nullable=False, default=True)

    rol = relationship("Rol", back_populates="usuarios")


class BitacoraAuditoria(Base):
    __tablename__ = "bitacora_auditoria"

    id_auditoria = Column(BigInteger, primary_key=True, autoincrement=True)
    id_usuario = Column(Integer, ForeignKey("usuarios.id_usuario"), nullable=True)
    accion = Column(String(60), nullable=False)
    entidad_afectada = Column(String(50), nullable=False)
    id_registro_afectado = Column(BigInteger, nullable=True)
    detalle_json = Column(Text, nullable=True)
    ip_origen = Column(String(45), nullable=True)
    fecha_hora_utc = Column(DateTime, nullable=False, default=utcnow)

    usuario = relationship("Usuario")


class Departamento(Base):
    __tablename__ = "departamentos"

    id_departamento = Column(Integer, primary_key=True, autoincrement=True)
    codigo_dane = Column(String(5), nullable=False, unique=True)
    nombre = Column(String(60), nullable=False, unique=True)
    latitud_centro = Column(DECIMAL(10, 7), nullable=False)
    longitud_centro = Column(DECIMAL(10, 7), nullable=False)
    zoom_mapa = Column(SmallInteger, nullable=False, default=8)
    activo = Column(Boolean, nullable=False, default=False)

    reservas = relationship("Reserva", back_populates="departamento")
    dispositivos = relationship("Dispositivo", back_populates="departamento")


class Reserva(Base):
    __tablename__ = "reservas"

    id_reserva = Column(Integer, primary_key=True, autoincrement=True)
    id_departamento = Column(Integer, ForeignKey("departamentos.id_departamento"), nullable=False)
    nombre = Column(String(100), nullable=False)
    tipo_ecosistema = Column(String(80), nullable=False)
    area_hectareas = Column(DECIMAL(10, 2), nullable=False, default=0)
    poligono_geojson = Column(Text, nullable=True)
    activa = Column(Boolean, nullable=False, default=True)

    departamento = relationship("Departamento", back_populates="reservas")
    dispositivos = relationship("Dispositivo", back_populates="reserva")


class Dispositivo(Base):
    __tablename__ = "dispositivos"

    id_dispositivo = Column(Integer, primary_key=True, autoincrement=True)
    id_departamento = Column(Integer, ForeignKey("departamentos.id_departamento"), nullable=False)
    id_reserva = Column(Integer, ForeignKey("reservas.id_reserva"), nullable=True)
    codigo_nodo = Column(String(30), nullable=False, unique=True)
    nombre = Column(String(80), nullable=False)
    estrato = Column(
        Enum("Dosel", "Sotobosque", "Suelo", "Ribera", "Abierto", name="estrato_enum"),
        nullable=False,
        default="Sotobosque",
    )
    latitud = Column(DECIMAL(10, 7), nullable=False)
    longitud = Column(DECIMAL(10, 7), nullable=False)
    bateria_pct = Column(SmallInteger, nullable=False, default=100)
    estado_conexion = Column(
        Enum("En linea", "Desconectado", "Inactivo", name="estado_conexion_enum"),
        nullable=False,
        default="En linea",
    )
    ultima_comunicacion = Column(DateTime, nullable=True, default=utcnow)

    departamento = relationship("Departamento", back_populates="dispositivos")
    reserva = relationship("Reserva", back_populates="dispositivos")
    sensores = relationship("Sensor", back_populates="dispositivo")


class Sensor(Base):
    __tablename__ = "sensores"

    id_sensor = Column(Integer, primary_key=True, autoincrement=True)
    id_dispositivo = Column(Integer, ForeignKey("dispositivos.id_dispositivo"), nullable=False)
    codigo_sensor = Column(String(30), nullable=False, unique=True)
    tipo_sensor = Column(
        Enum(
            "Temperatura",
            "Humedad_Relativa",
            "Bioacustica",
            "Camara_Trampa",
            "Radiacion_PAR",
            "Humedad_Suelo",
            name="tipo_sensor_enum",
        ),
        nullable=False,
    )
    unidad_medida = Column(String(20), nullable=False)
    rango_min_normal = Column(DECIMAL(10, 2), nullable=False)
    rango_max_normal = Column(DECIMAL(10, 2), nullable=False)
    activo = Column(Boolean, nullable=False, default=True)

    dispositivo = relationship("Dispositivo", back_populates="sensores")
    mediciones = relationship("Medicion", back_populates="sensor")
    reglas = relationship("ReglaUmbral", back_populates="sensor")


class Medicion(Base):
    __tablename__ = "mediciones"

    id_medicion = Column(BigInteger, primary_key=True, autoincrement=True)
    id_sensor = Column(Integer, ForeignKey("sensores.id_sensor"), nullable=False)
    valor = Column(DECIMAL(12, 4), nullable=False)
    es_anomalia_ia = Column(Boolean, nullable=False, default=False)
    puntaje_anomalia = Column(DECIMAL(6, 3), nullable=False, default=0)
    origen_flujo = Column(String(30), nullable=False, default="MQTT_NodeRED")
    fecha_hora_utc = Column(DateTime, nullable=False, default=utcnow)

    sensor = relationship("Sensor", back_populates="mediciones")


class Especie(Base):
    __tablename__ = "especies"

    id_especie = Column(Integer, primary_key=True, autoincrement=True)
    nombre_cientifico = Column(String(120), nullable=False, unique=True)
    nombre_comun = Column(String(80), nullable=False)
    grupo_biologico = Column(
        Enum("Ave", "Mamifero", "Anfibio", "Reptil", "Insecto", "Flora", name="grupo_biologico_enum"),
        nullable=False,
    )
    estado_conservacion = Column(String(10), nullable=False, default="LC")


class RegistroBiotico(Base):
    __tablename__ = "registros_bioticos"

    id_registro = Column(BigInteger, primary_key=True, autoincrement=True)
    id_dispositivo = Column(Integer, ForeignKey("dispositivos.id_dispositivo"), nullable=False)
    id_especie = Column(Integer, ForeignKey("especies.id_especie"), nullable=False)
    tipo_evidencia = Column(Enum("Imagen", "Audio", name="tipo_evidencia_enum"), nullable=False, default="Imagen")
    ruta_archivo = Column(String(255), nullable=True)
    confianza_ia_pct = Column(DECIMAL(5, 2), nullable=False, default=90)
    estado_validacion = Column(
        Enum("Pendiente", "Validado", "Rechazado", name="estado_validacion_enum"),
        nullable=False,
        default="Pendiente",
    )
    validado_por = Column(Integer, ForeignKey("usuarios.id_usuario"), nullable=True)
    fecha_hora_utc = Column(DateTime, nullable=False, default=utcnow)

    dispositivo = relationship("Dispositivo")
    especie = relationship("Especie")
    validador = relationship("Usuario")


class ReglaUmbral(Base):
    __tablename__ = "reglas_umbral"

    id_regla = Column(Integer, primary_key=True, autoincrement=True)
    id_sensor = Column(Integer, ForeignKey("sensores.id_sensor"), nullable=False)
    operador = Column(Enum(">", "<", "!=", name="operador_enum"), nullable=False)
    valor_limite = Column(DECIMAL(12, 4), nullable=False)
    severidad = Column(
        Enum("Critica", "Advertencia", "Informativa", name="severidad_regla_enum"),
        nullable=False,
        default="Advertencia",
    )
    activa = Column(Boolean, nullable=False, default=True)

    sensor = relationship("Sensor", back_populates="reglas")


class Alerta(Base):
    __tablename__ = "alertas"

    id_alerta = Column(BigInteger, primary_key=True, autoincrement=True)
    id_medicion = Column(BigInteger, ForeignKey("mediciones.id_medicion"), nullable=False)
    id_regla = Column(Integer, ForeignKey("reglas_umbral.id_regla"), nullable=True)
    origen = Column(Enum("IA_Anomalia", "Regla_Umbral", name="origen_alerta_enum"), nullable=False)
    severidad = Column(
        Enum("Critica", "Advertencia", "Informativa", name="severidad_alerta_enum"),
        nullable=False,
        default="Advertencia",
    )
    mensaje = Column(String(255), nullable=False)
    estado = Column(
        Enum("Abierta", "En Atencion", "Resuelta", name="estado_alerta_enum"),
        nullable=False,
        default="Abierta",
    )
    atendida_por = Column(Integer, ForeignKey("usuarios.id_usuario"), nullable=True)
    nota_resolucion = Column(Text, nullable=True)
    creada_en = Column(DateTime, nullable=False, default=utcnow)
    resuelta_en = Column(DateTime, nullable=True)

    medicion = relationship("Medicion")
    regla = relationship("ReglaUmbral")
    responsable = relationship("Usuario")
