@echo off
cd /d "%~dp0"
echo Iniciando preview local do PatrimonioTI em http://localhost:8000 ...
if exist ".venv\Scripts\python.exe" (
  .venv\Scripts\python.exe -m http.server 8000
) else (
  python -m http.server 8000
)
pause
