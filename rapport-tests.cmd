@echo off
rem Double-clic pour lancer les tests et afficher le rapport (Windows)
chcp 65001 >nul
title Rapport des tests - LoveGPT 3000
cd /d "%~dp0"
if not exist node_modules (
  echo Installation des dependances...
  call npm install
)
call npm run rapport
echo.
pause
