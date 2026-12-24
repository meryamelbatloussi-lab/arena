@echo off
title TMS - serveur
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo.
  echo == Premiere installation, 1 a 2 minutes, patience... ==
  where python >nul 2>nul
  if errorlevel 1 goto paspython
  python -m venv .venv
  if errorlevel 1 goto erreur
  .venv\Scripts\python -m pip install -q --upgrade pip
  .venv\Scripts\python -m pip install -q -r requirements.txt
  if errorlevel 1 goto erreur
)

echo.
echo == Donnees de demonstration ==
.venv\Scripts\python -m backend.seed_demo

echo.
echo   Application : http://127.0.0.1:8000
echo   Docs API    : http://127.0.0.1:8000/docs
echo   Compte      : youssef@atlas.ma / atlas2026
echo.
echo   Laisser cette fenetre ouverte. Ctrl+C pour arreter.
echo.
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 4; Start-Process 'http://127.0.0.1:8000'"
.venv\Scripts\python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
echo.
echo Le serveur est arrete.
pause
goto fin

:paspython
echo.
echo ECHEC : Python n'est pas installe.
echo   1. Ouvrir https://www.python.org/downloads/
echo   2. Installer Python 3.11 en cochant "Add python.exe to PATH"
echo   3. Fermer cette fenetre puis relancer run.bat
echo.
pause
goto fin

:erreur
echo.
echo ECHEC pendant l'installation. Lire les messages au-dessus.
echo.
pause

:fin
endlocal
