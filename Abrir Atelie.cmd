@echo off
title Atelie de Vasos
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Falta instalar o Node.js. Baixe a versao LTS em https://nodejs.org e abra de novo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Preparando pela primeira vez. Pode levar alguns minutos.
  call npm install
  if errorlevel 1 pause & exit /b 1
)
echo Montando as telas...
call npm run build --silent
if errorlevel 1 pause & exit /b 1
start "" /min cmd /c "timeout /t 4 >nul & start http://localhost:3000"
echo.
echo O atelie abre no navegador. Deixe esta janela aberta enquanto usar.
echo.
node aplicativos\servidor\src\index.ts
pause
