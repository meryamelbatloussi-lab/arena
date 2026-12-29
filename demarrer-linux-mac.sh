#!/usr/bin/env bash
# ====================================================================
#  TMS 2.1.14 — lancement de la version WEB (frontend + backend)
#  ./demarrer-linux-mac.sh
# ====================================================================
set -e
cd "$(dirname "$0")"

if [ ! -d .venv ]; then
  echo "[1/3] Création de l'environnement Python…"
  python3 -m venv .venv
fi

echo "[2/3] Installation des dépendances…"
.venv/bin/python -m pip install --quiet --upgrade pip
.venv/bin/python -m pip install --quiet -r requirements.txt

if [ ! -f data/tms.db ]; then
  echo "[3/3] Remplissage de la base de démonstration…"
  .venv/bin/python -m backend.seed_demo
fi

echo
echo "  TMS démarré : http://127.0.0.1:8000   (Ctrl + C pour arrêter)"
echo
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
