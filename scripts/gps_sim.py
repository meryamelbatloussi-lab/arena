#!/usr/bin/env python3
"""Simulateur GPS : envoie des positions pour les camions en route.

    python scripts/gps_sim.py                 # tant que le serveur tourne
    python scripts/gps_sim.py --once          # un seul point par camion
    python scripts/gps_sim.py --url http://127.0.0.1:9000

Chaque camion qui a un trajet "en route" aujourd'hui avance entre les deux
villes du trajet ; le frontend reçoit ces points par WebSocket et la carte
bouge en direct. C'est un outil de démonstration, pas un vrai tracker.
"""
import argparse
import math
import time
import datetime as dt

import httpx

CITIES = {
    "Agadir": (30.4278, -9.5981), "Inezgane": (30.3553, -9.5347),
    "Taroudant": (30.4703, -8.8769), "Tiznit": (29.6974, -9.7316),
    "Essaouira": (31.5085, -9.7595), "Marrakech": (31.6295, -7.9811),
    "Casablanca": (33.5731, -7.5898), "Tanger": (35.7595, -5.8340),
    "Laâyoune": (27.1253, -13.1625),
}


def monday() -> dt.date:
    t = dt.date.today()
    return t - dt.timedelta(days=t.weekday())


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--email", default="youssef@atlas.ma")
    ap.add_argument("--password", default="atlas2026")
    ap.add_argument("--once", action="store_true")
    ap.add_argument("--sleep", type=float, default=3)
    a = ap.parse_args()

    with httpx.Client(base_url=a.url, timeout=10) as c:
        r = c.post("/api/auth/login", json={"email": a.email, "password": a.password})
        r.raise_for_status()
        H = {"Authorization": "Bearer " + r.json()["token"]}

        today = dt.date.today().isoformat()
        trips = [t for t in c.get("/api/trips", headers=H).json()
                 if t["day"] == today and t["status"] in ("route", "retard")]
        if not trips:
            print("Aucun trajet 'en route' aujourd'hui — rien à simuler.")
            return 0
        print(f"{len(trips)} camion(s) en route, lundi de la semaine : {monday()}")

        progress = {t["id"]: 0.05 for t in trips}
        while True:
            for t in trips:
                if t["origin"] not in CITIES or t["dest"] not in CITIES:
                    continue
                p = progress[t["id"]]
                (y1, x1), (y2, x2) = CITIES[t["origin"]], CITIES[t["dest"]]
                # petite sinusoïde pour que le tracé ne soit pas parfaitement droit
                wob = 0.01 * math.sin(p * 12)
                lat, lng = y1 + (y2 - y1) * p + wob, x1 + (x2 - x1) * p - wob
                speed = 30 if t["status"] == "retard" else 62 + 18 * p
                c.post("/api/gps", headers=H, json={
                    "truck_id": t["truck_id"], "lat": round(lat, 5),
                    "lng": round(lng, 5), "speed": round(speed, 1)}).raise_for_status()
                progress[t["id"]] = p + 0.02 if p < 0.97 else 0.05
                print(f"  {t['origin']} → {t['dest']} : {p * 100:4.0f} %  ({lat:.3f}, {lng:.3f})")
            if a.once:
                return 0
            time.sleep(a.sleep)


if __name__ == "__main__":
    raise SystemExit(main())
