#!/usr/bin/env python3
"""Outil base de données TMS — sauvegarde, restauration, export, statistiques.

    python scripts/db_tool.py stats            # combien de lignes dans chaque table
    python scripts/db_tool.py backup           # copie data/tms.db -> backups/tms-AAAA-MM-JJ_HHMMSS.db
    python scripts/db_tool.py list             # liste les sauvegardes
    python scripts/db_tool.py restore <fichier># remet une sauvegarde (la base actuelle est sauvegardée avant)
    python scripts/db_tool.py export           # exporte toutes les tables en CSV dans exports/
    python scripts/db_tool.py reset            # efface et remet la semaine de démonstration

La base est un simple fichier SQLite : data/tms.db.
Tout ce qui est fait dans l'application y est enregistré immédiatement (pas de bouton
"Enregistrer"). Une sauvegarde = une copie de ce fichier.
"""
import argparse
import csv
import os
import sqlite3
import subprocess
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = Path(os.getenv("TMS_DB") or ROOT / "data" / "tms.db")
BACKUPS = ROOT / "backups"
EXPORTS = ROOT / "exports"
KEEP = 20  # nombre de sauvegardes conservées

TABLES = ["users", "trucks", "drivers", "orders", "trips", "invoices", "incidents", "positions", "settings"]


def connect() -> sqlite3.Connection:
    if not DB.exists():
        sys.exit(f"Base introuvable : {DB}\nLance d'abord l'application une fois (run.bat).")
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    return c


def rel(p: Path) -> str:
    try:
        return str(p.relative_to(ROOT))
    except ValueError:
        return str(p)


def cmd_stats(_args) -> None:
    c = connect()
    print(f"Base : {rel(DB)}  ({DB.stat().st_size / 1024:.0f} Ko)\n")
    print(f"{'table':<12}{'lignes':>8}")
    print("-" * 20)
    for t in TABLES:
        try:
            n = c.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
        except sqlite3.Error:
            n = "-"
        print(f"{t:<12}{n:>8}")
    c.close()


def cmd_backup(args) -> None:
    BACKUPS.mkdir(exist_ok=True)
    name = args.name or f"tms-{datetime.now():%Y-%m-%d_%H%M%S}.db"
    if not name.endswith(".db"):
        name += ".db"
    dest = BACKUPS / name
    src = connect()
    dst = sqlite3.connect(dest)
    with dst:
        src.backup(dst)          # copie sûre, même si le serveur tourne
    dst.close()
    src.close()
    print(f"OK  Sauvegarde : {rel(dest)}  ({dest.stat().st_size / 1024:.0f} Ko)")

    olds = sorted(BACKUPS.glob("tms-*.db"))[:-KEEP]
    for o in olds:
        o.unlink()
        print(f"    (ancienne supprimée : {o.name})")


def cmd_list(_args) -> None:
    files = sorted(BACKUPS.glob("*.db"))
    if not files:
        print("Aucune sauvegarde pour le moment. Lancer : python scripts/db_tool.py backup")
        return
    print(f"{len(files)} sauvegarde(s) dans {rel(BACKUPS)} :")
    for f in files:
        when = datetime.fromtimestamp(f.stat().st_mtime).strftime("%d/%m/%Y %H:%M")
        print(f"  {f.name:<34} {f.stat().st_size / 1024:>6.0f} Ko   {when}")


def cmd_restore(args) -> None:
    candidates = list(BACKUPS.glob(args.file)) or list(BACKUPS.glob(args.file + ".db"))
    if not candidates:
        sys.exit(f"Fichier introuvable dans {rel(BACKUPS)} : {args.file}")
    src = candidates[0]
    if DB.exists():                                   # on garde l'état actuel avant d'écraser
        BACKUPS.mkdir(exist_ok=True)
        keep = BACKUPS / f"avant-restauration-{datetime.now():%Y-%m-%d_%H%M%S}.db"
        c = sqlite3.connect(DB)
        d = sqlite3.connect(keep)
        with d:
            c.backup(d)
        c.close()
        d.close()
        print(f"    (état actuel gardé dans {rel(keep)})")
    dst = sqlite3.connect(DB)
    s = sqlite3.connect(src)
    with dst:
        s.backup(dst)
    dst.close()
    s.close()
    print(f"OK  Base restaurée depuis {rel(src)}")
    print("    Si l'application tourne, recharge la page du navigateur (Ctrl+R).")


def cmd_export(_args) -> None:
    EXPORTS.mkdir(exist_ok=True)
    stamp = datetime.now().strftime("%Y-%m-%d_%H%M")
    c = connect()
    for t in TABLES:
        try:
            rows = c.execute(f"SELECT * FROM {t}").fetchall()
        except sqlite3.Error:
            continue
        if not rows:
            continue
        path = EXPORTS / f"{t}-{stamp}.csv"
        with path.open("w", newline="", encoding="utf-8-sig") as f:   # utf-8-sig : Excel ouvre bien les accents
            w = csv.writer(f, delimiter=";")
            w.writerow(rows[0].keys())
            w.writerows([tuple(r) for r in rows])
        print(f"  {path.name:<32} {len(rows)} ligne(s)")
    c.close()
    print(f"\nOK  Fichiers CSV dans {rel(EXPORTS)} (ouvrables avec Excel).")


def cmd_reset(_args) -> None:
    print("Attention : efface le planning, les commandes, les factures et les incidents.")
    if input("Taper 'oui' pour continuer : ").strip().lower() not in ("oui", "o", "yes"):
        print("Annulé.")
        return
    subprocess.run([sys.executable, "-m", "backend.seed_demo", "--force"], cwd=ROOT, check=True)


def main() -> int:
    ap = argparse.ArgumentParser(description="Sauvegarde / export de la base TMS")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("stats", help="nombre de lignes par table")
    p.set_defaults(func=cmd_stats)

    p = sub.add_parser("backup", help="copier la base dans backups/")
    p.add_argument("--name", help="nom du fichier de sauvegarde (optionnel)")
    p.set_defaults(func=cmd_backup)

    p = sub.add_parser("list", help="lister les sauvegardes")
    p.set_defaults(func=cmd_list)

    p = sub.add_parser("restore", help="remettre une sauvegarde")
    p.add_argument("file", help="nom du fichier dans backups/ (ou un morceau du nom)")
    p.set_defaults(func=cmd_restore)

    p = sub.add_parser("export", help="exporter les tables en CSV (Excel)")
    p.set_defaults(func=cmd_export)

    p = sub.add_parser("reset", help="effacer et remettre les données de démonstration")
    p.set_defaults(func=cmd_reset)

    a = ap.parse_args()
    a.func(a)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
