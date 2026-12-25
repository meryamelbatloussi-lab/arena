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

        # --- données de démonstration présentes ---
        trucks = c.get("/api/trucks", headers=H).json()
        assert len(trucks) == 4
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
