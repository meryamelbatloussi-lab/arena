#!/usr/bin/env bash
# Vérifications avant de pousser : tests API + syntaxe JS.
set -e
cd "$(dirname "$0")/.."
PY=.venv/bin/python
[ -x "$PY" ] || { echo "venv absent : lance ./scripts/run.sh d'abord"; exit 1; }

echo "== tests API =="
$PY -m pytest -q

echo "== syntaxe JavaScript =="
if command -v node >/dev/null; then
  for f in frontend/js/*.js; do node --check "$f"; echo "  ok $f"; done
else
  echo "  node absent, étape sautée"
fi

echo "== compilation Python =="
$PY -m compileall -q backend scripts >/dev/null && echo "  ok backend + scripts"
echo "TOUT EST VERT"
