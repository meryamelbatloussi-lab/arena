@echo off
REM ====================================================================
REM  TMS 2.1.14 — lancement de la version WEB (frontend + backend)
REM  Double-clic : cree l'environnement Python au premier lancement,
REM  installe les dependances, remplit la base de demonstration,
REM  puis demarre le serveur sur http://127.0.0.1:8000
REM ====================================================================
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo [1/3] Creation de l'environnement Python...
  python -m venv .venv || py -m venv .venv
)

echo [2/3] Installation des dependances...
".venv\Scripts\python.exe" -m pip install --quiet --upgrade pip
".venv\Scripts\python.exe" -m pip install --quiet -r requirements.txt

if not exist "data\tms.db" (
  echo [3/3] Remplissage de la base de demonstration...
  ".venv\Scripts\python.exe" -m backend.seed_demo
)

echo.
echo   TMS demarre : http://127.0.0.1:8000   (Ctrl + C pour arreter)
echo.
".venv\Scripts\python.exe" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
endlocal
