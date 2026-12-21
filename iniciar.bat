@echo off
chcp 65001 >nul
title Construtor de Simulados
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   O Node.js nao esta instalado neste computador.
  echo   Instale a versao LTS em https://nodejs.org e abra este arquivo de novo.
  echo.
  start "" https://nodejs.org
  pause
  exit /b 1
)
node servidor.js
pause
