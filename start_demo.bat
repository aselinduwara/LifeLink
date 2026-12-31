@echo off
setlocal
cd /d "%~dp0"
echo LifeLink local demonstration
if not exist ".venv\Scripts\python.exe" (
    py -3 -m venv .venv
    if errorlevel 1 python -m venv .venv
    if errorlevel 1 "%LOCALAPPDATA%\Programs\Python\Python315\python.exe" -m venv .venv
    if errorlevel 1 goto :error
)
.venv\Scripts\python.exe -c "import flask_sqlalchemy, dotenv, pymysql" >nul 2>&1
if errorlevel 1 .venv\Scripts\python.exe -m pip install -r backend\requirements.txt
if errorlevel 1 goto :error
set DATABASE_URL=sqlite:///lifelink-demo.db
set SESSION_COOKIE_SECURE=false
set DEMO_MODE=true
cd backend
if not exist instance\lifelink-demo.db (
    ..\.venv\Scripts\python.exe -m flask --app app seed-demo
    if errorlevel 1 goto :error
) else (
    ..\.venv\Scripts\python.exe -m flask --app app init-db
    if errorlevel 1 goto :error
)
echo Open http://127.0.0.1:5000 in your browser.
start "" "http://127.0.0.1:5000"
echo Demo password: LifeLinkDemo123!
echo Demo logins: admin@lifelink.test, staff@lifelink.test, requester@lifelink.test, donor@lifelink.test
..\.venv\Scripts\python.exe -m flask --app app run --host=127.0.0.1 --port=5000
pause
exit /b
:error
echo Setup failed. Read README.md and confirm Python 3.10+ is installed.
pause
exit /b 1
