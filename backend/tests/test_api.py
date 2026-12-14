import uuid
from fastapi.testclient import TestClient

from app.main import app


def _login(client: TestClient, rol: str) -> dict:
    creds = {
        "Administrador": ("admin@ecovision.co", "Admin2026!"),
        "Biologo": ("biologo@ecovision.co", "Biologo2026!"),
        "Guardaparque": ("guardaparque@ecovision.co", "Guarda2026!"),
    }
    correo, password = creds[rol]
    r = client.post("/api/v1/auth/login", json={"correo": correo, "password": password})
    assert r.status_code == 200, r.text
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health():
    with TestClient(app) as client:
        r = client.get("/api/v1/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"


def test_auth_register_terms_and_forgot_password():
    with TestClient(app) as client:
        email = f"test_{uuid.uuid4().hex[:8]}@ecovision.co"
        # Sin aceptar términos debe fallar (RF-02)
        r_fail = client.post(
            "/api/v1/auth/register",
            json={
                "nombre_completo": "Usuario Prueba",
                "correo": email,
                "password": "Password123!",
                "rol": "Biologo",
                "acepto_terminos": False,
            },
        )
        assert r_fail.status_code == 400

        # Con términos aceptados debe crear cuenta y devolver JWT (RF-01, RF-02)
        r_ok = client.post(
            "/api/v1/auth/register",
            json={
                "nombre_completo": "Usuario Prueba",
                "correo": email,
                "password": "Password123!",
                "rol": "Biologo",
                "acepto_terminos": True,
            },
        )
        assert r_ok.status_code == 201
        data = r_ok.json()
        assert "access_token" in data
        assert data["user"]["acepto_terminos"] is True

        # Recuperación de contraseña (RF-04)
        r_forgot = client.post("/api/v1/auth/forgot-password", json={"correo": email})
        assert r_forgot.status_code == 200
        reset_token = r_forgot.json()["reset_token"]

        r_reset = client.post(
            "/api/v1/auth/reset-password",
            json={"token": reset_token, "nueva_password": "NewPassword456!"},
        )
        assert r_reset.status_code == 200

        # Reutilización de token debe fallar (RNF-06)
        r_reuse = client.post(
            "/api/v1/auth/reset-password",
            json={"token": reset_token, "nueva_password": "AnotherPassword789!"},
        )
        assert r_reuse.status_code == 400


def test_rbac_enforcement():
    with TestClient(app) as client:
        guarda_headers = _login(client, "Guardaparque")
        admin_headers = _login(client, "Administrador")

        # Guardaparque NO puede listar usuarios admin (RF-27 / RNF-03)
        r_forbid = client.get("/api/v1/admin/usuarios", headers=guarda_headers)
        assert r_forbid.status_code == 403

        # Administrador SÍ puede
        r_ok = client.get("/api/v1/admin/usuarios", headers=admin_headers)
        assert r_ok.status_code == 200
        assert len(r_ok.json()) >= 3


def test_territorio_33_departamentos_and_huila_activo():
    with TestClient(app) as client:
        headers = _login(client, "Biologo")
        r = client.get("/api/v1/territorio/departamentos", headers=headers)
        assert r.status_code == 200
        deptos = r.json()
        assert len(deptos) == 33
        activos = [d for d in deptos if d["activo"]]
        assert len(activos) == 1
        assert activos[0]["nombre"] == "Huila"

        r_map = client.get("/api/v1/territorio/mapa-resumen", headers=headers)
        assert r_map.status_code == 200
        mapa = r_map.json()
        assert mapa["departamento"]["nombre"] == "Huila"
        assert mapa["kpis"]["dispositivos_totales"] >= 5


def test_dispositivos_sensores_crud_and_ai_anomaly_alert():
    with TestClient(app) as client:
        admin_headers = _login(client, "Administrador")
        guarda_headers = _login(client, "Guardaparque")

        # Inyectar pico anómalo (motosierra 86.4 dBA)
        r_sc = client.post(
            "/api/v1/telemetry/simulator/scenario",
            headers=admin_headers,
            json={"escenario": "motosierra"},
        )
        assert r_sc.status_code == 200
        res = r_sc.json()
        assert res["es_anomalia_ia"] is True
        assert res["ia_latency_ms"] < 200.0
        assert res["alertas_generadas"] >= 1

        # Guardaparque consulta alertas y resuelve una con nota >= 10 chars (HU55)
        r_al = client.get("/api/v1/alertas", headers=guarda_headers)
        assert r_al.status_code == 200
        alerta_id = r_al.json()["items"][0]["id_alerta"]

        r_upd = client.patch(
            f"/api/v1/alertas/{alerta_id}/estado",
            headers=guarda_headers,
            json={
                "estado": "En Atencion",
                "nota_resolucion": "Patrullaje despachado al sector Guacharos por alerta acustica.",
            },
        )
        assert r_upd.status_code == 200
        assert r_upd.json()["estado"] == "En Atencion"


def test_biodiversity_shannon_and_exports():
    with TestClient(app) as client:
        bio_headers = _login(client, "Biologo")

        r_idx = client.get("/api/v1/mediciones/biodiversidad/indices", headers=bio_headers)
        assert r_idx.status_code == 200
        idx = r_idx.json()
        assert idx["riqueza_especies_s"] > 0
        assert idx["indice_shannon_h"] > 0

        r_csv = client.get("/api/v1/mediciones/export/csv", headers=bio_headers)
        assert r_csv.status_code == 200
        assert "ID Medicion" in r_csv.text

        r_pdf = client.get("/api/v1/mediciones/export/pdf", headers=bio_headers)
        assert r_pdf.status_code == 200
        assert r_pdf.content.startswith(b"%PDF")
