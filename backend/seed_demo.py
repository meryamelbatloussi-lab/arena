"""Remplit la base avec une semaine de démonstration (planning, factures, commandes).

    python -m backend.seed_demo            # n'écrit que si la base est vide
    python -m backend.seed_demo --force    # efface le planning et recommence

Les données sont celles de la maquette : 4 camions, 4 chauffeurs, une semaine
de trajets, 7 factures et 3 commandes à affecter. Les tests automatiques ne
passent pas par ce script (ils utilisent une base temporaire vierge).
"""
import sys
import datetime as dt

from backend.main import DB, q, init_db, d


def monday() -> dt.date:
    t = dt.date.today()
    return t - dt.timedelta(days=t.weekday())


def day(i: int) -> str:
    """Jour i (0 = lundi) de la semaine en cours."""
    return (monday() + dt.timedelta(days=i)).isoformat()


def today_index() -> int:
    return dt.date.today().weekday()


# (camion, décalage en jours par rapport à aujourd'hui, départ, arrivée,
#  début, fin, statut du jour, client, chargement)
# Les trajets "aujourd'hui" restent 'route' / 'retard' : la carte est vivante.
TRIPS = [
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

# (client, type, montant, date il y a n jours, échéance dans n jours, payée)
INVOICES = [
    ("Souss Agrumes", "Transport frigorifique", 18400, -35, -5, 0),
    ("Maghreb Textile", "Transport de marchandises", 12900, -28, 2, 0),
    ("Atlas Boissons", "Transport de marchandises", 7600, -20, 10, 0),
    ("Ciments du Sud", "Location de camion", 5200, -18, 12, 1),
    ("Pharma Sud", "Transport frigorifique", 9800, -9, 21, 0),
    ("Primeur Souss", "Frais d’attente", 6300, -6, 24, 1),
    ("Dari Couspate", "Acompte", 14100, -2, 28, 0),
]

ORDERS = [
    ("Coopérative Argan", "Agadir", "Laâyoune", "6 palettes", 5),
    ("Ciments du Sud", "Inezgane", "Tiznit", "12 t", 2.5),
    ("Dari Couspate", "Agadir", "Marrakech", "9 palettes", 4.5),
]


def main(force=False):
    init_db()
    if q("SELECT COUNT(*) n FROM trips", one=True)["n"] and not force:
        print("La base contient déjà un planning — rien à faire (--force pour recommencer).")
        return 1
    if force:
        for t in ("trips", "orders", "invoices", "incidents"):
            q(f"DELETE FROM {t}", commit=True)

    ti = today_index()
    n = 0
    for truck_id, off, a, b, s, e, status, client, load in TRIPS:
        idx = ti + off                       # les trajets hors semaine sont ignorés
        if idx < 0 or idx > 6:
            continue
        st = "livre" if off < 0 else ("planifie" if off > 0 else status)
        q("""INSERT INTO trips(truck_id,day,origin,dest,s,e,status,client,load)
             VALUES(?,?,?,?,?,?,?,?,?)""",
          (truck_id, day(idx), a, b, s, e, st, client, load), commit=True)
        n += 1

    for client, type_, amt, since, due, paid in INVOICES:
        q("""INSERT OR REPLACE INTO invoices(n,client,type,amt,date,due,paid)
             VALUES(?,?,?,?,?,?,?)""",
          (f"FAC-{dt.date.today().year}-{112 + 3 * INVOICES.index((client, type_, amt, since, due, paid))}",
           client, type_, amt, d(since), d(due), paid), commit=True)

    for i, (client, a, b, load, dur) in enumerate(ORDERS):
        q("INSERT INTO orders(client,origin,dest,load,dur,deadline) VALUES(?,?,?,?,?,?)",
          (client, a, b, load, dur, d((-1, 1, 3)[i % 3])), commit=True)   # délai de livraison

    print(f"Base prête : {DB}")
    print(f"  {n} trajets (semaine du {day(0)}), {len(ORDERS)} commandes, {len(INVOICES)} factures")
    return 0


if __name__ == "__main__":
    sys.exit(main("--force" in sys.argv))
