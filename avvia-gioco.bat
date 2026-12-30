@echo off
rem Avvia il server di sviluppo sulla porta 5180 e apre il gioco nel browser.
rem Per fermare il server: Ctrl+C, oppure chiudere questa finestra.
setlocal
cd /d "%~dp0"
title The Fall of Rome - server 5180

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js non trovato: installalo da https://nodejs.org e riprova.
  goto :errore
)

rem Se il server e' gia' acceso basta aprire la pagina.
curl -s -m 3 http://localhost:5180/ 2>nul | findstr /c:"The Fall of Rome" >nul
if not errorlevel 1 (
  echo Il server e' gia' avviato: apro il gioco.
  start "" "http://localhost:5180/"
  exit /b 0
)

if not exist "node_modules\vite" (
  echo Installo le dipendenze, solo la prima volta...
  call npm install
  if errorlevel 1 goto :errore
)

call npm run dev -- --port 5180 --strictPort --open
if errorlevel 1 goto :errore
exit /b 0

:errore
echo.
echo Avvio non riuscito. Se la porta 5180 e' occupata da un altro programma, chiudilo e riprova.
pause
exit /b 1
