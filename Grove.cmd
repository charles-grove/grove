@echo off
title Grove
cd /d "%~dp0"
where node >nul 2>nul || (echo Grove needs Node.js 24 or newer. Get it at https://nodejs.org & pause & exit /b 1)
if not exist node_modules call npm install || (pause & exit /b 1)
if not exist dist\app.html call npm run build || (pause & exit /b 1)
echo Keep this window open while you use Grove. Close it to stop.
node server\index.js --open
pause
