// Hundreds of whole games played by bots, under every condition a real night throws at them.
//   npx tsx extras/tools/bot-marathon.ts [games per game] [only this game]
// Each game gets a random group size, random settings and one kind of trouble: none, phones dropping out and coming back, people who
// never answer, slow answers, people leaving for good, a host who keeps pausing, or phones sending nonsense. It reports anything that
// broke, and how the points fell: by seat, by side, and how close the finishes were. Toy Works and Seektopia run on a live clock and
// have simulators of their own (factory-lab.ts, seektopia-parties-sim.ts).
import { readFileSync } from 'node:fs';
import { GAMES } from '../../game/shared/games';
import { Rng } from '../../game/shared/rng';
import type { GameId } from '../../game/shared/types';
import { GameError } from '../../game/server/framework/game';
import type { Room } from '../../game/server/framework/room';
import { runGame, type RunOptions, type RunResult } from '../test/harness';

const TROUBLE = ['none', 'none', 'dropouts', 'idle', 'slow', 'leavers', 'pausing', 'nonsense'] as const;
type Trouble = (typeof TROUBLE)[number];
export interface Plan { game: GameId; seed: number; players: number; trouble: Trouble; settings: Record<string, unknown>; rating: 'family' | 'mature' }
export interface Played extends Plan { problems: string[]; steps: number; scores: { seat: number; score: number; rank: number }[]; ranked: boolean; phases: string[]; winner?: string; roles: Record<string, string>; ms: number }

export function planFor(game: GameId, seed: number): Plan {
  const r = new Rng(seed * 7919 + game.length * 31), meta = GAMES.find((g) => g.id === game)!, settings: Record<string, unknown> = {};
  for (const s of meta.settings) if (r.chance(0.4)) settings[s.key] = r.pick(s.options).value;
  return { game, seed, players: meta.players[0] + r.int(meta.players[1] - meta.players[0] + 1), trouble: r.pick([...TROUBLE]), settings, rating: r.chance(0.5) ? 'mature' : 'family' };
}

/** Action names and the fields they read, straight from the game's own code, so the nonsense knocks on real doors. */
const doors = new Map<GameId, { types: string[]; fields: string[] }>();
function doorsOf(game: GameId) {
  let d = doors.get(game);
  if (!d) {
    const files = game === 'whoknew' ? ['whoknew', 'whoknew-specials', 'whoknew-finales', 'whoknew-shows', 'whoknew-bets'] : [game];
    const code = files.map((f) => readFileSync(new URL(`../../game/server/games/${f}.ts`, import.meta.url), 'utf8')).join('\n');
    d = { types: [...new Set([...code.matchAll(/(?:type === |case )'([a-zA-Z:]+)'/g)].map((m) => m[1]))], fields: [...new Set([...code.matchAll(/(?:data|d)\??\.([a-zA-Z]+)/g)].map((m) => m[1]))] };
    doors.set(game, d);
  }
  return d;
}
function nonsense(r: Rng, fields: string[], ids: string[], depth = 0): unknown {
  const bits: (() => unknown)[] = [() => null, () => undefined, () => -1, () => 1e308, () => NaN, () => 0.5, () => r.int(12), () => '', () => 'x'.repeat(5000), () => '__proto__', () => '🙃', () => true, () => r.pick(ids), () => r.pick(ids), () => String(r.int(9))];
  if (depth < 2) bits.push(() => Array.from({ length: r.int(5) }, () => nonsense(r, fields, ids, depth + 1)), () => Object.fromEntries(Array.from({ length: 3 }, () => [r.pick(fields.length ? fields : ['id']), nonsense(r, fields, ids, depth + 1)])));
  if (!depth) { const o: Record<string, unknown> = {}; for (const f of fields) if (r.chance(0.5)) o[f] = nonsense(r, fields, ids, 1); if (r.chance(0.85)) return o; }
  return r.pick(bits)();
}

export function play(plan: Plan): Played {
  const r = new Rng(plan.seed * 104729 + 17), problems: string[] = [], meta = GAMES.find((g) => g.id === plan.game)!, roles: Record<string, string> = {};
  let order: string[] = [], winner: string | undefined, paused = 0;
  const o: RunOptions = {
    game: plan.game, players: plan.players, seed: plan.seed, settings: plan.settings, rating: plan.rating, maxSteps: 20000,
    // Talking, building and bidding need a few goes each; without them half the points are never played for.
    patience: ({ sayless: 14, plothand: 10, zoning: 4, barelydrawn: 4, kingskill: 2 } as Partial<Record<GameId, number>>)[plan.game] ?? 1,
    churn: plan.trouble === 'dropouts', actRate: plan.trouble === 'slow' ? 0.3 + r.next() * 0.3 : 1,
    idle: plan.trouble === 'idle' ? ['Bot2', ...(plan.players > 4 ? ['Bot5'] : [])] : undefined,
    setup: (_room, players) => { order = players.map((p) => p.id); },
    inspect: ({ room, step, screen, players }) => {
      const game = room.game as any;
      // Whatever a screen is sent has to survive the wire, with no numbers that turn into null on the way.
      if (step % 5 === 0) for (const s of [screen, ...players.values()]) { const bad = notANumber(s.view); if (bad) problems.push(`${bad} is not a number in ${s.view?.phase}`); JSON.stringify(s); }
      for (const [id, x] of room.scores) if (!Number.isFinite(x)) problems.push(`score of seat ${order.indexOf(id)} is ${x}`);
      if (game?.roles instanceof Map && !Object.keys(roles).length) for (const [id, role] of game.roles) roles[id] = String(role);
      for (const x of [game?.winner, game?.outcome]) if (typeof x === 'string') winner = x;
      if (plan.trouble === 'leavers' && step > 3 && r.chance(0.04) && room.players.size > meta.players[0]) attempt(problems, 'leaving', () => room.removePlayer(r.pick([...room.players.keys()])));
      if (plan.trouble === 'pausing' && r.chance(0.1)) { paused++; attempt(problems, 'pausing', () => { room.host('pause', {}); room.snapshot(null); room.host('resume', {}); if (r.chance(0.3)) room.host('extend', { seconds: 10 }); if (r.chance(0.2)) room.host('skip', {}); }); }
      if (plan.trouble === 'nonsense') for (const p of room.players.values()) {
        const { types, fields } = doorsOf(plan.game);
        if (r.chance(0.5)) attempt(problems, 'nonsense', () => room.action(p, r.chance(0.92) ? r.pick(types) : r.pick(['pad:stroke', 'pad:undo', 'look', 'avatar', 'profile', 'nope']), nonsense(r, fields, order)));
      }
    },
  };
  const t0 = Date.now();
  let res: RunResult | undefined;
  try { res = runGame(o); } catch (e) { problems.push(String((e as Error).stack).split('\n').slice(0, 4).join(' ⏎ ')); }
  if (res) problems.push(...res.errors.map((e) => e.split('\n').slice(0, 4).join(' ⏎ ')));
  const standings = res?.results?.standings ?? [];
  if (res && plan.trouble !== 'leavers' && standings.length !== plan.players) problems.push(`${standings.length} of ${plan.players} players in the results`);
  return { ...plan, problems: [...new Set(problems)], steps: res?.steps ?? 0, phases: res?.phases ?? [], ranked: standings.some((s) => s.rank > 0), scores: standings.map((s) => ({ seat: order.indexOf(s.id), score: s.score, rank: s.rank })), winner, roles, ms: Date.now() - t0 };
}
function attempt(problems: string[], what: string, f: () => unknown) {
  try { f(); } catch (e) { if (!(e instanceof GameError)) problems.push(`${what}: ${String((e as Error).stack).split('\n').slice(0, 4).join(' ⏎ ')}`); }
}
function notANumber(v: unknown, path = 'view', depth = 0): string | null {
  if (typeof v === 'number') return Number.isFinite(v) ? null : path;
  if (!v || typeof v !== 'object' || depth > 9) return null;
  for (const [k, x] of Object.entries(v)) { const bad = notANumber(x, `${path}.${k}`, depth + 1); if (bad) return bad; }
  return null;
}

if (process.argv[1]?.includes('bot-marathon')) {
  const N = Number(process.argv[2] ?? 40), only = process.argv[3], games = GAMES.map((g) => g.id).filter((id) => (only ? id === only : !['factory', 'seektopia'].includes(id)));
  const from = Number(process.env.SEED ?? 1);
  let total = 0, broken = 0;
  const summary: Record<string, unknown>[] = [];
  for (const game of games) {
    const all: Played[] = [];
    for (let s = from; s < from + N; s++) all.push(play(planFor(game, s)));
    const bad = all.filter((p) => p.problems.length);
    total += all.length; broken += bad.length;
    // How the points fell, in the games nothing went wrong in and nobody left.
    const fair = all.filter((p) => ['none', 'pausing'].includes(p.trouble) && p.ranked && p.scores.length > 1);
    const share = fair.map((p) => { const top = Math.max(...p.scores.map((x) => x.score), 1); return p.scores.map((x) => x.score / top); });
    const second = fair.map((p) => { const s = p.scores.map((x) => x.score).sort((a, b) => b - a); return s[0] > 0 ? s[1] / s[0] : 1; });
    const early = fair.flatMap((p) => p.scores.filter((x) => x.rank === 1).map((x) => x.seat / Math.max(1, p.players - 1)));
    const avg = (xs: number[]) => (xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2) : '–');
    summary.push({ game, games: all.length, broken: bad.length, 'winner’s seat (0 first, 1 last)': avg(early), 'second place / first': avg(second), 'last / first': avg(share.map((s) => Math.min(...s))), 'ties for first': `${fair.filter((p) => p.scores.filter((x) => x.rank === 1).length > 1).length}/${fair.length}`, 'all zero': fair.filter((p) => p.scores.every((x) => !x.score)).length, 'ms/game': Math.round(all.reduce((a, p) => a + p.ms, 0) / all.length) });
    const sides = new Map<string, number>();
    for (const p of all) if (p.winner && !['leavers'].includes(p.trouble)) sides.set(p.winner, (sides.get(p.winner) ?? 0) + 1);
    if (sides.size) console.log(`${game}: ${[...sides].map(([k, n]) => `${k} ${n}`).join(', ')}`);
    const kinds = new Map<string, Played[]>();
    for (const p of bad) for (const x of p.problems) { const key = x.replace(/\d+/g, '#').slice(0, 260); kinds.set(key, [...(kinds.get(key) ?? []), p]); }
    for (const [k, ps] of kinds) console.log(`  ✗ ${game} ×${ps.length}: ${k}\n      e.g. seed ${ps[0].seed}, ${ps[0].players} players, ${ps[0].trouble}, ${JSON.stringify(ps[0].settings)}`);
  }
  console.table(summary);
  console.log(`${total} games, ${broken} with a problem.`);
  process.exit(broken ? 1 : 0);
}
