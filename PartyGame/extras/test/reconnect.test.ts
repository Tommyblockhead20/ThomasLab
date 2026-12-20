// Phones dropping out and coming back, plus a late joiner, in every game.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAMES } from '../../game/shared/games';
import { runGame } from './harness';

// Seektopia uses a continuously running clock. Its live phone reconnect and round flow are
// covered by extras/tools/seektopia-browser.ts and its clock-driven rules tests.
for (const g of GAMES.filter(g => g.id !== 'seektopia'))
  for (const n of [Math.max(g.players[0], 4), 8])
    test(`${g.id}: ${n} players with dropouts and a late joiner`, () => {
      for (const seed of [1, 2]) {
        const r = runGame({ game: g.id, players: n, seed, churn: true, maxSteps: 6000 });
        assert.deepEqual(r.errors, [], `${g.id} seed ${seed}`);
        const late = [...r.room.players.values()].find((p) => p.name === 'Latecomer');
        if (late) assert.equal(late.inGame, false, 'late joiner waits for the next game');
      }
    });
