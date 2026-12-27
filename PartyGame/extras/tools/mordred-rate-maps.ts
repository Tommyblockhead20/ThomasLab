// Minions of Mordred: how often Good wins on each map, the whole game ridden on that one. This is what the maps are sorted by.
//   JOBS="7|Barrel;7|Barrel + old snare" OUT=rates.jsonl [PART=0/8] [G=100] npx tsx extras/tools/mordred-rate-maps.ts
// G games for each of four kinds of Minion: laying traps as early as they can or spreading them out, bold or careful. Add SEED for games it hasn't played before.
import { appendFileSync } from 'node:fs';
import { exits } from '../../game/shared/mordred-rules';
import { named, type Shape } from '../../game/shared/mordred-maps';
import { Mordred } from '../../game/server/games/mordred';
import { runGame } from '../test/harness';

const E = process.env, [part, of] = (E.PART ?? '0/1').split('/').map(Number), G = Number(E.G ?? 100), seed0 = Number(E.SEED ?? 0), P = Mordred.prototype as any;
let shape: Shape, spread = false;
P.pickMap = function () { this.next = { shape, level: 50, why: 'host' }; };
const left = (at: number): number => { const on = exits(shape, at); return on.length ? 1 + Math.max(...on.map(left)) : 0; };
const deed = P.botDeed;
P.botDeed = function (id: string, r: unknown) {
  const q = this.q, supply = q.supply.get(id);
  // Spreading them out: one waiting ahead is enough until the last stop.
  const wait = spread && supply > 0 && this.ways.some((n: number) => q.traps.has(n)) && left(q.at) > 1;
  if (wait) q.supply.set(id, 0);
  try { return deed.call(this, id, r); } finally { if (wait) q.supply.set(id, supply); }
};
const jobs = E.JOBS!.split(';').map((x) => { const [n, m] = x.split('|'); return { n: Number(n), m }; }).sort((a, b) => b.n - a.n);
jobs.forEach(({ n, m }, k) => {
  if (k % of !== part) return;
  shape = named(m);
  const out: number[] = [];
  let errors = 0;
  for (spread of [false, true]) for (const nerve of [0.7, 0.4]) {
    Mordred.nerve = nerve;
    let good = 0;
    for (let i = 0; i < G; i++) {
      let g: any;
      const r = runGame({ game: 'mordred', players: n, seed: seed0 + n * 100000 + i, setup: (room) => { room.global.botSkill = 'smart'; }, inspect: ({ room }) => { g = room.game ?? g; } });
      errors += r.errors.length;
      if (g.winner === 'good') good++;
    }
    out.push((100 * good) / G);
  }
  appendFileSync(E.OUT!, JSON.stringify({ n, map: m, early: (out[0] + out[1]) / 2, spread: (out[2] + out[3]) / 2, games: 4 * G, errors }) + '\n');
});
