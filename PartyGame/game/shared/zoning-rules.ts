// Zoning Out (v4: call-and-challenge rounds, secret goals, random maps and card sets, 7 specials).
// Shared so phones can preview a placement before committing.
// v3 with prices/upgrades/specials is in backups/2026-12-14-tuning/zoning-v3c/; earlier v3 in zoning-v3b/; v2 in zoning-v2/.
//
// The town is a few roads. Every plot touches a road or is at most two plots away from one, so there are three
// kinds of plot:
//   corner   — touches two roads        (costs $3 to build on)
//   roadside — touches one road         (costs $2)
//   back lot — touches no road          (costs $1)
// Each building has an income per round, a placement rule, and simple effects:
//   lotPay      — income depends on the kind of plot it ends up on (the map just shows the final number)
//   aura        — every building next to it (up/down/left/right) earns +N or −N per round, whoever owns it
//   perNeighbor — it earns +N (or −N) per building next to it
//   perOwner    — it earns +N per different rival owner next to it
//   likes       — it earns +N per neighboring building of a certain type (combos; upgraded versions count too)
//   grow        — it earns +N more for every round it has been standing
//   once        — a one-time effect the moment it is built, announced to everyone
//   upgrade     — play the same card on your own one to turn it into the stronger version (free, no plot needed)
// Specials are never in the normal deck. Up to 3 are offered per game (see specialRounds), each to one random
// player, who may ignore it. Each adds a feature to the town that can help or hurt anyone, depending on how they
// play: never plain sabotage (sabotage lives on normal cards). Toll Road was dropped; road/relot code kept unused.
// Landmarks are neutral buildings placed on the map at the start: nobody owns them, they only affect neighbors.
// Laws and headlines ("mods") change the rules for a single round.
// Income never drops below $0. Every number lives here so it can be tuned in one place.

export type Lot = 'corner' | 'roadside' | 'back';
export type Rule = 'any' | 'road' | 'corner' | 'back';
export type Once =
  | { kind: 'cash'; amount: number }
  | { kind: 'tax'; amount: number }
  | { kind: 'steal'; amount: number }
  | { kind: 'shutdown' };

export interface BuildingDef {
  id: string;
  name: string;
  icon: string;
  /** Income per round, in dollars (unless lotPay says otherwise for that plot). */
  base: number;
  rule: Rule;
  /** Income per round by plot kind, replacing base. */
  lotPay?: Partial<Record<Lot, number>>;
  /** Every adjacent building gets this much per round (can be negative). */
  aura?: number;
  /** This building gets this much per adjacent building (can be negative). */
  perNeighbor?: number;
  /** This building gets this much per different rival owner next to it. */
  perOwner?: number;
  /** This building gets +bonus per adjacent building of type id (or its upgraded version). */
  likes?: { id: string; bonus: number }[];
  /** Extra income per round it has been standing. */
  grow?: number;
  /** One-time effect when built (see Once). */
  once?: Once;
  /** Id of the stronger version you get by playing this card on your own one. */
  upgrade?: string;
  /** 'upgrade' = only by upgrading; 'special' = offered rarely, adds a feature; 'landmark' = neutral, on the map from the start. None are dealt normally. */
  tier?: 'upgrade' | 'special' | 'landmark';
  /** Specials: what it does, shown to whoever holds it, then announced to everyone when built. */
  about?: string;
  /** Toll Road (dropped): becomes a road cell instead of a building. */
  road?: boolean;
}

export const BUILDINGS: BuildingDef[] = [
  { id: 'house', name: 'House', icon: '🏠', base: 4, rule: 'any', likes: [{ id: 'school', bonus: 2 }], upgrade: 'townhouse' },
  { id: 'park', name: 'Park', icon: '🌳', base: 1, rule: 'any', aura: 2, upgrade: 'plaza' },
  { id: 'school', name: 'School', icon: '🏫', base: 3, rule: 'any', aura: 1, upgrade: 'college' },
  { id: 'circus', name: 'Circus Tent', icon: '🎪', base: 7, rule: 'any', aura: -1 },
  { id: 'cabin', name: 'Cabin', icon: '🏕️', base: 4, rule: 'any', lotPay: { corner: 2, roadside: 4, back: 7 } },
  { id: 'mansion', name: 'Mansion', icon: '🏰', base: 10, rule: 'any', perNeighbor: -3 },
  { id: 'community', name: 'Community Center', icon: '🤝', base: 1, rule: 'any', perOwner: 2 },
  { id: 'butcher', name: 'Butcher', icon: '🥩', base: 3, rule: 'any', likes: [{ id: 'pigfarm', bonus: 5 }] },
  { id: 'taxoffice', name: 'Tax Office', icon: '🧾', base: 2, rule: 'any', once: { kind: 'tax', amount: 3 } },
  { id: 'raccoon', name: 'Raccoon Sanctuary', icon: '🦝', base: 3, rule: 'any', aura: -2 },
  { id: 'pawn', name: 'Pawn Shop', icon: '💍', base: 3, rule: 'any', once: { kind: 'steal', amount: 2 } },
  { id: 'apartments', name: 'Apartments', icon: '🏢', base: 6, rule: 'road', upgrade: 'tower' },
  { id: 'diner', name: 'Diner', icon: '🍔', base: 2, rule: 'road', perNeighbor: 2, upgrade: 'restaurant' },
  { id: 'karaoke', name: 'Karaoke Bar', icon: '🎤', base: 8, rule: 'road', aura: -1 },
  { id: 'billboard', name: 'Billboard', icon: '📢', base: 4, rule: 'road', lotPay: { corner: 9, roadside: 4 } },
  { id: 'store', name: 'Grocery', icon: '🏪', base: 3, rule: 'road', likes: [{ id: 'house', bonus: 2 }, { id: 'apartments', bonus: 3 }], upgrade: 'supermarket' },
  { id: 'casino', name: 'Casino', icon: '🎰', base: 3, rule: 'road', once: { kind: 'cash', amount: 15 } },
  { id: 'demolition', name: 'Demolition Co.', icon: '🔨', base: 5, rule: 'road', once: { kind: 'shutdown' } },
  { id: 'firehouse', name: 'Firehouse', icon: '🚒', base: 6, rule: 'corner', aura: 1 },
  { id: 'gas', name: 'Gas Station', icon: '⛽', base: 10, rule: 'corner', aura: -1 },
  { id: 'pigfarm', name: 'Pig Farm', icon: '🐖', base: 8, rule: 'back', aura: -1, upgrade: 'bigfarm' },
  { id: 'factory', name: 'Factory', icon: '🏭', base: 11, rule: 'back', aura: -2 },
  { id: 'orchard', name: 'Orchard', icon: '🍎', base: 1, rule: 'back', grow: 2 },

  // Upgrades (never dealt; you get them by playing the basic card on your own one).
  { id: 'townhouse', name: 'Townhouses', icon: '🏘️', base: 8, rule: 'any', likes: [{ id: 'school', bonus: 2 }], tier: 'upgrade' },
  { id: 'plaza', name: 'Plaza', icon: '⛲', base: 2, rule: 'any', aura: 3, tier: 'upgrade' },
  { id: 'college', name: 'College', icon: '🎓', base: 5, rule: 'any', aura: 2, tier: 'upgrade' },
  { id: 'tower', name: 'Tower', icon: '🏙️', base: 11, rule: 'road', tier: 'upgrade' },
  { id: 'restaurant', name: 'Restaurant', icon: '🍽️', base: 4, rule: 'road', perNeighbor: 3, tier: 'upgrade' },
  { id: 'supermarket', name: 'Supermarket', icon: '🛒', base: 5, rule: 'road', likes: [{ id: 'house', bonus: 3 }, { id: 'apartments', bonus: 4 }], tier: 'upgrade' },
  { id: 'bigfarm', name: 'Mega Farm', icon: '🐄', base: 13, rule: 'back', aura: -2, tier: 'upgrade' },

  // Landmarks (neutral, placed on the map at the start).
  { id: 'statue', name: 'Old Statue', icon: '🗿', base: 0, rule: 'any', aura: 1, tier: 'landmark' },
  { id: 'dump', name: 'Town Dump', icon: '🗑️', base: 0, rule: 'any', aura: -1, tier: 'landmark' },

  // Specials (each can be built once per game). Most open a "service" anyone can use on their phone each round.
  {
    id: 'townhall', name: 'Town Hall', icon: '🏛️', base: 3, rule: 'any', tier: 'special',
    about: 'From next round, everyone votes on a new law at the start of each round. Your vote counts twice.',
  },
  {
    id: 'newspaper', name: 'Newspaper', icon: '📰', base: 4, rule: 'road', tier: 'special',
    about: 'From next round, a random headline shakes up the town at the start of each round.',
  },
  {
    id: 'bank', name: 'Bank', icon: '🏦', base: 2, rule: 'road', tier: 'special',
    about: 'From next round, anyone can borrow $5 once a round and pays back $7 at the end of the game. You get $1 of every repayment.',
  },
  {
    id: 'lottery', name: 'Lottery Office', icon: '🎟️', base: 2, rule: 'any', tier: 'special',
    about: 'From next round, anyone can buy a $2 ticket each round. At payday one ticket wins the pot plus $4. You get $1 of every ticket.',
  },
  {
    id: 'insurance', name: 'Insurance Office', icon: '🛡️', base: 2, rule: 'any', tier: 'special',
    about: 'From next round, anyone can pay $2 a round for cover: bad neighbors, shutdowns and Pawn Shops can’t touch their buildings that round. You get the $2.',
  },
  {
    id: 'busdepot', name: 'Bus Depot', icon: '🚌', base: 4, rule: 'road', tier: 'special',
    about: 'From next round, buses reach every back lot: back lots count as by a road (price, pay and which buildings fit).',
  },
  {
    id: 'postoffice', name: 'Post Office', icon: '📮', base: 3, rule: 'any', tier: 'special',
    about: 'From next round, anyone can pay $1 once a round to swap their cards for new ones. You get the $1.',
  },
];
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b])) as Record<string, BuildingDef>;
/** Cards that can be dealt normally. */
export const DECK = BUILDINGS.filter((b) => !b.tier);
export const SPECIALS = BUILDINGS.filter((b) => b.tier === 'special');
export const LANDMARKS = BUILDINGS.filter((b) => b.tier === 'landmark');

/** Phone "services" the specials open (once per player per round). cost is what you pay now (negative = you receive). */
export const SERVICES: Record<string, { label: string; cost: number }> = {
  bank: { label: 'Borrow $5 (repay $7 at the end)', cost: -5 },
  lottery: { label: 'Lottery ticket ($2)', cost: 2 },
  insurance: { label: 'Insure my buildings this round ($2)', cost: 2 },
  postoffice: { label: 'Swap my cards ($1)', cost: 1 },
};
export const LOAN = { get: 5, repay: 7, cut: 1 };
export const LOTTERY = { ticket: 2, cut: 1, bonus: 4 };

/** Rounds in which a special is offered: up to `count`, spread over round 2 … second-to-last (a special works from the round after it's built). */
export function specialRounds(rounds: number, count = 3): number[] {
  const first = 2,
    last = rounds - 1;
  if (last < first) return [];
  const span = last - first + 1;
  if (span <= count) return Array.from({ length: span }, (_, k) => first + k);
  return [...new Set(Array.from({ length: count }, (_, k) => first + Math.round((k * (span - 1)) / (count - 1))))];
}

/** A random set of `size` deck cards for one game, with enough "anywhere" cards that nobody gets stuck. */
export function pickCardSet(rand: () => number, size = 14): string[] {
  if (size >= DECK.length) return DECK.map((b) => b.id);
  const shuffle = <T,>(a: T[]) => a.map((x) => [rand(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const any = shuffle(DECK.filter((b) => b.rule === 'any'));
  const rest = shuffle(DECK.filter((b) => b.rule !== 'any'));
  const nAny = Math.min(any.length, Math.max(5, Math.round(size * 0.45)));
  return [...any.slice(0, nAny), ...rest.slice(0, size - nAny)].map((b) => b.id);
}

export const RULE_LABEL: Record<Rule, string> = { any: 'Anywhere', road: 'By a road', corner: 'Corner only', back: 'Away from roads' };
export const RULE_ICON: Record<Rule, string> = { any: '✅', road: '🛣️', corner: '📐', back: '🌲' };
export const LOT_LABEL: Record<Lot, string> = { corner: 'Corner', roadside: 'Roadside', back: 'Back lot' };

/** Cards dealt to each player every round (a special is a 4th card on top). */
export const HAND_SIZE = 3;
/** Plot price by kind, paid when you build (you pay what you have if you're short). Upgrades are free. */
export const PRICES: Record<Lot, number> = { corner: 3, roadside: 2, back: 1 };
export const START_CASH = 5;

// ---------- laws and headlines (one-round rule changes) ----------
export interface ModDef {
  id: string;
  icon: string;
  name: string;
  /** What it does, in one line. */
  text: string;
  /** Can be proposed at the Town Hall. */
  law?: boolean;
  /** Newspaper headline, if it can be a headline. */
  news?: string;
}
export const MODS: ModDef[] = [
  { id: 'festival', icon: '🎉', name: 'Street Festival', text: 'Every building earns +$1 this round.', law: true, news: 'Surprise street festival takes over town!' },
  { id: 'crash', icon: '📉', name: 'Market Crash', text: 'Bad neighbors hurt twice as much this round.', news: 'Market crashes! Neighbors at each other’s throats!' },
  { id: 'smellban', icon: '🚫', name: 'Nuisance Ban', text: 'Buildings that hurt their neighbors earn $0 this round.', law: true },
  { id: 'wealthtax', icon: '💸', name: 'Wealth Tax', text: 'Whoever has the most cash pays $5 at payday.', law: true, news: 'Taxman targets the town’s richest!' },
  { id: 'landrush', icon: '🏗️', name: 'Land Rush', text: 'Plots cost double this round.', law: true, news: 'Developers flock to town! Land prices soar!' },
  { id: 'firesale', icon: '🏷️', name: 'Fire Sale', text: 'Plots are free this round.', law: true, news: 'Land prices collapse! Everything must go!' },
  { id: 'roadwork', icon: '🚧', name: 'Road Works', text: 'Buildings by a road earn $1 less this round.', law: true, news: 'Every road dug up at once. Again.' },
  { id: 'countryside', icon: '🌾', name: 'Back to Nature', text: 'Buildings away from roads earn +$2 this round.', law: true, news: 'City folk flee to the countryside!' },
];
export const MOD_BY_ID = Object.fromEntries(MODS.map((m) => [m.id, m])) as Record<string, ModDef>;
export const WEALTH_TAX = 5;

export type CellKind = 'plot' | 'road' | 'trees' | 'water' | 'building';
export interface Cell {
  kind: CellKind;
  /** Plot kind (plots and buildings). */
  lot?: Lot;
  /** Road direction: horizontal, vertical or intersection. */
  dir?: 'h' | 'v' | 'x';
  /** Building card id and owner (landmarks have no owner). */
  card?: string;
  owner?: string;
  /** Round it was built. */
  built?: number;
  /** Shut down (earns $0) in this round. */
  off?: number;
}
export interface Board {
  w: number;
  h: number;
  cells: Cell[];
  /** Current round (for buildings that grow, and shutdowns). */
  round?: number;
  /** Laws and headlines in force this round. */
  mods?: string[];
  /** Bus Depot stands: back lots count as roadside. */
  bus?: boolean;
  /** Owners with Insurance this round. */
  insured?: string[];
}

/** Board size by player count. */
export function boardSize(n: number): { w: number; h: number } {
  if (n <= 4) return { w: 10, h: 5 };
  if (n <= 8) return { w: 10, h: 7 };
  return { w: 12, h: 7 };
}
/** Road layouts: rows and columns that are roads. Cells more than two steps from any road become trees. */
export const MAPS: { id: string; name: string; roads: (w: number, h: number) => { rows: number[]; cols: number[] } | null }[] = [
  { id: 'classic', name: 'Two Avenues', roads: (w, h) => ({ rows: [Math.floor(h / 2)], cols: [2, w - 3] }) },
  { id: 'narrow', name: 'Downtown', roads: (w, h) => ({ rows: [Math.floor(h / 2)], cols: [3, w - 4] }) },
  { id: 'lopsided', name: 'Old Town', roads: (w, h) => ({ rows: [Math.floor(h / 2)], cols: [1, Math.floor(w / 2) + 1] }) },
  { id: 'twinrows', name: 'Main & Market', roads: (w, h) => (h >= 7 ? { rows: [1, h - 2], cols: [Math.floor(w / 2)] } : null) },
];

/**
 * A fresh town. `rand` picks the road layout, up to 2 ponds and the 2 neutral landmarks; without it you get the
 * classic map and nothing else. Blockers are only added while at least `need` plots stay free.
 */
export function makeBoard(n: number, rand?: () => number, need = 0): Board & { map: string } {
  const { w, h } = boardSize(n);
  const pick = <T,>(a: T[]) => a[Math.floor((rand ?? Math.random)() * a.length)];
  const build = (m: (typeof MAPS)[number]) => {
    const r = m.roads(w, h);
    if (!r) return null;
    const cells: Cell[] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const onRow = r.rows.includes(y),
          onCol = r.cols.includes(x);
        if (onRow || onCol) {
          cells.push({ kind: 'road', dir: onRow && onCol ? 'x' : onRow ? 'h' : 'v' });
          continue;
        }
        const dRow = Math.min(...r.rows.map((c) => Math.abs(y - c))),
          dCol = Math.min(...r.cols.map((c) => Math.abs(x - c)));
        cells.push({ kind: Math.min(dRow, dCol) > 2 ? 'trees' : 'plot' });
      }
    const b = { w, h, cells, map: m.name };
    relot(b);
    return b;
  };
  const plots = (b: Board) => b.cells.filter((c) => c.kind === 'plot').length;
  let b = rand ? build(pick(MAPS.filter((m) => m.roads(w, h)))) : null;
  if (!b || plots(b) < need) b = build(MAPS[0])!;
  if (!rand) return b;
  const extras: Cell[] = [{ kind: 'water' }, { kind: 'water' }, ...LANDMARKS.map((l) => ({ kind: 'building' as const, card: l.id, built: 0 }))];
  for (const e of extras) {
    if (plots(b) - 1 < need) break;
    const free = b.cells.map((_, i) => i).filter((i) => b!.cells[i].kind === 'plot');
    const i = pick(free);
    b.cells[i] = e.kind === 'building' ? { ...e, lot: b.cells[i].lot } : { ...e };
  }
  return b;
}

/** The (up to 4) cells sharing an edge with cell i. */
export function neighbors(b: Board, i: number): number[] {
  const x = i % b.w,
    y = Math.floor(i / b.w);
  const out: number[] = [];
  if (y > 0) out.push(i - b.w);
  if (y < b.h - 1) out.push(i + b.w);
  if (x > 0) out.push(i - 1);
  if (x < b.w - 1) out.push(i + 1);
  return out;
}

/** Recompute every plot's and building's lot kind from how many roads it touches. */
export function relot(b: Board) {
  b.cells.forEach((c, i) => {
    if (c.kind !== 'plot' && c.kind !== 'building') return;
    const roads = neighbors(b, i).filter((j) => b.cells[j].kind === 'road').length;
    c.lot = roads >= 2 ? 'corner' : roads === 1 ? 'roadside' : 'back';
  });
}

/** Direction to draw a new road cell, from the roads around it. */
function roadDir(b: Board, i: number): 'h' | 'v' | 'x' {
  const r = (j: number) => b.cells[j]?.kind === 'road';
  const x = i % b.w;
  const vert = (i >= b.w && r(i - b.w)) || r(i + b.w);
  const horiz = (x > 0 && r(i - 1)) || (x < b.w - 1 && r(i + 1));
  return vert && horiz ? 'x' : vert ? 'v' : 'h';
}

/** Does this cell earn money for someone? (Landmarks have no owner and earn nothing.) */
export const earns = (c: Cell | undefined) => !!c?.card && !!c.owner;

/** The lot a cell counts as right now (a Bus Depot turns back lots into roadside). */
export function lotOf(b: Board, c: Cell | undefined): Lot | undefined {
  const l = c?.lot;
  return l === 'back' && b.bus ? 'roadside' : l;
}

export function fits(rule: Rule, lot: Lot | undefined): boolean {
  if (!lot) return false;
  if (rule === 'any') return true;
  if (rule === 'road') return lot !== 'back';
  if (rule === 'corner') return lot === 'corner';
  return lot === 'back';
}

/** Income per round before neighbors, for a building on this kind of plot. */
export function basePay(d: BuildingDef, lot: Lot | undefined): number {
  return (lot && d.lotPay?.[lot]) ?? d.base;
}

/** Can `card` go on empty cell i right now? */
export function canPlace(b: Board, i: number, card: string): boolean {
  const c = b.cells[i];
  const d = BUILDING_BY_ID[card];
  return !!c && !!d && c.kind === 'plot' && fits(d.rule, lotOf(b, c));
}
/** Can `owner` play `card` on their own matching building at i to upgrade it? */
export function canUpgrade(b: Board, i: number, card: string, owner: string): boolean {
  const c = b.cells[i];
  return !!c && c.kind === 'building' && c.owner === owner && c.card === card && !!BUILDING_BY_ID[card]?.upgrade;
}
export const placeable = (b: Board, i: number, card: string, owner: string) => canPlace(b, i, card) || canUpgrade(b, i, card, owner);

/** What it costs `owner` to play `card` at i (before "pay what you have"). */
export function plotPrice(b: Board, i: number, card: string, owner: string): number {
  if (canUpgrade(b, i, card, owner)) return 0;
  const lot = lotOf(b, b.cells[i]);
  if (!lot) return 0;
  const m = b.mods ?? [];
  if (m.includes('firesale')) return 0;
  return PRICES[lot] * (m.includes('landrush') ? 2 : 1);
}

/**
 * Put `card` on cell i for `owner`: upgrades your own building, builds a Toll Road (and re-sorts plots), or builds.
 * Mutates the board. Does not apply opening effects (the server does that once everything is placed).
 */
export function place(b: Board, i: number, card: string, owner: string): 'upgrade' | 'road' | 'build' {
  const c = b.cells[i];
  const d = BUILDING_BY_ID[card];
  if (canUpgrade(b, i, card, owner)) {
    b.cells[i] = { ...c, card: d.upgrade };
    return 'upgrade';
  }
  if (d.road) {
    b.cells[i] = { kind: 'road', dir: roadDir(b, i), card, owner, built: b.round };
    relot(b);
    return 'road';
  }
  b.cells[i] = { kind: 'building', lot: c.lot, card, owner, built: b.round };
  return 'build';
}

export interface IncomePart {
  /** 'base', 'crowd' (perNeighbor/perOwner), 'grow', 'event' (law/headline), or the neighbor cell whose aura or combo applies. */
  from: number | 'base' | 'crowd' | 'grow' | 'event';
  delta: number;
}
/** Income per round of the building at cell i, with the breakdown. */
export function incomeParts(b: Board, i: number): { total: number; parts: IncomePart[] } {
  const c = b.cells[i];
  if (!earns(c)) return { total: 0, parts: [] };
  const d = BUILDING_BY_ID[c.card!];
  const m = b.mods ?? [];
  const covered = !!b.insured?.includes(c.owner!);
  if (c.off != null && c.off === b.round && !covered) return { total: 0, parts: [] };
  if (m.includes('smellban') && (d.aura ?? 0) < 0) return { total: 0, parts: [] };
  const bad = (n: number) => (n < 0 && m.includes('crash') ? n * 2 : n);
  const lot = lotOf(b, c);
  const parts: IncomePart[] = [{ from: 'base', delta: basePay(d, lot) }];
  const near = neighbors(b, i).filter((j) => b.cells[j].kind === 'building');
  if (d.perNeighbor && near.length) parts.push({ from: 'crowd', delta: bad(d.perNeighbor) * near.length });
  if (d.perOwner) {
    const rivals = new Set(near.map((j) => b.cells[j].owner).filter((o) => o && o !== c.owner));
    if (rivals.size) parts.push({ from: 'crowd', delta: d.perOwner * rivals.size });
  }
  if (d.grow && b.round && c.built && b.round > c.built) parts.push({ from: 'grow', delta: d.grow * (b.round - c.built) });
  for (const j of near) {
    const other = b.cells[j].card!;
    const a = BUILDING_BY_ID[other]?.aura;
    if (a && !(a < 0 && covered)) parts.push({ from: j, delta: bad(a) });
    const like = d.likes?.find((l) => l.id === other || BUILDING_BY_ID[l.id]?.upgrade === other);
    if (like) parts.push({ from: j, delta: like.bonus });
  }
  if (m.includes('festival')) parts.push({ from: 'event', delta: 1 });
  if (m.includes('roadwork') && (lot === 'corner' || lot === 'roadside')) parts.push({ from: 'event', delta: -1 });
  if (m.includes('countryside') && lot === 'back') parts.push({ from: 'event', delta: 2 });
  return { total: Math.max(0, parts.reduce((a, p) => a + p.delta, 0)), parts };
}
export const income = (b: Board, i: number) => incomeParts(b, i).total;

export function incomeByOwner(b: Board): Record<string, number> {
  const out: Record<string, number> = {};
  b.cells.forEach((c, i) => {
    if (earns(c)) out[c.owner!] = (out[c.owner!] ?? 0) + income(b, i);
  });
  return out;
}

export function cloneBoard(b: Board): Board {
  return { ...b, mods: b.mods && [...b.mods], insured: b.insured && [...b.insured], cells: b.cells.map((c) => ({ ...c })) };
}

export interface Change {
  cell: number;
  owner: string;
  delta: number;
}
/** What `card` at cell i would earn (and earned before, for an upgrade), and how it changes everyone else's buildings this round. */
export function preview(b: Board, i: number, card: string, owner: string): { income: number; was: number; upgrade: boolean; price: number; changes: Change[] } {
  const after = cloneBoard(b);
  const upgrade = canUpgrade(b, i, card, owner);
  const was = upgrade ? income(b, i) : 0;
  const price = plotPrice(b, i, card, owner);
  place(after, i, card, owner);
  if (BUILDING_BY_ID[card].once?.kind === 'shutdown') for (const j of neighbors(after, i)) if (earns(after.cells[j])) after.cells[j].off = after.round;
  const changes: Change[] = [];
  after.cells.forEach((c, j) => {
    if (j === i || !earns(c)) return;
    const d = income(after, j) - income(b, j);
    if (d) changes.push({ cell: j, owner: c.owner!, delta: d });
  });
  return { income: income(after, i), was, upgrade, price, changes };
}

export interface Effect {
  text: string;
  good: boolean;
}
/** Short effect lines for cards and the TV guide, e.g. "Neighbors −$1", "+$5 next to 🐖", "Opening: +$15". */
export function effects(d: BuildingDef): Effect[] {
  const out: Effect[] = [];
  const sg = (n: number) => (n > 0 ? '+' : '−') + '$' + Math.abs(n);
  if (d.aura) out.push({ text: `Neighbors ${sg(d.aura)}`, good: d.aura > 0 });
  if (d.perNeighbor) out.push({ text: `${sg(d.perNeighbor)} per neighbor`, good: d.perNeighbor > 0 });
  if (d.perOwner) out.push({ text: `${sg(d.perOwner)} per different rival next door`, good: true });
  for (const l of d.likes ?? []) out.push({ text: `${sg(l.bonus)} next to ${BUILDING_BY_ID[l.id]?.icon ?? l.id}`, good: true });
  if (d.grow) out.push({ text: `+$${d.grow} more each round`, good: true });
  if (d.once?.kind === 'cash') out.push({ text: `Opening: +$${d.once.amount} once`, good: true });
  if (d.once?.kind === 'tax') out.push({ text: `Opening: everyone pays you $${d.once.amount}`, good: true });
  if (d.once?.kind === 'steal') out.push({ text: `Opening: take $${d.once.amount} per rival neighbor`, good: true });
  if (d.once?.kind === 'shutdown') out.push({ text: 'Opening: neighbors earn $0 this round', good: false });
  return out;
}

/** Pay text for cards: "$6" or "Corner $9 · Roadside $6 · Back $3". */
export function payText(d: BuildingDef): string {
  if (!d.lotPay) return `$${d.base}`;
  const lots: Lot[] = ['corner', 'roadside', 'back'];
  return lots
    .filter((l) => fits(d.rule, l))
    .map((l) => `${LOT_LABEL[l]} $${basePay(d, l)}`)
    .join(' · ');
}
/** Short pay text for the TV guide: "$6" or "$3–9". */
export function payShort(d: BuildingDef): string {
  if (!d.lotPay) return `$${d.base}`;
  const v = (['corner', 'roadside', 'back'] as Lot[]).filter((l) => fits(d.rule, l)).map((l) => basePay(d, l));
  return `$${Math.min(...v)}–${Math.max(...v)}`;
}

export const money = (m: number) => (m < 0 ? `−$${-m}` : `$${m}`);

// ---------- secret goals ----------
/** Each player is dealt 2 goals at the start, keeps 1, and gets this much at the end if they met it. */
export const GOAL_REWARD = 10;
export interface GoalDef {
  id: string;
  icon: string;
  name: string;
  text: string;
  /** Did `me` meet it on this board? `all` = every player id. */
  check(b: Board, me: string, all: string[]): boolean;
}
const mine = (b: Board, me: string) => b.cells.map((_, i) => i).filter((i) => b.cells[i].kind === 'building' && b.cells[i].owner === me);
const owned = (b: Board, me: string, f: (c: Cell, d: BuildingDef, i: number) => boolean) => mine(b, me).filter((i) => f(b.cells[i], BUILDING_BY_ID[b.cells[i].card!], i)).length;
/** Size of the biggest group of `me`'s buildings that touch each other. */
export function biggestGroup(b: Board, me: string): number {
  const set = new Set(mine(b, me));
  const seen = new Set<number>();
  let best = 0;
  for (const s of set) {
    if (seen.has(s)) continue;
    let size = 0;
    const stack = [s];
    seen.add(s);
    while (stack.length) {
      const i = stack.pop()!;
      size++;
      for (const j of neighbors(b, i))
        if (set.has(j) && !seen.has(j)) {
          seen.add(j);
          stack.push(j);
        }
    }
    best = Math.max(best, size);
  }
  return best;
}
/** How many different rivals own a building next to one of `me`'s. */
export function rivalsNext(b: Board, me: string): number {
  const out = new Set<string>();
  for (const i of mine(b, me))
    for (const j of neighbors(b, i)) {
      const o = b.cells[j].owner;
      if (b.cells[j].kind === 'building' && o && o !== me) out.add(o);
    }
  return out.size;
}
export const GOALS: GoalDef[] = [
  { id: 'corners', icon: '📐', name: 'Corner Shop', text: 'Own 2 buildings on corners.', check: (b, me) => owned(b, me, (c) => c.lot === 'corner') >= 2 },
  { id: 'back', icon: '🌲', name: 'Hermit', text: 'Own 3 buildings on back lots.', check: (b, me) => owned(b, me, (c) => c.lot === 'back') >= 3 },
  { id: 'road', icon: '🛣️', name: 'Strip Mall', text: 'Own 4 buildings that touch a road.', check: (b, me) => owned(b, me, (c) => c.lot !== 'back') >= 4 },
  { id: 'district', icon: '🧱', name: 'My Block', text: 'Own 3 buildings that all touch each other.', check: (b, me) => biggestGroup(b, me) >= 3 },
  { id: 'social', icon: '👋', name: 'Social Butterfly', text: 'Have buildings next to 3 different rivals.', check: (b, me, all) => rivalsNext(b, me) >= Math.min(3, all.length - 1) },
  { id: 'nuisance', icon: '😈', name: 'Menace', text: 'Own 2 buildings that hurt their neighbors.', check: (b, me) => owned(b, me, (_, d) => (d.aura ?? 0) < 0) >= 2 },
  { id: 'nice', icon: '😇', name: 'Saint', text: 'Own 2 buildings that help their neighbors.', check: (b, me) => owned(b, me, (_, d) => (d.aura ?? 0) > 0) >= 2 },
  { id: 'upgrades', icon: '⬆️', name: 'Renovator', text: 'Upgrade 2 buildings.', check: (b, me) => owned(b, me, (_, d) => d.tier === 'upgrade') >= 2 },
  { id: 'landlord', icon: '🏘️', name: 'Landlord', text: 'Own the most buildings (ties count).', check: (b, me, all) => all.every((o) => mine(b, o).length <= mine(b, me).length) },
  {
    id: 'combo', icon: '🔗', name: 'Matchmaker', text: 'Own 2 buildings next to something they like.',
    check: (b, me) =>
      owned(b, me, (_, d, i) => !!d.likes?.some((l) => neighbors(b, i).some((j) => b.cells[j].card === l.id || BUILDING_BY_ID[l.id]?.upgrade === b.cells[j].card))) >= 2,
  },
];
export const GOAL_BY_ID = Object.fromEntries(GOALS.map((g) => [g.id, g])) as Record<string, GoalDef>;
