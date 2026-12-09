# EcoVision — Documentación de la API REST, WebSocket y MQTT (Semana 2)

- **Framework:** Python 3.14 + FastAPI + SQLAlchemy 2.0 + MySQL/MariaDB
- **Documentación interactiva Swagger/OpenAPI:** `http://localhost:8000/docs`
- **Autenticación:** Bearer JWT (`HS256`, expiración 8 horas, bcrypt) + Control de Acceso Basado en Roles (`Administrador`, `Biologo`, `Guardaparque`)

---

## 1. Autenticación (`/api/v1/auth`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Público | Registro de usuario con validación de contraseña fuerte y aceptación obligatoria de Términos (Ley 1581). |
| `POST` | `/api/v1/auth/login` | Público | Inicio de sesión con correo y contraseña; devuelve JWT. |
| `POST` | `/api/v1/auth/demo-login` | Público | Acceso rápido demo por rol (`Administrador`, `Biologo`, `Guardaparque`). |
| `POST` | `/api/v1/auth/forgot-password` | Público | Genera token temporal de recuperación (15 min, un solo uso). |
| `POST` | `/api/v1/auth/reset-password` | Público | Restablece contraseña validando vigencia del token. |
| `GET` | `/api/v1/auth/me` | Autenticado | Devuelve perfil del usuario autenticado. |
| `PUT` | `/api/v1/auth/change-password` | Autenticado | Actualiza contraseña verificando la clave actual. |

---

## 2. Territorio y Mapa Ecológico (`/api/v1/territorio`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/territorio/departamentos` | Autenticado | Lista los 32 departamentos de Colombia + Bogotá D.C. (Huila = Activo). |
| `GET` | `/api/v1/territorio/reservas` | Autenticado | Lista reservas naturales con polígonos GeoJSON. |
| `POST` | `/api/v1/territorio/reservas` | Administrador | Crea una nueva reserva natural asociada a un departamento. |
| `GET` | `/api/v1/territorio/mapa-resumen` | Autenticado | Devuelve KPIs, polígonos, pines de dispositivos con estado en vivo y feed de alertas del departamento. |

---

## 3. Dispositivos (`/api/v1/dispositivos`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/dispositivos` | Autenticado | Lista dispositivos filtrables por `id_departamento`, búsqueda `q` y `estado`. |
| `GET` | `/api/v1/dispositivos/{id}` | Autenticado | Detalle del dispositivo, sensores hijos y serie reciente. |
| `POST` | `/api/v1/dispositivos` | Administrador | Registra un dispositivo virtual validando `codigo_nodo` único. |
| `PUT` | `/api/v1/dispositivos/{id}` | Administrador | Actualiza metadatos, coordenadas o batería del dispositivo. |
| `DELETE` | `/api/v1/dispositivos/{id}` | Administrador | Baja lógica (`estado_conexion = 'Inactivo'`) preservando historial (RNF-16). |

---

## 4. Sensores (`/api/v1/sensores`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/sensores` | Autenticado | Lista sensores con filtros, última lectura y bandera de anomalía IA. |
| `POST` | `/api/v1/sensores` | Administrador | Asocia sensor con unidad automática y validación `rango_min < rango_max`. |
| `PUT` | `/api/v1/sensores/{id}` | Admin / Biólogo | Calibra rangos normales y parámetros del sensor. |
| `PATCH` | `/api/v1/sensores/{id}/toggle` | Administrador | Activa o desactiva un sensor individual sin afectar el nodo padre. |

---

## 5. Mediciones, Biodiversidad y Exportación (`/api/v1/mediciones`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/mediciones` | Autenticado | Consulta paginada y filtrable por departamento, dispositivo, sensor, horas y solo anomalías IA. |
| `GET` | `/api/v1/mediciones/comparar` | Autenticado | Superposición comparativa de hasta 4 sensores (`sensor_ids=1,2,3,4`). |
| `GET` | `/api/v1/mediciones/biodiversidad/indices` | Autenticado | Calcula Riqueza (`S`), Abundancia (`N`), Índice de Shannon-Wiener (`H'`) y Pielou (`J'`). |
| `GET` | `/api/v1/mediciones/bioticos` | Autenticado | Lista avistamientos de fauna (cámara trampa / bioacústica). |
| `PATCH` | `/api/v1/mediciones/bioticos/{id}/validar` | Admin / Biólogo | Valida o corrige la especie taxonómica de un avistamiento. |
| `GET` / `POST` | `/api/v1/mediciones/especies` | Auth / Admin+Biólogo | Consulta y gestión del catálogo taxonómico de especies. |
| `GET` | `/api/v1/mediciones/export/csv` | Admin / Biólogo | Descarga de mediciones filtradas en formato CSV UTF-8. |
| `GET` | `/api/v1/mediciones/export/pdf` | Admin / Biólogo | Genera reporte PDF con resumen estadístico e Índice de Shannon-Wiener. |

---

## 6. Alertas y Reglas de Umbral (`/api/v1/alertas`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/alertas` | Autenticado | Bandeja filtrable con contadores (`Abierta`, `En Atencion`, `Resuelta`). |
| `PATCH` | `/api/v1/alertas/{id}/estado` | Todos los roles | Cambia estado exigiendo `nota_resolucion` >= 10 caracteres. |
| `GET` / `POST` / `PUT` | `/api/v1/alertas/reglas` | Auth / Admin | Gestión de reglas estáticas (`>`, `<`, `!=`) y severidad. |

---

## 7. Telemetría IoT, Simulador y WebSocket

- **Ingesta Node-RED / MQTT:** `POST /api/v1/telemetry/ingest` (ejecuta motor IA Z-Score/MAD en < 200 ms, evalúa reglas de umbral y difunde por WebSocket).
- **Estado del bus IoT:** `GET /api/v1/telemetry/status` (`ACTIVO` si heartbeat < 45 s).
- **Control Simulador:** `POST /api/v1/telemetry/simulator/config`, `/inject`, `/scenario` (`motosierra`, `pico_termico`, `avistamiento_ocelote`, `bateria_baja`, `normal`).
- **Streaming en vivo:** `WS /ws/live` (eventos `measurement`, `alert`, `biotic_sighting`).
- **Tópico MQTT:** `ecovision/colombia/{departamento}/{dispositivo_id}/telemetry`.

---

## 8. Administración y Auditoría (`/api/v1/admin`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` / `PATCH` | `/api/v1/admin/usuarios` | Administrador | Gestión de cuentas, asignación de roles y activación/desactivación. |
| `GET` | `/api/v1/admin/auditoria` | Administrador | Bitácora inmutable de acciones críticas con fecha UTC e IP. |
| `GET` | `/api/v1/admin/kpis` | Administrador | Resumen ejecutivo de mediciones, anomalías IA y alertas. |
