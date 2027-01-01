@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto offline
start "Morning Mentor" /min node tools\bridge.cjs
timeout /t 1 /nobreak >nul
set "url=http://127.0.0.1:17648/"
goto launch
:offline
set "url=file:///%~dp0index.html"
:launch
set "edge=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%edge%" set "edge=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%edge%" (
  start "" "%edge%" --app="%url%" --window-size=1280,850
) else (
  start "" "%url%"
)
