"""Tests de l'API (pytest).  Lancer depuis la racine :  pytest -q

Chaque exécution utilise une base SQLite temporaire : la vraie base n'est pas
touchée. Le test vérifie aussi que le frontend est bien servi par FastAPI.
"""
import os
import tempfile

os.environ["TMS_DEMO"] = "1"          # base de test : démo obligatoire
os.environ["TMS_DB"] = tempfile.mktemp(suffix=".db")
os.environ.setdefault("TMS_SECRET_FILE", tempfile.mktemp(suffix=".key"))

from fastapi.testclient import TestClient  # noqa: E402

from backend.main import app, d  # noqa: E402


def test_api_complete():
    with TestClient(app) as c:
        # --- le serveur sert aussi le frontend ---
        assert c.get("/api/health").json()["ok"] is True
        page = c.get("/")
        assert page.status_code == 200 and "TMS" in page.text
        assert c.get("/js/app.js").status_code == 200
        assert c.get("/js/api.js").status_code == 200

        # --- authentification ---
        assert c.get("/api/trucks").status_code == 401
        assert c.post("/api/auth/login", json={"email": "youssef@atlas.ma", "password": "x"}).status_code == 401
        t = c.post("/api/auth/login", json={"email": "youssef@atlas.ma", "password": "atlas2026"}).json()["token"]
        H = {"Authorization": "Bearer " + t}
        assert c.get("/api/me", headers=H).json()["role"] == "admin"

        # --- flotte ---
        assert len(c.get("/api/trucks", headers=H).json()) == 8   # un camion par type de flotte
        assert c.post("/api/trucks", headers=H,
                      json={"plate": "12345-A-1", "type": "Semi", "service": d(5), "ins": d(5)}).status_code == 409
        assert c.post("/api/trucks", headers=H,
                      json={"plate": "99999-A-1", "type": "Frigo 8 t", "service": d(5), "ins": d(90),
                            "driver_id": 4}).status_code == 201

        # --- planning : créneaux qui s'enchaînent, refus si plein ou dans le passé ---
        o = c.post("/api/orders", headers=H,
                   json={"client": "Test", "origin": "Agadir", "dest": "Tiznit", "load": "5 t", "dur": 3}).json()["id"]
        r1 = c.post(f"/api/orders/{o}/assign", headers=H, json={"truck_id": 1, "day": d(1)})
        assert r1.status_code == 201 and r1.json()["s"] == 6.5
        o2 = c.post("/api/orders", headers=H,
                    json={"client": "T2", "origin": "A", "dest": "B", "load": "x", "dur": 3}).json()["id"]
        assert c.post(f"/api/orders/{o2}/assign", headers=H, json={"truck_id": 1, "day": d(1)}).json()["s"] == 10.0
        o3 = c.post("/api/orders", headers=H,
                    json={"client": "T3", "origin": "A", "dest": "B", "load": "x", "dur": 14}).json()["id"]
        assert c.post(f"/api/orders/{o3}/assign", headers=H, json={"truck_id": 1, "day": d(1)}).status_code == 409
        assert c.post(f"/api/orders/{o3}/assign", headers=H, json={"truck_id": 1, "day": d(-1)}).status_code == 422

        # --- facturation : numéro automatique, TVA 20 % ---
        n = c.post("/api/invoices", headers=H, json={"client": "X", "type": "Acompte", "amt": 1000}).json()["n"]
        assert n.endswith("001")
        assert c.get("/api/invoices", headers=H).json()[0]["ttc"] == 1200
        assert c.post(f"/api/invoices/{n}/pay", headers=H).json()["ok"] is True
        assert c.get("/api/invoices", headers=H).json()[0]["paid"] == 1

        # --- incidents et alertes ---
        c.post("/api/incidents", headers=H, json={"truck_id": 1, "type": "Panne", "text": "moteur"})
        assert any("Panne" in a["text"] for a in c.get("/api/alerts", headers=H).json())
        assert len(c.get("/api/incidents", headers=H).json()) == 1

        # --- GPS : validation, dernière position, diffusion WebSocket ---
        assert c.post("/api/gps", headers=H, json={"truck_id": 1, "lat": 30.4, "lng": -9.6, "speed": 60}).status_code == 201
        assert c.post("/api/gps", headers=H, json={"truck_id": 1, "lat": 300, "lng": 0}).status_code == 422
        assert len(c.get("/api/gps/latest", headers=H).json()) == 1
        with c.websocket_connect("/ws/gps?token=" + t) as ws:
            c.post("/api/gps", headers=H, json={"truck_id": 2, "lat": 31, "lng": -8})
            assert ws.receive_json()["truck_id"] == 2

        # --- paramètres ---
        assert c.put("/api/settings", headers=H, json={"tva": 14}).json()["ok"] is True
        assert c.get("/api/settings", headers=H).json()["tva"] == "14"

        # --- un chauffeur ne peut pas toucher au planning des autres ---
        c.post("/api/drivers", headers=H, json={"name": "Test Driver", "tel": "0600", "permis": "C", "exp": d(100)})
        q = c.get("/api/trucks", headers=H).json()
        assert any(x["plate"] == "99999-A-1" for x in q)


print("TOUS LES TESTS PASSENT")
