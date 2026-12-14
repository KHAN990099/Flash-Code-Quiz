$ErrorActionPreference = "Continue"

Write-Host ""
Write-Host "=== CodeQuiz Dev Launcher ===" -ForegroundColor Cyan
Write-Host "Backend:  http://localhost:5000" -ForegroundColor Green
Write-Host "Frontend: http://localhost:8080 or http://localhost:5173" -ForegroundColor Green
Write-Host ""

$root = $PSScriptRoot
if (-not $root) { $root = "e:\THINK\Orignal-FlashCard" }

if (-not (Test-Path "$root\server\node_modules")) {
    Write-Host "Installing backend dependencies..." -ForegroundColor Yellow
    Push-Location "$root\server"
    npm install
    Pop-Location
}

Write-Host "Starting backend server (port 5000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$root\server`"; npm run dev"

Start-Sleep -Seconds 2

Write-Host "Starting frontend dev server..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$root`"; npm run dev"

Write-Host ""
Write-Host "Both servers starting. Open the frontend URL shown above." -ForegroundColor Green
Write-Host "Close the two PowerShell windows to stop servers."