# AquaTwin + Aquavolt — Start All Services
# Run from: C:\Users\Sathu\Documents\Aqua Twin

$root = "C:\Users\Sathu\Documents\Aqua Twin"

Write-Host "Starting AquaTwin Backend (port 3002)..." -ForegroundColor Cyan
Start-Process "$root\start-backend.bat"

Start-Sleep -Seconds 3

Write-Host "Starting Aquavolt Backend (port 3001)..." -ForegroundColor Cyan
Start-Process "$root\start-aquavolt-be.bat"

Start-Sleep -Seconds 2

Write-Host "Starting Aquavolt Frontend (port 3000)..." -ForegroundColor Cyan
Start-Process "$root\start-aquavolt-fe.bat"

Start-Sleep -Seconds 2

Write-Host "Starting AquaTwin Frontend (port 8081)..." -ForegroundColor Cyan
Start-Process "$root\start-frontend.bat"

Write-Host ""
Write-Host "All services starting..." -ForegroundColor Green
Write-Host "  AquaTwin Backend:   http://localhost:3002" -ForegroundColor Yellow
Write-Host "  AquaTwin Frontend:  http://localhost:8081" -ForegroundColor Yellow
Write-Host "  Aquavolt Backend:   http://localhost:3001" -ForegroundColor Yellow
Write-Host "  Aquavolt Frontend:  http://localhost:3000" -ForegroundColor Yellow
Write-Host ""
Write-Host "Four new windows have opened — one for each service."
Write-Host "Close them to stop the services."
Write-Host ""
Write-Host "Press any key to exit this launcher (services keep running)..." -ForegroundColor Gray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
