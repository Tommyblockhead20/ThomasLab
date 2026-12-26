import 'dotenv/config';
import { createPartyServer, defaultStaticDir } from './app';
import { appendFileSync, readFileSync } from 'node:fs';
import { PACK } from '../shared/pack';
import { Room } from './framework/room';
import { lanAddresses } from './lan';
import { resolve } from 'node:path';

// How long games really take: one JSON line per finished game. GAME_TIMES=off turns it off.
// Summarize with: node extras/game-times.mjs
const timesFile = process.env.GAME_TIMES === 'off' ? null : process.env.GAME_TIMES || '.game-times.jsonl';
if (timesFile)
  Room.onGameEnd = (t) => {
    try {
      appendFileSync(timesFile, JSON.stringify(t) + '\n');
    } catch (e) {
      console.warn('Could not write game times:', (e as Error).message);
    }
  };

const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);
const devTools = process.env.ALLOW_DEV_TOOLS === '1';
const allowBots = devTools || process.env.ALLOW_BOTS === '1';
const localAtlas = process.env.SEEKTOPIA_LOCAL === '1';
const port = num(process.env.PARTY_PORT ?? process.env.PORT, 3002);
const lanHost = process.env.SEEKTOPIA_LAN_HOST || lanAddresses()[0];
const tlsKey = process.env.PARTY_TLS_KEY;
const tlsCert = process.env.PARTY_TLS_CERT;
if (!!tlsKey !== !!tlsCert) throw new Error('Set PARTY_TLS_KEY and PARTY_TLS_CERT together.');
const tls = tlsKey && tlsCert ? { key: readFileSync(tlsKey), cert: readFileSync(tlsCert) } : undefined;
const protocol = tls ? 'https://' : 'http://';
// Group profiles: the host's password opens a group and everyone's stats save under it. ACCOUNTS_FILE=off turns it off.
const accountsFile = process.env.ACCOUNTS_FILE || '.accounts.json';
const origins = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5175,http://127.0.0.1:5175,http://localhost:3002')
  .split(',').map(s => s.trim()).filter(Boolean);
if (localAtlas || tls) origins.push(...[...lanAddresses(), 'localhost', '127.0.0.1', ...(lanHost ? [lanHost] : [])].map(host => protocol + host + ':' + port));

const server = createPartyServer({
  // PARTY_PORT wins over PORT: some dev launchers set PORT to the Vite port.
  port,
  allowedOrigins: origins,
  maxRooms: num(process.env.MAX_ROOMS, 200),
  roomIdleMinutes: num(process.env.ROOM_IDLE_MINUTES, 30),
  devTools,
  allowBots,
  seed: process.env.MATCH_SEED ? num(process.env.MATCH_SEED, 1) : undefined,
  staticDir: localAtlas ? resolve('build/seektopia') : defaultStaticDir(),
  localAtlas,
  wholePack: process.env.SUPERPACK === '1',
  lanHost,
  tls,
  accountsFile: accountsFile && accountsFile !== 'off' ? resolve(accountsFile) : undefined,
  storiesFile: process.env.STORIES_FILE === 'off' ? undefined : resolve(process.env.STORIES_FILE || '.host-stories.json'),
  askedFile: process.env.ASKED_FILE === 'off' ? undefined : resolve(process.env.ASKED_FILE || '.asked.json'),
  // SAVE_ROOMS=off keeps everything in memory only.
  saveFile: process.env.SAVE_ROOMS === 'off' ? undefined : (process.env.SAVE_ROOMS || '.rooms-save.json'),
  playtestDir: process.env.PARTY_PLAYTEST_DIR && process.env.PARTY_PLAYTEST_DIR !== 'off' ? resolve(process.env.PARTY_PLAYTEST_DIR) : undefined,
});

// One room's bug must not take everyone else down, so a stray error is written out and the server carries on.
for (const kind of ['uncaughtException', 'unhandledRejection'] as const) process.on(kind, (e) => console.error(`[${kind}]`, e));

server.listen().then((port) => {
  console.log(`${PACK.name} server on ${protocol}localhost:${port}${devTools ? '  (DEVELOPER TOOLS ON)' : allowBots ? '  (bots allowed)' : ''}`);
  if (localAtlas) console.log('Seektopia host screen: ' + protocol + (lanHost ?? 'localhost') + ':' + port + '/party/#host');
});

const stop = () => {
  server.close().finally(() => process.exit(0));
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
