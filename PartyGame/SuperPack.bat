@echo off
rem Thomas's Complete Super Pack: every game, joinable from your wifi AND from anywhere through a free Cloudflare link.
rem   SuperPack.bat          wifi + online link (installs Cloudflare's tunnel tool the first time)
rem   SuperPack.bat local    wifi only
rem   SuperPack.bat dev      also turns on the developer tools
rem   SuperPack.bat browser  opens the TV screen in your usual browser instead of Microsoft Edge (Edge has the natural narrator voices)
setlocal
cd /d "%~dp0"
set "SEEKTOPIA_LOCAL=1"
set "SUPERPACK=1"
set "VITE_SEEKTOPIA_LOCAL=1"
set "ALLOW_DEV_TOOLS=0"
rem Bots: the host screen can add them from Settings.
set "ALLOW_BOTS=1"
set "ONLINE=1"
for %%A in (%*) do (
  if /i "%%~A"=="dev" set "ALLOW_DEV_TOOLS=1"
  if /i "%%~A"=="local" set "ONLINE=0"
  if /i "%%~A"=="browser" set "SUPERPACK_EDGE=0"
)
if not defined PARTY_PORT set "PARTY_PORT=3002"
set "SAVE_ROOMS=off"
set "GAME_TIMES=off"
if not defined PARTY_PLAYTEST_DIR set "PARTY_PLAYTEST_DIR=%~dp0playtests"
set "PARTY_NEEDS_DEPS="
if not exist node_modules\.bin\vite.cmd set "PARTY_NEEDS_DEPS=1"
if not exist node_modules\word-list\words.txt set "PARTY_NEEDS_DEPS=1"
if defined PARTY_NEEDS_DEPS call npm ci
if errorlevel 1 goto failed
call node_modules\.bin\vite.cmd build --configLoader native --outDir ../build/seektopia
if errorlevel 1 goto failed
node extras\tools\superpack-launch.mjs
if errorlevel 1 goto failed
exit /b 0
:failed
rem Keep the window open (no keypress needed) so the message can be read and copied; close it yourself.
echo.
echo Something went wrong (see above). Close this window when you're done.
cmd /k
