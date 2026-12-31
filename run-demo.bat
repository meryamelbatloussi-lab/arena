@echo off
title TMS - demo (donnees fictives)
setlocal
cd /d "%~dp0"
rem  Cree une base de DEMONSTRATION separee : data\tms-demo.db
rem  Votre vraie base n'est pas touchee.
set "TMS_DEMO=1"
set "TMS_DB=%CD%\data\tms-demo.db"
call "%~dp0run.bat" "%TMS_DB%"
endlocal
