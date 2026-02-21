# ========================================
# Agni Startup Script
# Starts Agni Agent and Agni API
# ========================================

$ErrorActionPreference = "Stop"

Write-Host "Starting Agni..." -ForegroundColor Cyan

# --- Path Setup ---
$AGNI_ROOT = "C:\Agni"
$AGNI_API = Join-Path $AGNI_ROOT "agni-api"
$AGNI_AGENT = Join-Path $AGNI_ROOT "agni-agent"

# --- Checks ---
if (-Not (Test-Path $AGNI_API)) {
    Write-Host "ERROR: agni-api folder not found at $AGNI_API" -ForegroundColor Red
    exit 1
}

if (-Not (Test-Path $AGNI_AGENT)) {
    Write-Host "ERROR: agni-agent folder not found at $AGNI_AGENT" -ForegroundColor Red
    exit 1
}

# --- Check Node ---
try {
    $nodeVersion = node -v
    Write-Host "Node version detected: $nodeVersion" -ForegroundColor Green
}
catch {
    Write-Host "ERROR: Node.js is not installed or not in PATH." -ForegroundColor Red
    exit 1
}

# --- Start Agent ---
Write-Host "Starting Agni Agent..." -ForegroundColor Yellow

Start-Process powershell -ArgumentList "
    cd `"$AGNI_AGENT`";
    Write-Host '=== Agni Agent Running ===' -ForegroundColor Green;
    npm start;
" -WindowStyle Normal

Start-Sleep -Seconds 2

# --- Start API ---
Write-Host "Starting Agni API..." -ForegroundColor Yellow

Start-Process powershell -ArgumentList "
    cd `"$AGNI_API`";
    Write-Host '=== Agni API Running ===' -ForegroundColor Green;
    npm start;
" -WindowStyle Normal

Write-Host "`nBoth Agni Agent and API have been started." -ForegroundColor Green
Write-Host "Agent: http://localhost:4000"
Write-Host "API:   http://localhost:3000"
Write-Host "`nClose these windows to stop the services." -ForegroundColor Cyan
