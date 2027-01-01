"""TMS backend : FastAPI + SQLite + frontend statique.

Lancer (depuis la racine du projet) :
    uvicorn backend.main:app --reload
Application :   http://127.0.0.1:8000
Docs auto :     http://127.0.0.1:8000/docs

Variables d'environnement utiles :
    TMS_DB        chemin du fichier SQLite      (defaut : data/tms.db)
    SECRET_KEY    cle de signature des jetons   (defaut : generee dans .secret_key)
    ADMIN_PASSWORD mot de passe admin initial   (defaut : atlas2026)
    CORS          origines autorisees, separes par des virgules (defaut : *)
"""
import os, sqlite3, hashlib, hmac, secrets, json, datetime as dt
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

import jwt
from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.security import HTTPBearer
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "frontend"


def _db_path() -> str:
    p = Path(os.getenv("TMS_DB") or ROOT / "data" / "tms.db")
    p.parent.mkdir(parents=True, exist_ok=True)
    return str(p)


DB = _db_path()


def _secret() -> str:
    """Cle stable entre deux redemarrages (sinon tous les jetons sautent en --reload)."""
    env = os.getenv("SECRET_KEY")
    if env:
        return env
    f = Path(os.getenv("TMS_SECRET_FILE") or ROOT / ".secret_key")
    if f.exists() and f.read_text().strip():
        return f.read_text().strip()
    s = secrets.token_hex(32)
    try:
        f.write_text(s)
        f.chmod(0o600)
    except OSError:
        pass
    return s


SECRET = _secret()
STAFF_ROLES = ("admin", "dispatcher")
ALL_ROLES = ("admin", "dispatcher", "chauffeur")


# colonnes ajoutees apres la premiere version : on complete les bases existantes
MIGRATIONS = [("orders", "deadline", "TEXT"), ("trips", "driver_id", "INTEGER"),
              ("incidents", "driver_id", "INTEGER"), ("trucks", "tonnage", "REAL"),
              # 2.1.26 : marquage de la démo + traçabilité (factures, pièces, km, visite technique)
              ("trucks", "vt", "TEXT"), ("trucks", "is_demo", "INTEGER DEFAULT 0"),
              ("drivers", "is_demo", "INTEGER DEFAULT 0"), ("orders", "is_demo", "INTEGER DEFAULT 0"),
              ("trips", "km", "INTEGER"), ("trips", "late_min", "INTEGER"),
              ("trips", "is_demo", "INTEGER DEFAULT 0"),
              ("invoices", "paid_date", "TEXT"), ("invoices", "order_id", "INTEGER"),
              ("invoices", "is_demo", "INTEGER DEFAULT 0"),
              ("incidents", "is_demo", "INTEGER DEFAULT 0"), ("fuel", "is_demo", "INTEGER DEFAULT 0"),
              ("parts", "supplier", "TEXT"), ("parts", "kind", "TEXT"),
              ("parts", "is_demo", "INTEGER DEFAULT 0"), ("positions", "is_demo", "INTEGER DEFAULT 0")]


def migrate():
    c = db()
    try:
        for table, col, typ in MIGRATIONS:
            cols = {r[1] for r in c.execute(f"PRAGMA table_info({table})")}
            if col not in cols:
                c.execute(f"ALTER TABLE {table} ADD COLUMN {col} {typ}")
        c.commit()
    finally:
        c.close()


def db():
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
        r = [dict(x) for x in cur.fetchall()]
        return (r[0] if r else None) if one else r
    finally:
        c.close()


# ---------- mots de passe et jetons ----------
def hash_pw(p, salt=None):
    salt = salt or secrets.token_hex(8)
    return salt + "$" + hashlib.pbkdf2_hmac("sha256", p.encode(), salt.encode(), 200_000).hex()


def check_pw(p, h):
    s = h.split("$")[0]
    return hmac.compare_digest(hash_pw(p, s), h)


bearer = HTTPBearer(auto_error=False)


def user(cred=Depends(bearer)):
    if not cred:
        raise HTTPException(401, "Connexion requise")
    try:
        d = jwt.decode(cred.credentials, SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Session expirée")
    return d


def need(*roles):
    def f(u=Depends(user)):
        if u["role"] not in roles:
            raise HTTPException(403, "Accès refusé")
        return u

    return f


STAFF = need(*STAFF_ROLES)
ANY = need(*ALL_ROLES)

# ---------- base de données ----------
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
CREATE INDEX IF NOT EXISTS ix_pos ON positions(truck_id, ts);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
"""


def d(n):
    """Date du jour + n jours, au format ISO."""
    return (dt.date.today() + dt.timedelta(days=n)).isoformat()


def init_db():
    """Crée le schéma. NE TOUCHE JAMAIS aux données existantes.

    Les camions/chauffeurs/pleins de démonstration ne sont insérés QUE si la
    variable d'environnement TMS_DEMO=1 (bouton « démo », jamais par défaut).
    """
    c = db()
    try:
        c.executescript(SCHEMA)
        c.commit()
    finally:
        c.close()
    migrate()

    demo = os.getenv("TMS_DEMO") == "1"
    c = db()
    try:
        if not c.execute("SELECT 1 FROM users").fetchone():
            pw = os.getenv("ADMIN_PASSWORD", "atlas2026")
            c.execute("INSERT INTO users(email,pw,role,name) VALUES(?,?,?,?)",
                      ("youssef@atlas.ma", hash_pw(pw), "admin", "Youssef"))
            c.commit()

        if demo and not c.execute("SELECT 1 FROM trucks").fetchone():
            for t in [("12345-A-1", "Semi 24 t", 182400, d(12), d(210), 24),
                      ("67890-B-6", "Porteur 12 t", 96350, d(48), d(120), 12),
                      ("24680-A-9", "Frigo 8 t", 141800, d(-3), d(300), 24),
                      ("13579-D-1", "Fourgon 3 t", 58200, d(75), d(25), 3.5),
                      ("20987-C-3", "Plateau 20 t", 121500, d(30), d(180), 20),
                      ("31245-K-7", "Citerne 30 t", 98700, d(20), d(240), 30),
                      ("45781-H-2", "Benne 26 t", 76400, d(55), d(90), 26),
                      ("58420-T-5", "Porte-engin 35 t", 63900, d(90), d(150), 35)]:
                c.execute("INSERT INTO trucks(plate,type,km,service,ins,tonnage) VALUES(?,?,?,?,?,?)", t)
            for i, x in enumerate([("Hassan Benali", "06 61 22 40 18", "EC", d(420), 4.8, 2016),
                                   ("Karim El Idrissi", "06 62 77 19 03", "C", d(95), 4.6, 2019),
                                   ("Mohamed Amrani", "06 70 15 88 42", "C", d(610), 4.9, 2014),
                                   ("Saïd Ouhssain", "06 64 30 51 27", "B", d(22), 4.4, 2021)], 1):
                c.execute("INSERT INTO drivers(name,tel,permis,exp,note,since,truck_id) VALUES(?,?,?,?,?,?,?)",
                          (*x, i))
            c.execute("INSERT INTO settings VALUES('tva','20'),('company','TMS')")
            c.commit()

        if demo and not c.execute("SELECT 1 FROM fuel").fetchone():   # carburant + pièces de démonstration
            ids = [r["id"] for r in c.execute("SELECT id FROM trucks ORDER BY id")]
            for k in c.execute("SELECT id, km, tonnage FROM trucks ORDER BY id").fetchall():
                conso = 18 + (k["tonnage"] or 10) * 0.9           # L/100 km environ
                dist, total = 4000, 0
                total = round(conso * dist / 100)
                for off, part, dk in ((15, 0.55, dist), (4, 0.45, 0)):
                    litres = round(total * part, 1)
                    c.execute("INSERT INTO fuel(truck_id,date,liters,price,km,note) VALUES(?,?,?,?,?,?)",
                              (k["id"], d(-off), litres, round(litres * 13.4, 2),
                               max(0, (k["km"] or 0) - dk), "Plein gasoil"))
                c.execute("INSERT INTO parts(truck_id,date,name,qty,cost,km,note) VALUES(?,?,?,?,?,?,?)",
                          (k["id"], d(-30), "Vidange + filtre à huile", 1, 850,
                           max(0, (k["km"] or 0) - 3200), "Entretien périodique"))
            if len(ids) >= 1:
                c.execute("INSERT INTO parts(truck_id,date,name,qty,cost,km,note) VALUES(?,?,?,?,?,?,?)",
                          (ids[0], d(-12), "Plaquettes de frein avant", 2, 1450, 181000, "Usure normale"))
            if len(ids) >= 3:
                c.execute("INSERT INTO parts(truck_id,date,name,qty,cost,km,note) VALUES(?,?,?,?,?,?,?)",
                          (ids[2], d(-6), "Recharge gaz frigo", 1, 2200, 141200, "Groupe frigorifique"))
            c.commit()
    finally:
        c.close()



@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="TMS API", version="2.1.26", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS", "*").split(","),
                   allow_methods=["*"], allow_headers=["*"])


# ---------- modèles d'entrée ----------
class Login(BaseModel):
    email: str
    password: str


class TruckIn(BaseModel):
    plate: str = Field(min_length=3)
    type: str
    km: int = 0
    service: str
    ins: str
    driver_id: Optional[int] = None
    tonnage: Optional[float] = None
    photo: Optional[str] = None


class TruckPatch(BaseModel):
    plate: Optional[str] = None
    type: Optional[str] = None
    km: Optional[int] = None
    service: Optional[str] = None
    ins: Optional[str] = None
    tonnage: Optional[float] = None
    photo: Optional[str] = None
    driver_id: Optional[int] = None


class DriverIn(BaseModel):
    name: str
    tel: str
    permis: str
    exp: str
    truck_id: Optional[int] = None


class OrderIn(BaseModel):
    client: str
    origin: str
    dest: str
    load: str
    dur: float = 2
    deadline: Optional[str] = None        # date ISO : à livrer avant


class Assign(BaseModel):
    truck_id: int
    day: str
    driver_id: Optional[int] = None       # par défaut le chauffeur du camion


class DriverUpdate(BaseModel):
    name: Optional[str] = None
    tel: Optional[str] = None
    permis: Optional[str] = None
    exp: Optional[str] = None
    since: Optional[int] = None
    note: Optional[float] = Field(default=None, ge=0, le=5)
    truck_id: Optional[int] = None


class StatusIn(BaseModel):
    status: str = Field(pattern="^(planifie|route|retard|livre)$")


class InvoiceIn(BaseModel):
    client: str
    type: str
    amt: float = Field(gt=0)
    due_days: int = 30


class IncidentIn(BaseModel):
    truck_id: Optional[int] = None         # None (ou 0) : alerte sans camion
    type: str
    text: str
    driver_id: Optional[int] = None        # None : le chauffeur du camion (si camion)


class FuelIn(BaseModel):
    truck_id: int
    date: str
    liters: float = Field(gt=0)
    price: float = 0
    km: int = 0
    note: Optional[str] = None


class PartIn(BaseModel):
    truck_id: int
    date: str
    name: str = Field(min_length=2)
    qty: int = 1
    cost: float = 0
    km: int = 0
    note: Optional[str] = None


class GpsIn(BaseModel):
    truck_id: int
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    speed: float = 0


# ---------- divers ----------
@app.get("/api/health")
def health():
    """Utilise par le frontend pour savoir s'il parle au vrai backend."""
    return {"ok": True, "mode": "api", "version": app.version}


@app.get("/api/me")
def me(u=Depends(ANY)):
    return {"role": u["role"], "name": u["name"], "driver_id": u.get("driver_id")}


# ---------- authentification ----------
@app.post("/api/auth/login")
def login(b: Login):
    u = q("SELECT * FROM users WHERE email=?", (b.email.lower().strip(),), one=True)
    if not u or not check_pw(b.password, u["pw"]):
        raise HTTPException(401, "Email ou mot de passe incorrect")
    tok = jwt.encode({"sub": str(u["id"]), "role": u["role"], "name": u["name"], "driver_id": u["driver_id"],
                      "exp": dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=12)},
                     SECRET, algorithm="HS256")
    return {"token": tok, "role": u["role"], "name": u["name"]}


# ---------- flotte et chauffeurs ----------
@app.get("/api/trucks")
def trucks(u=Depends(ANY)):
    return q("SELECT t.*, (SELECT name FROM drivers WHERE truck_id=t.id) AS driver FROM trucks t")


@app.post("/api/trucks", status_code=201)
def add_truck(b: TruckIn, u=Depends(STAFF)):
    if q("SELECT 1 FROM trucks WHERE plate=?", (b.plate,), one=True):
        raise HTTPException(409, "Cette immatriculation existe déjà")
    tid = q("INSERT INTO trucks(plate,type,km,service,ins,tonnage,photo) VALUES(?,?,?,?,?,?,?)",
            (b.plate, b.type, b.km, b.service, b.ins, b.tonnage, b.photo), commit=True)
    if b.driver_id:
        q("UPDATE drivers SET truck_id=NULL WHERE truck_id=?", (tid,), commit=True)
        q("UPDATE drivers SET truck_id=? WHERE id=?", (tid, b.driver_id), commit=True)
    return {"id": tid}


@app.put("/api/trucks/{tid}")
def update_truck(tid: int, b: TruckPatch, u=Depends(STAFF)):
    row = q("SELECT * FROM trucks WHERE id=?", (tid,), one=True)
    if not row:
        raise HTTPException(404, "Camion introuvable")
    vals = {"plate": row["plate"], "type": row["type"], "km": row["km"] or 0,
            "service": row["service"], "ins": row["ins"],
            "tonnage": row["tonnage"], "photo": row["photo"]}
    for k, v in b.model_dump(exclude_unset=True).items():
        if k != "driver_id" and v is not None:
            vals[k] = v
    if vals["plate"] != row["plate"] and q("SELECT 1 FROM trucks WHERE plate=?", (vals["plate"],), one=True):
        raise HTTPException(409, "Cette immatriculation existe déjà")
    q("UPDATE trucks SET plate=?, type=?, km=?, service=?, ins=?, tonnage=?, photo=? WHERE id=?",
      (vals["plate"], vals["type"], vals["km"], vals["service"], vals["ins"],
       vals["tonnage"], vals["photo"], tid), commit=True)
    if b.driver_id is not None:
        q("UPDATE drivers SET truck_id=NULL WHERE truck_id=?", (tid,), commit=True)
        if b.driver_id:
            q("UPDATE drivers SET truck_id=? WHERE id=?", (tid, b.driver_id), commit=True)
    return {"ok": True, "id": tid}


@app.delete("/api/trucks/{tid}")
def delete_truck(tid: int, u=Depends(STAFF)):
    if not q("SELECT 1 FROM trucks WHERE id=?", (tid,), one=True):
        raise HTTPException(404, "Camion introuvable")
    q("DELETE FROM trips WHERE truck_id=?", (tid,), commit=True)
    q("DELETE FROM incidents WHERE truck_id=?", (tid,), commit=True)
    q("UPDATE drivers SET truck_id=NULL WHERE truck_id=?", (tid,), commit=True)
    q("DELETE FROM fuel WHERE truck_id=?", (tid,), commit=True)
    q("DELETE FROM parts WHERE truck_id=?", (tid,), commit=True)
    q("DELETE FROM trucks WHERE id=?", (tid,), commit=True)
    return {"ok": True, "deleted": tid}


# ---------------- maintenance : carburant et pièces ----------------
@app.get("/api/fuel")
def fuel_list(u=Depends(ANY)):
    return q("""SELECT f.*, k.plate FROM fuel f LEFT JOIN trucks k ON k.id=f.truck_id
                ORDER BY f.date DESC, f.id DESC LIMIT 300""")


@app.post("/api/fuel", status_code=201)
def fuel_add(b: FuelIn, u=Depends(STAFF)):
    if not q("SELECT 1 FROM trucks WHERE id=?", (b.truck_id,), one=True):
        raise HTTPException(404, "Camion introuvable")
    fid = q("INSERT INTO fuel(truck_id,date,liters,price,km,note) VALUES(?,?,?,?,?,?)",
            (b.truck_id, b.date, b.liters, b.price, b.km, b.note), commit=True)
    if b.km:
        q("UPDATE trucks SET km=? WHERE id=? AND (km IS NULL OR km < ?)", (b.km, b.truck_id, b.km), commit=True)
    return {"id": fid}


@app.delete("/api/fuel/{fid}")
def fuel_del(fid: int, u=Depends(STAFF)):
    if not q("SELECT 1 FROM fuel WHERE id=?", (fid,), one=True):
        raise HTTPException(404, "Plein introuvable")
    q("DELETE FROM fuel WHERE id=?", (fid,), commit=True)
    return {"ok": True, "deleted": fid}


@app.get("/api/parts")
def parts_list(u=Depends(ANY)):
    return q("""SELECT p.*, k.plate FROM parts p LEFT JOIN trucks k ON k.id=p.truck_id
                ORDER BY p.date DESC, p.id DESC LIMIT 300""")


@app.post("/api/parts", status_code=201)
def parts_add(b: PartIn, u=Depends(STAFF)):
    if not q("SELECT 1 FROM trucks WHERE id=?", (b.truck_id,), one=True):
        raise HTTPException(404, "Camion introuvable")
    pid = q("INSERT INTO parts(truck_id,date,name,qty,cost,km,note) VALUES(?,?,?,?,?,?,?)",
            (b.truck_id, b.date, b.name, b.qty, b.cost, b.km, b.note), commit=True)
    return {"id": pid}


@app.delete("/api/parts/{pid}")
def parts_del(pid: int, u=Depends(STAFF)):
    if not q("SELECT 1 FROM parts WHERE id=?", (pid,), one=True):
        raise HTTPException(404, "Pièce introuvable")
    q("DELETE FROM parts WHERE id=?", (pid,), commit=True)
    return {"ok": True, "deleted": pid}


@app.get("/api/maintenance")
def maintenance(u=Depends(ANY)):
    out = []
    for k in q("SELECT * FROM trucks ORDER BY id"):
        f = q("""SELECT COUNT(*) n, COALESCE(SUM(liters),0) l, COALESCE(SUM(price),0) c,
                        MIN(km) k1, MAX(km) k2, MAX(date) last
                 FROM fuel WHERE truck_id=?""", (k["id"],), one=True)
        p = q("""SELECT COUNT(*) n, COALESCE(SUM(cost),0) c, MAX(date) last
                 FROM parts WHERE truck_id=?""", (k["id"],), one=True)
        parcourus = (f["k2"] - f["k1"]) if (f["k1"] and f["k2"]) else 0
        out.append({"truck_id": k["id"], "plate": k["plate"], "type": k["type"],
                    "km": k["km"] or 0, "service": k["service"], "ins": k["ins"],
                    "fuel_liters": round(f["l"], 1), "fuel_cost": round(f["c"], 2),
                    "fuel_count": f["n"], "last_fuel": f["last"],
                    "conso": round(f["l"] / parcourus * 100, 1) if parcourus > 0 else None,
                    "km_parcourus": parcourus,
                    "price_avg": round(f["c"] / f["l"], 2) if f["l"] else None,
                    "parts_count": p["n"], "parts_cost": round(p["c"], 2), "last_part": p["last"],
                    "total_cost": round(f["c"] + p["c"], 2),
                    "cost_per_km": round(((f["c"] + p["c"]) / parcourus), 2) if parcourus > 0 else None})
    return out


@app.get("/api/drivers")
def drivers(u=Depends(STAFF)):
    return q("SELECT * FROM drivers")


@app.post("/api/drivers", status_code=201)
def add_driver(b: DriverIn, u=Depends(STAFF)):
    if b.truck_id:
        # un camion = un chauffeur
        q("UPDATE drivers SET truck_id=NULL WHERE truck_id=?", (b.truck_id,), commit=True)
    return {"id": q("INSERT INTO drivers(name,tel,permis,exp,since,truck_id) VALUES(?,?,?,?,?,?)",
                    (b.name, b.tel, b.permis, b.exp, dt.date.today().year, b.truck_id), commit=True)}


@app.put("/api/drivers/{did}")
def update_driver(did: int, b: DriverUpdate, u=Depends(STAFF)):
    if not q("SELECT 1 FROM drivers WHERE id=?", (did,), one=True):
        raise HTTPException(404, "Chauffeur introuvable")
    data = {k: v for k, v in b.model_dump().items() if v is not None}
    if "truck_id" in data:
        if data["truck_id"]:
            if not q("SELECT 1 FROM trucks WHERE id=?", (data["truck_id"],), one=True):
                raise HTTPException(404, "Camion introuvable")
            q("UPDATE drivers SET truck_id=NULL WHERE truck_id=?", (data["truck_id"],), commit=True)
        else:
            data["truck_id"] = None
    if data:
        sets = ", ".join(f"{k}=?" for k in data)
        q(f"UPDATE drivers SET {sets} WHERE id=?", (*data.values(), did), commit=True)
    return {"ok": True}


@app.delete("/api/drivers/{did}")
def delete_driver(did: int, u=Depends(STAFF)):
    if not q("SELECT 1 FROM drivers WHERE id=?", (did,), one=True):
        raise HTTPException(404, "Chauffeur introuvable")
    q("UPDATE trips SET driver_id=NULL WHERE driver_id=?", (did,), commit=True)
    q("UPDATE incidents SET driver_id=NULL WHERE driver_id=?", (did,), commit=True)
    q("UPDATE users SET driver_id=NULL WHERE driver_id=?", (did,), commit=True)
    q("DELETE FROM drivers WHERE id=?", (did,), commit=True)
    return {"ok": True}


@app.get("/api/drivers/{did}/report")
def driver_report(did: int, u=Depends(ANY)):
    """Rapport d'un chauffeur : trajets, heures, incidents, accidents."""
    if u["role"] == "chauffeur" and u.get("driver_id") != did:
        raise HTTPException(403, "Ce rapport n'est pas le vôtre")
    drv = q("SELECT * FROM drivers WHERE id=?", (did,), one=True)
    if not drv:
        raise HTTPException(404, "Chauffeur introuvable")
    inc = q("SELECT i.*, k.plate FROM incidents i LEFT JOIN trucks k ON k.id=i.truck_id "
            "WHERE i.driver_id=? ORDER BY i.date DESC", (did,))
    if drv["truck_id"]:
        inc += q("SELECT i.*, k.plate FROM incidents i JOIN trucks k ON k.id=i.truck_id "
                 "WHERE i.driver_id IS NULL AND i.truck_id=? ORDER BY i.date DESC", (drv["truck_id"],))
    trips_d = q("SELECT * FROM trips WHERE driver_id=? ORDER BY day DESC, s DESC", (did,))
    hours = sum((t["e"] or 0) - (t["s"] or 0) for t in trips_d)
    accidents = [i for i in inc if i["type"] == "Accident"]
    return {"driver": drv, "incidents": inc,
            "stats": {"trips": len(trips_d), "hours": round(hours, 1),
                      "incidents": len(inc), "accidents": len(accidents),
                      "open": len([i for i in inc if not i["resolved"]])}}


# ---------- commandes, planning ----------
@app.get("/api/orders")
def orders(u=Depends(STAFF)):
    return q("SELECT * FROM orders WHERE status='a_affecter'")


@app.post("/api/orders", status_code=201)
def add_order(b: OrderIn, u=Depends(STAFF)):
    if b.deadline:
        dt.date.fromisoformat(b.deadline)                      # 422 si la date est invalide
    return {"id": q("INSERT INTO orders(client,origin,dest,load,dur,deadline) VALUES(?,?,?,?,?,?)",
                    (b.client, b.origin, b.dest, b.load, b.dur, b.deadline), commit=True)}


@app.post("/api/orders/{oid}/assign", status_code=201)
def assign(oid: int, b: Assign, u=Depends(STAFF)):
    o = q("SELECT * FROM orders WHERE id=? AND status='a_affecter'", (oid,), one=True)
    if not o:
        raise HTTPException(404, "Commande introuvable ou déjà affectée")
    if not q("SELECT 1 FROM trucks WHERE id=?", (b.truck_id,), one=True):
        raise HTTPException(404, "Camion introuvable")
    if b.day < d(0):
        raise HTTPException(422, "On ne planifie pas dans le passé")
    if o["deadline"] and b.day > o["deadline"]:
        raise HTTPException(422, f"Délai dépassé : la commande doit être livrée avant le {o['deadline']}")
    driver_id = b.driver_id
    if driver_id is None:                       # par défaut : le chauffeur du camion
        own = q("SELECT id FROM drivers WHERE truck_id=?", (b.truck_id,), one=True)
        driver_id = own["id"] if own else None
    elif not q("SELECT 1 FROM drivers WHERE id=?", (driver_id,), one=True):
        raise HTTPException(404, "Chauffeur introuvable")
    last = q("SELECT MAX(e) m FROM trips WHERE truck_id=? AND day=?", (b.truck_id, b.day), one=True)["m"]
    s = max(6.5, (last + .5) if last else 6.5)
    e = s + o["dur"]
    if e > 22:
        raise HTTPException(409, "Pas de créneau libre ce jour-là pour ce camion")
    tid = q("INSERT INTO trips(order_id,truck_id,driver_id,day,origin,dest,s,e,client,load) "
            "VALUES(?,?,?,?,?,?,?,?,?,?)",
            (oid, b.truck_id, driver_id, b.day, o["origin"], o["dest"], s, e, o["client"], o["load"]),
            commit=True)
    q("UPDATE orders SET status='affectee' WHERE id=?", (oid,), commit=True)
    return {"trip_id": tid, "s": s, "e": e, "driver_id": driver_id}


@app.get("/api/trips")
def trips(week_start: Optional[str] = None, u=Depends(ANY)):
    if not week_start:
        t = dt.date.today()
        week_start = (t - dt.timedelta(days=t.weekday())).isoformat()  # lundi de la semaine
    end = (dt.date.fromisoformat(week_start) + dt.timedelta(days=6)).isoformat()
    sql, a = "SELECT * FROM trips WHERE day BETWEEN ? AND ? ORDER BY day, s", [week_start, end]
    if u["role"] == "chauffeur":
        sql = sql.replace("ORDER", "AND truck_id=(SELECT truck_id FROM drivers WHERE id=?) ORDER")
        a.append(u["driver_id"])
    return q(sql, a)


@app.patch("/api/trips/{tid}/status")
def trip_status(tid: int, b: StatusIn, u=Depends(ANY)):
    if u["role"] == "chauffeur" and not q(
            "SELECT 1 FROM trips t JOIN drivers d ON d.truck_id=t.truck_id WHERE t.id=? AND d.id=?",
            (tid, u["driver_id"]), one=True):
        raise HTTPException(403, "Ce trajet n'est pas le vôtre")
    q("UPDATE trips SET status=? WHERE id=?", (b.status, tid), commit=True)
    return {"ok": True}


# ---------- facturation ----------
@app.get("/api/invoices")
def invoices(u=Depends(STAFF)):
    tva = float(q("SELECT v FROM settings WHERE k='tva'", one=True)["v"])
    return [{**i, "ttc": round(i["amt"] * (1 + tva / 100)),
             "late": (not i["paid"]) and i["due"] < d(0)}
            for i in q("SELECT * FROM invoices ORDER BY date DESC, n DESC")]


@app.post("/api/invoices", status_code=201)
def add_invoice(b: InvoiceIn, u=Depends(STAFF)):
    y = dt.date.today().year
    last = q("SELECT n FROM invoices WHERE n LIKE ? ORDER BY n DESC", (f"FAC-{y}-%",), one=True)
    n = f"FAC-{y}-{(int(last['n'][-3:]) + 1 if last else 1):03d}"
    q("INSERT INTO invoices(n,client,type,amt,date,due) VALUES(?,?,?,?,?,?)",
      (n, b.client, b.type, b.amt, d(0), d(b.due_days)), commit=True)
    return {"n": n}


@app.get("/api/stats/monthly")
def stats_monthly(u=Depends(STAFF)):
    """CA facturé (HT) et ponctualité réels, 6 derniers mois — pour le tableau de bord."""
    today = dt.date.today()
    out = []
    for i in range(5, -1, -1):
        k = (today.month - 1) - i
        y, mo = divmod(k, 12)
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


@app.post("/api/invoices/{n}/pay")
def pay(n: str, u=Depends(STAFF)):
    q("UPDATE invoices SET paid=1 WHERE n=?", (n,), commit=True)
    return {"ok": True}


# ---------- incidents et alertes ----------
@app.post("/api/incidents", status_code=201)
def add_incident(b: IncidentIn, u=Depends(ANY)):
    """Alerte sur un camion, sur un chauffeur, ou sur les deux (au moins un des deux)."""
    truck_id = b.truck_id or None
    driver_id = b.driver_id or None
    if truck_id and not q("SELECT 1 FROM trucks WHERE id=?", (truck_id,), one=True):
        raise HTTPException(404, "Camion introuvable")
    if driver_id and not q("SELECT 1 FROM drivers WHERE id=?", (driver_id,), one=True):
        raise HTTPException(404, "Chauffeur introuvable")
    if truck_id and not driver_id and "driver_id" not in getattr(b, "model_fields_set", set()):
        own = q("SELECT id FROM drivers WHERE truck_id=?", (truck_id,), one=True)   # ancien comportement
        driver_id = own["id"] if own else None
    if not truck_id and not driver_id:
        raise HTTPException(400, "Choisissez un camion ou un chauffeur")
    return {"id": q("INSERT INTO incidents(truck_id,driver_id,type,text,date) VALUES(?,?,?,?,?)",
                    (truck_id, driver_id, b.type, b.text,
                     dt.datetime.now().isoformat(timespec="minutes")), commit=True),
            "driver_id": driver_id, "truck_id": truck_id}


@app.get("/api/incidents")
def incidents(u=Depends(STAFF)):
    return q("""SELECT i.*, k.plate, d.name AS driver FROM incidents i
                LEFT JOIN trucks k ON k.id=i.truck_id
                LEFT JOIN drivers d ON d.id=i.driver_id
                WHERE resolved=0 ORDER BY i.date DESC, i.id DESC""")


@app.post("/api/incidents/{iid}/resolve")
def resolve(iid: int, u=Depends(STAFF)):
    q("UPDATE incidents SET resolved=1 WHERE id=?", (iid,), commit=True)
    return {"ok": True}


@app.get("/api/alerts")
def alerts(u=Depends(STAFF)):
    out, today = [], dt.date.today()
    left = lambda s: (dt.date.fromisoformat(s) - today).days
    for k in q("SELECT * FROM trucks"):
        for f, lab in (("service", "Entretien"), ("ins", "Assurance")):
            n = left(k[f])
            if n < 30:
                out.append({"urgent": n < 0, "text": f"{lab} {'dépassé' if n < 0 else f'dans {n} j'} : {k['plate']}"})
    for x in q("SELECT * FROM drivers"):
        n = left(x["exp"])
        if n < 60:
            out.append({"urgent": n < 0, "text": f"Permis de {x['name']} : {'expiré' if n < 0 else f'expire dans {n} j'}"})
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


# ---------- GPS en direct ----------
clients: set = set()


@app.post("/api/gps", status_code=201)
async def gps(b: GpsIn, u=Depends(ANY)):
    if u["role"] == "chauffeur" and not q("SELECT 1 FROM drivers WHERE id=? AND truck_id=?",
                                          (u["driver_id"], b.truck_id), one=True):
        raise HTTPException(403, "Ce camion n'est pas le vôtre")
    ts = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    q("INSERT INTO positions(truck_id,lat,lng,speed,ts) VALUES(?,?,?,?,?)",
      (b.truck_id, b.lat, b.lng, b.speed, ts), commit=True)
    msg = json.dumps({**b.model_dump(), "ts": ts})
    for ws in list(clients):
        try:
            await ws.send_text(msg)
        except Exception:
            clients.discard(ws)
    return {"ok": True}


@app.get("/api/gps/latest")
def latest(u=Depends(STAFF)):
    return q("""SELECT p.* FROM positions p
                JOIN (SELECT truck_id, MAX(ts) m FROM positions GROUP BY truck_id) x
                  ON x.truck_id=p.truck_id AND x.m=p.ts""")


@app.websocket("/ws/gps")
async def ws_gps(ws: WebSocket, token: str = Query("")):
    try:
        p = jwt.decode(token, SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        await ws.close(code=4401)
        return
    if p["role"] == "chauffeur":
        await ws.close(code=4403)
        return
    await ws.accept()
    clients.add(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        clients.discard(ws)


# ---------- paramètres ----------
@app.get("/api/settings")
def get_settings(u=Depends(STAFF)):
    return {r["k"]: r["v"] for r in q("SELECT * FROM settings")}


@app.put("/api/settings")
def put_settings(b: dict, u=Depends(need("admin"))):
    for k in ("tva", "company"):
        if k in b:
            q("INSERT OR REPLACE INTO settings VALUES(?,?)", (k, str(b[k])), commit=True)
    return {"ok": True}


# ---------- frontend statique ----------
# Monté en dernier : les routes /api et /ws passent avant.
if FRONTEND.is_dir():
    if (FRONTEND / "img").is_dir():          # photos optionnelles des véhicules
        app.mount("/img", StaticFiles(directory=FRONTEND / "img"), name="img")

    @app.get("/", include_in_schema=False)
    def index():
        return FileResponse(FRONTEND / "index.html")

    app.mount("/", StaticFiles(directory=FRONTEND, html=True), name="frontend")
