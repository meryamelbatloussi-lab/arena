#!/usr/bin/env bash
# Démarre l'application complète (backend + frontend) sur http://127.0.0.1:8000
#   ./scripts/run.sh                    base : tms.db / data/tms.db si présent
#   ./scripts/run.sh /chemin/ma.db      utilise VOTRE base (rien n'est modifié)
#   PORT=9000 ./scripts/run.sh          autre port
#   DEMO=1 ./scripts/run.sh             base de démonstration séparée
set -e
cd "$(dirname "$0")/.."

PY=.venv/bin/python
if [ ! -x "$PY" ]; then
  echo "== création de l'environnement virtuel =="
  python3 -m venv .venv
  .venv/bin/pip install -q --upgrade pip
  .venv/bin/pip install -q -r requirements.txt
fi

DBFILE="${1:-}"
[ -z "$DBFILE" ] && [ -f tms.db ] && DBFILE="$(pwd)/tms.db"
[ -z "$DBFILE" ] && [ -f data/tms.db ] && DBFILE="$(pwd)/data/tms.db"
if [ -n "$DBFILE" ]; then
  export TMS_DB="$(cd "$(dirname "$DBFILE")" && pwd)/$(basename "$DBFILE")"
  echo "  Base de données : $TMS_DB"
  $PY scripts/db_tool.py backup > /dev/null 2>&1 && echo "  Sauvegarde      : dossier backups/"
else
  echo "  Base de données : $(pwd)/data/tms.db (nouvelle base vide)"
  echo "  Pour ouvrir VOTRE base : ./scripts/run.sh /chemin/vers/votre/tms.db"
fi
if [ "${DEMO:-}" = "1" ]; then export TMS_DEMO=1; fi

echo "  Application : http://127.0.0.1:${PORT:-8000}"
echo "  Docs API    : http://127.0.0.1:${PORT:-8000}/docs"
echo "  Compte      : youssef@atlas.ma / atlas2026  (ADMIN_PASSWORD pour changer)"
echo
exec $PY -m uvicorn backend.main:app --reload --host 0.0.0.0 --port "${PORT:-8000}"
