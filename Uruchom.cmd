@echo off
setlocal
cd /d "%~dp0"
set NODE_USE_SYSTEM_CA=1
where node >nul 2>nul
if errorlevel 1 (
  echo Zainstaluj Node.js 22.12 lub nowszy, a potem uruchom ten plik ponownie.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Pobieranie zaleznosci przy pierwszym uruchomieniu...
  call npm ci --cache .npm-cache --no-fund --no-audit
  if errorlevel 1 goto :failed
)
if not exist dist\client\index.html (
  echo Przygotowywanie aplikacji...
  call npm run build
  if errorlevel 1 goto :failed
)
echo.
echo Otworz w przegladarce: http://localhost:3210
echo Aby zakonczyc sesje, nacisnij Ctrl+C w tym oknie.
echo.
call npm start
if errorlevel 1 goto :failed
exit /b 0
:failed
echo.
echo Nie udalo sie uruchomic aplikacji. Szczegoly sa powyzej.
pause
exit /b 1
