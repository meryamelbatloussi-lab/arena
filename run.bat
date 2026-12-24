@echo off
title TMS - serveur
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo == Creation de l'environnement virtuel ==
  python -m venv .venv
  if errorlevel 1 goto erreur
  .venv\Scripts\python -m pip install -q --upgrade pip
  .venv\Scripts\pip install -q -r requirements.txt
  if errorlevel 1 goto erreur
)

echo == Donnees de demonstration ==
.venv\Scripts\python -m backend.seed_demo

echo.
echo   Application : http://127.0.0.1:8000
echo   Docs API    : http://127.0.0.1:8000/docs
echo   Compte      : youssef@atlas.ma / atlas2026
echo.
start "" cmd /c "timeout /t 3 >nul & start "" http://127.0.0.1:8000"
.venv\Scripts\python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
goto fin

:erreur
echo.
echo ECHEC : verifie que Python 3.10+ est installe (commande : python --version).
pause

:fin
