@echo off
setlocal
cd /d "%~dp0"
set "SEEKTOPIA_LOCAL=1"
set "VITE_SEEKTOPIA_LOCAL=1"
set "ALLOW_DEV_TOOLS=0"
if /i "%~1"=="dev" set "ALLOW_DEV_TOOLS=1"
if not defined PARTY_PORT set "PARTY_PORT=3002"
set "SAVE_ROOMS=off"
set "GAME_TIMES=off"
if not defined PARTY_PLAYTEST_DIR set "PARTY_PLAYTEST_DIR=%~dp0playtests"
set "PARTY_NEEDS_DEPS="
if not exist node_modules\.bin\vite.cmd set "PARTY_NEEDS_DEPS=1"
if not exist node_modules\word-list\words.txt set "PARTY_NEEDS_DEPS=1"
if defined PARTY_NEEDS_DEPS call npm ci
if errorlevel 1 exit /b %errorlevel%
call node_modules\.bin\vite.cmd build --configLoader native --outDir ../build/seektopia
if errorlevel 1 exit /b %errorlevel%
call node_modules\.bin\tsx.cmd game/server/index.ts
