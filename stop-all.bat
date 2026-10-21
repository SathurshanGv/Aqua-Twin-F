@echo off
REM AquaTwin + Aquavolt — Stop All Services
REM Double-click to run.

echo ========================================
echo   Stopping AquaTwin + Aquavolt
echo ========================================
echo.

echo Stopping AquaTwin Backend (port 3002)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3002.*LISTENING"') do (
    echo   Killing PID %%a
    taskkill //PID %%a //F 2>nul
)

echo Stopping Aquavolt Backend (port 3001)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3001.*LISTENING"') do (
    echo   Killing PID %%a
    taskkill //PID %%a //F 2>nul
)

echo Stopping Aquavolt Frontend (port 3000)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000.*LISTENING"') do (
    echo   Killing PID %%a
    taskkill //PID %%a //F 2>nul
)

echo Stopping AquaTwin Frontend (port 8081)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8081.*LISTENING"') do (
    echo   Killing PID %%a
    taskkill //PID %%a //F 2>nul
)

echo.
echo ========================================
echo   All services stopped.
echo ========================================
echo.
pause
