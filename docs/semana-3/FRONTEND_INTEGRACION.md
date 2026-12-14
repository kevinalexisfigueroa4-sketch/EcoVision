# EcoVision — Desarrollo Frontend e Integración con API (Semana 3)

- **Stack:** React 18 + Vite 6 + Tailwind CSS 3 + React Router 6 + Leaflet (OpenStreetMap/OpenTopoMap/Esri) + Recharts + Lucide Icons
- **Identidad visual (RNF-18):** Paleta bio-analítica `#065F46` (Primary), `#10B981` (Emerald), `#F8FAFC` (Surface), tipografías `Plus Jakarta Sans`, `Inter` y `JetBrains Mono`.

---

## Pantallas Implementadas (SRS Sección 5)

| Código | Ruta | Funcionalidades Clave |
| :--- | :--- | :--- |
| **P-00** | `/login` | Split-Screen Login seguro con correo, contraseña y JWT (sin accesos rápidos sin contraseña), Registro con validación de contraseña fuerte, **Modal Ley 1581 de 2012** con scroll obligatorio al 100%, y flujo Recuperar/Restablecer contraseña. |
| **P-01** | `/mapa` | Selector global de **32 departamentos + Bogotá D.C.** (Huila `Activo` / demás `Próximamente`), 4 KPIs, mapa interactivo Leaflet con polígonos GeoJSON de reservas, pines codificados por color con popup en vivo, selector de capas (Estándar/Topográfico/Satélite), filtros de estado y feed en vivo de anomalías IA. |
| **P-02** | `/dispositivos` | Inventario filtrable de estaciones virtuales, barras de batería solar (<20% ámbar, <10% rojo), modal CRUD con **mini-mapa interactivo** para coordenadas GPS, modal de detalle y baja lógica (`Inactivo`). |
| **P-03** | `/sensores` | Filtros por dispositivo y tipo, creación con unidad automática y validación `min < max`, interruptor de activación/desactivación, última lectura en vivo y badge rojo `Anomalía IA`. |
| **P-04** | `/mediciones` | Gráfica comparativa interactiva (Recharts, hasta 4 sensores superpuestos) marcando puntos rojos en anomalías IA, tabla filtrable, validación taxonómica de registros bióticos, tarjetas del **Índice de Shannon-Wiener (`H'`)**, y exportación directa **CSV y PDF**. |
| **P-05** | `/alertas` | Bandeja con contadores por estado (`Abierta`, `En Atencion`, `Resuelta`), filtros por origen (`IA_Anomalia` vs `Regla_Umbral`), gestión con **nota técnica obligatoria (>= 10 caracteres)** y pestaña CRUD de Reglas de Umbral. |
| **Admin / Perfil** | `/admin` | Gestión RBAC de usuarios y roles, KPIs ejecutivos, bitácora de auditoría inmutable (UTC) y actualización de contraseña personal. |

## Integración en Tiempo Real
- **WebSocket (`WS /ws/live`)** con reconexión automática cada 5 segundos (RNF-14).
- **Toast emergente** instantáneo ante alertas IA/Umbral y avistamientos bióticos (HU54 / RF-26).
- **Drawer Simulador IoT** en cabecera (solo Administrador) para inyección manual, escenarios 1-clic (`Motosierra 86.4 dBA`, `Pico Térmico 43.2 °C`, `Avistamiento Ocelote`, `Batería Baja 11%`) y control ON/OFF + intervalo.
