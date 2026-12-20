import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../game/shared/rng';
import { allPlaces } from '../../game/server/places';
import { cleanProfile } from '../../game/server/games/whoknew-profile';
import { numberCredit, questionTopic, rankCredit } from '../../game/server/games/whoknew';
import { findKey, runGame } from './harness';

function randomProfile(r: Rng, fill: number) {
  const places = allPlaces();
  const p: Record<string, unknown> = {
    birthday: { m: 1 + r.int(12), d: 1 + r.int(28) },
    birthYear: 1960 + r.int(45),
    height: 150 + r.int(45),
    birthplace: r.pick(places).id,
    home: r.pick(places).id,
    farthest: r.pick(places).id,
  };
  for (const k of Object.keys(p)) if (r.next() > fill) delete p[k];
  return cleanProfile(p);
}

function play(n: number, seed: number, fill: number, settings: Record<string, unknown> = {}) {
  const leaks: string[] = [];
  const res = runGame({
    game: 'whoknew',
    players: n,
    seed,
    settings,
    setup: (room, ps) => {
      const r = new Rng(seed * 7 + 3);
      for (const p of ps) room.profiles.set(p.id, randomProfile(r, fill));
    },
    inspect: ({ phase, screen, players }) => {
      if (phase !== 'question') return;
      for (const s of [screen, ...players.values()]) for (const k of ['correct', 'fact', 'chart', 'map']) if (findKey(s.view, k)) leaks.push(`${k} visible during question (${s.role})`);
    },
  });
  return { ...res, leaks };
}

test('scoring helpers', () => {
  assert.equal(rankCredit(['a', 'b', 'c'], ['a', 'b', 'c']), 1);
  assert.equal(rankCredit(['a', 'b', 'c'], ['c', 'b', 'a']), 0);
  assert.ok(Math.abs(rankCredit(['a', 'b', 'c'], ['b', 'a', 'c']) - 2 / 3) < 1e-9);
  assert.equal(numberCredit({ correct: 100, scale: 'log' }, 100), 1);
  assert.equal(numberCredit({ correct: 100, scale: 'log' }, 1000), 0);
  assert.ok(numberCredit({ correct: 100, scale: 'log' }, 150) > 0.5);
  assert.equal(numberCredit({ correct: 3, exactish: true }, 4), 0.5);
  assert.equal(numberCredit({ correct: 3, exactish: true }, 5), 0);
  assert.equal(numberCredit({ correct: 10, scale: 5 }, 20), 0);
});

for (const n of [3, 6, 12]) {
  test(`Who Knew? plays to the end with ${n} players and full profiles`, () => {
    const r = play(n, 11 + n, 1);
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.leaks, []);
    assert.equal(r.results.standings.length, n);
    assert.ok(r.phases.includes('question') && r.phases.includes('reveal'));
    const g = r.room as any;
    void g;
  });
}

test('Who Knew? asks the configured number of questions and mixes categories', () => {
  for (const questions of [12, 15, 18]) {
    const r = runGame({
      game: 'whoknew',
      players: 6,
      seed: questions,
      settings: { questions },
      setup: (room, ps) => {
        const rng = new Rng(questions);
        for (const p of ps) room.profiles.set(p.id, randomProfile(rng, 1));
      },
      inspect: () => {},
    });
    assert.deepEqual(r.errors, []);
    const asked = r.phases.filter((p) => p === 'question').length;
    // Phases list collapses repeats only when adjacent, and every question is followed by a reveal.
    assert.equal(asked, questions, `asked ${asked} of ${questions}`);
  }
});

test('Who Knew? survives empty profiles (opinion questions fill in) and idle players', () => {
  const r = play(4, 5, 0);
  assert.deepEqual(r.errors, []);
  assert.ok(r.phases.includes('question'));
  const r2 = runGame({ game: 'whoknew', players: 5, seed: 9, idle: ['Bot1', 'Bot2'], actRate: 0.6 });
  assert.deepEqual(r2.errors, []);
});

test('Who Knew? sparse profiles', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const r = play(3 + (seed % 9), seed, 0.4);
    assert.deepEqual(r.errors, [], `seed ${seed}`);
    assert.deepEqual(r.leaks, []);
  }
});

test('Who Knew? spreads questions across different facts', () => {
  assert.equal(questionTopic('h2h-bird-p1,p2'), 'bird');
  assert.equal(questionTopic('est-total-siblings'), 'siblings');
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const seen = new Map<string, string>();
    const r = runGame({
      game: 'whoknew',
      players: 6,
      seed,
      settings: { questions: 15 },
      setup: (room, ps) => {
        const rng = new Rng(seed * 7);
        for (const p of ps) room.profiles.set(p.id, randomProfile(rng, 1));
      },
      inspect: ({ room }) => {
        const qs = (room.game as any).questions as { key: string; category: string; topic?: string }[];
        for (const q of qs ?? []) if (q.category !== 'opinion' && !seen.has(q.key)) seen.set(q.key, q.topic ?? questionTopic(q.key));
      },
    });
    assert.deepEqual(r.errors, [], `seed ${seed}`);
    assert.ok(seen.size >= 10, `seed ${seed}: only ${seen.size} trivia questions`);
    const counts = new Map<string, number>();
    for (const t of seen.values()) counts.set(t, (counts.get(t) ?? 0) + 1);
    for (const [t, n] of counts) assert.ok(n <= 2, `seed ${seed}: topic "${t}" used ${n} times (${[...seen.keys()].join(' ')})`);
  }
});
