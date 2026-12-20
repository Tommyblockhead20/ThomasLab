// Seektopia balance tester. Run: npx tsx extras/tools/seektopia-balance.ts [transit]
// Transit: fastest multimodal journeys between hiding settlements, then the same with each line or mode removed.
import { makeAtlas, legSeconds, serviceLegs, serviceDeparture, servicePhase, MODES, SADDLE_SECONDS, type Atlas, type Mode } from '../../game/shared/seektopia-atlas';

const HOP = 5; // seconds lost to voting on a new journey
const tune = JSON.parse(process.env.TUNE ?? '{}') as Record<string, { speed?: number; interval?: number }>;
for (const [m, v] of Object.entries(tune)) Object.assign((MODES as any)[m], v);
const SADDLE = Number(process.env.SADDLE ?? SADDLE_SECONDS);
const SEEDS = [27, 91, 185, 409, 92, 780, 11];

interface Edge { to: number; seconds: number }
type Ban = { corridor?: string; mode?: Mode };

class Heap {
  items: [number, number, number][] = [];
  push(v: [number, number, number]) { const a = this.items; a.push(v); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.items, top = a[0], last = a.pop()!; if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }
  get size() { return this.items.length; }
}

function graph(atlas: Atlas, mode: Mode) {
  const out = new Map<number, Edge[]>();
  for (const link of atlas.links) if (link.modes.includes(mode)) {
    const a = atlas.cells[link.a], b = atlas.cells[link.b], seconds = legSeconds(a, b, mode, 1);
    for (const [f, t] of [[a.id, b.id], [b.id, a.id]]) { if (!out.has(f)) out.set(f, []); out.get(f)!.push({ to: t, seconds }); }
  }
  return out;
}

// States: 0 = on foot, 1 = horseback, 2 = rowboat. Returns arrival times and the lines/modes used.
function solve(atlas: Atlas, origin: number, now: number, ban: Ban) {
  const walk = graph(atlas, 'walk'), horse = graph(atlas, 'horse'), row = graph(atlas, 'row');
  const services = atlas.corridors.filter(c => c.id !== ban.corridor && c.mode !== ban.mode && MODES[c.mode].interval).flatMap(c => [false, true].map(reverse => ({ c, reverse, legs: serviceLegs(atlas, c, 1, reverse) })));
  const n = atlas.cells.length, best = new Float64Array(n * 3).fill(Infinity);
  const via = new Map<number, { prev: number; tag: string }>();
  const heap = new Heap();
  const relax = (state: number, time: number, prev: number, tag: string) => {
    if (time >= best[state]) return;
    best[state] = time; via.set(state, { prev, tag }); heap.push([time, state, 0]);
  };
  relax(origin * 3, now, -1, '');
  while (heap.size) {
    const [time, state] = heap.pop();
    if (time > best[state]) continue;
    const hex = Math.floor(state / 3), kind = state % 3, cell = atlas.cells[hex];
    if (kind === 0) {
      for (const e of walk.get(hex) ?? []) relax(e.to * 3, time + e.seconds, state, 'walk');
      if (ban.mode !== 'horse' && cell.tags.includes('stable')) relax(hex * 3 + 1, time + HOP + SADDLE, state, 'horse');
      if (ban.mode !== 'row' && cell.tags.includes('dock')) relax(hex * 3 + 2, time + HOP, state, 'row');
      for (const s of services) {
        const from = s.legs.findIndex(l => l.from === hex);
        if (from < 0 || !s.c.stops.includes(hex)) continue;
        const interval = MODES[s.c.mode].interval, offset = s.legs[from].start;
        const depart = serviceDeparture(time + HOP, interval, offset + servicePhase(s.c.id, s.reverse, interval));
        for (let i = from; i < s.legs.length; i++) if (s.legs[i].stop) relax(s.legs[i].to * 3, depart + s.legs[i].end - offset, state, s.c.id);
      }
    } else if (kind === 1) {
      relax(hex * 3, time, state, '');
      for (const e of horse.get(hex) ?? []) relax(e.to * 3 + 1, time + e.seconds, state, 'horse');
    } else {
      if (cell.tags.includes('dock')) relax(hex * 3, time, state, '');
      for (const e of row.get(hex) ?? []) relax(e.to * 3 + 2, time + e.seconds, state, 'row');
    }
  }
  const used = (hex: number) => {
    const tags = new Set<string>();
    for (let s = hex * 3; via.has(s) && via.get(s)!.prev >= 0; s = via.get(s)!.prev) if (via.get(s)!.tag) tags.add(via.get(s)!.tag);
    return tags;
  };
  return { time: (hex: number) => best[hex * 3] - now, used };
}

function transit() {
  const rows = new Map<string, { atlases: number; pairs: number; uses: number; total: number; worse: number; usersWorse: number; users: number; savedUsers: number }>();
  for (const players of [2, 4, 6]) for (const seed of SEEDS) {
    const atlas = makeAtlas(seed, players);
    const hides = atlas.cells.filter(c => c.eligible).map(c => c.id);
    const origins = [atlas.start, ...hides.filter((_, i) => i % Math.ceil(hides.length / 20) === 0)];
    const keys = [...atlas.corridors.filter(c => MODES[c.mode].interval).map(c => 'line:' + c.id), 'mode:horse', 'mode:row', 'mode:train', 'mode:coach', 'mode:ferry', 'mode:canal'];
    const base = origins.map(o => { const t = 37 + (o * 13) % 60; return { o, t, r: solve(atlas, o, t, {}) }; });
    for (const key of keys) {
      const [kind, id] = key.split(':');
      const row = rows.get(key) ?? { atlases: 0, pairs: 0, uses: 0, total: 0, worse: 0, usersWorse: 0, users: 0, savedUsers: 0 };
      row.atlases++;
      for (const { o, t, r } of base) {
        const cut = solve(atlas, o, t, kind === 'line' ? { corridor: id } : { mode: id as Mode });
        for (const h of hides) if (h !== o) {
          const a = r.time(h), b = cut.time(h);
          if (!isFinite(a)) continue;
          const tags = r.used(h);
          const uses = kind === 'line' ? tags.has(id) : [...tags].some(tag => tag === id || atlas.corridors.find(c => c.id === tag)?.mode === id);
          row.pairs++; row.total += a; row.worse += Math.min(b, a * 4) - a;
          if (uses) { row.uses++; row.users += a; row.usersWorse += Math.min(b, a * 4) - a; }
        }
      }
      rows.set(key, row);
    }
  }
  const any = [...rows.values()][0];
  console.log('mean fastest trip', (any.total / any.pairs).toFixed(1) + 's');
  console.log('Transit dominance (fastest trips between hiding settlements, 3 player counts x 7 seeds)');
  console.log('line/mode'.padEnd(22), 'maps', 'used%', 'cost if removed', 'cost to its riders');
  for (const [key, r] of [...rows].sort((a, b) => b[1].worse / b[1].total - a[1].worse / a[1].total))
    console.log(key.padEnd(22), String(r.atlases).padStart(4), (100 * r.uses / r.pairs).toFixed(0).padStart(5) + '%',
      ('+' + (100 * r.worse / r.total).toFixed(1) + '%').padStart(15), ('+' + (100 * r.usersWorse / Math.max(1, r.users)).toFixed(1) + '%').padStart(18));
}

const mode = process.argv[2] ?? 'transit';
if (mode === 'transit') transit();
