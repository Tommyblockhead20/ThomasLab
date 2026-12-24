// The opening rules screen: long enough to read, and "Got it" on every phone moves on early.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Room, readSeconds } from '../../game/server/framework/room';
import { GAME_BY_ID } from '../../game/shared/games';

const io = { emitTo() {} };

function room(n: number, bots = 0) {
  const r = new Room('TEST', io, false, 1);
  r.gameId = 'kingskill';
  const humans = Array.from({ length: n }, (_, i) => r.addPlayer(`Phone${i + 1}`, `s${i}`));
  for (let i = 0; i < bots; i++) r.addPlayer(`Bot${i + 1}`, null, true);
  r.start();
  return { r, humans };
}
const phase = (r: Room) => (r.game as unknown as { phase: string }).phase;

test('intro lasts long enough to read the rules, scaled by the timer multiplier', () => {
  const read = readSeconds(GAME_BY_ID.kingskill.rules);
  assert.ok(read > 9 && read <= 45);
  const { r } = room(3);
  assert.equal(phase(r), 'intro');
  assert.equal(r.scheduler.phase!.total, read * 1000);
  r.dispose();
});

test('the timer multiplier stretches the intro', async () => {
  const r = new Room('TEST', io, false, 1);
  r.gameId = 'kingskill';
  for (let i = 0; i < 3; i++) r.addPlayer(`Phone${i + 1}`, `s${i}`);
  r.global.timerScale = 2;
  r.start();
  assert.equal(r.scheduler.phase!.total, readSeconds(GAME_BY_ID.kingskill.rules) * 2000);
  r.dispose();
});

test('a game played again in the same session skips its rules', async () => {
  const { r } = room(3);
  r.start();
  assert.equal(phase(r), 'intro', 'the switch waits a tick');
  await Promise.resolve();
  assert.notEqual(phase(r), 'intro');
  r.gameId = 'whoknew';
  r.start();
  assert.equal(phase(r), 'intro', 'a different game still explains itself');
  await Promise.resolve();
  assert.equal(phase(r), 'intro');
  r.dispose();
});

test('intro moves on once every phone taps Got it; bots do not count', () => {
  const { r, humans } = room(3, 2);
  r.action(humans[0], 'intro:ready', null);
  r.action(humans[1], 'intro:ready', null);
  assert.equal(phase(r), 'intro');
  assert.deepEqual(r.snapshot(humans[0]).introReady, { count: 2, need: 3, mine: true });
  assert.equal(r.snapshot(humans[2]).introReady!.mine, false);
  r.action(humans[2], 'intro:ready', null);
  assert.notEqual(phase(r), 'intro');
  assert.equal(r.snapshot(null).introReady, undefined);
  r.dispose();
});
