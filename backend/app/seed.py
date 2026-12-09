from datetime import timedelta
import random
from sqlalchemy.orm import Session

from app.models import (
    Alerta,
    Dispositivo,
    Especie,
    Medicion,
    RegistroBiotico,
    Rol,
    Sensor,
    Usuario,
    utcnow,
)
from app.security import hash_password


def ensure_seed_data(db: Session) -> None:
    """Garantiza usuarios demo con bcrypt real, mediciones históricas y avistamientos iniciales."""
    roles = {r.nombre: r for r in db.query(Rol).all()}
    if not roles:
        for rid, name, desc in [
            (1, "Administrador", "Gestiona infraestructura virtual, usuarios, reglas de alerta y Simulador IoT."),
            (2, "Biologo", "Analiza series historicas, valida avistamientos bioticos, calcula indices y exporta reportes."),
            (3, "Guardaparque", "Supervisa el Mapa Ecologico en vivo, recibe alertas criticas y atiende incidentes."),
        ]:
            r = Rol(id_rol=rid, nombre=name, descripcion=desc)
            db.add(r)
        db.commit()
        roles = {r.nombre: r for r in db.query(Rol).all()}

    demo_users = [
        ("Kevin Alexis Figueroa", "admin@ecovision.co", "Admin2026!", "Administrador"),
        ("Dra. Camila Rojas", "biologo@ecovision.co", "Biologo2026!", "Biologo"),
        ("Carlos Andres Mendez", "guardaparque@ecovision.co", "Guarda2026!", "Guardaparque"),
    ]
    now = utcnow()
    for full_name, email, pwd, role_name in demo_users:
        exists = db.query(Usuario).filter(Usuario.correo == email).first()
        if not exists and role_name in roles:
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

    # Sembrar mediciones históricas si la tabla está vacía
    if db.query(Medicion).count() == 0:
        sensores = db.query(Sensor).all()
        rng = random.Random(42)
        sample_meds = []
        for s in sensores:
            rmin = float(s.rango_min_normal)
            rmax = float(s.rango_max_normal)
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

        # Agregar 2 anomalías históricas de ejemplo con sus alertas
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
                    mensaje="Anomalía bioacústica IA: pico de 84.6 dBA en Estación Guácharos (posible motosierra)",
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
                    mensaje="Pico térmico anómalo IA: 41.2 °C en Bosque Seco La Tatacoa",
                    estado="En Atencion",
                    nota_resolucion="Guardaparque en verificación de dosel y radiación solar en sector Cuzco.",
                    creada_en=m2.fecha_hora_utc,
                )
            )
        db.commit()

    # Sembrar registros bióticos si la tabla está vacía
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
