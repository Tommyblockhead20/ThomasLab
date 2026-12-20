import { runGame } from './harness';
for (const n of [4, 6, 8]) for (const seed of [1, 2, 3]) {
  let fights = 0, chal = 0; const svc: Record<string, number> = {}; let g: any;
  runGame({ game: 'zoning', players: n, seed, inspect: ({ room, phase }) => {
    g = room.game;
    const a = g.auction; if (phase === 'auction' && a?.winner && !a._s) { a._s = 1; fights++; if (a.winner === a.challenger) chal++; }
    for (const [id, s] of g.used) for (const k of s) svc[k + id] = 1;
  } });
  const kinds: Record<string, number> = {}; for (const k of Object.keys(svc)) { const kk = k.replace(/p\d+|bot.*|[a-z0-9]{6,}$/, ''); kinds[kk] = (kinds[kk] ?? 0) + 1; }
  console.log(`n=${n} s=${seed} map=${g.board.map} fights=${fights} (chal won ${chal}) goals=${g.goalResults.filter((x: any) => x.met).length}/${n} specials=${[...g.specials.keys()].join(',')} cash=${[...g.cash.values()].sort((a: number, b: number) => b - a).join(' ')} loans=${[...g.loans.values()].reduce((a: number, b: number) => a + b, 0)}`);
}
