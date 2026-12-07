# EcoVision

> **Plataforma Web IoT de Monitoreo de Biodiversidad y Medio Biótico**  
> **Enfoque territorial:** Colombia (Piloto operativo en el departamento del Huila, escalable a los 32 departamentos + Bogotá D.C.)

---

## Descripción General

**EcoVision** es un aplicativo web centralizado para el monitoreo IoT simulado de biodiversidad y variables microclimáticas del medio biótico. La plataforma permite supervisar estaciones virtuales georreferenciadas, analizar series de mediciones en tiempo real e identificar automáticamente lecturas atípicas mediante Inteligencia Artificial, sin requerir hardware físico en esta etapa.

El proyecto corresponde a la fase de **Semana 1 — Análisis y Diseño** del programa **Análisis y Desarrollo de Software (ADSO)** del **SENA — Centro de la Industria, la Empresa y los Servicios (CIES)**.

---

## Contenido del Repositorio

| Archivo | Descripción |
| :--- | :--- |
| [`EcoVision_SRS_Biodiversidad_v3.docx`](./EcoVision_SRS_Biodiversidad_v3.docx) | **Especificación de Requisitos de Software (SRS v3.0)** bajo el estándar **ISO/IEC/IEEE 29148:2018**. Incluye planteamiento del problema, arquitectura, **64 Historias de Usuario (HU01–HU64)**, **28 Requerimientos Funcionales (RF)**, **26 Requerimientos No Funcionales (RNF)**, matriz de trazabilidad, diccionario de datos y especificación de pantallas. |
| [`MER_EcoVision_12_Tablas.drawio.png`](./MER_EcoVision_12_Tablas.drawio.png) | **Modelo Entidad-Relación (MER)** de 12 tablas diseñado para MySQL, con jerarquía geográfica colombiana (`Departamento → Zona/Reserva → Dispositivo → Sensor`), mediciones, alertas e IA. |
| [`Prototipo.zip`](./Prototipo.zip) | **Prototipo web interactivo** de la plataforma EcoVision (contiene `code.html` listo para abrir en cualquier navegador moderno). |

---

## Arquitectura y Stack Tecnológico

EcoVision opera como una Single Page Application (SPA) soportada por un pipeline de telemetría IoT desacoplado en cuatro capas:

1. **Generación de Telemetría (Simulador Python):** Emula nodos bióticos distribuidos en reservas del Huila (p. ej. Bosque Seco La Tatacoa, Corredor Ribereño) y publica tramas JSON hacia el bróker MQTT.
2. **Orquestación IoT (MQTT + Node-RED):** Eclipse Mosquitto recibe mensajes en tópicos jerárquicos; Node-RED valida, enriquece metadatos y reenvía los datos vía HTTP POST al backend.
3. **Procesamiento, IA y Persistencia (Python FastAPI + MySQL):** Persiste las mediciones en MySQL, ejecuta el motor de detección de anomalías (**Z-Score móvil / Isolation Forest**), evalúa reglas de umbral y transmite eventos en vivo mediante **WebSockets**.
4. **Presentación Web (React SPA):** Interfaz responsiva con autenticación **JWT / RBAC**, selector territorial de los 32 departamentos de Colombia y vistas operativas.

> **Nota de alcance (Simulación Digital):** No se fabrica ni conecta hardware electrónico físico en campo. Todas las estaciones, sensores, cámaras trampa y niveles de batería son entidades lógicas alimentadas por el simulador en Python a través de MQTT y Node-RED.

---

## Módulos Principales

- **Autenticación y Usuarios:** Registro, inicio de sesión con JWT, recuperación de contraseña, control de acceso basado en roles (RBAC) y aceptación informada de Términos y Condiciones (Ley 1581 de 2012).
- **Mapa Ecológico:** Visor cartográfico interactivo con jerarquía territorial para los 32 departamentos de Colombia + Bogotá D.C. y despliegue piloto en el Huila.
- **Dispositivos:** Administración de estaciones virtuales georreferenciadas (coordenadas GPS, reserva/zona, estrato ecológico y batería solar simulada).
- **Sensores:** Configuración de sensores por dispositivo: Temperatura (°C), Humedad Relativa (%HR), Bioacústica (dBA), Cámara Trampa virtual, Radiación PAR y Humedad del Suelo.
- **Mediciones:** Visualización en vivo vía WebSocket, histórico filtrable, cálculo del **Índice de Shannon-Wiener ($H'$)** y exportación de reportes CSV/PDF.
- **Alertas e IA:** Detección automática de anomalías con Python, reglas de umbral configurables y gestión del ciclo de vida de alertas (`Abierta`, `En Atención`, `Resuelta`).

---

## Modelo Entidad-Relación (12 Tablas)

![Modelo Entidad-Relación EcoVision](./MER_EcoVision_12_Tablas.drawio.png)

---

## Cómo visualizar el Prototipo

1. Descarga o clona este repositorio:
   ```bash
   git clone https://github.com/kevinalexisfigueroa4-sketch/EcoVision.git
   ```
2. Descomprime el archivo `Prototipo.zip`.
3. Abre `code.html` en tu navegador web (Chrome, Edge o Firefox).

---

## Autor

- **Kevin Alexis Figueroa Piernagorda** — Aprendiz / Product Owner  
- **Institución:** Servicio Nacional de Aprendizaje (SENA) — CIES  
- **Programa:** Análisis y Desarrollo de Software (ADSO)  
- **Fecha:** Diciembre 2026 — Versión 3.0
