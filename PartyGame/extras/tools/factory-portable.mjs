// Run from PartyGame with a new folder name. Existing snapshots are never overwritten.
import { build as web } from 'vite';
import react from '@vitejs/plugin-react';
import { build as bundle } from 'esbuild';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const label = process.argv[2];
const pack = process.argv.includes('--pack');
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
  define: { 'import.meta.env.VITE_PARTY_SERVER_URL': JSON.stringify('') },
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
    ${pack ? '' : 'registerLab(); MODULES.factory={id:"factory",create:ctx=>new Factory(ctx)};'}
    const port=Number(process.env.FACTORY_PORT||${pack ? 3302 : 3299});
    const allowedOrigins=[...lanAddresses(),'localhost','127.0.0.1'].map(h=>'http://'+h+':'+port);
    const server=createPartyServer({port,allowedOrigins,maxRooms:8,roomIdleMinutes:30,devTools:false,allowBots:true,staticDir:join(__dirname,'web'),initialGame:${pack ? 'undefined' : "'factory'"}});
    server.listen().then(()=>{
      console.log('${title} | Open the first Wi-Fi or Ethernet link on the TV computer.');
      for(const url of allowedOrigins)console.log(url+'/party/#host');
      console.log('Keep this window open. Press Ctrl+C to stop.');
    });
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
await copyFile(process.execPath, resolve(app, 'node.exe'));
await writeFile(
  resolve(dir, 'Play ' + title + '.bat'),
  '@echo off\r\ncd /d "%~dp0"\r\n"app\\node.exe" "app\\server.cjs"\r\nif errorlevel 1 pause\r\n',
);
await writeFile(
  resolve(dir, 'Read me.txt'),
  [
    title + ' | Windows ' + process.arch + ' | ' + label,
    'Extract the whole folder, then double-click Play ' + title + '.bat.',
    'Open the printed Wi-Fi or Ethernet link ending in /party/#host in Edge or Chrome.',
    'Use a trusted private network. Join phones on the same network using the QR code.',
    'For Toy Works, use four to six seats. With one phone, choose Settings > +3 bots.',
    'Keep the terminal open while playing. Press Ctrl+C to stop. Rooms are temporary.',
    'This copy includes Node ' + process.version + ' and runs without Git, npm or the project folder.',
  ].join('\r\n'),
);
console.log(dir);
