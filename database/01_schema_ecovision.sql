-- ============================================================================
-- EcoVision — Esquema de Base de Datos Relacional (MySQL / MariaDB)
-- Normalización: Tercera Forma Normal (3FN) — 12 Tablas según MER oficial
-- Estándar SRS: ISO/IEC/IEEE 29148:2018 (v3.0)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS ecovision_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ecovision_db;

-- 1. ROLES
CREATE TABLE IF NOT EXISTS roles (
  id_rol INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE,
  descripcion VARCHAR(150) NOT NULL
) ENGINE=InnoDB;

-- 2. USUARIOS
CREATE TABLE IF NOT EXISTS usuarios (
  id_usuario INT AUTO_INCREMENT PRIMARY KEY,
  id_rol INT NOT NULL,
  nombre_completo VARCHAR(100) NOT NULL,
  correo VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  acepto_terminos BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_aceptacion_terminos DATETIME NULL,
  token_recuperacion VARCHAR(255) NULL,
  expiracion_token DATETIME NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_usuarios_rol FOREIGN KEY (id_rol) REFERENCES roles(id_rol)
) ENGINE=InnoDB;

-- 3. BITACORA_AUDITORIA
CREATE TABLE IF NOT EXISTS bitacora_auditoria (
  id_auditoria BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT NULL,
  accion VARCHAR(60) NOT NULL,
  entidad_afectada VARCHAR(50) NOT NULL,
  id_registro_afectado BIGINT NULL,
  detalle_json LONGTEXT NULL,
  ip_origen VARCHAR(45) NULL,
  fecha_hora_utc DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_auditoria_fecha (fecha_hora_utc),
  CONSTRAINT fk_auditoria_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 4. DEPARTAMENTOS (32 departamentos de Colombia + Bogotá D.C.)
CREATE TABLE IF NOT EXISTS departamentos (
  id_departamento INT AUTO_INCREMENT PRIMARY KEY,
  codigo_dane VARCHAR(5) NOT NULL UNIQUE,
  nombre VARCHAR(60) NOT NULL UNIQUE,
  latitud_centro DECIMAL(10,7) NOT NULL,
  longitud_centro DECIMAL(10,7) NOT NULL,
  zoom_mapa TINYINT NOT NULL DEFAULT 8,
  activo BOOLEAN NOT NULL DEFAULT FALSE
) ENGINE=InnoDB;

-- 5. RESERVAS
CREATE TABLE IF NOT EXISTS reservas (
  id_reserva INT AUTO_INCREMENT PRIMARY KEY,
  id_departamento INT NOT NULL,
  nombre VARCHAR(100) NOT NULL,
  tipo_ecosistema VARCHAR(80) NOT NULL,
  area_hectareas DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  poligono_geojson LONGTEXT NULL,
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_reservas_departamento FOREIGN KEY (id_departamento) REFERENCES departamentos(id_departamento)
) ENGINE=InnoDB;

-- 6. DISPOSITIVOS
CREATE TABLE IF NOT EXISTS dispositivos (
  id_dispositivo INT AUTO_INCREMENT PRIMARY KEY,
  id_departamento INT NOT NULL,
  id_reserva INT NULL,
  codigo_nodo VARCHAR(30) NOT NULL UNIQUE,
  nombre VARCHAR(80) NOT NULL,
  estrato ENUM('Dosel', 'Sotobosque', 'Suelo', 'Ribera', 'Abierto') NOT NULL DEFAULT 'Sotobosque',
  latitud DECIMAL(10,7) NOT NULL,
  longitud DECIMAL(10,7) NOT NULL,
  bateria_pct TINYINT NOT NULL DEFAULT 100,
  estado_conexion ENUM('En linea', 'Desconectado', 'Inactivo') NOT NULL DEFAULT 'En linea',
  ultima_comunicacion DATETIME NULL,
  INDEX idx_dispositivos_depto (id_departamento),
  CONSTRAINT fk_dispositivos_departamento FOREIGN KEY (id_departamento) REFERENCES departamentos(id_departamento),
  CONSTRAINT fk_dispositivos_reserva FOREIGN KEY (id_reserva) REFERENCES reservas(id_reserva) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 7. SENSORES
CREATE TABLE IF NOT EXISTS sensores (
  id_sensor INT AUTO_INCREMENT PRIMARY KEY,
  id_dispositivo INT NOT NULL,
  codigo_sensor VARCHAR(30) NOT NULL UNIQUE,
  tipo_sensor ENUM('Temperatura', 'Humedad_Relativa', 'Bioacustica', 'Camara_Trampa', 'Radiacion_PAR', 'Humedad_Suelo') NOT NULL,
  unidad_medida VARCHAR(20) NOT NULL,
  rango_min_normal DECIMAL(10,2) NOT NULL,
  rango_max_normal DECIMAL(10,2) NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  INDEX idx_sensores_dispositivo (id_dispositivo),
  CONSTRAINT fk_sensores_dispositivo FOREIGN KEY (id_dispositivo) REFERENCES dispositivos(id_dispositivo)
) ENGINE=InnoDB;

-- 8. MEDICIONES (Índice compuesto según RNF-10)
CREATE TABLE IF NOT EXISTS mediciones (
  id_medicion BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_sensor INT NOT NULL,
  valor DECIMAL(12,4) NOT NULL,
  es_anomalia_ia BOOLEAN NOT NULL DEFAULT FALSE,
  puntaje_anomalia DECIMAL(6,3) NOT NULL DEFAULT 0.000,
  origen_flujo VARCHAR(30) NOT NULL DEFAULT 'MQTT_NodeRED',
  fecha_hora_utc DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mediciones_sensor_fecha (id_sensor, fecha_hora_utc),
  CONSTRAINT fk_mediciones_sensor FOREIGN KEY (id_sensor) REFERENCES sensores(id_sensor)
) ENGINE=InnoDB;

-- 9. ESPECIES
CREATE TABLE IF NOT EXISTS especies (
  id_especie INT AUTO_INCREMENT PRIMARY KEY,
  nombre_cientifico VARCHAR(120) NOT NULL UNIQUE,
  nombre_comun VARCHAR(80) NOT NULL,
  grupo_biologico ENUM('Ave', 'Mamifero', 'Anfibio', 'Reptil', 'Insecto', 'Flora') NOT NULL,
  estado_conservacion VARCHAR(10) NOT NULL DEFAULT 'LC'
) ENGINE=InnoDB;

-- 10. REGISTROS_BIOTICOS
CREATE TABLE IF NOT EXISTS registros_bioticos (
  id_registro BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_dispositivo INT NOT NULL,
  id_especie INT NOT NULL,
  tipo_evidencia ENUM('Imagen', 'Audio') NOT NULL DEFAULT 'Imagen',
  ruta_archivo VARCHAR(255) NULL,
  confianza_ia_pct DECIMAL(5,2) NOT NULL DEFAULT 90.00,
  estado_validacion ENUM('Pendiente', 'Validado', 'Rechazado') NOT NULL DEFAULT 'Pendiente',
  validado_por INT NULL,
  fecha_hora_utc DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_bioticos_dispositivo_fecha (id_dispositivo, fecha_hora_utc),
  CONSTRAINT fk_bioticos_dispositivo FOREIGN KEY (id_dispositivo) REFERENCES dispositivos(id_dispositivo),
  CONSTRAINT fk_bioticos_especie FOREIGN KEY (id_especie) REFERENCES especies(id_especie),
  CONSTRAINT fk_bioticos_validador FOREIGN KEY (validado_por) REFERENCES usuarios(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 11. REGLAS_UMBRAL
CREATE TABLE IF NOT EXISTS reglas_umbral (
  id_regla INT AUTO_INCREMENT PRIMARY KEY,
  id_sensor INT NOT NULL,
  operador ENUM('>', '<', '!=') NOT NULL,
  valor_limite DECIMAL(12,4) NOT NULL,
  severidad ENUM('Critica', 'Advertencia', 'Informativa') NOT NULL DEFAULT 'Advertencia',
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_reglas_sensor FOREIGN KEY (id_sensor) REFERENCES sensores(id_sensor)
) ENGINE=InnoDB;

-- 12. ALERTAS
CREATE TABLE IF NOT EXISTS alertas (
  id_alerta BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_medicion BIGINT NOT NULL,
  id_regla INT NULL,
  origen ENUM('IA_Anomalia', 'Regla_Umbral') NOT NULL,
  severidad ENUM('Critica', 'Advertencia', 'Informativa') NOT NULL DEFAULT 'Advertencia',
  mensaje VARCHAR(255) NOT NULL,
  estado ENUM('Abierta', 'En Atencion', 'Resuelta') NOT NULL DEFAULT 'Abierta',
  atendida_por INT NULL,
  nota_resolucion TEXT NULL,
  creada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resuelta_en DATETIME NULL,
  INDEX idx_alertas_estado (estado),
  CONSTRAINT fk_alertas_medicion FOREIGN KEY (id_medicion) REFERENCES mediciones(id_medicion),
  CONSTRAINT fk_alertas_regla FOREIGN KEY (id_regla) REFERENCES reglas_umbral(id_regla) ON DELETE SET NULL,
  CONSTRAINT fk_alertas_usuario FOREIGN KEY (atendida_por) REFERENCES usuarios(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB;
