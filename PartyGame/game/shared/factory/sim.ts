import { journey, spawn, type Trip, type Point } from './travel';
import { Rng } from '../rng';

export const parts = {
  hook: { source: 'Metal', machine: 'Bender', label: 'Hook', cycles: 1 },
  rails: { source: 'Metal', machine: 'Bender', label: 'Runners', cycles: 1 },
  chassis: { source: 'Timber', machine: 'Saw', label: 'Chassis', cycles: 1 },
  wheels: { source: 'Metal', machine: 'Press', label: 'Wheels', cycles: 1 },
  boiler: { source: 'Dowel', machine: 'Lathe', label: 'Boiler', cycles: 1 },
  hull: { source: 'Timber', machine: 'Saw', label: 'Hull', cycles: 1 },
  wing: { source: 'Timber', machine: 'Saw', label: 'Wings', cycles: 1 },
  body: { source: 'Dowel', machine: 'Lathe', label: 'Body', cycles: 1 },
  fins: { source: 'Metal', machine: 'Press', label: 'Fins', cycles: 1 },
  prop: { source: 'Metal', machine: 'Press', label: 'Propeller', cycles: 1 },
};
export type Part = keyof typeof parts;
export const recipes = {
  cart: { label: 'Cart', needs: ['chassis', 'wheels'], value: 3 },
  boat: { label: 'Tugboat', needs: ['hull', 'boiler'], value: 3 },
  train: { label: 'Locomotive', needs: ['chassis', 'wheels', 'boiler'], value: 5 },
  rocket: { label: 'Rocket', needs: ['body', 'fins'], value: 3 },
  plane: { label: 'Airplane', needs: ['body', 'wing', 'prop'], value: 5 },
  sled: { label: 'Sled', needs: ['chassis', 'rails'], value: 3 },
  crane: { label: 'Crane', needs: ['chassis', 'wheels', 'hook'], value: 5 },
  heli: { label: 'Helicopter', needs: ['body', 'prop', 'rails'], value: 5 },
  rod: { label: 'Fishing rod', needs: ['body', 'hook'], value: 3 },
} satisfies Record<string, { label: string; needs: Part[]; value: number }>;
export type Product = keyof typeof recipes;
// Each workshop teaches two or three part kits. Later sets use all four tools three times each.
export const sets: { name: string; toys: Product[] }[] = [
  { name: 'Classics', toys: ['cart', 'rocket', 'train', 'boat', 'plane'] },
  { name: 'Rescue', toys: ['crane', 'cart', 'heli', 'boat', 'rod'] },
  { name: 'Snow day', toys: ['sled', 'rocket', 'boat', 'heli', 'crane'] },
  { name: 'Lakeside', toys: ['rod', 'train', 'sled', 'crane', 'rocket'] },
  { name: 'Air show', toys: ['heli', 'sled', 'cart', 'plane', 'rod'] },
];
export function featuredToy(day: number) {
  return sets[day].toys[1];
}
export type Layout = Pick<Floor, 'swapped' | 'reversed' | 'rackLeft' | 'driver'>;
// A complete, canonical proposal lets the server compare layouts and ignore late edits.
export function layoutKey(f: Layout) {
  return [f.swapped, ...f.reversed, f.rackLeft].map(Number).join('') + (f.driver ?? '-');
}
export function readLayout(key: string): Layout {
  return {
    swapped: key[0] === '1',
    reversed: [key[1] === '1', key[2] === '1'],
    rackLeft: key[3] === '1',
    driver: key[4] === '-' ? null : Number(key[4]),
  };
}
export function direction(f: Layout, i: number) {
  const left = (i === 0) !== f.swapped;
  return left !== f.reversed[i] ? 1 : -1;
}
const materials = Object.keys(parts) as Part[];
export type Job = { key: string; label: string; from: string; to: string; part?: Part; bay?: number };
type Bay = {
  ticket: number;
  product: Product;
  serial: number;
  loaded: Part[];
  ready: number | null;
};
export type Floor = {
  ids: string[];
  score: number;
  set: number;
  rackLeft: boolean;
  reversed: [boolean, boolean];
  swapped: boolean;
  driver: number | null;
  featured?: Product;
  bays: Bay[];
  stock: Part[];
  rack: Part[];
  running: { part: Part; ready: number }[];
  positions: Record<string, Point>;
  trips: Record<string, Trip>;
  notes: Record<string, string>;
  priority: number;
  seed: number;
  dealt: number;
};
// Both crews draw the same sequence, even if they clear different stations.
function bay(seed: number, set: number, index: number, ticket: number, serial: number): Bay {
  const toys = sets[set].toys;
  const deck =
    index < toys.length
      ? [0, 3, 1, 4, 2].map((n) => toys[n])
      : new Rng(seed + Math.floor(index / toys.length)).shuffle(toys);
  return { ticket, product: deck[index % deck.length], serial, loaded: [], ready: null };
}
export function floor(ids: string[], seed: number, set = 0): Floor {
  return {
    ids,
    seed,
    dealt: 4,
    score: 0,
    set,
    rackLeft: false,
    reversed: [false, false],
    swapped: false,
    driver: null,
    positions: Object.fromEntries(ids.map((id, i) => [id, spawn(i)])),
    bays: [0, 1, 2, 3].map((i) => bay(seed, set, i, i + 1, 0)),
    stock: [],
    rack: ['chassis'],
    running: [],
    trips: {},
    notes: {},
    priority: 0,
  };
}
export function lanes(ids: string[], size: number, rotate: boolean, match: number) {
  if (
    !Number.isInteger(size) ||
    size < 1 ||
    ids.length % size ||
    ids.length < size * 2 ||
    ids.length > 16 ||
    new Set(ids).size !== ids.length
  )
    throw Error('Use complete teams of equal size');
  const n = ids.length / size;
  // Round-robin partnerships for four seats. Rotate columns for larger practice lineups.
  if (rotate && ids.length === 4 && size === 2) {
    const partner = 1 + (match % 3);
    return [[ids[0], ids[partner]], ids.filter((_, i) => i !== 0 && i !== partner)];
  }
  return Array.from({ length: n }, (_, t) =>
    Array.from({ length: size }, (_, i) => ids[((t + (rotate ? match * i : 0)) % n) * size + i]),
  );
}
export function award(floors: Floor[], points: Record<string, number>) {
  const high = Math.max(...floors.map((f) => f.score));
  const value = floors.filter((f) => f.score === high).length === 1 ? 2 : 1;
  for (const f of floors) for (const id of f.ids) points[id] = (points[id] ?? 0) + (f.score === high ? value : 0);
}
export function price(f: Floor, p: Product) {
  return recipes[p].value + (f.featured === p ? 1 : 0);
}
export function nextDay(f: Floor, limit: number, day: number) {
  for (const job of Object.values(f.trips)) {
    job.start -= limit;
    job.arrival -= limit;
  }
  // Unfinished work keeps exactly its remaining processing time.
  for (const r of f.running) r.ready = Math.max(0, r.ready - limit);
  for (const b of f.bays) if (b.ready !== null) b.ready = Math.max(0, b.ready - limit);
  f.notes = {};
  f.set = day;
  f.dealt = 0;
  f.featured = featuredToy(day);
}
function missing(b: Bay): Part[] {
  return recipes[b.product].needs.filter((p) => !b.loaded.includes(p));
}
export const name = (i: number) => ['Bay A', 'Bay B', 'Counter C', 'Counter D'][i];
export function queue(f: Floor) {
  return f.bays.map((_, i) => i).sort((i, j) => f.bays[i].ticket - f.bays[j].ticket);
}
export function payout(f: Floor, i: number) {
  return price(f, f.bays[i].product) + Number(queue(f)[0] === i);
}
const machine = (p: Part) => parts[p].machine;
export function choices(f: Floor, slot: number): Job[] {
  const jobs: Job[] = [];
  const taken = Object.values(f.trips);
  const available = [...f.stock, ...f.rack];
  for (const i of queue(f)) {
    const b = f.bays[i];
    if (b.ready !== null && b.ready <= slot && !taken.some((j) => j.bay === i)) {
      jobs.push({
        key: 'ship:' + i + ':' + b.serial,
        label: 'Ship ' + 'ABCD'[i] + ' · ' + recipes[b.product].label,
        from: name(i),
        to: 'Dock',
        bay: i,
      });
    }
    for (const p of missing(b)) {
      if (available.includes(p) && !taken.some((j) => j.bay === i && j.part === p)) {
        jobs.push({
          key: 'fit:' + i + ':' + b.serial + ':' + p,
          label: parts[p].label + ' → ' + name(i),
          from: f.rack.includes(p) ? 'Rack' : machine(p),
          to: name(i),
          part: p,
          bay: i,
        });
      }
    }
  }
  const current = new Set<Part>(
    [...sets[f.set].toys, ...f.bays.map((b) => b.product)].flatMap((t) => recipes[t].needs),
  );
  for (const p of materials) {
    const m = machine(p);
    if (
      current.has(p) &&
      !taken.some((j) => j.to === m) &&
      !f.running.some((r) => machine(r.part) === m && r.ready > slot + 1) &&
      f.stock.filter((x) => machine(x) === m).length + f.running.filter((r) => machine(r.part) === m).length < 2
    )
      jobs.push({ key: 'make:' + p, label: 'Make ' + parts[p].label, from: parts[p].source, to: m, part: p });
    if (f.stock.includes(p) && f.rack.length + taken.filter((j) => j.to === 'Rack').length < 3)
      jobs.push({ key: 'store:' + p, label: 'Store ' + parts[p].label, from: m, to: 'Rack', part: p });
    if (available.includes(p))
      jobs.push({
        key: 'clear:' + p,
        label: 'Recycle ' + parts[p].label,
        from: f.stock.includes(p) ? m : 'Rack',
        to: 'Recycle',
        part: p,
      });
  }
  return jobs;
}
// Only the reducer removes stock. Recompute legal choices after every claim.
export function depart(f: Floor, slot: number, plans: Record<string, string>) {
  f.notes = {};
  let conflict = false;
  for (let i = 0; i < f.ids.length; i++) {
    const id = f.ids[(f.priority + i) % f.ids.length],
      key = plans[id];
    if (!key || f.trips[id]) continue;
    const job = choices(f, slot).find((j) => j.key === key);
    if (!job) {
      f.notes[id] = 'Blocked · pick another job';
      conflict = true;
      continue;
    }
    if (job.part && !key.startsWith('make:')) {
      const bin = job.from === 'Rack' ? f.rack : f.stock;
      bin.splice(bin.indexOf(job.part), 1);
    }
    f.trips[id] = journey(f, id, job, slot);
  }
  if (conflict) f.priority = (f.priority + 1) % f.ids.length;
}
export function arrive(f: Floor, slot: number) {
  // Simultaneous deliveries settle in ticket order, independent of seat or network order.
  const due = Object.entries(f.trips)
    .filter(([, job]) => job.arrival <= slot)
    .sort(([, a], [, b]) => a.arrival - b.arrival || (f.bays[a.bay!]?.ticket ?? 0) - (f.bays[b.bay!]?.ticket ?? 0));
  for (const [id, job] of due) {
    delete f.trips[id];
    f.positions[id] = job.haul[job.haul.length - 1];
    const p = job.part!;
    if (job.to === 'Dock') {
      const i = job.bay!,
        b = f.bays[i];
      f.score += payout(f, i);
      const ticket = Math.max(...f.bays.map((b) => b.ticket)) + 1;
      f.bays[i] = bay(f.seed, f.set, f.dealt++, ticket, b.serial + 1);
    } else if (job.bay !== undefined) {
      const b = f.bays[job.bay];
      b.loaded.push(p);
      if (!missing(b).length) b.ready = slot + (f.driver === job.bay ? 0 : 1);
    } else if (job.to === 'Rack') f.rack.push(p);
    else if (job.to !== 'Recycle') f.running.push({ part: p, ready: slot + parts[p].cycles });
  }
  for (const r of f.running) if (r.ready <= slot) f.stock.push(r.part);
  f.running = f.running.filter((r) => r.ready > slot);
}
export function demand(f: Floor) {
  const needs = queue(f).flatMap((i) => missing(f.bays[i]));
  for (const p of [
    ...f.stock,
    ...f.rack,
    ...f.running.map((r) => r.part),
    ...Object.values(f.trips).flatMap((j) => (j.part ? [j.part] : [])),
  ]) {
    const i = needs.indexOf(p);
    if (i >= 0) needs.splice(i, 1);
  }
  return needs;
}
export function botChoice(f: Floor, slot: number) {
  const options = choices(f, slot),
    needs = demand(f);
  return (
    options.find((j) => j.to === 'Dock') ??
    queue(f)
      .map(
        (i) =>
          options.find((j) => j.bay === i) ??
          options.find(
            (j) =>
              j.part && needs.includes(j.part) && missing(f.bays[i]).includes(j.part) && j.key.startsWith('make:'),
          ),
      )
      .find(Boolean) ??
    options.find((j) => j.key.startsWith('store:') && !needs.includes(j.part!))
  );
}
