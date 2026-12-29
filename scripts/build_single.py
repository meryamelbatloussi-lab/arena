#!/usr/bin/env python3
"""Construit tms-single.py : un seul fichier Python contenant backend + frontend.

    python scripts/build_single.py            # -> tms-single.py à la racine
    python scripts/build_single.py --out D:/TMS/tms.py

Le fichier produit ne demande aucune installation : Python 3.10+ suffit.
Après chaque modification du frontend ou du backend, relancer ce script.
"""
import argparse
import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "frontend"
TEMPLATE = ROOT / "scripts" / "single_template.py"

# fichiers servis par l'application (chemins relatifs au dossier frontend/)
FILES = [
    "index.html",
    "js/api.js",
    "js/app.js",
    "js/ui-panel.js",
    "js/ui-drivers-photos.js",
    "js/ui-vehicles.js",
    "js/ui-reports.js",
    "js/ui-maintenance.js",
    "js/ui-alerts-dash.js",
]


def build(out: Path) -> Path:
    template = TEMPLATE.read_text(encoding="utf-8")
    if "__ASSETS__" not in template:
        raise SystemExit("Le modèle ne contient pas le marqueur __ASSETS__")

    names = list(FILES)
    # photos des types de véhicules : embarquées aussi (servies sous img/…)
    names += [f"img/{p.name}" for p in sorted((FRONTEND / "img").glob("*.jpg"))]

    assets = {}
    for name in names:
        p = FRONTEND / name
        if not p.is_file():
            raise SystemExit(f"Fichier manquant : {p}")
        assets[name] = base64.b64encode(p.read_bytes()).decode("ascii")

    # repr() d'un dict de chaînes ASCII -> littéral Python valide et lisible
    literal = json.dumps(assets, indent=0, ensure_ascii=True)
    source = template.replace("__ASSETS__", literal)
    out.write_text(source, encoding="utf-8")

    # vérifie que le résultat compile
    compile(source, str(out), "exec")
    print(f"  {len(names)} fichiers embarqués ({sum(len(v) for v in assets.values()) // 1024} Ko de base64)")
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description="Construit le fichier unique tms-single.py")
    ap.add_argument("--out", default=str(ROOT / "tms-single.py"))
    a = ap.parse_args()
    out = build(Path(a.out))
    kb = out.stat().st_size / 1024
    print(f"OK  {out}  ({kb:.0f} Ko)")
    print(f"    lancer :  python \"{out.name}\"")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
