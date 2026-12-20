import assert from 'node:assert/strict';
import { test } from 'node:test';
import { artistScore, autoRounds } from '../../game/server/games/barelydrawn';
import { PROMPTS } from '../../game/server/games/barelydrawn-prompts';
import { LOOKALIKES } from '../../game/server/games/barelydrawn-lookalikes';
import { matchesAnswer } from '../../game/shared/text';
import { Pads } from '../../game/server/framework/pads';
import { findKey, runGame } from './harness';

test('retrying a saved line keeps its original position and ink charge', () => {
  const pads = new Pads(() => {});
  const pad = pads.create('artist', { inkMax: 100 });
  const first = { c: 0, w: 1, p: [20, 60, 100, 60] };
  const second = { c: 1, w: 1, p: [20, 90, 100, 90] };
  const saved = pads.saveStroke('artist', pad, first, 'line-one');
  pads.saveStroke('artist', pad, second, 'line-two');
  pads.lock(pad);
  const final = structuredClone(pads.get(pad));
  assert.deepEqual(pads.saveStroke('artist', pad, first, 'line-one'), saved);
  assert.deepEqual(pads.get(pad), final);
  assert.deepEqual(final?.strokes, [first, second]);
  assert.throws(() => pads.saveStroke('artist', pad, first, 'line-three'), /already submitted/);
  assert.throws(() => pads.saveStroke('another player', pad, first, 'line-one'), /not yours/);
});

test('artist score formula', () => {
  assert.equal(artistScore(200, 1, 1), 200);
  assert.equal(artistScore(200, 1, 0), 80);
  assert.equal(artistScore(100, 0.5, 0.5), 35);
  assert.equal(artistScore(150, 0, 1), 0);
  assert.equal(autoRounds('classic', 4), 3);
  assert.equal(autoRounds('live', 10), 2);
});

test('every prompt has a lookalike decoy that is not one of its own answers', () => {
  for (const p of PROMPTS) {
    const l = LOOKALIKES[p.key];
    assert.ok(l?.length, `no lookalike for ${p.key}`);
    for (const d of l) assert.ok(!matchesAnswer(d, [p.text, ...p.aliases]), `${d} would count as ${p.key}`);
  }
});

test('prompt list is sane and answers match themselves', () => {
  const keys = new Set<string>();
  for (const p of PROMPTS) {
    assert.ok(!keys.has(p.key), `duplicate ${p.key}`);
    keys.add(p.key);
    assert.ok([100, 150, 200].includes(p.value));
    assert.ok(matchesAnswer(p.text, [p.text, ...p.aliases]), p.text);
    assert.ok(matchesAnswer(`the ${p.text}`.toUpperCase(), [p.text, ...p.aliases]), p.text);
  }
  for (const v of [100, 150, 200]) assert.ok(PROMPTS.filter((p) => p.value === v && !p.mature).length >= 40, `tier ${v}`);
  assert.ok(matchesAnswer('kitty', ['cat']) === false);
  assert.ok(matchesAnswer('umbrela', ['umbrella']));
  assert.ok(matchesAnswer('two snails', ['snail', 'slug']));
});

function play(mode: string, n: number, seed: number, extra: Record<string, unknown> = {}) {
  const leaks: string[] = [];
  const res = runGame({
    game: 'barelydrawn',
    players: n,
    seed,
    settings: { mode, ...extra },
    inspect: ({ phase, room, screen, players }) => {
      const g = room.game as any;
      // The prompt is secret until the reveal: only the artist's own phone may see it.
      if (['guess', 'liveDraw', 'liveGuess', 'lineup', 'draw', 'pick', 'livePick'].includes(phase)) {
        if (findKey(screen.view, 'prompt')) leaks.push(`screen sees prompt in ${phase}`);
        for (const [pid, s] of players) {
          const isArtist = g.cur?.artist === pid || (g.mode === 'live' && g.group?.includes(pid)) || phase === 'draw' || phase === 'pick' || (phase === 'livePick' && g.liveArtist === pid);
          if (!isArtist && findKey(s.view, 'prompt')) leaks.push(`${pid} sees prompt in ${phase}`);
          if (phase === 'lineup' && JSON.stringify(s.view).includes(g.entries.find((e: any) => e.artist !== pid)?.pad ?? '@@')) {
            /* pads are fine to see */
          }
        }
      }
    },
  });
  return { ...res, leaks };
}

for (const mode of ['classic', 'match', 'live']) {
  for (const n of [3, 6, 12]) {
    test(`Barely Drawn ${mode} with ${n} players`, () => {
      const r = play(mode, n, n * 3 + mode.length);
      assert.deepEqual(r.errors, []);
      assert.deepEqual(r.leaks, []);
      assert.equal(r.results.standings.length, n);
      const total = r.results.standings.reduce((s: number, x: any) => s + x.score, 0);
      assert.ok(total > 0, 'somebody scored');
    });
  }
}

test('Barely Drawn handles idle players and partial activity', () => {
  for (const mode of ['classic', 'match', 'live']) {
    const r = runGame({ game: 'barelydrawn', players: 5, seed: 4, settings: { mode, rounds: 1 }, idle: ['Bot2'], actRate: 0.5 });
    assert.deepEqual(r.errors, [], mode);
  }
});

test('Barely Drawn board style and two live artists (big rooms)', () => {
  for (const n of [4, 9, 16]) {
    const board = play('match', n, n, { matchStyle: 'board', rounds: 1 });
    assert.deepEqual(board.errors, [], `board ${n}`);
    assert.deepEqual(board.leaks, []);
    assert.ok(board.results.standings.reduce((s: number, x: any) => s + x.score, 0) > 0, 'board scores');
    const live = play('live', n, n + 1, { rounds: 1 });
    assert.deepEqual(live.errors, [], `live ${n}`);
    assert.deepEqual(live.leaks, [], `live leaks ${n}`);
    assert.ok(live.results.standings.reduce((s: number, x: any) => s + x.score, 0) > 0, 'live scores');
  }
  const none = runGame({ game: 'barelydrawn', players: 5, seed: 2, settings: { mode: 'match', decoys: 0, rounds: 1 } });
  assert.deepEqual(none.errors, []);
});
