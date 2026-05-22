@echo off
echo Starting Storm Fantasy dev environment...

echo [1/3] Starting Docker services (PostgreSQL + Redis)...
docker-compose up -d
if errorlevel 1 (
    echo ERROR: Docker failed. Make sure Docker Desktop is running.
    pause
    exit /b 1
)

echo [2/3] Starting Backend (FastAPI on :8000)...
start "Storm Fantasy Backend" cmd /k "cd /d %~dp0Backend && venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

timeout /t 3 /nobreak >nul

echo [3/3] Starting Frontend (Vite on :5173)...
start "Storm Fantasy Frontend" cmd /k "cd /d %~dp0 && npm run dev"

echo.
echo All services started!
echo   Frontend: http://localhost:5173
echo   Backend:  http://localhost:8000
echo   API docs: http://localhost:8000/docs
echo.
pause
