// Botched — robot parts, derived stats and the deterministic event simulations.
// Shared so phones can show stat bars; only the server runs simulations (results are authoritative).
// Every tuning number lives in this file. Units are loose "game physics": metres, seconds, G = 10.
import { Rng } from './rng';

export type Slot = 'front' | 'topFront' | 'topRear' | 'rear' | 'under' | 'wheels';
export const SLOTS: Slot[] = ['front', 'topFront', 'topRear', 'rear', 'under', 'wheels'];
export const SLOT_NAME: Record<Slot, string> = { front: 'Front', topFront: 'Top front', topRear: 'Top rear', rear: 'Rear', under: 'Underside', wheels: 'Wheels' };
/** Slot position on the robot (x forward, y up), used for balance and drawing. Chassis spans x −1..1. */
export const SLOT_POS: Record<Slot, [number, number]> = { front: [1, 0.45], topFront: [0.5, 1.15], topRear: [-0.5, 1.15], rear: [-1, 0.45], under: [0, 0.1], wheels: [0, 0.3] };

export type PartId =
  | 'booster' | 'motor' | 'bigWheels' | 'grippy' | 'armor' | 'counterweight' | 'hammer' | 'wedge' | 'battery' | 'suspension' | 'wings' | 'floats'
  | 'spikes' | 'scoop' | 'magnet' | 'treads' | 'fan' | 'spring' | 'nitro' | 'gyro' | 'forcefield'
  | 'riserBlocks' | 'waterJet' | 'flywheel';
export type Rarity = 'common' | 'uncommon' | 'rare';
export interface PartDef {
  id: PartId;
  name: string;
  icon: string;
  mass: number;
  slots: Slot[];
  rarity: Rarity;
  /** One short line each: shown only for the selected part. */
  good: string;
  bad: string;
  /** Placement advice shown on the phone. */
  where: string;
}
const ALL_BUT_WHEELS: Slot[] = ['front', 'topFront', 'topRear', 'rear', 'under'];
export const PARTS: PartDef[] = [
  // commons
  { id: 'motor', name: 'Extra motor', icon: '⚙️', mass: 4, slots: ALL_BUT_WHEELS, rarity: 'common', good: 'More drive force and top speed', bad: 'Weight and battery drain', where: 'Mount low to help stability' },
  { id: 'bigWheels', name: 'Big wheels', icon: '🚙', mass: 2, slots: ['wheels'], rarity: 'common', good: 'More clearance and speed', bad: 'Slower launch', where: 'Wheel slot only' },
  { id: 'grippy', name: 'Grippy tires', icon: '🧽', mass: 1, slots: ['wheels'], rarity: 'common', good: 'More grip', bad: 'More rolling resistance', where: 'Wheel slot only' },
  { id: 'armor', name: 'Armor', icon: '🛡️', mass: 5, slots: ALL_BUT_WHEELS, rarity: 'common', good: 'More durability', bad: 'Heavy', where: 'Front mount also blocks some hits and flips' },
  { id: 'counterweight', name: 'Counterweight', icon: '🧱', mass: 6, slots: ['under', 'front', 'rear'], rarity: 'common', good: 'Harder to shove', bad: 'Heavy', where: 'Underneath steadies it and reduces clearance' },
  { id: 'wedge', name: 'Wedge', icon: '📐', mass: 2, slots: ['front', 'rear'], rarity: 'common', good: 'Flips opponents on head-on hits', bad: 'Front mount scrapes on bumps', where: 'Front flips harder than rear' },
  { id: 'battery', name: 'Extra battery', icon: '🔋', mass: 4, slots: ALL_BUT_WHEELS, rarity: 'common', good: 'More battery capacity', bad: 'Heavy', where: 'Mount low to help stability' },
  { id: 'suspension', name: 'Suspension', icon: '🌀', mass: 3, slots: ['under'], rarity: 'common', good: 'Handles rough ground and landings', bad: 'Adds weight', where: 'Underside only' },
  { id: 'floats', name: 'Flotation', icon: '🛟', mass: 2, slots: ALL_BUT_WHEELS, rarity: 'common', good: 'Keeps the robot afloat', bad: 'More air drag', where: 'Underneath floats best but lowers clearance' },
  { id: 'spikes', name: 'Spikes', icon: '🌵', mass: 2, slots: ['front', 'rear', 'topFront', 'topRear'], rarity: 'common', good: 'Adds attack and durability', bad: 'More air drag', where: 'Mount lower to help stability' },
  { id: 'scoop', name: 'Scoop', icon: '🥄', mass: 2, slots: ['front'], rarity: 'common', good: 'Flips opponents on head-on hits', bad: 'Adds weight', where: 'Front only' },
  { id: 'riserBlocks', name: 'Riser blocks', icon: '🪜', mass: 0, slots: ['under'], rarity: 'common', good: 'Clears bigger bumps', bad: 'Tips more easily', where: 'Underside only' },
  // uncommons
  { id: 'booster', name: 'Booster', icon: '🚀', mass: 2, slots: ['rear', 'topRear', 'under'], rarity: 'uncommon', good: 'Short burst of speed', bad: 'High battery drain', where: 'Rear pushes hardest, top rear tips, under boosts jumps' },
  { id: 'hammer', name: 'Hammer', icon: '🔨', mass: 4, slots: ['topFront', 'front', 'topRear'], rarity: 'uncommon', good: 'Hits and shoves nearby opponents', bad: 'Weight and battery drain', where: 'Top front hits hardest' },
  { id: 'wings', name: 'Wings', icon: '🪽', mass: 2, slots: ['topRear', 'topFront'], rarity: 'uncommon', good: 'Helps the robot glide', bad: 'Less durability and more drag', where: 'Top front raises the nose' },
  { id: 'magnet', name: 'Magnet', icon: '🧲', mass: 3, slots: ['under'], rarity: 'uncommon', good: 'More ground grip', bad: 'Battery drain', where: 'Underside only' },
  { id: 'treads', name: 'Treads', icon: '⛓️', mass: 4, slots: ['wheels'], rarity: 'uncommon', good: 'More grip and climbing force', bad: 'Lower top speed', where: 'Wheel slot only' },
  { id: 'fan', name: 'Fan', icon: '🌬️', mass: 2, slots: ['rear', 'topRear'], rarity: 'uncommon', good: 'Faster on land and water', bad: 'Battery drain', where: 'Rear mount keeps the weight lower' },
  { id: 'spring', name: 'Spring', icon: '🦘', mass: 2, slots: ['under'], rarity: 'uncommon', good: 'More lift and softer landings', bad: 'Easier to tip', where: 'Underside only' },
  { id: 'waterJet', name: 'Water jet', icon: '🚿', mass: 0, slots: ['rear'], rarity: 'uncommon', good: 'More buoyancy and water speed', bad: 'Uses more battery in water', where: 'Rear only' },
  // rares
  { id: 'nitro', name: 'Nitro', icon: '☄️', mass: 3, slots: ['rear'], rarity: 'rare', good: 'Strongest speed burst', bad: 'Highest boost drain', where: 'Rear only' },
  { id: 'gyro', name: 'Gyro', icon: '🧭', mass: 1, slots: ALL_BUT_WHEELS, rarity: 'rare', good: 'Harder to tip', bad: 'Adds a little weight', where: 'Mount low for the most stability' },
  { id: 'forcefield', name: 'Force field', icon: '💠', mass: 1, slots: ['topFront', 'topRear'], rarity: 'rare', good: 'Much more durability', bad: 'Constant battery drain', where: 'Either top slot' },
  { id: 'flywheel', name: 'Flywheel', icon: '💿', mass: 3, slots: ['under'], rarity: 'rare', good: 'Keeps the wheels pulling after the battery dies', bad: 'Heavy', where: 'Underside only' },
];
export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<PartId, PartDef>;
export const WHEEL_PARTS: PartId[] = ['bigWheels', 'grippy', 'treads'];

// ---------- hands (each team picks from a dealt hand, not the whole catalogue) ----------
export type HandCounts = Record<Rarity, number>;
/** Starting hand: 8 cards. */
export const HAND: HandCounts = { common: 6, uncommon: 2, rare: 0 };
/** Tinker hands are fixed per round and identical for every team, so nobody gets luckier deals. */
export const TINKER_HANDS = (round: number): HandCounts =>
  round <= 2 ? { common: 4, uncommon: 1, rare: 0 } : round <= 4 ? { common: 3, uncommon: 1, rare: 1 } : { common: 2, uncommon: 2, rare: 1 };

// ---------- stacking rules ----------
/** Can be upgraded once (pick it again and drop it on its own spot): x1.5 effect and x1.5 weight. */
export const UPGRADABLE: PartId[] = ['motor', 'battery', 'armor', 'booster', 'hammer', 'wedge', 'magnet', 'fan', 'spring', 'wings'];
/** Several separate copies allowed, with diminishing returns (MULTI_WEIGHTS). Everything else is one per robot. */
export const MULTI: PartId[] = ['armor', 'battery', 'counterweight', 'floats', 'spikes'];
export const MULTI_WEIGHTS = [1, 0.6, 0.4, 0.3, 0.2];
export const UPGRADE_MULT = 1.5;

/** Could this robot still use the part if dealt? Not owned, stackable, or upgradable and not yet upgraded. */
export function usefulTo(r: Robot | undefined, part: PartId): boolean {
  if (!r) return true;
  const at = SLOTS.filter((s) => r[s] === part);
  if (!at.length || MULTI.includes(part)) return true;
  return UPGRADABLE.includes(part) && at.some((s) => r.lv?.[s] !== 2);
}
/** Draw n without replacement; parts the robot's base leans towards (BASE_LEANS) are three times as likely. */
function leanSample(rng: Rng, ids: PartId[], n: number, robot?: Robot): PartId[] {
  const lean = BASE_LEANS[robot?.base ?? 'box'];
  const pool = [...ids], out: PartId[] = [];
  while (out.length < n && pool.length) {
    const w = pool.map((id) => (lean.includes(id) ? 3 : 1));
    let roll = rng.next() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < pool.length - 1 && (roll -= w[i]) >= 0) i++;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
export function dealHand(rng: Rng, counts: HandCounts, robot?: Robot): PartId[] {
  const of = (r: Rarity, not: PartId[] = []) => PARTS.filter((p) => p.rarity === r && usefulTo(robot, p.id) && !not.includes(p.id)).map((p) => p.id);
  const out: PartId[] = [];
  for (const r of ['rare', 'uncommon', 'common'] as Rarity[]) out.push(...leanSample(rng, of(r), counts[r], robot));
  // A short rarity pool tops up from commons, then anything, so every team's hand is the same size.
  const want = counts.common + counts.uncommon + counts.rare;
  if (out.length < want) out.push(...rng.sample(of('common', out), want - out.length));
  if (out.length < want) out.push(...rng.sample(PARTS.map((p) => p.id).filter((id) => !out.includes(id)), want - out.length));
  return out;
}

// ---------- chassis bases ----------
export type BaseId = 'box' | 'lowrider' | 'tower' | 'dome' | 'skiff';
export const BASES: { id: BaseId; name: string; icon: string; good: string }[] = [
  { id: 'box', name: 'Boxy', icon: '📦', good: 'Standard weight, clearance and stability. Gets an even mix of parts' },
  { id: 'lowrider', name: 'Lowrider', icon: '🛹', good: 'Lower and steadier, with less clearance. Gets more speed parts' },
  { id: 'tower', name: 'Tower', icon: '🗼', good: 'More clearance, easier to tip. Gets more climbing and air parts' },
  { id: 'dome', name: 'Dome', icon: '🐢', good: 'Tougher shell, one unit heavier. Gets more fighting parts' },
  { id: 'skiff', name: 'Skiff', icon: '🛶', good: 'Boat hull: floats better, a little slower on land. Gets more water parts' },
];
/** Parts each base is dealt more often (3x weight in dealHand). Boxy leans nowhere. */
export const BASE_LEANS: Record<BaseId, PartId[]> = {
  box: [],
  lowrider: ['motor', 'grippy', 'booster', 'magnet', 'nitro', 'gyro', 'battery'],
  tower: ['bigWheels', 'suspension', 'riserBlocks', 'wings', 'spring', 'treads', 'flywheel'],
  dome: ['armor', 'counterweight', 'wedge', 'spikes', 'scoop', 'hammer', 'forcefield'],
  skiff: ['floats', 'waterJet', 'fan', 'bigWheels', 'battery', 'wings', 'gyro'],
};
export const BASE_IDS = BASES.map((b) => b.id);

export type Robot = Partial<Record<Slot, PartId>> & { base?: BaseId; /** Upgraded slots. */ lv?: Partial<Record<Slot, 2>> };
/** Every slot can be filled. */
export const MAX_EXTRAS = SLOTS.length;

export const partsOf = (r: Robot) => SLOTS.filter((s) => r[s]).map((s) => r[s]!) as PartId[];
export const extras = (r: Robot) => partsOf(r).length;
export const filledSlots = (r: Robot) => SLOTS.filter((s) => r[s]);

/** Why `part` can't go in `slot` (or null if it can). */
export function cannotAdd(r: Robot, part: PartId, slot: Slot, limit = MAX_EXTRAS): string | null {
  const d = PART_BY_ID[part];
  if (!d) return 'Unknown part.';
  if (!d.slots.includes(slot)) return `${d.name} can't go there.`;
  if (r[slot]) return 'That spot is taken.';
  if (!MULTI.includes(part) && partsOf(r).includes(part)) return `You already have ${d.name.toLowerCase()}.`;
  if (WHEEL_PARTS.includes(part) && r.wheels) return 'One wheel upgrade at a time.';
  if (extras(r) >= limit) return `Max ${limit} parts.`;
  return null;
}
/** Why the part in `slot` can't be upgraded (or null if it can). Upgrades don't use up a part slot. */
export function cannotUpgrade(r: Robot, slot: Slot): string | null {
  const p = r[slot];
  if (!p) return 'Nothing there to upgrade.';
  if (!UPGRADABLE.includes(p)) return `${PART_BY_ID[p].name} can't be upgraded.`;
  if (r.lv?.[slot] === 2) return 'Already upgraded.';
  return null;
}
export type Tinker = { removes: Slot[]; add?: { part: PartId; slot: Slot } };
/** Applies a tinker (removes first, then one add or upgrade). Returns the new robot, or an error. Shared so the phone previews exactly what the server will do. */
export function applyTinker(r: Robot, t: Tinker, hand?: PartId[]): { robot: Robot; label: string } | { error: string } {
  const removes = [...new Set(t.removes ?? [])];
  const out: Robot = { ...r, lv: { ...r.lv } };
  for (const s of removes) {
    if (!SLOTS.includes(s) || !out[s]) return { error: 'Nothing to remove there.' };
    delete out[s];
    delete out.lv![s];
  }
  const bits: string[] = [];
  if (t.add) {
    const { part, slot } = t.add;
    if (!PART_BY_ID[part] || !SLOTS.includes(slot)) return { error: 'Pick a part and a spot.' };
    if (hand && !hand.includes(part)) return { error: 'That part is not in your crate this round.' };
    if (out[slot] === part) {
      const why = cannotUpgrade(out, slot);
      if (why) return { error: why };
      out.lv![slot] = 2;
      bits.push(`upgraded ${PART_BY_ID[part].name}`);
    } else {
      const why = cannotAdd(out, part, slot, MAX_EXTRAS);
      if (why) return { error: why };
      out[slot] = part;
      bits.push(`added ${PART_BY_ID[part].name}`);
    }
  }
  if (removes.length) bits.push(`removed ${removes.length === 1 ? PART_BY_ID[r[removes[0]]!].name : removes.length + ' parts'}`);
  if (!Object.keys(out.lv!).length) delete out.lv;
  return { robot: out, label: bits.join(', ') };
}
/** Parses a robot from a client. With `hand`, every newly added part must come from it (parts in `prev` may stay). */
export function validRobot(r: unknown, limit: number, hand?: PartId[], prev?: Robot): Robot | null {
  if (!r || typeof r !== 'object') return null;
  const out: Robot = {};
  const b = (r as any).base;
  if (b != null) {
    if (!BASE_IDS.includes(b)) return null;
    out.base = b;
  }
  const had = prev ? partsOf(prev) : [];
  for (const s of SLOTS) {
    const p = (r as any)[s];
    if (p == null) continue;
    if (typeof p !== 'string' || cannotAdd(out, p as PartId, s, limit)) return null;
    if (hand && !hand.includes(p as PartId) && !had.includes(p as PartId)) return null;
    out[s] = p as PartId;
    if (prev?.[s] === p && prev.lv?.[s] === 2) out.lv = { ...out.lv, [s]: 2 };
  }
  return out;
}

// ---------- stats ----------
export const G = 10;
const WATER_DRAG = 0.6;
export interface Stats {
  mass: number;
  cgX: number;
  cgY: number;
  drive: number;
  depletedDrive: number;
  top: number;
  mu: number;
  rr: number;
  drag: number;
  energy: number;
  drain: number;
  boost: number;
  boostDrain: number;
  boostSlot: Slot | null;
  stability: number;
  clearance: number;
  rough: number;
  damping: number;
  hp: number;
  attack: number;
  flip: number;
  lift: number;
  pitch: number;
  buoy: number;
  waterTip: number;
  paddle: number;
  waterJetThrust: number;
  waterJetDrain: number;
  frontArmor: boolean;
  n: number;
}
const where = (r: Robot, p: PartId) => SLOTS.find((s) => r[s] === p) ?? null;
const lvMul = (r: Robot, s: Slot) => (r.lv?.[s] === 2 ? UPGRADE_MULT : 1);
/** Strength of a part on a robot, with slot-dependent value: upgrades x1.5, extra copies diminish (1, 0.6, 0.4...). */
const weighted = (r: Robot, p: PartId, val: (s: Slot) => number = () => 1) =>
  SLOTS.filter((s) => r[s] === p)
    .map((s) => val(s) * lvMul(r, s))
    .sort((a, b) => b - a)
    .reduce((a, x, i) => a + x * (MULTI_WEIGHTS[i] ?? 0.2), 0);
/** Total strength of a part (0 if absent, 1 for one plain copy). */
export const amt = (r: Robot, p: PartId) => weighted(r, p);

export function stats(r: Robot): Stats {
  const base = r.base ?? 'box';
  let m = 10 + (base === 'dome' ? 1 : 0),
    mx = 0,
    my = m * (base === 'lowrider' ? 0.4 : base === 'tower' ? 0.6 : base === 'skiff' ? 0.45 : 0.5);
  for (const s of SLOTS) {
    const p = r[s];
    if (!p) continue;
    const pm = PART_BY_ID[p].mass * lvMul(r, s);
    m += pm;
    mx += pm * SLOT_POS[s][0];
    my += pm * SLOT_POS[s][1];
  }
  const cgX = mx / m,
    cgY = my / m;
  const has = (p: PartId) => where(r, p);
  const big = !!has('bigWheels'),
    grippy = !!has('grippy'),
    treads = !!has('treads');
  const kMotor = amt(r, 'motor'),
    kBat = amt(r, 'battery'),
    kArmor = amt(r, 'armor'),
    kMag = amt(r, 'magnet'),
    kFan = amt(r, 'fan'),
    kSpring = amt(r, 'spring'),
    kWings = amt(r, 'wings'),
    kSpikes = amt(r, 'spikes'),
    nFloats = SLOTS.filter((s) => r[s] === 'floats').length;
  const booster = has('booster'),
    nitro = has('nitro');
  const wingSlot = has('wings');
  const floatsUnder = r.under === 'floats',
    floatsTop = r.topFront === 'floats' || r.topRear === 'floats';
  const cwStab = weighted(r, 'counterweight', (s) => (s === 'under' ? 0.15 : 0)),
    cwClear = weighted(r, 'counterweight', (s) => (s === 'under' ? 0.1 : 0)),
    cwPitch = weighted(r, 'counterweight', (s) => (s === 'front' ? 0.15 : 0));
  const hammer = has('hammer');
  const wedge = has('wedge');
  const field = !!has('forcefield');
  const risers = r.under === 'riserBlocks';
  const jet = r.rear === 'waterJet';
  const kHammer = hammer ? lvMul(r, hammer) : 0,
    kWedge = wedge ? lvMul(r, wedge) : 0,
    kBoost = booster ? lvMul(r, booster) : 1;
  let stability =
    1.9 - 1.8 * cgY - 0.5 * Math.abs(cgX) + cwStab - (booster === 'topRear' ? 0.25 : 0) + (has('gyro') ? 0.6 : 0) + (base === 'lowrider' ? 0.2 : base === 'tower' ? -0.2 : 0) - 0.1 * kSpring - (risers ? 0.15 : 0);
  stability = Math.max(0.1, Math.min(2, stability));
  const n = extras(r);
  const boosterForce = (booster === 'rear' ? 90 : booster === 'topRear' ? 80 : booster === 'under' ? 55 : 0) * kBoost;
  const nitroForce = nitro ? 140 : 0;
  const useNitro = nitroForce > boosterForce;
  return {
    mass: m,
    cgX,
    cgY,
    drive: 120 * (1 + 0.6 * kMotor) * (big ? 0.8 : 1) * (treads ? 1.15 : 1),
    depletedDrive: r.under === 'flywheel' ? 0.4 : 0.25,
    top: 18 * (base === 'skiff' ? 0.93 : 1) * (big ? 1.25 : 1) * (1 + 0.15 * kMotor) * (treads ? 0.75 : 1) * (1 + 0.1 * kFan),
    mu: 0.9 + (grippy ? 0.4 : 0) + (big ? 0.05 : 0) + (treads ? 0.5 : 0) + 0.3 * kMag,
    rr: 0.02 + (grippy ? 0.03 : 0) + (big ? 0.01 : 0) + (treads ? 0.04 : 0),
    drag: 0.02 + 0.01 * n + 0.03 * kWings + 0.02 * nFloats + 0.01 * kSpikes,
    energy: 100 * (1 + 0.8 * kBat),
    drain: 4 + 3 * kMotor + kHammer + kMag + kFan + (field ? 2 : 0),
    boost: useNitro ? nitroForce : boosterForce,
    boostDrain: useNitro ? 18 : 14,
    boostSlot: useNitro ? nitro : booster,
    stability,
    clearance:
      0.45 + (big ? 0.3 : 0) + (has('suspension') ? 0.15 : 0) + (treads ? 0.05 : 0) + 0.1 * kSpring + (base === 'lowrider' ? -0.1 : base === 'tower' ? 0.15 : 0) -
      (wedge === 'front' ? 0.2 : 0) - (floatsUnder ? 0.15 : 0) - cwClear + (risers ? 0.2 : 0),
    rough: 0.3 + (big ? 0.35 : 0) + (has('suspension') ? 0.35 : 0) + (treads ? 0.3 : 0),
    damping: (has('suspension') ? 1 : 0) + 0.6 * kSpring,
    hp: 100 + 70 * kArmor - (wingSlot ? 25 : 0) + 15 * kSpikes + (field ? 120 : 0) + (base === 'dome' ? 20 : 0),
    attack: (hammer === 'topFront' ? 30 : hammer === 'front' ? 22 : hammer === 'topRear' ? 12 : 0) * kHammer + 8 * kSpikes,
    flip: Math.max((wedge === 'front' ? 1 : wedge === 'rear' ? 0.35 : 0) * kWedge, has('scoop') ? 0.6 : 0),
    lift: kWings + 0.2 * kSpring,
    pitch: -0.35 - 1.2 * cgX + (wingSlot === 'topFront' ? 0.35 : 0) - cwPitch,
    buoy: 9 + (base === 'skiff' ? 9 : 0) + weighted(r, 'floats', (s) => (s === 'under' ? 24 : 18)) + (jet ? 5 : 0),
    // Floats up top tip you over in water, unless another set underneath keeps you upright.
    waterTip: floatsTop ? (floatsUnder ? 0.2 : 0.45) : 0,
    paddle: 22 * (base === 'skiff' ? 1.2 : 1) * (big ? 1.5 : 1) * (1 + 0.3 * kMotor) * (treads ? 0.8 : 1) + 15 * kFan,
    waterJetThrust: jet ? 20 : 0,
    waterJetDrain: jet ? 2 : 0,
    frontArmor: r.front === 'armor',
    n,
  };
}

/** 0–10 bars for the phones and TV. Purely descriptive; the simulation uses the full stats. */
export function bars(r: Robot): { key: string; label: string; value: number }[] {
  const s = stats(r);
  const c = (v: number) => Math.max(0, Math.min(10, Math.round(v * 10) / 10));
  const buoyancy = s.buoy / s.mass;
  // Steady speed while afloat on full power, after any short boost wears off.
  const waterSpeed = Math.sqrt((s.paddle + s.waterJetThrust) / WATER_DRAG);
  return [
    { key: 'speed', label: 'Speed', value: c(((s.top / 18) * 4 + (s.boost / 90) * 4 - (s.mass - 10) / 6) * 1.1) },
    { key: 'power', label: 'Push', value: c((Math.min(s.drive, s.mu * s.mass * G) / 30) * 1.2 + s.mass / 8) },
    { key: 'grip', label: 'Grip', value: c((s.mu - 0.6) * 12) },
    { key: 'stability', label: 'Stability', value: c(s.stability * 5) },
    { key: 'tough', label: 'Toughness', value: c(s.hp / 20) },
    { key: 'attack', label: 'Attack', value: c(s.attack / 3 + s.flip * 5) },
    { key: 'terrain', label: 'Terrain', value: c(s.rough * 7 + s.clearance * 3) },
    { key: 'air', label: 'Air', value: c(s.lift * 5 + s.damping * 3 + (s.boost ? 2 : 0)) },
    { key: 'flotation', label: 'Flotation', value: buoyancy < 1 ? 0 : c(buoyancy * 6 - s.waterTip * 6) },
    { key: 'waterSpeed', label: 'Water speed', value: c((waterSpeed / 12) * 10) },
    { key: 'battery', label: 'Battery', value: c(s.energy / 18) },
  ];
}

// ---------- events ----------
export type EventId =
  | 'drag' | 'battle' | 'tug' | 'sumo' | 'obstacle' | 'jump' | 'hill' | 'water' | 'ice' | 'mud' | 'marathon'
  | 'splash' | 'river' | 'pass' | 'icesumo' | 'moat' | 'mudbrawl';
/** Arena events (round ring, everyone at once). */
export const ARENA_EVENTS: EventId[] = ['sumo', 'battle', 'icesumo', 'moat', 'mudbrawl'];
/** Arena events scored on damage, like Battle Royale. */
export const BRAWL_EVENTS: EventId[] = ['battle', 'moat', 'mudbrawl'];
export interface EventDef {
  id: EventId;
  name: string;
  icon: string;
  blurb: string;
  /** Which bars matter (shown highlighted on phones). */
  keys: string[];
}
export const EVENTS: EventDef[] = [
  { id: 'drag', name: 'Drag Race', icon: '🏁', blurb: '200 m flat out. Speed, launch grip, light weight.', keys: ['speed', 'grip', 'battery'] },
  { id: 'battle', name: 'Battle Royale', icon: '💥', blurb: 'Everyone in one arena. Last robot running wins.', keys: ['attack', 'tough', 'stability'] },
  { id: 'tug', name: 'Tug of War', icon: '🪢', blurb: 'Three rounds of one-on-one pulls, paired by record.', keys: ['power', 'grip', 'battery'] },
  { id: 'sumo', name: 'Sumo', icon: '⭕', blurb: 'Shove everyone out of the ring. Weight and grip.', keys: ['power', 'grip', 'stability'] },
  { id: 'obstacle', name: 'Obstacle Course', icon: '🪨', blurb: 'Rubble, logs, a ramp and a second lap of rubble. Clearance and suspension.', keys: ['terrain', 'stability', 'speed'] },
  { id: 'jump', name: 'Long Jump', icon: '🛫', blurb: 'Hit the ramp fast, fly far, land on your wheels.', keys: ['speed', 'air', 'stability'] },
  { id: 'hill', name: 'Hill Climb', icon: '⛰️', blurb: 'The slope keeps getting steeper. Grip, power, balance.', keys: ['grip', 'power', 'stability'] },
  { id: 'water', name: 'Water Crossing', icon: '🌊', blurb: 'Drive off the dock and across 70 m of pond.', keys: ['flotation', 'waterSpeed', 'battery'] },
  { id: 'ice', name: 'Ice Rink', icon: '🧊', blurb: '120 m of sheet ice. Wheels slip, boosters don’t, and wobbly robots spin out.', keys: ['grip', 'stability', 'speed'] },
  { id: 'mud', name: 'Mud Bog', icon: '🟫', blurb: '80 m of deep mud. Ride high on big wheels or get bogged down.', keys: ['terrain', 'power', 'grip'] },
  // hybrids: each mixes two or three of the classic skills
  { id: 'splash', name: 'Splash Ramp', icon: '🏄', blurb: 'Climb a steep kicker, fly off it into the pond, then paddle to the far bank. Too weak and you never make the ramp.', keys: ['power', 'air', 'flotation'] },
  { id: 'river', name: 'River Run', icon: '🏞️', blurb: 'Water, a muddy island, more water, then dry land. Float, paddle, then claw through the mud.', keys: ['flotation', 'waterSpeed', 'terrain'] },
  { id: 'pass', name: 'Icy Pass', icon: '🏔️', blurb: 'Climb to the top of the pass, then race across the frozen lake. Power to climb, grip and balance on the ice.', keys: ['power', 'grip', 'stability'] },
  { id: 'icesumo', name: 'Ice Sumo', icon: '⛸️', blurb: 'Sumo on a frozen ring. Everyone slides, so grip and balance matter as much as weight.', keys: ['power', 'grip', 'stability'] },
  { id: 'moat', name: 'Moat Brawl', icon: '🏰', blurb: 'Battle on a platform with no walls. Get knocked into the moat and you sink, unless you float and climb back out.', keys: ['attack', 'tough', 'flotation'] },
  { id: 'mudbrawl', name: 'Mud Pit Brawl', icon: '🤼', blurb: 'Battle Royale in knee-deep mud. Nobody is fast, so terrain wheels and big hits win.', keys: ['attack', 'tough', 'terrain'] },
  { id: 'marathon', name: 'Endurance Run', icon: '🔋', blurb: '300 m with the motors working overtime. Whoever’s battery lasts goes furthest.', keys: ['battery', 'speed', 'power'] },
];
export const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<EventId, EventDef>;

/** Robot states in frames. */
export const ST = { ok: 0, boost: 1, flipped: 2, out: 3, sunk: 4, air: 5, done: 6, stuck: 7 } as const;
export interface SimResult {
  event: EventId;
  /** Seconds of simulated time per frame. */
  dt: number;
  /** frames[t][robot] = [x, y, rot, state]. */
  frames: number[][][];
  /** Higher is better; used for placement. */
  value: number[];
  label: string[];
  /** [robot index, text with % for the name]. */
  notes: [number, string][];
  /** Event-specific extras for drawing (track length, arena radius, tug pairings…). */
  extra: Record<string, any>;
}
export const CHAOS = [0, 0.15, 0.4];
const STEP = 0.05;
const SAMPLE = 4;
const r2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

interface Runner {
  s: Stats;
  x: number;
  y: number;
  v: number;
  rot: number;
  e: number;
  st: number;
  /** Deterministic wobble meter: flips when it crosses 1. */
  wob: number;
  wait: number;
  doneT: number | null;
  form: number;
}
function runners(rs: Robot[], rng: Rng, chaos: number): Runner[] {
  return rs.map((r) => {
    const s = stats(r);
    return { s, x: 0, y: 0, v: 0, rot: 0, e: s.energy, st: ST.ok, wob: 0, wait: 0, doneT: null, form: 1 + rng.noise() * CHAOS[chaos] * 0.4 };
  });
}
/** Wheel force (traction-limited) plus booster thrust. `muScale` for slippery ground, `normal` for slopes. */
function thrust(u: Runner, boosting: boolean, muScale = 1, normal = 1) {
  const pow = u.e > 0 ? 1 : u.s.depletedDrive;
  const wheel = Math.min(u.s.drive * u.form * pow * Math.max(0, 1 - u.v / u.s.top), u.s.mu * muScale * u.s.mass * G * normal);
  return wheel + (boosting && u.e > 0 ? u.s.boost : 0);
}
function drainE(u: Runner, boosting: boolean, extraDrain = 0) {
  u.e = Math.max(0, u.e - (u.s.drain + (boosting ? u.s.boostDrain : 0) + extraDrain) * STEP);
}
function wobble(u: Runner, risk: number, rng: Rng, chaos: number) {
  if (risk <= 0) return false;
  u.wob += risk * STEP * (1 + rng.noise() * CHAOS[chaos]);
  return u.wob >= 1;
}

export function simulate(event: EventId, rs: Robot[], seed: number, chaos = 1): SimResult {
  const rng = new Rng(seed);
  switch (event) {
    case 'drag':
      return line(event, rs, rng, chaos);
    case 'obstacle':
      return line(event, rs, rng, chaos);
    case 'water':
    case 'ice':
    case 'mud':
    case 'marathon':
      return line(event, rs, rng, chaos);
    case 'splash':
    case 'river':
    case 'pass':
      return course(event, rs, rng, chaos);
    case 'icesumo':
    case 'moat':
    case 'mudbrawl':
      return arena(event, rs, rng, chaos);
    case 'hill':
      return hill(rs, rng, chaos);
    case 'jump':
      return jump(rs, rng, chaos);
    case 'sumo':
    case 'battle':
      return arena(event, rs, rng, chaos);
    case 'tug':
      return tug(rs, rng, chaos);
  }
}

// ---------- straight-line events: drag race, obstacle course, water crossing ----------
export interface Segment {
  from: number;
  to: number;
  kind: 'flat' | 'rough' | 'log' | 'ramp' | 'gravel' | 'water';
  p?: number;
}
export const COURSE: Segment[] = [
  { from: 0, to: 12, kind: 'flat' },
  { from: 12, to: 30, kind: 'rough', p: 1 },
  { from: 30, to: 31, kind: 'log', p: 0.7 },
  { from: 31, to: 46, kind: 'ramp', p: 0.35 },
  { from: 46, to: 62, kind: 'rough', p: 1.5 },
  { from: 62, to: 63, kind: 'log', p: 0.95 },
  { from: 63, to: 82, kind: 'gravel', p: 0.55 },
  { from: 82, to: 95, kind: 'flat' },
  { from: 95, to: 110, kind: 'rough', p: 1.2 },
  { from: 110, to: 111, kind: 'log', p: 0.8 },
  { from: 111, to: 126, kind: 'gravel', p: 0.6 },
  { from: 126, to: 140, kind: 'flat' },
];
export const POND = { dock: 15, far: 85 };
const TRACK = { drag: 200, obstacle: 140, water: POND.far, ice: 120, mud: 80, marathon: 300 } as const;
const TIME_LIMIT = { drag: 32, obstacle: 65, water: 55, ice: 40, mud: 50, marathon: 45 } as const;
/** Ice: wheel grip is a fifth of normal (boosters push regardless). */
const ICE_MU = 0.18;
/** Endurance Run: motors drain this many times faster than usual. */
const MARATHON_DRAIN = 3;
/** Endurance Run: a robot with a flat battery limps along at this speed (m/s); flywheels do better. */
const LIMP = 2;
/** Mud: extra rolling resistance, less for high, rough-terrain robots. */
const mudDrag = (s: Stats) => clamp(0.35 - 0.25 * s.clearance - 0.2 * s.rough, 0.05, 0.35);

function line(event: 'drag' | 'obstacle' | 'water' | 'ice' | 'mud' | 'marathon', rs: Robot[], rng: Rng, chaos: number): SimResult {
  const us = runners(rs, rng, chaos);
  const L = TRACK[event],
    T = TIME_LIMIT[event];
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const logsHit = us.map(() => new Set<number>());
  let t = 0;
  for (let k = 0; t < T && us.some((u) => u.doneT == null && u.st !== ST.sunk && u.st !== ST.out); k++, t += STEP) {
    us.forEach((u, i) => {
      if (u.doneT != null || u.st === ST.sunk || u.st === ST.out) return;
      if (event === 'drag' && u.st === ST.flipped) {
        // Sliding on its back until it stops.
        u.v = Math.max(0, u.v - 8 * STEP);
        u.x += u.v * STEP;
        if (u.v === 0) u.st = ST.out;
        return;
      }
      if (u.wait > 0) {
        u.wait -= STEP;
        u.v = 0;
        if (u.wait <= 0) u.st = ST.ok;
        return;
      }
      const seg = event === 'obstacle' ? COURSE.find((g) => u.x >= g.from && u.x < g.to) ?? COURSE[COURSE.length - 1] : null;
      const inWater = event === 'water' && u.x >= POND.dock;
      const jetRunning = inWater && u.e > 0;
      const boosting = u.s.boost > 0 && u.e > u.s.energy * (event === 'drag' ? 0.25 : 0.4) && (event !== 'obstacle' || seg?.kind === 'flat' || seg?.kind === 'ramp');
      let a: number;
      if (inWater) {
        // Floating or sinking.
        const ratio = u.s.buoy / u.s.mass;
        if (ratio < 1) {
          u.y -= (0.3 + (1 - ratio) * 5) * STEP;
          if (u.y < -1.6) {
            u.st = ST.sunk;
            notes.push([i, ratio < 0.6 ? '% sank like a dropped toaster.' : '% almost floated. Almost.']);
            return;
          }
        } else u.y = Math.max(u.y - STEP, -0.25 / ratio);
        const paddle = u.e > 0 ? u.s.paddle * u.form + u.s.waterJetThrust : u.s.paddle * 0.25;
        const prop = paddle + (boosting ? u.s.boost * (u.s.boostSlot === 'under' ? 0.5 : 1) : 0);
        a = (prop - WATER_DRAG * u.v * u.v) / u.s.mass;
        if (u.s.waterTip && wobble(u, u.s.waterTip * (1.3 - u.s.stability) * 1.5, rng, chaos)) {
          u.st = ST.sunk;
          notes.push([i, '% capsized. Flotation on the roof was a choice.']);
          return;
        }
      } else if (seg && seg.kind === 'ramp') {
        const th = seg.p!;
        a = (thrust(u, boosting, 1, Math.cos(th)) - u.s.mass * G * Math.sin(th) - u.s.drag * u.v * u.v) / u.s.mass;
      } else {
        const mu = seg?.kind === 'gravel' ? seg.p! : event === 'ice' ? ICE_MU : event === 'mud' ? 0.6 : 1;
        const rr = event === 'ice' ? u.s.rr * 0.5 : event === 'mud' ? u.s.rr + mudDrag(u.s) : u.s.rr;
        a = (thrust(u, boosting, mu) - rr * u.s.mass * G - u.s.drag * u.v * u.v) / u.s.mass;
      }
      drainE(u, boosting, (jetRunning ? u.s.waterJetDrain : 0) + (event === 'marathon' ? u.s.drain * (MARATHON_DRAIN - 1) : 0));
      u.v = Math.max(0, u.v + a * STEP);
      if (seg?.kind === 'rough') {
        const cap = 3 + 9 * u.s.rough * (1.2 - 0.2 * seg.p!);
        if (u.v > cap) u.v = cap;
        if (wobble(u, Math.max(0, 0.95 - u.s.stability - 0.3 * u.s.damping) * u.v * 0.06 * seg.p!, rng, chaos)) {
          u.st = ST.flipped;
          u.wait = 3;
          u.wob = 0;
          notes.push([i, '% rolled over in the rubble and had to be flipped back by a marshal.']);
          return;
        }
      }
      if (seg?.kind === 'log' && !logsHit[i].has(seg.from)) {
        logsHit[i].add(seg.from);
        const climb = u.s.clearance + (u.s.rough > 0.6 ? 0.1 : 0);
        if (climb < seg.p!) {
          u.st = ST.stuck;
          u.wait = 1 + (seg.p! - climb) * 7;
          u.v = 0;
          if (seg.p! - climb > 0.3) notes.push([i, '% beached itself on a log.']);
          return;
        }
      }
      if (event === 'ice' && wobble(u, Math.max(0, 1.1 - u.s.stability) * (0.15 + (boosting ? u.s.boost / 120 : 0)) * u.v * 0.08, rng, chaos)) {
        u.st = ST.stuck;
        u.wait = 1.5;
        u.wob = 0;
        u.v = 0;
        if (!logsHit[i].has(-1)) notes.push([i, '% spun out on the ice.']);
        logsHit[i].add(-1);
        return;
      }
      if (event === 'mud') {
        // Top speed through the mud depends on wheels and suspension; heavy, low robots bog down.
        const cap = 2 + 8 * u.s.rough;
        if (u.v > cap) u.v = cap;
        if (wobble(u, Math.max(0, 0.7 - u.s.clearance) * (u.s.mass / 10) * 0.15, rng, chaos)) {
          u.st = ST.stuck;
          u.wait = 2;
          u.wob = 0;
          u.v = 0;
          if (!logsHit[i].has(-1)) notes.push([i, '% got bogged down in the mud.']);
          logsHit[i].add(-1);
          return;
        }
      }
      if (event === 'marathon' && u.e <= 0) {
        const cap = LIMP * (u.s.depletedDrive / 0.25);
        if (u.v > cap) u.v = Math.max(cap, u.v - 3 * STEP);
        // Only the first two flat batteries get a line, or the notes would list everyone.
        if (!logsHit[i].has(-1) && notes.length < 2) notes.push([i, notes.length ? '% is out of juice too.' : '% ran out of battery first and is limping on.']);
        logsHit[i].add(-1);
      }
      // Booster wheelies on the drag strip.
      if (event === 'drag' && boosting && wobble(u, Math.max(0, 0.75 - u.s.stability) * (u.s.boost / 60) * 1.4, rng, chaos)) {
        u.st = ST.flipped;
        u.v *= 0.3;
        notes.push([i, '% popped a wheelie, kept going, and landed on its back.']);
        return;
      }
      u.st = inWater ? ST.ok : boosting ? ST.boost : ST.ok;
      u.x += u.v * STEP;
      if (event === 'obstacle' && seg?.kind === 'ramp') u.y = (u.x - seg.from) * Math.tan(seg.p!);
      else if (event === 'obstacle' && u.x >= 46) u.y = 15 * Math.tan(0.35);
      if (u.x >= L) {
        u.x = L;
        u.doneT = t;
        u.st = ST.done;
      }
    });
    if (k % SAMPLE === 0) frames.push(us.map((u) => [r2(u.x), r2(u.y), 0, u.st]));
  }
  frames.push(us.map((u) => [r2(u.x), r2(u.y), 0, u.st]));
  const value = us.map((u) => (u.doneT != null ? 1000 - u.doneT : u.x));
  const label = us.map((u) => (u.doneT != null ? `${u.doneT.toFixed(2)} s` : u.st === ST.sunk ? `sank at ${Math.max(0, u.x - POND.dock).toFixed(1)} m` : `${u.x.toFixed(1)} m`));
  return { event, dt: STEP * SAMPLE, frames, value, label, notes, extra: { length: L, course: event === 'obstacle' ? COURSE : undefined, pond: event === 'water' ? POND : undefined } };
}

// ---------- hybrid courses: a list of legs, each with its own ground ----------
export type LegKind = 'flat' | 'ramp' | 'kicker' | 'water' | 'mud' | 'ice';
/** `p` is the slope angle for ramps and kickers. A kicker is a ramp you fly off: the ground drops back to 0 after it. */
export interface Leg { from: number; to: number; kind: LegKind; p?: number }
export type CourseId = 'splash' | 'river' | 'pass';
export const LEGS: Record<CourseId, Leg[]> = {
  splash: [
    { from: 0, to: 30, kind: 'flat' },
    { from: 30, to: 39, kind: 'kicker', p: 0.42 },
    { from: 39, to: 92, kind: 'water' },
    { from: 92, to: 105, kind: 'flat' },
  ],
  river: [
    { from: 0, to: 12, kind: 'flat' },
    { from: 12, to: 40, kind: 'water' },
    { from: 40, to: 56, kind: 'mud' },
    { from: 56, to: 82, kind: 'water' },
    { from: 82, to: 98, kind: 'flat' },
  ],
  pass: [
    { from: 0, to: 10, kind: 'flat' },
    { from: 10, to: 36, kind: 'ramp', p: 0.36 },
    { from: 36, to: 100, kind: 'ice' },
    { from: 100, to: 112, kind: 'flat' },
  ],
};
const COURSE_TIME: Record<CourseId, number> = { splash: 60, river: 60, pass: 45 };
export const legAt = (legs: Leg[], x: number) => legs.find((g) => x >= g.from && x < g.to) ?? legs[legs.length - 1];
/** Ground (or water surface) height at x. */
export function legHeight(legs: Leg[], x: number): number {
  let h = 0;
  for (const g of legs) {
    if (x < g.from) break;
    if (g.kind === 'ramp' || g.kind === 'kicker') h += (Math.min(x, g.to) - g.from) * Math.tan(g.p!);
    if (g.kind === 'kicker' && x >= g.to) h = 0;
  }
  return h;
}

function course(event: CourseId, rs: Robot[], rng: Rng, chaos: number): SimResult {
  const legs = LEGS[event];
  const us = runners(rs, rng, chaos);
  const L = legs[legs.length - 1].to,
    T = COURSE_TIME[event];
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const noted = us.map(() => new Set<string>());
  const note = (i: number, key: string, text: string) => {
    if (noted[i].has(key)) return;
    noted[i].add(key);
    notes.push([i, text]);
  };
  const air = us.map(() => ({ vx: 0, vy: 0, w: 0, flying: false }));
  const stall = us.map(() => 0);
  let t = 0;
  for (let k = 0; t < T && us.some((u) => u.doneT == null && u.st !== ST.sunk && u.st !== ST.out); k++, t += STEP) {
    us.forEach((u, i) => {
      if (u.doneT != null || u.st === ST.sunk || u.st === ST.out) return;
      if (u.wait > 0) {
        u.wait -= STEP;
        u.v = 0;
        if (u.wait <= 0) u.st = ST.ok;
        return;
      }
      const f = air[i];
      if (f.flying) {
        const sp = Math.hypot(f.vx, f.vy);
        const boosting = u.s.boostSlot === 'under' && u.e > 0;
        drainE(u, boosting);
        f.vy += (-G + Math.min(7, u.s.lift * 0.022 * sp * sp) + (boosting ? 3 : 0)) * STEP;
        f.vx -= ((u.s.drag * sp * f.vx) / u.s.mass) * STEP;
        u.x += f.vx * STEP;
        u.y += f.vy * STEP;
        u.rot += f.w * STEP;
        u.st = ST.air;
        const g = legAt(legs, u.x);
        const floor = legHeight(legs, u.x);
        if (u.y > floor) return;
        f.flying = false;
        u.y = floor;
        u.v = f.vx * 0.6;
        const tilt = Math.abs(u.rot);
        u.rot = 0;
        if (g.kind === 'water') {
          // A clean entry keeps some speed; a belly flop stops you dead for a moment.
          if (tilt > 0.5) {
            u.v = 0;
            u.wait = 1.2;
            u.st = ST.stuck;
            note(i, 'flop', '% belly-flopped into the pond.');
          }
        } else if (tilt > 0.32 + 0.35 * u.s.damping + 0.1 * u.s.stability) {
          u.v = 0;
          u.wait = 3;
          u.st = ST.flipped;
          note(i, 'crash', '% crash-landed and had to be flipped back by a marshal.');
        }
        return;
      }
      const g = legAt(legs, u.x);
      const level = legHeight(legs, u.x);
      const boosting = u.s.boost > 0 && u.e > u.s.energy * 0.4 && g.kind !== 'mud';
      let a: number;
      if (g.kind === 'water') {
        const ratio = u.s.buoy / u.s.mass;
        if (ratio < 1) {
          u.y -= (0.3 + (1 - ratio) * 5) * STEP;
          if (level - u.y > 1.6) {
            u.st = ST.sunk;
            note(i, 'sink', ratio < 0.6 ? '% sank like a dropped toaster.' : '% almost floated. Almost.');
            return;
          }
        } else u.y = Math.max(u.y - STEP, level - 0.25 / ratio);
        const paddle = u.e > 0 ? u.s.paddle * u.form + u.s.waterJetThrust : u.s.paddle * 0.25;
        a = (paddle + (boosting ? u.s.boost * (u.s.boostSlot === 'under' ? 0.5 : 1) : 0) - WATER_DRAG * u.v * u.v) / u.s.mass;
        if (u.s.waterTip && wobble(u, u.s.waterTip * (1.3 - u.s.stability) * 1.5, rng, chaos)) {
          u.st = ST.sunk;
          note(i, 'sink', '% capsized. Flotation on the roof was a choice.');
          return;
        }
        drainE(u, boosting, u.e > 0 ? u.s.waterJetDrain : 0);
      } else if (g.kind === 'ramp' || g.kind === 'kicker') {
        const th = g.p!;
        a = (thrust(u, boosting, 1, Math.cos(th)) - u.s.mass * G * Math.sin(th) - u.s.rr * u.s.mass * G * Math.cos(th) - u.s.drag * u.v * u.v) / u.s.mass;
        drainE(u, boosting);
        // Tipping backward on the slope, as in Hill Climb.
        if (Math.tan(th) > 0.6 + 0.55 * u.s.stability + 0.6 * u.s.cgX) {
          u.st = ST.flipped;
          u.wait = 3;
          u.v = 0;
          u.x = Math.max(g.from - 1, u.x - 4);
          u.y = legHeight(legs, u.x);
          note(i, 'tip', '% flipped over backwards on the climb.');
          return;
        }
      } else {
        const mu = g.kind === 'ice' ? ICE_MU : g.kind === 'mud' ? 0.6 : 1;
        const rr = g.kind === 'ice' ? u.s.rr * 0.5 : g.kind === 'mud' ? u.s.rr + mudDrag(u.s) : u.s.rr;
        a = (thrust(u, boosting, mu) - rr * u.s.mass * G - u.s.drag * u.v * u.v) / u.s.mass;
        drainE(u, boosting);
      }
      u.v = Math.max(0, u.v + a * STEP);
      // Too weak for the slope: it stalls, and after a moment gives up.
      if (g.kind === 'ramp' || g.kind === 'kicker') {
        stall[i] = u.v < 0.2 ? stall[i] + STEP : 0;
        if (stall[i] > 1.5) {
          u.st = ST.out;
          note(i, 'stall', g.kind === 'kicker' ? "% couldn't get up the ramp." : '% ran out of climb halfway up the pass.');
          return;
        }
      }
      if (g.kind === 'mud') {
        const cap = 2 + 8 * u.s.rough;
        if (u.v > cap) u.v = cap;
        if (wobble(u, Math.max(0, 0.7 - u.s.clearance) * (u.s.mass / 10) * 0.15, rng, chaos)) {
          u.st = ST.stuck;
          u.wait = 2;
          u.wob = 0;
          u.v = 0;
          note(i, 'mud', '% got bogged down in the mud.');
          return;
        }
      }
      if (g.kind === 'ice' && wobble(u, Math.max(0, 1.1 - u.s.stability) * (0.15 + (boosting ? u.s.boost / 120 : 0)) * u.v * 0.08, rng, chaos)) {
        u.st = ST.stuck;
        u.wait = 1.5;
        u.wob = 0;
        u.v = 0;
        note(i, 'ice', '% spun out on the ice.');
        return;
      }
      u.st = g.kind === 'water' ? ST.ok : boosting ? ST.boost : ST.ok;
      const th = g.kind === 'ramp' || g.kind === 'kicker' ? g.p! : 0;
      u.x += u.v * Math.cos(th) * STEP;
      u.rot = th;
      if (g.kind !== 'water') u.y = legHeight(legs, u.x);
      else if (legAt(legs, u.x).kind !== 'water') u.y = legHeight(legs, u.x);
      if (g.kind === 'kicker' && u.x >= g.to) {
        f.flying = true;
        f.vx = u.v * Math.cos(th);
        f.vy = u.v * Math.sin(th);
        f.w = u.s.pitch * (1 - (u.s.lift && u.s.pitch < 0 ? 0.45 : 0)) + rng.noise() * CHAOS[chaos] * 0.3;
        u.y = g.to > g.from ? (g.to - g.from) * Math.tan(th) : 0;
      }
      if (u.x >= L) {
        u.x = L;
        u.doneT = t;
        u.st = ST.done;
      }
    });
    if (k % SAMPLE === 0) frames.push(us.map((u) => [r2(u.x), r2(u.y), r2(u.rot), u.st]));
  }
  frames.push(us.map((u) => [r2(u.x), r2(u.y), r2(u.rot), u.st]));
  const value = us.map((u) => (u.doneT != null ? 1000 - u.doneT : u.x));
  const label = us.map((u) => (u.doneT != null ? `${u.doneT.toFixed(2)} s` : u.st === ST.sunk ? `sank at ${u.x.toFixed(1)} m` : `${u.x.toFixed(1)} m`));
  return { event, dt: STEP * SAMPLE, frames, value, label, notes, extra: { length: L, legs } };
}

// ---------- hill climb ----------
export const hillAngle = (x: number) => Math.min(1.25, 0.08 + 0.013 * x);
function hill(rs: Robot[], rng: Rng, chaos: number): SimResult {
  const us = runners(rs, rng, chaos);
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const stall = us.map(() => 0);
  for (let k = 0, t = 0; t < 35 && us.some((u) => u.doneT == null); k++, t += STEP) {
    us.forEach((u, i) => {
      if (u.doneT != null) return;
      const th = hillAngle(u.x);
      const boosting = u.s.boost > 0 && u.e > 0 && u.v < 4;
      // Quasi-static crawl: speed follows spare force, so momentum never carries anyone up the steep part.
      u.v = 0;
      const surplus = thrust(u, boosting, 1, Math.cos(th)) - u.s.mass * G * Math.sin(th) - u.s.rr * u.s.mass * G * Math.cos(th);
      drainE(u, boosting);
      u.v = clamp((surplus / (u.s.mass * G)) * 12, 0, 4);
      const dx = u.v * STEP;
      u.x += dx;
      u.y += Math.sin(th) * dx;
      u.rot = th;
      u.st = boosting ? ST.boost : ST.ok;
      // Tipping backward: front-heavy, low, stable robots resist.
      const tipLimit = 0.6 + 0.55 * u.s.stability + 0.6 * u.s.cgX - (boosting && u.s.boostSlot === 'topRear' ? 0.25 : 0);
      if (Math.tan(th) > tipLimit) {
        u.doneT = t;
        u.st = ST.flipped;
        u.rot = th + Math.PI * 0.8;
        notes.push([i, '% did a backflip off the hill.']);
        return;
      }
      stall[i] = u.v < 0.05 ? stall[i] + STEP : 0;
      if (stall[i] > 1) {
        u.doneT = t;
        u.st = ST.stuck;
        if (u.e <= 0) notes.push([i, '% ran out of battery and gave up.']);
      }
    });
    if (k % SAMPLE === 0) frames.push(us.map((u) => [r2(u.x), r2(u.y), r2(u.rot), u.st]));
  }
  frames.push(us.map((u) => [r2(u.x), r2(u.y), r2(u.rot), u.st]));
  const value = us.map((u) => (u.st === ST.flipped ? u.x * 0.92 : u.x));
  const label = us.map((u) => `${u.x.toFixed(1)} m${u.st === ST.flipped ? ' (flipped)' : ''}`);
  return { event: 'hill', dt: STEP * SAMPLE, frames, value, label, notes, extra: { length: Math.max(60, ...us.map((u) => u.x + 8)) } };
}

// ---------- long jump ----------
export const JUMP = { runway: 40, angle: 0.45, rampLen: 6 };
function jump(rs: Robot[], rng: Rng, chaos: number): SimResult {
  const us = runners(rs, rng, chaos);
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const air = us.map(() => ({ vx: 0, vy: 0, w: 0, flying: false, landed: false, crash: false }));
  const rampStart = JUMP.runway - JUMP.rampLen;
  for (let k = 0, t = 0; t < 30 && us.some((u) => u.doneT == null); k++, t += STEP) {
    us.forEach((u, i) => {
      if (u.doneT != null) return;
      const f = air[i];
      if (!f.flying) {
        const onRamp = u.x >= rampStart;
        const th = onRamp ? JUMP.angle : 0;
        const boosting = u.s.boost > 0 && u.e > 0;
        const a = (thrust(u, boosting, 1, Math.cos(th)) - u.s.mass * G * Math.sin(th) - u.s.rr * u.s.mass * G - u.s.drag * u.v * u.v) / u.s.mass;
        drainE(u, boosting);
        u.v = Math.max(0.5, u.v + a * STEP);
        u.x += u.v * Math.cos(th) * STEP;
        u.y = onRamp ? (u.x - rampStart) * Math.tan(JUMP.angle) : 0;
        u.rot = th;
        u.st = boosting ? ST.boost : ST.ok;
        if (u.x >= JUMP.runway) {
          f.flying = true;
          f.vx = u.v * Math.cos(JUMP.angle);
          f.vy = u.v * Math.sin(JUMP.angle);
          // Nose-down rotation unless the robot is tail-heavy or has nose-lifting wings.
          f.w = u.s.pitch * (1 - (u.s.lift && u.s.pitch < 0 ? 0.45 : 0)) + rng.noise() * CHAOS[chaos] * 0.3;
        }
        return;
      }
      const sp = Math.hypot(f.vx, f.vy);
      const boosting = u.s.boostSlot === 'under' && u.e > 0;
      const lift = Math.min(7, u.s.lift * 0.022 * sp * sp) + (boosting ? 3 : 0);
      drainE(u, boosting);
      f.vy += (-G + lift) * STEP;
      f.vx -= ((u.s.drag * sp * f.vx) / u.s.mass) * STEP;
      u.x += f.vx * STEP;
      u.y += f.vy * STEP;
      u.rot += f.w * STEP;
      u.st = ST.air;
      if (u.y <= 0) {
        u.y = 0;
        const tilt = Math.abs(u.rot);
        const impact = (Math.abs(f.vy) * u.s.mass) / 15;
        const tol = 0.32 + 0.35 * u.s.damping + 0.1 * u.s.stability;
        f.crash = tilt > tol || impact > 16 + 12 * u.s.damping;
        u.doneT = t;
        u.st = f.crash ? ST.flipped : ST.done;
        if (f.crash) {
          u.rot = u.rot > 0 ? Math.PI * 0.9 : -Math.PI * 0.9;
          notes.push([i, tilt > tol ? (u.rot > 0 ? '% landed on its tail and somersaulted.' : '% landed nose first. Ouch.') : '% landed so hard it bounced into pieces.']);
        } else u.rot = 0;
      }
    });
    if (k % SAMPLE === 0) frames.push(us.map((u) => [r2(u.x), r2(u.y), r2(u.rot), u.st]));
  }
  frames.push(us.map((u) => [r2(u.x), r2(u.y), r2(u.rot), u.st]));
  const dist = us.map((u) => Math.max(0, u.x - JUMP.runway));
  const value = dist.map((d, i) => (air[i].crash ? d * 0.6 : d));
  const label = dist.map((d, i) => `${d.toFixed(1)} m${air[i].crash ? ' (crashed: ×0.6)' : ''}`);
  return { event: 'jump', dt: STEP * SAMPLE, frames, value, label, notes, extra: { length: Math.max(80, ...us.map((u) => u.x + 6)) } };
}

// ---------- arena events: sumo and battle royale ----------
interface Bot {
  s: Stats;
  x: number;
  y: number;
  vx: number;
  vy: number;
  h: number;
  e: number;
  hp: number;
  out: number | null;
  flipped: number;
  /** Seconds left treading water in the moat (Moat Brawl). */
  swim: number;
  cool: number;
  form: number;
}
const BODY = 0.9;
function arena(event: 'sumo' | 'battle' | 'icesumo' | 'moat' | 'mudbrawl', rs: Robot[], rng: Rng, chaos: number): SimResult {
  const n = rs.length;
  /** Sumo rules (pushed out = out) or brawl rules (damage, flips). */
  const sumo = event === 'sumo' || event === 'icesumo';
  /** Ice cuts every robot's grip; mud caps speed (terrain wheels less so) and soaks up momentum. */
  const grip = event === 'icesumo' ? 0.3 : 1;
  const mud = event === 'mudbrawl';
  const R = sumo ? 8 + n * 0.35 : 10 + n * 0.5;
  const T = sumo ? 30 : 45;
  const bs: Bot[] = rs.map((r, i) => {
    const a = (i / n) * Math.PI * 2;
    const s = stats(r);
    return { s, x: Math.cos(a) * R * 0.62, y: Math.sin(a) * R * 0.62, vx: 0, vy: 0, h: a + Math.PI, e: s.energy, hp: s.hp, out: null, flipped: 0, swim: 0, cool: 0.5 + i * 0.07, form: 1 + rng.noise() * CHAOS[chaos] * 0.4 };
  });
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const alive = () => bs.filter((b) => b.out == null);
  const facing = (a: Bot, b: Bot) => Math.cos(Math.atan2(b.y - a.y, b.x - a.x) - a.h);
  const eliminate = (i: number, t: number, why: string) => {
    if (bs[i].out != null) return;
    bs[i].out = t;
    notes.push([i, why]);
  };
  let t = 0;
  for (let k = 0; t < T && alive().length > 1; k++, t += STEP) {
    bs.forEach((b) => {
      if (b.out != null || b.swim > 0) return;
      if (b.flipped > 0) {
        // Stable robots can right themselves after a moment; the rest are stuck.
        if (!sumo && b.s.stability >= 1.05) {
          b.flipped -= STEP;
        }
        return;
      }
      const others = bs.filter((o) => o !== b && o.out == null && o.swim <= 0);
      if (!others.length) return;
      const tgt = others.reduce((m, o) => (Math.hypot(o.x - b.x, o.y - b.y) < Math.hypot(m.x - b.x, m.y - b.y) ? o : m));
      const want = Math.atan2(tgt.y - b.y, tgt.x - b.x);
      let diff = ((want - b.h + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const turn = 2.6 * STEP;
      b.h += clamp(diff, -turn, turn);
      diff -= clamp(diff, -turn, turn);
      const d = Math.hypot(tgt.x - b.x, tgt.y - b.y);
      const boosting = b.s.boost > 0 && b.e > b.s.energy * 0.3 && d < 4 && Math.abs(diff) < 0.4;
      const fwd = b.vx * Math.cos(b.h) + b.vy * Math.sin(b.h);
      const pow = b.e > 0 ? 1 : b.s.depletedDrive;
      const wheel = Math.min(b.s.drive * b.form * pow * Math.max(0, 1 - fwd / Math.min(b.s.top, 9, mud ? 2 + 6 * b.s.rough : 99)), b.s.mu * grip * b.s.mass * G);
      const F = (Math.abs(diff) < 1 ? wheel : wheel * 0.3) + (boosting ? b.s.boost : 0);
      b.e = Math.max(0, b.e - (b.s.drain + (boosting ? b.s.boostDrain : 0)) * STEP);
      b.vx += (F / b.s.mass) * Math.cos(b.h) * STEP;
      b.vy += (F / b.s.mass) * Math.sin(b.h) * STEP;
    });
    // Ground grip: sideways and backward sliding is braked by traction (grip and weight hold you in place).
    for (const b of bs) {
      if (b.out != null) continue;
      if (b.swim > 0) {
        b.vx = b.vy = 0;
        continue;
      }
      const cos = Math.cos(b.h),
        sin = Math.sin(b.h);
      let fwd = b.vx * cos + b.vy * sin,
        side = -b.vx * sin + b.vy * cos;
      const brake = (b.flipped > 0 ? 0.6 : b.s.mu) * grip * G * STEP;
      side = Math.sign(side) * Math.max(0, Math.abs(side) - brake);
      if (fwd < 0) fwd = Math.min(0, fwd + brake);
      fwd *= 1 - (mud ? 1.6 : 0.5) * STEP;
      b.vx = fwd * cos - side * sin;
      b.vy = fwd * sin + side * cos;
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
    }
    // Collisions.
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const a = bs[i],
          c = bs[j];
        if (a.out != null || c.out != null || a.swim > 0 || c.swim > 0) continue;
        const dx = c.x - a.x,
          dy = c.y - a.y,
          d = Math.hypot(dx, dy);
        if (d >= BODY * 2 || d === 0) continue;
        const nx = dx / d,
          ny = dy / d;
        const closing = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        const ima = 1 / a.s.mass,
          imc = 1 / c.s.mass;
        const over = BODY * 2 - d;
        a.x -= nx * over * (ima / (ima + imc));
        a.y -= ny * over * (ima / (ima + imc));
        c.x += nx * over * (imc / (ima + imc));
        c.y += ny * over * (imc / (ima + imc));
        if (closing <= 0) continue;
        const jimp = (1.3 * closing) / (ima + imc);
        a.vx -= jimp * ima * nx;
        a.vy -= jimp * ima * ny;
        c.vx += jimp * imc * nx;
        c.vy += jimp * imc * ny;
        if (closing < 1.2) continue;
        for (const [att, def, di] of [
          [a, c, j],
          [c, a, i],
        ] as [Bot, Bot, number][]) {
          if (def.flipped > 0) continue;
          const f = facing(att, def);
          const armored = def.s.frontArmor && facing(def, att) > 0.7;
          if (!sumo) def.hp -= closing * (1 + att.s.mass * 0.06) * (f > 0.6 ? 1.4 : 0.5) * (armored ? 0.5 : 1);
          if (att.s.flip > 0 && f > 0.7) {
            const p = att.s.flip * clamp(1.25 - def.s.stability, 0.05, 1) * Math.min(1, closing / 5) * (armored ? 0.4 : 1);
            const hit = chaos === 0 ? p > 0.35 : rng.chance(p * 0.8);
            if (hit) {
              def.flipped = 2.5;
              notes.push([di, '% got wedged and flipped over.']);
            }
          }
        }
      }
    // Hammers.
    for (const b of bs) {
      if (b.out != null || b.swim > 0 || b.flipped > 0 || !b.s.attack) continue;
      b.cool -= STEP;
      if (b.cool > 0) continue;
      const tgt = bs.find((o) => o !== b && o.out == null && o.swim <= 0 && Math.hypot(o.x - b.x, o.y - b.y) < 2.5 && facing(b, o) > 0.6);
      if (!tgt) continue;
      b.cool = 1.1;
      const armored = tgt.s.frontArmor && facing(tgt, b) > 0.7;
      const dmg = b.s.attack * (armored ? 0.6 : 1);
      if (!sumo) tgt.hp -= dmg;
      const ang = Math.atan2(tgt.y - b.y, tgt.x - b.x);
      const kick = (dmg * (sumo ? 0.5 : 0.25)) / tgt.s.mass;
      tgt.vx += Math.cos(ang) * kick * 4;
      tgt.vy += Math.sin(ang) * kick * 4;
    }
    // Eliminations.
    bs.forEach((b, i) => {
      if (b.out != null) return;
      const r = Math.hypot(b.x, b.y);
      if (sumo) {
        if (r > R) eliminate(i, t, event === 'icesumo' ? '% slid right off the ice.' : '% got shoved out of the ring.');
      } else if (event === 'moat') {
        // No walls: off the edge is the moat. Floaters swim back after a few seconds (and a soaking); the rest sink.
        if (b.swim > 0) {
          b.swim -= STEP;
          if (b.swim <= 0) {
            b.x = (b.x / r) * (R - 1.5);
            b.y = (b.y / r) * (R - 1.5);
          }
        } else if (r > R) {
          if (b.s.buoy / b.s.mass < 1) eliminate(i, t, '% fell in the moat and sank.');
          else {
            b.swim = 3;
            b.hp -= 15;
            b.flipped = 0;
            b.x = (b.x / r) * (R + 1.2);
            b.y = (b.y / r) * (R + 1.2);
            notes.push([i, '% fell in the moat, floated, and climbed back out.']);
          }
        }
        if (b.out == null && b.hp <= 0) eliminate(i, t, '% was smashed to scrap.');
        else if (b.out == null && b.flipped > 0 && b.s.stability < 1.05) eliminate(i, t, "% is stuck on its back and can't get up.");
      } else {
        if (r > R - BODY) {
          const nx = b.x / r,
            ny = b.y / r;
          const vn = b.vx * nx + b.vy * ny;
          if (vn > 0) {
            b.vx -= 1.6 * vn * nx;
            b.vy -= 1.6 * vn * ny;
          }
          b.x = nx * (R - BODY);
          b.y = ny * (R - BODY);
        }
        if (b.hp <= 0) eliminate(i, t, '% was smashed to scrap.');
        else if (b.flipped > 0 && b.s.stability < 1.05) eliminate(i, t, "% is stuck on its back and can't get up.");
      }
    });
    if (k % SAMPLE === 0) frames.push(bs.map((b) => [r2(b.x), r2(b.y), r2(b.h), b.out != null ? ST.out : b.swim > 0 ? ST.stuck : b.flipped > 0 ? ST.flipped : ST.ok, Math.round(b.hp)]));
  }
  frames.push(bs.map((b) => [r2(b.x), r2(b.y), r2(b.h), b.out != null ? ST.out : b.swim > 0 ? ST.stuck : b.flipped > 0 ? ST.flipped : ST.ok, Math.round(b.hp)]));
  const value = bs.map((b) => (b.out != null ? b.out : sumo ? 1000 + (R - Math.hypot(b.x, b.y)) - (b.flipped > 0 ? 50 : 0) : 1000 + b.hp));
  const label = bs.map((b) => (b.out != null ? `out at ${b.out.toFixed(1)} s` : sumo ? 'still in the ring' : `survived (${Math.max(0, Math.round(b.hp))} hp)`));
  return { event, dt: STEP * SAMPLE, frames, value, label, notes, extra: { radius: R, hp: bs.map((b) => b.s.hp) } };
}

// ---------- tug of war: three Swiss rounds, all matches at once ----------
/** A match that ends with the rope this close to the middle (of 4 to the mud) is a tie: half a win each. */
export const TUG_TIE = 0.5;
function tug(rs: Robot[], rng: Rng, chaos: number): SimResult {
  const n = rs.length;
  const ss = rs.map(stats);
  const form = rs.map(() => 1 + rng.noise() * CHAOS[chaos] * 0.4);
  const wins = Array(n).fill(0),
    margin = Array(n).fill(0),
    played = Array(n).fill(0);
  // Win rate over the matches actually pulled, so sitting a round out neither helps nor hurts.
  const rate = (i: number) => wins[i] / Math.max(1, played[i]);
  const met = new Set<string>();
  const rounds: { pairs: [number, number][]; bye: number | null; winners: number[] }[] = [];
  const frames: number[][][] = [];
  const roundAt: number[] = [];
  const notes: [number, string][] = [];
  const order = rng.shuffle(Array.from({ length: n }, (_, i) => i));
  for (let rd = 0; rd < 3; rd++) {
    // Swiss pairing: sort by record, pair neighbours avoiding rematches where possible.
    const pool = (rd === 0 ? order : order.slice().sort((a, b) => rate(b) - rate(a) || margin[b] - margin[a])).slice();
    let bye: number | null = null;
    if (pool.length % 2) {
      // Lowest-ranked player who has not had a bye sits out (no win given; ranking uses win rate).
      const k = [...pool].reverse().find((i) => !rounds.some((r) => r.bye === i)) ?? pool[pool.length - 1];
      bye = k;
      pool.splice(pool.indexOf(k), 1);
    }
    const pairs: [number, number][] = [];
    while (pool.length) {
      const a = pool.shift()!;
      let idx = pool.findIndex((b) => !met.has(`${Math.min(a, b)}-${Math.max(a, b)}`));
      if (idx < 0) idx = 0;
      const b = pool.splice(idx, 1)[0];
      met.add(`${Math.min(a, b)}-${Math.max(a, b)}`);
      pairs.push([a, b]);
      played[a]++;
      played[b]++;
    }
    // Simulate all matches together. Rope position p > 0 means the first robot is winning.
    const st = pairs.map(() => ({ p: 0, v: 0, done: false }));
    const e = ss.map((s) => s.energy);
    const pull = (i: number, boosting: boolean) => {
      const s = ss[i];
      const pow = e[i] > 0 ? 1 : s.depletedDrive;
      // Pulling hard lifts the front: unstable robots lose some grip.
      const grip = s.mu * s.mass * G * clamp(0.75 + 0.25 * s.stability, 0.6, 1.1);
      return Math.min(s.drive * form[i] * pow, grip) + (boosting ? s.boost * 0.6 : 0);
    };
    for (let k = 0, t = 0; t < 12 && st.some((m) => !m.done); k++, t += STEP) {
      pairs.forEach(([a, b], m) => {
        const M = st[m];
        if (M.done) return;
        const ba = ss[a].boost > 0 && e[a] > ss[a].energy * 0.35 && t > 1;
        const bb = ss[b].boost > 0 && e[b] > ss[b].energy * 0.35 && t > 1;
        const net = pull(a, ba) - pull(b, bb);
        e[a] = Math.max(0, e[a] - (ss[a].drain + (ba ? ss[a].boostDrain : 0)) * STEP);
        e[b] = Math.max(0, e[b] - (ss[b].drain + (bb ? ss[b].boostDrain : 0)) * STEP);
        M.v = (M.v + (net / (ss[a].mass + ss[b].mass)) * STEP) * (1 - 1.5 * STEP);
        M.p += M.v * STEP;
        if (Math.abs(M.p) >= 4) M.done = true;
      });
      if (k % SAMPLE === 0) {
        const f: number[][] = Array.from({ length: n }, () => [0, -1, 0, ST.ok]);
        pairs.forEach(([a, b], m) => {
          f[a] = [r2(st[m].p), m, 0, ST.ok];
          f[b] = [r2(-st[m].p), m, 0, ST.ok];
        });
        frames.push(f);
        roundAt.push(rd);
      }
    }
    const winners: number[] = [];
    pairs.forEach(([a, b], m) => {
      const p = st[m].p;
      const w = p >= 0 ? a : b,
        l = p >= 0 ? b : a;
      if (Math.abs(p) < TUG_TIE) {
        wins[a] += 0.5;
        wins[b] += 0.5;
        return;
      }
      wins[w]++;
      winners.push(w);
      margin[w] += Math.abs(p);
      margin[l] -= Math.abs(p);
      if (Math.abs(p) >= 4 && ss[w].mass < ss[l].mass - 4) notes.push([w, '% out-pulled a much heavier robot.']);
    });
    rounds.push({ pairs, bye, winners });
    // A short pause frame between rounds.
    for (let z = 0; z < 4; z++) {
      frames.push(frames[frames.length - 1]);
      roundAt.push(rd);
    }
  }
  const value = wins.map((_, i) => rate(i) * 300 + margin[i]);
  const label = wins.map((w, i) => `${w} win${w === 1 ? '' : 's'}${played[i] < 3 ? ` of ${played[i]}` : ''}`);
  return { event: 'tug', dt: STEP * SAMPLE, frames, value, label, notes, extra: { rounds, roundAt } };
}
