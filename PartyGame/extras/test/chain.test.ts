import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../game/shared/rng';
import { CATEGORIES } from '../../game/server/games/chain-content';
import { TEAM_TABLE, buildLineup, evilCount, huntResult, routeChains } from '../../game/server/games/chain';
import { findKey, runGame } from './harness';

test('team table and evil count', () => {
  for (const [n, [good, evil]] of Object.entries(TEAM_TABLE)) {
    assert.equal(good + evil, Number(n));
    assert.equal(evilCount(Number(n)), evil);
  }
  // Adjustments stay a strict minority and never reach zero.
  for (let n = 5; n <= 12; n++)
    for (const adj of [-1, 0, 1]) {
      const e = evilCount(n, adj);
      assert.ok(e >= 1 && e * 2 < n, `n=${n} adj=${adj} e=${e}`);
    }
});

test('routing: equal work, no repeats, at least one clean and one corrupted chain', () => {
  const rng = new Rng(7);
  for (let n = 5; n <= 12; n++) {
    for (const stages of [3, 4, 5]) {
      for (let trial = 0; trial < 30; trial++) {
        const e = evilCount(n);
        const evilIdx = new Set(rng.sample([...Array(n).keys()], e));
        const evil = [...Array(n).keys()].map((i) => evilIdx.has(i));
        if (stages > n - e) continue; // the game caps chain length at the good-team size
        const { route } = routeChains(n, stages, evil, rng);
        assert.equal(route.length, n);
        for (let c = 0; c < n; c++) {
          assert.equal(route[c][0], c, 'owner draws first');
          assert.equal(new Set(route[c]).size, route[c].length, 'no player twice in a chain');
        }
        for (let s = 0; s < route[0].length; s++) assert.equal(new Set(route.map((r) => r[s])).size, n, 'each stage is a permutation');
        const clean = route.filter((r) => r.every((p) => !evil[p])).length;
        assert.ok(clean >= 1, `n=${n} stages=${stages}: no clean chain`);
        assert.ok(clean < n, `n=${n}: no corrupted chain`);
      }
    }
  }
});

test('lineup: only the real suspect matches every dealt clue; frame differs in exactly two', () => {
  const rng = new Rng(3);
  for (let t = 0; t < 200; t++) {
    const cats = rng.sample(CATEGORIES, 4 + rng.int(3));
    const covered = rng.sample(cats, Math.min(cats.length, 3 + rng.int(3))).map((c) => c.key);
    const { suspects, culprit, frame } = buildLineup(cats, covered, rng);
    assert.equal(suspects.length, 8);
    assert.equal(new Set(suspects.map((s) => s.name)).size, 8);
    const real = suspects[culprit].attrs;
    const diff = (a: Record<string, string>) => covered.filter((k) => a[k] !== real[k]).length;
    assert.equal(diff(suspects[frame].attrs), Math.min(2, covered.length));
    suspects.forEach((s, i) => {
      if (i !== culprit) assert.ok(diff(s.attrs) >= Math.min(2, covered.length), `suspect ${i} too close`);
    });
  }
});

test('hunt result: clear winners, boundary ties, short lists', () => {
  assert.deepEqual(huntResult([['a', 'b'], ['a', 'b'], ['a', 'c']], 2), { accused: ['a', 'b'], tied: [], slots: 0 });
  const tie = huntResult([['a', 'b'], ['a', 'c']], 2);
  assert.deepEqual(tie.accused, ['a']);
  assert.deepEqual(tie.tied.sort(), ['b', 'c']);
  assert.equal(tie.slots, 1);
  assert.deepEqual(huntResult([['a']], 2), { accused: ['a'], tied: [], slots: 0 });
});

function play(n: number, seed: number, settings: Record<string, unknown> = {}, extra: { idle?: string[]; actRate?: number; rating?: 'family' | 'mature' } = {}) {
  const leaks: string[] = [];
  let roles: Map<string, string> | null = null;
  const res = runGame({
    game: 'chain',
    players: n,
    seed,
    settings,
    rating: extra.rating,
    idle: extra.idle,
    actRate: extra.actRate,
    inspect: ({ phase, room, screen, players }) => {
      const g = room.game as any;
      roles ??= g.roles;
      // The TV never learns the evil team before the verdict, nor the culprit before the reveal.
      if (phase !== 'verdict' && (findKey(screen.view, 'evil') || findKey(screen.view, 'murderer') || findKey(screen.view, 'secret'))) leaks.push(`screen leaks team in ${phase}`);
      if (['intro', 'roles', 'link', 'accuse'].includes(phase) && findKey(screen.view, 'culprit')) leaks.push(`screen leaks culprit in ${phase}`);
      for (const [pid, s] of players) {
        const good = g.roles.get(pid) === 'detective';
        if (good && (findKey(s.view, 'secret') || findKey(s.view, 'culprit') || findKey(s.view, 'team'))) leaks.push(`good ${pid} sees secrets in ${phase}`);
        if (!good && settings.evilKnowsTeam === false && (s.view as any)?.secret?.team) leaks.push(`evil ${pid} sees team with evilKnowsTeam off`);
        // During links you only see the link handed to you, never the chain's owner or other links.
        if (phase === 'link' && (findKey(s.view, 'chains') || findKey(s.view, 'links'))) leaks.push(`${pid} sees chains during links`);
      }
    },
  });
  return { ...res, leaks, roles: roles! };
}

for (const n of [5, 8, 12]) {
  test(`Chain of Custody with ${n} players`, () => {
    for (const seed of [1, 2, 3]) {
      const r = play(n, n * 10 + seed);
      assert.deepEqual(r.errors, []);
      assert.deepEqual(r.leaks, []);
      assert.equal(r.results.standings.length, n);
      const counts = { murderer: 0, accomplice: 0, detective: 0 } as Record<string, number>;
      for (const role of r.roles.values()) counts[role]++;
      assert.equal(counts.murderer, 1);
      assert.equal(counts.murderer + counts.accomplice, TEAM_TABLE[n][1]);
      assert.ok(r.phases.includes('link') && r.phases.includes('accuse') && r.phases.includes('verdict'));
    }
  });
}

test('Chain of Custody reaches the hunt (and runoff path) across seeds', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 25; seed++) {
    const r = play(7, seed, {}, { rating: seed % 2 ? 'family' : 'mature' });
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.leaks, []);
    r.phases.forEach((p) => seen.add(p));
  }
  for (const p of ['accuseReveal', 'review', 'debate', 'hunt', 'huntReveal']) assert.ok(seen.has(p), `never reached ${p}`);
});

test('Chain of Custody options: drawings only, no second chance, hidden team, idle players', () => {
  const a = play(6, 4, { stages: 5, evilKnowsTeam: false, evilSeesProfiles: false });
  assert.deepEqual(a.errors, []);
  assert.deepEqual(a.leaks, []);
  const b = play(6, 5, { secondChance: false, discussion: false });
  assert.deepEqual(b.errors, []);
  assert.ok(!b.phases.includes('hunt'));
  const c = play(8, 6, {}, { idle: ['Bot2', 'Bot5'], actRate: 0.6 });
  assert.deepEqual(c.errors, []);
  assert.deepEqual(c.leaks, []);
});
