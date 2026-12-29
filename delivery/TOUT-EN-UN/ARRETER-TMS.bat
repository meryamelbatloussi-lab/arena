@echo off
REM ============================================================
REM  TMS - ARRETER  (double-cliquez pour eteindre l'application)
REM ============================================================
powershell -NoProfile -Command "$p = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; if (-not $p) { Write-Host 'TMS ne tourne pas.' } else { $p | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }; Write-Host 'TMS arrete.' }"
timeout /t 2 >nul
