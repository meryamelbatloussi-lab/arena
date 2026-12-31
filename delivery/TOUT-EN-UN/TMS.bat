@echo off
REM ============================================================
REM  TMS - DEMARRER (double-cliquez sur ce fichier, c'est tout)
REM  Aucune fenetre noire : l'application demarre en arriere-plan
REM  et le navigateur s'ouvre sur http://127.0.0.1:8000
REM ============================================================
setlocal
cd /d "%~dp0"

if not exist "tms-single.py" (
  echo ERREUR : tms-single.py manque dans ce dossier.
  pause
  exit /b 1
)

set "PYW="
where pythonw >nul 2>nul && set "PYW=pythonw"
if not defined PYW where python >nul 2>nul && set "PYW=python"
if not defined PYW (
  echo.
  echo Python n'est pas installe.
  echo Telechargez-le sur https://www.python.org/downloads/
  echo et cochez "Add python.exe to PATH".
  echo.
  pause
  exit /b 1
)

rem  Quelle base ?  1) le fichier tms.db glisse sur ce .bat (ou indique en 1er
rem  argument)  2) le tms.db de ce dossier. Rien n'est jamais efface.
set "DBFILE=%~1"
if not defined DBFILE set "DBFILE=%~dp0tms.db"
if not exist "%DBFILE%" (
  echo.
  echo Base introuvable : %DBFILE%
  echo Glissez votre fichier tms.db sur ce fichier TMS.bat, ou placez-le ici.
  echo.
  pause
  exit /b 1
)
start "" %PYW% "tms-single.py" --db "%DBFILE%"
exit /b 0
