import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkTurn } from '../../game/shared/plothand-words';
import { Rng } from '../../game/shared/rng';
import { MINI_KINDS, makePuzzle } from '../../game/server/games/plothand-minigames';
import { sentencesOf } from '../../game/server/games/plothand';
import { runGame } from './harness';

test('turn rules: one card plus free words', () => {
  const hand = [{ word: 'walrus', pos: 'n' as const }, { word: 'sneeze', pos: 'v' as const }];
  assert.ok(checkTurn('and then the walrus', hand, null, 1).ok);
  assert.ok(checkTurn('the walruses were', hand, null, 1).ok, 'plural form');
  assert.equal(checkTurn('the walrus sneezed', hand, null, 1).ok, false, 'two cards');
  assert.ok(checkTurn('a pickle', hand, 'pickle', 1).ok, 'custom word');
});

test('every minigame accepts its own solution', () => {
  const rng = new Rng(3);
  for (let i = 0; i < 400; i++) {
    const k = MINI_KINDS[i % MINI_KINDS.length];
    const p = makePuzzle(k, rng);
    assert.ok(p.check(p.solution), `${k} rejects its solution`);
  }
});

test('unscramble accepts shorter words that fit and excludes free words', () => {
  class PlanetRng extends Rng {
    pick<T>(items: readonly T[]): T { return items.find(item => item === 'planet') ?? super.pick(items); }
  }
  const puzzle = makePuzzle('anagram', new PlanetRng(3));
  assert.equal(puzzle.solution, 'planet');
  assert.ok(puzzle.check('Plate'));
  assert.ok(puzzle.check('teal'));
  assert.equal(puzzle.check('at'), false);
  assert.equal(puzzle.check('platee'), false);
});

test('sentence ballots include single-word sentences and unfinished tails from both stories', () => {
  const first = sentencesOf({ id: 'a', title: 'First', text: 'Run. A goose escaped', lines: [{ by: 'A', chunk: 'Run.' }, { by: 'B', chunk: ' A goose escaped' }] });
  const second = sentencesOf({ id: 'b', title: 'Second', text: 'The train left', lines: [{ by: 'C', chunk: 'The train left' }] });
  assert.deepEqual([...first, ...second].map(s => s.text), ['Run.', 'A goose escaped', 'The train left']);
});

test('free play skips the vote and finishes without awarding wins', () => {
  const { errors, phases, results, room } = runGame({
    game: 'plothand',
    players: 2,
    setup: (room) => { room.trackWins = true; },
  });
  assert.deepEqual(errors, []);
  assert.ok(!phases.includes('vote'));
  assert.equal(results.headline, 'Free play complete');
  assert.deepEqual(results.standings.map(({ rank }) => rank), [0, 0]);
  assert.equal(room.wins.size, 0);
});

for (const [players, mode] of [[4, 'rotate'], [7, 'auto'], [5, 'owners'], [4, 'teams']] as const) {
  test(`plays through: ${players} players, ${mode}`, () => {
    let maxWords = 0;
    const res = runGame({
      game: 'plothand',
      players,
      seed: players * 11,
      settings: { mode, rounds: 2, pace: 'fast' },
      inspect: ({ room }) => {
        const g = room.game as any;
        for (const s of g?.stories ?? []) maxWords = Math.max(maxWords, s.text.split(/\s+/).length);
      },
    });
    assert.deepEqual(res.errors, []);
    assert.ok(res.results, 'finished');
    assert.ok(res.phases.includes('vote'));
    // The harness presses "advance" whenever a step changes nothing, which ends the long team writing
    // clock almost at once, so only pass-along modes are expected to produce long stories here.
    if (mode === 'rotate' || mode === 'owners') assert.ok(maxWords > 5, 'stories got written');
  });
}

for (const mode of ['teams', 'rotate'] as const)
  test(`two cards a turn (${mode}): what the phone allows is what the server takes`, async () => {
    const { makeRoom } = await import('./harness');
    const { room } = makeRoom(6, 4, 'plothand');
    room.host('setSettings', { mode });
    room.start();
    const g = room.game as any;
    g.advance();
    g.advance();
    const id = mode === 'teams' ? g.stories[0].turn : g.writers()[0], v = g.playerView(id), [a, b, c] = v.hand.map((x: any) => x.word);
    assert.equal(v.turnCards, 2);
    // The phone runs this same check on its own view of the game.
    assert.ok(checkTurn(`the ${a} and the ${b}`, v.hand, v.custom, v.turnCards).ok);
    assert.equal(checkTurn(`${a} ${b} ${c}`, v.hand, v.custom, v.turnCards).ok, false);
    assert.throws(() => g.action(id, 'play', { text: `${a} ${b} ${c}` }), /Up to 2/);
    g.action(id, 'play', { text: `the ${a} and the ${b}` });
    assert.equal(g.st(id).cardsPlayed, 2);
    assert.equal(g.st(id).hand.length, v.hand.length > 2 ? 8 : 0, 'both cards are spent');
    room.dispose();
  });

test('team turns count down: longer for the first, fresh for the next, and never when switched off', async () => {
  const { makeRoom } = await import('./harness');
  for (const idleSkip of [30, 0]) {
    const { room } = makeRoom(6, 4, 'plothand');
    room.host('setSettings', { mode: 'teams', idleSkip });
    room.start();
    const g = room.game as any;
    g.advance();
    g.advance();
    const s = g.stories[0], first = s.turn, next = g.playerView(first).next, left = () => g.playerView(first).turnEnds - Date.now();
    assert.ok(s.team.includes(next) && next !== first);
    if (!idleSkip) assert.equal(g.playerView(first).turnEnds, undefined);
    else assert.ok(Math.abs(left() - 45_000) < 1000, `first turn: ${left()}`);
    g.action(first, 'pass', {});
    assert.equal(s.turn, next);
    if (idleSkip) assert.ok(Math.abs(left() - 30_000) < 1000, `next turn: ${left()}`);
    room.dispose();
  }
});

test('team writing: turns alternate and text grows', async () => {
  const { makeRoom } = await import('./harness');
  const { room, players } = makeRoom(6, 4, 'plothand');
  room.host('setSettings', { mode: 'teams' });
  room.start();
  const g = room.game as any;
  g.advance(); // intro → custom
  g.advance(); // custom → write
  assert.equal(g.phase, 'write');
  const writers = new Set<string>();
  for (let i = 0; i < 60; i++)
    for (const p of players) {
      try {
        g.botAct(p.id);
      } catch {}
      for (const s of g.stories) writers.add(s.turn);
    }
  for (const s of g.stories) assert.ok(s.lines.length >= 3, 'team story grew');
  assert.ok(writers.size >= 4, 'several players got turns');
  room.dispose();
});
