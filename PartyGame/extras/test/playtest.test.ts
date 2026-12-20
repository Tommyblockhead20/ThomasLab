import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { io, type Socket } from 'socket.io-client';
import { createPartyServer } from '../../game/server/app';

test('the server journals completed and interrupted games without saving private inputs', { timeout: 15_000 }, async () => {
  const directory = mkdtempSync(join(tmpdir(), 'party-playtest-'));
  const server = createPartyServer({
    port: 0, allowedOrigins: ['*'], maxRooms: 2, roomIdleMinutes: 30,
    playtestDir: directory, devTools: false, seed: 27, quiet: true,
  });
  const url = `http://127.0.0.1:${await server.listen()}`;
  const clients = Array.from({ length: 3 }, () => io(url, { forceNew: true, transports: ['websocket'] }));
  const [host, player1, player2] = clients;
  const readLogs = () => readdirSync(directory).map(file => readFileSync(join(directory, file), 'utf8'));
  const parse = (log: string) => log.trim().split('\n').map(line => JSON.parse(line));
  const send = (client: Socket, event: string, data: object) => client.timeout(5000).emitWithAck(event, data);
  const request = async (client: Socket, event: string, data: object) => {
    const response = await send(client, event, data);
    assert.equal(response.ok, true, response.error);
    return response.data;
  };
  const command = (cmd: string, data?: object) => request(host, 'host', { cmd, data });

  try {
    const { code, hostToken } = await request(host, 'room:create', {});
    const first = await request(player1, 'room:join', { code, name: 'Private Alice' });
    await request(player2, 'room:join', { code, name: 'Private Bob' });
    await command('selectGame', { gameId: 'botched' });
    await command('setSettings', { events: 4 });
    assert.equal(readLogs().length, 0);
    await command('start');
    assert.equal(readLogs().length, 1);
    const room = server.rooms.get(code)!;
    const bad = await send(player1, 'act', { type: 'private-action-name', data: { answer: 'private-typed-text' } });
    assert.equal(bad.ok, false);
    room.checkpointPlaytest();
    for (let i = 0; i < 40 && room.stage === 'playing'; i++) {
      room.host('advance', {});
      await Promise.resolve();
    }
    assert.equal(room.stage, 'results');
    const [finished] = readLogs();
    const entries = parse(finished);
    assert.deepEqual(entries[0].data.players.map((p: { seat: number }) => p.seat), [1, 2]);
    assert.equal(entries[0].data.settings.events, 4);
    assert.equal(entries.filter(row => row.event === 'event-run').length, 4);
    assert.equal(entries.filter(row => row.event === 'event-score').length, 4);
    assert.equal(entries.find(row => row.event === 'checkpoint').data.rejected, 1);
    assert.equal(entries.at(-1).event, 'finish');
    assert.equal(entries.at(-1).data.standings.length, 2);

    await command('start');
    await command('restart');
    await command('lobby');
    const logs = readLogs();
    assert.equal(logs.length, 3);
    const stops = logs.flatMap(parse).filter(row => row.event === 'interrupted').map(row => row.data.reason).sort();
    assert.deepEqual(stops, ['restarted', 'returned-to-lobby']);
    for (const secret of ['Private Alice', 'Private Bob', 'private-action-name', 'private-typed-text', hostToken, first.id, first.token]) {
      assert.ok(logs.every(log => !log.includes(secret)));
    }
    const reporter = fileURLToPath(new URL('../tools/playtest-report.mjs', import.meta.url));
    const report = execFileSync(process.execPath, [reporter, directory], { encoding: 'utf8' });
    assert.match(report, /'botched'\s+│\s+1\s+│\s+2\s+│\s+0\s+│\s+3/);
  } finally {
    await Promise.allSettled([player1, player2].filter(client => client.connected).map(client => request(client, 'room:leave', {})));
    for (const client of clients) client.disconnect();
    await server.close();
    for (const file of readdirSync(directory)) unlinkSync(join(directory, file));
    rmdirSync(directory);
  }
});
