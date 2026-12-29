import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SECRETS, TEMPLATES, slotsOf } from '../../game/server/games/sayless-content';
import { POT, HEART_BONUS, THANKS_BONUS, hotSeats, potAt } from '../../game/shared/sayless-rules';
import { SayLess } from '../../game/server/games/sayless';
import { Rng } from '../../game/shared/rng';
import { runGame } from './harness';

test('the pot: full for one sentence, smaller for every extra one, never empty', () => {
  assert.equal(potAt(1, 0, 90000), POT.full);
  assert.ok(potAt(2, 0, 90000) < potAt(1, 0, 90000));
  assert.ok(potAt(1, 60000, 90000) < potAt(1, 0, 90000));
  assert.equal(potAt(30, 90000, 90000), POT.least);
});

test('content: every secret has hints, templates use known slots', () => {
  const keys = new Set<string>();
  for (const s of SECRETS) {
    assert.ok(!keys.has(s.name.toLowerCase()), `duplicate ${s.name}`);
    keys.add(s.name.toLowerCase());
    assert.ok(Object.keys(s.hints).length >= 3, `${s.name} needs more hints`);
  }
  for (const cat of ['thing', 'place', 'person', 'story', 'afterdark'] as const) assert.ok(TEMPLATES.some((t) => t.id.startsWith('o-') && t.cats.includes(cat)), `opener for ${cat}`);
  for (const t of TEMPLATES) for (const s of slotsOf(t.text)) assert.ok('anpvfwtrgsklc'.includes(s), `${t.id} ${s}`);
  assert.ok(SECRETS.filter((s) => s.cat === 'afterdark').length >= 150);
});

for (const [n, rating] of [[3, 'family'], [6, 'mature'], [10, 'mature']] as const) {
  test(`plays through with ${n} players (${rating}), no secret leaks to guessers or the TV`, () => {
    const turns: string[][] = [];
    let seq = -1;
    let spicy = false;
    let hot = 0;
    const res = runGame({
      game: 'sayless',
      players: n,
      seed: n * 11,
      rating,
      inspect: ({ room, phase, players, screen }) => {
        const g = room.game as any;
        if (phase === 'talk' && g.phaseSeq !== seq) (seq = g.phaseSeq), turns.push(g.t.talkers);
        if (g.t?.offered?.some((x: any) => x.cat === 'afterdark')) spicy = true;
        if (phase === 'hotwrite' || phase === 'hot') {
          hot = g.hot.seats.length;
          assert.equal(g.hot.desks.size, g.ctx.activeIds().length - hot, 'everyone else describes');
          assert.equal(new Set([...g.hot.desks.values()].map((d: any) => d.secret?.key).filter(Boolean)).size, [...g.hot.desks.values()].filter((d: any) => d.secret).length, 'all different secrets');
          const seen = JSON.stringify([(screen as any).view, ...g.hot.seats.map((id: string) => (players.get(id) as any).view)]).toLowerCase();
          for (const d of g.hot.desks.values()) if (d.secret && !d.solved) assert.ok(!seen.includes(JSON.stringify(d.secret.name.toLowerCase())), 'hot seat secret leaked');
        }
        if (phase === 'talk') {
          const name = JSON.stringify(g.t.secret.name.toLowerCase());
          const blob = JSON.stringify([...players.entries()].filter(([id]) => !g.t.talkers.includes(id) && !g.t.solved.has(id)).map(([, s]: any) => s.view)) + JSON.stringify((screen as any).view);
          assert.ok(!blob.toLowerCase().includes(name), `secret leaked: ${name}`);
          for (const id of g.t.talkers) {
            const tv = (players.get(id) as any).view;
            assert.equal(tv.mySecret, g.t.secret.name);
            assert.ok(!(tv.options?.s ?? []).some((x: string) => x.toLowerCase() === g.t.secret.name.toLowerCase()), 'secret offered as its own comparison');
          }
        }
      },
    });
    assert.deepEqual(res.errors, []);
    assert.ok(res.results);
    assert.equal(spicy, rating === 'mature', 'After Dark only in mature rooms');
    assert.equal(hot, hotSeats(n), 'ends in the Hot Seat');
    if (n >= 7) {
      assert.ok(turns.every((t) => t.length >= 2), 'tag teams at 7+');
      assert.equal(turns.length, Math.floor(n / 2));
    } else assert.equal(turns.length, n * (n <= 4 ? 2 : 1));
  });
}

test('a turn: pot, helpers, thanks, and helpers cost the pot nothing', () => {
  const ids = ['a', 'b', 'c', 'd'], scores = new Map(ids.map((id) => [id, 0]));
  let clock = 1000;
  const ctx: any = {
    settings: {}, global: { rating: 'family', timerScale: 1 }, rng: new Rng(5), scores, now: () => clock, ids: () => ids, activeIds: () => ids, name: (id: string) => id,
    used: () => new Set(), addScore: (id: string, n: number) => scores.set(id, scores.get(id)! + n),
    timer() {}, fixedTimer() {}, clearTimer() {}, after: () => () => {}, narrate() {}, sfx() {}, update() {}, finish() {},
  };
  const g = new SayLess(ctx) as any;
  g.nextTurn();
  const talker = g.t.talkers[0], [x, y, z] = ids.filter((id) => id !== talker);
  g.action(talker, 'pick', { key: g.t.offered[0].key });
  const say = (id: string) => { clock += 2000; const d = g.deskOf(id), [tpl, words] = g.autoLine(id, d, true); g.action(id, 'say', { tpl: tpl.id, words }); return tpl.id as string; };
  assert.throws(() => g.action(x, 'say', { tpl: 'it-aa', words: [] }), /Guess it first/);
  assert.match(say(talker), /^o-/, 'starts with an opener');
  g.action(y, 'guess', { text: 'zzz nonsense' });
  const reply = TEMPLATES.find((t) => t.id === 'g-yes')!;
  g.action(talker, 'draft', { tpl: reply.id, words: ['zzz nonsense'] });
  assert.match(g.screenView().drafts[0].bits.map((b: any) => b.t).join(''), /“zzz nonsense” is so close/, 'talkers can answer a guess, live on the TV');
  g.action(talker, 'draft', { tpl: null });
  const answer = g.t.secret.name;
  g.action(x, 'guess', { text: answer });
  assert.equal(scores.get(x), potAt(1, clock - g.t.startedAt, g.talkSecs() * 1000) + 50);
  say(x);
  assert.equal(g.t.sentences.length, 1, 'a helper does not shrink the pot');
  assert.equal(g.screenView().helpers[0].id, x);
  say(x);
  // Hearts pay a clue's author once per person, and can be taken back.
  const clues = g.playerView(y).feed.filter((l: any) => l.by === x);
  assert.equal(clues.length, 2, 'guessers see everything the helpers have said');
  const had = scores.get(x)!;
  g.action(y, 'like', { n: clues[0].n });
  g.action(y, 'like', { n: clues[1].n });
  assert.equal(scores.get(x), had + HEART_BONUS);
  g.action(y, 'like', { n: clues[0].n });
  assert.equal(scores.get(x), had + HEART_BONUS);
  g.action(y, 'like', { n: clues[1].n });
  assert.equal(scores.get(x), had);
  g.action(y, 'guess', { text: answer });
  g.action(z, 'guess', { text: answer });
  assert.equal(g.phase, 'reveal');
  g.advance();
  assert.equal(g.phase, 'thanks');
  assert.deepEqual(new Set(g.playerView(y).thankWho), new Set([talker, x]));
  assert.equal(g.playerView(x).thankWho, undefined, 'only one other voice, nobody to choose between');
  assert.throws(() => g.action(y, 'thank', { id: z }), /gave a clue/);
  const before = scores.get(x)!;
  g.action(y, 'thank', { id: x });
  assert.equal(scores.get(x), before + THANKS_BONUS);
  assert.throws(() => g.action(y, 'thank', { id: x }), /already/);
  g.action(z, 'thank', { id: talker });
  assert.ok(scores.get(talker)! > THANKS_BONUS);
});

for (const [n, settings, turns] of [[5, { talkers: 'teams' }, 6], [8, { talkers: 'teams', ends: 'all' }, 8], [6, { ends: 'first' }, 12]] as const) {
  test(`plays through with ${n} players and ${JSON.stringify(settings)}`, () => {
    let seq = -1, count = 0, most = 0, uneven = false;
    const res = runGame({
      game: 'sayless', players: n, seed: 70 + n, settings, patience: 10,
      inspect: ({ room, phase }) => {
        const g = room.game as any;
        if (phase === 'talk' && g.phaseSeq !== seq) { seq = g.phaseSeq; count++; if (g.sides.length) assert.deepEqual(new Set(g.t.talkers.map((id: string) => g.sideOf(id))), new Set([0, 1])); }
        if (phase === 'reveal') most = Math.max(most, g.t.solved.size);
        for (const side of g.sides ?? []) if (new Set(side.map((id: string) => g.ctx.scores.get(id) ?? 0)).size > 1) uneven = true;
      },
    });
    assert.deepEqual(res.errors, []);
    assert.equal(count, turns);
    assert.equal(uneven, false, 'a team shares one score');
    if (g_first(settings)) assert.ok(most <= 1, 'the first answer ends the turn'); else assert.ok(most > 1);
  });
}
function g_first(s: any) { return s.ends === 'first' || (s.talkers === 'teams' && s.ends !== 'all'); }
