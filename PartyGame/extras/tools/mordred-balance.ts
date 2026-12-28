// Minions of Mordred: who wins, by group size and how hard the maps are. Whole games on the real server code, played by smart bots.
//   npx tsx extras/tools/mordred-balance.ts [games per number] [only this many players]
// Each cell is two numbers: heroes who work out the liars quickly, then heroes who are slow about it. Auto is what the game does unless
// the host says otherwise. The bots argue by numbers, not by reading faces, so this compares settings rather than forecasting a real
// night. For that, `npm run playtest:report` adds up the logs of real games.
import { Mordred } from '../../game/server/games/mordred';
import { LEVELS } from '../../game/shared/mordred-maps';
import { FOG } from '../../game/shared/mordred-rules';
import { runGame } from '../test/harness';

const games = Number(process.argv[2]) || 150;
console.log(`How often the heroes win: quick heroes / slow heroes, ${games} games each. Scouts wrong ${Math.round(FOG * 100)}%.`);
for (let n = Number(process.argv[3]) || 5; n <= (Number(process.argv[3]) || 11); n++) {
  const cells: string[] = [];
  let extra = '', errors = 0;
  for (const level of [0, ...LEVELS]) {
    const pair: number[] = [], thirds = new Map<number, number[]>();
    let quests = 0, hit = 0, votes = 0;
    for (const wits of [1, 0.2]) {
      Mordred.wits = wits;
      let good = 0;
      for (let i = 0; i < games; i++) {
        let g: any;
        const r = runGame({ game: 'mordred', players: n, seed: n * 1000 + i, settings: { level }, setup: (room) => { room.global.botSkill = 'smart'; }, inspect: ({ room }) => { g = room.game ?? g; } });
        errors += r.errors.length;
        if (g.winner === 'good') good++;
        quests += g.outcomes.length;
        votes += g.history.length;
        hit += g.history.filter((b: any) => b.hit).length;
        const third = g.rode[2].level;
        thirds.set(third, [...(thirds.get(third) ?? []), g.outcomes[2] ? 1 : 0]);
      }
      pair.push(Math.round((100 * good) / games));
    }
    cells.push(`${level || 'auto'} ${pair.map((p) => String(p).padStart(3) + '%').join(' /')}`);
    if (!level) extra = `auto: quests ${(quests / games / 2).toFixed(1)}  votes ${(votes / games / 2).toFixed(1)}  into a trap ${Math.round((100 * hit) / votes)}%  third quest ${[...thirds].sort(([a], [b]) => a - b).map(([l, won]) => `${l}: won ${won.filter(Boolean).length} of ${won.length}`).join(', ')}`;
  }
  console.log(`${String(n).padStart(2)} players  ${cells.join('    ')}   | ${extra}${errors ? `  ERRORS ${errors}` : ''}`);
}
