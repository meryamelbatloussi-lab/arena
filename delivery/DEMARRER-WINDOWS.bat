@echo off
REM ============================================================
REM  TMS - demarrage (double-cliquez sur ce fichier)
REM  Ouvre l'application dans le navigateur : http://127.0.0.1:8000
REM  La base = tms.db, dans ce meme dossier.
REM ============================================================
setlocal
cd /d "%~dp0"

if not exist "tms-single.py" (
  echo.
  echo ERREUR : tms-single.py est introuvable dans ce dossier.
  echo Decompressez tout le ZIP dans un meme dossier, puis relancez.
  echo.
  pause
  exit /b 1
)

set "PY="
where python >nul 2>nul && set "PY=python"
if not defined PY where py >nul 2>nul && set "PY=py"
if not defined PY (
  echo.
  echo Python n'est pas installe.
  echo Telechargez-le sur https://www.python.org/downloads/  (cochez "Add python.exe to PATH")
  echo.
  pause
  exit /b 1
)

echo ============================================================
echo   Demarrage de TMS  -  http://127.0.0.1:8000
echo   Base de donnees : %~dp0tms.db
echo   Pour arreter : Ctrl + C dans cette fenetre
echo ============================================================
echo.
%PY% tms-single.py --db "%~dp0tms.db"

echo.
echo L'application est arretee.
pause
