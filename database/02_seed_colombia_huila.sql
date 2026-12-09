-- ============================================================================
-- EcoVision — Datos Semilla Oficiales (Colombia 32 Deptos + Bogotá D.C. / Piloto Huila)
-- ============================================================================

USE ecovision_db;

-- 1. ROLES
INSERT IGNORE INTO roles (id_rol, nombre, descripcion) VALUES
(1, 'Administrador', 'Gestiona infraestructura virtual, usuarios, reglas de alerta y Simulador IoT.'),
(2, 'Biologo', 'Analiza series historicas, valida avistamientos bioticos, calcula indices y exporta reportes.'),
(3, 'Guardaparque', 'Supervisa el Mapa Ecologico en vivo, recibe alertas criticas y atiende incidentes.');

-- 2. DEPARTAMENTOS DE COLOMBIA (32 departamentos + Bogota D.C. = 33)
INSERT IGNORE INTO departamentos (codigo_dane, nombre, latitud_centro, longitud_centro, zoom_mapa, activo) VALUES
('91', 'Amazonas', -1.4429123, -71.5723953, 7, FALSE),
('05', 'Antioquia', 6.9125000, -75.5636000, 8, FALSE),
('81', 'Arauca', 6.5473000, -71.0022000, 8, FALSE),
('08', 'Atlantico', 10.6966000, -74.8741000, 9, FALSE),
('11', 'Bogota D.C.', 4.7110000, -74.0721000, 10, FALSE),
('13', 'Bolivar', 8.6704000, -74.0300000, 8, FALSE),
('15', 'Boyaca', 5.4545000, -73.3620000, 8, FALSE),
('17', 'Caldas', 5.2983000, -75.2479000, 9, FALSE),
('18', 'Caqueta', 0.8699000, -73.8419000, 7, FALSE),
('85', 'Casanare', 5.7589000, -71.5724000, 8, FALSE),
('19', 'Cauca', 2.4448000, -76.6147000, 8, FALSE),
('20', 'Cesar', 9.3373000, -73.6536000, 8, FALSE),
('27', 'Choco', 5.2528000, -76.8260000, 8, FALSE),
('23', 'Cordoba', 8.0493000, -75.5740000, 8, FALSE),
('25', 'Cundinamarca', 5.0260000, -74.0300000, 8, FALSE),
('94', 'Guainia', 2.5854000, -68.5247000, 7, FALSE),
('95', 'Guaviare', 2.0439000, -72.3311000, 8, FALSE),
('41', 'Huila', 2.5359000, -75.5277000, 8, TRUE),
('44', 'La Guajira', 11.3548000, -72.5205000, 8, FALSE),
('47', 'Magdalena', 10.4113000, -74.4057000, 8, FALSE),
('50', 'Meta', 3.2720000, -73.0877000, 8, FALSE),
('52', 'Narino', 1.2892000, -77.3579000, 8, FALSE),
('54', 'Norte de Santander', 7.9463000, -72.8988000, 8, FALSE),
('86', 'Putumayo', 0.4360000, -75.5277000, 8, FALSE),
('63', 'Quindio', 4.4610000, -75.6674000, 10, FALSE),
('66', 'Risaralda', 5.3158000, -75.9928000, 9, FALSE),
('88', 'San Andres y Providencia', 12.5567000, -81.7185000, 11, FALSE),
('68', 'Santander', 6.6437000, -73.6536000, 8, FALSE),
('70', 'Sucre', 8.8140000, -74.7233000, 9, FALSE),
('73', 'Tolima', 4.0925000, -75.1545000, 8, FALSE),
('76', 'Valle del Cauca', 3.8009000, -76.6413000, 8, FALSE),
('97', 'Vaupes', 0.8554000, -70.8120000, 7, FALSE),
('99', 'Vichada', 4.4234000, -69.2878000, 7, FALSE);

-- 3. RESERVAS NATURALES PILOTO DEL HUILA
INSERT IGNORE INTO reservas (id_reserva, id_departamento, nombre, tipo_ecosistema, area_hectareas, poligono_geojson, activa)
SELECT 1, d.id_departamento, 'Bosque Seco La Tatacoa', 'Bosque Seco Tropical', 33000.00,
'{"type":"Polygon","coordinates":[[[-75.23,3.28],[-75.10,3.28],[-75.10,3.18],[-75.23,3.18],[-75.23,3.28]]]}', TRUE
FROM departamentos d WHERE d.codigo_dane = '41';

INSERT IGNORE INTO reservas (id_reserva, id_departamento, nombre, tipo_ecosistema, area_hectareas, poligono_geojson, activa)
SELECT 2, d.id_departamento, 'PNN Cueva de los Guacharos', 'Bosque Andino Humedo', 9000.00,
'{"type":"Polygon","coordinates":[[[-76.08,1.66],[-75.97,1.66],[-75.97,1.56],[-76.08,1.56],[-76.08,1.66]]]}', TRUE
FROM departamentos d WHERE d.codigo_dane = '41';

INSERT IGNORE INTO reservas (id_reserva, id_departamento, nombre, tipo_ecosistema, area_hectareas, poligono_geojson, activa)
SELECT 3, d.id_departamento, 'PNR Siberia Ceibas', 'Bosque Subandino y Paramo', 26200.00,
'{"type":"Polygon","coordinates":[[[-75.16,2.92],[-75.04,2.92],[-75.04,2.80],[-75.16,2.80],[-75.16,2.92]]]}', TRUE
FROM departamentos d WHERE d.codigo_dane = '41';

INSERT IGNORE INTO reservas (id_reserva, id_departamento, nombre, tipo_ecosistema, area_hectareas, poligono_geojson, activa)
SELECT 4, d.id_departamento, 'Corredor Ribereno Magdalena - Neiva', 'Humedal y Bosque Ribereno', 4200.00,
'{"type":"Polygon","coordinates":[[[-75.34,2.99],[-75.25,2.99],[-75.25,2.90],[-75.34,2.90],[-75.34,2.99]]]}', TRUE
FROM departamentos d WHERE d.codigo_dane = '41';

-- 4. DISPOSITIVOS PILOTO EN HUILA
INSERT IGNORE INTO dispositivos (id_dispositivo, id_departamento, id_reserva, codigo_nodo, nombre, estrato, latitud, longitud, bateria_pct, estado_conexion, ultima_comunicacion)
SELECT 1, d.id_departamento, 1, 'HUI-TAT-001', 'Estacion Tatacoa Cuzco', 'Abierto', 3.2339000, -75.1636000, 92, 'En linea', UTC_TIMESTAMP()
FROM departamentos d WHERE d.codigo_dane = '41';

INSERT IGNORE INTO dispositivos (id_dispositivo, id_departamento, id_reserva, codigo_nodo, nombre, estrato, latitud, longitud, bateria_pct, estado_conexion, ultima_comunicacion)
SELECT 2, d.id_departamento, 2, 'HUI-GUA-002', 'Estacion Guacharos Dosel', 'Dosel', 1.6152000, -76.0285000, 84, 'En linea', UTC_TIMESTAMP()
FROM departamentos d WHERE d.codigo_dane = '41';

INSERT IGNORE INTO dispositivos (id_dispositivo, id_departamento, id_reserva, codigo_nodo, nombre, estrato, latitud, longitud, bateria_pct, estado_conexion, ultima_comunicacion)
SELECT 3, d.id_departamento, 3, 'HUI-SIB-003', 'Estacion Siberia Sotobosque', 'Sotobosque', 2.8620000, -75.1050000, 76, 'En linea', UTC_TIMESTAMP()
FROM departamentos d WHERE d.codigo_dane = '41';

INSERT IGNORE INTO dispositivos (id_dispositivo, id_departamento, id_reserva, codigo_nodo, nombre, estrato, latitud, longitud, bateria_pct, estado_conexion, ultima_comunicacion)
SELECT 4, d.id_departamento, 4, 'HUI-MAG-004', 'Estacion Ribera Magdalena', 'Ribera', 2.9420000, -75.2940000, 18, 'En linea', UTC_TIMESTAMP()
FROM departamentos d WHERE d.codigo_dane = '41';

INSERT IGNORE INTO dispositivos (id_dispositivo, id_departamento, id_reserva, codigo_nodo, nombre, estrato, latitud, longitud, bateria_pct, estado_conexion, ultima_comunicacion)
SELECT 5, d.id_departamento, 2, 'HUI-GUA-005', 'Estacion Sendero Suelo', 'Suelo', 1.6010000, -76.0110000, 65, 'En linea', UTC_TIMESTAMP()
FROM departamentos d WHERE d.codigo_dane = '41';

-- 5. SENSORES POR DISPOSITIVO
INSERT IGNORE INTO sensores (id_sensor, id_dispositivo, codigo_sensor, tipo_sensor, unidad_medida, rango_min_normal, rango_max_normal, activo) VALUES
(1, 1, 'SN-TEMP-01', 'Temperatura', '°C', 22.00, 36.00, TRUE),
(2, 1, 'SN-HUM-01',  'Humedad_Relativa', '%HR', 35.00, 75.00, TRUE),
(3, 1, 'SN-PAR-01',  'Radiacion_PAR', 'umol/m2/s', 200.00, 1800.00, TRUE),
(4, 2, 'SN-TEMP-02', 'Temperatura', '°C', 14.00, 24.00, TRUE),
(5, 2, 'SN-BIO-02',  'Bioacustica', 'dBA', 30.00, 68.00, TRUE),
(6, 2, 'SN-CAM-02',  'Camara_Trampa', 'eventos', 0.00, 20.00, TRUE),
(7, 3, 'SN-TEMP-03', 'Temperatura', '°C', 15.00, 26.00, TRUE),
(8, 3, 'SN-HUM-03',  'Humedad_Relativa', '%HR', 60.00, 95.00, TRUE),
(9, 3, 'SN-BIO-03',  'Bioacustica', 'dBA', 28.00, 65.00, TRUE),
(10, 4, 'SN-TEMP-04', 'Temperatura', '°C', 21.00, 34.00, TRUE),
(11, 4, 'SN-SUE-04',  'Humedad_Suelo', '%', 25.00, 80.00, TRUE),
(12, 5, 'SN-SUE-05',  'Humedad_Suelo', '%', 40.00, 90.00, TRUE),
(13, 5, 'SN-CAM-05',  'Camara_Trampa', 'eventos', 0.00, 15.00, TRUE);

-- 6. CATALOGO TAXONOMICO DE ESPECIES NATIVAS DEL HUILA
INSERT IGNORE INTO especies (id_especie, nombre_cientifico, nombre_comun, grupo_biologico, estado_conservacion) VALUES
(1, 'Leopardus pardalis', 'Ocelote', 'Mamifero', 'LC'),
(2, 'Steatornis caripensis', 'Guacharo', 'Ave', 'LC'),
(3, 'Tremarctos ornatus', 'Oso de Anteojos', 'Mamifero', 'VU'),
(4, 'Alouatta seniculus', 'Mono Aullador Rojo', 'Mamifero', 'LC'),
(5, 'Chlorostilbon melanorhynchus', 'Colibri Esmeralda', 'Ave', 'LC'),
(6, 'Centrolene buckleyi', 'Rana de Cristal', 'Anfibio', 'VU'),
(7, 'Iguana iguana', 'Iguana Verde', 'Reptil', 'LC'),
(8, 'Odocoileus virginianus', 'Venado Cola Blanca', 'Mamifero', 'LC');

-- 7. REGLAS DE UMBRAL INICIALES
INSERT IGNORE INTO reglas_umbral (id_regla, id_sensor, operador, valor_limite, severidad, activa) VALUES
(1, 1, '>', 39.0000, 'Critica', TRUE),
(2, 5, '>', 75.0000, 'Critica', TRUE),
(3, 9, '>', 75.0000, 'Critica', TRUE),
(4, 11, '<', 20.0000, 'Advertencia', TRUE);
