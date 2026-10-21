@echo off
REM AquaTwin + Aquavolt — Check Service Status
REM Double-click to run.

echo ========================================
echo   AquaTwin + Aquavolt Service Status
echo ========================================
echo.

set "BE_RUNNING=0"
set "FE_RUNNING=0"
set "AV_BE_RUNNING=0"
set "AV_FE_RUNNING=0"

netstat -ano 2>nul | findstr ":3002.*LISTENING" >nul && set "BE_RUNNING=1"
netstat -ano 2>nul | findstr ":8081.*LISTENING" >nul && set "FE_RUNNING=1"
netstat -ano 2>nul | findstr ":3001.*LISTENING" >nul && set "AV_BE_RUNNING=1"
netstat -ano 2>nul | findstr ":3000.*LISTENING" >nul && set "AV_FE_RUNNING=1"

if %BE_RUNNING%==1 (
    echo   [RUNNING]  AquaTwin Backend    http://localhost:3002
) else (
    echo   [STOPPED]  AquaTwin Backend    http://localhost:3002
)

if %FE_RUNNING%==1 (
    echo   [RUNNING]  AquaTwin Frontend   http://localhost:8081
) else (
    echo   [STOPPED]  AquaTwin Frontend   http://localhost:8081
)

if %AV_BE_RUNNING%==1 (
    echo   [RUNNING]  Aquavolt Backend    http://localhost:3001
) else (
    echo   [STOPPED]  Aquavolt Backend    http://localhost:3001
)

if %AV_FE_RUNNING%==1 (
    echo   [RUNNING]  Aquavolt Frontend   http://localhost:3000
) else (
    echo   [STOPPED]  Aquavolt Frontend   http://localhost:3000
)

echo.
echo ========================================
echo.
pause
