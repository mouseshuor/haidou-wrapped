@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 from https://nodejs.org/ and try again.
  pause
  exit /b 1
)
powershell.exe -NoProfile -File "%~dp0windows\build.ps1"
if errorlevel 1 (
  echo Build failed. Please review the error above.
  pause
  exit /b 1
)
echo Built the no-login annual report client.
start "" "%~dp0outputs"
