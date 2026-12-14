# EcoVision — Guía de Sustentación del MVP (Semana 4)

- **Aprendiz:** Kevin Alexis Figueroa Piernagorda
- **Programa:** Análisis y Desarrollo de Software (ADSO) — SENA CIES
- **Proyecto:** EcoVision — Plataforma Web IoT de Monitoreo de Biodiversidad y Medio Biótico

---

## Guion Recomendado de Sustentación (8 minutos)

### 1. Problema y Propósito (1 min)
- Las reservas naturales del Huila y Colombia dependen de muestreos manuales esporádicos, lo que retrasa la detección de tala ilegal (ruido de motosierras) y anomalías microclimáticas.
- **EcoVision** resuelve esto con una plataforma web IoT simulada por software (sin hardware costoso en fase temprana), enfocada inicialmente en el **Huila** y lista para escalar a los **32 departamentos de Colombia + Bogotá D.C.**

### 2. Arquitectura y Base de Datos 3FN (1.5 min)
- **4 capas desacopladas:** Simulador Python → MQTT (Mosquitto) + Node-RED (`flows.json`) → FastAPI + Motor IA (Z-Score/MAD) + MySQL → React SPA + WebSockets (`/ws/live`).
- **Base de datos en 3FN:** 12 tablas exactas según el MER (`roles`, `usuarios`, `bitacora_auditoria`, `departamentos`, `reservas`, `dispositivos`, `sensores`, `mediciones`, `especies`, `registros_bioticos`, `reglas_umbral`, `alertas`).

### 3. Demostración en Vivo del MVP (4 min)
1. **Autenticación y Ley 1581 (`/login`):** Mostrar el modal de Términos con scroll obligatorio e iniciar sesión con correo y contraseña como **Administrador** (`admin@ecovision.co`).
2. **Mapa Ecológico y Escalabilidad Territorial (`/mapa`):** Mostrar los polígonos de La Tatacoa, Guácharos, Siberia Ceibas y Magdalena en el Huila; cambiar el selector superior a otro departamento (p. ej. Amazonas) para evidenciar la escalabilidad nacional; regresar al Huila.
3. **Simulador IoT + Detección IA en Tiempo Real:** Abrir el drawer **Simulador IoT** y pulsar **"Simular Ruido Motosierra (86.4 dBA)"**. Mostrar el Toast emergente instantáneo, el pin rojo parpadeante en el mapa y el incremento del contador de alertas en menos de 2 segundos.
4. **Analítica de Biodiversidad (`/mediciones`):** Mostrar la gráfica comparativa con el punto rojo de anomalía IA, la pestaña de Registros Bióticos, el cálculo del **Índice de Shannon-Wiener (`H'`)** y descargar el **Reporte PDF**.
5. **Gestión de Incidentes (`/alertas`) y RBAC (`/admin`):** Cambiar estado de la alerta ingresando nota técnica >= 10 caracteres y mostrar la **Bitácora de Auditoría Inmutable**.

### 4. Resultados de Pruebas y Despliegue (1.5 min)
- **6/6 pruebas automatizadas (`pytest`) aprobadas** sobre MariaDB real.
- Compilación productiva verificada (`vite build`) y arquitectura lista para despliegue en servidor con `docker compose up --build -d`.
