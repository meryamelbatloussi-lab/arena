"""Test du fichier unique tms-single.py (aucune dépendance hors stdlib).

Le serveur est réellement démarré (sous-processus) puis interrogé en HTTP :
c'est le même contrat que l'API FastAPI de backend/main.py.

    pytest -q            (tous les tests)
    pytest backend/tests/test_single_file.py -q
"""
import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx
import pytest

ROOT = Path(__file__).resolve().parents[2]   # racine du projet
SINGLE = ROOT / "tms-single.py"

pytestmark = pytest.mark.skipif(
    not SINGLE.exists(), reason="tms-single.py absent : lancer python scripts/build_single.py"
)


def free_port() -> int:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


@pytest.fixture(scope="module")
def base_url():
    port = free_port()
    db = tempfile.mktemp(suffix=".db")
    env = dict(os.environ, PYTHONUNBUFFERED="1")
    proc = subprocess.Popen(
        [sys.executable, str(SINGLE), "--port", str(port), "--no-browser", "--db", db],
        cwd=str(ROOT), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    url = f"http://127.0.0.1:{port}"
    for _ in range(150):
        try:
            if httpx.get(url + "/api/health", timeout=0.5).json().get("ok"):
                break
        except Exception:
            time.sleep(0.1)
    else:
        proc.kill()
        raise RuntimeError("le serveur mono-fichier n'a pas démarré")
    yield url
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()


def test_fichier_unique(base_url):
    with httpx.Client(base_url=base_url, timeout=10) as c:
        # --- frontend servi par le même fichier ---
        page = c.get("/")
        assert page.status_code == 200 and "TMS" in page.text
        assert "login" in page.text
        assert c.get("/js/app.js").status_code == 200
        assert c.get("/js/api.js").status_code == 200
        assert c.get("/js/inconnu.js").status_code == 404

        # --- authentification ---
        assert c.get("/api/trucks").status_code == 401
        assert c.post("/api/auth/login", json={"email": "youssef@atlas.ma", "password": "x"}).status_code == 401
        tok = c.post("/api/auth/login",
                     json={"email": "youssef@atlas.ma", "password": "atlas2026"}).json()["token"]
        H = {"Authorization": "Bearer " + tok}
        assert c.get("/api/me", headers=H).json()["role"] == "admin"
        assert c.get("/api/trucks", headers={"Authorization": "Bearer faux.jeton"}).status_code == 401

        # --- alertes : camion seul / chauffeur seul / aucun ---
        assert c.post("/api/incidents", headers=H, json={"truck_id": 1, "type": "Panne",
                                                         "text": "camion seul", "driver_id": None}).status_code == 201
        drv = c.get("/api/drivers", headers=H).json()[0]
        r = c.post("/api/incidents", headers=H, json={"type": "Retard", "text": "chauffeur seul",
                                                     "driver_id": drv["id"]})
        assert r.status_code == 201 and r.json()["truck_id"] is None
        assert c.post("/api/incidents", headers=H, json={"type": "Autre", "text": "rien"}).status_code == 400
        inc = c.get("/api/incidents", headers=H).json()
        assert any(i["text"] == "chauffeur seul" and i["truck_id"] is None for i in inc)

        # --- maintenance : synthèse, plein, pièce ---
        m = c.get("/api/maintenance", headers=H).json()
        assert len(m) == 8 and {"plate", "km", "fuel_liters", "parts_count", "conso"} <= set(m[0])
        t0 = m[0]["truck_id"]
        assert c.post("/api/fuel", headers=H, json={"truck_id": t0, "date": "2027-01-05",
                                                    "liters": 90, "price": 1200,
                                                    "km": 999999}).status_code == 201
        assert c.post("/api/parts", headers=H, json={"truck_id": t0, "date": "2027-01-05",
                                                     "name": "Pneu", "qty": 2,
                                                     "cost": 3800, "km": 999999}).status_code == 201
        m2 = c.get("/api/maintenance", headers=H).json()[0]
        assert m2["fuel_liters"] >= 90 and m2["parts_cost"] >= 3800

        # --- données de démonstration présentes ---
        trucks = c.get("/api/trucks", headers=H).json()
        assert len(trucks) == 8                     # un camion par type de flotte
        assert len(c.get("/api/trips", headers=H).json()) >= 10
        assert len(c.get("/api/invoices", headers=H).json()) == 7

        # --- règles métier ---
        assert c.post("/api/trucks", headers=H, json={
            "plate": "12345-A-1", "type": "Semi", "service": "2027-01-01", "ins": "2027-01-01"}).status_code == 409
        order = c.post("/api/orders", headers=H, json={
            "client": "Test mono-fichier", "origin": "Agadir", "dest": "Tiznit",
            "load": "5 t", "dur": 3}).json()["id"]
        r = c.post(f"/api/orders/{order}/assign", headers=H, json={"truck_id": 1, "day": "2030-01-02"})
        assert r.status_code == 201 and r.json()["s"] == 6.5
        assert c.post(f"/api/orders/{order}/assign", headers=H,
                      json={"truck_id": 1, "day": "2030-01-02"}).status_code == 404   # déjà affectée
        order2 = c.post("/api/orders", headers=H, json={
            "client": "T2", "origin": "A", "dest": "B", "load": "x", "dur": 20}).json()["id"]
        assert c.post(f"/api/orders/{order2}/assign", headers=H,
                      json={"truck_id": 1, "day": "2030-01-02"}).status_code == 409     # créneau plein
        assert c.post(f"/api/orders/{order2}/assign", headers=H,
                      json={"truck_id": 1, "day": "2020-01-02"}).status_code == 422     # passé

        # --- facturation (TVA 20 %) ---
        avant = [f["n"] for f in c.get("/api/invoices", headers=H).json()]
        n = c.post("/api/invoices", headers=H, json={
            "client": "X", "type": "Acompte", "amt": 1000}).json()["n"]
        assert n.startswith(f"FAC-{time.strftime('%Y')}-") and n not in avant
        factures = c.get("/api/invoices", headers=H).json()
        assert next(f for f in factures if f["n"] == n)["ttc"] == 1200
        assert c.post(f"/api/invoices/{n}/pay", headers=H).json()["ok"] is True

        # --- incidents / alertes ---
        c.post("/api/incidents", headers=H, json={"truck_id": 1, "type": "Panne", "text": "moteur"})
        assert any("Panne" in a["text"] for a in c.get("/api/alerts", headers=H).json())

        # --- GPS ---
        assert c.post("/api/gps", headers=H,
                      json={"truck_id": 1, "lat": 30.4, "lng": -9.6, "speed": 60}).status_code == 201
        assert c.post("/api/gps", headers=H, json={"truck_id": 1, "lat": 300, "lng": 0}).status_code == 422
        assert len(c.get("/api/gps/latest", headers=H).json()) == 1
        assert c.get("/ws/gps").status_code == 404          # pas de WebSocket : repli polling

        # --- paramètres ---
        assert c.put("/api/settings", headers=H, json={"tva": 14}).json()["ok"] is True
        assert c.get("/api/settings", headers=H).json()["tva"] == "14"

        # --- route inconnue ---
        assert c.get("/api/inexistant").status_code == 404


def test_nouveautes(base_url):
    """Nouveautés : chauffeur modifiable/supprimable + rapport, délai de livraison, catalogue."""
    with httpx.Client(base_url=base_url, timeout=10) as c:
        tok = c.post("/api/auth/login",
                     json={"email": "youssef@atlas.ma", "password": "atlas2026"}).json()["token"]
        H = {"Authorization": "Bearer " + tok}

        # --- photos des types embarquées dans le fichier unique ---
        img = c.get("/img/type-semi.jpg")
        assert img.status_code == 200 and img.headers["content-type"].startswith("image/jpeg")
        assert len(img.content) > 5000
        assert c.get("/img/inconnu.jpg").status_code == 404

        # --- chauffeur : modification ---
        drv = c.get("/api/drivers", headers=H).json()[0]
        assert c.put(f"/api/drivers/{drv['id']}", headers=H,
                     json={"name": "Hassan Benali Jr", "note": 4.2}).json()["ok"] is True
        got = next(d for d in c.get("/api/drivers", headers=H).json() if d["id"] == drv["id"])
        assert got["name"] == "Hassan Benali Jr" and got["note"] == 4.2
        assert c.put("/api/drivers/9999", headers=H, json={"name": "X"}).status_code == 404

        # --- accident rattaché au chauffeur -> rapport ---
        c.post("/api/incidents", headers=H, json={
            "truck_id": drv["truck_id"], "type": "Accident", "text": "aile froissée",
            "driver_id": drv["id"]})
        rep = c.get(f"/api/drivers/{drv['id']}/report", headers=H).json()
        assert rep["stats"]["accidents"] >= 1
        assert any(i["type"] == "Accident" for i in rep["incidents"])
        assert rep["driver"]["name"] == "Hassan Benali Jr"

        # --- chauffeur : suppression ---
        new = c.post("/api/drivers", headers=H, json={
            "name": "Temporaire", "tel": "0600000000", "permis": "C", "exp": "2030-01-01"}).json()["id"]
        assert c.delete(f"/api/drivers/{new}", headers=H).json()["ok"] is True
        assert all(d["id"] != new for d in c.get("/api/drivers", headers=H).json())

        # --- délai de livraison ---
        oid = c.post("/api/orders", headers=H, json={
            "client": "Délai SA", "origin": "Casablanca", "dest": "Fès", "load": "3 t",
            "dur": 4, "deadline": "2030-01-05"}).json()["id"]
        tard = c.post(f"/api/orders/{oid}/assign", headers=H,
                      json={"truck_id": 2, "day": "2030-01-06"})
        assert tard.status_code == 422 and "lai" in tard.json()["detail"]
        ok = c.post(f"/api/orders/{oid}/assign", headers=H,
                    json={"truck_id": 2, "day": "2030-01-04", "driver_id": drv["id"]})
        assert ok.status_code == 201 and ok.json()["driver_id"] == drv["id"]
        semaine = c.get("/api/trips", headers=H, params={"week_start": "2029-12-31"}).json()
        trip = next(t for t in semaine if t["id"] == ok.json()["trip_id"])
        assert trip["driver_id"] == drv["id"]

        # --- commande déjà hors délai -> alerte ---
        c.post("/api/orders", headers=H, json={
            "client": "Retard SA", "origin": "Agadir", "dest": "Rabat", "load": "2 t",
            "dur": 5, "deadline": "2020-01-01"})
        alertes = c.get("/api/alerts", headers=H).json()
        assert any("délai dépassé" in a["text"] for a in alertes)

        # --- le chauffeur par défaut suit le camion ---
        oid2 = c.post("/api/orders", headers=H, json={
            "client": "Auto SA", "origin": "Agadir", "dest": "Tiznit", "load": "1 t",
            "dur": 2, "deadline": "2030-02-01"}).json()["id"]
        r2 = c.post(f"/api/orders/{oid2}/assign", headers=H, json={"truck_id": 1, "day": "2030-01-30"})
        assert r2.status_code == 201 and r2.json()["driver_id"] == drv["id"]   # chauffeur du camion 1
