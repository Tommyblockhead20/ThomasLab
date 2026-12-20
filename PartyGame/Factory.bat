@echo off
cd /d "%~dp0"
call npm run factory
if errorlevel 1 pause
