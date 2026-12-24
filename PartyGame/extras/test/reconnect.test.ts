// Phones dropping out and coming back, plus a late joiner, in every game.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAMES } from '../../game/shared/games';
import { runGame } from './harness';

// These games run continuously. Their phone reconnect and round flow use
// the game-specific browser smoke tests and fake-clock rules tests.
for (const g of GAMES.filter(g => g.id !== 'seektopia' && g.id !== 'factory'))
  for (const n of [Math.max(g.players[0], 4), 8])
    test(`${g.id}: ${n} players with dropouts and a late joiner`, () => {
      for (const seed of [1, 2]) {
        const r = runGame({ game: g.id, players: n, seed, churn: true, maxSteps: 6000 });
        assert.deepEqual(r.errors, [], `${g.id} seed ${seed}`);
        const late = [...r.room.players.values()].find((p) => p.name === 'Latecomer');
        if (late) assert.equal(late.inGame, false, 'late joiner waits for the next game');
      }
    });
