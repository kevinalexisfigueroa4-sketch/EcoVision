# EcoVision — MVP Completo (Semanas 1 a 4)

> **Plataforma Web IoT de Monitoreo de Biodiversidad y Medio Biótico**  
> **Enfoque territorial:** Colombia (Piloto operativo en el departamento del **Huila**, escalable a los **32 departamentos + Bogotá D.C.**)

---

## Cronograma Scrum y Entregables por Semana

| Semana | Sprint | Entregables en el Repositorio |
| :--- | :--- | :--- |
| **Semana 1 — Análisis y Diseño** | Sprint 1 | [`EcoVision_SRS_Biodiversidad_v3.docx`](./EcoVision_SRS_Biodiversidad_v3.docx), [`MER_EcoVision_12_Tablas.drawio.png`](./MER_EcoVision_12_Tablas.drawio.png), [`Prototipo.zip`](./Prototipo.zip) |
| **Semana 2 — Desarrollo del Backend** | Sprint 2 | [`database/`](./database) (12 tablas 3FN + seed 33 deptos), [`backend/`](./backend) (FastAPI + JWT/RBAC + IA Z-Score/MAD + WebSocket), [`iot/`](./iot) (Mosquitto + Node-RED + Simulador), [`docs/semana-2/`](./docs/semana-2) |
| **Semana 3 — Desarrollo del Frontend** | Sprint 3 | [`frontend/`](./frontend) (React 18 + Vite + Tailwind + Leaflet + Recharts + WebSocket + Simulador IoT Drawer), [`docs/semana-3/`](./docs/semana-3) |
| **Semana 4 — Pruebas y Despliegue** | Sprint 4 | [`docker-compose.yml`](./docker-compose.yml), [`start_ecovision.ps1`](./start_ecovision.ps1), [`backend/tests/test_api.py`](./backend/tests/test_api.py) (6/6 PASSED), [`docs/semana-4/`](./docs/semana-4) |

---

## Arranque Rápido

### Opción A — Docker Compose (Stack Completo: MySQL + Mosquitto + Node-RED + Backend + Frontend)
```bash
docker compose up --build -d
```
- **Web EcoVision:** `http://localhost:8080`
- **Swagger / OpenAPI:** `http://localhost:8000/docs`
- **Node-RED:** `http://localhost:1880`

### Opción B — Local en Windows (1 comando)
```powershell
.\start_ecovision.ps1
```
- **Web EcoVision:** `http://localhost:5173`
- **API Swagger:** `http://127.0.0.1:8000/docs`

### Credenciales Iniciales de Prueba (Autenticación JWT obligatoria)
- **Administrador:** `admin@ecovision.co` / `Admin2026!`
- **Biólogo:** `biologo@ecovision.co` / `Biologo2026!`
- **Guardaparque:** `guardaparque@ecovision.co` / `Guarda2026!`

---

## Arquitectura (4 Capas Desacopladas)

1. **Simulador IoT (Python):** Emula estaciones virtuales en reservas del Huila (La Tatacoa, Guácharos, Siberia Ceibas, Magdalena) sin hardware físico.
2. **Orquestación IoT (MQTT + Node-RED):** Bróker Mosquitto (`ecovision/colombia/#`) y flujo Node-RED con validación tolerante a fallos (`iot/nodered/flows.json`).
3. **Backend, IA y Persistencia (FastAPI + MySQL):** Motor de detección de anomalías (**Z-Score móvil / MAD** en < 200 ms), reglas de umbral, cálculo del **Índice de Shannon-Wiener ($H'$)**, exportación CSV/PDF y streaming `WS /ws/live`.
4. **Frontend SPA (React + Leaflet + Recharts):** Pantallas `P-00` a `P-05`, selector territorial de 33 departamentos, modal Ley 1581 con scroll obligatorio al 100%, consola Simulador IoT y RBAC.

---

## Modelo Entidad-Relación (12 Tablas — 3FN)

![Modelo Entidad-Relación EcoVision](./MER_EcoVision_12_Tablas.drawio.png)

---

## Autor
- **Kevin Alexis Figueroa Piernagorda** — Aprendiz / Product Owner  
- **SENA — CIES · Análisis y Desarrollo de Software (ADSO)** — Diciembre 2026
