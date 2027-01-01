#!/usr/bin/env python3
"""seed_year.py — jeu de données de démonstration TMS sur 12 mois.

    python scripts/seed_year.py seed            # insère (refuse si déjà présent)
    python scripts/seed_year.py seed --reset    # efface la démo puis recrée
    python scripts/seed_year.py report          # rapport de vérification

Tout est fictif. Aucune donnée réelle, aucun secret en clair.
Les lignes créées portent is_demo = 1 : `--reset` ne supprime QUE celles-là
(sauf --adopt-legacy qui marque d'abord les anciennes données de démo).

Sécurité : le script refuse de tourner si ENV=production (sauf --allow-production).
"""
import argparse
import datetime as dt
import json
import os
import random
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CFG_PATH = ROOT / "scripts" / "seed_config.json"
TABLES = ["trucks", "drivers", "orders", "trips", "invoices", "incidents", "fuel", "parts", "positions"]
BATCH = 500
LATE_COL = 13   # index de trips.late_min dans le tuple inséré
# ordre de suppression respectant les clés étrangères
DEL_ORDER = ["positions", "fuel", "parts", "incidents", "trips", "invoices", "orders", "drivers", "trucks"]


# ---------------------------------------------------------------------------
# base de données
# ---------------------------------------------------------------------------
def db_path(cli=None) -> Path:
    if cli:
        return Path(cli).expanduser().resolve()
    env = os.getenv("TMS_DB")
    if env:
        return Path(env).expanduser().resolve()
    for c in (ROOT / "tms.db", ROOT / "data" / "tms.db"):
        if c.exists():
            return c
    return ROOT / "data" / "tms.db"


# colonnes ajoutées par la 2.1.26 (mêmes définitions que backend/main.py)
MIGRATIONS = [
    ("trucks", "vt", "TEXT"), ("trucks", "is_demo", "INTEGER DEFAULT 0"),
    ("drivers", "is_demo", "INTEGER DEFAULT 0"), ("orders", "is_demo", "INTEGER DEFAULT 0"),
    ("trips", "km", "INTEGER"), ("trips", "late_min", "INTEGER"),
    ("trips", "is_demo", "INTEGER DEFAULT 0"),
    ("invoices", "paid_date", "TEXT"), ("invoices", "order_id", "INTEGER"),
    ("invoices", "is_demo", "INTEGER DEFAULT 0"),
    ("incidents", "is_demo", "INTEGER DEFAULT 0"), ("fuel", "is_demo", "INTEGER DEFAULT 0"),
    ("parts", "supplier", "TEXT"), ("parts", "kind", "TEXT"),
    ("parts", "is_demo", "INTEGER DEFAULT 0"), ("positions", "is_demo", "INTEGER DEFAULT 0"),
    ("trucks", "tonnage", "REAL"), ("trips", "driver_id", "INTEGER"),
    ("incidents", "driver_id", "INTEGER"), ("orders", "deadline", "TEXT"),
]


def connect(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(path)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys=ON")
    for table, col, typ in MIGRATIONS:
        cols = {r[1] for r in c.execute(f"PRAGMA table_info({table})")}
        if col not in cols:
            c.execute(f"ALTER TABLE {table} ADD COLUMN {col} {typ}")
    c.commit()
    return c


# ---------------------------------------------------------------------------
# référentiels (fictifs)
# ---------------------------------------------------------------------------
# plaque, libellé du type, catégorie technique, km actuel, tonnage
FLEET = [
    ("12345-A-1", "Semi 24 t", "semi", 182400, 24.0),
    ("67890-B-6", "Porteur 12 t", "porteur", 96350, 12.0),
    ("24680-A-9", "Frigo 8 t", "frigo", 141800, 8.0),
    ("13579-D-1", "Fourgon 3 t", "fourgon", 58200, 3.5),
    ("20987-C-3", "Plateau 20 t", "plateau", 121500, 20.0),
    ("31245-K-7", "Citerne 30 t", "citerne", 98700, 30.0),
    ("45781-H-2", "Benne 26 t", "benne", 76400, 26.0),
    ("58420-T-5", "Porte-engin 35 t", "porte-engin", 63900, 35.0),
]

# plaque, nom, permis, note, année d'embauche
DRIVERS = [
    ("12345-A-1", "Hassan Benali", "EC", 4.8, 2016),
    ("67890-B-6", "Karim El Idrissi", "C", 4.6, 2019),
    ("24680-A-9", "Mohamed Amrani", "EC", 4.9, 2014),      # permis EC : frigo = porteur lourd
    ("13579-D-1", "Saïd Ouhssain", "B", 4.4, 2021),
    ("20987-C-3", "Rachid El Moutaouakil", "C", 4.5, 2017),   # plateau -> C
    ("31245-K-7", "Youssef Aït Baha", "EC", 4.7, 2018),       # citerne -> EC
    ("45781-H-2", "Brahim Aït Oufella", "C", 4.3, 2022),
    ("58420-T-5", "Hamza Boukhris", "EC", 4.9, 2015),
]

# nom du client, catégories de camions servies, délai de paiement (jours), petit client ?
CLIENTS = [
    ("Souss Agrumes", ["frigo", "semi"], 30, False),
    ("Maghreb Textile", ["semi", "porteur", "plateau"], 60, False),
    ("Atlas Boissons", ["semi", "porteur", "plateau", "fourgon"], 30, False),
    ("Ciments du Sud", ["benne", "plateau", "citerne"], 60, False),
    ("Pharma Sud", ["frigo", "fourgon"], 30, False),
    ("Primeur Souss", ["frigo", "porteur"], 15, True),
    ("Dari Couspate", ["semi", "porteur"], 30, False),
    ("Coopérative Argan", ["frigo", "fourgon", "porteur"], 15, True),
    ("Granulats Souss", ["benne", "plateau"], 30, False),
    ("Atlas Carburants", ["citerne"], 30, False),
    ("BTP Anza Construction", ["plateau", "porte-engin", "benne"], 60, False),
    ("Frais Export Souss", ["frigo"], 30, False),
    ("Transitaire Port Agadir", ["semi", "porteur", "plateau"], 30, False),
]

# villes : coordonnées fictives mais plausibles (Agadir / Souss-Massa)
CITY = {
    "Agadir": (30.4278, -9.5981),
    "Inezgane": (30.3553, -9.5317),
    "Tiznit": (29.6974, -9.7312),
    "Taroudant": (30.4703, -8.8769),
    "Essaouira": (31.5085, -9.7595),
    "Marrakech": (31.6295, -7.9811),
    "Casablanca": (33.5731, -7.5898),
    "Laâyoune": (27.1253, -13.1625),
}

# distances routières (km, sens unique) — base de calcul des trajets
ROAD = {
    ("Agadir", "Inezgane"): 14, ("Agadir", "Tiznit"): 90, ("Agadir", "Taroudant"): 80,
    ("Agadir", "Essaouira"): 175, ("Agadir", "Marrakech"): 270, ("Agadir", "Casablanca"): 510,
    ("Agadir", "Laâyoune"): 630, ("Taroudant", "Marrakech"): 210,
    ("Taroudant", "Casablanca"): 480, ("Tiznit", "Essaouira"): 265,
    ("Inezgane", "Tiznit"): 78, ("Inezgane", "Taroudant"): 66,
    ("Marrakech", "Casablanca"): 245, ("Essaouira", "Marrakech"): 180,
    ("Tiznit", "Taroudant"): 165, ("Laâyoune", "Tiznit"): 550,
}

# tournées plausibles par catégorie de camion
ROUTES = {
    "semi": [("Agadir", "Casablanca"), ("Casablanca", "Agadir"), ("Agadir", "Marrakech"),
             ("Marrakech", "Agadir"), ("Agadir", "Laâyoune")],
    "frigo": [("Taroudant", "Agadir"), ("Agadir", "Marrakech"), ("Agadir", "Casablanca"),
              ("Taroudant", "Marrakech"), ("Taroudant", "Casablanca"), ("Agadir", "Taroudant")],
    "citerne": [("Agadir", "Inezgane"), ("Agadir", "Tiznit"), ("Agadir", "Taroudant"),
                ("Tiznit", "Agadir"), ("Inezgane", "Agadir"), ("Agadir", "Essaouira")],
    "benne": [("Agadir", "Tiznit"), ("Inezgane", "Agadir"), ("Agadir", "Inezgane"),
              ("Taroudant", "Agadir"), ("Agadir", "Taroudant"), ("Tiznit", "Agadir")],
    "porte-engin": [("Agadir", "Marrakech"), ("Marrakech", "Agadir"), ("Agadir", "Taroudant"),
                    ("Agadir", "Tiznit"), ("Casablanca", "Agadir")],
    "fourgon": [("Agadir", "Inezgane"), ("Agadir", "Tiznit"), ("Agadir", "Essaouira"),
                ("Inezgane", "Agadir"), ("Agadir", "Taroudant"), ("Inezgane", "Tiznit")],
    "porteur": [("Agadir", "Taroudant"), ("Agadir", "Tiznit"), ("Agadir", "Essaouira"),
                ("Agadir", "Marrakech"), ("Taroudant", "Agadir"), ("Tiznit", "Agadir")],
    "plateau": [("Agadir", "Inezgane"), ("Agadir", "Marrakech"), ("Agadir", "Casablanca"),
                ("Inezgane", "Agadir"), ("Agadir", "Taroudant"), ("Agadir", "Tiznit")],
}

LOADS = {
    "semi": ["22 palettes", "24 palettes", "20 t de marchandises", "18 t"],
    "frigo": ["18 palettes fraîches", "12 t à 4 °C", "22 palettes de fruits", "900 colis frais"],
    "citerne": ["12 000 L de gasoil", "8 000 L de gasoil", "15 000 L de carburant"],
    "benne": ["26 t de sable", "18 t de gravats", "22 t de granulats"],
    "porte-engin": ["1 pelle 21 t", "1 chargeuse 18 t", "1 compacteur 12 t"],
    "fourgon": ["40 colis", "120 colis", "6 palettes", "3 t de pièces"],
    "porteur": ["12 palettes", "8 t de marchandises", "60 colis"],
    "plateau": ["20 t de ferraille", "16 m de tubes", "18 t de ciment"],
}

SUPPLIERS = ["Souss Pièces Auto", "Atlas Truck Parts", "Garage Anza Diesel",
             "Maghreb Pneus", "Techno Frigo Agadir", "Comptoir Industriel Souss"]

BREAKDOWNS = ["Turbo HS", "Batterie à plat", "Fuite circuit de freinage", "Alternateur",
              "Embrayage usé", "Pompe à injection", "Radiateur percé", "Capteur ABS",
              "Fuite d'air suspension", "Démarreur"]

# fériés marocains à date fixe (mois, jour)
FIXED_HOLIDAYS = [(1, 1), (1, 11), (5, 1), (7, 30), (8, 14), (8, 20), (8, 21), (11, 6), (11, 18)]
# fêtes religieuses : fenêtres approximatives (fictives, fournies à titre indicatif)
RELIGIOUS = {
    2025: [("2025-03-01", "2025-03-30"), ("2025-03-31", "2025-04-01"),
           ("2025-06-07", "2025-06-09"), ("2025-06-27", "2025-06-27"),
           ("2025-09-05", "2025-09-05"), ("2025-12-24", "2025-12-24")],
    2026: [("2026-02-18", "2026-03-19"), ("2026-03-20", "2026-03-21"),
           ("2026-05-26", "2026-05-28"), ("2026-06-16", "2026-06-16"),
           ("2026-08-25", "2026-08-26")],
    2027: [("2027-02-08", "2027-03-09"), ("2027-03-10", "2027-03-11")],
}


def road_km(a: str, b: str) -> int:
    if a == b:
        return 0
    if (a, b) in ROAD:
        return ROAD[(a, b)]
    if (b, a) in ROAD:
        return ROAD[(b, a)]
    # sinon : passage par Agadir (hub)
    return abs(ROAD.get((a, "Agadir"), ROAD.get(("Agadir", a), 300))
               + ROAD.get((b, "Agadir"), ROAD.get(("Agadir", b), 300)))


def is_holiday(day: dt.date) -> bool:
    if (day.month, day.day) in FIXED_HOLIDAYS:
        return True
    for a, b in RELIGIOUS.get(day.year, []):
        if a <= day.isoformat() <= b:
            return True
    return False


def in_ramadan(day: dt.date) -> bool:
    return any(a <= day.isoformat() <= b for a, b in RELIGIOUS.get(day.year, [])
               if a[5:] in ("02-18", "03-01", "02-08"))


# ---------------------------------------------------------------------------
# génération
# ---------------------------------------------------------------------------
class Seed:
    def __init__(self, conn: sqlite3.Connection, cfg: dict):
        self.c = conn
        self.cfg = cfg
        self.rng = random.Random(cfg["seed"])
        self.today = dt.date.today()
        self.start = self.today - dt.timedelta(days=int(30.44 * cfg["months"]))
        self.end = self.today + dt.timedelta(days=cfg["future_days"])
        self.rows = {t: [] for t in TABLES}
        self.truck_id = {}          # plaque -> id
        self.driver_id = {}         # plaque -> id
        self.rate = {}              # plaque -> tarif MAD/km
        self.conso = {}             # plaque -> L/100
        self.km_done = {}           # plaque -> km parcourus
        self.breakdown = {}         # plaque -> {date: jours restants}
        self.used_spare = set()     # (client, mois) déjà facturés en groupé
        self.odo_last = {}          # truck_id -> dernier odomètre connu

    # ---- helpers dates / saisonnalité -------------------------------------
    def day_range(self):
        d = self.start
        while d <= self.end:
            yield d
            d += dt.timedelta(days=1)

    def season_factor(self, day: dt.date, cat: str) -> float:
        s = self.cfg["seasonality"]
        f = 1.0
        if cat == "frigo" and day.month in s["agrumes"]["months"]:
            f *= s["agrumes"]["factor"]
        if in_ramadan(day):
            f *= s["ramadan_factor"]
        if day.month == 8:
            f *= s["aout_factor"]
        # pic avant l'Aïd (10 jours avant chaque Aïd al-Adha)
        for a, _ in RELIGIOUS.get(day.year, []):
            if a[5:] == "05-26" and 0 <= (dt.date.fromisoformat(a) - day).days <= 10:
                f *= s["avant_aid_factor"]
        return f

    def plan_breakdowns(self):
        """1 à 3 pannes par camion et par an, immobilisation 1 à 5 jours."""
        for plate, _typ, cat, _km, _t in FLEET:
            days = {}
            for _ in range(self.rng.choice([1, 2, 2, 3])):
                d = self.start + dt.timedelta(days=self.rng.randint(10, (self.end - self.start).days - 5))
                stay = self.rng.randint(1, 5)
                for i in range(stay):
                    days[(d + dt.timedelta(days=i)).isoformat()] = stay - i
            self.breakdown[plate] = days

    # ---- trajets ----------------------------------------------------------
    def gen_trips(self):
        today = self.today
        for idx, (plate, typ, cat, km_actuel, tonnage) in enumerate(FLEET, start=1):
            tid = idx
            did = idx
            blocked = self.breakdown[plate]
            km_total = 0
            n_late = 0
            for day in self.day_range():
                if day.isoformat() in blocked:
                    continue
                # nombre de trajets du jour
                p = 1.0
                if day.weekday() == 6:                       # dimanche
                    p = self.cfg["sunday_ratio"]
                elif is_holiday(day):
                    p = self.cfg["holiday_ratio"]
                p *= self.season_factor(day, cat)
                n = 2 if self.rng.random() < 0.12 * p else (1 if self.rng.random() < 0.9 * p else 0)
                if n == 0:
                    continue
                # enchaînement des créneaux, jamais de chevauchement
                t = 6.5
                for k in range(n):
                    a, b = self.rng.choice(ROUTES[cat])
                    km = int(road_km(a, b) * self.rng.uniform(0.97, 1.08))
                    dur = round(max(0.75, km / 60.0) * 4) / 4      # 60 km/h, arrondi au quart d'heure
                    t = t if k == 0 else t + self.rng.uniform(0.5, 1.5)
                    if t + dur > 22:
                        break
                    s, e = round(t, 2), round(t + dur, 2)
                    t = e
                    # statut : le passé est livré, le retard est mémorisé dans late_min
                    late_min = 0
                    if day < today:
                        status = "livre"
                        if self.rng.random() < self.monthly_late(day):
                            late_min = self.rng.choice([12, 25, 40, 55, 70, 95, 130, 180])
                            n_late += 1
                    elif day == today:
                        h = dt.datetime.now().hour + dt.datetime.now().minute / 60
                        status = "planifie" if h < s else ("route" if h < e else "livre")
                        if status == "route" and self.rng.random() < 0.06:
                            status = "retard"
                    else:
                        status = "planifie"
                    client = self.pick_client(cat)
                    load = self.rng.choice(LOADS[cat])
                    oid = len(self.rows["orders"]) + 1
                    self.rows["orders"].append(
                        (oid, client, a, b, load, round(dur, 2), "affectee", day.isoformat(), 1))
                    self.rows["trips"].append(
                        (len(self.rows["trips"]) + 1, oid, tid, did, day.isoformat(), a, b,
                         s, e, status, client, load, km, late_min, 1))
                    km_total += km
            self.km_done[plate] = km_total
            self.rate[plate] = round(self.rng.uniform(*self.cfg["rate_per_km"][cat]), 2)
            self.conso[plate] = round(self.rng.uniform(*self.cfg["conso_l100"][cat]), 2)
        self.enforce_punctuality()
        self.mark_today()

    def enforce_punctuality(self):
        """Cale le taux de retard de chaque mois sur la cible (88–96 % de ponctualité)."""
        by_month = {}
        for i, t in enumerate(self.rows["trips"]):
            if t[4] < self.today.isoformat() and t[9] == "livre":
                by_month.setdefault(t[4][:7], []).append(i)
        for month, idx in by_month.items():
            d0 = dt.date.fromisoformat(month + "-15")
            target = round(self.monthly_late(d0) * len(idx))
            late = [i for i in idx if self.rows["trips"][i][LATE_COL]]
            self.rng.shuffle(late)
            while len(late) > target:                      # trop de retards : on en enlève
                i = late.pop()
                r = list(self.rows["trips"][i]); r[LATE_COL] = 0
                self.rows["trips"][i] = tuple(r)
            pool = [i for i in idx if not self.rows["trips"][i][LATE_COL]]
            self.rng.shuffle(pool)
            while len(late) < target and pool:             # pas assez : on en ajoute
                i = pool.pop()
                r = list(self.rows["trips"][i])
                r[LATE_COL] = self.rng.choice([15, 30, 45, 60, 90, 120])
                self.rows["trips"][i] = tuple(r)
                late.append(i)

    def mark_today(self):
        """Aujourd'hui : quelques trajets en route et un seul en retard (alerte moyenne)."""
        today = self.today.isoformat()
        idx = [i for i, t in enumerate(self.rows["trips"]) if t[4] == today]
        if len(idx) < 3:
            # jour férié / dimanche : on rapatrie quelques trajets du lendemain
            future = sorted([i for i, t in enumerate(self.rows["trips"]) if t[4] > today],
                            key=lambda i: self.rows["trips"][i][4])
            for i in future[:4 - len(idx)]:
                r = list(self.rows["trips"][i]); r[4] = today
                self.rows["trips"][i] = tuple(r)
                idx.append(i)
        now = dt.datetime.now()
        h = round(now.hour + now.minute / 60 - 0.75, 2)     # parti il y a 45 min
        for k, i in enumerate(idx):
            r = list(self.rows["trips"][i])
            if k < 2:                                       # 2 camions sur la route
                r[7], r[8] = min(h, 20.0), min(h + 1.5, 21.5)
                r[9] = "route"
            elif k == 2:                                    # 1 trajet en retard
                r[7], r[8] = 6.5, 9.0
                r[9] = "retard"
            else:
                r[9] = "planifie"
                r[7], r[8] = max(14.0, min(h + 1, 19.0)), max(16.0, min(h + 3, 21.5))
            self.rows["trips"][i] = tuple(r)

    def monthly_late(self, day: dt.date) -> float:
        """8 à 12 % de retards, en légère baisse dans le temps (amélioration)."""
        lo, hi = self.cfg["punctuality"]["late_rate"]
        span = max(1, (self.end - self.start).days)
        x = (day - self.start).days / span
        hi, lo = (hi, lo) if self.cfg["punctuality"]["improving"] else (lo, hi)
        return hi + (lo - hi) * x

    def pick_client(self, cat: str) -> str:
        pool = [c for c in CLIENTS if cat in c[1]]
        weights = []
        for name, cats, _d, small in pool:
            w = 1.0 / (1 + len(cats)) * (1.4 if small else 1.0)
            weights.append(w)
        return self.rng.choices([c[0] for c in pool], weights=weights)[0]

    # ---- commandes à affecter (non planifiées) ---------------------------
    def gen_pending_orders(self):
        extra = [("Souss Agrumes", "Agadir", "Casablanca", "22 palettes de clémentines", 3),
                 ("BTP Anza Construction", "Agadir", "Tiznit", "1 compacteur 12 t", 6),
                 ("Atlas Carburants", "Agadir", "Taroudant", "12 000 L de gasoil", 8)]
        for client, a, b, load, in_days in extra:
            self.rows["orders"].append(
                (len(self.rows["orders"]) + 1, client, a, b, load,
                 round(max(0.75, road_km(a, b) / 60) * 4) / 4, "a_affecter",
                 (self.today + dt.timedelta(days=in_days)).isoformat(), 1))

    # ---- factures ---------------------------------------------------------
    def gen_invoices(self):
        delivered = [t for t in self.rows["trips"]
                     if t[9] in ("livre", "retard") and t[4] <= self.today.isoformat()]
        cat_of = {i: cat for i, (_p, _t, cat, _k, _t2) in enumerate(FLEET, start=1)}
        by_plate = {i: p for i, (p, _t, _c, _k, _t2) in enumerate(FLEET, start=1)}
        terms = {c[0]: c[2] for c in CLIENTS}
        small = {c[0] for c in CLIENTS if c[3]}

        # 1) petits clients : une facture groupée par client et par mois
        grouped = {}
        singles = []
        for tr in delivered:
            tid, day, a, b, client, km = tr[2], tr[4], tr[5], tr[6], tr[10], tr[12]
            if client in small:
                grouped.setdefault((client, day[:7]), []).append(tr)
            else:
                singles.append(tr)

        bills = []      # (date, client, type, amt, order_id)
        for tr in singles:
            loc = cat_of[tr[2]]
            plate = by_plate[tr[2]]
            amt = max(self.cfg["min_course"][loc], tr[12] * self.rate[plate])
            typ = "Transport frigorifique" if loc == "frigo" else "Transport de marchandises"
            if loc == "porte-engin" and self.rng.random() < 0.25:
                typ = "Location de camion"
            if self.rng.random() < 0.02:
                typ = "Frais d'attente"
            d = dt.date.fromisoformat(tr[4]) + dt.timedelta(days=self.rng.randint(1, 3))
            bills.append((d, tr[10], typ, round(amt, 2), tr[1]))

        for (client, month), trs in grouped.items():
            km = sum(t[12] for t in trs)
            plate = by_plate[trs[0][2]]
            loc = cat_of[trs[0][2]]
            amt = max(self.cfg["min_course"][loc], km * self.rate[plate]) * 0.95
            last = max(dt.date.fromisoformat(t[4]) for t in trs)
            d = last + dt.timedelta(days=self.rng.randint(1, 3))
            typ = "Transport frigorifique" if loc == "frigo" else "Transport de marchandises"
            bills.append((d, client, typ, round(amt, 2), None))
            self.used_spare.add((client, month))

        # 2) acomptes rares
        for _ in range(2):
            client = self.rng.choice([c[0] for c in CLIENTS])
            d = self.start + dt.timedelta(days=self.rng.randint(30, (self.end - self.start).days - 40))
            bills.append((d, client, "Acompte", round(self.rng.uniform(3000, 9000), 2), None))

        bills.sort(key=lambda x: (x[0], x[1]))
        # 3) numérotation FAC-AAAA-NNN sans trou, par année
        counters, inv = {}, []
        for d, client, typ, amt, oid in bills:
            counters[d.year] = counters.get(d.year, 0) + 1
            n = f"FAC-{d.year}-{counters[d.year]:03d}"
            inv.append((n, client, typ, amt, d, oid))

        pay = self.cfg["payments"]
        for n, client, typ, amt, d, oid in inv:
            term = terms.get(client, 30)
            due = d + dt.timedelta(days=term)
            r = self.rng.random()
            paid, paid_date = 1, None
            if due > self.today and r < pay["unpaid"] + 0.30:
                # facture récente : encore en attente (normale, pas en retard)
                paid, paid_date = 0, None
            elif r < pay["on_time"]:
                paid_date = due - dt.timedelta(days=self.rng.randint(0, 5))
            elif r < pay["on_time"] + pay["late_1_30"]:
                paid_date = due + dt.timedelta(days=self.rng.randint(1, 30))
            elif r < pay["on_time"] + pay["late_1_30"] + pay["late_31_60"]:
                paid_date = due + dt.timedelta(days=self.rng.randint(31, 60))
            else:
                paid_date = None
            if paid_date and paid_date > self.today:
                paid_date = self.today - dt.timedelta(days=self.rng.randint(0, 3))
            paid = 1 if paid_date else 0
            self.rows["invoices"].append(
                (n, client, typ, amt, d.isoformat(), due.isoformat(), paid,
                 paid_date.isoformat() if paid_date else None, oid, 1))

        # une seule facture impayée en retard : la plus ancienne échéance passée
        today_iso = self.today.isoformat()
        candidates = [i for i, r in enumerate(self.rows["invoices"])
                      if not r[6] and r[5] < today_iso]
        keep = min(candidates, key=lambda i: self.rows["invoices"][i][5]) if candidates else None
        for i, row in enumerate(self.rows["invoices"]):
            n, client, typ, amt, d, due, paid, pd, oid, dm = row
            if i == keep or (not paid and due >= today_iso):
                continue
            if not paid:                      # impayée mais pas en retard : échéance repoussée
                due = (self.today + dt.timedelta(days=self.rng.randint(4, 50))).isoformat()
            self.rows["invoices"][i] = (n, client, typ, amt, d, due, paid, pd, oid, dm)

    # ---- carburant --------------------------------------------------------
    def gen_fuel(self):
        cat_of = {i: cat for i, (_p, _t, cat, _k, _t2) in enumerate(FLEET, start=1)}
        plate_of = {i: p for i, (p, _t, _c, _k, _t2) in enumerate(FLEET, start=1)}
        trips = sorted([t for t in self.rows["trips"] if t[4] <= self.today.isoformat()],
                       key=lambda t: (t[2], t[4], t[7]))
        by_truck = {}
        for t in trips:
            by_truck.setdefault(t[2], []).append(t)

        for tid, ts in by_truck.items():
            plate = plate_of[tid]
            cat = cat_of[tid]
            start_odo = dict((p, k) for p, _t, _c, k, _t2 in FLEET)[plate] - self.km_done[plate]
            start_odo = max(12000, start_odo)
            fills = self.cfg["fuel_fill_km"].get(cat, self.cfg["fuel_fill_km"]["default"])
            target = self.rng.uniform(*fills)
            since_fill, odo = 0, start_odo
            for t in ts:
                odo += t[12]
                since_fill += t[12]
                if since_fill >= target:
                    litres = round(since_fill * self.conso[plate] / 100, 1)
                    price = self.price_per_litre(dt.date.fromisoformat(t[4]))
                    self.rows["fuel"].append(
                        (len(self.rows["fuel"]) + 1, tid, t[4], litres,
                         round(litres * price, 2), odo, "Plein gasoil", 1))
                    since_fill = 0
                    target = self.rng.uniform(*fills)


    def price_per_litre(self, day: dt.date) -> float:
        lo, hi = self.cfg["fuel_price_mad"]
        # légère hausse sur l'année + variation mensuelle
        x = (day - self.start).days / max(1, (self.end - self.start).days)
        base = lo + (hi - lo) * (0.35 + 0.55 * x)
        return round(base + self.rng.uniform(-0.25, 0.25), 2)

    # ---- entretiens, pièces, pannes --------------------------------------
    def gen_parts(self):
        cat_of = {i: cat for i, (_p, _t, cat, _k, _t2) in enumerate(FLEET, start=1)}
        plate_of = {i: p for i, (p, _t, _c, _k, _t2) in enumerate(FLEET, start=1)}
        m = self.cfg["maintenance"]
        trips = sorted(self.rows["trips"], key=lambda t: (t[2], t[4], t[7]))
        by_truck = {}
        for t in trips:
            by_truck.setdefault(t[2], []).append(t)
        last_oil = {}

        for tid, ts in by_truck.items():
            plate = plate_of[tid]
            cat = cat_of[tid]
            start_odo = max(12000, dict((p, k) for p, _t, _c, k, _t2 in FLEET)[plate] - self.km_done[plate])
            odo = start_odo
            next_oil = start_odo + self.rng.uniform(*m["oil_km"])
            next_tyres = start_odo + self.rng.uniform(*m["tyres_km"])
            next_brakes = start_odo + self.rng.uniform(*m["brakes_km"])
            for t in ts:
                odo += t[12]
                day = t[4]
                if odo >= next_oil:
                    self.add_part(tid, day, "Vidange + filtres", 1,
                                  self.rng.uniform(850, 1600) * (1.5 if cat in ("semi", "citerne", "porte-engin") else 1),
                                  odo, "entretien", "Huile 15W40 + filtres")
                    last_oil[plate] = (day, odo)
                    next_oil = odo + self.rng.uniform(*m["oil_km"])
                if odo >= next_tyres:
                    qty = 4 if cat in ("fourgon", "porteur") else 6
                    self.add_part(tid, day, f"Pneus ({qty})", qty,
                                  qty * self.rng.uniform(2100, 3400), odo, "entretien", "Remplacement pneus")
                    next_tyres = odo + self.rng.uniform(*m["tyres_km"])
                if odo >= next_brakes:
                    self.add_part(tid, day, "Plaquettes + disques", 1,
                                  self.rng.uniform(1800, 4200), odo, "entretien", "Freinage")
                    next_brakes = odo + self.rng.uniform(*m["brakes_km"])

            # visite technique annuelle + petites pièces
            self.add_part(tid, (self.start + dt.timedelta(days=self.rng.randint(5, 60))).isoformat(),
                          "Visite technique", 1, self.rng.uniform(300, 500), odo, "entretien", "Contrôle annuel")
            for _ in range(self.rng.randint(3, 5)):
                day = (self.start + dt.timedelta(days=self.rng.randint(5, (self.end - self.start).days - 5))).isoformat()
                name, qty, cost = self.rng.choice([
                    ("Batterie 12 V", 1, 1450), ("Balais essuie-glace", 2, 180),
                    ("Filtre à air", 1, 320), ("Ampoules LED", 4, 90),
                    ("Liquide de refroidissement", 2, 140), ("Rétroviseur", 1, 780)])
                self.add_part(tid, day, name, qty, cost * qty, odo, "piece", "Consommable")

            self.odo_last[tid] = int(odo)

    def add_part(self, tid, day, name, qty, cost, km, kind, note):
        self.rows["parts"].append(
            (len(self.rows["parts"]) + 1, tid, day, name, qty, round(cost, 2), int(km), note,
             self.rng.choice(SUPPLIERS), kind, 1))

    def gen_incidents(self):
        plate_of = {i: p for i, (p, _t, _c, _k, _t2) in enumerate(FLEET, start=1)}
        # 1) une panne par immobilisation
        for tid, plate in plate_of.items():
            first_days = sorted({d for d, left in self.breakdown[plate].items()
                                 if left == max(self.breakdown[plate].values())})[:1]
            for d in first_days:
                self.add_part(tid, d, self.rng.choice(BREAKDOWNS), 1,
                              self.rng.uniform(1800, 9500), self.odo_last.get(tid, 0),
                              "piece", "Réparation panne")
                self.rows["incidents"].append(
                    (len(self.rows["incidents"]) + 1, tid, tid, "Panne",
                     self.rng.choice(BREAKDOWNS) + " — immobilisation",
                     d + "T08:15", 1, 1))
        # 2) accrochages, marchandise abîmée, retards
        rng = self.rng
        for _ in range(3):
            tid = rng.randint(1, 8)
            self.rows["incidents"].append(
                (len(self.rows["incidents"]) + 1, tid, tid, "Accident", "Accrochage mineur en manœuvre",
                 self.pick_day() + "T11:40", 1, 1))
        for _ in range(3):
            tid = rng.randint(1, 8)
            self.rows["incidents"].append(
                (len(self.rows["incidents"]) + 1, tid, tid, "Marchandise abîmée",
                 "Palettes endommagées au déchargement", self.pick_day() + "T15:20", 1, 1))
        for _ in range(6):
            tid = rng.randint(1, 8)
            self.rows["incidents"].append(
                (len(self.rows["incidents"]) + 1, tid, tid, "Retard", "Bouchon / attente au chargement",
                 self.pick_day() + "T09:05", 1, 1))
        # 3) deux incidents ouverts (visibles dans Alertes, non urgents)
        self.rows["incidents"].append(
            (len(self.rows["incidents"]) + 1, 3, 3, "Marchandise abîmée",
             "Cartons écrasés — litige client en cours",
             (self.today - dt.timedelta(days=2)).isoformat() + "T10:30", 0, 1))
        self.rows["incidents"].append(
            (len(self.rows["incidents"]) + 1, 6, 6, "Retard",
             "Retard de livraison — attente de déchargement",
             (self.today - dt.timedelta(days=1)).isoformat() + "T17:10", 0, 1))

    def pick_day(self) -> str:
        d = self.start + dt.timedelta(days=self.rng.randint(10, (self.end - self.start).days - 30))
        return d.isoformat()

    # ---- GPS : dernière position des camions en route ---------------------
    def gen_positions(self):
        route_today = [t for t in self.rows["trips"]
                       if t[4] == self.today.isoformat() and t[9] == "route"]
        for t in route_today[:4]:
            a, b = t[5], t[6]
            if a not in CITY or b not in CITY:
                continue
            f = self.rng.uniform(0.25, 0.75)
            lat = CITY[a][0] + (CITY[b][0] - CITY[a][0]) * f + self.rng.uniform(-0.02, 0.02)
            lng = CITY[a][1] + (CITY[b][1] - CITY[a][1]) * f + self.rng.uniform(-0.02, 0.02)
            self.rows["positions"].append(
                (len(self.rows["positions"]) + 1, t[2], round(lat, 5), round(lng, 5),
                 round(self.rng.uniform(45, 78), 1),
                 dt.datetime.now().replace(microsecond=0).isoformat(), 1))

    # ---- flotte : km, échéances, alertes ---------------------------------
    def truck_updates(self):
        """Échéances calibrées : 2 alertes critiques et 4 moyennes au total."""
        out = []
        for i, (plate, typ, cat, km, tonnage) in enumerate(FLEET, start=1):
            if i == 1:      # entretien DÉPASSÉ  -> alerte critique
                service = self.today - dt.timedelta(days=2)
            else:
                service = self.today + dt.timedelta(days=self.rng.randint(45, 210))
            if i == 2:      # assurance proche -> alerte moyenne
                ins = self.today + dt.timedelta(days=18)
            else:
                ins = self.today + dt.timedelta(days=self.rng.randint(60, 330))
            vt = self.today + dt.timedelta(days=self.rng.randint(20, 300))
            out.append((plate, km, tonnage, service.isoformat(), ins.isoformat(), vt.isoformat()))
        return out

    def driver_dates(self):
        """Permis : aucun dans les 60 jours (pas d'alerte permis)."""
        out = {}
        for i, (plate, name, permis, note, since) in enumerate(DRIVERS, start=1):
            exp = self.today + dt.timedelta(days=self.rng.randint(75, 900))
            out[plate] = exp.isoformat()
        return out

    # ---- insertion --------------------------------------------------------
    def clear(self):
        for t in ("trips", "orders", "invoices", "incidents", "positions", "fuel", "parts"):
            self.c.execute(f"DELETE FROM {t}")
        self.c.execute("DELETE FROM drivers")
        self.c.execute("DELETE FROM trucks")
        self.c.commit()

    def insert(self):
        c = self.c
        c.execute("BEGIN")
        try:
            # flotte
            dates = self.truck_updates()
            for i, ((plate, typ, cat, km, tonnage), (p2, k2, t2, svc, ins, vt)) in enumerate(
                    zip(FLEET, dates), start=1):
                c.execute("INSERT INTO trucks(id,plate,type,km,service,ins,tonnage,vt,is_demo) "
                          "VALUES(?,?,?,?,?,?,?,?,1)", (i, plate, typ, km, svc, ins, t2, vt))
            # chauffeurs (un par camion)
            exp = self.driver_dates()
            for i, (plate, name, permis, note, since) in enumerate(DRIVERS, start=1):
                tel = f"06 6{self.rng.randint(0, 9)} {self.rng.randint(10, 99)} " \
                      f"{self.rng.randint(10, 99)} {self.rng.randint(10, 99)}"
                c.execute("INSERT INTO drivers(id,name,tel,permis,exp,note,since,truck_id,is_demo) "
                          "VALUES(?,?,?,?,?,?,?,?,1)",
                          (i, name, tel, permis, exp[plate], note, since, i))

            self._exec("orders", "INSERT INTO orders(id,client,origin,dest,load,dur,status,deadline,is_demo) "
                                 "VALUES(?,?,?,?,?,?,?,?,?)")
            self._exec("trips", "INSERT INTO trips(id,order_id,truck_id,driver_id,day,origin,dest,s,e,status,"
                                "client,load,km,late_min,is_demo) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
            self._exec("invoices", "INSERT INTO invoices(n,client,type,amt,date,due,paid,paid_date,order_id,"
                                   "is_demo) VALUES(?,?,?,?,?,?,?,?,?,?)")
            self._exec("fuel", "INSERT OR REPLACE INTO fuel(id,truck_id,date,liters,price,km,note,is_demo) "
                               "VALUES(?,?,?,?,?,?,?,?)")
            self._exec("parts", "INSERT OR REPLACE INTO parts(id,truck_id,date,name,qty,cost,km,note,"
                                "supplier,kind,is_demo) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
            self._exec("incidents", "INSERT INTO incidents(id,truck_id,driver_id,type,text,date,resolved,"
                                    "is_demo) VALUES(?,?,?,?,?,?,?,?)")
            self._exec("positions", "INSERT INTO positions(id,truck_id,lat,lng,speed,ts,is_demo) "
                                    "VALUES(?,?,?,?,?,?,?)")
            c.commit()
        except Exception:
            c.rollback()
            raise

    def _exec(self, table, sql):
        rows = self.rows[table]
        for i in range(0, len(rows), BATCH):
            self.c.executemany(sql, rows[i:i + BATCH])

    # ---- orchestration ----------------------------------------------------
    def run(self):
        self.plan_breakdowns()
        self.gen_trips()
        self.gen_pending_orders()
        self.gen_invoices()
        self.gen_fuel()
        self.gen_parts()
        self.gen_incidents()
        self.gen_positions()
        self.clear()
        self.insert()


# ---------------------------------------------------------------------------
# rapport de vérification
# ---------------------------------------------------------------------------
CONSO = {"fourgon": (11, 13), "porteur": (24, 27), "plateau": (28, 32), "frigo": (30, 34),
         "semi": (32, 36), "citerne": (33, 37), "benne": (35, 40), "porte-engin": (38, 42)}


def report(path: Path) -> str:
    c = sqlite3.connect(path)
    c.row_factory = sqlite3.Row
    today = dt.date.today()
    L = []
    add = L.append

    def one(sql, a=()):
        return c.execute(sql, a).fetchone()[0]

    add("# Rapport de vérification — données de démonstration TMS")
    add(f"\nBase : `{path}` · généré le {today.isoformat()} (UTC)\n")

    add("## 1. Lignes par table\n")
    add("| Table | Lignes | dont démo |")
    add("|---|---:|---:|")
    for t in TABLES + ["users", "settings"]:
        n = one(f"SELECT COUNT(*) FROM {t}")
        demo = "-"
        if t in TABLES:
            demo = str(one(f"SELECT COUNT(*) FROM {t} WHERE is_demo=1"))
        add(f"| `{t}` | {n} | {demo} |")

    add("\n## 2. Chiffre d'affaires par mois (factures HT)\n")
    add("| Mois | Factures | CA HT | CA TTC |")
    add("|---|---:|---:|---:|")
    for r in c.execute("SELECT substr(date,1,7) m, COUNT(*) n, SUM(amt) s FROM invoices "
                       "GROUP BY m ORDER BY m"):
        add(f"| {r['m']} | {r['n']} | {r['s']:,.0f} | {r['s']*1.2:,.0f} |")

    tot = c.execute("SELECT SUM(amt) s, COUNT(*) n FROM invoices").fetchone()
    paid = c.execute("SELECT SUM(amt) s FROM invoices WHERE paid=1").fetchone()[0] or 0
    late = c.execute("SELECT SUM(amt) s FROM invoices WHERE paid=0 AND due<?",
                     (today.isoformat(),)).fetchone()[0] or 0
    add(f"\n- **Total facturé** : {tot['s']:,.0f} MAD HT ({tot['n']} factures)")
    add(f"- **Encaissé** : {paid:,.0f} MAD")
    add(f"- **En attente** : {tot['s'] - paid - late:,.0f} MAD")
    add(f"- **En retard** : {late:,.0f} MAD")

    add("\n## 3. Carburant et pièces par mois\n")
    add("| Mois | Carburant (MAD) | Litres | Pièces (MAD) | Coût total |")
    add("|---|---:|---:|---:|---:|")
    rows = c.execute("""
        SELECT m, SUM(f) f, SUM(l) l, SUM(p) p FROM (
          SELECT substr(date,1,7) m, price f, liters l, 0 p FROM fuel
          UNION ALL SELECT substr(date,1,7) m, 0, 0, cost FROM parts)
        GROUP BY m ORDER BY m""").fetchall()
    for r in rows:
        add(f"| {r['m']} | {r['f']:,.0f} | {r['l']:,.0f} | {r['p']:,.0f} | {r['f']+r['p']:,.0f} |")

    add("\n## 4. Par camion\n")
    add("| Camion | Type | km parcourus | Litres | L/100 km | Carburant | Pièces | Coût | MAD/km |")
    add("|---|---|---:|---:|---:|---:|---:|---:|---:|")
    for t in c.execute("SELECT * FROM trucks ORDER BY id"):
        km = one("SELECT COALESCE(SUM(km),0) FROM trips WHERE truck_id=?", (t["id"],))
        litres = one("SELECT COALESCE(SUM(liters),0) FROM fuel WHERE truck_id=?", (t["id"],))
        fuel = one("SELECT COALESCE(SUM(price),0) FROM fuel WHERE truck_id=?", (t["id"],))
        parts = one("SELECT COALESCE(SUM(cost),0) FROM parts WHERE truck_id=?", (t["id"],))
        conso = litres / km * 100 if km else 0
        cost = fuel + parts
        add(f"| {t['plate']} | {t['type']} | {km:,} | {litres:,.0f} | {conso:.1f} | "
            f"{fuel:,.0f} | {parts:,.0f} | {cost:,.0f} | {cost/km if km else 0:.2f} |")

    add("\n## 5. Ponctualité par mois (trajets livrés)\n")
    add("| Mois | Livrés | En retard | Ponctualité |")
    add("|---|---:|---:|---:|")
    for r in c.execute("""SELECT substr(day,1,7) m, COUNT(*) n,
                                 SUM(COALESCE(late_min,0)>0) late
                          FROM trips WHERE status IN ('livre','retard') GROUP BY m ORDER BY m"""):
        pct = (r["n"] - r["late"]) * 100 / r["n"]
        add(f"| {r['m']} | {r['n']} | {r['late']} | {pct:.1f} % |")

    add("\n## 6. Alertes (mêmes règles que /api/alerts)\n")
    cats, crit, med = {}, 0, 0

    def al(cat, urgent):
        nonlocal crit, med
        cats[cat] = cats.get(cat, 0) + 1
        if urgent:
            crit += 1
        else:
            med += 1

    for k in c.execute("SELECT * FROM trucks"):
        for f, lab in (("service", "Entretien"), ("ins", "Assurance")):
            if k[f]:
                n = (dt.date.fromisoformat(k[f][:10]) - today).days
                if n < 30:
                    al(lab, n < 0)
    for d in c.execute("SELECT * FROM drivers"):
        if d["exp"]:
            n = (dt.date.fromisoformat(d["exp"][:10]) - today).days
            if n < 60:
                al("Permis", n < 0)
    for i in c.execute("SELECT * FROM invoices WHERE paid=0 AND due<?", (today.isoformat(),)):
        al("Factures", True)
    for o in c.execute("SELECT * FROM orders WHERE status='a_affecter' AND deadline IS NOT NULL "
                       "AND deadline<?", (today.isoformat(),)):
        al("Commandes", True)
    for t in c.execute("SELECT * FROM trips WHERE status='retard'"):
        al("Retards", False)
    for i in c.execute("SELECT * FROM incidents WHERE resolved=0"):
        al("Incidents", i["type"] in ("Panne", "Accident"))
    add("| Catégorie | Nombre |")
    add("|---|---:|")
    for k, v in sorted(cats.items()):
        add(f"| {k} | {v} |")
    add(f"\n**Total : {crit + med} alertes — {crit} critiques, {med} moyennes.**")

    add("\n## 7. Contrôles de cohérence\n")
    checks = []
    # a) chevauchement de trajets
    ov = 0
    prev = {}
    for r in c.execute("SELECT truck_id, day, s, e FROM trips ORDER BY truck_id, day, s"):
        key = (r["truck_id"], r["day"])
        if key in prev and r["s"] < prev[key] - 1e-9:
            ov += 1
        prev[key] = max(prev.get(key, 0), r["e"]) if key in prev else r["e"]
    checks.append(("Aucun chevauchement de trajets", ov == 0, f"{ov} chevauchement(s)"))
    # b) km croissants (carburant)
    bad_km = 0
    for tid in [x["id"] for x in c.execute("SELECT id FROM trucks")]:
        last = -1
        for f in c.execute("SELECT km FROM fuel WHERE truck_id=? ORDER BY date, id", (tid,)):
            if f["km"] < last:
                bad_km += 1
            last = f["km"]
    checks.append(("Odomètre jamais décroissant", bad_km == 0, f"{bad_km} anomalie(s)"))
    # c) factures orphelines (client inconnu)
    known = {x[0] for x in CLIENTS}
    orph = [r["n"] for r in c.execute("SELECT n, client FROM invoices") if r["client"] not in known]
    checks.append(("Aucune facture orpheline", not orph, f"{len(orph)} orpheline(s)"))
    # d) numéros de facture sans trou
    gaps = 0
    per_year = {}
    for r in c.execute("SELECT n FROM invoices ORDER BY n"):
        y, num = r["n"].split("-")[1], int(r["n"].split("-")[2])
        per_year.setdefault(y, []).append(num)
    for y, nums in per_year.items():
        if sorted(nums) != list(range(1, len(nums) + 1)):
            gaps += 1
    checks.append(("Numéros de facture sans trou", gaps == 0,
                   ", ".join(f"{y}: {len(n)}" for y, n in sorted(per_year.items()))))
    # e) litres ≈ km × consommation du type
    cat_of = {1: "semi", 2: "porteur", 3: "frigo", 4: "fourgon", 5: "plateau",
              6: "citerne", 7: "benne", 8: "porte-engin"}
    bad = []
    for t in c.execute("SELECT * FROM trucks ORDER BY id"):
        km = one("SELECT COALESCE(SUM(km),0) FROM trips WHERE truck_id=?", (t["id"],))
        litres = one("SELECT COALESCE(SUM(liters),0) FROM fuel WHERE truck_id=?", (t["id"],))
        if not km:
            continue
        conso = litres / km * 100
        lo, hi = CONSO[cat_of[t["id"]]]
        if not (lo - 1.5 <= conso <= hi + 1.5):
            bad.append(f"{t['plate']} {conso:.1f}")
    checks.append(("Litres cohérents avec les km", not bad,
                   ", ".join(bad) if bad else "toutes les consommations dans la fourchette du type"))
    # f) un seul chauffeur par camion
    dup = one("SELECT COUNT(*) FROM (SELECT truck_id FROM drivers GROUP BY truck_id HAVING COUNT(*)>1)")
    checks.append(("Un camion = un chauffeur", dup == 0, f"{dup} doublon(s)"))
    # g) aucun trajet pendant une immobilisation (pannes enregistrées)
    imm = 0
    for inc in c.execute("SELECT truck_id, date FROM incidents WHERE type='Panne'"):
        d0 = inc["date"][:10]
        imm += one("SELECT COUNT(*) FROM trips WHERE truck_id=? AND day=?", (inc["truck_id"], d0))
    checks.append(("Aucun trajet le jour d'une panne", imm == 0, f"{imm} trajet(s)"))
    add("| Contrôle | Résultat | Détail |")
    add("|---|---|---|")
    for name, ok, detail in checks:
        add(f"| {name} | {'✅ OK' if ok else '❌ ÉCHEC'} | {detail} |")

    add("\n## 8. Couverture des pages de l'application\n")
    add("| Page | Données affichées |")
    add("|---|---|")
    t_iso = today.isoformat()
    w0 = (today - dt.timedelta(days=today.weekday())).isoformat()
    w1 = (today + dt.timedelta(days=6)).isoformat()
    week = one("SELECT COUNT(*) FROM trips WHERE day BETWEEN ? AND ?", (w0, w1))
    pages = [
        ("Tableau de bord", f"{one('SELECT COUNT(*) FROM trucks')} camions · CA et ponctualité "
                            f"sur 6 mois (calculés depuis la base) · {crit + med} alertes"),
        ("Planning", f"{week} trajets cette semaine · "
                     f"{one('SELECT COUNT(*) FROM trips WHERE day=? AND status=?', (t_iso, 'route'))} en route · "
                     f"{one('SELECT COUNT(*) FROM trips WHERE day=? AND status=?', (t_iso, 'retard'))} en retard"),
        ("Flotte", f"{one('SELECT COUNT(*) FROM trucks')} véhicules · km, entretien, assurance, visite technique"),
        ("Chauffeurs", f"{one('SELECT COUNT(*) FROM drivers')} chauffeurs · rapport détaillé "
                       f"(trajets + historique des incidents)"),
        ("Commandes", f"{one('SELECT COUNT(*) FROM orders WHERE status=?', ('a_affecter',))} à affecter "
                      f"· les {one('SELECT COUNT(*) FROM orders WHERE status=?', ('affectee',))} autres sont planifiées"),
        ("Factures", f"{one('SELECT COUNT(*) FROM invoices')} factures · "
                     f"{one('SELECT COUNT(*) FROM invoices WHERE paid=0')} impayées, "
                     f"{one('SELECT COUNT(*) FROM invoices WHERE paid=0 AND due<?', (t_iso,))} en retard"),
        ("Carburant", f"{one('SELECT COUNT(*) FROM fuel')} pleins · litres, montant, odomètre"),
        ("Maintenance", f"{one('SELECT COUNT(*) FROM trucks')} véhicules · "
                        f"{one('SELECT COUNT(*) FROM parts')} pièces · échéances d'entretien"),
        ("Incidents", f"{one('SELECT COUNT(*) FROM incidents WHERE resolved=0')} ouverts affichés ; "
                      f"les {one('SELECT COUNT(*) FROM incidents')} de l'année sont dans la fiche chauffeur"),
        ("Carte GPS", f"{one('SELECT COUNT(*) FROM positions')} positions "
                      f"(dernière position des camions en route uniquement)"),
        ("Alertes", f"{crit + med} alertes : {crit} critiques + {med} moyennes"),
        ("Rapports", f"{one('SELECT COUNT(*) FROM orders WHERE status=?', ('a_affecter',))} commandes à affecter · "
                     f"{week} trajets de la semaine"),
        ("Paramètres", "TVA 20 % · société « TMS » (valeurs d'origine, non modifiées)"),
    ]
    for name, txt in pages:
        add(f"| {name} | {txt} |")
    add("")
    add("\n## 9. Volumes\n")
    add(f"- Trajets : {one('SELECT COUNT(*) FROM trips')} "
        f"(dont {one('SELECT COUNT(*) FROM trips WHERE day>?', (today.isoformat(),))} à venir)")
    add(f"- Trajets en route aujourd'hui : {one('SELECT COUNT(*) FROM trips WHERE day=? AND status=?', (today.isoformat(), 'route'))}")
    add(f"- Trajets en retard aujourd'hui : {one('SELECT COUNT(*) FROM trips WHERE day=? AND status=?', (today.isoformat(), 'retard'))}")
    add(f"- Commandes à affecter : {one('SELECT COUNT(*) FROM orders WHERE status=?', ('a_affecter',))}")
    add(f"- Incidents ouverts : {one('SELECT COUNT(*) FROM incidents WHERE resolved=0')} "
        f"/ total {one('SELECT COUNT(*) FROM incidents')}")
    return "\n".join(L)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------
def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Jeu de démonstration TMS sur 12 mois")
    ap.add_argument("cmd", choices=["seed", "report"], help="seed = insérer, report = vérifier")
    ap.add_argument("--reset", action="store_true", help="efface les données de démo puis recrée")
    ap.add_argument("--adopt-legacy", action="store_true",
                    help="marque aussi les anciennes données comme démo avant de les effacer")
    ap.add_argument("--allow-production", action="store_true")
    ap.add_argument("--db", help="chemin de la base (défaut : TMS_DB puis tms.db / data/tms.db)")
    ap.add_argument("--report-file", default=str(ROOT / "RAPPORT-DONNEES-DEMO.md"))
    a = ap.parse_args(argv)

    if os.getenv("ENV", "").lower() == "production" and not a.allow_production:
        print("REFUS : ENV=production. Ajoutez --allow-production si vous êtes sûr.")
        return 2

    path = db_path(a.db)
    cfg = json.loads(CFG_PATH.read_text(encoding="utf-8"))

    if a.cmd == "report":
        if not path.exists():
            print(f"Base introuvable : {path}")
            return 1
        txt = report(path)
        Path(a.report_file).write_text(txt, encoding="utf-8")
        print(txt)
        print(f"\n→ écrit dans {a.report_file}")
        return 0

    conn = connect(path)
    try:
        if not Path(path).exists():
            print(f"Base créée : {path}")
        if not a.reset and conn.execute("SELECT COUNT(*) FROM trips WHERE is_demo=1").fetchone()[0]:
            print("Des données de démo sont déjà présentes. Utilisez --reset pour les recréer.")
            return 0
        if a.reset and a.adopt_legacy:
            for t in TABLES:
                conn.execute(f"UPDATE {t} SET is_demo=1")
            conn.commit()
        if a.reset:
            # ordre enfants -> parents (clés étrangères actives)
            for t in DEL_ORDER:
                conn.execute(f"DELETE FROM {t}")
            conn.commit()
        Seed(conn, cfg).run()
        n = {t: conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in TABLES}
        print("Données de démonstration insérées :")
        for t, v in n.items():
            print(f"  {t:10s} {v}")
        print(f"\nBase : {path}")
        print("Rapport : python scripts/seed_year.py report")
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
