import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { createPartyServer } from '../../game/server/app';
import { lanAddresses } from '../../game/server/lan';
import { MODULES } from '../../game/server/games';
import { Factory } from '../../game/server/games/factory';
import { registerLab } from '../../game/shared/factory/lab';

const outDir = resolve('build/factory-lab');
await build({
  root: 'game/factory-lab',
  base: './',
  configFile: false,
  envFile: false,
  plugins: [react()],
  define: { 'import.meta.env.VITE_PARTY_SERVER_URL': JSON.stringify('') },
  build: { outDir, emptyOutDir: true },
  logLevel: 'error',
});
registerLab();
MODULES.factory = { id: 'factory', create: (ctx) => new Factory(ctx) };
const port = Number(process.env.FACTORY_PORT || 3198);
const hosts = [...lanAddresses(), 'localhost', '127.0.0.1'];
const allowedOrigins = hosts.map((host) => 'http://' + host + ':' + port);
const server = createPartyServer({
  port,
  allowedOrigins,
  maxRooms: 8,
  roomIdleMinutes: 30,
  devTools: false,
  allowBots: true,
  staticDir: outDir,
  initialGame: 'factory',
});
await server.listen();
console.log('Toy Works • Open the LAN address on the host for a phone-friendly QR code.');
for (const url of allowedOrigins) console.log(url + '/party/#host');
console.log('Join one phone, then use Settings to fill the other seats with bots. Ctrl+C stops the lab.');
