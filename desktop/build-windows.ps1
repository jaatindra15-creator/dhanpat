$ErrorActionPreference = "Stop"

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "  MAYA AI - Windows Desktop Build Script " -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan

$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

Write-Host "`n[1/4] Installing Node dependencies and building frontend..." -ForegroundColor Yellow
npm install
npm run build

Write-Host "`n[2/4] Installing Playwright Chromium browser..." -ForegroundColor Yellow
npx playwright install chromium

Write-Host "`n[3/4] Installing Electron & Windows packager dependencies..." -ForegroundColor Yellow
Set-Location $PSScriptRoot
npm install

Write-Host "`n[4/4] Building MAYA AI Windows Setup (.exe) installer..." -ForegroundColor Yellow
npm run build:win

Write-Host "`nDone! Check desktop/dist-win for your MAYA AI Setup .exe installer." -ForegroundColor Green
