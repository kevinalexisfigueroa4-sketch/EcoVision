# EcoVision — Diseño e Implementación de Base de Datos (Semana 2)

- **Motor:** MySQL / MariaDB (`ecovision_db`, `utf8mb4_unicode_ci`, motor `InnoDB`)
- **Normalización:** Tercera Forma Normal (3FN) con integridad referencial estricta (`FOREIGN KEY`)
- **Scripts oficiales:**
  - [`database/01_schema_ecovision.sql`](../../database/01_schema_ecovision.sql)
  - [`database/02_seed_colombia_huila.sql`](../../database/02_seed_colombia_huila.sql)

## Resumen de las 12 Tablas (MER Oficial)

1. `roles` — Perfiles RBAC (`Administrador`, `Biologo`, `Guardaparque`).
2. `usuarios` — Credenciales con hash `bcrypt`, trazabilidad de aceptación de términos (Ley 1581 de 2012) y tokens de recuperación.
3. `bitacora_auditoria` — Registro inmutable de acciones críticas con `detalle_json`, IP y fecha UTC.
4. `departamentos` — Catálogo completo de los **32 departamentos de Colombia + Bogotá D.C.** (33 registros, Huila `activo = TRUE`).
5. `reservas` — Áreas protegidas con tipo de ecosistema, hectáreas y `poligono_geojson`.
6. `dispositivos` — Estaciones IoT virtuales georreferenciadas (estrato, coordenadas GPS, batería solar y estado de conexión).
7. `sensores` — Sensores por dispositivo (`Temperatura`, `Humedad_Relativa`, `Bioacustica`, `Camara_Trampa`, `Radiacion_PAR`, `Humedad_Suelo`).
8. `mediciones` — Series temporales con índice compuesto `(id_sensor, fecha_hora_utc)` (RNF-10), etiqueta `es_anomalia_ia` y `puntaje_anomalia`.
9. `especies` — Catálogo taxonómico de fauna nativa del Huila con estado UICN.
10. `registros_bioticos` — Avistamientos simulados (imagen/audio) con confianza IA y flujo de validación por Biólogo.
11. `reglas_umbral` — Reglas estáticas (`>`, `<`, `!=`) por sensor.
12. `alertas` — Bandeja unificada (`IA_Anomalia` / `Regla_Umbral`) con ciclo `Abierta → En Atencion → Resuelta`.
