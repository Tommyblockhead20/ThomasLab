import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anonymous } from '../../game/server/framework/playtest';
import { botProfile } from '../../game/server/games/whoknew-profile';
import { Room } from '../../game/server/framework/room';
import { Rng } from '../../game/shared/rng';

test('logged answers can’t be traced: sorted, and without anyone’s name', () => {
  assert.deepEqual(anonymous([12, 3, 7]), [3, 7, 12]);
  assert.deepEqual(anonymous(['tacos with Ann', 'annoying birds', 'ANN!', 'J.R.'], ['Ann', 'J.R.', 'x']), ['[player]', '[player]!', 'annoying birds', 'tacos with [player]'].sort((a, b) => a.localeCompare(b)));
});

test('Who Knew logs what people said, but no names, birthdays, heights or places', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 1_700_000_000_000 });
  const rows: { event: string; data: any }[] = [];
  const log = { seat: () => 1, action() {}, reject() {}, refused() {}, botDecision() {}, checkpoint() {}, record: (event: string, data: any) => void rows.push(structuredClone({ event, data })) };
  const room = new Room('TEST', { emitTo() {}, playtest: () => log } as any, false, 5);
  const names = ['Zebedee', 'Quillon', 'Marguerite', 'Ottoline'], ps = names.map((n, i) => room.addPlayer(n, 's' + i));
  const rng = new Rng(3);
  for (const p of ps) room.profiles.set(p.id, Object.fromEntries(Object.entries(botProfile(rng, 1980)).filter(([k]) => ['birthday', 'birthYear', 'height', 'birthplace', 'home', 'farthest'].includes(k))) as any);
  const town = (room.profiles.get(ps[0].id) as any).birthplace;
  room.gameId = 'whoknew';
  room.start();
  for (let i = 0; i < 400 && room.stage === 'playing'; i++) {
    const g = room.game as any;
    if (g.phase === 'ask') for (const [k, p] of ps.entries()) for (let n = 0; n < 20; n++) {
      const cur = g.currentAsk(p.id);
      if (!cur) break;
      for (const value of [k + 1, `me and ${names[(k + 1) % 4]}`, null, { m: 2, d: 3, y: 1987 }]) { try { room.action(p, 'bank', { id: cur, value }); break; } catch { /* another kind of question */ } }
    }
    room.host('advance', {});
    t.mock.timers.tick(500);
  }
  const answers = rows.filter((r) => r.event === 'trivia-answers').flatMap((r) => r.data.questions);
  assert.ok(answers.length >= 5, 'answers are logged');
  assert.ok(answers.every((q) => q.answers.length + q.skipped + q.na <= 4));
  assert.equal(new Set(answers.map((q) => q.id)).size, answers.length, 'each question once');
  const text = JSON.stringify(rows);
  for (const secret of [...names, ...ps.map((p) => p.id), '1987', town?.label].filter(Boolean)) assert.ok(!text.includes(secret), secret);
  room.dispose();
});
