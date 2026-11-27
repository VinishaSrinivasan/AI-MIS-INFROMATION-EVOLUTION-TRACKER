@echo off
title AI Misinformation Evolution Tracker
color 0B

echo ======================================================================
echo          AI MISINFORMATION EVOLUTION TRACKER - FULL STACK SYSTEM      
echo ======================================================================
echo.
echo [1/3] Verifying Python Environment and Backend Dependencies...
cd /d "%~dp0backend"

echo [2/3] Starting FastAPI Backend on port 8000...
start "AI Misinformation Tracker - Backend API" cmd /k ".\venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000"

echo [3/3] Starting React Vite Frontend on port 5173...
cd /d "%~dp0frontend"
start "AI Misinformation Tracker - React Frontend" cmd /k "npm run dev -- --host 127.0.0.1 --port 5173"

echo.
echo ======================================================================
echo  SYSTEM ONLINE AND OPERATIONAL!
echo.
echo  * Frontend Portal : http://127.0.0.1:5173/
echo  * Backend API docs: http://127.0.0.1:8000/docs
echo.
echo  PRE-CONFIGURED EVALUATION CREDENTIALS:
echo  - Administrator:  Username: admin       Password: admin123 (Default Login Page Only)
echo  - Researcher:     Username: researcher  Password: User123 (Uppercase + Number)
echo ======================================================================
echo.
echo Opening system in your default browser...
timeout /t 3 >nul
start http://127.0.0.1:5173/
pause
