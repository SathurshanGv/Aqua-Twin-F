@echo off
REM AquaTwin + Aquavolt — Start All Services
REM Double-click to run. Opens 4 windows — one per service.

set ROOT=C:\Users\Sathu\Documents\Aqua Twin

echo ========================================
echo   Starting AquaTwin + Aquavolt
echo ========================================
echo.

echo [1/4] AquaTwin Backend (port 3002)...
start "AquaTwin BE" "%ROOT%\start-backend.bat"

timeout /t 3 /nobreak >nul

echo [2/4] Aquavolt Backend (port 3001)...
start "Aquavolt BE" "%ROOT%\start-aquavolt-be.bat"

timeout /t 2 /nobreak >nul

echo [3/4] Aquavolt Frontend (port 3000)...
start "Aquavolt FE" "%ROOT%\start-aquavolt-fe.bat"

timeout /t 2 /nobreak >nul

echo [4/4] AquaTwin Frontend (port 8081)...
start "AquaTwin FE" "%ROOT%\start-frontend.bat"

echo.
echo ========================================
echo   All services starting...
echo ========================================
echo.
echo   AquaTwin Backend:   http://localhost:3002
echo   AquaTwin Frontend:  http://localhost:8081
echo   Aquavolt Backend:   http://localhost:3001
echo   Aquavolt Frontend:  http://localhost:3000
echo.
echo Four new windows have opened — one for each service.
echo Close them to stop the services.
echo.
pause
