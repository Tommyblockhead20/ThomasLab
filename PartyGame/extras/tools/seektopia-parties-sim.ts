// Whole Seektopia matches played by bots, at any group size: npx tsx extras/tools/seektopia-parties-sim.ts [games per setup]
// Shows how long a hide lasts and scores with one or two search parties, which PAR (seeker points) in server/games/seektopia.ts is set from.
import { defaultSettings } from '../../game/shared/games';
import { Rng } from '../../game/shared/rng';
import { Pads } from '../../game/server/framework/pads';
import { Seektopia } from '../../game/server/games/seektopia';
import type { FinishInfo } from '../../game/server/framework/game';

export function match(players: number, seed: number, settings: Record<string, unknown> = {}, opts: { hiders?: number; leaveAt?: number } = {}) {
  let clock = 0, step: () => void = () => {}, finish: FinishInfo | undefined, cancelled = false;
  const ids = Array.from({ length: players }, (_, i) => 'P' + i), scores = new Map<string, number>(ids.map(id => [id, 0]));
  const game = new Seektopia({
    settings: { ...defaultSettings('seektopia'), ...settings }, hiders: ids.slice(0, opts.hiders ?? 0),
    global: { timerScale: 1, rating: 'family', botSpeed: 'normal' }, rng: new Rng(seed), ids: () => ids, activeIds: () => ids, name: (id: string) => id, forcedRoles: {},
    now: () => clock * 1000, after: (_ms: number, fn: () => void) => { step = fn; return () => {}; },
    scores, addScore: (id: string, s: number) => scores.set(id, (scores.get(id) ?? 0) + s), finish: (i: FinishInfo) => { finish = i; }, cancelGame: () => { cancelled = true; }, update: () => {},
    isBot: () => true, timer: () => {}, fixedTimer: () => {}, clearTimer: () => {}, narrate: () => {}, sfx: () => {},
    pads: new Pads(() => {}), profiles: new Map(), forcedTeams: {}, teamHistory: new Map(), used: () => new Set(),
  } as any);
  const g = game as any;
  for (; clock < 40000 && !finish && !cancelled; clock++) {
    step();
    if (opts.leaveAt === clock && ids.length > 2) game.onLeave(ids.splice(ids.length - 1, 1)[0]);
    if (finish || cancelled) break;
    for (const id of ids) { game.botAct(id); if (finish) break; }
    // Every screen has to be drawable at any moment.
    if (clock % 7 === 0 && !finish) { JSON.stringify(game.screenView().split?.length ?? 0); for (const id of ids) game.playerView(id); }
  }
  return { finish, clock, rounds: g.roundsLog as { result: any; duration: number }[], scores, ids };
}

if (process.argv[1]?.includes('seektopia-parties-sim')) {
  const N = Number(process.argv[2] ?? 6), rows: Record<string, unknown>[] = [];
  const setups: [number, Record<string, unknown>, number][] = [[3, {}, 0], [4, {}, 0], [5, {}, 0], [6, {}, 0], [4, {}, 1], [5, {}, 2], [6, { parties: 1 }, 3], [6, { parties: 2 }, 3], [8, { parties: 1 }, 0], [8, {}, 0], [10, { parties: 1 }, 0], [10, {}, 0], [8, {}, 1], [8, {}, 2]];
  for (const [players, settings, hiders] of setups) {
    const all: any[] = [], wins = { hider: 0, seeker: 0 };
    let unfinished = 0, found = 0, seek = 0;
    for (let s = 0; s < N; s++) {
      const m = match(players, 1000 + s * 17 + players, settings, { hiders });
      if (!m.finish) unfinished++;
      all.push(...m.rounds);
      const best = Math.max(...m.scores.values()), hid = new Set(m.rounds.map(r => r.result.hider));
      for (const [id, x] of m.scores) if (x === best) wins[hid.has(id) ? 'hider' : 'seeker']++;
    }
    const avg = (f: (r: any) => number) => Math.round(all.reduce((t, r) => t + f(r), 0) / Math.max(1, all.length));
    for (const r of all) { found += r.result.found ? 1 : 0; seek += r.result.seekerPoints ?? 0; }
    rows.push({ players, hiders: hiders || 'default', parties: settings.parties ?? 'auto', rounds: all.length, unfinished, found: found + '/' + all.length, 'score/hide': avg(r => r.result.score), 'search min': (avg(r => r.result.total) / 60).toFixed(1), 'round min': (avg(r => r.duration) / 60).toFixed(1), 'seeker pts': Math.round(seek / Math.max(1, all.length)), 'won by hider/seeker': wins.hider + '/' + wins.seeker });
  }
  console.table(rows);
}
