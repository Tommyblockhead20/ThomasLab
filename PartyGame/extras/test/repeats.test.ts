import test from 'node:test';
import assert from 'node:assert/strict';
import { runGame } from './harness';
import { seen } from '../../game/server/seen';
import { CRIMES } from '../../game/server/games/chain-content';
import { SECOND_PROMPTS } from '../../game/server/games/alibi-content';

/** What each of several games used, by history key. `keep`: one group all night. Otherwise strangers on the same computer. */
function nights(game: 'chain' | 'sketchyalibi' | 'barelydrawn', key: string, players: number, games: number, keep: boolean) {
  seen.load();
  let used = new Map<string, Set<string>>();
  const out: string[][] = [];
  for (let g = 0; g < games; g++) {
    if (!keep) used = new Map();
    const before = new Set(used.get(key) ?? []);
    const r = runGame({ game, players, seed: 900 + g, setup: (room) => { room.used = used; } });
    assert.deepEqual(r.errors, []);
    out.push([...used.get(key)!].filter((x) => !before.has(x)));
  }
  seen.load();
  return out;
}

for (const keep of [true, false]) {
  const who = keep ? 'the same group' : 'new groups on one computer';
  test(`${who}: crimes, second drawings and drawing topics don't come up twice`, () => {
    const crimes = nights('chain', 'chain', 5, 8, keep).flat();
    assert.ok(crimes.length >= 8);
    assert.equal(new Set(crimes).size, crimes.length);
    const second = nights('sketchyalibi', 'sketchyalibi-second', 4, 6, keep).flat();
    assert.ok(second.length >= 6);
    assert.equal(new Set(second).size, second.length);
    const topics = nights('barelydrawn', 'barelydrawn', 4, 3, keep).flat().filter((x) => x.startsWith('set:'));
    assert.ok(topics.length >= 20);
    assert.equal(new Set(topics).size, topics.length);
  });
}

test('once a group has had every crime, they start over', () => {
  seen.load();
  const used = new Map([['chain', new Set([...CRIMES.family, ...CRIMES.mature])], ['sketchyalibi-second', new Set(SECOND_PROMPTS)]]);
  for (const game of ['chain', 'sketchyalibi'] as const) {
    const r = runGame({ game, players: 5, seed: 5, setup: (room) => { room.used = used; } });
    assert.deepEqual(r.errors, []);
  }
  seen.load();
});

test('the freshest are the ones never used, then the longest ago', () => {
  seen.load();
  seen.add('t', ['a', 'b', 'c']);
  assert.deepEqual(seen.freshest('t', ['a', 'b', 'c', 'd'], (x) => x), ['d']);
  seen.add('t', ['a']);
  assert.deepEqual(seen.freshest('t', ['a', 'b', 'c'], (x) => x), ['b']);
  assert.deepEqual(seen.freshest('t', [] as string[], (x) => x), []);
  seen.load();
});
