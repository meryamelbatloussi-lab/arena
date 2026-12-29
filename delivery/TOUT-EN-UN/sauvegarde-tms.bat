@echo off
REM ============================================================
REM  TMS - Sauvegarde de la base (tms.db)
REM  Double-cliquez sur ce fichier : il copie tms.db dans
REM  Documents\TMS-Sauvegardes avec la date et l'heure.
REM  Fermez d'abord l'application TMS (Ctrl+C dans la fenetre noire).
REM ============================================================
setlocal

set "SRC=%~1"
if "%SRC%"=="" set "SRC=%~dp0tms.db"

if not exist "%SRC%" (
  echo.
  echo ERREUR : fichier introuvable :
  echo   %SRC%
  echo.
  echo Placez ce .bat dans le meme dossier que tms.db,
  echo ou glissez-deposez tms.db sur ce fichier.
  echo.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$d = Join-Path $env:USERPROFILE 'Documents\TMS-Sauvegardes';" ^
  "New-Item -ItemType Directory -Force -Path $d | Out-Null;" ^
  "$f = Join-Path $d ('tms-' + (Get-Date -Format 'yyyy-MM-dd_HH-mm-ss') + '.db');" ^
  "Copy-Item -LiteralPath '%SRC%' -Destination $f -Force;" ^
  "Write-Host ''; Write-Host 'Sauvegarde OK :' $f; Write-Host '';" ^
  "Write-Host 'Copies presentes :'; Get-ChildItem $d -Filter *.db | Sort-Object LastWriteTime -Descending | Select-Object -First 10 Name, @{n='Ko';e={[math]::Round($_.Length/1KB)}} | Format-Table -AutoSize | Out-String | Write-Host"

echo.
echo Conseil : copiez aussi ce dossier sur une cle USB ou dans Google Drive.
echo.
pause
