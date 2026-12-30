# Creates the distributable zip of The Fall of Rome:
#   release\fall-of-rome-<version>-<date>.zip
# containing fall-of-rome.html (opens with a double click, no install), the
# fonts folder (C64 Pro Mono, unmodified, with its license) and LEGGIMI.txt.
# Usage: .\crea-zip.ps1   (or double-click crea-zip.cmd)
# Requires Node.js 20+ on the machine that BUILDS the zip, not on the one that plays.

$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot

function Step($message) { Write-Host "`n== $message" -ForegroundColor Yellow }
function Invoke-Npm([string[]]$npmArgs) {
    & npm.cmd @npmArgs
    if ($LASTEXITCODE -ne 0) { throw "npm $($npmArgs -join ' ') failed (exit code $LASTEXITCODE)." }
}

try {
    Step 'Checking Node.js'
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
        throw 'Node.js not found. Install Node.js 20 or later from https://nodejs.org and run this script again.'
    }
    Write-Host "Node $(node --version)"

    if (-not (Test-Path 'node_modules')) {
        Step 'Installing dependencies (first run only)'
        Invoke-Npm @('install')
    }

    Step 'Running tests'
    Invoke-Npm @('test')

    Step 'Building the single-file game'
    Invoke-Npm @('run', 'build:standalone')

    Step 'Creating the zip'
    $version = (Get-Content 'package.json' -Raw | ConvertFrom-Json).version
    $date = Get-Date -Format 'yyyyMMdd'
    $stage = Join-Path 'release' 'fall-of-rome'
    if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
    New-Item -ItemType Directory -Force -Path $stage | Out-Null
    Copy-Item 'dist-standalone\*' $stage -Recurse
    Copy-Item 'tools\LEGGIMI.txt' $stage

    $zip = Join-Path 'release' "fall-of-rome-$version-$date.zip"
    if (Test-Path $zip) { Remove-Item -Force $zip }
    Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zip
    Remove-Item -Recurse -Force $stage

    $size = [math]::Round((Get-Item $zip).Length / 1KB)
    Write-Host "`nDone: $((Resolve-Path $zip).Path) ($size KB)" -ForegroundColor Green
    Write-Host 'Copy the zip to the other machine, extract it and open fall-of-rome.html.'
}
catch {
    Write-Host "`nERROR: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
