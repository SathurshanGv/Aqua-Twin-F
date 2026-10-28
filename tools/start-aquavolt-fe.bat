@echo off
REM Start Aquavolt Frontend (Next.js)
REM The & in the path breaks npm — use pushd + node directly

pushd "C:\Users\Sathu\Documents\Aqua Twin\Vithusan J & Nithusan\Aquavolt\frontend"
node node_modules\next\dist\bin\next dev
popd
pause
