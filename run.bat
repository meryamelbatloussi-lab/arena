@echo off
title TMS - serveur
setlocal
cd /d "%~dp0"

rem ------------------------------------------------------------------
rem  Quelle base ?  1) le fichier tms.db glisse sur ce .bat (ou indique
rem  en argument)   2) tms.db a cote   3) data\tms.db   4) une nouvelle
rem  base vide.  RIEN N'EST JAMAIS EFFACE NI COMPLETE.
rem ------------------------------------------------------------------
set "DBFILE="
if not "%~1"=="" set "DBFILE=%~1"
if not defined DBFILE if exist "tms.db" set "DBFILE=%CD%\tms.db"
if not defined DBFILE if exist "data\tms.db" set "DBFILE=%CD%\data\tms.db"
if defined DBFILE set "TMS_DB=%DBFILE%"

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
rem --- sauvegarde automatique de la base avant demarrage (le dossier backups\) ---
if defined DBFILE if exist "%DBFILE%" (
  .venv\Scripts\python scripts\db_tool.py backup >nul 2>nul
  echo   Sauvegarde      : dossier backups\
)
if defined DBFILE (
  echo   Base de donnees : %DBFILE%
) else (
  echo   Base de donnees : %CD%\data\tms.db  ^(nouvelle base vide^)
  echo   Pour ouvrir VOTRE base : glissez votre tms.db sur ce fichier,
  echo   ou lancez :  run.bat "C:\chemin\vers\votre\tms.db"
)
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
