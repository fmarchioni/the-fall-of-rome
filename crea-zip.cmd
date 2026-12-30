@echo off
rem Double-click launcher for crea-zip.ps1 (bypasses the PowerShell script policy for this run only).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0crea-zip.ps1"
pause
