@echo off
cd /d "%~dp0"
echo Iniciando PatrimonioTI em modo HTTP local...
.venv\Scripts\python.exe run.py --port 8000
pause
