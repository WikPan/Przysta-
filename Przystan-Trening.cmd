@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\.bin\tsx.cmd (
  call npm ci --no-fund --no-audit
  if errorlevel 1 goto failed
)
if not exist dist\client\index.html (
  call npm run build
  if errorlevel 1 goto failed
)
call node_modules\.bin\tsx.cmd demo\start.ts --open --arena --practice
if not errorlevel 1 exit /b 0
:failed
echo Jesli arena juz dziala, otworz http://127.0.0.1:3222
pause
