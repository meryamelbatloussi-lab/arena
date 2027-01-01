#!/usr/bin/env bash
# Construit les 3 archives de livraison d'une version donnée.
#   ./scripts/build_zips.sh 2.1.26
set -e
cd "$(dirname "$0")/.."
V="${1:?version attendue, ex. 2.1.26}"
OUT="$(mktemp -d)"
PY=.venv/bin/python

# ---------- 1. code source ----------
C="$OUT/TMS-CODE"
mkdir -p "$C"/{backend/tests,frontend/js,frontend/img,scripts,tests,docs,data,.vscode}
cp .gitignore README.md README-DEMARRAGE.md requirements.txt conftest.py tms-single.py "$C"/
cp -r .vscode/* "$C"/.vscode/
cp backend/__init__.py backend/main.py backend/seed_demo.py "$C"/backend/
cp backend/tests/*.py "$C"/backend/tests/
cp frontend/index.html "$C"/frontend/
cp frontend/js/*.js "$C"/frontend/js/
cp frontend/img/* "$C"/frontend/img/ 2>/dev/null || true
cp scripts/build_single.py scripts/check.sh scripts/db_tool.py scripts/gps_sim.py \
   scripts/run.sh scripts/single_template.py scripts/seed_year.py scripts/seed_config.json \
   scripts/build_zips.sh "$C"/scripts/
cp tests/api.http tests/package.json tests/package-lock.json tests/ui-smoke.js "$C"/tests/
cp DOC-MODIFICATIONS.md GUIDE-VS-CODE.md RAPPORT-DONNEES-DEMO.md "$C"/docs/
cp demarrer-linux-mac.sh demarrer-windows.bat run.bat run-demo.bat run.command \
   sauvegarde-tms.bat "$C"/
printf 'Placez votre fichier tms.db ici (il n'"'"'est pas livré avec le code).\n' > "$C"/data/LIRE-MOI.txt
rm -f "TMS-CODE-$V.zip"
(cd "$OUT" && zip -qr "$OLDPWD/TMS-CODE-$V.zip" TMS-CODE)

# ---------- 2. tout-en-un (application + base de démonstration) ----------
T="$OUT/TMS"
mkdir -p "$T"
cp delivery/TOUT-EN-UN/TMS.bat delivery/TOUT-EN-UN/ARRETER-TMS.bat \
   delivery/TOUT-EN-UN/sauvegarde-tms.bat delivery/TOUT-EN-UN/LIRE-MOI.txt "$T"/
cp tms-single.py tms.db RAPPORT-DONNEES-DEMO.md "$T"/
rm -f "TMS-$V-TOUT-EN-UN.zip"
(cd "$OUT" && zip -qr "$OLDPWD/TMS-$V-TOUT-EN-UN.zip" TMS)

# ---------- 3. version web (backend + frontend) ----------
W="$OUT/tms-$V"
mkdir -p "$W"/{backend/tests,frontend/js,frontend/img}
cp requirements.txt "$W"/
cp backend/__init__.py backend/main.py backend/seed_demo.py "$W"/backend/
cp backend/tests/*.py "$W"/backend/tests/
cp frontend/index.html "$W"/frontend/
cp frontend/js/*.js "$W"/frontend/js/
cp frontend/img/* "$W"/frontend/img/ 2>/dev/null || true
rm -f "tms-web-$V.zip"
(cd "$OUT" && zip -qr "$OLDPWD/tms-web-$V.zip" "tms-$V")

rm -rf "$OUT"
ls -lh "TMS-CODE-$V.zip" "TMS-$V-TOUT-EN-UN.zip" "tms-web-$V.zip"
echo "OK — 3 archives $V"
