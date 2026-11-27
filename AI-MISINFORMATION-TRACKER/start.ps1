# AI Misinformation Evolution Tracker - Full-Stack PowerShell Runner
Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host "         AI MISINFORMATION EVOLUTION TRACKER - FULL STACK SYSTEM      " -ForegroundColor Yellow
Write-Host "======================================================================" -ForegroundColor Cyan

$rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $rootDir "backend"
$frontendDir = Join-Path $rootDir "frontend"

Write-Host "`n[1/2] Starting FastAPI Backend on port 8000..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$backendDir'; .\venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000"

Write-Host "[2/2] Starting React Vite Frontend on port 5173..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$frontendDir'; npm run dev -- --host 127.0.0.1 --port 5173"

Write-Host "`n======================================================================" -ForegroundColor Cyan
Write-Host " SYSTEM ONLINE!" -ForegroundColor Yellow
Write-Host " Frontend Portal : http://127.0.0.1:5173/" -ForegroundColor Cyan
Write-Host " Backend API Docs: http://127.0.0.1:8000/docs" -ForegroundColor Cyan
Write-Host "`n Credentials:" -ForegroundColor White
Write-Host " - Admin:      admin / admin123 (Default Login Page Only)" -ForegroundColor Magenta
Write-Host " - Researcher: researcher / User123 (Uppercase + Number)" -ForegroundColor Cyan
Write-Host "======================================================================`n" -ForegroundColor Cyan

Start-Sleep -Seconds 3
Start-Process "http://127.0.0.1:5173/"
