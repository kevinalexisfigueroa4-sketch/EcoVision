from datetime import timedelta
import random
from sqlalchemy.orm import Session

from app.models import (
    Alerta,
    Departamento,
    Dispositivo,
    Especie,
    Medicion,
    RegistroBiotico,
    ReglaUmbral,
    Reserva,
    Rol,
    Sensor,
    Usuario,
    utcnow,
)
from app.security import hash_password

COLOMBIA_DEPARTAMENTOS = [
    ("91", "Amazonas", -1.4429123, -71.5723953, 7, False),
    ("05", "Antioquia", 6.9125, -75.5636, 8, False),
    ("81", "Arauca", 6.5473, -71.0022, 8, False),
    ("08", "Atlantico", 10.6966, -74.8741, 9, False),
    ("11", "Bogota D.C.", 4.7110, -74.0721, 10, False),
    ("13", "Bolivar", 8.6704, -74.0300, 8, False),
    ("15", "Boyaca", 5.4545, -73.3620, 8, False),
    ("17", "Caldas", 5.2983, -75.2479, 9, False),
    ("18", "Caqueta", 0.8699, -73.8419, 7, False),
    ("85", "Casanare", 5.7589, -71.5724, 8, False),
    ("19", "Cauca", 2.4448, -76.6147, 8, False),
    ("20", "Cesar", 9.3373, -73.6536, 8, False),
    ("27", "Choco", 5.2528, -76.8260, 8, False),
    ("23", "Cordoba", 8.0493, -75.5740, 8, False),
    ("25", "Cundinamarca", 5.0260, -74.0300, 8, False),
    ("94", "Guainia", 2.5854, -68.5247, 7, False),
    ("95", "Guaviare", 2.0439, -72.3311, 8, False),
    ("41", "Huila", 2.5359, -75.5277, 8, True),
    ("44", "La Guajira", 11.3548, -72.5205, 8, False),
    ("47", "Magdalena", 10.4113, -74.4057, 8, False),
    ("50", "Meta", 3.2720, -73.0877, 8, False),
    ("52", "Narino", 1.2892, -77.3579, 8, False),
    ("54", "Norte de Santander", 7.9463, -72.8988, 8, False),
    ("86", "Putumayo", 0.4360, -75.5277, 8, False),
    ("63", "Quindio", 4.4610, -75.6674, 10, False),
    ("66", "Risaralda", 5.3158, -75.9928, 9, False),
    ("88", "San Andres y Providencia", 12.5567, -81.7185, 11, False),
    ("68", "Santander", 6.6437, -73.6536, 8, False),
    ("70", "Sucre", 8.8140, -74.7233, 9, False),
    ("73", "Tolima", 4.0925, -75.1545, 8, False),
    ("76", "Valle del Cauca", 3.8009, -76.6413, 8, False),
    ("97", "Vaupes", 0.8554, -70.8120, 7, False),
    ("99", "Vichada", 4.4234, -69.2878, 7, False),
]


def ensure_seed_data(db: Session) -> None:
    """Inicializa y puebla automáticamente las 12 tablas en MySQL o PostgreSQL (Neon)."""
    now = utcnow()

    # 1. Roles
    roles = {r.nombre: r for r in db.query(Rol).all()}
    if not roles:
        for name, desc in [
            ("Administrador", "Gestiona infraestructura virtual, usuarios, reglas de alerta y Simulador IoT."),
            ("Biologo", "Analiza series historicas, valida avistamientos bioticos, calcula indices y exporta reportes."),
            ("Guardaparque", "Supervisa el Mapa Ecologico en vivo, recibe alertas criticas y atiende incidentes."),
        ]:
            db.add(Rol(nombre=name, descripcion=desc))
        db.commit()
        roles = {r.nombre: r for r in db.query(Rol).all()}

    # 2. Usuarios iniciales (bcrypt)
    demo_users = [
        ("Kevin Alexis Figueroa", "admin@ecovision.co", "Admin2026!", "Administrador"),
        ("Dra. Camila Rojas", "biologo@ecovision.co", "Biologo2026!", "Biologo"),
        ("Carlos Andres Mendez", "guardaparque@ecovision.co", "Guarda2026!", "Guardaparque"),
    ]
    for full_name, email, pwd, role_name in demo_users:
        if not db.query(Usuario).filter(Usuario.correo == email).first() and role_name in roles:
            db.add(
                Usuario(
                    id_rol=roles[role_name].id_rol,
                    nombre_completo=full_name,
                    correo=email,
                    password_hash=hash_password(pwd),
                    acepto_terminos=True,
                    fecha_aceptacion_terminos=now,
                    activo=True,
                )
            )
    db.commit()

    # 3. 32 Departamentos de Colombia + Bogotá D.C.
    if db.query(Departamento).count() == 0:
        for dane, nombre, lat, lng, zoom, activo in COLOMBIA_DEPARTAMENTOS:
            db.add(
                Departamento(
                    codigo_dane=dane,
                    nombre=nombre,
                    latitud_centro=lat,
                    longitud_centro=lng,
                    zoom_mapa=zoom,
                    activo=activo,
                )
            )
        db.commit()

    huila = db.query(Departamento).filter(Departamento.codigo_dane == "41").first()

    # 4. Reservas piloto del Huila
    if huila and db.query(Reserva).count() == 0:
        reservas_seed = [
            (
                "Bosque Seco La Tatacoa",
                "Bosque Seco Tropical",
                33000.00,
                '{"type":"Polygon","coordinates":[[[-75.23,3.28],[-75.10,3.28],[-75.10,3.18],[-75.23,3.18],[-75.23,3.28]]]}',
            ),
            (
                "PNN Cueva de los Guacharos",
                "Bosque Andino Humedo",
                9000.00,
                '{"type":"Polygon","coordinates":[[[-76.08,1.66],[-75.97,1.66],[-75.97,1.56],[-76.08,1.56],[-76.08,1.66]]]}',
            ),
            (
                "PNR Siberia Ceibas",
                "Bosque Subandino y Paramo",
                26200.00,
                '{"type":"Polygon","coordinates":[[[-75.16,2.92],[-75.04,2.92],[-75.04,2.80],[-75.16,2.80],[-75.16,2.92]]]}',
            ),
            (
                "Corredor Ribereno Magdalena - Neiva",
                "Humedal y Bosque Ribereno",
                4200.00,
                '{"type":"Polygon","coordinates":[[[-75.34,2.99],[-75.25,2.99],[-75.25,2.90],[-75.34,2.90],[-75.34,2.99]]]}',
            ),
        ]
        for nombre, eco, area, geojson in reservas_seed:
            db.add(
                Reserva(
                    id_departamento=huila.id_departamento,
                    nombre=nombre,
                    tipo_ecosistema=eco,
                    area_hectareas=area,
                    poligono_geojson=geojson,
                    activa=True,
                )
            )
        db.commit()

    # 5. Dispositivos piloto en Huila
    if huila and db.query(Dispositivo).count() == 0:
        res_map = {r.nombre: r.id_reserva for r in db.query(Reserva).all()}
        disps_seed = [
            ("HUI-TAT-001", "Estacion Tatacoa Cuzco", "Bosque Seco La Tatacoa", "Abierto", 3.2339, -75.1636, 92),
            ("HUI-GUA-002", "Estacion Guacharos Dosel", "PNN Cueva de los Guacharos", "Dosel", 1.6152, -76.0285, 84),
            ("HUI-SIB-003", "Estacion Siberia Sotobosque", "PNR Siberia Ceibas", "Sotobosque", 2.8620, -75.1050, 76),
            ("HUI-MAG-004", "Estacion Ribera Magdalena", "Corredor Ribereno Magdalena - Neiva", "Ribera", 2.9420, -75.2940, 18),
            ("HUI-GUA-005", "Estacion Sendero Suelo", "PNN Cueva de los Guacharos", "Suelo", 1.6010, -76.0110, 65),
        ]
        for code, nombre, rname, estrato, lat, lng, bat in disps_seed:
            db.add(
                Dispositivo(
                    id_departamento=huila.id_departamento,
                    id_reserva=res_map.get(rname),
                    codigo_nodo=code,
                    nombre=nombre,
                    estrato=estrato,
                    latitud=lat,
                    longitud=lng,
                    bateria_pct=bat,
                    estado_conexion="En linea",
                    ultima_comunicacion=now,
                )
            )
        db.commit()

    # 6. Sensores
    if db.query(Sensor).count() == 0:
        d_map = {d.codigo_nodo: d.id_dispositivo for d in db.query(Dispositivo).all()}
        sensores_seed = [
            ("HUI-TAT-001", "SN-TEMP-01", "Temperatura", "°C", 22.0, 36.0),
            ("HUI-TAT-001", "SN-HUM-01", "Humedad_Relativa", "%HR", 35.0, 75.0),
            ("HUI-TAT-001", "SN-PAR-01", "Radiacion_PAR", "umol/m2/s", 200.0, 1800.0),
            ("HUI-GUA-002", "SN-TEMP-02", "Temperatura", "°C", 14.0, 24.0),
            ("HUI-GUA-002", "SN-BIO-02", "Bioacustica", "dBA", 30.0, 68.0),
            ("HUI-GUA-002", "SN-CAM-02", "Camara_Trampa", "eventos", 0.0, 20.0),
            ("HUI-SIB-003", "SN-TEMP-03", "Temperatura", "°C", 15.0, 26.0),
            ("HUI-SIB-003", "SN-HUM-03", "Humedad_Relativa", "%HR", 60.0, 95.0),
            ("HUI-SIB-003", "SN-BIO-03", "Bioacustica", "dBA", 28.0, 65.0),
            ("HUI-MAG-004", "SN-TEMP-04", "Temperatura", "°C", 21.0, 34.0),
            ("HUI-MAG-004", "SN-SUE-04", "Humedad_Suelo", "%", 25.0, 80.0),
            ("HUI-GUA-005", "SN-SUE-05", "Humedad_Suelo", "%", 40.0, 90.0),
            ("HUI-GUA-005", "SN-CAM-05", "Camara_Trampa", "eventos", 0.0, 15.0),
        ]
        for nodo, scode, stipo, unit, rmin, rmax in sensores_seed:
            if nodo in d_map:
                db.add(
                    Sensor(
                        id_dispositivo=d_map[nodo],
                        codigo_sensor=scode,
                        tipo_sensor=stipo,
                        unidad_medida=unit,
                        rango_min_normal=rmin,
                        rango_max_normal=rmax,
                        activo=True,
                    )
                )
        db.commit()

    # 7. Especies nativas del Huila
    if db.query(Especie).count() == 0:
        especies_seed = [
            ("Leopardus pardalis", "Ocelote", "Mamifero", "LC"),
            ("Steatornis caripensis", "Guacharo", "Ave", "LC"),
            ("Tremarctos ornatus", "Oso de Anteojos", "Mamifero", "VU"),
            ("Alouatta seniculus", "Mono Aullador Rojo", "Mamifero", "LC"),
            ("Chlorostilbon melanorhynchus", "Colibri Esmeralda", "Ave", "LC"),
            ("Centrolene buckleyi", "Rana de Cristal", "Anfibio", "VU"),
            ("Iguana iguana", "Iguana Verde", "Reptil", "LC"),
            ("Odocoileus virginianus", "Venado Cola Blanca", "Mamifero", "LC"),
        ]
        for sci, com, grp, uicn in especies_seed:
            db.add(Especie(nombre_cientifico=sci, nombre_comun=com, grupo_biologico=grp, estado_conservacion=uicn))
        db.commit()

    # 8. Reglas de umbral iniciales
    if db.query(ReglaUmbral).count() == 0:
        s_map = {s.codigo_sensor: s.id_sensor for s in db.query(Sensor).all()}
        reglas_seed = [
            ("SN-TEMP-01", ">", 39.0, "Critica"),
            ("SN-BIO-02", ">", 75.0, "Critica"),
            ("SN-BIO-03", ">", 75.0, "Critica"),
            ("SN-SUE-04", "<", 20.0, "Advertencia"),
        ]
        for scode, op, lim, sev in reglas_seed:
            if scode in s_map:
                db.add(ReglaUmbral(id_sensor=s_map[scode], operador=op, valor_limite=lim, severidad=sev, activa=True))
        db.commit()

    # 9. Mediciones históricas + 2 alertas IA iniciales
    if db.query(Medicion).count() == 0:
        sensores = db.query(Sensor).all()
        rng = random.Random(42)
        sample_meds = []
        for s in sensores:
            rmin, rmax = float(s.rango_min_normal), float(s.rango_max_normal)
            mid = (rmin + rmax) / 2.0
            spread = max((rmax - rmin) * 0.18, 0.5)
            for i in range(18, 0, -1):
                ts = now - timedelta(minutes=i * 20)
                val = round(mid + rng.uniform(-spread, spread), 2)
                sample_meds.append(
                    Medicion(
                        id_sensor=s.id_sensor,
                        valor=val,
                        es_anomalia_ia=False,
                        puntaje_anomalia=round(rng.uniform(0.1, 1.4), 3),
                        origen_flujo="MQTT_NodeRED",
                        fecha_hora_utc=ts,
                    )
                )
        db.add_all(sample_meds)
        db.commit()

        bio_sensor = db.query(Sensor).filter(Sensor.codigo_sensor == "SN-BIO-02").first()
        temp_sensor = db.query(Sensor).filter(Sensor.codigo_sensor == "SN-TEMP-01").first()
        if bio_sensor:
            m1 = Medicion(
                id_sensor=bio_sensor.id_sensor,
                valor=84.6,
                es_anomalia_ia=True,
                puntaje_anomalia=5.42,
                origen_flujo="MQTT_NodeRED",
                fecha_hora_utc=now - timedelta(minutes=12),
            )
            db.add(m1)
            db.flush()
            db.add(
                Alerta(
                    id_medicion=m1.id_medicion,
                    origen="IA_Anomalia",
                    severidad="Critica",
                    mensaje="Anomalía IA detectada (Bioacustica: 84.60 dBA) en HUI-GUA-002 (Dosel) — Score IA=5.42",
                    estado="Abierta",
                    creada_en=m1.fecha_hora_utc,
                )
            )
        if temp_sensor:
            m2 = Medicion(
                id_sensor=temp_sensor.id_sensor,
                valor=41.2,
                es_anomalia_ia=True,
                puntaje_anomalia=4.85,
                origen_flujo="MQTT_NodeRED",
                fecha_hora_utc=now - timedelta(minutes=25),
            )
            db.add(m2)
            db.flush()
            db.add(
                Alerta(
                    id_medicion=m2.id_medicion,
                    origen="IA_Anomalia",
                    severidad="Critica",
                    mensaje="Anomalía IA detectada (Temperatura: 41.20 °C) en HUI-TAT-001 (Abierto) — Score IA=4.85",
                    estado="En Atencion",
                    nota_resolucion="Guardaparque en verificación de dosel y radiación solar en sector Cuzco.",
                    creada_en=m2.fecha_hora_utc,
                )
            )
        db.commit()

    # 10. Registros bióticos iniciales
    if db.query(RegistroBiotico).count() == 0:
        dispositivos = db.query(Dispositivo).all()
        especies = db.query(Especie).all()
        biologo = db.query(Usuario).filter(Usuario.correo == "biologo@ecovision.co").first()
        if dispositivos and especies:
            seed_bioticos = [
                (0, 0, "Imagen", "cam_tatacoa_ocelote_01.jpg", 96.4, "Validado", 5),
                (1, 1, "Audio", "bio_guacharo_02.wav", 94.8, "Validado", 4),
                (1, 2, "Imagen", "cam_guacharos_oso_03.jpg", 91.2, "Validado", 3),
                (2, 3, "Audio", "bio_siberia_aullador_04.wav", 97.1, "Validado", 2),
                (2, 4, "Imagen", "cam_siberia_colibri_05.jpg", 88.5, "Pendiente", 2),
                (3, 6, "Imagen", "cam_magdalena_iguana_06.jpg", 93.0, "Validado", 1),
                (4, 5, "Audio", "bio_sendero_rana_07.wav", 86.2, "Pendiente", 1),
                (0, 7, "Imagen", "cam_tatacoa_venado_08.jpg", 92.7, "Validado", 1),
                (1, 1, "Audio", "bio_guacharo_09.wav", 95.3, "Validado", 1),
                (2, 3, "Audio", "bio_siberia_aullador_10.wav", 90.4, "Pendiente", 0),
            ]
            for d_idx, e_idx, tipo, ruta, conf, est, hrs in seed_bioticos:
                db.add(
                    RegistroBiotico(
                        id_dispositivo=dispositivos[d_idx % len(dispositivos)].id_dispositivo,
                        id_especie=especies[e_idx % len(especies)].id_especie,
                        tipo_evidencia=tipo,
                        ruta_archivo=ruta,
                        confianza_ia_pct=conf,
                        estado_validacion=est,
                        validado_por=biologo.id_usuario if est == "Validado" and biologo else None,
                        fecha_hora_utc=now - timedelta(hours=hrs, minutes=15),
                    )
                )
            db.commit()
