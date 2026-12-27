import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runGame } from './harness';

// Every game (except Plot Hand, which has its own story stats) gives each player stat rows at the end.
for (const game of ['barelydrawn', 'botched', 'chain', 'kingskill', 'silentwitness', 'sketchyalibi', 'zoning', 'whoknew', 'mordred'] as const) {
  for (const players of game === 'whoknew' ? [2, 4] : game === 'silentwitness' || game === 'mordred' ? [5] : [4]) {
    test(`${game} (${players}p) finishes with per-player stats`, () => {
      const res = runGame({ game, players, seed: 7 });
      assert.deepEqual(res.errors, []);
      const stats = (res.results as any)?.stats;
      assert.ok(stats, 'stats present');
      assert.equal(Object.keys(stats).length, players);
      for (const rows of Object.values(stats) as any[]) {
        assert.ok(rows.length >= 2, 'at least two rows');
        assert.ok(rows.some((r: any) => typeof r.value === 'number'), 'a numeric headline row');
        for (const r of rows) assert.ok(r.label && r.value !== undefined && r.value !== '' && !String(r.value).includes('undefined') && !String(r.value).includes('NaN'), `${r.label}=${r.value}`);
      }
    });
  }
}
