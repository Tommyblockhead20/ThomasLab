// What each night-shop upgrade is worth: whole shifts played by bots with and without it, on a clock that runs as fast as it can.
//   npx tsx extras/tools/factory-upgrades.ts [shifts per upgrade] [workshop 1-4] [seconds a person takes over a tool]
import { Factory } from '../../game/server/games/factory';
import { Rng } from '../../game/shared/rng';
import { machinesFor, sets, type Floor, type Product } from '../../game/shared/factory/sim';

export function clockwork(seed: number, settings: Record<string, unknown>, ids = ['a', 'b', 'c', 'd']) {
  let now = 0, n = 0, timer: number | null = null;
  const jobs: { at: number; n: number; f: () => void }[] = [], said: string[] = [];
  let result: unknown;
  const after = (ms: number, f: () => void) => { const j = { at: now + ms, n: n++, f }; jobs.push(j); return () => void (j.f = () => {}); };
  const ctx: any = {
    settings: { difficulty: 'starter', minutes: 4, matches: 3, mode: 'days', ...settings }, rng: new Rng(seed), scores: new Map(), global: {},
    ids: () => ids, activeIds: () => ids, isBot: () => true, name: (x: string) => x, now: () => now, after, addScore() {}, update() {}, sfx() {},
    fixedTimer: (s: number, f: () => void) => { const mine = (timer = n); after(s * 1000, () => timer === mine && f()); }, timer: (s: number, f: () => void) => ctx.fixedTimer(s, f), clearTimer: () => void (timer = null),
    narrate: (t: string) => said.push(t), finish: (r: unknown) => (result = r),
  };
  const game = new Factory(ctx);
  const run = (until: () => boolean, max = 5e6) => {
    while (!until() && jobs.length && now < max) { jobs.sort((a, b) => a.at - b.at || a.n - b.n); const j = jobs.shift()!; now = Math.max(now, j.at); j.f(); }
  };
  return { game, run, said, get now() { return now; }, get result() { return result as any; } };
}

if (process.argv[1]?.includes('factory-upgrades')) {
  const N = Number(process.argv[2] ?? 60), day = Number(process.argv[3] ?? 2), tool = Number(process.argv[4] ?? 5);
  /** Bots do a tool job in no time; people don't. A worker who has just used one stands still for a while. */
  const slow = (g: any) => {
    const pulse = g.pulse.bind(g), until = new Map<string, number>(), isBot = g.isBot.bind(g);
    g.isBot = (id: string) => isBot(id) && (until.get(id) ?? 0) <= g.now();
    g.pulse = () => { const was = g.floors.map((f: Floor) => f.running.length + f.stock.length + f.bays.map((b) => b.serial + (b.product ? 1 : 0)).join('') + JSON.stringify(f.held)); pulse(); g.floors.forEach((f: Floor, i: number) => { if (was[i] !== f.running.length + f.stock.length + f.bays.map((b) => b.serial + (b.product ? 1 : 0)).join('') + JSON.stringify(f.held)) for (const id of f.ids) if (!f.trips[id]) until.set(id, g.now() + (f.perks.includes('jigs') ? tool * 0.6 : tool) * 400); }); };
  };
  const shift = (seed: number, perks: string[], line?: Product) => {
    const w = clockwork(seed, { difficulty: 'starter', minutes: 4, matches: 5 }), g = w.game as any;
    const begin = g.begin;
    g.begin = function () { for (const f of g.floors as Floor[]) { f.set = day; f.driver = 0; f.perks = [...perks]; f.line = line; } slow(g); begin.call(g); };
    w.run(() => g.phase === 'break');
    return (g.floors as Floor[]).map((f) => f.score);
  };
  const mean = (perks: string[], line?: Product) => { let t = 0; for (let s = 0; s < N; s++) for (const x of shift(s, perks, line)) t += x; return t / N / 2; };
  const base = mean([]), toy = sets[day].toys[2], m = machinesFor(day)[0];
  console.log(`workshop ${day}: nothing bought = ${base.toFixed(1)} a shift`);
  const rows: [string, string[], Product?][] = [
    ['turbo saw', ['turbo:' + m]], ['saw feeder', ['feed:' + m]], ['twin tooling', ['turbo:' + m, 'double']], ['deep trays', ['hopper']], ['shoes', ['shoes']], ['skates', ['shoes', 'skates']],
    ['second driver', ['twin']], ['dock chute', ['twin', 'chute']], ['jigs', ['jigs']], ['line', [], toy], ['neon', ['brand'], toy], ['patience', ['patience']], ['wrap', ['wrap']], ['bell', ['bell']], ['bell+cover', ['bell', 'cover']], ['cover', ['cover']], ['window', ['window']],
    ['automation', ['turbo:Saw', 'feed:Saw', 'turbo:Press', 'feed:Press', 'twin', 'chute']], ['hustle', ['shoes', 'skates', 'jigs', 'twin', 'bell', 'cover']], ['shop front', ['brand', 'wrap', 'patience', 'bell', 'cover'], toy],
  ];
  for (const [name, perks, line] of rows) console.log(name.padEnd(16), (mean(perks, line) - base).toFixed(1).padStart(6));
  process.exit(0);
}
