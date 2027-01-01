#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""TMS - application complete en UN SEUL fichier.

    python tms.py            -> ouvre http://127.0.0.1:8000
    python tms.py --port 9000 --no-browser
    python tms.py --db "D:/mes donnees/tms.db"

Aucune installation : uniquement Python 3.10+ (aucun paquet a installer).
Le backend (API + base SQLite) et le frontend (HTML/CSS/JS) sont dans ce fichier.

Compte par defaut : youssef@atlas.ma / atlas2026   (variable ADMIN_PASSWORD)
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
import webbrowser
import datetime as dt
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

VERSION = "2.1.26-single"
HERE = Path(__file__).resolve().parent

# Lancement sans fenetre noire (pythonw.exe sous Windows) : stdout/stderr valent None.
# Sans ce garde-fou, le premier print() planterait l'application.
if sys.stdout is None:
    sys.stdout = open(os.devnull, "w", encoding="utf-8")
if sys.stderr is None:
    sys.stderr = open(os.devnull, "w", encoding="utf-8")

# --------------------------------------------------------------------------
# Frontend embarque (fichiers encodes en base64 par scripts/build_single.py)
# --------------------------------------------------------------------------
ASSETS = __ASSETS__

STAFF_ROLES = ("admin", "dispatcher")
ALL_ROLES = ("admin", "dispatcher", "chauffeur")


# --------------------------------------------------------------------------
# Configuration
# --------------------------------------------------------------------------
def db_path() -> Path:
    p = Path(os.getenv("TMS_DB") or (HERE / "tms.db"))
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def secret_key() -> str:
    env = os.getenv("SECRET_KEY")
    if env:
        return env
    f = HERE / ".tms_secret"
    if f.exists() and f.read_text().strip():
        return f.read_text().strip()
    s = secrets.token_hex(32)
    try:
        f.write_text(s)
        f.chmod(0o600)
    except OSError:
        pass
    return s


DB = db_path()
SECRET = secret_key()

# Mode demonstration : aucune connexion demandee (utile pour un apercu en ligne,
# un kiosque ou une demo devant un client). Desactive par defaut : l'application
# lancee normalement (python tms-single.py) garde sa page de connexion.
NO_AUTH = os.getenv("TMS_NO_AUTH", "") not in ("", "0", "false", "False")


def open_admin():
    """Utilisateur admin renvoye quand le mode demonstration est actif."""
    u = q("SELECT * FROM users ORDER BY (role='admin') DESC, id LIMIT 1", one=True)
    return dict(u) if u else {"id": 1, "email": "demo@tms.local", "role": "admin", "name": "Démo"}


# --------------------------------------------------------------------------
# Base de donnees
# --------------------------------------------------------------------------
SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, pw TEXT, role TEXT, name TEXT, driver_id INTEGER);
CREATE TABLE IF NOT EXISTS trucks(id INTEGER PRIMARY KEY, plate TEXT UNIQUE NOT NULL, type TEXT, km INTEGER DEFAULT 0, service TEXT, ins TEXT, photo TEXT, tonnage REAL,
  vt TEXT, is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS drivers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, tel TEXT, permis TEXT, exp TEXT, note REAL DEFAULT 0, since INTEGER,
  truck_id INTEGER REFERENCES trucks(id), photo TEXT, is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, client TEXT NOT NULL, origin TEXT, dest TEXT, load TEXT, dur REAL DEFAULT 2, status TEXT DEFAULT 'a_affecter',
  deadline TEXT, is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS trips(id INTEGER PRIMARY KEY, order_id INTEGER, truck_id INTEGER REFERENCES trucks(id), driver_id INTEGER, day TEXT, origin TEXT, dest TEXT,
  s REAL, e REAL, status TEXT DEFAULT 'planifie', client TEXT, load TEXT, km INTEGER, late_min INTEGER,
  is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS invoices(n TEXT PRIMARY KEY, client TEXT, type TEXT, amt REAL, date TEXT, due TEXT, paid INTEGER DEFAULT 0,
  paid_date TEXT, order_id INTEGER, is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS incidents(id INTEGER PRIMARY KEY, truck_id INTEGER, driver_id INTEGER, type TEXT, text TEXT, date TEXT, resolved INTEGER DEFAULT 0,
  is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS positions(id INTEGER PRIMARY KEY, truck_id INTEGER, lat REAL, lng REAL, speed REAL, ts TEXT, is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS fuel(id INTEGER PRIMARY KEY, truck_id INTEGER REFERENCES trucks(id), date TEXT, liters REAL, price REAL, km INTEGER, note TEXT,
  is_demo INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS parts(id INTEGER PRIMARY KEY, truck_id INTEGER REFERENCES trucks(id), date TEXT, name TEXT, qty INTEGER DEFAULT 1, cost REAL, km INTEGER,
  note TEXT, supplier TEXT, kind TEXT, is_demo INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS ix_fuel ON fuel(truck_id, date);
CREATE INDEX IF NOT EXISTS ix_parts ON parts(truck_id, date);
CREATE INDEX IF NOT EXISTS ix_pos ON positions(truck_id, ts);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
"""


# colonnes ajoutees apres la premiere version : on complete les bases existantes
MIGRATIONS = [("orders", "deadline", "TEXT"), ("trips", "driver_id", "INTEGER"),
              ("incidents", "driver_id", "INTEGER"), ("trucks", "tonnage", "REAL"),
              # 2.1.26 : marquage de la demo + tracabilite (factures, pieces, km, visite technique)
              ("trucks", "vt", "TEXT"), ("trucks", "is_demo", "INTEGER DEFAULT 0"),
              ("drivers", "is_demo", "INTEGER DEFAULT 0"), ("orders", "is_demo", "INTEGER DEFAULT 0"),
              ("trips", "km", "INTEGER"), ("trips", "late_min", "INTEGER"),
              ("trips", "is_demo", "INTEGER DEFAULT 0"),
              ("invoices", "paid_date", "TEXT"), ("invoices", "order_id", "INTEGER"),
              ("invoices", "is_demo", "INTEGER DEFAULT 0"),
              ("incidents", "is_demo", "INTEGER DEFAULT 0"), ("fuel", "is_demo", "INTEGER DEFAULT 0"),
              ("parts", "supplier", "TEXT"), ("parts", "kind", "TEXT"),
              ("parts", "is_demo", "INTEGER DEFAULT 0"), ("positions", "is_demo", "INTEGER DEFAULT 0")]


def migrate(c):
    for table, col, typ in MIGRATIONS:
        cols = {r[1] for r in c.execute(f"PRAGMA table_info({table})")}
        if col not in cols:
            c.execute(f"ALTER TABLE {table} ADD COLUMN {col} {typ}")
    c.commit()


def db() -> sqlite3.Connection:
    c = sqlite3.connect(DB, check_same_thread=False)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys=ON")
    return c


def q(sql, args=(), one=False, commit=False):
    c = db()
    try:
        cur = c.execute(sql, args)
        if commit:
            c.commit()
            return cur.lastrowid
        rows = [dict(x) for x in cur.fetchall()]
        return (rows[0] if rows else None) if one else rows
    finally:
        c.close()


def hash_pw(p, salt=None):
    salt = salt or secrets.token_hex(8)
    return salt + "$" + hashlib.pbkdf2_hmac("sha256", p.encode(), salt.encode(), 200_000).hex()


def check_pw(p, h):
    try:
        s = h.split("$")[0]
        return hmac.compare_digest(hash_pw(p, s), h)
    except Exception:
        return False


def d(n):
    return (dt.date.today() + dt.timedelta(days=n)).isoformat()


DEMO_TRUCKS = [("12345-A-1", "Semi 24 t", 182400, 12, 210, 24),
               ("67890-B-6", "Porteur 12 t", 96350, 48, 120, 12),
               ("24680-A-9", "Frigo 8 t", 141800, -3, 300, 24),
               ("13579-D-1", "Fourgon 3 t", 58200, 75, 25, 3.5),
               ("20987-C-3", "Plateau 20 t", 121500, 30, 180, 20),
               ("31245-K-7", "Citerne 30 t", 98700, 20, 240, 30),
               ("45781-H-2", "Benne 26 t", 76400, 55, 90, 26),
               ("58420-T-5", "Porte-engin 35 t", 63900, 90, 150, 35)]
DEMO_DRIVERS = [("Hassan Benali", "06 61 22 40 18", "EC", 420, 4.8, 2016),
                ("Karim El Idrissi", "06 62 77 19 03", "C", 95, 4.6, 2019),
                ("Mohamed Amrani", "06 70 15 88 42", "C", 610, 4.9, 2014),
                ("Saïd Ouhssain", "06 64 30 51 27", "B", 22, 4.4, 2021)]
# (camion, decalage en jours, depart, arrivee, debut, fin, statut du jour, client, chargement)
DEMO_TRIPS = [
    (1, -3, "Agadir", "Casablanca", 6.5, 13, "livre", "Souss Agrumes", "22 palettes"),
    (1, -1, "Casablanca", "Agadir", 7, 13.5, "livre", "Maghreb Textile", "14 palettes"),
    (1, 0, "Agadir", "Marrakech", 8, 12.5, "route", "Atlas Boissons", "10 palettes"),
    (1, 0, "Marrakech", "Agadir", 14, 18.5, "planifie", "Atlas Boissons", "retour vide"),
    (1, 1, "Agadir", "Casablanca", 6.5, 13, "planifie", "Dari Couspate", "20 palettes"),
    (2, -2, "Agadir", "Tiznit", 8, 10, "livre", "Ciments du Sud", "12 t"),
    (2, 0, "Inezgane", "Tiznit", 9.5, 12, "route", "Ciments du Sud", "12 t"),
    (2, 1, "Agadir", "Marrakech", 7.5, 12, "planifie", "Coopérative Argan", "6 palettes"),
    (2, 2, "Agadir", "Essaouira", 8, 11, "planifie", "Pharma Sud", "90 colis"),
    (3, -3, "Taroudant", "Agadir", 7, 9, "livre", "Primeur Souss", "8 t à 4 °C"),
    (3, 0, "Taroudant", "Agadir", 7, 12, "retard", "Primeur Souss", "8 t à 4 °C"),
    (3, 0, "Agadir", "Marrakech", 13, 17.5, "planifie", "Primeur Souss", "6 t à 4 °C"),
    (3, 2, "Agadir", "Casablanca", 6, 12.5, "planifie", "Primeur Souss", "8 t à 4 °C"),
    (4, -1, "Agadir", "Essaouira", 9, 11.5, "livre", "Pharma Sud", "140 colis"),
    (4, 0, "Agadir", "Essaouira", 9.5, 12, "route", "Pharma Sud", "140 colis"),
    (4, 3, "Agadir", "Tiznit", 8, 10.5, "planifie", "Pharma Sud", "80 colis"),
]
DEMO_INVOICES = [("Souss Agrumes", "Transport frigorifique", 18400, -35, -5, 0),
                 ("Maghreb Textile", "Transport de marchandises", 12900, -28, 2, 0),
                 ("Atlas Boissons", "Transport de marchandises", 7600, -20, 10, 0),
                 ("Ciments du Sud", "Location de camion", 5200, -18, 12, 1),
                 ("Pharma Sud", "Transport frigorifique", 9800, -9, 21, 0),
                 ("Primeur Souss", "Frais d’attente", 6300, -6, 24, 1),
                 ("Dari Couspate", "Acompte", 14100, -2, 28, 0)]
DEMO_ORDERS = [("Coopérative Argan", "Agadir", "Laâyoune", "6 palettes", 5),
               ("Ciments du Sud", "Inezgane", "Tiznit", "12 t", 2.5),
               ("Dari Couspate", "Agadir", "Marrakech", "9 palettes", 4.5)]


def init_db():
    """Cree le schema. NE TOUCHE JAMAIS aux donnees existantes.

    Les donnees de demonstration ne sont inserees QUE si TMS_DEMO=1
    (option --demo) et seulement dans une base vide.
    """
    demo = os.getenv("TMS_DEMO") == "1"
    c = db()
    try:
        c.executescript(SCHEMA)
        migrate(c)
        c.execute("PRAGMA journal_mode=WAL")
        if not c.execute("SELECT 1 FROM users").fetchone():
            c.execute("INSERT INTO users(email,pw,role,name) VALUES(?,?,?,?)",
                      ("youssef@atlas.ma", hash_pw(os.getenv("ADMIN_PASSWORD", "atlas2026")), "admin", "Youssef"))
            c.commit()
        if demo and not c.execute("SELECT 1 FROM trucks").fetchone():
            for plate, typ, km, svc, ins, ton in DEMO_TRUCKS:
                c.execute("INSERT INTO trucks(plate,type,km,service,ins,tonnage) VALUES(?,?,?,?,?,?)",
                          (plate, typ, km, d(svc), d(ins), ton))
            for i, (name, tel, permis, exp, note, since) in enumerate(DEMO_DRIVERS, 1):
                c.execute("INSERT INTO drivers(name,tel,permis,exp,note,since,truck_id) VALUES(?,?,?,?,?,?,?)",
                          (name, tel, permis, d(exp), note, since, i))
            c.execute("INSERT INTO settings VALUES('tva','20'),('company','TMS')")
            c.commit()
        if demo and not c.execute("SELECT 1 FROM fuel").fetchone():     # carburant + pieces de demo
            for k in c.execute("SELECT id, type, km, tonnage FROM trucks ORDER BY id").fetchall():
                conso = 18 + (k["tonnage"] or 10) * 0.9               # L/100 km environ
                dist = 4000                                            # km entre le 1er et le dernier plein
                total = round(conso * dist / 100)                       # litres consommes sur ces km
                for off, part, dk in ((15, 0.55, dist), (4, 0.45, 0)):
                    litres = round(total * part, 1)
                    c.execute("INSERT INTO fuel(truck_id,date,liters,price,km,note) VALUES(?,?,?,?,?,?)",
                              (k["id"], d(-off), litres, round(litres * 13.4, 2),
                               max(0, (k["km"] or 0) - dk), "Plein gasoil"))
                c.execute("INSERT INTO parts(truck_id,date,name,qty,cost,km,note) VALUES(?,?,?,?,?,?,?)",
                          (k["id"], d(-30), "Vidange + filtre a huile", 1, 850,
                           (k["km"] or 0) - 3200, "Entretien periodique"))
            if c.execute("SELECT COUNT(*) n FROM trucks").fetchone()["n"] >= 3:
                c.execute("INSERT INTO parts(truck_id,date,name,qty,cost,km,note) VALUES(?,?,?,?,?,?,?)",
                          (1, d(-12), "Plaquettes de frein avant", 2, 1450, 181000, "Usure normale"))
                c.execute("INSERT INTO parts(truck_id,date,name,qty,cost,km,note) VALUES(?,?,?,?,?,?,?)",
                          (3, d(-6), "Recharge gaz frigo", 1, 2200, 141200, "Groupe frigorifique"))
            c.commit()
        if demo and not c.execute("SELECT 1 FROM trips").fetchone():    # semaine de demonstration
            today = dt.date.today().weekday()
            for truck, off, a, b, s, e, status, client, load in DEMO_TRIPS:
                idx = today + off
                if idx < 0 or idx > 6:
                    continue
                st = "livre" if off < 0 else ("planifie" if off > 0 else status)
                c.execute("""INSERT INTO trips(truck_id,day,origin,dest,s,e,status,client,load)
                             VALUES(?,?,?,?,?,?,?,?,?)""",
                          (truck, (dt.date.today() + dt.timedelta(days=off)).isoformat(),
                           a, b, s, e, st, client, load))
            for i, (client, typ, amt, since, due, paid) in enumerate(DEMO_INVOICES):
                c.execute("INSERT OR REPLACE INTO invoices(n,client,type,amt,date,due,paid) VALUES(?,?,?,?,?,?,?)",
                          (f"FAC-{dt.date.today().year}-{112 + 3 * i}", client, typ, amt, d(since), d(due), paid))
            for i, (client, a, b, load, dur) in enumerate(DEMO_ORDERS):
                c.execute("INSERT INTO orders(client,origin,dest,load,dur,deadline) VALUES(?,?,?,?,?,?)",
                          (client, a, b, load, dur, d((-1, 1, 3)[i % 3])))    # delai de livraison
            c.commit()
    finally:
        c.close()


# --------------------------------------------------------------------------
# Jetons (HMAC, sans dependance)
# --------------------------------------------------------------------------
def b64e(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def b64d(txt: str) -> bytes:
    return base64.urlsafe_b64decode(txt + "=" * (-len(txt) % 4))


def make_token(payload: dict) -> str:
    body = b64e(json.dumps(payload, separators=(",", ":")).encode())
    sig = hmac.new(SECRET.encode(), body.encode(), hashlib.sha256).digest()
    return body + "." + b64e(sig)


def read_token(token: str):
    try:
        body, sig = token.split(".")
        good = hmac.new(SECRET.encode(), body.encode(), hashlib.sha256).digest()
        if not hmac.compare_digest(good, b64d(sig)):
            return None
        data = json.loads(b64d(body))
        if float(data.get("exp", 0)) < time.time():
            return None
        return data
    except Exception:
        return None


# --------------------------------------------------------------------------
# Erreurs et validation
# --------------------------------------------------------------------------
class ApiError(Exception):
    def __init__(self, code: int, msg: str):
        self.code, self.msg = code, msg


def need(user, *roles):
    if not user:
        raise ApiError(401, "Connexion requise")
    if roles and user.get("role") not in roles:
        raise ApiError(403, "Accès refusé")
    return user


def text(data: dict, key: str, minimum: int = 1) -> str:
    v = data.get(key, "")
    if not isinstance(v, str):
        raise ApiError(422, f"{key} : texte attendu")
    v = v.strip()
    if len(v) < minimum:
        raise ApiError(422, f"{key} : obligatoire" if minimum == 1 else f"{key} : {minimum} caractères minimum")
    return v


def number(data: dict, key: str, default=None, gt=None, ge=None, le=None):
    if key not in data or data[key] is None:
        return default
    try:
        f = float(data[key])
    except (TypeError, ValueError):
        raise ApiError(422, f"{key} : nombre attendu")
    if gt is not None and not f > gt:
        raise ApiError(422, f"{key} : doit être supérieur à {gt}")
    if ge is not None and f < ge:
        raise ApiError(422, f"{key} : doit être supérieur ou égal à {ge}")
    if le is not None and f > le:
        raise ApiError(422, f"{key} : doit être inférieur ou égal à {le}")
    return f


def integer(data: dict, key: str, default=0, minimum=None, required=False):
    if key not in data or data[key] is None:
        if required:
            raise ApiError(422, f"{key} : obligatoire")
        return default
    try:
        i = int(data[key])
    except (TypeError, ValueError):
        raise ApiError(422, f"{key} : nombre entier attendu")
    if minimum is not None and i < minimum:
        raise ApiError(422, f"{key} : doit être supérieur ou égal à {minimum}")
    return i


def iso_date(data: dict, key: str) -> str:
    v = text(data, key)
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", v):
        raise ApiError(422, f"{key} : date attendue (AAAA-MM-JJ)")
    try:
        dt.date.fromisoformat(v)
    except ValueError:
        raise ApiError(422, f"{key} : date invalide")
    return v


# --------------------------------------------------------------------------
# Routes
# --------------------------------------------------------------------------
ROUTES = []


def route(method: str, pattern: str):
    rx = re.compile("^" + pattern + "$")

    def deco(fn):
        ROUTES.append((method, rx, fn))
        return fn

    return deco


TVA = lambda: float((q("SELECT v FROM settings WHERE k='tva'", one=True) or {"v": 20})["v"])


@route("GET", r"/api/health")
def health(m, data, user):
    return {"ok": True, "mode": "api", "version": VERSION}


@route("GET", r"/api/me")
def me(m, data, user):
    u = need(user, *ALL_ROLES)
    return {"role": u["role"], "name": u["name"], "driver_id": u.get("driver_id")}


@route("POST", r"/api/auth/login")
def login(m, data, user):
    email = text(data, "email").strip().lower()
    password = text(data, "password")
    u = q("SELECT * FROM users WHERE email=?", (email,), one=True)
    ok = bool(u) and (check_pw(password, u["pw"]) or check_pw(password.strip(), u["pw"]))
    if not ok:
        if os.getenv("TMS_VERBOSE"):
            sys.stderr.write(f"LOGIN REFUSE email={email!r} (compte {'trouvé' if u else 'inexistant'}, "
                             f"mot de passe {len(password)} caractères)\n")
        raise ApiError(401, "Email ou mot de passe incorrect")
    tok = make_token({"sub": str(u["id"]), "role": u["role"], "name": u["name"],
                      "driver_id": u["driver_id"], "exp": time.time() + 12 * 3600})
    return {"token": tok, "role": u["role"], "name": u["name"]}


@route("GET", r"/api/trucks")
def trucks(m, data, user):
    need(user, *ALL_ROLES)
    return q("SELECT t.*, (SELECT name FROM drivers WHERE truck_id=t.id) AS driver FROM trucks t")


@route("POST", r"/api/trucks")
def add_truck(m, data, user):
    need(user, *STAFF_ROLES)
    plate = text(data, "plate", 3)
    if q("SELECT 1 FROM trucks WHERE plate=?", (plate,), one=True):
        raise ApiError(409, "Cette immatriculation existe déjà")
    tid = q("INSERT INTO trucks(plate,type,km,service,ins,tonnage,photo) VALUES(?,?,?,?,?,?,?)",
            (plate, text(data, "type"), integer(data, "km", 0, 0),
             iso_date(data, "service"), iso_date(data, "ins"),
             number(data, "tonnage"), text(data, "photo", 0) or None), commit=True)
    driver_id = integer(data, "driver_id", 0)
    if driver_id:
        q("UPDATE drivers SET truck_id=NULL WHERE truck_id=?", (tid,), commit=True)
        q("UPDATE drivers SET truck_id=? WHERE id=?", (tid, driver_id), commit=True)
    return 201, {"id": tid}


@route("PUT", r"/api/trucks/(\d+)")
def update_truck(m, data, user):
    """Modifie un camion : immatriculation, type, tonnage, km, entretien, assurance, photo."""
    need(user, *STAFF_ROLES)
    tid = int(m.group(1))
    row = q("SELECT * FROM trucks WHERE id=?", (tid,), one=True)
    if not row:
        raise ApiError(404, "Camion introuvable")
    plate = text(data, "plate", 0) or row["plate"]
    if plate != row["plate"] and q("SELECT 1 FROM trucks WHERE plate=?", (plate,), one=True):
        raise ApiError(409, "Cette immatriculation existe déjà")
    q("""UPDATE trucks SET plate=?, type=?, km=?, service=?, ins=?, tonnage=?, photo=? WHERE id=?""",
      (plate,
       text(data, "type", 0) or row["type"],
       integer(data, "km", row["km"] or 0, 0),
       text(data, "service", 0) or row["service"],
       text(data, "ins", 0) or row["ins"],
       number(data, "tonnage", row["tonnage"]),
       text(data, "photo", 0) or row["photo"],
       tid), commit=True)
    if "driver_id" in data:
        did = integer(data, "driver_id", 0)
        q("UPDATE drivers SET truck_id=NULL WHERE truck_id=?", (tid,), commit=True)
        if did:
            q("UPDATE drivers SET truck_id=? WHERE id=?", (tid, did), commit=True)
    return {"ok": True, "id": tid}


@route("DELETE", r"/api/trucks/(\d+)")
def delete_truck(m, data, user):
    """Supprime un camion ; ses trajets, incidents, pleins et pièces partent avec lui, ses chauffeurs sont détachés."""
    need(user, *STAFF_ROLES)
    tid = int(m.group(1))
    if not q("SELECT 1 FROM trucks WHERE id=?", (tid,), one=True):
        raise ApiError(404, "Camion introuvable")
    q("DELETE FROM trips WHERE truck_id=?", (tid,), commit=True)
    q("DELETE FROM incidents WHERE truck_id=?", (tid,), commit=True)
    q("UPDATE drivers SET truck_id=NULL WHERE truck_id=?", (tid,), commit=True)
    q("DELETE FROM fuel WHERE truck_id=?", (tid,), commit=True)
    q("DELETE FROM parts WHERE truck_id=?", (tid,), commit=True)
    q("DELETE FROM trucks WHERE id=?", (tid,), commit=True)
    return {"ok": True, "deleted": tid}


# ---------------- maintenance : carburant et pièces ----------------
@route("GET", r"/api/fuel")
def fuel_list(m, data, user):
    need(user, *ALL_ROLES)
    rows = q("""SELECT f.*, k.plate FROM fuel f LEFT JOIN trucks k ON k.id=f.truck_id
                ORDER BY f.date DESC, f.id DESC LIMIT 300""")
    return rows


@route("POST", r"/api/fuel")
def fuel_add(m, data, user):
    need(user, *STAFF_ROLES)
    tid = integer(data, "truck_id", 0, required=True)
    if not q("SELECT 1 FROM trucks WHERE id=?", (tid,), one=True):
        raise ApiError(404, "Camion introuvable")
    fid = q("INSERT INTO fuel(truck_id,date,liters,price,km,note) VALUES(?,?,?,?,?,?)",
            (tid, iso_date(data, "date"), number(data, "liters", 0, gt=0),
             number(data, "price", 0, ge=0), integer(data, "km", 0, 0),
             str(data.get("note") or "").strip()[:120] or None), commit=True)
    km = integer(data, "km", 0, 0)
    if km:                                   # le compteur du camion suit le plein
        q("UPDATE trucks SET km=? WHERE id=? AND (km IS NULL OR km < ?)", (km, tid, km), commit=True)
    return 201, {"id": fid}


@route("DELETE", r"/api/fuel/(\d+)")
def fuel_del(m, data, user):
    need(user, *STAFF_ROLES)
    fid = int(m.group(1))
    if not q("SELECT 1 FROM fuel WHERE id=?", (fid,), one=True):
        raise ApiError(404, "Plein introuvable")
    q("DELETE FROM fuel WHERE id=?", (fid,), commit=True)
    return {"ok": True, "deleted": fid}


@route("GET", r"/api/parts")
def parts_list(m, data, user):
    need(user, *ALL_ROLES)
    return q("""SELECT p.*, k.plate FROM parts p LEFT JOIN trucks k ON k.id=p.truck_id
                ORDER BY p.date DESC, p.id DESC LIMIT 300""")


@route("POST", r"/api/parts")
def parts_add(m, data, user):
    need(user, *STAFF_ROLES)
    tid = integer(data, "truck_id", 0, required=True)
    if not q("SELECT 1 FROM trucks WHERE id=?", (tid,), one=True):
        raise ApiError(404, "Camion introuvable")
    pid = q("INSERT INTO parts(truck_id,date,name,qty,cost,km,note) VALUES(?,?,?,?,?,?,?)",
            (tid, iso_date(data, "date"), text(data, "name", 2),
             integer(data, "qty", 1, 1), number(data, "cost", 0, ge=0),
             integer(data, "km", 0, 0), str(data.get("note") or "").strip()[:120] or None), commit=True)
    return 201, {"id": pid}


@route("DELETE", r"/api/parts/(\d+)")
def parts_del(m, data, user):
    need(user, *STAFF_ROLES)
    pid = int(m.group(1))
    if not q("SELECT 1 FROM parts WHERE id=?", (pid,), one=True):
        raise ApiError(404, "Pièce introuvable")
    q("DELETE FROM parts WHERE id=?", (pid,), commit=True)
    return {"ok": True, "deleted": pid}


@route("GET", r"/api/maintenance")
def maintenance(m, data, user):
    """Synthese par camion : kilometrage, carburant, consommation, pieces."""
    need(user, *ALL_ROLES)
    out = []
    for k in q("SELECT * FROM trucks ORDER BY id"):
        tid = k["id"]
        f = q("""SELECT COUNT(*) n, COALESCE(SUM(liters),0) l, COALESCE(SUM(price),0) c,
                        MIN(km) k1, MAX(km) k2, MAX(date) last
                 FROM fuel WHERE truck_id=?""", (tid,), one=True)
        p = q("""SELECT COUNT(*) n, COALESCE(SUM(cost),0) c, MAX(date) last
                 FROM parts WHERE truck_id=?""", (tid,), one=True)
        parcourus = (f["k2"] - f["k1"]) if (f["k1"] and f["k2"]) else 0
        conso = round(f["l"] / parcourus * 100, 1) if parcourus > 0 else None
        out.append({"truck_id": tid, "plate": k["plate"], "type": k["type"],
                    "km": k["km"] or 0, "service": k["service"], "ins": k["ins"],
                    "fuel_liters": round(f["l"], 1), "fuel_cost": round(f["c"], 2),
                    "fuel_count": f["n"], "last_fuel": f["last"], "conso": conso,
                    "km_parcourus": parcourus,
                    "price_avg": round(f["c"] / f["l"], 2) if f["l"] else None,
                    "parts_count": p["n"], "parts_cost": round(p["c"], 2), "last_part": p["last"],
                    "total_cost": round(f["c"] + p["c"], 2),
                    "cost_per_km": round(((f["c"] + p["c"]) / parcourus), 2) if parcourus > 0 else None})
    return out


@route("GET", r"/api/drivers")
def drivers(m, data, user):
    need(user, *STAFF_ROLES)
    return q("SELECT * FROM drivers")


@route("POST", r"/api/drivers")
def add_driver(m, data, user):
    need(user, *STAFF_ROLES)
    truck_id = integer(data, "truck_id", 0)
    if truck_id:
        q("UPDATE drivers SET truck_id=NULL WHERE truck_id=?", (truck_id,), commit=True)
    return 201, {"id": q("INSERT INTO drivers(name,tel,permis,exp,since,truck_id) VALUES(?,?,?,?,?,?)",
                    (text(data, "name"), text(data, "tel"), text(data, "permis"), iso_date(data, "exp"),
                     dt.date.today().year, truck_id or None), commit=True)}


@route("PUT", r"/api/drivers/(\d+)")
def update_driver(m, data, user):
    need(user, *STAFF_ROLES)
    did = int(m.group(1))
    if not q("SELECT 1 FROM drivers WHERE id=?", (did,), one=True):
        raise ApiError(404, "Chauffeur introuvable")
    sets, args = [], []
    if "name" in data:
        sets.append("name=?"); args.append(text(data, "name"))
    if "tel" in data:
        sets.append("tel=?"); args.append(text(data, "tel"))
    if "permis" in data:
        sets.append("permis=?"); args.append(text(data, "permis"))
    if "exp" in data:
        sets.append("exp=?"); args.append(iso_date(data, "exp"))
    if "since" in data:
        sets.append("since=?"); args.append(integer(data, "since", 0, 1900))
    if "note" in data:
        sets.append("note=?"); args.append(number(data, "note", 0, ge=0, le=5))
    if "truck_id" in data:
        truck_id = integer(data, "truck_id", 0) or None
        if truck_id:
            if not q("SELECT 1 FROM trucks WHERE id=?", (truck_id,), one=True):
                raise ApiError(404, "Camion introuvable")
            q("UPDATE drivers SET truck_id=NULL WHERE truck_id=?", (truck_id,), commit=True)  # 1 camion = 1 chauffeur
        sets.append("truck_id=?"); args.append(truck_id)
    if sets:
        q(f"UPDATE drivers SET {', '.join(sets)} WHERE id=?", (*args, did), commit=True)
    return {"ok": True}


@route("DELETE", r"/api/drivers/(\d+)")
def delete_driver(m, data, user):
    need(user, *STAFF_ROLES)
    did = int(m.group(1))
    if not q("SELECT 1 FROM drivers WHERE id=?", (did,), one=True):
        raise ApiError(404, "Chauffeur introuvable")
    q("UPDATE trips SET driver_id=NULL WHERE driver_id=?", (did,), commit=True)
    q("UPDATE incidents SET driver_id=NULL WHERE driver_id=?", (did,), commit=True)
    q("UPDATE users SET driver_id=NULL WHERE driver_id=?", (did,), commit=True)
    q("DELETE FROM drivers WHERE id=?", (did,), commit=True)
    return {"ok": True}


@route("GET", r"/api/drivers/(\d+)/report")
def driver_report(m, data, user):
    """Rapport d'un chauffeur : trajets, heures, incidents, accidents."""
    u = need(user, *ALL_ROLES)
    did = int(m.group(1))
    d_ = q("SELECT * FROM drivers WHERE id=?", (did,), one=True)
    if not d_:
        raise ApiError(404, "Chauffeur introuvable")
    if u["role"] == "chauffeur" and u.get("driver_id") != did:
        raise ApiError(403, "Ce rapport n'est pas le vôtre")
    inc = q("SELECT i.*, k.plate FROM incidents i LEFT JOIN trucks k ON k.id=i.truck_id "
            "WHERE i.driver_id=? ORDER BY i.date DESC", (did,))
    if d_["truck_id"]:                       # incidents du camion non rattachés à un chauffeur
        inc += q("SELECT i.*, k.plate FROM incidents i JOIN trucks k ON k.id=i.truck_id "
                 "WHERE i.driver_id IS NULL AND i.truck_id=? ORDER BY i.date DESC", (d_["truck_id"],))
    trips_d = q("SELECT * FROM trips WHERE driver_id=? ORDER BY day DESC, s DESC", (did,))
    hours = sum((t["e"] or 0) - (t["s"] or 0) for t in trips_d)
    accidents = [i for i in inc if i["type"] == "Accident"]
    return {"driver": d_, "incidents": inc,
            "stats": {"trips": len(trips_d), "hours": round(hours, 1),
                      "incidents": len(inc), "accidents": len(accidents),
                      "open": len([i for i in inc if not i["resolved"]])}}


@route("GET", r"/api/orders")
def orders(m, data, user):
    need(user, *STAFF_ROLES)
    return q("SELECT * FROM orders WHERE status='a_affecter'")


@route("POST", r"/api/orders")
def add_order(m, data, user):
    need(user, *STAFF_ROLES)
    deadline = iso_date(data, "deadline") if data.get("deadline") else None   # peut être déjà dépassé
    return 201, {"id": q("INSERT INTO orders(client,origin,dest,load,dur,deadline) VALUES(?,?,?,?,?,?)",
                    (text(data, "client"), text(data, "origin"), text(data, "dest"),
                     text(data, "load"), number(data, "dur", 2, gt=0), deadline), commit=True)}


@route("POST", r"/api/orders/(\d+)/assign")
def assign(m, data, user):
    need(user, *STAFF_ROLES)
    oid = int(m.group(1))
    o = q("SELECT * FROM orders WHERE id=? AND status='a_affecter'", (oid,), one=True)
    if not o:
        raise ApiError(404, "Commande introuvable ou déjà affectée")
    truck_id = integer(data, "truck_id", required=True)
    if not q("SELECT 1 FROM trucks WHERE id=?", (truck_id,), one=True):
        raise ApiError(404, "Camion introuvable")
    day = iso_date(data, "day")
    if day < d(0):
        raise ApiError(422, "On ne planifie pas dans le passé")
    if o["deadline"] and day > o["deadline"]:
        raise ApiError(422, f"Délai dépassé : la commande doit être livrée avant le {o['deadline']}")
    driver_id = integer(data, "driver_id", 0) or None
    if driver_id is None:                       # par défaut : le chauffeur affecté au camion
        own = q("SELECT id FROM drivers WHERE truck_id=?", (truck_id,), one=True)
        driver_id = own["id"] if own else None
    elif not q("SELECT 1 FROM drivers WHERE id=?", (driver_id,), one=True):
        raise ApiError(404, "Chauffeur introuvable")
    last = q("SELECT MAX(e) m FROM trips WHERE truck_id=? AND day=?", (truck_id, day), one=True)["m"]
    start = max(6.5, (last + .5) if last else 6.5)
    end = start + o["dur"]
    if end > 22:
        raise ApiError(409, "Pas de créneau libre ce jour-là pour ce camion")
    tid = q("""INSERT INTO trips(order_id,truck_id,driver_id,day,origin,dest,s,e,client,load)
               VALUES(?,?,?,?,?,?,?,?,?,?)""",
            (oid, truck_id, driver_id, day, o["origin"], o["dest"], start, end,
             o["client"], o["load"]), commit=True)
    q("UPDATE orders SET status='affectee' WHERE id=?", (oid,), commit=True)
    return 201, {"trip_id": tid, "s": start, "e": end, "driver_id": driver_id}


@route("GET", r"/api/trips")
def trips(m, data, user):
    u = need(user, *ALL_ROLES)
    week_start = (data.get("_query", {}).get("week_start") or [None])[0]
    if not week_start:
        t = dt.date.today()
        week_start = (t - dt.timedelta(days=t.weekday())).isoformat()
    try:
        end = (dt.date.fromisoformat(week_start) + dt.timedelta(days=6)).isoformat()
    except ValueError:
        raise ApiError(422, "week_start : date invalide (AAAA-MM-JJ)")
    sql, args = "SELECT * FROM trips WHERE day BETWEEN ? AND ? ORDER BY day, s", [week_start, end]
    if u["role"] == "chauffeur":
        sql = sql.replace("ORDER", "AND truck_id=(SELECT truck_id FROM drivers WHERE id=?) ORDER")
        args.append(u["driver_id"])
    return q(sql, args)


@route("PATCH", r"/api/trips/(\d+)/status")
def trip_status(m, data, user):
    u = need(user, *ALL_ROLES)
    tid = int(m.group(1))
    status = text(data, "status")
    if status not in ("planifie", "route", "retard", "livre"):
        raise ApiError(422, "status : valeur parmi planifie, route, retard, livre")
    if u["role"] == "chauffeur" and not q(
            "SELECT 1 FROM trips t JOIN drivers d ON d.truck_id=t.truck_id WHERE t.id=? AND d.id=?",
            (tid, u["driver_id"]), one=True):
        raise ApiError(403, "Ce trajet n'est pas le vôtre")
    q("UPDATE trips SET status=? WHERE id=?", (status, tid), commit=True)
    return {"ok": True}


@route("GET", r"/api/invoices")
def invoices(m, data, user):
    need(user, *STAFF_ROLES)
    tva = TVA()
    return [{**i, "ttc": round(i["amt"] * (1 + tva / 100)),
             "late": (not i["paid"]) and i["due"] < d(0)}
            for i in q("SELECT * FROM invoices ORDER BY date DESC, n DESC")]


@route("POST", r"/api/invoices")
def add_invoice(m, data, user):
    need(user, *STAFF_ROLES)
    y = dt.date.today().year
    last = q("SELECT n FROM invoices WHERE n LIKE ? ORDER BY n DESC", (f"FAC-{y}-%",), one=True)
    n = f"FAC-{y}-{(int(last['n'][-3:]) + 1 if last else 1):03d}"
    q("INSERT INTO invoices(n,client,type,amt,date,due) VALUES(?,?,?,?,?,?)",
      (n, text(data, "client"), text(data, "type"), number(data, "amt", gt=0), d(0),
       d(integer(data, "due_days", 30))), commit=True)
    return 201, {"n": n}


@route("GET", r"/api/stats/monthly")
def stats_monthly(m, data, user):
    """CA facture (HT) et ponctualite reels, 6 derniers mois (tableau de bord)."""
    need(user, *STAFF_ROLES)
    today = dt.date.today()
    out = []
    for i in range(5, -1, -1):
        y, mo = divmod((today.month - 1) - i, 12)
        start = dt.date(today.year + y, mo + 1, 1)
        nxt = dt.date(start.year + (1 if start.month == 12 else 0),
                      1 if start.month == 12 else start.month + 1, 1)
        a, b = start.isoformat(), nxt.isoformat()
        ca = q("SELECT COALESCE(SUM(amt),0) c, COUNT(*) n FROM invoices WHERE date>=? AND date<?",
               (a, b), one=True)
        tr = q("SELECT COUNT(*) n, SUM(COALESCE(late_min,0)>0) late FROM trips "
               "WHERE day>=? AND day<? AND status IN ('livre','retard')", (a, b), one=True)
        done, late = tr["n"] or 0, tr["late"] or 0
        out.append({"m": start.strftime("%Y-%m"), "ca": round(ca["c"]), "invoices": ca["n"],
                    "trips": done, "ontime": round((done - late) * 100 / done) if done else None})
    return out


@route("POST", r"/api/invoices/([^/]+)/pay")
def pay(m, data, user):
    need(user, *STAFF_ROLES)
    q("UPDATE invoices SET paid=1 WHERE n=?", (m.group(1),), commit=True)
    return {"ok": True}


@route("POST", r"/api/incidents")
def add_incident(m, data, user):
    """Alerte sur un camion, sur un chauffeur, ou sur les deux (au moins un des deux)."""
    need(user, *ALL_ROLES)
    truck_id = integer(data, "truck_id", 0, 0) or None      # 0 ou absent : alerte sans camion
    driver_id = integer(data, "driver_id", 0) or None
    if truck_id and q("SELECT 1 FROM trucks WHERE id=?", (truck_id,), one=True) is None:
        raise ApiError(404, "Camion introuvable")
    if driver_id and q("SELECT 1 FROM drivers WHERE id=?", (driver_id,), one=True) is None:
        raise ApiError(404, "Chauffeur introuvable")
    if truck_id and not driver_id and "driver_id" not in data:   # ancien comportement : chauffeur du camion
        own = q("SELECT id FROM drivers WHERE truck_id=?", (truck_id,), one=True)
        driver_id = own["id"] if own else None
    if not truck_id and not driver_id:
        raise ApiError(400, "Choisissez un camion ou un chauffeur")
    return 201, {"id": q("INSERT INTO incidents(truck_id,driver_id,type,text,date) VALUES(?,?,?,?,?)",
                    (truck_id, driver_id, text(data, "type"), text(data, "text"),
                     dt.datetime.now().isoformat(timespec="minutes")), commit=True),
                 "driver_id": driver_id, "truck_id": truck_id}


@route("GET", r"/api/incidents")
def incidents(m, data, user):
    need(user, *STAFF_ROLES)
    return q("""SELECT i.*, k.plate, d.name AS driver FROM incidents i
                LEFT JOIN trucks k ON k.id=i.truck_id
                LEFT JOIN drivers d ON d.id=i.driver_id
                WHERE i.resolved=0 ORDER BY i.date DESC, i.id DESC""")


@route("POST", r"/api/incidents/(\d+)/resolve")
def resolve(m, data, user):
    need(user, *STAFF_ROLES)
    q("UPDATE incidents SET resolved=1 WHERE id=?", (int(m.group(1)),), commit=True)
    return {"ok": True}


@route("GET", r"/api/alerts")
def alerts(m, data, user):
    need(user, *STAFF_ROLES)
    out, today = [], dt.date.today()
    left = lambda s: (dt.date.fromisoformat(s) - today).days
    for k in q("SELECT * FROM trucks"):
        for f, lab in (("service", "Entretien"), ("ins", "Assurance")):
            n = left(k[f])
            if n < 30:
                out.append({"urgent": n < 0,
                            "text": f"{lab} {'dépassé' if n < 0 else f'dans {n} j'} : {k['plate']}"})
    for x in q("SELECT * FROM drivers"):
        n = left(x["exp"])
        if n < 60:
            out.append({"urgent": n < 0,
                        "text": f"Permis de {x['name']} : {'expiré' if n < 0 else f'expire dans {n} j'}"})
    for i in q("SELECT * FROM invoices WHERE paid=0 AND due<?", (d(0),)):
        out.append({"urgent": True, "text": f"Facture {i['n']} en retard ({i['client']})"})
    for o in q("SELECT * FROM orders WHERE status='a_affecter' AND deadline IS NOT NULL AND deadline<?",
               (d(0),)):
        out.append({"urgent": True,
                    "text": f"Commande {o['client']} : délai dépassé (à livrer avant le {o['deadline']})"})
    for t in q("SELECT t.*, k.plate FROM trips t JOIN trucks k ON k.id=t.truck_id WHERE t.status='retard'"):
        out.append({"urgent": False, "text": f"Retard : {t['origin']} → {t['dest']} ({t['plate']})"})
    for i in q("SELECT i.*, k.plate FROM incidents i JOIN trucks k ON k.id=i.truck_id WHERE resolved=0"):
        out.append({"urgent": i["type"] in ("Panne", "Accident"),
                    "text": f"{i['type']} : {i['plate']}, {i['text']}", "incident_id": i["id"]})
    return sorted(out, key=lambda a: not a["urgent"])


@route("POST", r"/api/gps")
def gps(m, data, user):
    u = need(user, *ALL_ROLES)
    truck_id = integer(data, "truck_id", required=True)
    if u["role"] == "chauffeur" and not q("SELECT 1 FROM drivers WHERE id=? AND truck_id=?",
                                          (u["driver_id"], truck_id), one=True):
        raise ApiError(403, "Ce camion n'est pas le vôtre")
    ts = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    q("INSERT INTO positions(truck_id,lat,lng,speed,ts) VALUES(?,?,?,?,?)",
      (truck_id, number(data, "lat", ge=-90, le=90), number(data, "lng", ge=-180, le=180),
       number(data, "speed", 0), ts), commit=True)
    return 201, {"ok": True}


@route("GET", r"/api/gps/latest")
def latest(m, data, user):
    need(user, *STAFF_ROLES)
    return q("""SELECT p.* FROM positions p
                JOIN (SELECT truck_id, MAX(ts) m FROM positions GROUP BY truck_id) x
                  ON x.truck_id=p.truck_id AND x.m=p.ts""")


@route("GET", r"/api/settings")
def get_settings(m, data, user):
    need(user, *STAFF_ROLES)
    return {r["k"]: r["v"] for r in q("SELECT * FROM settings")}


@route("PUT", r"/api/settings")
def put_settings(m, data, user):
    need(user, "admin")
    for k in ("tva", "company"):
        if k in data:
            q("INSERT OR REPLACE INTO settings VALUES(?,?)", (k, str(data[k])), commit=True)
    return {"ok": True}


# --------------------------------------------------------------------------
# Serveur HTTP
# --------------------------------------------------------------------------
ASSET_CACHE = {name: base64.b64decode(b64) for name, b64 in ASSETS.items()}
MIMES = {".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
         ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
         ".jpg": "image/jpeg", ".ico": "image/x-icon", ".json": "application/json; charset=utf-8"}


class Handler(BaseHTTPRequestHandler):
    server_version = f"TMS/{VERSION}"
    protocol_version = "HTTP/1.1"

    # --- outils ---
    def log_message(self, fmt, *args):
        if os.getenv("TMS_VERBOSE"):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def send_body(self, code: int, body: bytes, ctype: str = "application/json; charset=utf-8"):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS")
        # pas de mise en cache des pages/scripts : evite qu'un proxy serve un vieux JS
        self.send_header("Cache-Control", "no-store" if ctype.startswith(("application/json", "text/", "application/javascript"))
                         else "no-cache")
        self.end_headers()
        if self.command != "HEAD" and body:
            self.wfile.write(body)

    def send_json(self, obj, code: int = 200):
        self.send_body(code, json.dumps(obj, ensure_ascii=False).encode("utf-8"))

    def read_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        if not n:
            return {}
        raw = self.rfile.read(n)
        try:
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            raise ApiError(422, "Corps de requête JSON invalide")
        if not isinstance(data, dict):
            raise ApiError(422, "Objet JSON attendu")
        return data

    def current_user(self):
        """Le jeton peut arriver par 4 canaux : certains proxys (aperçus en ligne)
        suppriment l'en-tête Authorization, on accepte donc aussi X-Tms-Token,
        le cookie tms_token et le paramètre ?token=."""
        cands = []
        header = self.headers.get("Authorization") or ""
        if header.lower().startswith("bearer "):
            cands.append(header[7:].strip())
        cands.append((self.headers.get("X-Tms-Token") or "").strip())
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == "tms_token" and v:
                cands.append(v.strip())
        qs = parse_qs(urlsplit(self.path).query)
        if qs.get("token"):
            cands.append(qs["token"][0].strip())
        for tok in cands:
            if tok:
                u = read_token(tok)
                if u:
                    return u
                if os.getenv("TMS_VERBOSE"):
                    sys.stderr.write(f"JETON INVALIDE (canal={len(cands)}) sur {self.path}\n")
        if os.getenv("TMS_VERBOSE") and self.path.startswith("/api/"):
            sys.stderr.write(f"AUCUN JETON sur {self.path}\n")
        return None

    # --- verbes ---
    def do_OPTIONS(self):
        self.send_body(204, b"")

    def do_GET(self):
        self.dispatch("GET")

    def do_POST(self):
        self.dispatch("POST")

    def do_PUT(self):
        self.dispatch("PUT")

    def do_PATCH(self):
        self.dispatch("PATCH")

    def do_DELETE(self):
        self.dispatch("DELETE")

    def do_HEAD(self):
        self.dispatch("GET")

    # --- aiguillage ---
    def dispatch(self, method: str):
        parts = urlsplit(self.path)
        path = parts.path
        try:
            if path.startswith("/api/"):
                data = self.read_json() if method in ("POST", "PUT", "PATCH") else {}
                data["_query"] = parse_qs(parts.query)
                user = self.current_user()
                if user is None and NO_AUTH:          # mode demonstration
                    user = open_admin()
                for m_method, rx, fn in ROUTES:
                    m = rx.match(path)
                    if m and m_method == method:
                        res = fn(m, data, user)
                        if isinstance(res, tuple):        # (code HTTP, réponse)
                            return self.send_json(res[1], res[0])
                        return self.send_json(res)
                for m_method, rx, fn in ROUTES:      # mauvaise méthode mais route connue
                    if rx.match(path):
                        raise ApiError(405, "Méthode non autorisée")
                raise ApiError(404, "Route inconnue")
            if path == "/ws/gps":                    # pas de WebSocket en mono-fichier
                raise ApiError(404, "WebSocket indisponible (le frontend passe en mode rafraîchissement)")
            return self.serve_static(path)
        except ApiError as e:
            self.send_json({"detail": e.msg}, e.code)
        except BrokenPipeError:
            pass
        except Exception as e:                      # noqa: BLE001
            sys.stderr.write(f"ERREUR {method} {path} : {e!r}\n")
            self.send_json({"detail": f"Erreur interne : {e}"}, 500)

    def serve_static(self, path: str):
        name = "index.html" if path in ("/", "") else path.lstrip("/")
        body = ASSET_CACHE.get(name)
        if body is None and name.startswith("js/") and not name.endswith(".js"):
            body = ASSET_CACHE.get(name + ".js")
        if body is None:
            if "." not in name:                      # route de l'application (page unique)
                body = ASSET_CACHE.get("index.html")
            else:
                raise ApiError(404, "Fichier introuvable")
        ext = os.path.splitext(name)[1] or ".html"
        self.send_body(200, body, MIMES.get(ext, "application/octet-stream"))


def main() -> int:
    for stream in (sys.stdout, sys.stderr):     # console Windows : jamais de plantage sur un accent
        try:
            stream.reconfigure(errors="replace")
        except Exception:
            pass
    ap = argparse.ArgumentParser(description="TMS - application complete en un fichier")
    ap.add_argument("--host", default="127.0.0.1", help="adresse d'écoute (défaut 127.0.0.1)")
    ap.add_argument("--port", type=int, default=int(os.getenv("PORT", "8000")))
    ap.add_argument("--db", help="chemin du fichier SQLite (défaut : tms.db à côté du script)")
    ap.add_argument("--no-browser", action="store_true", help="ne pas ouvrir le navigateur")
    ap.add_argument("--no-auth", action="store_true",
                    help="mode demonstration : connexion desactivee (tout le monde est admin)")
    ap.add_argument("--demo", action="store_true",
                    help="remplit la base VIDE avec des donnees de demonstration (jamais par defaut)")
    a = ap.parse_args()

    if a.demo:
        os.environ["TMS_DEMO"] = "1"

    global DB, NO_AUTH
    if a.no_auth:
        NO_AUTH = True
    if a.db:
        DB = Path(a.db).expanduser().resolve()
        DB.parent.mkdir(parents=True, exist_ok=True)

    init_db()
    url = f"http://{a.host}:{a.port}/"
    if a.host in ("0.0.0.0", "::", ""):
        url = f"http://127.0.0.1:{a.port}/"
    try:
        httpd = ThreadingHTTPServer((a.host, a.port), Handler)
    except OSError as e:
        print(f"Impossible de démarrer sur le port {a.port} : {e}")
        print("Essayez un autre port : python tms.py --port 8100")
        return 1

    print("=" * 62)
    print("  TMS - application démarrée")
    print(f"  Adresse : {url}")
    print(f"  Base    : {DB}")
    if a.host in ("0.0.0.0", "::"):                  # accessible depuis le reseau local
        print(f"  Reseau  : http://<ip-de-ce-pc>:{a.port}/")
    if NO_AUTH:
        print("  Mode    : DEMO - connexion desactivee (acces direct)")
    else:
        print("  Compte  : youssef@atlas.ma / atlas2026")
    print("  Arrêter : Ctrl + C")
    print("=" * 62)
    if not a.no_browser:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nArrêt du serveur.")
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
