#!/usr/bin/env bash
# Démarre l'application complète (backend + frontend) sur http://127.0.0.1:8000
#   ./scripts/run.sh              port 8000, rechargement auto
#   PORT=9000 ./scripts/run.sh    autre port
set -e
cd "$(dirname "$0")/.."

PY=.venv/bin/python
if [ ! -x "$PY" ]; then
  echo "== création de l'environnement virtuel =="
  python3 -m venv .venv
  .venv/bin/pip install -q --upgrade pip
  .venv/bin/pip install -q -r requirements.txt
fi

# premières données de démonstration (uniquement si la base est vide)
$PY -m backend.seed_demo || true

echo
echo "  Application : http://127.0.0.1:${PORT:-8000}"
echo "  Docs API    : http://127.0.0.1:${PORT:-8000}/docs"
echo "  Compte      : youssef@atlas.ma / atlas2026  (ADMIN_PASSWORD pour changer)"
echo
exec $PY -m uvicorn backend.main:app --reload --host 0.0.0.0 --port "${PORT:-8000}"
