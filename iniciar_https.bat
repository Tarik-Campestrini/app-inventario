@echo off
cd /d "%~dp0"
echo Iniciando PatrimonioTI em modo HTTPS (para leitura com camera no celular)...
.venv\Scripts\python.exe run.py --https --port 8443
pause
