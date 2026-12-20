import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createPartyServer } from '../../game/server/app';
import { Room } from '../../game/server/framework/room';

const opts = (saveFile: string) => ({ port: 0, allowedOrigins: ['*'], maxRooms: 10, roomIdleMinutes: 30, devTools: false, staticDir: null, quiet: true, saveFile });

test('rooms survive a server restart (lobby, players, answers), mid-game becomes lobby', async () => {
  const file = join(tmpdir(), `rumpus-save-${process.pid}.json`);
  const a = createPartyServer(opts(file) as any);
  const room = new Room('ABCD', { emitTo() {} });
  const p1 = room.addPlayer('Ann', 'sock1');
  room.addPlayer('Ben', 'sock2');
  room.addPlayer('Cat', 'sock3');
  room.profiles.set(p1.id, { birthYear: 1990 });
  room.start();
  room.scores.set(p1.id, 300);
  a.rooms.set('ABCD', room);
  await a.close();
  assert.ok(existsSync(file));

  const b = createPartyServer(opts(file) as any);
  const r = b.rooms.get('ABCD')!;
  assert.ok(r, 'room restored');
  assert.equal(existsSync(file), false, 'save file deleted after loading');
  assert.equal(r.stage, 'lobby');
  assert.equal(r.interrupted, 'Who Knew?');
  assert.equal(r.players.size, 3);
  assert.equal(r.players.get(p1.id)!.connected, false);
  assert.deepEqual(r.profiles.get(p1.id), { birthYear: 1990 });
  assert.equal(r.resume(p1.id, p1.token, 'new').name, 'Ann');
  assert.ok(r.checkHost(room.hostToken));
  r.start();
  assert.equal(r.interrupted, null);
  await b.close();
  // Nothing on disk once rooms are closed without a save file configured
  const c = createPartyServer({ ...opts(file), saveFile: undefined } as any);
  assert.equal(c.rooms.size, 0);
  await c.close();
  if (existsSync(file)) (await import('node:fs')).rmSync(file);
});
