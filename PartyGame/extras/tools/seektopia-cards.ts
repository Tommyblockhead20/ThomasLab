// Seektopia card probe. Run: npx tsx extras/tools/seektopia-cards.ts
// Casts every curse from many random stops in headless games, checks that its effect really happens,
// and reports how often it can be cast and roughly how many seconds it costs the seekers.
import { defaultSettings } from '../../game/shared/games';
import { CURSES, type CurseDef } from '../../game/shared/seektopia-cards';
import { isLand, MODES, type Mode } from '../../game/shared/seektopia-atlas';
import { Rng } from '../../game/shared/rng';
import type { FinishInfo } from '../../game/server/framework/game';
import { Pads } from '../../game/server/framework/pads';
import { Seektopia } from '../../game/server/games/seektopia';

const SEEDS = [27, 91, 185, 409, 92, 780, 11];
const TRIALS = 6; // random stops per seed and phase

function fixture(seed: number, rngSeed: number) {
  let clock = 0, step: () => void = () => {};
  const ids = ['A', 'B', 'C', 'D'];
  const scores = new Map<string, number>();
  const game = new Seektopia({
    settings: { ...defaultSettings('seektopia'), atlasSeed: seed },
    global: { timerScale: 1, rating: 'family', botSpeed: 'normal' },
    rng: new Rng(rngSeed), ids: () => ids, activeIds: () => ids, name: (id: string) => id, forcedRoles: { A: 'hider' },
    now: () => clock * 1000, after: (_ms: number, fn: () => void) => { step = fn; return () => {}; },
    scores, addScore: (id: string, s: number) => scores.set(id, s), finish: (_: FinishInfo) => {}, update: () => {},
    isBot: () => false, timer: () => {}, fixedTimer: () => {}, clearTimer: () => {}, narrate: () => {}, sfx: () => {},
    pads: new Pads(() => {}), profiles: new Map(), forcedTeams: {}, teamHistory: new Map(), used: () => new Set(),
  } as any);
  const g = game as any;
  return {
    game, g,
    advance: (d: number) => { clock += d; step(); },
    vote: (decision: any) => { for (const id of game.screenView().seekers.slice(0, game.screenView().needed)) game.action(id, 'vote', decision); },
  };
}

interface Row { tries: number; cast: number; works: number; broken: string[]; problems: Map<string, number>; cost: number[]; clear: number[] }
const rows = new Map<string, Row>();
const row = (id: string) => rows.get(id) ?? rows.set(id, { tries: 0, cast: 0, works: 0, broken: [], problems: new Map(), cost: [], clear: [] }).get(id)!;

function probe(def: CurseDef, phase: 'regional' | 'local', seed: number, trial: number) {
  const f = fixture(seed, seed * 31 + trial);
  const { g, game } = f;
  f.game.devAction(phase, null);
  f.advance(20);
  const rng = new Rng(seed * 7 + trial);
  const sites: any[] = g.sites;
  // Scatter the seekers: any land cell (regional) or any block (local).
  const spots = sites.filter((s: any) => phase === 'local' || isLand(g.atlas.cells[s.id]));
  g.position = rng.pick(spots).id;
  // Breakdowns only matter at a stop of that mode, so start there.
  if (def.effect.type === 'breakdown') {
    const m = def.effect.mode;
    const stops = (g.atlas.corridors as any[]).filter(c => c.mode === m).flatMap(c => c.stops);
    if (stops.length) g.position = rng.pick(stops);
  }
  g.previous = rng.pick(spots).id;
  // A hider who explored a little of the town (a random third of its blocks).
  for (const b of g.town.blocks) if (rng.next() < 0.33) g.visited.add(b.id);
  const r = row(def.id + (def.scope === 'both' ? '@' + phase : ''));
  r.tries++;
  game.devAction('card', def.id);
  const card = g.hand.at(-1);
  const pay: number[] = [];
  for (let i = 0; i < (def.cost ?? 0); i++) { game.devAction('card', 'veto'); pay.push(g.hand.at(-1).uid); }
  if (def.timeCost) { game.devAction('card', '60'); pay.push(g.hand.at(-1).uid); }
  let now = g.time();
  // Riding curses need a ride under way: board the fastest vehicle to a far settlement.
  const ride = (mode: Mode | null) => {
    const towns = sites.filter((s: any) => s.id !== g.position && g.atlas.cells[s.id]?.settlement);
    const options = towns.flatMap((d: any) => (mode ? [mode] : (Object.keys(MODES) as Mode[]).filter(m => m !== 'walk'))
      .map(m => g.seekRoute(d.id, m, now)).filter((x: any) => x && x.legs.length > 1 && x.legs[0].end - now < def.duration * g.strength));
    options.sort((a: any, b: any) => a.legs[0].end - b.legs[0].end);
    if (options[0]) g.journey = { route: options[0], next: 0, stopping: false };
  };
  if (phase === 'regional' && def.effect.type === 'disembark') ride(null);
  if (def.effect.type === 'breakdown') ride(def.effect.mode);
  const problem = g.playable(card, now);
  if (problem) { r.problems.set(problem, (r.problems.get(problem) ?? 0) + 1); return; }

  // Measure before casting so the comparison is fair.
  const e = def.effect;
  const dests = sites.filter((s: any) => s.id !== g.position && (phase === 'local' || g.atlas.cells[s.id].settlement));
  const fastest = (block: Mode | null) => {
    const ms: Mode[] = phase === 'local' ? ['walk'] : (Object.keys(MODES) as Mode[]).filter(m => m !== block);
    return dests.map((d: any) => Math.min(...ms.map(m => g.seekRoute(d.id, m, now)?.arrive ?? Infinity)) - now);
  };
  const before = fastest(null);
  const availableBefore = g.pool.filter((q: any) => g.questionAllowed(q, true));

  // Gamble curses: force a winning roll here (fizzles are covered by the tests).
  const roll = g.ctx.rng.int;
  if (def.gamble) g.ctx.rng.int = (n: number) => n - 1;
  game.action('A', 'play', { uid: card.uid, pay });
  g.ctx.rng.int = roll;
  if (e.type === 'dice-speed' && g.curseWalk) {
    f.advance(g.curseWalk.journey.route.arrive - now + .01);
    now = g.time();
  }
  if (!g.curses[0] && e.type !== 'disembark') { r.broken.push('cast did not start'); return; }
  r.cast++;
  const duration = def.duration * g.strength;
  const fail = (why: string) => { r.broken.push(why); };
  const mean = (a: number[]) => { const v = a.filter(Number.isFinite); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0; };
  let ok = true;
  if (e.type === 'block-mode') {
    const blocked = dests.every((d: any) => g.seekRoute(d.id, e.mode, now) === null);
    ok = blocked && !game.screenView().availableModes.includes(e.mode);
    if (!ok) fail('mode still bookable');
    // Cost: how much slower the best trip gets without the mode (capped at the curse length).
    r.cost.push(mean(fastest(e.mode).map((t: number, i: number) => Math.min(t - before[i], duration))));
    g.position = g.curses[0].targets[0];
    f.vote({ kind: 'repair', mode: e.mode });
    if (g.curses[0]) { ok = false; fail('repair vote did not reopen the service'); }
  } else if (e.type === 'breakdown') {
    // Ride until the first stop; the vehicle should stand there for the stall.
    const route = g.journey?.route;
    const arrive = route?.arrive;
    const stop = route ? route.legs[0].end : now;
    for (let t = g.time(); route && t <= stop + 1; t = g.time()) f.advance(1);
    ok = !!route && Math.abs(route.arrive - arrive - e.stall) < 0.01 && !g.curses[0];
    if (!ok) fail(route ? 'no stall' : 'no ride of this mode in the window');
    r.cost.push(ok ? e.stall : 0);
  } else if (e.type === 'disembark') {
    ok = (!g.journey || g.journey.stopping) && !g.curses.length;
    if (!ok) fail('ride not interrupted or a lingering restriction remains');
  } else if (e.type === 'hold') {
    ok = dests.every((d: any) => (Object.keys(MODES) as Mode[]).every(m => g.seekRoute(d.id, m, now) === null));
    if (!ok) fail('a journey can still start');
    r.cost.push(duration);
  } else if (e.type === 'dice-turn') {
    const routes = dests.map((d: any) => g.seekRoute(d.id, 'walk', now)).filter(Boolean);
    const route = routes.find((r: any) => r.legs.length > 1 && sites[r.legs[0].to].streetDegree > 2);
    if (route) {
      g.chosen = sites.find((s: any) => s.hiding && s.id !== route.legs[0].to).id;
      f.vote({ kind: 'travel', to: route.to, mode: 'walk' });
      f.advance(route.legs[0].end - now + .01);
      ok = game.screenView().news.some(note => note.startsWith('Fresh Cobbles · rolled'));
      if (!ok) fail('no turn roll at the intersection');
    }
  } else if (e.type === 'jammed') {
    g.ctx.rng.int = () => 0;
    try { g.execute({ kind: phase === 'local' ? 'leave' : 'enter' }, now); } finally { g.ctx.rng.int = roll; }
    ok = g.gateLock > now;
    if (!ok) fail('gate did not stick');
    r.cost.push(e.lockout);
  } else if (e.type === 'dice-speed') {
    const route = dests.map((d: any) => g.seekRoute(d.id, 'walk', now)).find(Boolean);
    if (route) {
      g.ctx.rng.int = () => 0;
      try { f.vote({ kind: 'travel', to: route.to, mode: 'walk' }); } finally { g.ctx.rng.int = roll; }
      const newLeg = game.screenView().travel!.legs[0];
      const base = route.legs[0].end - route.legs[0].start;
      ok = Math.abs((newLeg.end - newLeg.start) * .6 - base) < .01;
      if (!ok) fail('a roll of one did not set 60% speed');
    }
  } else if (e.type === 'block-category' || e.type === 'block-clue') {
    const blocked = availableBefore.filter((q: any) => !g.questionAllowed(q, true));
    const target = availableBefore.filter((q: any) => e.type === 'block-category' ? q.category === e.category :
      e.clue === 'photo' ? q.rule === 'photo' : ['warmer', 'closer', 'higher', 'closer-than-gate'].includes(q.rule));
    ok = game.screenView().questionsBlocked.length === g.pool.length && blocked.length === target.length && blocked.every((q: any) => target.includes(q));
    if (!ok) fail('incorrect cooldown or question restriction');
    r.cost.push(blocked.length);
  } else if (e.type === 'fog') {
    ok = game.screenView().fog === e.layer;
    if (!ok) fail('fog not shown');
  } else if (e.type === 'bridge') {
    const l = g.curses[0].bridge;
    const open = g.routes(l.a, 'walk')(l.b, now), closed = g.routes(l.a, 'walk', l)(l.b, now);
    ok = !!open && !!closed && closed.arrive > open.arrive;
    if (!ok) fail('bridge detour not longer');
    r.cost.push(mean(fastest(null).map((t: number, i: number) => Math.min(t - before[i], duration))));
  } else {
    const targets: number[] = g.curses[0].targets;
    const gated = game.screenView().questionsBlocked.length === g.pool.length;
    const ways = phase === 'local' ? ['walk'] : Object.keys(MODES);
    const routes = targets.flatMap(to => to === g.position ? [{to, mode: 'walk', arrive: now, here: true}] :
      ways.map(mode => g.seekRoute(to, mode, now)).filter(Boolean));
    const route = routes.sort((a,b) => a.arrive - b.arrive)[0];
    if (route && !route.here) {
      if (phase === 'local') {
        const path = new Set(route.legs.map((leg: any) => leg.to));
        g.chosen = sites.find((s: any) => s.hiding && !path.has(s.id)).id;
      }
      f.vote({ kind: 'travel', to: route.to, mode: route.mode });
      f.advance(route.arrive - now + .01);
    } else f.advance(.01);
    const checkIn = g.errand;
    if (checkIn) f.advance(checkIn.done - g.time() + .01);
    const clearAt = g.time() - now;
    ok = gated && !!checkIn && !g.curses[0] && clearAt < duration;
    if (!ok) fail('errand did not clear after check-in');
    r.clear.push(clearAt);
    r.cost.push(Math.min(clearAt, duration));
  }
  if (ok) r.works++;
}

for (const def of CURSES) for (const phase of ['regional', 'local'] as const) {
  if (def.scope !== 'both' && def.scope !== phase) continue;
  for (const seed of SEEDS) for (let t = 0; t < TRIALS; t++) probe(def, phase, seed, t);
}

console.log('curse'.padEnd(18), 'dur', 'pay'.padEnd(10), 'castable', 'works', ' cost(s)', 'top refusal');
for (const [id, r] of rows) {
  const def = CURSES.find(c => id.startsWith(c.id) && (id === c.id || id.startsWith(c.id + '@')))!;
  const pay = [def.cost ? def.cost + ' card' : '', def.timeCost ? def.timeCost + 's' : '', def.prepare ? 'prep' : ''].filter(Boolean).join('+') || '-';
  const top = [...r.problems].sort((a, b) => b[1] - a[1])[0];
  const avg = r.cost.length ? (r.cost.reduce((s, x) => s + x, 0) / r.cost.length).toFixed(1) : '-';
  const unit = def.effect.type === 'block-category' || def.effect.type === 'block-clue' ? 'q' : '';
  console.log(id.padEnd(18), String(def.duration).padStart(3), pay.padEnd(10), (100 * r.cast / r.tries).toFixed(0).padStart(7) + '%',
    (r.cast ? (100 * r.works / r.cast).toFixed(0) : '-').padStart(4) + '%', (avg + unit).padStart(8), top ? top[0] + ' x' + top[1] : '');
  const broken = [...new Set(r.broken)];
  if (broken.length) console.log('   BROKEN:', broken.slice(0, 3).join(' | '));
}
