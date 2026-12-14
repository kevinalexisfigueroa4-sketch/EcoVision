# EcoVision — Manual de Usuario y Guía de Despliegue (Semana 4)

## 1. Credenciales Demo Precargadas

| Rol | Correo | Contraseña | Permisos Clave |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin@ecovision.co` | `Admin2026!` | CRUD Dispositivos/Sensores/Reglas, Simulador IoT, Usuarios RBAC, Auditoría |
| **Biólogo** | `biologo@ecovision.co` | `Biologo2026!` | Series históricas, validación taxonómica, Índice Shannon `H'`, Exportar CSV/PDF |
| **Guardaparque** | `guardaparque@ecovision.co` | `Guarda2026!` | Mapa Ecológico en vivo, atención y resolución de alertas en campo |

> Por seguridad, el acceso exige siempre correo y contraseña verificados con `bcrypt` + JWT (no se exponen botones de acceso sin contraseña).

---

## 2. Despliegue Local en Windows (1 Comando)

### Requisitos previos
- MySQL / MariaDB en ejecución en `127.0.0.1:3306` (p. ej. XAMPP).
- Python 3.12+ y Node.js 20+.

### Inicialización de Base de Datos
```powershell
Get-Content "database\01_schema_ecovision.sql" -Raw | & "C:\xampp\mysql\bin\mysql.exe" -u root
Get-Content "database\02_seed_colombia_huila.sql" -Raw | & "C:\xampp\mysql\bin\mysql.exe" -u root
```

### Arranque del MVP
```powershell
.\start_ecovision.ps1
```
- **Aplicativo Web:** `http://localhost:5173`
- **API Swagger / OpenAPI:** `http://127.0.0.1:8000/docs`

---

## 3. Despliegue en Servidor con Docker Compose (Stack Completo IoT)

Incluye **5 contenedores orquestados**: `MySQL 8.0`, `Eclipse Mosquitto (MQTT)`, `Node-RED` (con flujo precargado `iot/nodered/flows.json`), `Backend FastAPI + IA` y `Frontend React + Nginx`.

```bash
docker compose up --build -d
```

| Servicio | URL / Puerto |
| :--- | :--- |
| **EcoVision Web (Nginx)** | `http://localhost:8080` |
| **Backend API + Swagger** | `http://localhost:8000/docs` |
| **Node-RED Flow Editor** | `http://localhost:1880` |
| **Mosquitto MQTT Broker** | `localhost:1883` |
| **MySQL 8.0** | `localhost:3307` (`ecovision_db`) |
