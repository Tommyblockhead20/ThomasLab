import { journey, spawn, spot, along, walk, speed, distance, defaultPlace, pieceCenter, fitLayout, PIECES, type Trip, type Point, type Piece, type Cell } from './travel';
import { Rng } from '../rng';
import { hasPerk, machineSpots } from './upgrades';

export const parts = {
  hook: { source: 'Metal', machine: 'Bender', label: 'Hook', cycles: 1 },
  rails: { source: 'Metal', machine: 'Bender', label: 'Runners', cycles: 1 },
  chassis: { source: 'Timber', machine: 'Saw', label: 'Chassis', cycles: 1 },
  wheels: { source: 'Metal', machine: 'Press', label: 'Wheels', cycles: 1 },
  boiler: { source: 'Dowel', machine: 'Lathe', label: 'Smokestack', cycles: 1 },
  hull: { source: 'Timber', machine: 'Saw', label: 'Hull', cycles: 1 },
  wing: { source: 'Timber', machine: 'Saw', label: 'Wings', cycles: 1 },
  body: { source: 'Dowel', machine: 'Lathe', label: 'Body', cycles: 1 },
  fins: { source: 'Metal', machine: 'Press', label: 'Fins', cycles: 1 },
  canopy: { source: 'Plastic', machine: 'Molder', label: 'Canopy', cycles: 1 },
  shell: { source: 'Plastic', machine: 'Molder', label: 'Shell', cycles: 1 },
  sail: { source: 'Fabric', machine: 'Sewing', label: 'Sail', cycles: 1 },
  banner: { source: 'Fabric', machine: 'Sewing', label: 'Banner', cycles: 1 },
  tower: { source: 'Dowel', machine: 'Lathe', label: 'Tower', cycles: 1 },
  rotor: { source: 'Metal', machine: 'Press', label: 'Rotor', cycles: 1 },
  skids: { source: 'Timber', machine: 'Saw', label: 'Wooden runners', cycles: 1 },
  blank: { source: 'Dowel', machine: 'Lathe', label: 'Rod blank', cycles: 1 },
  hub: { source: 'Metal', machine: 'Press', label: 'Sail hub', cycles: 1 },
  prop: { source: 'Metal', machine: 'Press', label: 'Propeller', cycles: 1 },
};
export const profiles = {
  hook: 'Deep bend',
  rails: 'Shallow bend',
  chassis: 'Straight cut',
  wheels: 'Round die',
  boiler: 'Stepped turn',
  hull: 'Bevel cuts',
  wing: 'Angle cut',
  body: 'Tapered turn',
  fins: 'Triangle die',
  tower: 'Tower turn',
  rotor: 'Rotor die',
  skids: 'Runner cuts',
  blank: 'Long taper',
  hub: 'Hub die',
  prop: 'Cross die',
  canopy: 'Dome mold',
  shell: 'Oval mold',
  sail: 'Diagonal seam',
  banner: 'Straight seam',
} satisfies Record<string, string>;
export type Part = keyof typeof parts;
export const recipes = {
  cart: { label: 'Cart', needs: ['chassis', 'wheels'], value: 3 },
  boat: { label: 'Tugboat', needs: ['hull', 'boiler'], value: 3 },
  train: { label: 'Locomotive', needs: ['chassis', 'wheels', 'boiler'], value: 5 },
  rocket: { label: 'Rocket', needs: ['body', 'fins'], value: 3 },
  plane: { label: 'Airplane', needs: ['body', 'wing', 'prop'], value: 5 },
  sled: { label: 'Sled', needs: ['chassis', 'skids'], value: 3 },
  crane: { label: 'Crane', needs: ['chassis', 'wheels', 'hook'], value: 5 },
  heli: { label: 'Helicopter', needs: ['body', 'rotor', 'rails'], value: 5 },
  rod: { label: 'Fishing rod', needs: ['blank', 'hook'], value: 3 },
  sailboat: { label: 'Sailboat', needs: ['hull', 'sail'], value: 3 },
  racer: { label: 'Race car', needs: ['wheels', 'chassis', 'canopy'], value: 5 },
  turtle: { label: 'Pull-along turtle', needs: ['wheels', 'shell'], value: 3 },
  parade: { label: 'Parade float', needs: ['chassis', 'wheels', 'banner'], value: 5 },
  glider: { label: 'Glider', needs: ['wing', 'body', 'canopy'], value: 5 },
  windmill: { label: 'Windmill', needs: ['tower', 'hub', 'sail'], value: 5 },
} satisfies Record<string, { label: string; needs: Part[]; value: number }>;
export type Product = keyof typeof recipes;
export const legacySets: { name: string; toys: Product[] }[] = [
  { name: 'Classics', toys: ['cart', 'rocket', 'train', 'boat', 'plane'] },
  { name: 'Rescue', toys: ['crane', 'racer', 'heli', 'turtle', 'rod'] },
  { name: 'Snow day', toys: ['sled', 'parade', 'boat', 'heli', 'crane'] },
  { name: 'Lakeside', toys: ['rod', 'train', 'sailboat', 'windmill', 'rocket'] },
  { name: 'Air show', toys: ['heli', 'glider', 'windmill', 'plane', 'racer'] },
];
type Rotation = { name: string; toys: Product[] };
const starters: Product[] = ['sled', 'cart'];
const woodshop: Product[] = [...starters, 'boat', 'rocket', 'train'];
const metalwork: Product[] = [...woodshop, 'plane', 'crane', 'heli', 'rod'];
const molding: Product[] = [...metalwork, 'racer', 'turtle', 'glider'];
export const sets: Rotation[] = [
  { name: 'Starter bench', toys: starters },
  { name: 'Woodshop', toys: woodshop },
  { name: 'Metalwork', toys: metalwork },
  { name: 'Molding shop', toys: molding },
  { name: 'Full workshop', toys: [...molding, 'sailboat', 'parade', 'windmill'] },
];
export function rotationFor(round: number, difficulty: unknown) {
  const start = difficulty === 'expert' ? 4 : difficulty === 'standard' ? 2 : 0;
  return Math.min(sets.length - 1, start + round);
}
export function featuredToy(day: number) {
  return sets[day].toys[1];
}
export type Layout = Pick<Floor, 'place' | 'reversed' | 'driver'>;
// A complete, canonical proposal lets the server compare layouts and ignore late edits:
// two digits (column, row) per piece in PIECES order, then the belt directions, then the driver ('-' for none).
export function layoutKey(f: Layout) {
  return PIECES.map((p) => f.place[p].join('')).join('') + f.reversed.map(Number).join('') + (f.driver ?? '-');
}
// Built on first use: travel.ts and sim.ts import each other.
export const layoutPattern = { test: (key: string) => new RegExp(`^([0-7][0-5]){${PIECES.length}}[01]{2}[-01]$`).test(key) };
export function readLayout(key: string): Layout {
  const n = PIECES.length * 2;
  return {
    place: Object.fromEntries(PIECES.map((p, i) => [p, [Number(key[i * 2]), Number(key[i * 2 + 1])]])) as Record<Piece, Cell>,
    reversed: [key[n] === '1', key[n + 1] === '1'],
    driver: key[n + 2] === '-' || key[n + 2] === undefined ? null : Number(key[n + 2]),
  };
}
/** Belt travel: +1 runs toward higher columns. The first belt starts running right, the second left. */
export function direction(f: Pick<Layout, 'reversed'>, i: number) {
  return (i === 0) !== f.reversed[i] ? 1 : -1;
}
const materials = Object.keys(parts) as Part[];
export const rawStock = ['Timber', 'Dowel', 'Metal', 'Plastic', 'Fabric'] as const;
type Raw = (typeof rawStock)[number];
export type Machine = (typeof parts)[Part]['machine'];
export const machines = ['Saw', 'Lathe', 'Press', 'Bender', 'Molder', 'Sewing'] as const;
export function machinesFor(set: number) {
  const unlockOrder = ['Saw', 'Press', 'Lathe', 'Bender', 'Molder', 'Sewing'] as const;
  return unlockOrder.slice(0, set + 2);
}
export type Item = Raw | Part | Product;
type Operation = 'pick' | 'place' | 'run' | 'deliver' | 'trash' | 'walk';
export type Job = {
  op?: Operation;
  cargo?: Item;
  raw?: Raw;
  key: string;
  label: string;
  from: string;
  to: string;
  part?: Part;
  bay?: number;
  sourceBay?: number;
};
type Bay = { product: Product | null; serial: number; /** Who started the belt: a dock chute credits them with the sale. */ by?: string; loaded: Part[]; raw: Raw[]; ready: number | null };
export type Ticket = { ticket: number; product: Product; born: number; due?: number };
function empty(serial = 0): Bay {
  return { product: null, serial, loaded: [], raw: [], ready: null };
}
export type Floor = {
  ids: string[];
  score: number;
  set: number;
  /** Square (column, row) of every piece; belts give their leftmost square. See travel.ts. */
  place: Record<Piece, Cell>;
  reversed: [boolean, boolean];
  driver: number | null;
  featured?: Product;
  /** Next day mode: what this crew has bought overnight (see upgrades.ts), and the gears it has left. */
  perks: string[];
  gears: number;
  /** Next day mode: the toy line this crew specialises in. */
  line?: Product;
  bays: Bay[];
  orders: Ticket[];
  feedback: Record<string, string>;
  stock: Part[];
  rack: Part[];
  held: Partial<Record<string, Item>>;
  locations: Record<string, string>;
  /** Who has a tool open right now, and at which station. Teammates leave that job alone. */
  using: Record<string, string>;
  /** Toys sold this shift, for the end-of-shift screen. */
  shipped: { product: Product; paid: number; by: string }[];
  version: number;
  inputs: Partial<Record<Machine, Item>>;
  manual: boolean;
  running: { part: Part; ready: number }[];
  positions: Record<string, Point>;
  trips: Record<string, Trip>;
  notes: Record<string, string>;
  priority: number;
  seed: number;
  dealt: number;
  nextOrder: number;
  lastTicket: number;
  missed: number;
  limit: number;
};
// Both crews draw the same sequence, even if they clear different stations.
function ticketFor(seed: number, set: number, index: number, ticket: number, born: number): Ticket {
  const toys = legacySets[set].toys;
  const deck =
    index < toys.length
      ? [0, 3, 1, 4, 2].map((n) => toys[n])
      : new Rng(seed + Math.floor(index / toys.length)).shuffle(toys);
  return { ticket, product: deck[index % deck.length], born };
}
/**
 * One person running a whole workshop: orders come further apart and wait longer, nothing takes time to make, and what you make lands
 * in your hands. (In a crew, a finished part waits at the machine for whoever is free.)
 */
export const alone = (f: Pick<Floor, 'ids' | 'manual'>) => f.manual && f.ids.length === 1;
const SOLO_GAP = 1.6, SOLO_PATIENCE = 1.4;
/** A crew always has at least this many orders to work on. */
const openOrders = (f: Pick<Floor, 'ids'>) => (f.ids.length >= 4 ? 2 : 1);
export const lateFee = 2;
/** What an expired order costs this crew. */
export const lateCost = (f: Pick<Floor, 'perks'>) => (hasPerk(f, 'cover') ? 0 : lateFee);
const orderGap = [12, 11, 9, 8, 7];
function releaseOrder(f: Floor, slot: number) {
  const toys = sets[f.set].toys;
  const index = f.dealt++;
  const rng = new Rng(f.seed + Math.floor(index / toys.length) * 31);
  // The first shift always starts with the one-material sled, followed by the cart.
  // A crew's chosen toy line goes in the deck twice.
  const pool = f.line && toys.includes(f.line) ? [...toys, f.line] : toys;
  const deck = f.set === 0 && index < 2 ? toys : rng.shuffle([...pool]);
  const product = deck[index % deck.length];
  const lifetime =
    Math.round(([24, 23, 21, 20, 19][f.set] + (recipes[product].needs.length === 3 ? 4 : 0)) * (alone(f) ? SOLO_PATIENCE : 1)) + (hasPerk(f, 'patience') ? 5 : 0) - (hasPerk(f, 'bell') ? 5 : 0);
  f.orders.push({ ticket: ++f.lastTicket, product, born: slot, due: slot + lifetime });
  // Four pairs of hands need more to do, and one pair less.
  f.nextOrder = slot + Math.round((orderGap[f.set] + new Rng(f.seed + index * 37).int(3)) * (f.ids.length >= 4 ? 0.6 : alone(f) ? SOLO_GAP : 1));
}
export function floor(ids: string[], seed: number, set = 0, manual = false, limit = Infinity): Floor {
  const f: Floor = {
    ids,
    seed,
    dealt: manual ? 0 : 4,
    lastTicket: manual ? 0 : 4,
    nextOrder: 0,
    missed: 0,
    limit,
    score: 0,
    set,
    place: { ...defaultPlace },
    reversed: [false, false],
    driver: null,
    positions: {},
    orders: manual ? [] : [0, 1, 2, 3].map((i) => ticketFor(seed, set, i, i + 1, 0)),
    bays: [empty(), empty(), empty(), empty()],
    perks: [],
    gears: 0,
    feedback: {},
    stock: [],
    rack: [],
    manual,
    held: {},
    locations: {},
    using: {},
    shipped: [],
    version: 0,
    inputs: {},
    running: [],
    trips: {},
    notes: {},
    priority: 0,
  };
  f.positions = Object.fromEntries(ids.map((id, i) => [id, spawn(f, i)]));
  if (manual) for (let n = 0; n < openOrders(f); n++) releaseOrder(f, 0);
  return f;
}
/** Puts a chosen layout in place (repaired for this floor's tools) and steps the crew back onto open floor. */
export function applyLayout(f: Floor, layout: Layout) {
  const fitted = fitLayout({ place: layout.place, reversed: layout.reversed, driver: layout.driver }, machinesFor(f.set));
  f.place = { ...fitted.place };
  f.reversed = [...fitted.reversed] as [boolean, boolean];
  f.driver = fitted.driver;
  f.positions = Object.fromEntries(f.ids.map((id, i) => [id, spawn(f, i)]));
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
  if (rotate && ids.length === 6 && size === 3) {
    const groups = [
      [0, 1, 2],
      [0, 3, 4],
      [0, 2, 5],
      [0, 1, 4],
      [0, 3, 5],
    ];
    const first = groups[match % groups.length];
    return [first.map((i) => ids[i]), ids.filter((_, i) => !first.includes(i))];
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
  return recipes[p].value + (f.featured === p ? 1 : 0) + (f.line === p ? (hasPerk(f, 'brand') ? 6 : 3) : 0);
}
// Next day mode's overnight upgrades live in upgrades.ts; these are the places where they change the rules.
export { perkInfo, perkOffers, hasPerk, ownedPerks, machineSpots, toolSteps } from './upgrades';
export function nextDay(f: Floor, limit: number, day: number) {
  for (const job of Object.values(f.trips)) {
    job.start -= limit;
    job.arrival -= limit;
  }
  // Unfinished work keeps exactly its remaining processing time.
  for (const r of f.running) r.ready = Math.max(0, r.ready - limit);
  for (const b of f.bays) if (b.ready !== null) b.ready = Math.max(0, b.ready - limit);
  f.notes = {};
  f.using = {};
  f.shipped = [];
  for (const t of f.orders) {
    t.born -= limit;
    if (t.due !== undefined) t.due -= limit;
  }
  f.nextOrder = 0;
  f.set = day;
  // Tools unlocked today need floor space: anything in their way shifts to the nearest open square.
  f.place = { ...fitLayout(f, machinesFor(day)).place };
  f.dealt = 0;
  f.featured = f.manual ? featuredToy(day) : legacySets[day].toys[1];
}

export function patience(t: Ticket, slot: number) {
  const lifetime = t.due === undefined ? (recipes[t.product].needs.length === 3 ? 22 : 18) : t.due - t.born;
  return Math.max(0, 1 - Math.max(0, slot - t.born) / lifetime);
}
export function payout(f: Floor, i: number, slot: number) {
  const t = f.orders[i];
  const left = patience(t, slot);
  return price(f, t.product) + (i === 0 ? (hasPerk(f, 'wrap') ? 3 : 1) : 0) + Math.ceil(left * 2) + (hasPerk(f, 'bell') && left >= 0.6 ? 2 : 0);
}
/** Belts and counters are called Left/Right by where they stand (further left, or further back on a tie). */
export function name(f: Pick<Layout, 'place'>, i: number) {
  const kind = i < 2 ? 'belt' : 'counter';
  const [a, b] = i < 2 ? (['belt0', 'belt1'] as const) : (['counter0', 'counter1'] as const);
  const [ax, az] = pieceCenter(f, a),
    [bx, bz] = pieceCenter(f, b);
  const firstLeft = ax < bx || (ax === bx && az <= bz);
  return ((i % 2 === 0) === firstLeft ? 'Left ' : 'Right ') + kind;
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
  const full = (i: number) =>
    f.bays[i].loaded.length + f.bays[i].raw.length + taken.filter((j) => j.bay === i).length >= 3;
  for (const i of [2, 3]) {
    const counter = name(f, i);
    if (!full(i))
      for (const raw of rawStock)
        jobs.push({
          key: 'stage:' + raw + ':' + i,
          raw,
          from: raw,
          to: counter,
          bay: i,
          label: raw + ' → ' + counter,
        });
    for (const raw of new Set(f.bays[i].raw))
      jobs.push({
        key: 'discard:' + raw + ':' + i,
        raw,
        from: counter,
        to: 'Recycle',
        sourceBay: i,
        label: 'Recycle ' + raw,
      });
  }
  function moves(p: Part, from: string, sourceBay?: number) {
    const suffix = sourceBay !== undefined ? ':' + sourceBay : from === 'Rack' ? ':rack' : '';
    const label = parts[p].label;
    for (const [i, b] of f.bays.entries()) {
      if (i === sourceBay || locked(i) || full(i)) continue;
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
      (!f.set ? m !== 'Bender' && m !== 'Molder' && m !== 'Sewing' : true) &&
      !taken.some((j) => j.to === m) &&
      f.stock.filter((x) => machine(x) === m).length + f.running.filter((r) => machine(r.part) === m).length < 2
    ) {
      const make = { key: 'make:' + p, label: 'Make ' + parts[p].label, from: parts[p].source, to: m, part: p };
      jobs.push(make);
      for (const i of [2, 3])
        for (const raw of new Set(f.bays[i].raw))
          if (raw === make.from) jobs.push({ ...make, raw, sourceBay: i, from: name(f, i), key: make.key + ':' + i });
    }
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
/** Belts and counters hold this many. */
export const BENCH_SPOTS = 3;
export const running = (f: Floor, m: string) => f.running.find((r) => parts[r.part].machine === m);
const load = (f: Floor, m: Machine) =>
  (f.inputs[m] ? 1 : 0) +
  f.stock.filter((p) => parts[p].machine === m).length +
  f.running.filter((r) => parts[r.part].machine === m).length;
/** The teammate with a tool open at this station, if any. */
export const userOf = (f: Floor, id: string, place: string) => f.ids.find((o) => o !== id && f.using[o] === place);
export function manualChoices(f: Floor, id: string, slot: number): Job[] {
  const jobs: Job[] = [];
  const busy = Object.values(f.trips).filter((j) => j.op !== 'walk');
  const held = f.held[id];
  const allowedParts = [...new Set(sets[f.set].toys.flatMap((toy) => recipes[toy].needs))];
  const add = (op: Operation, from: string, label: string, cargo?: Item, sourceBay?: number, part?: Part) => {
    jobs.push({
      op,
      key: op + ':' + (sourceBay ?? from) + ':' + (part ?? cargo ?? ''),
      label,
      from,
      to: from,
      cargo,
      sourceBay,
      part,
    });
  };
  if (!held)
    for (const raw of rawStock) {
      if (!allowedParts.some((p) => parts[p].source === raw)) continue;
      add('pick', raw, 'Pick up ' + raw, raw);
    }
  for (const [i, b] of f.bays.entries()) {
    if (busy.some((j) => j.bay === i || j.sourceBay === i)) continue;
    const from = name(f, i);
    if (userOf(f, id, from)) continue;
    if (b.product) {
      if (!held && b.ready !== null && b.ready <= slot)
        add('pick', from + ' out', 'Pick up ' + recipes[b.product].label, b.product, i);
      continue;
    }
    if (held) {
      if (b.loaded.length + b.raw.length < BENCH_SPOTS && !(held in recipes)) add('place', from, 'Put on ' + from, held, i);
    } else {
      for (const item of new Set([...b.raw, ...b.loaded])) add('pick', from, 'Pick up ' + itemLabel(item), item, i);
      if (i < 2 && (b.loaded.length || b.raw.length))
        jobs.push({ key: 'build:' + i + ':' + b.serial, label: 'Run ' + from, from, to: from, bay: i });
    }
  }
  for (const machine of machinesFor(f.set)) {
    if (busy.some((j) => j.from === machine)) continue;
    const input = f.inputs[machine];
    const outputs = f.stock.filter((p) => parts[p].machine === machine);
    // The second spot takes the next material while the first part is still being made or waiting to be collected.
    // Alone, you are always standing at the machine with the part it just made: don't offer to put it back.
    if (held && !input && load(f, machine) < machineSpots(f) && !(alone(f) && held in parts)) add('place', machine, 'Put in ' + machine, held);
    if (held) continue;
    if (input && !userOf(f, id, machine)) {
      if (!running(f, machine))
        for (const part of allowedParts.filter((p) => parts[p].machine === machine && parts[p].source === input))
          add('run', machine, 'Make ' + parts[part].label + ' · ' + profiles[part].toLowerCase(), undefined, undefined, part);
      add('pick', machine, 'Take out ' + itemLabel(input), input);
    }
    for (const part of new Set(outputs)) add('pick', machine, 'Pick up ' + itemLabel(part), part);
  }
  if (held && held in recipes) add('deliver', 'Dock', 'Ship at dock', held);
  if (held) add('trash', 'Recycle', 'Recycle', held);
  return jobs;
}

export function itemLabel(item: Item) {
  return parts[item as Part]?.label ?? recipes[item as Product]?.label ?? item;
}

function finishOperation(f: Floor, id: string, job: Job, slot: number, last: number) {
  const item = job.cargo!;
  const bay = job.sourceBay === undefined ? undefined : f.bays[job.sourceBay];
  const machine = job.from as Machine;
  if (job.op === 'walk') {
    f.locations[id] = job.to;
    return;
  }
  if (job.op === 'pick') {
    if (bay) {
      if (bay.product) {
        f.bays[job.sourceBay!] = empty(bay.serial + 1);
      } else if (item in parts) bay.loaded.splice(bay.loaded.indexOf(item as Part), 1);
      else bay.raw.splice(bay.raw.indexOf(item as Raw), 1);
    } else if (f.inputs[machine] === item) delete f.inputs[machine];
    else if (item in parts) f.stock.splice(f.stock.indexOf(item as Part), 1);
    f.held[id] = item;
  } else if (job.op === 'place') {
    if (bay) {
      if (item in parts) bay.loaded.push(item as Part);
      else bay.raw.push(item as Raw);
    } else f.inputs[machine] = item;
    delete f.held[id];
  } else if (job.op === 'run') {
    const part = job.part!;
    if (f.inputs[machine] !== parts[part].source) {
      f.feedback[id] = 'Material does not fit';
      return;
    }
    delete f.inputs[machine];
    let made = hasPerk(f, 'double') ? Math.min(2, machineSpots(f) - load(f, machine)) : 1;
    if (alone(f)) {
      f.held[id] = part;
      made--;
    }
    for (let n = 0; n < made; n++)
      if (alone(f) || hasPerk(f, 'turbo:' + machine)) f.stock.push(part);
      else f.running.push({ part, ready: slot + parts[part].cycles });
  } else {
    if (job.op === 'deliver') ship(f, id, item as Product, slot, last);
    delete f.held[id];
  }
}

export type StationInfo = {
  /** What is sitting here, one entry per spot. Empty when the place has no storage. */
  spots: ({ item: Item; state: 'waiting' | 'working' | 'ready' } | null)[];
  /** The part or toy being made right now. */
  making?: Item;
  /** A teammate has a tool open here. */
  user?: string;
  full: boolean;
  /** Why there is little to do here, or what to bring. */
  text: string;
};
/** What a worker standing at `place` should know about it. */
export function stationInfo(f: Floor, id: string, place: string, slot: number): StationInfo {
  const held = f.held[id];
  const info = (text: string, more: Partial<StationInfo> = {}): StationInfo => ({ spots: [], full: false, text, ...more });
  const fill = (spots: StationInfo['spots'], size: number) => [...spots, ...Array(Math.max(0, size - spots.length)).fill(null)];
  if (machinesFor(f.set).some((m) => m === place)) {
    const m = place as Machine;
    const input = f.inputs[m],
      busy = running(f, m);
    const spots = fill(
      [
        ...f.stock.filter((p) => parts[p].machine === m).map((item) => ({ item, state: 'ready' as const })),
        ...f.running.filter((r) => parts[r.part].machine === m).map((r) => ({ item: r.part, state: 'working' as const })),
        ...(input ? [{ item: input, state: 'waiting' as const }] : []),
      ],
      machineSpots(f),
    );
    const full = spots.every(Boolean);
    const user = userOf(f, id, place);
    const source = Object.values(parts).find((p) => p.machine === m)!.source;
    const ready = spots.some((s) => s?.state === 'ready');
    const text = held
      ? alone(f) && held in parts
        ? 'Take it to a belt.'
        : full
        ? `The ${m} is full.${ready ? ' Empty your hands, then take a part.' : ''}`
        : input
          ? `The ${m} already has material waiting.`
          : held !== source
            ? `The ${m} works with ${source}, not ${itemLabel(held)}.`
            : ''
      : full && ready
        ? `The ${m} is full. Take a finished part to free it up.`
        : !input && !ready
          ? busy
            ? `Bring more ${source} for the next one.`
            : `Empty. Bring ${source}.`
          : input && input !== source
            ? `The ${m} can't use ${itemLabel(input)}. Take it out.`
            : '';
    return info(text, { spots, making: busy?.part, user, full });
  }
  const out = place.endsWith(' out');
  const i = f.bays.findIndex((_, n) => name(f, n) === (out ? place.slice(0, -4) : place));
  if (i >= 0) {
    const b = f.bays[i];
    const making = b.product && b.ready !== null && b.ready > slot ? b.product : undefined;
    if (out) {
      const done = b.product && !making;
      return info(making ? '' : !done ? 'Nothing finished yet.' : held ? 'Your hands are full.' : '', {
        spots: [done ? { item: b.product!, state: 'ready' } : null],
        making,
      });
    }
    const items = b.product ? [] : [...b.loaded, ...b.raw];
    const full = items.length >= BENCH_SPOTS;
    const text = making
      ? ''
      : b.product
        ? 'A finished toy is blocking the belt. Pick it up at Belt out.'
        : held
          ? held in recipes
            ? 'Finished toys go to the dock.'
            : full
              ? 'Full. Take something off first.'
              : ''
          : items.length
            ? ''
            : i < 2
              ? 'Empty. Bring finished parts.'
              : alone(f)
                ? 'Empty. Put things down here for later.'
                : 'Empty. Put things down here for your crew.';
    return info(text, {
      spots: fill(items.map((item) => ({ item, state: 'waiting' as const })), BENCH_SPOTS),
      making,
      user: userOf(f, id, place),
      full,
    });
  }
  if (place === 'Dock') return info(!held ? 'Bring finished toys here.' : held in recipes ? '' : 'Only finished toys ship.');
  if (place === 'Recycle') return info(held ? '' : 'Nothing to recycle.');
  // At a supply shelf: straight after picking up, say where this material goes.
  if (held && held === place) {
    const uses = machinesFor(f.set).filter((m) => Object.values(parts).some((p) => p.machine === m && p.source === held));
    return info(`Take it to the ${uses.join(' or ')}.`);
  }
  return info(held ? 'Your hands are full.' : '');
}

export function destinations(f: Floor) {
  const tools = machinesFor(f.set);
  return [
    'Timber',
    'Saw',
    'Metal',
    'Press',
    ...(tools.includes('Lathe') ? ['Dowel', 'Lathe'] : []),
    ...tools.filter((m) => m === 'Bender'),
    ...(tools.includes('Molder') ? ['Plastic', 'Molder'] : []),
    ...(tools.includes('Sewing') ? ['Fabric', 'Sewing'] : []),
    'Left counter',
    'Right counter',
    'Left belt',
    ...(alone(f) ? [] : ['Left belt out']),
    'Right belt',
    ...(alone(f) ? [] : ['Right belt out']),
    'Dock',
    'Recycle',
  ];
}
export function localChoices(f: Floor, id: string, slot: number) {
  return f.trips[id] ? [] : manualChoices(f, id, slot).filter((j) => j.from === f.locations[id]);
}
/** Where a worker is right now, part-way along a walk if they are on one. */
export function whereNow(f: Floor, id: string, time: number): Point {
  const trip = f.trips[id];
  if (!trip || trip.op !== 'walk') return f.positions[id];
  return along(trip.approach, ((time - trip.start) * 6) / trip.seconds);
}
// A walk reserves the player only. Stations remain usable by teammates.
// Starting a new walk mid-walk turns the worker around from where they are now.
export function startWalk(f: Floor, id: string, target: string, time: number) {
  const bay = f.bays.findIndex((_, i) => name(f, i) === target || name(f, i) + ' out' === target);
  const from = whereNow(f, id, time),
    end = spot(f, target, from);
  f.positions[id] = from;
  const approach = walk(from, end, f);
  const seconds = Math.max(0.35, distance(approach) / speed(f));
  f.trips[id] = {
    key: 'walk:' + target,
    label: 'Walk to ' + target,
    op: 'walk',
    from: target,
    to: target,
    sourceBay: bay >= 0 ? bay : undefined,
    approach,
    haul: [end, end],
    pickup: seconds,
    seconds,
    start: time,
    arrival: time + seconds / 6,
  };
  delete f.locations[id];
  delete f.using[id];
  f.version++;
}
export function finishWalk(f: Floor, id: string) {
  const trip = f.trips[id];
  f.positions[id] = trip.haul.at(-1)!;
  f.locations[id] = trip.to;
  delete f.trips[id];
  f.version++;
}
export function performLocal(f: Floor, id: string, job: Job, slot: number) {
  delete f.feedback[id];
  delete f.using[id];
  if (job.op) finishOperation(f, id, job, slot, f.lastTicket);
  else {
    const b = f.bays[job.bay!];
    b.product = b.raw.length ? null : combine(b.loaded);
    b.by = id;
    if (b.product) b.ready = slot + (alone(f) || f.driver === job.bay || hasPerk(f, 'twin') ? 0 : 1);
    else f.feedback[id] = 'Parts don’t fit';
  }
  automate(f, slot);
  // Whatever a dock chute didn't take goes straight into your hands.
  const done = alone(f) && !job.op ? f.bays[job.bay!] : undefined;
  if (done?.product) {
    f.held[id] = done.product;
    f.bays[job.bay!] = empty(done.serial + 1);
  }
  f.version++;
}

function ship(f: Floor, id: string, product: Product, slot: number, last: number) {
  const k = f.orders.findIndex((t) => t.ticket <= last && t.product === product);
  if (k < 0) {
    // A shop window sells what nobody ordered.
    const paid = hasPerk(f, 'window') ? recipes[product].needs.length : 0;
    f.score += paid;
    if (paid) f.shipped.push({ product, paid, by: id });
    f.feedback[id] = paid ? 'Sold in the window +' + paid : 'No order · +0';
    return;
  }
  const reward = payout(f, k, slot);
  f.score += reward;
  f.orders.splice(k, 1);
  f.shipped.push({ product, paid: reward, by: id });
  if (!f.manual) f.orders.push(ticketFor(f.seed, f.set, f.dealt++, ++f.lastTicket, slot));
  // A crew that clears the board gets the next order now instead of waiting for the schedule.
  else if (f.orders.length < openOrders(f)) releaseOrder(f, slot);
  f.feedback[id] = 'Shipped +' + reward;
}

/** What the workshop does by itself: feeders load machines, and a dock chute ships finished toys that have an order. */
export function automate(f: Floor, slot: number) {
  for (const m of machinesFor(f.set))
    if (hasPerk(f, 'feed:' + m) && !f.inputs[m] && load(f, m) < machineSpots(f) && !Object.values(f.using).includes(m))
      f.inputs[m] = Object.values(parts).find((p) => p.machine === m)!.source as Raw;
  if (!hasPerk(f, 'chute')) return;
  for (const i of [0, 1]) {
    const b = f.bays[i];
    if (!b.product || b.ready === null || b.ready > slot || !f.orders.some((t) => t.product === b.product)) continue;
    ship(f, b.by && f.ids.includes(b.by) ? b.by : f.ids[0], b.product, slot, f.lastTicket);
    f.bays[i] = empty(b.serial + 1);
  }
}

export function depart(f: Floor, slot: number, plans: Record<string, string>) {
  let conflict = false;
  for (let i = 0; i < f.ids.length; i++) {
    const id = f.ids[(f.priority + i) % f.ids.length],
      key = plans[id];
    if (!key || f.trips[id]) continue;
    const job = (f.manual ? manualChoices(f, id, slot) : choices(f, slot)).find((j) => j.key === key);
    if (!job) {
      f.notes[id] = 'Blocked · job changed';
      conflict = true;
      continue;
    }
    if (!job.op && job.raw && job.sourceBay !== undefined) {
      const bin = f.bays[job.sourceBay].raw;
      bin.splice(bin.indexOf(job.raw), 1);
    } else if (!job.op && job.part && !key.startsWith('make:')) {
      const bin = job.sourceBay !== undefined ? f.bays[job.sourceBay].loaded : job.from === 'Rack' ? f.rack : f.stock;
      bin.splice(bin.indexOf(job.part), 1);
    }
    f.trips[id] = journey(f, id, job, slot);
  }
  if (conflict) f.priority = (f.priority + 1) % f.ids.length;
}
function expireOrders(f: Floor, keep: (ticket: Ticket) => boolean) {
  const live = f.orders.filter(keep);
  const missed = f.orders.length - live.length;
  f.orders = live;
  f.missed += missed;
  f.score -= lateCost(f) * missed;
}

/** End of shift: orders still inside their timer just leave. Only tickets that ran out during the shift cost a fee. */
export function closeOrders(f: Floor) {
  if (f.manual) f.orders = [];
}

export function arrive(f: Floor, slot: number) {
  f.notes = {};
  f.feedback = {};
  const rank = (j: Trip) =>
    j.to === 'Dock'
      ? (f.orders.find((t) => t.product === (j.op ? j.cargo : f.bays[j.bay!].product))?.ticket ?? Infinity)
      : Infinity;
  const due = Object.entries(f.trips)
    .filter(([, j]) => j.arrival <= slot)
    .sort(([, a], [, b]) => a.arrival - b.arrival || rank(a) - rank(b));
  // New tickets cannot retroactively accept a wrong shipment in this batch.
  if (f.manual) expireOrders(f, (t) => t.due === undefined || t.due > slot);
  const last = f.orders.at(-1)?.ticket ?? 0;
  for (const [id, job] of due) {
    delete f.trips[id];
    f.positions[id] = job.haul.at(-1)!;
    const i = job.bay!,
      b = f.bays[i],
      p = job.part!;
    if (job.op) {
      finishOperation(f, id, job, slot, last);
      continue;
    }
    if (job.to === 'Dock') {
      ship(f, id, b.product!, slot, last);
      f.bays[i] = empty(b.serial + 1);
    } else if (job.key.startsWith('build:')) {
      b.product = b.raw.length ? null : combine(b.loaded);
      if (b.product) b.ready = slot + (f.driver === i || hasPerk(f, 'twin') ? 0 : 1);
      else f.feedback[id] = 'Parts don’t fit';
    } else if (b && job.raw) b.raw.push(job.raw);
    else if (b) b.loaded.push(p);
    else if (job.to === 'Rack') f.rack.push(p);
    else if (job.to !== 'Recycle') f.running.push({ part: p, ready: slot + parts[p].cycles });
  }
  for (const r of f.running) if (r.ready <= slot) f.stock.push(r.part);
  f.running = f.running.filter((r) => r.ready > slot);
  if (f.manual) automate(f, slot);
  // Scheduled orders stop near closing, but a crew with nothing to do always gets one.
  if (f.manual && ((slot >= f.nextOrder && slot <= f.limit - 13) || f.orders.length < openOrders(f))) releaseOrder(f, slot);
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

/** `leave`: stations where a person is working. A bot doesn't finish their job or take what they loaded. */
export function manualBotChoice(f: Floor, id: string, slot: number, reserved: Job[] = [], leave: string[] = []) {
  const theirs = (j: Job) =>
    leave.includes(j.from) && (j.op === 'run' || j.key.startsWith('build:') || (j.op === 'pick' && j.cargo === f.inputs[j.from as Machine]));
  const options = manualChoices(f, id, slot).filter((j) => !theirs(j) && !reserved.some((r) => r.key === j.key));
  const held = f.held[id];
  const trips = [...Object.values(f.trips).filter((j) => j.op !== 'walk'), ...reserved];
  const ordered = (toy: Item | undefined) => f.orders.some((t) => t.product === toy);
  const counter = options.find((j) => j.op === 'place' && (j.sourceBay ?? 0) >= 2);
  // With nowhere to put something down, throw it away rather than stand there with it.
  const drop = counter ?? options.find((j) => j.op === 'trash');
  if (held && held in recipes)
    return ordered(held) || hasPerk(f, 'window') ? options.find((j) => j.op === 'deliver') : options.find((j) => j.op === 'trash');
  const ready = options.find((j) => j.op === 'pick' && ordered(j.cargo));
  if (ready) return ready;

  // Finished toys cover orders while a teammate walks them to the dock.
  const finished = new Map<Product, number>();
  function countFinished(toy: Item | null | undefined) {
    if (toy && toy in recipes) {
      const product = toy as Product;
      finished.set(product, (finished.get(product) ?? 0) + 1);
    }
  }
  for (const bay of f.bays.slice(0, 2)) countFinished(bay.product);
  for (const item of Object.values(f.held)) countFinished(item);
  const outstanding = f.orders.filter((t) => {
    const covered = finished.get(t.product) ?? 0;
    if (!covered) return true;
    finished.set(t.product, covered - 1);
    return false;
  });

  const lines = f.bays
    .slice(0, 2)
    .flatMap((b, i) => {
      if (b.product || b.raw.length) return [];
      const incoming = trips.filter((j) => j.op === 'place' && j.sourceBay === i).map((j) => j.cargo as Part);
      const loaded = [...b.loaded, ...incoming];
      const t = outstanding.find(
        (t) =>
          new Set(loaded).size === loaded.length &&
          loaded.every((p) => (recipes[t.product].needs as Part[]).includes(p)),
      );
      return t ? [{ i, loaded, t }] : [];
    })
    .sort((a, b) => b.loaded.length - a.loaded.length || a.t.ticket - b.t.ticket);
  const line = lines[0];
  if (!line) {
    if (held) return drop;
    // Recover a blocked line only when no belt can work on an active order.
    if (!outstanding.length) return;
    return options.find((j) => j.op === 'pick' && j.sourceBay !== undefined && j.sourceBay < 2);
  }
  const need = recipes[line.t.product].needs.filter((p) => !line.loaded.includes(p));
  if (held) {
    if (need.includes(held as Part))
      return options.find((j) => j.op === 'place' && j.sourceBay === line.i) ?? drop;
    return (
      options.find(
        (j) => j.op === 'place' && need.some((p) => parts[p].source === held && parts[p].machine === j.from),
      ) ?? drop
    );
  }
  const deliveries = new Set(trips.filter((j) => j.sourceBay === line.i && j.op === 'place').map((j) => j.cargo));
  const build = options.find((j) => j.key.startsWith('build:' + line.i + ':') && !need.length && !deliveries.size);
  if (build) return build;
  const loose = options.find(
    (j) => j.op === 'pick' && need.includes(j.cargo as Part) && (j.sourceBay === undefined || j.sourceBay >= 2),
  );
  if (loose) return loose;
  const claimed = (p: Part) =>
    f.stock.includes(p) ||
    f.running.some((r) => r.part === p) ||
    Object.values(f.held).includes(p) ||
    trips.some((j) => j.cargo === p || j.part === p);
  const run = options.find(
    (j) =>
      j.op === 'run' &&
      need.includes(j.part!) &&
      !claimed(j.part!) &&
      f.inputs[j.from as Machine] === parts[j.part!].source,
  );
  if (run) return run;
  for (const p of need) {
    if (claimed(p)) continue;
    const { source, machine } = parts[p];
    const inTransit = trips.some((j) => j.from === machine || j.cargo === source);
    if (
      !inTransit &&
      !f.inputs[machine as Machine] &&
      !Object.values(f.held).some((item) => item === source) &&
      !f.stock.some((part) => parts[part].machine === machine) &&
      !f.running.some((r) => parts[r.part].machine === machine)
    ) {
      const stock = options.find((j) => j.op === 'pick' && j.cargo === source && (j.sourceBay ?? 0) >= 2);
      if (stock) return stock;
      const supply = options.find((j) => j.op === 'pick' && j.from === source && j.cargo === source);
      if (supply) return supply;
    }
    // Move an obsolete output or incompatible input off a needed machine.
    const outlet = options.find((j) => j.op === 'pick' && j.from === machine && j.cargo !== source);
    if (outlet && f.bays.slice(2).some((b) => b.raw.length + b.loaded.length < 3)) return outlet;
  }
}
