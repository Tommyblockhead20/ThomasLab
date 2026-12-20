import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../game/shared/rng';
import { makeSuspects, pickEvidence, type Evidence } from '../../game/server/games/silentwitness';
import { CAT_KEYS } from '../../game/server/games/witness-content';
import { findKey, runGame } from './harness';

test('suspects: unique, murderer never alone on a trait, decoy differs in 2–3 traits', () => {
  const rng = new Rng(5);
  for (let n = 5; n <= 12; n++) {
    for (let t = 0; t < 100; t++) {
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      const [murderer, decoy] = rng.sample(ids, 2);
      const s = makeSuspects(ids, murderer, decoy, rng);
      assert.equal(s.size, n);
      assert.equal(new Set([...s.values()].map((x) => CAT_KEYS.map((c) => x[c]).join())).size, n, 'unique');
      const m = s.get(murderer)!;
      const d = s.get(decoy)!;
      const diff = CAT_KEYS.filter((c) => m[c] !== d[c]).length;
      assert.ok(diff >= 2 && diff <= 3, `decoy differs in ${diff}`);
      for (const c of CAT_KEYS) assert.ok(ids.some((id) => id !== murderer && s.get(id)![c] === m[c]), `n=${n}: murderer alone on ${c}`);
    }
  }
});

test('evidence never describes the murderer, never repeats, avoids the decoy', () => {
  const rng = new Rng(9);
  for (let t = 0; t < 300; t++) {
    const n = 5 + rng.int(8);
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    const [murderer, decoy] = rng.sample(ids, 2);
    const s = makeSuspects(ids, murderer, decoy, rng);
    const used: Evidence[] = [];
    for (let r = 0; r < 4; r++) {
      const e = pickEvidence(s, murderer, decoy, used, rng);
      assert.ok(e);
      assert.notEqual(s.get(murderer)![e.cat], e.value, 'evidence matches the murderer');
      if (s.get(decoy)![e.cat] === e.value) {
        // Allowed only once every safer clue is used up.
        const safeLeft = CAT_KEYS.some((c) =>
          [...new Set([...s.values()].map((x) => x[c]))].some((v) => v !== s.get(murderer)![c] && v !== s.get(decoy)![c] && !used.some((u) => u.cat === c && u.value === v)),
        );
        assert.ok(!safeLeft, 'evidence cleared the decoy while a safer clue existed');
      }
      assert.ok(ids.some((id) => s.get(id)![e.cat] === e.value), 'evidence rules out nobody');
      assert.ok(!used.some((u) => u.cat === e.cat && u.value === e.value), 'repeat');
      used.push(e);
    }
  }
});

const SECRET_KEYS = ['murderer', 'trueWitness', 'falseWitness', 'decoy', 'trueLabel', 'roles'];

function play(n: number, seed: number, settings: Record<string, unknown> = {}, extra: { idle?: string[]; actRate?: number; rating?: 'family' | 'mature' } = {}) {
  const leaks: string[] = [];
  let outcome: string | null = null;
  const res = runGame({
    game: 'silentwitness',
    players: n,
    seed,
    settings,
    rating: extra.rating,
    idle: extra.idle,
    actRate: extra.actRate,
    inspect: ({ phase, room, screen, players }) => {
      const g = room.game as any;
      if (!g?.roles) return;
      outcome = g.outcome ?? outcome;
      const sv = screen.view as any;
      if (phase !== 'verdict') for (const k of SECRET_KEYS) if (findKey(sv, k)) leaks.push(`screen shows ${k} in ${phase}`);
      // Pads on the TV are keyed by anonymous label only.
      for (const sk of sv?.sketches ?? []) if (Object.keys(sk).some((k) => g.ctx.ids().includes(k))) leaks.push('sketch keyed by player');
      for (const [pid, s] of players) {
        const v = s.view as any;
        if (!v || v.phase !== phase) continue;
        const role = g.roles.get(pid);
        if (role === 'investigator' && ('target' in v || 'frame' in v || 'label' in v)) leaks.push(`investigator ${pid} sees witness data in ${phase}`);
        if (role === 'murderer' && ('label' in v || 'target' in v || 'frame' in v)) leaks.push(`murderer sees witness data in ${phase}`);
        if (role === 'true' && 'frame' in v) leaks.push('true witness sees the frame');
        if (v.role && v.role !== role) leaks.push(`${pid} told the wrong role`);
        for (const k of SECRET_KEYS) if (findKey(v, k)) leaks.push(`${pid} sees ${k} in ${phase}`);
        // Nobody learns who owns which pad.
        if (findKey(v, 'pads')) leaks.push(`${pid} sees pad ownership`);
      }
    },
  });
  return { ...res, leaks, outcome: outcome as string | null };
}

for (const n of [5, 8, 12]) {
  test(`Silent Witness with ${n} players`, () => {
    for (const seed of [1, 2, 3]) {
      const r = play(n, n * 100 + seed);
      assert.deepEqual(r.errors, []);
      assert.deepEqual(r.leaks, []);
      assert.equal(r.results.standings.length, n);
      for (const p of ['intro', 'briefing', 'catVote', 'sketch', 'showcase', 'evidence', 'discuss', 'trust', 'trustReveal', 'accuse', 'accuseReveal', 'verdict'])
        assert.ok(r.phases.includes(p), `missing ${p}`);
      assert.equal(r.phases.filter((p) => p === 'sketch').length, 3, 'three rounds by default');
    }
  });
}

test('Silent Witness reaches every outcome across seeds; four rounds; idle players', () => {
  const outcomes = new Set<string>();
  for (let seed = 1; seed <= 60 && outcomes.size < 3; seed++) {
    const r = play(7, seed, {}, { rating: seed % 2 ? 'family' : 'mature' });
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.leaks, []);
    if (r.outcome) outcomes.add(r.outcome);
  }
  assert.deepEqual([...outcomes].sort(), ['escaped', 'found', 'solved']);
  const four = play(6, 77, { rounds: 4 });
  assert.deepEqual(four.errors, []);
  assert.equal(four.phases.filter((p) => p === 'sketch').length, 4);
  assert.ok(!four.phases.includes('catVote') || four.phases.filter((p) => p === 'catVote').length === 3, 'last category is automatic');
  const idle = play(9, 12, {}, { idle: ['Bot2', 'Bot5'], actRate: 0.5 });
  assert.deepEqual(idle.errors, []);
  assert.deepEqual(idle.leaks, []);
});
