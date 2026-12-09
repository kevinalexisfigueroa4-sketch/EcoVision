# EcoVision — Plan y Reporte de Pruebas Funcionales, Integración y Usabilidad (Semana 4)

- **Proyecto:** EcoVision v3.0 — Plataforma Web IoT de Monitoreo de Biodiversidad y Medio Biótico
- **Fecha de ejecución:** Diciembre 2026
- **Entorno verificado:** Windows 11 · Python 3.14.3 · FastAPI · MariaDB 10.4.32 (`ecovision_db`) · Node.js 24.21 · React 18 / Vite 6

---

## 1. Pruebas Funcionales Automatizadas de Backend (`pytest`)

Comando ejecutado: `backend/.venv/Scripts/python.exe -m pytest -v backend/tests/test_api.py`

| ID Prueba | Caso de Prueba | Requisito SRS | Resultado |
| :--- | :--- | :--- | :--- |
| **PF-01** | Salud del servicio (`GET /api/v1/health`) | RNF-26 | **PASSED** |
| **PF-02** | Registro bloqueado sin aceptar términos Ley 1581; registro exitoso con aceptación, JWT emitido y flujo Recuperar/Restablecer contraseña con token de un solo uso (15 min) | RF-01, RF-02, RF-04, RNF-01, RNF-05, RNF-06 | **PASSED** |
| **PF-03** | Control de acceso RBAC: Guardaparque recibe `HTTP 403` en ruta administrativa; Administrador recibe `HTTP 200` | RF-27, RNF-03 | **PASSED** |
| **PF-04** | Catálogo territorial completo (33 registros: 32 departamentos + Bogotá D.C.), Huila como único departamento activo y resumen cartográfico con >= 5 estaciones | RF-06, RF-07, RF-08, RNF-12 | **PASSED** |
| **PF-05** | Escenario IoT `motosierra` (86.4 dBA): detección de anomalía IA en < 200 ms, creación automática de alerta y transición a `En Atencion` con nota técnica >= 10 caracteres | RF-12, RF-23, RF-25, RNF-09 | **PASSED** |
| **PF-06** | Cálculo dinámico del Índice de Shannon-Wiener (`H'`), Riqueza (`S`), exportación `CSV` válida y generación de reporte `PDF` válido (`%PDF`) | RF-21, RF-22 | **PASSED** |

**Resumen:** **6/6 pruebas funcionales aprobadas (100%)**.

---

## 2. Pruebas de Integración y Compilación Frontend

Comando ejecutado: `npm run build` en `frontend/`
- **Resultado:** **PASSED** — 2.013 módulos transformados sin errores de sintaxis ni dependencias (`dist/index.html`, `dist/assets/*.css`, `dist/assets/*.js`).
- **Proxy dev & Nginx:** Enrutamiento integrado para `/api/*`, `/ws/live` (WebSocket upgrade) y `/docs` (Swagger UI).

---

## 3. Verificación de Usabilidad (ISO/IEC 25010 / RNF-17 a RNF-20)

| Criterio | Verificación | Estado |
| :--- | :--- | :--- |
| Paleta bio-analítica WCAG AA (`#065F46` sobre `#F8FAFC` / `#FFFFFF`) | Contraste >= 4.5:1 y tipografía `JetBrains Mono` en coordenadas e IDs | Cumple |
| Modal Ley 1581 con scroll obligatorio | Botón `He leído y acepto` deshabilitado hasta llegar al 100% del desplazamiento | Cumple |
| Retroalimentación inmediata | Notificaciones Toast en tiempo real vía WebSocket y mensajes claros en español | Cumple |
| Escalabilidad territorial sin datos | Al seleccionar cualquier departamento distinto al Huila, el mapa centra sus coordenadas y muestra estado vacío informativo | Cumple |
| Renderizado condicional RBAC | Botones exclusivos de Administrador (Simulador IoT, crear/desactivar dispositivos, gestión de usuarios) ocultos para otros roles | Cumple |
