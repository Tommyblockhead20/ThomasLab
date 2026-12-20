import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../game/shared/rng';
import { planCase, voteResult } from '../../game/server/games/sketchyalibi';
import { findKey, runGame } from './harness';

test('case plan: evidence always fits the murderer and never singles anyone out', () => {
  const rng = new Rng(11);
  for (let n = 4; n <= 12; n++) {
    for (let t = 0; t < 150; t++) {
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      const murderer = rng.pick(ids);
      const { cast, evidence, decoy } = planCase(ids, murderer, rng);
      assert.equal(new Set([...cast.values()].map((c) => c.key)).size, n, 'unique characters');
      const m = cast.get(murderer)!;
      const [a, b] = evidence;
      assert.notEqual(a, b);
      assert.ok(m.tags.includes(a) && m.tags.includes(b), 'evidence is true of the murderer');
      const withA = ids.filter((id) => cast.get(id)!.tags.includes(a));
      const withBoth = withA.filter((id) => cast.get(id)!.tags.includes(b));
      assert.ok(withA.length >= 2, `n=${n}: clue 1 names only one player`);
      assert.ok(withBoth.length >= 2, `n=${n}: both clues together name only one player`);
      if (decoy) {
        assert.ok(!m.tags.includes(decoy), 'decoy is false for the murderer');
        assert.ok(ids.filter((id) => id !== murderer && cast.get(id)!.tags.includes(decoy)).length >= 2);
      }
    }
  }
});

test('vote result: plurality and ties', () => {
  assert.deepEqual(voteResult(['a', 'b', 'a']), { top: 'a', tied: [] });
  const t = voteResult(['a', 'b']);
  assert.equal(t.top, null);
  assert.deepEqual(t.tied.sort(), ['a', 'b']);
  assert.deepEqual(voteResult([]), { top: null, tied: [] });
});

function play(n: number, seed: number, settings: Record<string, unknown> = {}, extra: { idle?: string[]; actRate?: number; rating?: 'family' | 'mature' } = {}) {
  const leaks: string[] = [];
  const murderers: string[] = [];
  const res = runGame({
    game: 'sketchyalibi',
    players: n,
    seed,
    settings,
    rating: extra.rating,
    idle: extra.idle,
    actRate: extra.actRate,
    inspect: ({ phase, room, screen, players }) => {
      const g = room.game as any;
      const c = g.cur;
      if (!c) return;
      if (murderers[murderers.length - 1] !== c.murderer) murderers.push(c.murderer);
      const early = ['briefing', 'draw1'].includes(phase);
      const sv = screen.view as any;
      // The TV never knows the murderer before the case verdict, nor the event before the reveal.
      if (phase !== 'caseVerdict' && findKey(sv, 'murderer')) leaks.push(`screen knows the murderer in ${phase}`);
      if (early && (sv.event || sv.crime)) leaks.push(`screen shows the event in ${phase}`);
      for (const [pid, s] of players) {
        const v = s.view as any;
        if (!v || v.phase !== phase) continue;
        const isM = pid === c.murderer;
        if (isM && early && v.event) leaks.push(`murderer sees the event in ${phase}`);
        if (!isM && (findKey(v, 'hint') || findKey(v, 'decoy') || findKey(v, 'real'))) leaks.push(`innocent ${pid} sees murderer-only data in ${phase}`);
        if (!isM && v.murderer) leaks.push(`innocent ${pid} told they are the murderer`);
        // Nobody else's role ever reaches a phone.
        if (findKey(v, 'cast') || findKey(v, 'votes')) leaks.push(`${pid} sees cast/votes in ${phase}`);
      }
    },
  });
  return { ...res, leaks, murderers };
}

for (const n of [4, 7, 12]) {
  test(`Sketchy Alibi with ${n} players`, () => {
    for (const seed of [1, 2, 3]) {
      const r = play(n, n * 100 + seed);
      assert.deepEqual(r.errors, []);
      assert.deepEqual(r.leaks, []);
      assert.equal(r.results.standings.length, n);
      for (const p of ['briefing', 'draw1', 'reveal', 'defense', 'evidence1', 'draw2', 'gallery', 'evidence2', 'vote', 'voteReveal', 'caseVerdict'])
        assert.ok(r.phases.includes(p), `missing ${p}`);
      assert.equal(r.murderers.length, 2, 'two mysteries by default');
      assert.notEqual(r.murderers[0], r.murderers[1], 'a new murderer each case');
    }
  });
}

test('Sketchy Alibi reaches a runoff, a catch and an escape across seeds', () => {
  const seen = new Set<string>();
  const outcomes = new Set<string>();
  for (let seed = 1; seed <= 30; seed++) {
    const r = play(6, seed, { cases: 1 }, { rating: seed % 2 ? 'family' : 'mature' });
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.leaks, []);
    r.phases.forEach((p) => seen.add(p));
    outcomes.add(r.results.verdict?.includes('caught') ? 'caught' : 'escaped');
  }
  assert.ok(seen.has('runoff'), 'never reached a runoff');
  assert.deepEqual([...outcomes].sort(), ['caught', 'escaped']);
});

test('Sketchy Alibi options: tampering, hint levels, three cases, idle players', () => {
  const a = play(8, 9, { tamper: true, hint: 'pair', cases: 3 });
  assert.deepEqual(a.errors, []);
  assert.deepEqual(a.leaks, []);
  assert.ok(a.phases.includes('lab'), 'tampering adds the lab phase');
  assert.equal(a.murderers.length, 3);
  const b = play(5, 10, { hint: 'none', cases: 1 });
  assert.deepEqual(b.errors, []);
  assert.ok(!b.phases.includes('lab'), 'no lab phase when tampering is off');
  const c = play(9, 11, {}, { idle: ['Bot3', 'Bot7'], actRate: 0.6 });
  assert.deepEqual(c.errors, []);
  assert.deepEqual(c.leaks, []);
});
