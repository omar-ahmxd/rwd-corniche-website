@echo off
cd /d "%~dp0"
echo.
echo   Corniche scroll test - http://localhost:8123
echo   Ctrl+C to stop
echo.
start "" http://localhost:8123
python -m http.server 8123
