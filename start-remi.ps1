# Starts Remi: the relay (backend, port 8000) and the website (port 5173). Skips whatever is already running.
# Run from PowerShell:  H:\remi\start-remi.ps1
$root = $PSScriptRoot
function Test-Up($url) { try { Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 2 | Out-Null; $true } catch { $false } }

if (Test-Up "http://localhost:8000/api/health") {
  Write-Host "Relay already running on port 8000" -ForegroundColor Green
} else {
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\server'; Write-Host 'Remi relay on http://localhost:8000' -ForegroundColor Cyan; & '$root\.venv\Scripts\python.exe' -m uvicorn main:app --port 8000"
  Start-Sleep -Seconds 4
}

if (Test-Up "http://localhost:5173") {
  Write-Host "Website already running: opening http://localhost:5173/live" -ForegroundColor Green
  Start-Process "http://localhost:5173/live"
} else {
  Set-Location "$root\web"
  Start-Process "http://localhost:5173/live"
  npm run dev
}
