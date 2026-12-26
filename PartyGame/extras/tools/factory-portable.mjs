// Run from PartyGame with a new folder name. Existing snapshots are never overwritten.
import { build as web } from 'vite';
import react from '@vitejs/plugin-react';
import { build as bundle } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const label = process.argv[2];
const pack = process.argv.includes('--pack');
// --small leaves out node.exe (nearly all of the size, too big for chat apps): the launcher fetches that same file from nodejs.org once.
const small = pack && process.argv.includes('--small');
const title = pack ? 'Party Pack' : 'Toy Works';
if (process.platform !== 'win32' || !/^[a-z0-9][a-z0-9-]+$/i.test(label ?? ''))
  throw Error('Run on Windows with a new snapshot name.');
const dir = resolve('backups', label);
await mkdir('backups', { recursive: true });
await mkdir(dir);
const app = resolve(dir, 'app');
await mkdir(app);
await web({
  root: pack ? 'game' : 'game/factory-lab',
  base: './',
  configFile: false,
  envFile: false,
  logLevel: 'error',
  plugins: [
    react(),
    {
      name: 'factory-only',
      enforce: 'pre',
      load(id) {
        if (!pack && id.replaceAll('\\', '/').endsWith('/game/src/games/index.ts'))
          return 'export const CLIENT_GAMES={}';
      },
    },
  ],
  // The whole pack talks to the computer it came from and puts that computer's Wi-Fi address in the QR code, as SuperPack.bat does.
  define: { 'import.meta.env.VITE_PARTY_SERVER_URL': JSON.stringify(''), ...(pack ? { 'import.meta.env.VITE_SEEKTOPIA_LOCAL': JSON.stringify('1'), 'import.meta.env.VITE_BUILD': JSON.stringify(label) } : {}) },
  build: { outDir: resolve(app, 'web'), emptyOutDir: false },
});
await bundle({
  stdin: {
    resolveDir: process.cwd(),
    loader: 'ts',
    contents: `
    import {createPartyServer} from './game/server/app';
    import {lanAddresses} from './game/server/lan';
    import {registerLab} from './game/shared/factory/lab';
    import {Factory} from './game/server/games/factory';
    import {MODULES} from './game/server/games';
    import {join} from 'node:path';
    import {appendFileSync,existsSync,mkdirSync} from 'node:fs';
    import {spawn} from 'node:child_process';
    ${pack ? '' : 'registerLab(); MODULES.factory={id:"factory",create:ctx=>new Factory(ctx)};'}
    const port=Number(process.env.FACTORY_PORT||${pack ? 3302 : 3299});
    const allowedOrigins=[...lanAddresses(),'localhost','127.0.0.1'].map(h=>'http://'+h+':'+port);
    ${pack ? `
    const saves=join(__dirname,'..','saves');
    mkdirSync(saves,{recursive:true});
    // A stray error is written down and the server carries on.
    for(const kind of ['uncaughtException','unhandledRejection'])process.on(kind,e=>{
      console.error('['+kind+']',e);
      try{mkdirSync(join(saves,'logs'),{recursive:true});appendFileSync(join(saves,'logs','errors.txt'),new Date().toISOString()+' '+kind+' '+(e?.stack??e)+String.fromCharCode(10));}catch{}
    });
    const server=createPartyServer({port,allowedOrigins,maxRooms:8,roomIdleMinutes:30,devTools:false,allowBots:true,staticDir:join(__dirname,'web'),
      localAtlas:true,wholePack:true,lanHost:lanAddresses()[0],accountsFile:join(saves,'accounts.json'),storiesFile:join(saves,'host-stories.json'),saveFile:join(saves,'rooms.json'),askedFile:join(saves,'asked.json'),playtestDir:join(saves,'logs')});
    const tv='http://localhost:'+port+'/party/#host';
    /** Edge has the natural narrator voices; without it, the usual browser. */
    const openTv=()=>{
      if(process.env.PARTY_NO_OPEN==='1')return;
      const edge=[process.env['ProgramFiles(x86)'],process.env.ProgramFiles].some(d=>d&&existsSync(join(d,'Microsoft','Edge','Application','msedge.exe')));
      spawn('cmd',['/c','start','',edge?'microsoft-edge:'+tv:tv],{stdio:'ignore',detached:true}).unref();
    };
    server.listen().then(()=>{
      console.log('');
      console.log('  The TV screen is opening in your browser. Phones on the same Wi-Fi scan its QR code.');
      console.log('  If it did not open, go to '+tv);
      console.log('');
      console.log('  KEEP THIS WINDOW OPEN while you play. Close it to stop.');
      console.log('');
      if(!lanAddresses().length)console.log('  No Wi-Fi or network found: connect this computer, close this window and start again.');
      openTv();
    }).catch(async e=>{
      if(e?.code!=='EADDRINUSE')throw e;
      const mine=await fetch('http://localhost:'+port+'/health').then(r=>r.json()).then(r=>r.ok===true,()=>false);
      console.log(mine?'The pack is already running in another window. Opening the TV screen again.':'Another program is using port '+port+'. Restart the computer and try again.');
      if(mine)openTv();
      setTimeout(()=>process.exit(mine?0:2),1500);
    });` : `
    const server=createPartyServer({port,allowedOrigins,maxRooms:8,roomIdleMinutes:30,devTools:false,allowBots:true,staticDir:join(__dirname,'web'),initialGame:'factory'});
    server.listen().then(()=>{
      console.log('${title} | Open the first Wi-Fi or Ethernet link on the TV computer.');
      for(const url of allowedOrigins)console.log(url+'/party/#host');
      console.log('Keep this window open. Press Ctrl+C to stop.');
    });`}
  `,
  },
  platform: 'node',
  target: 'node24',
  format: 'cjs',
  bundle: true,
  outfile: resolve(app, 'server.cjs'),
  define: { 'import.meta.url': 'scriptUrl' },
  banner: { js: "const scriptUrl=require('node:url').pathToFileURL(__filename).href;" },
  plugins: pack
    ? []
    : [
        {
          name: 'single-game-server',
          setup(b) {
            b.onLoad({ filter: /game[\\/]server[\\/]games[\\/]index\.ts$/ }, () => ({
              contents: 'export const MODULES={};',
            }));
          },
        },
      ],
});
if (pack) {
  await mkdir(resolve(app, 'data'));
  await copyFile('game/server/data/us-places.json', resolve(app, 'data/us-places.json'));
  await copyFile('node_modules/word-list/words.txt', resolve(app, 'words.txt'));
}
const hash = createHash('sha256').update(await readFile(process.execPath)).digest('hex');
if (!small) await copyFile(process.execPath, resolve(app, 'node.exe'));
const fetchNode = String.raw`
if exist app\node.exe goto play
echo.
echo   First time only: downloading Node.js, the program that runs the pack (about 86 MB, from nodejs.org).
echo.
curl.exe -L --fail --retry 3 -o app\node.part https://nodejs.org/dist/${process.version}/win-${process.arch}/node.exe
if errorlevel 1 goto nonode
certutil -hashfile app\node.part SHA256 | findstr /i ${hash} >nul
if errorlevel 1 goto nonode
move /y app\node.part app\node.exe >nul
goto play
:nonode
if exist app\node.part del app\node.part
echo.
echo   The download did not work. Check the internet connection and run this again.
pause
exit /b 1
:play`;
await writeFile(
  resolve(dir, 'Play ' + title + '.bat'),
  String.raw`@echo off
title ${title}
cd /d "%~dp0"
if exist app\server.cjs goto ready
echo Extract the whole ZIP first: right-click it and choose Extract All.
pause
exit /b 1
:ready${small ? fetchNode : String.raw`
:play`}
"app\node.exe" "app\server.cjs"
if errorlevel 2 goto stopped
if not errorlevel 1 exit /b 0
set /a tries+=1
if %tries% geq 5 goto stopped
echo.
echo   The game stopped by itself. Starting it again. The TV screen will reconnect.
set PARTY_NO_OPEN=1
ping -n 3 127.0.0.1 >nul
goto play
:stopped
pause
`.replaceAll('\n', '\r\n'),
);
await writeFile(
  resolve(dir, 'Read me.txt'),
  (pack ? [
    'Thomas’s Complete Super Pack | Windows ' + process.arch + ' | ' + label,
    '',
    '1. Extract the whole ZIP (right-click it, Extract All).',
    '2. Double-click Play Party Pack.bat.',
    '   If Windows says it protected your PC: More info, then Run anyway.',
    '   If the firewall asks: allow it on private networks, or phones cannot join.',
    '3. The TV screen opens in Edge. Put it on the big screen.',
    '4. Phones on the same Wi-Fi scan the QR code.',
    '',
    'Keep the black window open while you play. Close it to stop.',
    '',
    'Phones cannot join? Check they are on the same Wi-Fi as this computer, not mobile data or a guest network.',
    'Then check that Windows treats the Wi-Fi as Private: Settings > Network & internet > the Wi-Fi > Private.',
    '',
    (small ? 'The first start downloads Node.js (about 86 MB) from nodejs.org, so it needs internet once. Nothing gets installed.' : 'Nothing else needs installing (Node ' + process.version + ' is inside).') + ' Group profiles are kept in the saves folder.',
  ] : [
    title + ' | Windows ' + process.arch + ' | ' + label,
    'Extract the whole folder, then double-click Play ' + title + '.bat.',
    'Open the printed Wi-Fi or Ethernet link ending in /party/#host in Edge or Chrome.',
    'Use a trusted private network. Join phones on the same network using the QR code.',
    'For Toy Works, use four to six seats. With one phone, choose Settings > +3 bots.',
    'Keep the terminal open while playing. Press Ctrl+C to stop. Rooms are temporary.',
    'This copy includes Node ' + process.version + ' and runs without Git, npm or the project folder.',
  ]).join('\r\n'),
);
console.log(dir);
