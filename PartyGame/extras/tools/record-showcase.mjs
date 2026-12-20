// Records what the TV receives during one bot game of each title, for the offline showcase.
// Needs the dev server running with ALLOW_DEV_TOOLS=1:  node extras/tools/record-showcase.mjs [gameId ...]
// Writes game/showcase/public/data/<gameId>.json: [{ t, kind: 'snap'|'phone'|'sfx'|'narrate'|'draw', data }].
// 'phone' is what one player's phone saw: the recorder also joins as a real player named "You",
// whom the server autoplays like the bots, so the showcase can follow a single phone.
import { io } from 'socket.io-client';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SERVER = process.env.SERVER ?? 'http://localhost:3002';
const ALL = ['whoknew', 'barelydrawn', 'chain', 'sketchyalibi', 'silentwitness', 'plothand', 'zoning', 'botched'];
const games = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../game/showcase/public/data');
mkdirSync(OUT, { recursive: true });

const IDLE_MS = 60000; // no phase change this long → press "advance" (only when truly stuck; phases normally end on their own timers)
const MAX_MS = 10 * 60_000;

const phaseOf = (s) => {
  const v = s?.view ?? {};
  return [s?.stage, v.phase, v.round, v.step, v.turn, v.index, v.q?.id, v.event].join('|');
};

async function record(gameId) {
  const sock = io(SERVER, { transports: ['websocket'] });
  const req = (ev, data = {}) =>
    new Promise((res, rej) =>
      sock.timeout(8000).emit(ev, data, (err, r) => (err ? rej(err) : r?.ok ? res(r.data) : rej(new Error(r?.error)))),
    );
  await new Promise((r) => sock.on('connect', r));
  const t0 = Date.now();
  const log = [];
  const push = (kind, data) => log.push({ t: Date.now() - t0, kind, data });
  let last = null;
  let lastPhase = '';
  let lastChange = Date.now();
  const fetched = new Map();
  const fetchDrawings = async (snap, via = req) => {
    const ids = [...new Set(JSON.stringify(snap.view ?? {}).match(/dw_[0-9a-f]{12}/g) ?? [])];
    if (!ids.length) return;
    try {
      const { drawings } = await via('drawing:get', { ids });
      for (const [id, d] of Object.entries(drawings)) {
        if (!d) continue;
        const sig = JSON.stringify(d).length;
        if (fetched.get(id) === sig) continue;
        fetched.set(id, sig);
        push('draw', { id, d });
      }
    } catch {}
  };
  let lastSig = '';
  sock.on('snapshot', (s) => {
    last = s;
    const sig = JSON.stringify({ ...s, serverNow: 0 });
    if (sig !== lastSig) push('snap', s);
    lastSig = sig;
    const p = phaseOf(s);
    if (p !== lastPhase) {
      lastPhase = p;
      lastChange = Date.now();
      void fetchDrawings(s);
    }
  });
  sock.on('sfx', (e) => push('sfx', e.name));
  sock.on('narrate', (e) => push('narrate', e));

  const { code } = await req('room:create');
  // the followed phone
  const ph = io(SERVER, { transports: ['websocket'] });
  const preq = (ev, data = {}) =>
    new Promise((res, rej) =>
      ph.timeout(8000).emit(ev, data, (err, r) => (err ? rej(err) : r?.ok ? res(r.data) : rej(new Error(r?.error)))),
    );
  await new Promise((r) => ph.on('connect', r));
  let lastPh = '';
  let lastPhPhase = '';
  ph.on('snapshot', (s) => {
    const sig = JSON.stringify({ ...s, serverNow: 0, timer: 0 });
    if (sig === lastPh) return;
    lastPh = sig;
    push('phone', s);
    const p = phaseOf(s);
    if (p !== lastPhPhase) {
      lastPhPhase = p;
      void fetchDrawings(s, preq);
    }
  });
  await preq('room:join', { code, name: 'You' });
  await req('dev', { cmd: 'bots', n: 5 });
  await req('dev', { cmd: 'autoplay', on: true });
  await req('host', { cmd: 'selectGame', data: { gameId } });
  await new Promise((r) => setTimeout(r, 1500));
  await req('host', { cmd: 'start' });

  let resultsAt = 0;
  while (Date.now() - t0 < MAX_MS) {
    await new Promise((r) => setTimeout(r, 500));
    if (last?.stage === 'results') {
      resultsAt ||= Date.now();
      if (Date.now() - resultsAt > 9000) break;
      continue;
    }
    if (Date.now() - lastChange > IDLE_MS) {
      lastChange = Date.now();
      if (last) await fetchDrawings(last);
      await req('host', { cmd: 'advance' }).catch(() => {});
    }
  }
  sock.close();
  ph.close();
  writeFileSync(join(OUT, `${gameId}.json`), JSON.stringify(log));
  const kb = Math.round(JSON.stringify(log).length / 1024);
  console.log(`${gameId}: ${log.length} events, ${Math.round((Date.now() - t0) / 1000)} s, ${kb} KB, ended on ${last?.stage}`);
}

await Promise.all(games.map((g) => record(g).catch((e) => console.error(g, e))));
