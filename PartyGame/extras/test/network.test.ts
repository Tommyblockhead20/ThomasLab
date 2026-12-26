// Every game over real sockets, with phones and the TV cutting out, reloading and coming back at any moment.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { io, type Socket } from 'socket.io-client';
import { createPartyServer } from '../../game/server/app';
import { GAMES } from '../../game/shared/games';
import { Rng } from '../../game/shared/rng';
import { Scheduler } from '../../game/server/framework/scheduler';
import type { Snapshot } from '../../game/shared/types';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(what: string, ok: () => unknown, ms = 6000) {
  const end = Date.now() + ms;
  while (!ok()) { if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`); await wait(10); }
}
class Device {
  socket!: Socket;
  snap: Snapshot | null = null;
  kicked: string | null = null;
  constructor(private url: string, public name: string) {}
  async connect() {
    this.snap = null;
    this.socket = io(this.url, { transports: ['websocket'], reconnection: false, forceNew: true });
    this.socket.on('snapshot', (s: Snapshot) => { this.snap = s; });
    this.socket.on('kicked', (e: any) => { this.kicked = e?.reason ?? 'kicked'; });
    await until(`${this.name} to connect`, () => this.socket.connected);
  }
  send<T = any>(event: string, data: unknown = {}): Promise<T> {
    return new Promise((ok, no) => this.socket.timeout(5000).emit(event, data, (err: Error | null, r: any) => (err ? no(err) : r.ok ? ok(r.data) : no(new Error(r.error)))));
  }
}

test('the Super Pack opens a full-size room, not one capped for Seektopia', async () => {
  const server = createPartyServer({ port: 0, allowedOrigins: ['*'], maxRooms: 4, roomIdleMinutes: 30, devTools: false, staticDir: null, quiet: true, localAtlas: true, wholePack: true } as any);
  const tv = new Device(`http://localhost:${await server.listen()}`, 'TV');
  await tv.connect();
  await tv.send('room:create');
  await until('the room', () => tv.snap);
  assert.equal(tv.snap!.maxPlayers, 16);
  assert.notEqual(tv.snap!.gameId, 'seektopia');
  tv.socket.disconnect();
  await server.close();
});

test('every game survives phones and the TV dropping out and coming back', { timeout: 180_000 }, async (t) => {
  const errors: string[] = [], real = console.error;
  console.error = (...a: unknown[]) => errors.push(a.map((x) => (x as Error)?.stack ?? String(x)).join(' '));
  const server = createPartyServer({ port: 0, allowedOrigins: ['*'], maxRooms: 40, roomIdleMinutes: 30, devTools: true, staticDir: null, quiet: true, seed: 7 } as any);
  const url = `http://localhost:${await server.listen()}`;
  t.after(async () => { console.error = real; await server.close(); });

  await Promise.all(GAMES.map(async (g, k) => {
    const r = new Rng(300 + k), tv = new Device(url, `${g.id} TV`), n = Math.max(g.players[0], Math.min(5, g.players[1]));
    await tv.connect();
    const host = await tv.send('room:create');
    const phones: (Device & { seat?: any })[] = [];
    for (let i = 0; i < n; i++) {
      const p: Device & { seat?: any } = new Device(url, `${g.id} phone ${i + 1}`);
      await p.connect();
      p.seat = await p.send('room:join', { code: host.code, name: `Ann${i}` });
      phones.push(p);
    }
    const room = server.rooms.get(host.code)!;
    await tv.send('host', { cmd: 'selectGame', data: { gameId: g.id } });
    await tv.send('dev', { cmd: 'autoplay', on: true });
    await tv.send('host', { cmd: 'setGlobal', data: { botSpeed: 'fast' } });
    await tv.send('host', { cmd: 'start' });
    const seen = new Set<string>();
    let drops = 0, tvDrops = 0;
    const busy = new Set<Device>();
    /** Cuts one device off, brings it back on a new socket, and checks it landed exactly where it was. */
    const drop = async (d: Device & { seat?: any }) => {
      busy.add(d);
      const isTv = d === tv, overlap = r.chance(0.25), old = d.socket;
      // Sometimes the new connection arrives before the old one is known to be dead.
      if (!overlap) old.disconnect();
      await wait(r.int(250));
      await d.connect();
      if (isTv) await d.send('room:host-resume', host); else await d.send('room:resume', { code: host.code, id: d.seat.id, token: d.seat.token });
      if (overlap) old.disconnect();
      await until(`${d.name} to see the game again`, () => d.snap);
      const s = d.snap! as Snapshot;
      assert.equal(s.code, host.code);
      if (!isTv) assert.equal(s.you?.id, d.seat.id, 'back in the same seat');
      if (s.stage === 'playing') {
        assert.ok(s.view?.phase && !['error', 'waiting'].includes(s.view.phase), `${d.name} came back to "${s.view?.phase}"`);
        seen.add(s.view.phase);
      }
      await wait(20);
      if (!isTv) assert.equal(room.players.get(d.seat.id)?.connected, true, `${d.name} counts as connected`);
      isTv ? tvDrops++ : drops++;
      busy.delete(d);
    };
    const end = Date.now() + 14_000;
    while (Date.now() < end && room.stage === 'playing') {
      const d = r.chance(0.2) ? tv : r.pick(phones);
      if (!busy.has(d) && busy.size < 3) void drop(d).catch((e) => errors.push(`${g.id}: ${(e as Error).message}`));
      await wait(110 + r.int(120));
      if (!busy.has(tv) && r.chance(0.5)) await tv.send('host', { cmd: 'advance' }).catch(() => {});
    }
    await until(`${g.id} to settle`, () => !busy.size, 8000);
    // Someone new, in the middle of it all, waits for the next game.
    if (room.stage === 'playing') {
      const late = new Device(url, `${g.id} latecomer`);
      await late.connect();
      await late.send('room:join', { code: host.code, name: 'Zoe' });
      await until('the latecomer', () => late.snap);
      assert.equal(late.snap!.you?.inGame, false);
      late.socket.disconnect();
    }
    assert.ok(drops >= 8, `${g.id}: only ${drops} phone drops`);
    assert.ok(tvDrops >= 1, `${g.id}: the TV never dropped`);
    // Toy Works is one long shift; the rest move through several screens.
    assert.ok(seen.size >= (g.id === 'factory' ? 1 : 3), `${g.id}: came back in only ${[...seen]}`);
    for (const p of phones) assert.equal(p.kicked === null || p.kicked === 'replaced', true, `${p.name} was thrown out: ${p.kicked}`);
    for (const d of [tv, ...phones]) d.socket.disconnect();
  }));
  assert.deepEqual(errors, []);
});

test('a game that throws is pushed on, or stopped with its scores, instead of hanging', async () => {
  const { makeRoom } = await import('./harness');
  const quiet = console.error;
  console.error = () => {};
  try {
    for (const mends of [true, false]) {
      const { room } = makeRoom(4, 3, 'whoknew');
      room.start();
      const g = room.game as any, seq = g.phaseSeq;
      if (!mends) g.skip = g.carryOn = () => { throw new Error('still broken'); };
      g.ctx.fixedTimer(0.01, () => { throw new Error('on purpose'); });
      await new Promise((r) => setTimeout(r, mends ? 1900 : 3500));
      if (mends) assert.ok(room.stage === 'playing' && g.phaseSeq !== seq, 'moved on');
      else assert.equal(room.stage, 'results');
      assert.match(JSON.stringify(room.diagnose().troubles), /on purpose/);
      room.toLobby();
      room.dispose();
    }
  } finally {
    console.error = quiet;
  }
});

test('a clock at zero still waits a moment for answers, and says zero while it does', async () => {
  const s = new Scheduler((e) => { throw e; });
  let done = 0;
  s.setPhase(40, () => done++, undefined, false, 80);
  await new Promise((r) => setTimeout(r, 70));
  assert.equal(done, 0);
  assert.ok(s.phaseView()!.endsAt <= Date.now());
  s.pause();
  assert.equal(s.phaseView()!.remaining, 0);
  s.resume();
  await new Promise((r) => setTimeout(r, 90));
  assert.equal(done, 1);
  s.setPhase(5000, () => done++, undefined, false, 50);
  s.retimePhase(20);
  assert.ok(Math.abs(s.phaseView()!.endsAt - Date.now() - 20) < 15);
  s.clearAll();
});
