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
export type Layout = Pick<Floor, 'swapped' | 'reversed' | 'rackLeft' | 'driver' | 'counterPos'>;
// A complete, canonical proposal lets the server compare layouts and ignore late edits.
export function layoutKey(f: Layout) {
  return [f.swapped, ...f.reversed, f.rackLeft].map(Number).join('') + (f.driver ?? '-') + f.counterPos.join('');
}
export function readLayout(key: string): Layout {
  return {
    counterPos: [Number(key[5] ?? 1), Number(key[6] ?? 1)],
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
export type Job = {
  key: string;
  label: string;
  from: string;
  to: string;
  part?: Part;
  bay?: number;
  sourceBay?: number;
};
type Bay = { product: Product | null; serial: number; loaded: Part[]; ready: number | null };
export type Ticket = { ticket: number; product: Product; born: number };
function empty(serial = 0): Bay {
  return { product: null, serial, loaded: [], ready: null };
}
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
  orders: Ticket[];
  counterPos: [number, number];
  feedback: Record<string, string>;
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
function ticketFor(seed: number, set: number, index: number, ticket: number, born: number): Ticket {
  const toys = sets[set].toys;
  const deck =
    index < toys.length
      ? [0, 3, 1, 4, 2].map((n) => toys[n])
      : new Rng(seed + Math.floor(index / toys.length)).shuffle(toys);
  return { ticket, product: deck[index % deck.length], born };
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
    orders: [0, 1, 2, 3].map((i) => ticketFor(seed, set, i, i + 1, 0)),
    bays: [empty(), empty(), empty(), empty()],
    counterPos: [1, 1],
    feedback: {},
    stock: [],
    rack: [],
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
  for (const t of f.orders) t.born -= limit;
  f.set = day;
  f.dealt = 0;
  f.featured = featuredToy(day);
}

export function patience(t: Ticket, slot: number) {
  const lifetime = recipes[t.product].needs.length === 3 ? 22 : 18;
  return Math.max(0, 1 - Math.max(0, slot - t.born) / lifetime);
}
export function payout(f: Floor, i: number, slot: number) {
  const t = f.orders[i];
  return price(f, t.product) + Number(i === 0) + Math.ceil(patience(t, slot) * 2);
}
export function name(f: Layout, i: number) {
  if (i >= 2) return i === 2 ? 'Left counter' : 'Right counter';
  return (i === 0) !== f.swapped ? 'Left belt' : 'Right belt';
}
export function combine(loaded: Part[]): Product | null {
  const key = [...loaded].sort().join(',');
  return (Object.keys(recipes) as Product[]).find((t) => [...recipes[t].needs].sort().join(',') === key) ?? null;
}
const machine = (p: Part) => parts[p].machine;
export function choices(f: Floor, slot: number): Job[] {
  const jobs: Job[] = [];
  const taken = Object.values(f.trips);
  const free = (i: number) => !taken.some((j) => j.bay === i || j.sourceBay === i);
  const locked = (i: number) =>
    f.bays[i].ready !== null || taken.some((j) => j.bay === i && j.key.startsWith('build:'));
  // Only capacity, reservations and available stock constrain moves. Recipes are resolved on arrival.
  function moves(p: Part, from: string, sourceBay?: number) {
    const suffix = sourceBay !== undefined ? ':' + sourceBay : from === 'Rack' ? ':rack' : '';
    const label = parts[p].label;
    for (const [i, b] of f.bays.entries()) {
      if (i === sourceBay || locked(i) || b.loaded.length + taken.filter((j) => j.bay === i).length >= 3) continue;
      jobs.push({
        key: 'fit:' + i + ':' + b.serial + ':' + p + suffix,
        label: label + ' → ' + name(f, i),
        from,
        to: name(f, i),
        part: p,
        bay: i,
        sourceBay,
      });
    }
    if (from !== 'Rack' && f.rack.length + taken.filter((j) => j.to === 'Rack').length < 3)
      jobs.push({ key: 'store:' + p + suffix, label: 'Store ' + label, from, to: 'Rack', part: p, sourceBay });
    jobs.push({ key: 'clear:' + p + suffix, label: 'Recycle ' + label, from, to: 'Recycle', part: p, sourceBay });
  }
  for (const p of materials) {
    const m = machine(p);
    if (
      (m !== 'Bender' || f.set > 0) &&
      !taken.some((j) => j.to === m) &&
      f.stock.filter((x) => machine(x) === m).length + f.running.filter((r) => machine(r.part) === m).length < 2
    )
      jobs.push({ key: 'make:' + p, label: 'Make ' + parts[p].label, from: parts[p].source, to: m, part: p });
    if (f.stock.includes(p)) moves(p, m);
    if (f.rack.includes(p)) moves(p, 'Rack');
  }
  for (const [i, b] of f.bays.entries()) {
    const from = name(f, i);
    if (b.product && b.ready !== null && b.ready <= slot && free(i))
      jobs.push({
        key: 'ship:' + i + ':' + b.serial,
        label: 'Ship ' + recipes[b.product].label,
        from,
        to: 'Dock',
        bay: i,
      });
    if (locked(i)) continue;
    if (i < 2 && b.loaded.length && free(i))
      jobs.push({ key: 'build:' + i + ':' + b.serial, label: 'Run ' + from, from, to: from, bay: i });
    for (const p of new Set(b.loaded)) moves(p, from, i);
  }
  return jobs;
}
export function depart(f: Floor, slot: number, plans: Record<string, string>) {
  let conflict = false;
  for (let i = 0; i < f.ids.length; i++) {
    const id = f.ids[(f.priority + i) % f.ids.length],
      key = plans[id];
    if (!key || f.trips[id]) continue;
    const job = choices(f, slot).find((j) => j.key === key);
    if (!job) {
      f.notes[id] = 'Blocked · job changed';
      conflict = true;
      continue;
    }
    if (job.part && !key.startsWith('make:')) {
      const bin = job.sourceBay !== undefined ? f.bays[job.sourceBay].loaded : job.from === 'Rack' ? f.rack : f.stock;
      bin.splice(bin.indexOf(job.part), 1);
    }
    f.trips[id] = journey(f, id, job, slot);
  }
  if (conflict) f.priority = (f.priority + 1) % f.ids.length;
}
export function arrive(f: Floor, slot: number) {
  f.notes = {};
  f.feedback = {};
  const rank = (j: Trip) =>
    j.to === 'Dock' ? (f.orders.find((t) => t.product === f.bays[j.bay!].product)?.ticket ?? Infinity) : Infinity;
  const due = Object.entries(f.trips)
    .filter(([, j]) => j.arrival <= slot)
    .sort(([, a], [, b]) => a.arrival - b.arrival || rank(a) - rank(b));
  // New tickets cannot retroactively accept a wrong shipment in this batch.
  const last = f.orders.at(-1)!.ticket;
  for (const [id, job] of due) {
    delete f.trips[id];
    f.positions[id] = job.haul.at(-1)!;
    const i = job.bay!,
      b = f.bays[i],
      p = job.part!;
    if (job.to === 'Dock') {
      const k = f.orders.findIndex((t) => t.ticket <= last && t.product === b.product);
      if (k >= 0) {
        const reward = payout(f, k, slot);
        f.score += reward;
        f.orders.splice(k, 1);
        f.orders.push(ticketFor(f.seed, f.set, f.dealt++, f.orders.at(-1)!.ticket + 1, slot));
        f.feedback[id] = 'Shipped +' + reward;
      } else f.feedback[id] = 'No order · +0';
      f.bays[i] = empty(b.serial + 1);
    } else if (job.key.startsWith('build:')) {
      b.product = combine(b.loaded);
      if (b.product) b.ready = slot + (f.driver === i ? 0 : 1);
      else f.feedback[id] = 'Parts don’t fit';
    } else if (b) b.loaded.push(p);
    else if (job.to === 'Rack') f.rack.push(p);
    else if (job.to !== 'Recycle') f.running.push({ part: p, ready: slot + parts[p].cycles });
  }
  for (const r of f.running) if (r.ready <= slot) f.stock.push(r.part);
  f.running = f.running.filter((r) => r.ready > slot);
}
// Practice workers plan from physical stock. No ticket assignments are sent to human players.
export function botChoice(f: Floor, slot: number) {
  const opts = choices(f, slot),
    taken = Object.values(f.trips);
  const ship = opts.find((j) => j.to === 'Dock' && f.orders.some((t) => t.product === f.bays[j.bay!].product));
  if (ship) return ship;
  const reserved = new Set<number>();
  const lines = f.bays
    .slice(0, 2)
    .map((b, i) => ({ i, loaded: [...b.loaded, ...taken.filter((j) => j.bay === i && j.part).map((j) => j.part!)] }))
    .sort((a, b) => b.loaded.length - a.loaded.length);
  for (const { i, loaded } of lines) {
    const k = f.orders.findIndex(
      (t, n) =>
        !reserved.has(n) &&
        new Set(loaded).size === loaded.length &&
        loaded.every((p) => (recipes[t.product].needs as Part[]).includes(p)),
    );
    if (k < 0) continue;
    reserved.add(k);
    if (f.bays[i].product) continue;
    const need = recipes[f.orders[k].product].needs.filter((p) => !loaded.includes(p));
    const action = opts.find(
      (j) =>
        j.bay === i &&
        (need.length === 0
          ? j.key.startsWith('build:')
          : j.part && need.includes(j.part) && (j.sourceBay === undefined || j.sourceBay >= 2)),
    );
    if (action) return action;
    for (const p of need) {
      if (f.running.some((r) => r.part === p) || taken.some((j) => j.part === p)) continue;
      const make = opts.find((j) => j.key === 'make:' + p);
      if (make) return make;
    }
  }
  return opts.find((j) => j.key.startsWith('store:') && j.sourceBay === undefined);
}
