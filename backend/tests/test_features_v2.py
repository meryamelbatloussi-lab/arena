"""Tests des nouveautés côté FastAPI (mêmes règles que le fichier unique) :
chauffeur modifiable/supprimable + rapport, délai de livraison, photos des types.
"""
import os
import tempfile

os.environ["TMS_DEMO"] = "1"          # base de test : démo obligatoire
os.environ["TMS_DB"] = tempfile.mktemp(suffix=".db")
os.environ.setdefault("TMS_SECRET_FILE", tempfile.mktemp(suffix=".key"))

from fastapi.testclient import TestClient  # noqa: E402

from backend.main import app, d  # noqa: E402


def test_nouveautes_api():
    with TestClient(app) as c:
        t = c.post("/api/auth/login",
                   json={"email": "youssef@atlas.ma", "password": "atlas2026"}).json()["token"]
        H = {"Authorization": "Bearer " + t}

        # --- photos du catalogue servies par le frontend ---
        img = c.get("/img/type-frigo.jpg")
        assert img.status_code == 200 and img.headers["content-type"].startswith("image/jpeg")

        # --- camion : modification (plaque, type, tonnage) puis suppression ---
        tr = c.post("/api/trucks", headers=H, json={"plate": "99999-Z-9", "type": "Porteur 12 t",
                                                   "km": 1000, "service": d(30), "ins": d(300),
                                                   "tonnage": 12}).json()
        assert c.put(f"/api/trucks/{tr['id']}", headers=H,
                     json={"plate": "88888-Z-8", "tonnage": 15.5}).json()["ok"] is True
        got = next(x for x in c.get("/api/trucks", headers=H).json() if x["id"] == tr["id"])
        assert got["plate"] == "88888-Z-8" and got["tonnage"] == 15.5
        assert c.delete(f"/api/trucks/{tr['id']}", headers=H).status_code == 200
        assert not any(x["id"] == tr["id"] for x in c.get("/api/trucks", headers=H).json())

        # --- alertes : camion seul / chauffeur seul / les deux / aucun ---
        trk = c.get("/api/trucks", headers=H).json()[0]
        drv = c.get("/api/drivers", headers=H).json()[0]
        r1 = c.post("/api/incidents", headers=H, json={"truck_id": trk["id"], "type": "Panne",
                                                       "text": "camion seul", "driver_id": None})
        assert r1.status_code == 201 and r1.json()["driver_id"] is None
        r2 = c.post("/api/incidents", headers=H, json={"type": "Retard",
                                                       "text": "chauffeur seul", "driver_id": drv["id"]})
        assert r2.status_code == 201 and r2.json()["truck_id"] is None
        r3 = c.post("/api/incidents", headers=H, json={"truck_id": trk["id"], "type": "Accident",
                                                       "text": "les deux", "driver_id": drv["id"]})
        assert r3.status_code == 201
        assert c.post("/api/incidents", headers=H, json={"type": "Autre", "text": "rien"}).status_code == 400
        inc = c.get("/api/incidents", headers=H).json()
        assert any(i["text"] == "chauffeur seul" and i["truck_id"] is None for i in inc)
        assert any(i.get("driver") for i in inc)                     # nom du chauffeur renvoyé

        # --- maintenance : plein de carburant + pièce + synthèse ---
        trk = c.get("/api/trucks", headers=H).json()[0]
        f = c.post("/api/fuel", headers=H, json={"truck_id": trk["id"], "date": d(1),
                                                 "liters": 120, "price": 1600,
                                                 "km": (trk["km"] or 0) + 900})
        assert f.status_code == 201
        pt = c.post("/api/parts", headers=H, json={"truck_id": trk["id"], "date": d(1),
                                                   "name": "Filtre à gasoil", "qty": 1,
                                                   "cost": 420, "km": trk["km"] or 0})
        assert pt.status_code == 201
        row = next(x for x in c.get("/api/maintenance", headers=H).json() if x["truck_id"] == trk["id"])
        assert row["fuel_liters"] >= 120 and row["parts_cost"] >= 420 and row["fuel_count"] >= 1
        assert row["conso"] is None or row["conso"] > 0        # L/100 km calculé sur les km suivis
        assert c.delete(f"/api/fuel/{f.json()['id']}", headers=H).status_code == 200
        assert c.delete(f"/api/parts/{pt.json()['id']}", headers=H).status_code == 200

        # --- chauffeur : modification ---
        drv = c.get("/api/drivers", headers=H).json()[0]
        assert c.put(f"/api/drivers/{drv['id']}", headers=H,
                     json={"name": "Karim Modifié", "note": 4.1}).json()["ok"] is True
        got = next(x for x in c.get("/api/drivers", headers=H).json() if x["id"] == drv["id"])
        assert got["name"] == "Karim Modifié" and got["note"] == 4.1
        assert c.put("/api/drivers/9999", headers=H, json={"name": "X"}).status_code == 404

        # --- accident rattaché au chauffeur -> rapport ---
        assert c.post("/api/incidents", headers=H, json={
            "truck_id": drv["truck_id"], "type": "Accident", "text": "rétroviseur",
            "driver_id": drv["id"]}).status_code == 201
        rep = c.get(f"/api/drivers/{drv['id']}/report", headers=H).json()
        assert rep["stats"]["accidents"] >= 1
        assert any(i["type"] == "Accident" for i in rep["incidents"])

        # --- chauffeur : suppression ---
        new = c.post("/api/drivers", headers=H, json={
            "name": "Temporaire", "tel": "0600", "permis": "C", "exp": d(200)}).json()["id"]
        assert c.delete(f"/api/drivers/{new}", headers=H).json()["ok"] is True
        assert all(x["id"] != new for x in c.get("/api/drivers", headers=H).json())

        # --- délai de livraison ---
        oid = c.post("/api/orders", headers=H, json={
            "client": "Délai SA", "origin": "Casablanca", "dest": "Fès", "load": "3 t",
            "dur": 4, "deadline": "2030-01-05"}).json()["id"]
        assert c.post(f"/api/orders/{oid}/assign", headers=H,
                      json={"truck_id": 2, "day": "2030-01-06"}).status_code == 422
        ok = c.post(f"/api/orders/{oid}/assign", headers=H,
                    json={"truck_id": 2, "day": "2030-01-04", "driver_id": drv["id"]})
        assert ok.status_code == 201 and ok.json()["driver_id"] == drv["id"]

        # --- commande hors délai -> alerte ---
        c.post("/api/orders", headers=H, json={
            "client": "Retard SA", "origin": "Agadir", "dest": "Rabat", "load": "2 t",
            "dur": 5, "deadline": "2020-01-01"})
        assert any("délai dépassé" in a["text"] for a in c.get("/api/alerts", headers=H).json())

        # --- chauffeur par défaut = chauffeur du camion ---
        oid2 = c.post("/api/orders", headers=H, json={
            "client": "Auto SA", "origin": "Agadir", "dest": "Tiznit", "load": "1 t",
            "dur": 2, "deadline": "2030-02-01"}).json()["id"]
        r2 = c.post(f"/api/orders/{oid2}/assign", headers=H, json={"truck_id": 1, "day": "2030-01-30"})
        assert r2.status_code == 201 and r2.json()["driver_id"] == drv["id"]
