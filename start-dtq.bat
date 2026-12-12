@echo off
setlocal
node "%~dp0scripts\local-app.mjs" %*
set "dtq_result=%errorlevel%"
if "%dtq_result%"=="0" exit /b 0
if "%~1"=="" pause
exit /b %dtq_result%
