@echo off
title AI Misinformation Tracker - Database Viewer
color 0A

echo ======================================================================
echo              AI MISINFORMATION TRACKER - DATABASE VIEWER             
echo ======================================================================
echo.
echo [1] Ensuring MongoDB Service is Running...
net start MongoDB 2>nul

echo.
echo [2] Querying MongoDB Collections and Documents:
cd /d "%~dp0backend"
.\venv\Scripts\python.exe inspect_db.py

echo.
echo ======================================================================
echo  GUI OPTION:
echo  MongoDB Compass is installed at:
echo  C:\Users\Admin\AppData\Local\MongoDBCompass\MongoDBCompass.exe
echo.
echo  Connection String: mongodb://localhost:27017
echo  Database Name    : misinformation_tracker
echo ======================================================================
echo.
set /p openCompass="Would you like to launch MongoDB Compass GUI now? (Y/N): "
if /i "%openCompass%"=="Y" (
    start "" "C:\Users\Admin\AppData\Local\MongoDBCompass\MongoDBCompass.exe"
)

pause
