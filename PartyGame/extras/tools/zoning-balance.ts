import type { Zoning } from '../../game/server/games/zoning';
import { runGame } from '../test/harness';

for (const players of [4, 6, 8]) {
  for (const seed of [1, 2, 3]) {
    const auctions = new WeakSet<object>();
    let fights = 0;
    let challengerWins = 0;
    let goals = 0;
    const run = runGame({ game: 'zoning', players, seed, inspect: ({ room, phase }) => {
      const game = room.game as Zoning;
      if (phase === 'reveal') goals = game.goalResults.filter(goal => goal.met).length;
      const auction = game.auction;
      if (!auction?.winner || auctions.has(auction)) return;
      auctions.add(auction);
      fights++;
      if (auction.winner === auction.challenger) challengerWins++;
    } });
    if (run.errors.length) throw new Error(run.errors.join('\n'));
    const cash = run.results.standings.map(player => run.results.stats?.[player.id]?.find(row => row.label === 'Final cash')?.value).join(', ');
    console.log(`${players} players, seed ${seed} · ${fights} bids (${challengerWins} challengers won) · ${goals}/${players} goals · Cash ${cash}`);
  }
}
