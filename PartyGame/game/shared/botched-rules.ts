// Botched — robot parts, derived stats and the deterministic event simulations.
// Shared so phones can show stat bars; only the server runs simulations (results are authoritative).
// Every tuning number lives in this file. Units are loose "game physics": metres, seconds, G = 10.
import { Rng } from './rng';

export type Slot = 'front' | 'topFront' | 'topRear' | 'rear' | 'under' | 'wheels' | 'chin' | 'roofMid' | 'mast' | 'keel';
/** Every spot any body has. Each body uses some of them (BASE_SLOTS). */
export const SLOTS: Slot[] = ['front', 'chin', 'topFront', 'roofMid', 'mast', 'topRear', 'rear', 'under', 'keel', 'wheels'];
export const SLOT_NAME: Record<Slot, string> = { front: 'Front', topFront: 'Top front', topRear: 'Top rear', rear: 'Rear', under: 'Underside', wheels: 'Wheels', chin: 'Chin', roofMid: 'Roof middle', mast: 'Mast', keel: 'Keel' };
/** The extra spots work like one of the six standard ones: same parts fit, same effects. */
export const SLOT_AS: Record<Slot, Slot> = { front: 'front', topFront: 'topFront', topRear: 'topRear', rear: 'rear', under: 'under', wheels: 'wheels', chin: 'front', roofMid: 'topRear', mast: 'topRear', keel: 'under' };
export const kindOf = (s: Slot) => SLOT_AS[s];
/** Slot position on the robot (x forward, y up), used for balance and drawing. Chassis spans x −1..1. */
export const SLOT_POS: Record<Slot, [number, number]> = { front: [1, 0.45], topFront: [0.5, 1.15], topRear: [-0.5, 1.15], rear: [-1, 0.45], under: [0, 0.1], wheels: [0, 0.3], chin: [1, 0.2], roofMid: [0, 0.8], mast: [0, 1.9], keel: [-0.45, -0.15] };
/** Where a body moves its spots: the Lowrider's roof is low, the Dome's front sits up on the shell, the Skiff's underside goes forward to make room for the keel. */
const BASE_POS: Partial<Record<string, Partial<Record<Slot, [number, number]>>>> = {
  lowrider: { topFront: [0.45, 0.8], roofMid: [-0.2, 0.8], topRear: [-0.8, 0.8] },
  dome: { front: [1, 0.6] },
  skiff: { under: [0.4, 0.1] },
  hauler: { roofMid: [0, 1.15] },
};
export const slotPos = (base: string | undefined, s: Slot): [number, number] => BASE_POS[base ?? 'box']?.[s] ?? SLOT_POS[s];

export type PartId =
  | 'booster' | 'motor' | 'bigWheels' | 'grippy' | 'armor' | 'counterweight' | 'hammer' | 'wedge' | 'battery' | 'suspension' | 'wings' | 'floats'
  | 'spikes' | 'magnet' | 'treads' | 'fan' | 'nitro' | 'gyro' | 'forcefield'
  | 'riserBlocks' | 'waterJet' | 'flywheel'
  | 'pontoons' | 'plow' | 'springLegs' | 'rotor' | 'bumper' | 'solar' | 'grappler' | 'decoy' | 'ballast' | 'overclock' | 'minibot' | 'remote'
  | 'oil' | 'spikeGun' | 'balloon' | 'sail' | 'repair' | 'sponsor' | 'mystery';
export type Rarity = 'common' | 'uncommon' | 'rare';
export interface PartDef {
  id: PartId;
  name: string;
  icon: string;
  mass: number;
  slots: Slot[];
  rarity: Rarity;
  /** Only what the stat blocks can't show, as short as it goes. */
  note?: string;
}
const ALL_BUT_WHEELS: Slot[] = ['front', 'topFront', 'topRear', 'rear', 'under'];
export const PARTS: PartDef[] = [
  // commons
  { id: 'sponsor', name: 'Sponsor ad', icon: '🏷️', mass: 0, slots: ALL_BUT_WHEELS, rarity: 'common', note: 'Bonus points for finishing in the top half, double for first' },
  { id: 'motor', name: 'Extra motor', icon: '⚙️', mass: 4, slots: ALL_BUT_WHEELS, rarity: 'common' },
  { id: 'bigWheels', name: 'Big wheels', icon: '🚙', mass: 2, slots: ['wheels'], rarity: 'common' },
  { id: 'grippy', name: 'Grippy tires', icon: '🧽', mass: 1, slots: ['wheels'], rarity: 'common', note: 'Runs hotter on lava' },
  { id: 'armor', name: 'Armor', icon: '🛡️', mass: 5, slots: ALL_BUT_WHEELS, rarity: 'common', note: "Halves hits to the side it's mounted on" },
  { id: 'counterweight', name: 'Counterweight', icon: '🧱', mass: 6, slots: ['under', 'front', 'rear'], rarity: 'common', note: 'Weighs double in a collision' },
  { id: 'wedge', name: 'Wedge', icon: '📐', mass: 2, slots: ['front', 'rear'], rarity: 'common' },
  { id: 'battery', name: 'Extra battery', icon: '🔋', mass: 4, slots: ALL_BUT_WHEELS, rarity: 'common' },
  { id: 'suspension', name: 'Suspension', icon: '🌀', mass: 3, slots: ['under'], rarity: 'common' },
  { id: 'floats', name: 'Flotation', icon: '🏊', mass: 2, slots: ALL_BUT_WHEELS, rarity: 'common', note: 'Capsizes easily if mounted high' },
  { id: 'spikes', name: 'Spikes', icon: '🌵', mass: 2, slots: ['front', 'rear', 'topFront', 'topRear'], rarity: 'common', note: 'Hurts anyone who rams you' },
  { id: 'riserBlocks', name: 'Riser blocks', icon: '🧱', mass: 0, slots: ['under'], rarity: 'common', note: 'Clears every log' },
  { id: 'pontoons', name: 'Pontoon tires', icon: '🚤', mass: 2, slots: ['wheels'], rarity: 'common', note: 'Runs hotter on lava' },
  { id: 'plow', name: 'Plow blade', icon: '🚜', mass: 4, slots: ['front'], rarity: 'common', note: 'Up to 50% faster in mud. Shoves 25% harder head-on' },
  { id: 'springLegs', name: 'Spring legs', icon: '🦿', mass: 2, slots: ['under'], rarity: 'common', note: 'Hops all but the tallest logs' },
  { id: 'bumper', name: 'Bumper cage', icon: '🥅', mass: 3, slots: ['front', 'rear'], rarity: 'common', note: '25% less damage. Gets off logs twice as fast' },
  // uncommons
  { id: 'booster', name: 'Booster', icon: '🚀', mass: 2, slots: ['rear', 'topRear', 'under'], rarity: 'uncommon', note: 'Boosting drains the battery 5 times as fast. Can spin out on ice' },
  { id: 'hammer', name: 'Hammer', icon: '🔨', mass: 4, slots: ['topFront', 'front', 'topRear'], rarity: 'uncommon' },
  { id: 'wings', name: 'Wings', icon: '🦅', mass: 2, slots: ['topRear', 'topFront'], rarity: 'uncommon' },
  { id: 'magnet', name: 'Magnet', icon: '🧲', mass: 3, slots: ['under'], rarity: 'uncommon' },
  { id: 'treads', name: 'Treads', icon: '⛓️', mass: 4, slots: ['wheels'], rarity: 'uncommon', note: 'Runs cooler on lava' },
  { id: 'fan', name: 'Fan', icon: '🌬️', mass: 2, slots: ['rear', 'topRear'], rarity: 'uncommon', note: 'Runs cooler on lava' },
  { id: 'rotor', name: 'Rotor', icon: '🚁', mass: 2, slots: ['topFront', 'topRear'], rarity: 'uncommon' },
  { id: 'solar', name: 'Solar panel', icon: '☀️', mass: 1, slots: ['topFront', 'topRear'], rarity: 'uncommon', note: 'Recharges 1 battery life every 4 s' },
  { id: 'decoy', name: 'Decoy', icon: '🎭', mass: 1, slots: ['rear', 'topRear'], rarity: 'uncommon', note: 'A little look-alike that tries to block attacks. Can take about 3 big hits' },
  { id: 'ballast', name: 'Ballast tank', icon: '⚓', mass: 1, slots: ['under'], rarity: 'uncommon', note: "Can't capsize" },
  { id: 'minibot', name: 'Mini-bot', icon: '🤖', mass: 1, slots: ['rear', 'topRear'], rarity: 'uncommon', note: 'Zaps a nearby rival for 1 toughness every 3 s' },
  { id: 'remote', name: 'Remote control', icon: '🎮', mass: 1, slots: ['topFront', 'topRear'], rarity: 'uncommon', note: 'You drive' },
  { id: 'waterJet', name: 'Water jet', icon: '🚿', mass: 0, slots: ['rear'], rarity: 'uncommon', note: 'Swimming drains the battery 50% faster' },
  { id: 'balloon', name: 'Balloon', icon: '🎈', mass: -3, slots: ['topFront', 'topRear'], rarity: 'uncommon', note: 'Pops if anything hits you hard' },
  { id: 'sail', name: 'Slipstream sail', icon: '⛵', mass: 1, slots: ['topFront', 'topRear'], rarity: 'uncommon', note: 'Catches the wind off robots just ahead. More robots, more push' },
  { id: 'oil', name: 'Oil dropper', icon: '🛢️', mass: 1, slots: ['rear'], rarity: 'uncommon', note: 'Spills a slick when someone is close behind. The next robot through spins out' },
  { id: 'spikeGun', name: 'Spike shooter', icon: '📌', mass: 2, slots: ['front'], rarity: 'uncommon', note: 'Punctures the tires of robots ahead, but not treads. Hurts in fights' },
  { id: 'mystery', name: 'Mystery box', icon: '🎁', mass: 1, slots: ALL_BUT_WHEELS, rarity: 'uncommon', note: 'Turns into a random uncommon or rare part before each vote' },
  // rares
  { id: 'nitro', name: 'Nitro', icon: '☄️', mass: 3, slots: ['rear'], rarity: 'rare', note: 'Boosting drains the battery 5 times as fast. Can spin out on ice' },
  { id: 'gyro', name: 'Gyro', icon: '🧭', mass: 1, slots: ALL_BUT_WHEELS, rarity: 'rare', note: '+25% grip on ice' },
  { id: 'forcefield', name: 'Force field', icon: '💠', mass: 1, slots: ['topFront', 'topRear'], rarity: 'rare', note: 'Runs cooler on lava' },
  { id: 'flywheel', name: 'Flywheel', icon: '💿', mass: 3, slots: ['under'], rarity: 'rare', note: 'Double drive on a flat battery' },
  { id: 'grappler', name: 'Grappler', icon: '⚓', mass: 2, slots: ['front'], rarity: 'rare', note: 'Once per race: hooks the fastest robot just ahead and matches its speed for 3 s' },
  { id: 'overclock', name: 'Overclock chip', icon: '🔌', mass: 1, slots: ALL_BUT_WHEELS, rarity: 'rare', note: 'Next round: becomes a free upgrade for a random part' },
  { id: 'repair', name: 'Auto repair', icon: '🔧', mass: 1, slots: ALL_BUT_WHEELS, rarity: 'rare', note: 'Slowly restores toughness. Recovers twice as fast from flips, spins and getting stuck' },
];
export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<PartId, PartDef>;
export const WHEEL_PARTS: PartId[] = ['bigWheels', 'grippy', 'treads', 'pontoons'];

// ---------- hands (each team picks from a dealt hand, not the whole catalogue) ----------
export type HandCounts = Record<Rarity, number>;
/** Starting hand: 8 cards. */
export const HAND: HandCounts = { common: 6, uncommon: 2, rare: 0 };
/** Every team gets the same target mix of rarities at each round. */
export const TINKER_HANDS = (round: number): HandCounts =>
  round <= 2 ? { common: 4, uncommon: 1, rare: 0 } : round <= 4 ? { common: 3, uncommon: 1, rare: 1 } : { common: 2, uncommon: 2, rare: 1 };

// ---------- stacking rules ----------
/** Can be upgraded once (pick it again and drop it on its own spot): x1.5 effect and x1.5 weight. */
export const UPGRADABLE: PartId[] = ['motor', 'battery', 'armor', 'booster', 'hammer', 'wedge', 'magnet', 'fan', 'springLegs', 'wings'];
/** Several separate copies allowed, with diminishing returns (MULTI_WEIGHTS). Everything else is one per robot. */
export const MULTI: PartId[] = ['armor', 'battery', 'counterweight', 'floats', 'spikes'];
export const MULTI_WEIGHTS = [1, 0.6, 0.4, 0.3, 0.2];
export const UPGRADE_MULT = 1.5;

/** Could this robot still use the part if dealt? Not owned, stackable, or upgradable and not yet upgraded. */
export function usefulTo(r: Robot | undefined, part: PartId): boolean {
  if (!r) return true;
  if (!spotsFor(r, part).length) return false;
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
/** Distinct mounted parts on `r` that can still be upgraded in place (level 1 -> level 2). */
export function upgradableOn(r?: Robot): PartId[] {
  if (!r) return [];
  return [...new Set(SLOTS.filter((s) => r[s] && !cannotUpgrade(r, s)).map((s) => r[s]!))];
}

function pickWeightedPart(
  rng: Rng,
  pool: PartId[],
  lean: PartId[],
  unpickedPrev: Set<PartId>,
  repeatsLeft: () => number,
  onRepeat: () => void,
): PartId | null {
  if (!pool.length) return null;
  const fresh = pool.filter((id) => !unpickedPrev.has(id));
  const candidates = repeatsLeft() <= 0 && fresh.length > 0 ? fresh : pool;
  const weights = candidates.map((id) => (lean.includes(id) ? 3 : 1) * (unpickedPrev.has(id) ? 0.35 : 1));
  let roll = rng.next() * weights.reduce((a, b) => a + b, 0);
  let idx = 0;
  while (idx < candidates.length - 1 && (roll -= weights[idx]) >= 0) idx++;
  const chosen = candidates[idx];
  const origIdx = pool.indexOf(chosen);
  if (origIdx >= 0) pool.splice(origIdx, 1);
  if (unpickedPrev.has(chosen)) onRepeat();
  return chosen;
}

export function dealHand(rng: Rng, counts: HandCounts, robot?: Robot): PartId[] {
  const of = (r: Rarity, not: PartId[] = []) => PARTS.filter((p) => p.rarity === r && usefulTo(robot, p.id) && !not.includes(p.id)).map((p) => p.id);
  const out: PartId[] = [];
  for (const r of ['rare', 'uncommon', 'common'] as Rarity[]) out.push(...leanSample(rng, of(r), counts[r], robot));
  const want = counts.common + counts.uncommon + counts.rare;
  if (out.length < want) out.push(...rng.sample(of('common', out), want - out.length));
  if (out.length < want) out.push(...rng.sample(PARTS.map((p) => p.id).filter((id) => !out.includes(id)), want - out.length));
  return out;
}

export function dealStartingHand(rng: Rng, robot?: Robot): PartId[] {
  return dealHand(rng, HAND, robot);
}

/**
 * Equalized potential upgrades per round, preferring unseen parts and capping repeats from last round's unpicked cards
 * (at most 1 repeat in 5-6 card tinker hands, 2 in 7+ card hands).
 */
export function dealTinkerHand(
  rng: Rng,
  counts: HandCounts,
  robot: Robot,
  previous: readonly PartId[],
  pickedLast: readonly PartId[] = [],
  targetUpgrades = 1,
): PartId[] {
  const lean = BASE_LEANS[robot.base ?? 'box'];
  const want = counts.common + counts.uncommon + counts.rare;
  const rem: Record<Rarity, number> = { common: counts.common, uncommon: counts.uncommon, rare: counts.rare };
  const pickedSet = new Set(pickedLast);
  const unpickedPrev = new Set(previous.filter((p) => !pickedSet.has(p)));
  const maxRepeats = want >= 7 ? 2 : 1;
  let repeatsUsed = 0;
  const repeatsLeft = () => maxRepeats - repeatsUsed;
  const onRepeat = () => {
    repeatsUsed++;
  };

  const hand: PartId[] = [];
  const ownUpgrades = upgradableOn(robot);
  const ownUpgradeSet = new Set(ownUpgrades);

  // 1. Controlled potential upgrades (rotates away from an upgrade passed on last round when another is owned).
  const upgGoal = Math.max(0, Math.min(targetUpgrades, ownUpgrades.length, want));
  const upgPool = ownUpgrades.filter((p) => rem[PART_BY_ID[p].rarity] > 0);
  while (hand.length < upgGoal && upgPool.length > 0) {
    const eligible = upgPool.filter((p) => rem[PART_BY_ID[p].rarity] > 0);
    if (!eligible.length) break;
    const picked = pickWeightedPart(rng, eligible, lean, unpickedPrev, repeatsLeft, onRepeat);
    if (!picked) break;
    const idx = upgPool.indexOf(picked);
    if (idx >= 0) upgPool.splice(idx, 1);
    hand.push(picked);
    rem[PART_BY_ID[picked].rarity]--;
  }

  // 2. Remaining rarity slots from non-upgrade useful parts, weighting unseen cards ~3x higher and enforcing maxRepeats.
  const poolOf = (r: Rarity, exclude: PartId[]) =>
    PARTS.filter((p) => p.rarity === r && usefulTo(robot, p.id) && !exclude.includes(p.id) && !ownUpgradeSet.has(p.id)).map((p) => p.id);

  for (const r of ['rare', 'uncommon', 'common'] as const) {
    const pool = poolOf(r, hand);
    while (rem[r] > 0 && pool.length > 0) {
      const picked = pickWeightedPart(rng, pool, lean, unpickedPrev, repeatsLeft, onRepeat);
      if (!picked) break;
      hand.push(picked);
      rem[r]--;
    }
  }

  // 3. Safe fallbacks so every team's crate is always full size.
  if (hand.length < want) {
    const extraCommons = poolOf('common', hand);
    while (hand.length < want && extraCommons.length > 0) {
      const picked = pickWeightedPart(rng, extraCommons, lean, unpickedPrev, repeatsLeft, onRepeat);
      if (!picked) break;
      hand.push(picked);
    }
  }
  if (hand.length < want) {
    const anyUsefulCommons = PARTS.filter((p) => p.rarity === 'common' && usefulTo(robot, p.id) && !hand.includes(p.id)).map((p) => p.id);
    while (hand.length < want && anyUsefulCommons.length > 0) {
      const picked = pickWeightedPart(rng, anyUsefulCommons, lean, unpickedPrev, repeatsLeft, onRepeat);
      if (!picked) break;
      hand.push(picked);
    }
  }
  if (hand.length < want) {
    hand.push(...rng.sample(PARTS.map((p) => p.id).filter((id) => !hand.includes(id)), want - hand.length));
  }
  return hand;
}

// ---------- chassis bases ----------
export type BaseId = 'box' | 'lowrider' | 'tower' | 'dome' | 'skiff' | 'hauler';
export const BASES: { id: BaseId; name: string; icon: string; good: string }[] = [
  { id: 'box', name: 'Boxy', icon: '📦', good: 'Standard weight, clearance and stability. Gets an even mix of parts' },
  { id: 'lowrider', name: 'Lowrider', icon: '🛹', good: 'Lower and steadier, with less clearance. Gets more speed parts' },
  { id: 'tower', name: 'Tower', icon: '🗼', good: 'More clearance, easier to tip. Gets more climbing and air parts' },
  { id: 'dome', name: 'Dome', icon: '🐢', good: 'Tougher shell, one unit heavier. Gets more fighting parts' },
  { id: 'skiff', name: 'Skiff', icon: '🛶', good: 'Boat hull: floats better, a little slower on land. Gets more water parts' },
  { id: 'hauler', name: 'Hauler', icon: '🚚', good: 'The strongest bare body, but room for only four parts' },
];
/** Parts each base is dealt more often (3x weight in dealHand). Boxy leans nowhere. */
export const BASE_LEANS: Record<BaseId, PartId[]> = {
  box: [],
  lowrider: ['motor', 'grippy', 'booster', 'magnet', 'nitro', 'gyro', 'battery', 'grappler', 'solar', 'oil', 'sail'],
  tower: ['bigWheels', 'suspension', 'riserBlocks', 'wings', 'treads', 'flywheel', 'springLegs', 'rotor', 'balloon'],
  dome: ['armor', 'counterweight', 'wedge', 'spikes', 'hammer', 'forcefield', 'plow', 'bumper', 'decoy', 'minibot', 'remote', 'spikeGun', 'repair'],
  skiff: ['floats', 'waterJet', 'fan', 'bigWheels', 'battery', 'wings', 'gyro', 'pontoons', 'ballast', 'sail'],
  hauler: [],
};
export const BASE_IDS = BASES.map((b) => b.id);
/** The spots on each body. Boxy has the standard six; the others move one of them. The Hauler has four. */
export const BASE_SLOTS: Record<BaseId, Slot[]> = {
  box: ['front', 'topFront', 'topRear', 'rear', 'under', 'wheels'],
  // Too low for anything underneath, but a long roof.
  lowrider: ['front', 'topFront', 'roofMid', 'topRear', 'rear', 'wheels'],
  // The rear roof spot goes up a mast.
  tower: ['front', 'topFront', 'mast', 'rear', 'under', 'wheels'],
  // A round shell has room for one roof part; the other goes on the chin.
  dome: ['front', 'chin', 'topFront', 'rear', 'under', 'wheels'],
  // A low deck has room for one roof part; the other goes on the keel.
  skiff: ['front', 'topRear', 'rear', 'under', 'keel', 'wheels'],
  // Built strong, with room for little.
  hauler: ['front', 'roofMid', 'rear', 'wheels'],
};
export const slotsOf = (r: Robot) => BASE_SLOTS[r.base ?? 'box'] ?? BASE_SLOTS.box;
/** The spots on this robot's body where the part fits (taken or not). */
export const spotsFor = (r: Robot, part: PartId) => slotsOf(r).filter((s) => PART_BY_ID[part]?.slots.includes(kindOf(s)));
/** Moves parts onto a new body: a part whose spot the new body lacks goes to the first free spot that fits, or comes off. */
export function rebase(r: Robot, base: BaseId): Robot {
  const out: Robot = { base };
  const moved: [PartId, Slot][] = [];
  for (const s of SLOTS) {
    const p = r[s];
    if (!p) continue;
    if (BASE_SLOTS[base].includes(s)) { out[s] = p; if (r.lv?.[s]) out.lv = { ...out.lv, [s]: r.lv[s] }; }
    else moved.push([p, s]);
  }
  for (const [p, s] of moved) {
    const to = BASE_SLOTS[base].find((x) => !out[x] && PART_BY_ID[p].slots.includes(kindOf(x)));
    if (!to) continue;
    out[to] = p;
    if (r.lv?.[s]) out.lv = { ...out.lv, [to]: r.lv[s] };
  }
  return out;
}

export type Robot = Partial<Record<Slot, PartId>> & { base?: BaseId; /** Upgraded slots. */ lv?: Partial<Record<Slot, 2>>; /** This spot holds a mystery box, opened for this event: the part there is what it turned into. */ box?: Slot };
/** Six parts at most, whatever the body. */
export const MAX_EXTRAS = 6;
export const START_PART_LIMIT = 3;
export const START_UNCOMMON_LIMIT = 1;

export const partsOf = (r: Robot) => SLOTS.filter((s) => r[s]).map((s) => r[s]!) as PartId[];
export const extras = (r: Robot) => partsOf(r).length;
export const filledSlots = (r: Robot) => SLOTS.filter((s) => r[s]);

/** Why `part` can't go in `slot` (or null if it can). */
export function cannotAdd(r: Robot, part: PartId, slot: Slot, limit = MAX_EXTRAS): string | null {
  const d = PART_BY_ID[part];
  if (!d) return 'Unknown part.';
  if (!slotsOf(r).includes(slot)) return 'This body has no spot there.';
  if (!d.slots.includes(kindOf(slot))) return `${d.name} can't go there.`;
  if (r[slot]) return 'That spot is taken.';
  if (!MULTI.includes(part) && partsOf(r).includes(part)) return `You already have ${d.name.toLowerCase()}.`;
  if (WHEEL_PARTS.includes(part) && r.wheels) return 'One wheel upgrade at a time.';
  if (extras(r) >= limit) return `Max ${limit} parts.`;
  return null;
}

export function cannotBuildAdd(r: Robot, part: PartId, slot: Slot): string | null {
  return cannotAdd(r, part, slot, START_PART_LIMIT) ??
    (PART_BY_ID[part].rarity !== 'common' && partsOf(r).filter((id) => PART_BY_ID[id].rarity !== 'common').length >= START_UNCOMMON_LIMIT
      ? 'Start with at most one uncommon part.' : null);
}
/** Why the part in `slot` can't be upgraded (or null if it can). Upgrades don't use up a part slot. */
export function cannotUpgrade(r: Robot, slot: Slot): string | null {
  const p = r[slot];
  if (!p) return 'Nothing there to upgrade.';
  if (!UPGRADABLE.includes(p)) return `${PART_BY_ID[p].name} can't be upgraded.`;
  if (r.lv?.[slot] === 2) return 'Already upgraded.';
  return null;
}
/** What a mystery box can turn into on this spot: any uncommon or rare that fits, except the ones that only pay off later or need planning around. */
const NOT_BOXED: PartId[] = ['mystery', 'overclock', 'remote'];
/** Opens a mystery box, if the robot has one. */
export function openBox(r: Robot, rng: Rng): Robot {
  const at = SLOTS.find((s) => r[s] === 'mystery');
  if (!at) return r;
  const rest: Robot = { ...r };
  delete rest[at];
  const fits = PARTS.filter((p) => p.rarity !== 'common' && !NOT_BOXED.includes(p.id) && !cannotAdd(rest, p.id, at)).map((p) => p.id);
  return fits.length ? { ...rest, [at]: rng.pick(fits), box: at } : r;
}
/** Turns an opened box back into a closed one, ready for the next event. */
export function closeBox(r: Robot): Robot {
  if (!r.box) return r;
  const { box, ...rest } = r;
  return { ...rest, [box]: 'mystery' };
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
/** Parses a robot from a client (kept for compatibility with tests and tools). */
export function validRobot(r: unknown, limit: number, hand?: readonly PartId[], prev?: Robot): Robot | null {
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

/** Parses a starting robot from the client using the same limits as the builder (up to 3 parts, max 1 uncommon). */
export function validStartingRobot(r: unknown, hand: readonly PartId[]): Robot | null {
  if (!r || typeof r !== 'object') return null;
  const out: Robot = {};
  const b = (r as any).base;
  if (b != null) {
    if (!BASE_IDS.includes(b)) return null;
    out.base = b;
  }
  for (const s of SLOTS) {
    const p = (r as any)[s];
    if (p == null) continue;
    if (typeof p !== 'string' || cannotBuildAdd(out, p as PartId, s)) return null;
    if (!hand.includes(p as PartId)) return null;
    out[s] = p as PartId;
  }
  return out;
}

// ---------- stats ----------
export const G = 10;
const WATER_DRAG = 0.6;
/** Metres a robot can go under before it is lost. */
export const SINK_DEPTH = 1.6;
/** Metres a second it goes down, by float ÷ weight (below 1). Nearly floating is slow enough to make a dash for it. */
export const sinkRate = (ratio: number) => 0.1 + (1 - ratio) * 3;
/** Riding low in the water is slower: up to 15% at float = weight, nothing from 1.25 up. */
export const lowDrag = (ratio: number) => 1 + 0.38 * Math.max(0, Math.min(1, (1.25 - ratio) / 0.25));
/**
 * Everything a part or body changes, in whole blocks (the phones draw them as little rectangles). `unit` turns a block into
 * what the simulation uses. `cost`: more of it is worse.
 */
export const BLOCKS = {
  weight: { name: 'Weight', base: 10, unit: 1, cost: true },
  drive: { name: 'Drive', base: 12, unit: 10 },
  top: { name: 'Top speed', base: 18, unit: 1 },
  boost: { name: 'Boost', base: 0, unit: 10 },
  grip: { name: 'Grip', base: 9, unit: 0.1 },
  stability: { name: 'Stability', base: 10, unit: 0.1 },
  clearance: { name: 'Clearance', base: 5, unit: 0.1 },
  rough: { name: 'Rough ground', base: 3, unit: 0.1 },
  soft: { name: 'Soft landing', base: 0, unit: 0.1 },
  lift: { name: 'Lift', base: 0, unit: 0.1 },
  float: { name: 'Float', base: 9, unit: 1 },
  paddle: { name: 'Water push', base: 11, unit: 2 },
  tough: { name: 'Toughness', base: 10, unit: 10 },
  attack: { name: 'Attack', base: 0, unit: 3 },
  flip: { name: 'Flip', base: 0, unit: 0.1 },
  battery: { name: 'Battery', base: 10, unit: 10 },
  drain: { name: 'Battery drain', base: 4, unit: 1, cost: true },
  roll: { name: 'Rolling drag', base: 2, unit: 0.01, cost: true },
  air: { name: 'Air drag', base: 2, unit: 0.01, cost: true },
  heat: { name: 'Lava heat', base: 10, unit: 0.1, cost: true },
} as const satisfies Record<string, { name: string; base: number; unit: number; cost?: boolean }>;
export type Block = keyof typeof BLOCKS;
export const BLOCK_KEYS = Object.keys(BLOCKS) as Block[];
export type Blocks = Record<Block, number>;
type Fx = Partial<Record<Exclude<Block, 'weight' | 'air'>, number>> & { /** On top of the 1 every part adds. */ air?: number };
/** What each part adds, before weight (in PARTS) and 1 air drag each. Mounting height and overhang also move stability. */
export const PART_FX: Record<PartId, Fx | ((slot: Slot) => Fx)> = {
  motor: { drive: 7, top: 3, drain: 4 },
  bigWheels: { drive: -2, top: 3, roll: 1, clearance: 3, rough: 3, paddle: 5 },
  grippy: { grip: 4, roll: 3, heat: 4 },
  treads: { drive: 1, top: -4, grip: 5, roll: 4, rough: 3, paddle: -2, heat: -4 },
  pontoons: { grip: 2, top: -1, roll: 2, float: 11, paddle: 1, heat: 4 },
  armor: { tough: 8 },
  counterweight: (s) => (s === 'under' ? { tough: 3, stability: 2, clearance: -1 } : { tough: 3 }),
  wedge: (s) => (s === 'front' ? { flip: 14, clearance: -1 } : { flip: 6 }),
  battery: { battery: 8 },
  suspension: { rough: 3, clearance: 2, soft: 10 },
  floats: (s) => (s === 'under' ? { float: 24, clearance: -1, air: 2 } : { float: 18, air: 2 }),
  spikes: { attack: 3, tough: 2, air: 1 },
  riserBlocks: { clearance: 2, stability: -1 },
  plow: {},
  springLegs: { clearance: 1, soft: 5, lift: 3 },
  bumper: { tough: 4 },
  booster: (s) => (s === 'rear' ? { boost: 9 } : s === 'under' ? { boost: 6 } : { boost: 8, stability: -2 }),
  hammer: (s) => ({ attack: s === 'topFront' ? 10 : s === 'front' ? 7 : 4, drain: 1 }),
  wings: { lift: 10, tough: -1, air: 1 },
  magnet: { grip: 3, drain: 1 },
  fan: { top: 2, paddle: 7, drain: 1, heat: -4 },
  rotor: { lift: 7, top: 1, paddle: 7, drain: 1, air: 1 },
  solar: {},
  decoy: {},
  ballast: { float: 6, stability: 1 },
  minibot: {},
  remote: { drain: 1 },
  waterJet: { float: 5, paddle: 10 },
  nitro: { boost: 12, drain: 2 },
  gyro: { stability: 6 },
  forcefield: { tough: 12, drain: 2, heat: -5 },
  flywheel: {},
  grappler: {},
  overclock: {},
  oil: {},
  spikeGun: {},
  balloon: { air: 2 },
  sail: {},
  repair: {},
  sponsor: {},
  mystery: {},
};
export const BASE_FX: Record<BaseId, Partial<Blocks>> = {
  box: {},
  lowrider: { stability: 2, clearance: -1 },
  tower: { stability: -2, clearance: 1 },
  dome: { weight: 1, tough: 2 },
  skiff: { top: -1, float: 9, paddle: 2 },
  hauler: { drive: 1, stability: 2, tough: 2 },
};
/** Steel parts: magnet fields drag on them. */
export const STEEL: PartId[] = ['motor', 'armor', 'counterweight', 'hammer', 'spikes', 'battery', 'flywheel', 'plow', 'bumper', 'magnet', 'booster', 'nitro', 'spikeGun'];
/** Battery used each second by either rocket (10 to a block). */
const BOOST_DRAIN = 16;
/** A solar panel charges this much a second: half a block. */
export const SOLAR = 5;
const THORNS = 12;
export interface Stats {
  mass: number;
  cgX: number;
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
  waterJetDrain: number;
  /** Sides with armor on them. */
  armor: Slot[];
  n: number;
  /** Extra log-climb height from spring legs. */
  logHop: number;
  /** Extra weight that only counts in collisions, giving or taking. */
  planted: number;
  gyro: boolean;
  /** How fast lava heats it up, 1 for a plain robot. */
  heat: number;
  /** Mass of the steel parts, for magnet fields. */
  metal: number;
  /** Battery charged each second. */
  solar: number;
  grapple: boolean;
  /** The decoy's own hit points. */
  decoy: number;
  bumper: boolean;
  plow: boolean;
  minibot: boolean;
  oil: boolean;
  spikeGun: boolean;
  sail: boolean;
  repair: boolean;
  balloon: boolean;
  /** Treads have no air in them. */
  treads: boolean;
  /** Damage to anyone who rams it. */
  thorns: number;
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

const fxOf = (p: PartId, s: Slot): Fx => { const f = PART_FX[p]; return typeof f === 'function' ? f(kindOf(s)) : f; };
/** Upgrades add no weight. */
const partMass = (r: Robot, s: Slot) => (r[s] ? PART_BY_ID[r[s]!].mass : 0);
/** The robot's stats in whole blocks. */
export function blocks(r: Robot): Blocks {
  const base = r.base ?? 'box';
  const b = Object.fromEntries(BLOCK_KEYS.map((k) => [k, BLOCKS[k].base + (BASE_FX[base][k] ?? 0)])) as Blocks;
  let mx = 0,
    my = b.weight * (base === 'lowrider' ? 0.4 : base === 'tower' ? 0.6 : base === 'skiff' ? 0.45 : 0.5);
  let boost = 0;
  for (const p of new Set(partsOf(r))) {
    // Upgrades are worth x1.5 and extra copies less and less; the strongest copy counts in full.
    const at = SLOTS.filter((s) => r[s] === p).map((s) => ({ s, fx: fxOf(p, s), k: lvMul(r, s) }));
    at.sort((x, y) => y.k * Math.max(0, ...Object.values(y.fx)) - x.k * Math.max(0, ...Object.values(x.fx)));
    at.forEach(({ s, fx, k }, i) => {
      const w = k * (MULTI_WEIGHTS[i] ?? 0.2);
      for (const key of Object.keys(fx) as Block[]) {
        const v = Math.sign(fx[key as keyof Fx]!) * Math.round(Math.abs(fx[key as keyof Fx]!) * w);
        if (key === 'boost') boost = Math.max(boost, v); // two rockets: only the stronger one fires
        else b[key] += v;
      }
      const m = partMass(r, s);
      b.weight += m;
      b.air += 1;
      mx += m * slotPos(base, s)[0];
      my += m * slotPos(base, s)[1];
    });
  }
  b.boost = boost;
  b.stability = clamp(Math.round(b.stability + 9 - (18 * my) / b.weight - Math.abs((5 * mx) / b.weight)), 1, 20);
  b.heat = Math.max(2, b.heat);
  return b;
}
/** The same numbers in the units the simulation works in, plus what doesn't come in blocks. */
export function stats(r: Robot): Stats {
  const b = blocks(r), u = (k: Block) => b[k] * BLOCKS[k].unit;
  const has = (p: PartId) => where(r, p);
  const cgX = SLOTS.reduce((a, s) => a + partMass(r, s) * slotPos(r.base, s)[0], 0) / b.weight;
  const booster = has('booster'), nitro = has('nitro'), wing = has('wings'), wingSlot = wing && kindOf(wing);
  const floatsAt = SLOTS.filter((s) => r[s] === 'floats').map(kindOf);
  const floatsUnder = floatsAt.includes('under'), floatsTop = floatsAt.includes('topFront') || floatsAt.includes('topRear');
  // The stronger rocket fires, from where it is mounted.
  const useNitro = !!nitro && (!booster || Math.round((fxOf('booster', booster).boost ?? 0) * lvMul(r, booster)) < fxOf('nitro', nitro).boost!);
  const cwPitch = weighted(r, 'counterweight', (s) => (kindOf(s) === 'front' ? 0.15 : 0));
  return {
    mass: b.weight,
    cgX,
    drive: u('drive'),
    depletedDrive: has('flywheel') ? 0.5 : 0.25,
    top: u('top'),
    mu: u('grip'),
    rr: u('roll'),
    drag: u('air'),
    energy: u('battery'),
    drain: b.drain,
    boost: u('boost'),
    boostDrain: BOOST_DRAIN,
    boostSlot: (() => { const s = useNitro ? nitro : booster; return s && kindOf(s); })(),
    stability: u('stability'),
    clearance: u('clearance'),
    rough: u('rough'),
    damping: u('soft'),
    hp: u('tough'),
    attack: u('attack'),
    flip: u('flip'),
    lift: u('lift'),
    pitch: -0.35 - 1.2 * cgX + (wingSlot === 'topFront' ? 0.35 : 0) - cwPitch,
    buoy: b.float,
    // Floats up top tip you over in water, unless another set underneath keeps you upright.
    waterTip: has('ballast') ? 0 : floatsTop ? (floatsUnder ? 0.2 : 0.45) : 0,
    paddle: u('paddle'),
    waterJetDrain: has('waterJet') ? 2 : 0,
    armor: SLOTS.filter((x) => r[x] === 'armor').map(kindOf),
    n: extras(r),
    logHop: has('riserBlocks') ? 0.6 : has('springLegs') ? 0.3 : 0,
    planted: has('counterweight') ? b.weight : 0,
    gyro: !!has('gyro'),
    metal: SLOTS.reduce((a, s) => a + (r[s] && STEEL.includes(r[s]!) ? partMass(r, s) : 0), 0),
    heat: u('heat'),
    solar: has('solar') ? SOLAR : 0,
    grapple: !!has('grappler'),
    decoy: has('decoy') ? DECOY.hp : 0,
    bumper: !!has('bumper'),
    plow: !!has('plow'),
    minibot: !!has('minibot'),
    oil: !!has('oil'),
    spikeGun: !!has('spikeGun'),
    sail: !!has('sail'),
    repair: !!has('repair'),
    balloon: !!has('balloon'),
    treads: r.wheels === 'treads',
    thorns: THORNS * weighted(r, 'spikes'),
  };
}

/** Overall ratings, 0 to 10 whole blocks, for the phones and TV. Purely descriptive; the simulation uses stats(). */
export function bars(r: Robot): { key: string; label: string; value: number; /** More of it is worse. */ cost?: boolean }[] {
  const s = stats(r);
  const c = (v: number) => Math.max(0, Math.min(10, Math.round(v)));
  const buoyancy = s.buoy / s.mass;
  // Steady speed while afloat on full power, after any short boost wears off.
  const waterSpeed = Math.sqrt(s.paddle / WATER_DRAG);
  return [
    { key: 'weight', label: 'Weight', value: c(s.mass / 3), cost: true },
    { key: 'speed', label: 'Speed', value: c(((s.top / 18) * 4 + (s.boost / 90) * 4 - (s.mass - 10) / 6) * 1.1) },
    { key: 'power', label: 'Push', value: c((Math.min(s.drive, s.mu * s.mass * G) / 30) * 1.2 + s.mass / 8) },
    { key: 'grip', label: 'Grip', value: c((s.mu - 0.6) * 12) },
    { key: 'stability', label: 'Stability', value: c(s.stability * 5) },
    { key: 'tough', label: 'Toughness', value: c(s.hp / 20) },
    { key: 'attack', label: 'Attack', value: c(s.attack / 3 + s.flip * 5) },
    { key: 'terrain', label: 'Terrain', value: c(s.rough * 7 + s.clearance * 3 + (s.plow ? 1.5 : 0)) },
    { key: 'air', label: 'Air', value: c(s.lift * 5 + s.damping * 3 + (s.boost ? 2 : 0)) },
    { key: 'flotation', label: 'Flotation', value: buoyancy < 1 ? (buoyancy >= 0.85 ? 1 : 0) : c(3 + (buoyancy - 1) * 8 - s.waterTip * 6) },
    { key: 'waterSpeed', label: 'Water speed', value: c((waterSpeed / 12) * 10) },
    // How long a full charge lasts driving flat out on level ground, 5 seconds a block.
    { key: 'battery', label: 'Battery life', value: s.drain <= s.solar ? 10 : c(s.energy / (s.drain - s.solar) / 5) },
  ];
}

// ---------- events ----------
export type EventId =
  | 'drag' | 'battle' | 'tug' | 'sumo' | 'obstacle' | 'jump' | 'hill' | 'water' | 'ice' | 'mud' | 'marathon'
  | 'splash' | 'river' | 'pass' | 'icesumo' | 'moat' | 'mudbrawl'
  | 'relay' | 'maze' | 'magnet' | 'lava' | 'rumble' | 'manual' | 'potato';
/** Arena events (round ring, everyone at once). */
export const ARENA_EVENTS: EventId[] = ['sumo', 'battle', 'icesumo', 'moat', 'mudbrawl'];
/** Arena events scored on damage, like Battle Royale. */
export const BRAWL_EVENTS: EventId[] = ['battle', 'moat', 'mudbrawl', 'rumble'];
/** Events played live from the phones instead of simulated. */
export const LIVE_EVENTS: EventId[] = ['manual'];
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
  { id: 'tug', name: 'Tug of War', icon: '💪', blurb: 'Three rounds of one-on-one pulls, paired by record.', keys: ['power', 'grip', 'battery'] },
  { id: 'sumo', name: 'Sumo', icon: '⭕', blurb: 'Shove everyone out of a ring that keeps shrinking. Weight and grip.', keys: ['power', 'grip', 'stability'] },
  { id: 'obstacle', name: 'Obstacle Course', icon: '🚧', blurb: 'Rubble, logs, a ramp and a second lap of rubble. Clearance and suspension.', keys: ['terrain', 'stability', 'speed'] },
  { id: 'jump', name: 'Long Jump', icon: '🛫', blurb: 'Hit the ramp fast, fly far, land on your wheels.', keys: ['speed', 'air', 'stability'] },
  { id: 'hill', name: 'Hill Climb', icon: '⛰️', blurb: 'The slope keeps getting steeper. Grip, power, balance.', keys: ['grip', 'power', 'stability'] },
  { id: 'water', name: 'Water Crossing', icon: '🌊', blurb: 'Drive off the dock and across 70 m of pond.', keys: ['flotation', 'waterSpeed', 'battery'] },
  { id: 'ice', name: 'Ice Rink', icon: '🧊', blurb: '120 m of sheet ice. Wheels slip, and boosting spins out all but the steadiest.', keys: ['grip', 'stability', 'speed'] },
  { id: 'mud', name: 'Mud Bog', icon: '🟫', blurb: '80 m of deep mud. Ride high on big wheels or get bogged down.', keys: ['terrain', 'power', 'grip'] },
  // hybrids: each mixes two or three of the classic skills
  { id: 'splash', name: 'Splash Ramp', icon: '🏄', blurb: 'Climb a steep kicker, fly off it into the pond, then paddle to the far bank. Too weak and you never make the ramp.', keys: ['power', 'air', 'flotation'] },
  { id: 'river', name: 'River Run', icon: '🏞️', blurb: 'Water, a muddy island, more water, then dry land. Float, paddle, then claw through the mud.', keys: ['flotation', 'waterSpeed', 'terrain'] },
  { id: 'pass', name: 'Icy Pass', icon: '🏔️', blurb: 'Climb to the top of the pass, then race across a long frozen lake. Grip to climb, balance on the ice.', keys: ['power', 'grip', 'stability'] },
  { id: 'icesumo', name: 'Ice Sumo', icon: '⛸️', blurb: 'Sumo on a frozen, shrinking ring. Everyone slides, so grip and balance matter as much as weight.', keys: ['power', 'grip', 'stability'] },
  { id: 'moat', name: 'Moat Brawl', icon: '🏰', blurb: 'Battle on a crumbling platform with no walls. Get knocked into the moat and you sink, unless you float and climb back out.', keys: ['attack', 'tough', 'flotation'] },
  { id: 'mudbrawl', name: 'Mud Pit Brawl', icon: '🤼', blurb: 'Battle Royale in knee-deep mud. Nobody is fast, so terrain wheels and big hits win.', keys: ['attack', 'tough', 'terrain'] },
  { id: 'relay', name: 'Relay', icon: '🏃', blurb: 'Teams of two (top paired with bottom). Each robot runs one leg: mud and a log, a ramp, then ice. One shared time.', keys: ['speed', 'terrain', 'grip'] },
  { id: 'maze', name: 'Conveyor Maze', icon: '🏭', blurb: 'Conveyor belts slip away under your wheels, so grip beats speed. Side belts bowl over light, wobbly robots.', keys: ['grip', 'stability', 'power'] },
  { id: 'magnet', name: 'Magnet Field', icon: '🧲', blurb: 'Two giant magnet fields hold back steel: motors, batteries, armor, weapons, rockets. Good grip pulls you through.', keys: ['grip', 'speed'] },
  { id: 'lava', name: 'Ice to Lava', icon: '🌋', blurb: 'Slide across the ice, then cross lava without overheating. Fans, force fields and treads stay cool; rubber tires and boosters don’t.', keys: ['grip', 'stability', 'terrain'] },
  { id: 'rumble', name: 'Rumble Run', icon: '🏎️', blurb: 'Line up side by side, squeeze into one lane, and weapons are on. Hammer, flip and ram your way to the line.', keys: ['attack', 'speed', 'tough'] },
  { id: 'manual', name: 'Manual Mode', icon: '🕹️', blurb: 'You drive! Tap JUMP for logs and DUCK for bars on your phone. Hits slow you down.', keys: ['speed', 'air', 'tough'] },
  { id: 'potato', name: 'Hot Potato', icon: '🥔', blurb: 'Last place holds the potato, and it blows on a timer. The track keeps changing: hills, jumps, logs, water, ice, lava and more. Just don’t be last.', keys: ['speed', 'terrain', 'grip', 'air', 'flotation'] },
  { id: 'marathon', name: 'Endurance Run', icon: '🔋', blurb: '300 m with the motors working overtime. Whoever’s battery lasts goes furthest.', keys: ['battery', 'speed', 'power'] },
];
/** Built, but never offered in a vote. Manual Mode: driving is what the Remote control part is for. Empty this to bring it back. */
export const BENCHED: EventId[] = ['manual'];
/** The events a game can offer. */
export const PLAYED: EventDef[] = EVENTS.filter((e) => !BENCHED.includes(e.id));
export const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<EventId, EventDef>;

export type EventTheme = 'fighting' | 'water' | 'terrain' | 'ice' | 'race' | 'climb' | 'air';
export type EventSimGroup = 'line' | 'arena' | 'course' | 'hill' | 'jump' | 'tug' | 'live';

export const EVENT_THEMES: Record<EventId, EventTheme[]> = {
  drag: ['race'],
  marathon: ['race'],
  battle: ['fighting'],
  sumo: ['fighting'],
  tug: ['fighting'],
  icesumo: ['fighting', 'ice'],
  moat: ['fighting', 'water'],
  mudbrawl: ['fighting', 'terrain'],
  water: ['water'],
  river: ['water', 'terrain'],
  splash: ['water', 'air'],
  ice: ['ice', 'race'],
  pass: ['ice', 'climb'],
  obstacle: ['terrain'],
  mud: ['terrain'],
  hill: ['climb'],
  jump: ['air'],
  relay: ['race'],
  maze: ['terrain'],
  magnet: ['terrain', 'race'],
  lava: ['ice', 'terrain'],
  rumble: ['fighting', 'race'],
  manual: ['race'],
  potato: ['race', 'terrain'],
};

export const EVENT_SIM_GROUP: Record<EventId, EventSimGroup> = {
  drag: 'line',
  obstacle: 'line',
  water: 'line',
  ice: 'line',
  mud: 'line',
  marathon: 'line',
  battle: 'arena',
  sumo: 'arena',
  icesumo: 'arena',
  moat: 'arena',
  mudbrawl: 'arena',
  tug: 'tug',
  splash: 'course',
  river: 'course',
  pass: 'course',
  hill: 'hill',
  jump: 'jump',
  relay: 'course',
  maze: 'course',
  magnet: 'course',
  lava: 'course',
  rumble: 'line',
  manual: 'live',
  potato: 'course',
};

export interface PickCandidatesInput {
  round: number;
  totalRounds: number;
  history: readonly EventId[];
  rejectedCount: ReadonlyMap<EventId, number>;
  lastRejectedRound: ReadonlyMap<EventId, number>;
  /** Robots in the game; relay needs at least four. */
  players?: number;
}

/**
 * Picks 3 diverse candidate events:
 *  - Never repeats a played event.
 *  - Rejected events appear at most 1 other time (`rejectedCount <= 1`) and never in adjacent rounds.
 *  - Blocks themes picked twice in a row or already at their match cap (2 in 4-6 event games).
 *  - Randomly samples among the most theme-disjoint slates, favoring distinct arena/track modes and fresh events.
 */
export function pickEventCandidates(rng: Rng, state: PickCandidatesInput): EventDef[] {
  const doneSet = new Set(state.history);
  const unplayed = PLAYED.filter((e) => !doneSet.has(e.id) && !(e.id === 'relay' && (state.players ?? 99) < 4));
  if (unplayed.length <= 3) return rng.shuffle(unplayed.slice());

  const themeTotals = new Map<EventTheme, number>();
  for (const id of state.history) {
    for (const t of EVENT_THEMES[id]) themeTotals.set(t, (themeTotals.get(t) ?? 0) + 1);
  }
  const consecutiveBlocked = new Set<EventTheme>();
  if (state.history.length >= 2) {
    const a = EVENT_THEMES[state.history[state.history.length - 1]];
    const b = EVENT_THEMES[state.history[state.history.length - 2]];
    for (const t of a) if (b.includes(t)) consecutiveBlocked.add(t);
  }
  const maxPerTheme = Math.max(2, Math.ceil(state.totalRounds / 3));
  const capBlocked = new Set<EventTheme>(
    [...themeTotals.entries()].filter(([, n]) => n >= maxPerTheme).map(([t]) => t),
  );

  const notAdjacent = (e: EventDef) => state.lastRejectedRound.get(e.id) !== state.round - 1;
  const underRejectCap = (e: EventDef) => (state.rejectedCount.get(e.id) ?? 0) <= 1;
  const noConsecTheme = (e: EventDef) => !EVENT_THEMES[e.id].some((t) => consecutiveBlocked.has(t));
  const noCappedTheme = (e: EventDef) => !EVENT_THEMES[e.id].some((t) => capBlocked.has(t) || consecutiveBlocked.has(t));

  const tiers: ((e: EventDef) => boolean)[] = [
    (e) => notAdjacent(e) && underRejectCap(e) && noCappedTheme(e),
    (e) => notAdjacent(e) && underRejectCap(e) && noConsecTheme(e),
    (e) => notAdjacent(e) && noConsecTheme(e),
    (e) => notAdjacent(e) && underRejectCap(e),
    (e) => notAdjacent(e),
    () => true,
  ];

  const canAvoidTripleSameTheme = (list: EventDef[]) => {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        for (let k = j + 1; k < list.length; k++) {
          const counts = new Map<EventTheme, number>();
          for (const ev of [list[i], list[j], list[k]]) {
            for (const t of EVENT_THEMES[ev.id]) counts.set(t, (counts.get(t) ?? 0) + 1);
          }
          if (Math.max(0, ...counts.values()) < 3) return true;
        }
      }
    }
    return false;
  };

  let pool = unplayed;
  for (const pred of tiers) {
    const filtered = unplayed.filter(pred);
    if (filtered.length >= 3 && canAvoidTripleSameTheme(filtered)) {
      pool = filtered;
      break;
    }
  }

  interface Slate {
    triple: [EventDef, EventDef, EventDef];
    themeRepeats: number;
    maxSameTheme: number;
    weight: number;
  }
  const slates: Slate[] = [];
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      for (let k = j + 1; k < pool.length; k++) {
        const triple: [EventDef, EventDef, EventDef] = [pool[i], pool[j], pool[k]];
        const tCounts = new Map<EventTheme, number>();
        for (const ev of triple) {
          for (const t of EVENT_THEMES[ev.id]) tCounts.set(t, (tCounts.get(t) ?? 0) + 1);
        }
        let themeRepeats = 0;
        let maxSameTheme = 1;
        for (const c of tCounts.values()) {
          if (c > 1) themeRepeats += c - 1;
          if (c > maxSameTheme) maxSameTheme = c;
        }
        const simGroups = new Set(triple.map((ev) => EVENT_SIM_GROUP[ev.id])).size;
        let keyOverlap = 0;
        for (let a = 0; a < 3; a++) {
          for (let b = a + 1; b < 3; b++) {
            for (const key of triple[a].keys) if (triple[b].keys.includes(key)) keyOverlap++;
          }
        }
        const freshCount = triple.filter((ev) => (state.rejectedCount.get(ev.id) ?? 0) === 0).length;
        const weight = (1 + (simGroups - 1) * 1.2) * (1 / (1 + keyOverlap * 0.45)) * (1 + freshCount * 0.25);
        slates.push({ triple, themeRepeats, maxSameTheme, weight });
      }
    }
  }

  const minMaxSame = Math.min(...slates.map((s) => s.maxSameTheme));
  const tier1 = slates.filter((s) => s.maxSameTheme === minMaxSame);
  const minRepeats = Math.min(...tier1.map((s) => s.themeRepeats));
  const best = tier1.filter((s) => s.themeRepeats === minRepeats);

  let roll = rng.next() * best.reduce((sum, s) => sum + s.weight, 0);
  let chosen = best[best.length - 1].triple;
  for (const s of best) {
    roll -= s.weight;
    if (roll <= 0) {
      chosen = s.triple;
      break;
    }
  }
  return rng.shuffle(chosen.slice());
}

/** Robot states in frames. */
export const ST = { ok: 0, boost: 1, flipped: 2, out: 3, sunk: 4, air: 5, done: 6, stuck: 7, /** Spinning out on oil. */ spin: 8 } as const;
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
  /** Grappler: seconds of tow left, who is towing, and whether the hook is used up. */
  tow: number;
  towBy: number;
  hooked: boolean;
  /** 1 unless somebody is driving and has let go of the pedal. */
  gas: number;
  /** What it was built from, to work out its stats again when a balloon pops. */
  r: Robot;
  /** Push from the slipstream sail right now. */
  wind: number;
  /** Seconds of flat tires left, and until the oil dropper and spike shooter are ready. */
  flat: number;
  oil: number;
  gun: number;
  /** How much faster than on the flat the motors drain the battery right now: slopes, and the Endurance Run. */
  load: number;
}
/** A driver's pedals in a race: hold to go, hold to boost. */
export interface Pedals { go: boolean; boost: boolean }
/** Letting go brakes this hard (m/s²). */
const COAST_BRAKE = 2.5;
/** Reads the pedals into the robot's throttle and says whether it is boosting. No pedals: the autopilot's own choice. */
function pedal(u: Runner, hand: Pedals | null | undefined, auto: boolean) {
  u.gas = hand && !hand.go ? 0 : 1;
  return hand ? hand.boost && u.s.boost > 0 && u.e > 0 : auto;
}
/** A simulation that pauses before every step, so it can be played live. */
type Stepped = Generator<LiveView, SimResult>;
interface LiveView { frame: () => number[][]; extra: Record<string, any>; /** Battery left, 0 to 1. */ charge?: (i: number) => number }
const finish = (run: Stepped): SimResult => {
  for (;;) {
    const r = run.next();
    if (r.done) return r.value;
  }
};
type Hands = (Pedals | null)[];
const chargeOf = (us: Runner[]) => (i: number) => us[i].e / us[i].s.energy;
function runners(rs: Robot[], rng: Rng, chaos: number): Runner[] {
  return rs.map((r) => {
    const s = stats(r);
    return { s, x: 0, y: 0, v: 0, rot: 0, e: s.energy, st: ST.ok, wob: 0, wait: 0, doneT: null, form: 1 + rng.noise() * CHAOS[chaos] * 0.4, tow: 0, towBy: -1, hooked: false, gas: 1, load: 1, r, wind: 0, flat: 0, oil: OIL.first, gun: SPIKE_GUN.first };
  });
}
/** Wheel force (traction-limited) plus booster thrust. `muScale` for slippery ground, `normal` for slopes, `gear` for extra push at low speed. */
function thrust(u: Runner, boosting: boolean, muScale = 1, normal = 1, gear = 1) {
  const pow = powerOf(u.e, u.s, u.load);
  const wheel = Math.min(u.s.drive * gear * u.form * pow * Math.max(0, 1 - u.v / u.s.top), u.s.mu * muScale * u.s.mass * G * normal);
  return (u.gas ? wheel : u.v > 0 ? -COAST_BRAKE * u.s.mass : 0) + (boosting && u.e > 0 ? u.s.boost : 0) + u.wind;
}
function drainE(u: Runner, boosting: boolean, extraDrain = 0) {
  u.e = charge(u.e, u.s, u.s.drain * (u.gas ? u.load : 0.25) + (boosting ? u.s.boostDrain : 0) + extraDrain);
}
/** Climbing works the battery harder the steeper it gets: 1.5 times as hard at 30 degrees. `th` in radians. */
export const slopeLoad = (th: number) => 1 + Math.sin(th);
/** Share of full power: 1 with charge left; on a flat battery, whatever the panel makes or the flywheel's spin, if better. */
const powerOf = (e: number, s: Stats, load = 1) => (e > 0 ? 1 : Math.max(s.depletedDrive, Math.min(1, s.solar / (s.drain * load))));
/** Battery left after one step. The panel slows the drain. */
const charge = (e: number, s: Stats, drain: number) => clamp(e - (drain - s.solar) * STEP, 0, s.energy);
/** Grappler: once per race, hook the fastest robot just ahead (within reach, and faster than you) and match its speed for 3 s. Call after updating u.v. */
function grapple(us: Runner[], i: number, notes: [number, string][]) {
  const u = us[i];
  if (!u.s.grapple) return;
  if (u.tow > 0) {
    u.tow -= STEP;
    const a = us[u.towBy];
    if (a && a.doneT == null && a.st !== ST.sunk && a.st !== ST.out) u.v = Math.max(u.v, a.v);
    return;
  }
  if (u.hooked) return;
  let j = -1;
  us.forEach((o, k) => {
    const ahead = o.x - u.x;
    if (k !== i && o.doneT == null && o.st !== ST.sunk && o.st !== ST.out && o.wait <= 0 && ahead > 0.5 && ahead < 3 && o.v > u.v + 0.5 && (j < 0 || o.v > us[j].v)) j = k;
  });
  if (j < 0) return;
  u.hooked = true;
  u.tow = 3;
  u.towBy = j;
  notes.push([i, '% grappled the robot ahead and got a free tow.']);
}
/** Oil dropper: seconds until the first slick and between slicks, how close behind (metres) someone must be, and how long a robot spins. */
export const OIL = { first: 1.5, every: 4, near: [1.5, 18] as [number, number], spin: 2 };
/** Spike shooter: seconds until the first shot and between shots, range, damage in fights, and seconds of flat tires in races. */
export const SPIKE_GUN = { first: 2, every: 6, range: 12, dmg: 12, flat: 1.5 };
/** Slipstream sail: push for each rival up to `reach` metres ahead, counting at most `most` of them. */
export const SAIL = { push: 10, reach: 25, most: 4 };
/** Auto repair: hit points back each second, and how much faster it gets over a stop. */
const REPAIR = { hp: 4, speed: 2 };
/** A hit this hard pops a balloon. */
const POP = 8;
/** What the TV needs to draw the gadgets. `on`: who drove into the slick, and when. Times in seconds. */
export interface Slick { t: number; x: number; y: number; by: number; on?: [number, number] }
export interface GadgetLog { slicks: Slick[]; /** [time, from, to] */ shots: [number, number, number][]; /** [time, robot] */ pops: [number, number][] }
/** A robot whose balloon has popped is as heavy as it would be without one. */
const popped = (r: Robot): Robot => { const at = where(r, 'balloon'); if (!at) return r; const out = { ...r }; delete out[at]; return out; };
/** Seconds a stop lasts, ticking down. */
const recover = (s: Stats) => STEP * (s.repair ? REPAIR.speed : 1);
/**
 * Gadgets that reach other robots in races: oil, spikes and the sail. `foe(i, k)`: may robot i do anything to k (racing, and not a
 * teammate)? `dry(k)`: is k on solid ground? `hit`: what else a spike does, in Rumble Run.
 */
function gadgets(us: Runner[], notes: [number, string][], foe: (i: number, k: number) => boolean, dry: (k: number) => boolean, hit?: (from: number, to: number) => boolean) {
  const log: GadgetLog = { slicks: [], shots: [], pops: [] };
  const said = new Set<string>();
  const note = (i: number, key: string, text: string) => { if (!said.has(key + i)) { said.add(key + i); notes.push([i, text]); } };
  const pop = (k: number, t: number) => {
    const u = us[k];
    if (!u.s.balloon) return false;
    u.r = popped(u.r);
    const e = u.e;
    u.s = stats(u.r);
    u.e = Math.min(e, u.s.energy);
    log.pops.push([r2(t), k]);
    note(k, 'pop', '% lost its balloon with a bang.');
    return true;
  };
  /** Call after updating u.v and before moving. True: it has just spun out, so it goes nowhere this step. */
  const step = (i: number, t: number): boolean => {
    const u = us[i];
    if (u.s.sail) {
      let n = 0;
      us.forEach((o, k) => { if (foe(i, k) && o.x > u.x + 0.3 && o.x < u.x + SAIL.reach) n++; });
      u.wind = SAIL.push * Math.min(SAIL.most, n);
    }
    if (u.flat > 0) {
      u.flat -= STEP;
      u.v *= 1 - 1.5 * STEP;
    }
    u.oil -= STEP;
    if (u.s.oil && u.oil <= 0 && dry(i) && us.some((o, k) => foe(i, k) && u.x - o.x > OIL.near[0] && u.x - o.x < OIL.near[1])) {
      u.oil = OIL.every;
      log.slicks.push({ t: r2(t), x: r2(u.x - 1.2), y: 0, by: i });
    }
    u.gun -= STEP;
    if (u.s.spikeGun && u.gun <= 0) {
      let to = -1;
      us.forEach((o, k) => { if (foe(i, k) && o.x > u.x + 0.3 && o.x < u.x + SPIKE_GUN.range && (o.s.balloon || hit || (dry(k) && !o.s.treads)) && (to < 0 || o.x < us[to].x)) to = k; });
      if (to >= 0) {
        u.gun = SPIKE_GUN.every;
        log.shots.push([r2(t), i, to]);
        if (!(hit && hit(i, to)) && !pop(to, t) && dry(to) && !us[to].s.treads) {
          us[to].flat = SPIKE_GUN.flat;
          us[to].v *= 0.75;
          note(to, 'flat', '% got spikes in its tires.');
        }
      }
    }
    if (!dry(i)) return false;
    const slick = log.slicks.find((q) => !q.on && foe(q.by, i) && u.x <= q.x && u.x + u.v * STEP > q.x);
    if (!slick) return false;
    slick.on = [i, r2(t)];
    u.x = slick.x;
    u.v = 0;
    u.wob = 0;
    u.wait = OIL.spin;
    u.st = ST.spin;
    note(i, 'oil', '% found the oil slick.');
    return true;
  };
  return { log, step, pop };
}
function wobble(u: Runner, risk: number, rng: Rng, chaos: number) {
  if (risk <= 0) return false;
  u.wob += risk * STEP * (1 + rng.noise() * CHAOS[chaos]);
  return u.wob >= 1;
}

export interface SimOpts {
  /** Relay teams (robot indexes, in running order). Missing: everyone runs solo. */
  teams?: number[][];
}
export function simulate(event: EventId, rs: Robot[], seed: number, chaos = 1, opts: SimOpts = {}): SimResult {
  if (event === 'manual') return manualAuto(rs, new Rng(seed));
  if (isArena(event)) return arena(event, rs, new Rng(seed), chaos);
  return finish(race(event, rs, new Rng(seed), chaos, opts));
}
const isArena = (event: EventId): event is ArenaId => ARENA_EVENTS.includes(event);
type RaceId = Exclude<EventId, ArenaId | 'manual'>;
/** Every event that isn't an arena fight or Manual Mode, one step at a time. `hands[i]` null leaves robot i on autopilot. */
function race(event: RaceId, rs: Robot[], rng: Rng, chaos: number, opts: SimOpts = {}, hands: Hands = []): Stepped {
  switch (event) {
    case 'drag': case 'obstacle': case 'water': case 'ice': case 'mud': case 'marathon':
      return line(event, rs, rng, chaos, hands);
    case 'splash': case 'river': case 'pass': case 'maze': case 'magnet': case 'lava':
      return course(event, rs, rng, chaos, undefined, undefined, hands);
    case 'relay':
      return course(event, rs, rng, chaos, opts.teams, undefined, hands);
    case 'potato':
      return course(event, rs, rng, chaos, undefined, potatoPlan(rs.length, rng), hands);
    case 'rumble':
      return rumble(rs, rng, chaos, hands);
    case 'hill':
      return hill(rs, rng, chaos, hands);
    case 'jump':
      return jump(rs, rng, chaos, hands);
    case 'tug':
      return tug(rs, rng, chaos, hands);
  }
}

// ---------- straight-line events: drag race, obstacle course, water crossing ----------
export interface Segment {
  from: number;
  to: number;
  kind: 'flat' | 'rough' | 'log' | 'ramp' | 'gravel' | 'water' | 'shallow';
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
  { from: 82, to: 84, kind: 'flat' },
  { from: 84, to: 92, kind: 'shallow' },
  { from: 92, to: 95, kind: 'flat' },
  { from: 95, to: 110, kind: 'rough', p: 1.2 },
  { from: 110, to: 111, kind: 'log', p: 0.8 },
  { from: 111, to: 126, kind: 'gravel', p: 0.6 },
  { from: 126, to: 140, kind: 'flat' },
];
export const POND = { dock: 15, far: 85 };
type LineId = 'drag' | 'obstacle' | 'water' | 'ice' | 'mud' | 'marathon';
const TRACK = { drag: 200, obstacle: 140, water: POND.far, ice: 120, mud: 80, marathon: 300 } as const;
const TIME_LIMIT = { drag: 32, obstacle: 65, water: 55, ice: 40, mud: 50, marathon: 45 } as const;
/** Ice: wheel grip is a fifth of normal (boosters push regardless). */
const ICE_MU = 0.18;
/** Grip left on ice. A gyro keeps the wheels planted. */
const iceMu = (s: Stats) => ICE_MU * (s.gyro ? 1.25 : 1);
/** Chance a second, per m/s, of spinning out on ice. Boosting spins all but the very steady. */
const spinRisk = (s: Stats, boosting: boolean) => (Math.max(0, 1.1 - s.stability) * 0.15 + (boosting ? (Math.max(0, 1.7 - s.stability) * s.boost) / 120 : 0)) * 0.08;
/** Climbs are taken in low gear, so grip decides them more than the motor does. */
const LOW_GEAR = 1.2;
/** Icy Pass is steeper work: a lower gear still, and nobody climbs faster than their grip (and rockets) can push. */
const PASS_GEAR = 1.6;
/** Endurance Run: motors drain this many times faster than usual. */
const MARATHON_DRAIN = 3;
/** Endurance Run: a robot with a flat battery limps along at this speed (m/s); flywheels do better. */
const LIMP = 2;
/** Mud: extra rolling resistance, less for high, rough-terrain robots. */
/** Fastest a robot can plough through mud (m/s): high-rolling wheels and suspension, or a blade that clears the way. */
const mudCap = (s: Stats) => 2 + 8 * s.rough + (s.plow ? 2.2 : 0);
/** How easily mud swallows a robot: low and heavy is worst; a plow counts as extra height. */
const mudBog = (s: Stats) => Math.max(0, 0.7 - s.clearance - (s.plow ? 0.25 : 0)) * (s.mass / 10) * 0.15;
const mudDrag = (s: Stats) => clamp(0.35 - 0.25 * s.clearance - 0.2 * s.rough - (s.plow ? 0.08 : 0), 0.03, 0.35);
/** Shallow water: wading speed limit. High robots and robots that float barely notice; nobody sinks. */
export const wadeCap = (s: Stats) => 3 + 6 * s.clearance + (s.buoy / s.mass > 1 ? 3 : 0);

function* line(event: LineId, rs: Robot[], rng: Rng, chaos: number, hands: Hands = []): Stepped {
  const us = runners(rs, rng, chaos);
  const L = TRACK[event],
    T = TIME_LIMIT[event];
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const logsHit = us.map(() => new Set<number>());
  const racing = (u: Runner) => u.doneT == null && u.st !== ST.sunk && u.st !== ST.out;
  const toys = gadgets(us, notes, (i, k) => i !== k && racing(us[k]), (k) => event !== 'water' || us[k].x < POND.dock || us[k].x > POND.far);
  const extra = { length: L, course: event === 'obstacle' ? COURSE : undefined, pond: event === 'water' ? POND : undefined, gadgets: toys.log };
  const now: LiveView = { frame: () => us.map((u) => [r2(u.x), r2(u.y), 0, u.st]), extra, charge: chargeOf(us) };
  let t = 0;
  for (let k = 0; t < T && us.some((u) => u.doneT == null && u.st !== ST.sunk && u.st !== ST.out); k++, t += STEP) {
    yield now;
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
        u.wait -= recover(u.s);
        u.v = 0;
        if (u.wait <= 0) u.st = ST.ok;
        return;
      }
      const seg = event === 'obstacle' ? COURSE.find((g) => u.x >= g.from && u.x < g.to) ?? COURSE[COURSE.length - 1] : null;
      const inWater = event === 'water' && u.x >= POND.dock;
      u.load = event === 'marathon' ? MARATHON_DRAIN : seg?.kind === 'ramp' ? slopeLoad(seg.p!) : 1;
      const boosting = pedal(u, hands[i], u.s.boost > 0 && u.e > u.s.energy * (event === 'drag' ? 0.25 : 0.4) && (event !== 'obstacle' || seg?.kind === 'flat' || seg?.kind === 'ramp'));
      let a: number;
      if (inWater) {
        // Floating or sinking.
        const ratio = u.s.buoy / u.s.mass;
        if (ratio < 1) {
          u.y -= sinkRate(ratio) * STEP;
          if (u.y < -SINK_DEPTH) {
            u.st = ST.sunk;
            notes.push([i, ratio < 0.6 ? '% sank like a dropped toaster.' : '% almost floated. Almost.']);
            return;
          }
        } else u.y = Math.max(u.y - STEP, -0.25 / ratio);
        const paddle = !u.gas ? 0 : u.e > 0 ? u.s.paddle * u.form : u.s.paddle * powerOf(0, u.s);
        const prop = paddle + (boosting ? u.s.boost * (u.s.boostSlot === 'under' ? 0.5 : 1) : 0) + u.wind;
        a = (prop - WATER_DRAG * lowDrag(u.s.buoy / u.s.mass) * u.v * u.v) / u.s.mass;
        if (u.s.waterTip && wobble(u, u.s.waterTip * (1.3 - u.s.stability) * 1.5, rng, chaos)) {
          u.st = ST.sunk;
          notes.push([i, '% capsized. Flotation on the roof was a choice.']);
          return;
        }
      } else if (seg && seg.kind === 'ramp') {
        const th = seg.p!;
        a = (thrust(u, boosting, 1, Math.cos(th)) - u.s.mass * G * Math.sin(th) - u.s.drag * u.v * u.v) / u.s.mass;
      } else {
        const mu = seg?.kind === 'gravel' ? seg.p! : event === 'ice' ? iceMu(u.s) : event === 'mud' ? 0.6 : 1;
        const rr = event === 'ice' ? u.s.rr * 0.5 : event === 'mud' ? u.s.rr + mudDrag(u.s) : u.s.rr;
        a = (thrust(u, boosting, mu) - rr * u.s.mass * G - u.s.drag * u.v * u.v) / u.s.mass;
      }
      drainE(u, boosting, (inWater && u.e > 0 && u.gas ? u.s.waterJetDrain : 0));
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
      if (seg?.kind === 'shallow') {
        const cap = wadeCap(u.s);
        if (u.v > cap) {
          u.v = Math.max(cap, u.v - 12 * STEP);
          if (cap < 7 && !logsHit[i].has(-2)) {
            logsHit[i].add(-2);
            notes.push([i, '% waded through the shallows at walking pace.']);
          }
        }
      }
      if (seg?.kind === 'log' && !logsHit[i].has(seg.from)) {
        logsHit[i].add(seg.from);
        const climb = u.s.clearance + u.s.logHop;
        if (climb < seg.p!) {
          u.st = ST.stuck;
          u.wait = (1 + (seg.p! - climb) * 7) * (u.s.bumper ? 0.5 : 1);
          u.v = 0;
          if (seg.p! - climb > 0.3) notes.push([i, '% beached itself on a log.']);
          return;
        }
      }
      if (event === 'ice' && wobble(u, spinRisk(u.s, boosting) * u.v, rng, chaos)) {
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
        const cap = mudCap(u.s);
        if (u.v > cap) u.v = cap;
        if (wobble(u, mudBog(u.s), rng, chaos)) {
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
        const cap = LIMP * (powerOf(0, u.s, u.load) / 0.25);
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
      grapple(us, i, notes);
      if (toys.step(i, t)) return;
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
  return { event, dt: STEP * SAMPLE, frames, value, label, notes, extra };
}

// ---------- hybrid courses: a list of legs, each with its own ground ----------
export type LegKind = 'flat' | 'ramp' | 'kicker' | 'water' | 'mud' | 'ice' | 'belt' | 'sidebelt' | 'magnet' | 'lava' | 'log';
/**
 * `p` is the slope angle for ramps and kickers. A kicker is a ramp you fly off: the ground drops back to 0 after it.
 * Belts: `p` is the belt speed (negative runs against you). Side belts: `p` is how hard they shove sideways.
 * Belts: the slats slip away under the wheels, so grip sets the top speed (`beltCap`). Side belts bowl over the light and wobbly.
 * Magnet fields: `p` is how hard they drag on steel. Lava: `p` is how fast robots overheat. Logs: `p` is the height.
 */
export interface Leg { from: number; to: number; kind: LegKind; p?: number }
export type CourseId = 'splash' | 'river' | 'pass' | 'relay' | 'maze' | 'magnet' | 'lava';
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
    { from: 82, to: 88, kind: 'flat' },
    { from: 88, to: 89, kind: 'log', p: 0.7 },
    { from: 89, to: 98, kind: 'flat' },
  ],
  pass: [
    { from: 0, to: 10, kind: 'flat' },
    { from: 10, to: 36, kind: 'ramp', p: 0.36 },
    { from: 36, to: 130, kind: 'ice' },
    { from: 130, to: 140, kind: 'flat' },
  ],
  relay: [
    { from: 0, to: 20, kind: 'flat' },
    { from: 20, to: 40, kind: 'mud' },
    { from: 40, to: 46, kind: 'flat' },
    { from: 46, to: 47, kind: 'log', p: 0.7 },
    { from: 47, to: 55, kind: 'flat' },
    { from: 55, to: 70, kind: 'ramp', p: 0.25 },
    { from: 70, to: 80, kind: 'flat' },
    { from: 80, to: 110, kind: 'ice' },
    { from: 110, to: 120, kind: 'flat' },
  ],
  maze: [
    { from: 0, to: 10, kind: 'flat' },
    { from: 10, to: 30, kind: 'belt', p: 3 },
    { from: 30, to: 45, kind: 'sidebelt', p: 2 },
    { from: 45, to: 60, kind: 'belt', p: -3 },
    { from: 60, to: 65, kind: 'flat' },
    { from: 65, to: 80, kind: 'sidebelt', p: 3 },
    { from: 80, to: 100, kind: 'belt', p: 2.5 },
    { from: 100, to: 110, kind: 'flat' },
  ],
  magnet: [
    { from: 0, to: 15, kind: 'flat' },
    { from: 15, to: 45, kind: 'magnet', p: 1.5 },
    { from: 45, to: 55, kind: 'flat' },
    { from: 55, to: 85, kind: 'magnet', p: 2.5 },
    { from: 85, to: 100, kind: 'flat' },
  ],
  lava: [
    { from: 0, to: 10, kind: 'flat' },
    { from: 10, to: 55, kind: 'ice' },
    { from: 55, to: 100, kind: 'lava', p: 2.4 },
    { from: 100, to: 110, kind: 'flat' },
  ],
};
// ---------- Hot Potato ----------
/**
 * Hot Potato: the whole track changes surface on a schedule, and whoever is last when the fuse ends blows up.
 * `gate`: at every change of surface a gate drops across the track for this many seconds and the pack closes up behind it.
 * Everyone keeps their place and nobody is sped up on the road, so leading is never a handicap; only the size of the gaps
 * shrinks, to at most `gateGap` metres between neighbours. Without it speed differences pile up over the whole race and
 * whoever is last early on stays last. Each gate also puts `topUp` of a full charge back in every battery.
 */
export const POTATO = { time: 42, fuse: [3, 20], surface: [7, 11], cheer: 1.5, bump: 0.3, gate: 1.6, gateGap: 2.5, topUp: 0.08 } as const;
export interface HotSurface { at: number; kind: LegKind; p?: number; /** Where it starts along the track: the gate line. Set when the gate drops. */ from?: number }
/** Every surface Hot Potato can switch to. Each is meant to suit different robots. */
export const HOT_KINDS: Omit<HotSurface, 'at'>[] = [
  { kind: 'flat' }, { kind: 'mud' }, { kind: 'ice' }, { kind: 'water' }, { kind: 'ramp', p: 0.4 }, { kind: 'log', p: 0.75 }, { kind: 'kicker', p: 0.5 },
  { kind: 'belt', p: -2.5 }, { kind: 'sidebelt', p: 2 }, { kind: 'magnet', p: 2 }, { kind: 'lava', p: 1.6 },
];
export interface HotPlan { fuse: number; surfaces: HotSurface[] }
export interface HotRun extends HotPlan { blasts: { t: number; i: number }[]; /** Where each gate stood: seconds it dropped, and metres along the track. */ gates: { t: number; x: number }[] }
/** Seconds between explosions: enough for one per robot (bar the winner) inside the race, but never frantic or dull. */
export const potatoFuse = (robots: number) => clamp(POTATO.time / Math.max(1, robots - 1), POTATO.fuse[0], POTATO.fuse[1]);
function potatoPlan(robots: number, rng: Rng): HotPlan {
  const surfaces: HotSurface[] = [{ at: 0, kind: 'flat' }];
  let bag: typeof HOT_KINDS = [];
  const gap = () => POTATO.surface[0] + rng.next() * (POTATO.surface[1] - POTATO.surface[0]);
  for (let at = gap(); at < POTATO.time; at += gap()) {
    const last = surfaces[surfaces.length - 1].kind;
    if (!bag.length) bag = rng.shuffle(HOT_KINDS.slice());
    // Never the same ground twice running, or the switch would not show.
    const next = Math.max(0, bag.findIndex((k) => k.kind !== last));
    surfaces.push({ at: r2(at), ...bag.splice(next, 1)[0] });
  }
  return { fuse: potatoFuse(robots), surfaces };
}
const hotIndex = (plan: HotPlan, t: number) => plan.surfaces.reduce((k, g, i) => (g.at <= t ? i : k), 0);
const FOREVER = 1e6;
/** One surface as a list of legs. Anything with a shape (or water) starts at the gate line, with flat ground up to it. */
function surfaceLegs(g: HotSurface): Leg[] {
  if (!['ramp', 'log', 'kicker', 'water'].includes(g.kind)) return [{ from: 0, to: FOREVER, kind: g.kind, p: g.p }];
  const from = g.from ?? 4;
  const legs: Leg[] = [{ from: 0, to: from, kind: 'flat' }];
  if (g.kind === 'ramp' || g.kind === 'water') legs.push({ from, to: FOREVER, kind: g.kind, p: g.p });
  else {
    // A log every 11 m, or a jump every 12 m.
    const [gap, long] = g.kind === 'log' ? [10, 1] : [7, 5];
    for (let k = 0, x = from; k < 40; k++) {
      const top = x + (k ? gap : 2);
      legs.push({ from: x, to: top, kind: 'flat' }, { from: top, to: top + long, kind: g.kind, p: g.p });
      x = top + long;
    }
    legs.push({ from: legs[legs.length - 1].to, to: FOREVER, kind: 'flat' });
  }
  return legs;
}
/** The ground at time t, as a course that runs forever. */
export const hotLegs = (plan: HotPlan, t: number): Leg[] => surfaceLegs(plan.surfaces[hotIndex(plan, t)]);
/** Ground height at time t: while a gate is down, the old hill or ramp sinks back into the track. */
export function hotHeight(plan: HotPlan, t: number, x: number): number {
  const k = hotIndex(plan, t), age = t - plan.surfaces[k].at;
  if (!k || age >= POTATO.gate) return legHeight(hotLegs(plan, t), x);
  return legHeight(surfaceLegs(plan.surfaces[k - 1]), x) * (1 - age / POTATO.gate) ** 2;
}

const COURSE_TIME: Record<CourseId, number> = { splash: 60, river: 60, pass: 55, relay: 60, maze: 45, magnet: 45, lava: 45 };
/** Lava: extra battery drain per second; high robots and force fields suffer less. */
/** Lava: heat gained per second. At 1 the robot stops to cool. Fans, force fields and steel treads keep it cool, height helps, rubber tires and boosters don't. */
export const lavaHeat = (s: Stats, p: number, boosting: boolean) => p * 0.32 * Math.max(0.15, 1 - 0.5 * s.clearance) * s.heat * (boosting ? 2 : 1);
const COOL_TIME = 2.2;
/** Conveyors: fastest a robot can drive over moving slats (m/s), by grip. */
export const beltCap = (s: Stats) => clamp(6 + 12 * (s.mu - 0.9), 4, 18);
/** Magnet fields: fastest a robot can pull itself through (m/s). Grip helps; every kilo of steel costs speed, however strong the motor or rocket. */
export const magnetCap = (s: Stats, p: number) => Math.max(2, 9 + 10 * (s.mu - 0.9) - 0.35 * p * s.metal);
/** Side belts: chance a second of being bowled over. Weight and balance keep a robot planted. */
export const sideRisk = (s: Stats, p: number) => p * clamp((25 - s.mass) / 15, 0.03, 1) * Math.max(0.1, 1.5 - s.stability) * 0.55;
/** Hot Potato: a robot that can't float drives along the bottom at this speed instead of sinking (faster the closer it is to floating). */
const BOTTOM = 1.8;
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

function* course(event: CourseId | 'potato', rs: Robot[], rng: Rng, chaos: number, teams?: number[][], hot?: HotPlan, hands: Hands = []): Stepped {
  let legs = event === 'potato' ? hotLegs(hot!, 0) : LEGS[event];
  const us = runners(rs, rng, chaos);
  const L = legs[legs.length - 1].to,
    T = event === 'potato' ? POTATO.time + POTATO.cheer + 1 : COURSE_TIME[event];
  // Relay: each team splits the course into equal legs. Later runners wait at their start until the handoff.
  const team = teams ?? rs.map((_, i) => [i]);
  const teamOf = rs.map(() => 0), endX = rs.map(() => L), held = rs.map(() => false), started = rs.map(() => true);
  team.forEach((members, ti) =>
    members.forEach((m, j) => {
      teamOf[m] = ti;
      us[m].x = (L * j) / members.length;
      us[m].y = legHeight(legs, us[m].x);
      endX[m] = (L * (j + 1)) / members.length;
      started[m] = j === 0;
      held[m] = j > 0;
    }),
  );
  const release = (i: number) => {
    const members = team[teamOf[i]];
    const next = members[members.indexOf(i) + 1];
    if (next != null && held[next]) { held[next] = false; started[next] = true; }
  };
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const noted = us.map(() => new Set<string>());
  const note = (i: number, key: string, text: string) => {
    if (noted[i].has(key)) return;
    noted[i].add(key);
    notes.push([i, text]);
  };
  const air = us.map(() => ({ vx: 0, vy: 0, w: 0, flying: false }));
  const stall = us.map(() => 0), heat = us.map(() => 0);
  /** Logs each robot has already tackled (by position). */
  const logs = us.map(() => new Set<number>());
  let t = 0;
  const running = (u: Runner) => u.doneT == null && u.st !== ST.sunk && u.st !== ST.out;
  const toys = gadgets(us, notes, (i, k) => i !== k && running(us[k]) && !held[k] && (event === 'potato' || teamOf[i] !== teamOf[k]), (k) => !air[k].flying && legAt(legs, us[k].x).kind !== 'water');
  // Hot Potato: last place holds it, and is blown up each time the fuse ends, until one robot is left.
  const blasts: HotRun['blasts'] = [];
  const passes = us.map(() => 0);
  const luck = us.map(() => rng.next());
  const gates: HotRun['gates'] = [];
  /** Where each robot was when the gate dropped, and where it ends up in the queue. */
  let queue: { from: number; to: number }[] = [], gateLeft = 0;
  const dropGate = () => {
    const next = hot!.surfaces.find((g) => g.at > t - STEP + 1e-9)!;
    next.from = r2(Math.max(...us.filter(running).map((u) => u.x)) + 4.5);
    legs = hotLegs(hot!, t + STEP);
    const order = us.map((_, i) => i).filter((i) => running(us[i])).sort((a, b) => us[b].x - us[a].x || luck[b] - luck[a]);
    if (order.length < 2) return;
    for (const i of order) us[i].e = Math.min(us[i].s.energy, us[i].e + us[i].s.energy * POTATO.topUp);
    const front = us[order[0]].x;
    queue = us.map((u) => ({ from: u.x, to: u.x }));
    order.forEach((i, k) => {
      const ahead = order[k - 1];
      queue[i].to = k ? queue[ahead].to - Math.min(POTATO.gateGap, us[ahead].x - us[i].x) : front + 3;
    });
    gates.push({ t: r2(t), x: r2(front + 4.5) });
    gateLeft = POTATO.gate;
  };
  let holder = -1, fuseEnd = hot?.fuse ?? 0, cheer = POTATO.cheer as number;
  const potato = () => {
    const alive = us.map((_, i) => i).filter((i) => running(us[i]));
    if (alive.length === 1) {
      holder = -1;
      cheer -= STEP;
      if (cheer <= 0) { us[alive[0]].doneT = t; us[alive[0]].st = ST.done; }
      return;
    }
    const last = () => alive.filter((i) => running(us[i])).reduce((a, b) => (us[b].x < us[a].x || (us[b].x === us[a].x && luck[b] < luck[a]) ? b : a));
    const now = last();
    // A small lead is needed to shed it, so two robots side by side don't juggle it every frame.
    if (holder < 0) holder = now;
    else if (now !== holder && us[holder].x - us[now].x > POTATO.bump) { passes[holder]++; holder = now; }
    if (t + 1e-9 < fuseEnd) return;
    us[holder].st = ST.out;
    us[holder].v = 0;
    blasts.push({ t: r2(t), i: holder });
    note(holder, 'boom', `% went up with the potato after ${Math.round(t)} s.`);
    fuseEnd += hot!.fuse;
    holder = alive.length > 2 ? last() : -1;
  };
  const frame = () => us.map((u, i) => [r2(u.x), r2(u.y), r2(u.rot), u.st, hot ? +(i === holder) : r2(progress(teamOf[i]))]);
  // Live, the potato track has no known end yet, so it is simply very long. `waiting`: relay runners not yet off.
  const now: LiveView = {
    frame, charge: chargeOf(us),
    extra: hot ? { length: 2000, legs, hot: { ...hot, blasts, gates } satisfies HotRun, gadgets: toys.log } : { length: L, legs, relay: teams ? { teams, ends: endX } : undefined, waiting: held, gadgets: toys.log },
  };
  for (let k = 0; t < T && us.some((u, i) => running(u) && !held[i]); k++, t += STEP) {
    yield now;
    if (hot) {
      legs = hotLegs(hot, t);
      if (hot.surfaces.some((g) => g.at > 0 && g.at <= t + 1e-9 && g.at > t - STEP + 1e-9)) dropGate();
      gateLeft = Math.max(0, gateLeft - STEP);
    }
    us.forEach((u, i) => {
      if (!running(u) || held[i]) return;
      if (gateLeft > 0) {
        // Rolling up to the gate: no battery used, stuns cleared, and everyone restarts from a standstill together.
        const p = 1 - gateLeft / POTATO.gate, e = 1 - (1 - p) * (1 - p);
        u.x = queue[i].from + (queue[i].to - queue[i].from) * e;
        u.v = u.wait = u.wob = u.tow = u.rot = u.wind = u.flat = heat[i] = stall[i] = 0;
        air[i].flying = false;
        u.y = hotHeight(hot!, t, u.x);
        u.st = ST.ok;
        return;
      }
      if (u.wait > 0) {
        u.wait -= recover(u.s);
        u.v = 0;
        if (u.wait <= 0) u.st = ST.ok;
        return;
      }
      const f = air[i];
      if (f.flying) {
        u.load = 1;
        const sp = Math.hypot(f.vx, f.vy);
        const boosting = pedal(u, hands[i], u.e > 0) && u.s.boostSlot === 'under';
        drainE(u, boosting);
        f.vy += (-G + Math.min(7, u.s.lift * 0.04 * sp * sp) + (boosting ? 3 : 0)) * STEP;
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
        // How much speed survives the landing: springs soak it up, wings glide in.
        u.v = f.vx * (hot ? clamp(0.1 + 0.5 * u.s.damping + 0.9 * u.s.lift, 0.1, 1) : clamp(0.45 + 0.4 * u.s.damping + 0.7 * u.s.lift, 0.45, 1.15));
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
      u.load = g.kind === 'ramp' || g.kind === 'kicker' ? slopeLoad(g.p!) : 1;
      const boosting = pedal(u, hands[i], u.s.boost > 0 && u.e > u.s.energy * 0.4 && g.kind !== 'mud' && g.kind !== 'belt' && g.kind !== 'sidebelt');
      let a: number;
      if (g.kind === 'water') {
        const ratio = u.s.buoy / u.s.mass;
        if (ratio < 1 && hot) {
          // Hot Potato never sinks anyone: they trundle along the bottom, badly.
          u.y = Math.max(level - 1.1, u.y - 2 * STEP);
          note(i, 'bottom', '% took the scenic route along the bottom.');
        } else if (ratio < 1) {
          u.y -= sinkRate(ratio) * STEP;
          if (level - u.y > SINK_DEPTH) {
            u.st = ST.sunk;
            note(i, 'sink', ratio < 0.6 ? '% sank like a dropped toaster.' : '% almost floated. Almost.');
            return;
          }
        } else u.y = Math.max(u.y - STEP, level - 0.25 / ratio);
        const paddle = !u.gas ? 0 : u.e > 0 ? u.s.paddle * u.form : u.s.paddle * powerOf(0, u.s);
        a = (paddle + (boosting ? u.s.boost * (u.s.boostSlot === 'under' ? 0.5 : 1) : 0) + u.wind - WATER_DRAG * lowDrag(u.s.buoy / u.s.mass) * u.v * u.v) / u.s.mass;
        if (u.s.waterTip && wobble(u, u.s.waterTip * (1.3 - u.s.stability) * 1.5, rng, chaos)) {
          u.st = hot ? ST.flipped : ST.sunk;
          if (hot) { u.wait = 2; u.v = u.wob = 0; }
          note(i, 'sink', '% capsized. Flotation on the roof was a choice.');
          return;
        }
        drainE(u, boosting, u.e > 0 && u.gas ? u.s.waterJetDrain : 0);
      } else if (g.kind === 'ramp' || g.kind === 'kicker') {
        const th = g.p!;
        a = (thrust(u, boosting, 1, Math.cos(th), event === 'pass' ? PASS_GEAR : 1) - u.s.mass * G * Math.sin(th) - u.s.rr * u.s.mass * G * Math.cos(th) - u.s.drag * u.v * u.v) / u.s.mass;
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
        const mu = g.kind === 'ice' ? iceMu(u.s) : g.kind === 'mud' ? 0.6 : 1;
        const rr = g.kind === 'ice' ? u.s.rr * 0.5 : g.kind === 'mud' ? u.s.rr + mudDrag(u.s) : u.s.rr;
        a = (thrust(u, boosting, mu) - rr * u.s.mass * G - u.s.drag * u.v * u.v) / u.s.mass;
        drainE(u, boosting);
        if (g.kind === 'magnet' && u.s.metal > 8) note(i, 'metal', '% is built like a fridge and the magnets love it.');
        if (g.kind === 'lava' && (heat[i] += lavaHeat(u.s, g.p!, boosting) * STEP) >= 1) {
          heat[i] = 0;
          u.wait = COOL_TIME;
          u.v = 0;
          u.st = ST.stuck;
          note(i, 'lava', '% overheated on the lava and had to stop and cool down.');
          return;
        }
        if (g.kind === 'log' && !logs[i].has(g.from)) {
          logs[i].add(g.from);
          const climb = u.s.clearance + u.s.logHop;
          if (climb < g.p!) {
            u.st = ST.stuck;
            u.wait = (0.4 + (g.p! - climb) * 4) * (u.s.bumper ? 0.5 : 1);
            u.v = 0;
            note(i, 'log', '% kept getting stuck on the logs.');
            return;
          }
        }
      }
      u.v = Math.max(0, u.v + a * STEP);
      const cap = g.kind === 'belt' ? beltCap(u.s) : g.kind === 'magnet' ? magnetCap(u.s, g.p!) : Infinity;
      if (u.v > cap) u.v = Math.max(cap, u.v - 12 * STEP);
      if (hot && g.kind === 'water' && u.s.buoy < u.s.mass) u.v = Math.min(u.v, u.gas ? BOTTOM + 2.5 * clamp((u.s.buoy / u.s.mass - 0.7) / 0.3, 0, 1) : 0);
      if (event === 'pass' && g.kind === 'ramp') {
        const push = Math.min(u.s.drive * PASS_GEAR * u.form * powerOf(u.e, u.s, u.load), u.s.mu * u.s.mass * G) + (boosting ? u.s.boost : 0);
        u.v = Math.min(u.v, clamp((push / (u.s.mass * G) - Math.sin(g.p!)) * 14, 0, 14));
      }
      if (hot && u.gas && (g.kind === 'ramp' || g.kind === 'kicker')) {
        // A long steep hill is climbed in low gear: spare push for its weight sets the pace, not top speed. Nobody gives up.
        if (g.kind === 'ramp') {
          const push = Math.min(u.s.drive * u.form * powerOf(u.e, u.s, u.load), u.s.mu * u.s.mass * G) + (boosting ? u.s.boost : 0);
          u.v = Math.min(u.v, clamp((push / (u.s.mass * G) - Math.sin(g.p!)) * 14, 0, 14));
        }
        u.v = Math.max(u.v, 1);
      } else if (g.kind === 'ramp' || g.kind === 'kicker') {
        // Too weak for the slope: it stalls, and after a moment gives up.
        stall[i] = u.v < 0.2 && u.gas ? stall[i] + STEP : 0;
        if (stall[i] > 1.5) {
          u.st = ST.out;
          note(i, 'stall', g.kind === 'kicker' ? "% couldn't get up the ramp." : '% ran out of climb halfway up the pass.');
          return;
        }
      }
      if (g.kind === 'mud') {
        const cap = mudCap(u.s);
        if (u.v > cap) u.v = cap;
        if (wobble(u, mudBog(u.s), rng, chaos)) {
          u.st = ST.stuck;
          u.wait = 2;
          u.wob = 0;
          u.v = 0;
          note(i, 'mud', '% got bogged down in the mud.');
          return;
        }
      }
      if (g.kind === 'ice' && wobble(u, spinRisk(u.s, boosting) * u.v, rng, chaos)) {
        u.st = ST.stuck;
        u.wait = 1.5;
        u.wob = 0;
        u.v = 0;
        note(i, 'ice', '% spun out on the ice.');
        return;
      }
      if (g.kind === 'sidebelt' && wobble(u, sideRisk(u.s, g.p!), rng, chaos)) {
        u.st = ST.stuck;
        u.wait = 2;
        u.wob = 0;
        u.v = 0;
        u.x = Math.max(g.from, u.x - 3);
        note(i, 'side', '% got tipped over by a side belt.');
        return;
      }
      grapple(us, i, notes);
      if (toys.step(i, t)) return;
      u.st = g.kind === 'water' ? ST.ok : boosting ? ST.boost : ST.ok;
      const th = g.kind === 'ramp' || g.kind === 'kicker' ? g.p! : 0;
      u.x = Math.max(0, u.x + (u.v * Math.cos(th) + (g.kind === 'belt' ? g.p! : 0)) * STEP);
      if (g.kind === 'belt' && g.p! < 0 && u.v < -g.p!) note(i, 'belt', '% is losing a fight with a conveyor belt.');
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
      if (u.x >= endX[i]) {
        u.x = endX[i];
        u.doneT = t;
        u.st = ST.done;
        release(i);
      }
    });
    // A relay runner that goes out hands over where it stopped.
    us.forEach((u, i) => { if (!held[i] && (u.st === ST.out || u.st === ST.sunk)) release(i); });
    if (hot) potato();
    if (k % SAMPLE === 0) frames.push(frame());
  }
  // Team progress: the furthest point any runner who has set off has reached; a finished anchor is the whole course.
  function progress(ti: number) {
    return Math.max(0, ...team[ti].filter((m) => started[m]).map((m) => us[m].x));
  }
  frames.push(us.map((u, i) => [r2(u.x), r2(u.y), r2(u.rot), u.st, hot ? 0 : r2(progress(teamOf[i]))]));
  if (hot) {
    // Placed by survival: the later you blow up, the better. The one left standing wins.
    const outAt = us.map((_, i) => blasts.find((b) => b.i === i)?.t);
    const most = passes.indexOf(Math.max(...passes));
    if (passes[most] > 1) notes.push([most, `% got rid of the potato ${passes[most]} times.`]);
    return {
      event, dt: STEP * SAMPLE, frames, notes,
      value: outAt.map((o) => o ?? 1000),
      label: outAt.map((o) => (o == null ? 'survived' : `boom at ${o.toFixed(0)} s`)),
      extra: { length: Math.ceil(Math.max(...us.map((u) => u.x))) + 400, legs, hot: { ...hot, blasts, gates } satisfies HotRun, gadgets: toys.log },
    };
  }
  const anchorT = team.map((members) => us[members[members.length - 1]].doneT);
  const value = us.map((u, i) => (anchorT[teamOf[i]] != null ? 1000 - anchorT[teamOf[i]]! : progress(teamOf[i])));
  const label = us.map((u, i) =>
    anchorT[teamOf[i]] != null ? `${anchorT[teamOf[i]]!.toFixed(2)} s` : u.st === ST.sunk && !teams ? `sank at ${u.x.toFixed(1)} m` : `${progress(teamOf[i]).toFixed(1)} m`,
  );
  return { event, dt: STEP * SAMPLE, frames, value, label, notes, extra: { length: L, legs, relay: teams ? { teams, ends: endX } : undefined, gadgets: toys.log } };
}

// ---------- hill climb ----------
export const hillAngle = (x: number) => Math.min(1.25, 0.08 + 0.013 * x);
const HILL_TIME = 35;
/** Metres a second a robot slides back while it spins on oil. */
const HILL_SLIDE = 1.5;
function* hill(rs: Robot[], rng: Rng, chaos: number, hands: Hands = []): Stepped {
  const us = runners(rs, rng, chaos);
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const stall = us.map(() => 0);
  const toys = gadgets(us, notes, (i, k) => i !== k && us[k].doneT == null, () => true);
  const now: LiveView = { frame: () => us.map((u) => [r2(u.x), r2(u.y), r2(u.rot), u.st]), extra: { length: 100, gadgets: toys.log }, charge: chargeOf(us) };
  for (let k = 0, t = 0; t < HILL_TIME && us.some((u) => u.doneT == null); k++, t += STEP) {
    yield now;
    us.forEach((u, i) => {
      if (u.doneT != null) return;
      const th = hillAngle(u.x);
      if (u.wait > 0) {
        // Spinning on oil: it slides back down the slope.
        u.wait -= recover(u.s);
        const back = Math.min(u.x, HILL_SLIDE * STEP);
        u.x -= back;
        u.y -= Math.sin(th) * back;
        if (u.wait <= 0) u.st = ST.ok;
        return;
      }
      u.load = slopeLoad(th);
      const boosting = pedal(u, hands[i], u.s.boost > 0 && u.e > 0 && u.v < 4);
      // Quasi-static crawl: speed follows spare force, so momentum never carries anyone up the steep part.
      u.v = 0;
      const surplus = thrust(u, boosting, 1, Math.cos(th), LOW_GEAR) - u.s.mass * G * Math.sin(th) - u.s.rr * u.s.mass * G * Math.cos(th);
      drainE(u, boosting);
      u.v = clamp((surplus / (u.s.mass * G)) * 12, 0, 4) * (u.flat > 0 ? 0.5 : 1);
      if (toys.step(i, t)) return;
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
      stall[i] = u.v < 0.05 && u.gas ? stall[i] + STEP : 0;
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
  return { event: 'hill', dt: STEP * SAMPLE, frames, value, label, notes, extra: { length: Math.max(60, ...us.map((u) => u.x + 8)), gadgets: toys.log } };
}

// ---------- long jump ----------
export const JUMP = { runway: 40, angle: 0.45, rampLen: 6 };
const JUMP_TIME = 30;
function* jump(rs: Robot[], rng: Rng, chaos: number, hands: Hands = []): Stepped {
  const us = runners(rs, rng, chaos);
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const air = us.map(() => ({ vx: 0, vy: 0, w: 0, flying: false, landed: false, crash: false }));
  const rampStart = JUMP.runway - JUMP.rampLen;
  const now: LiveView = { frame: () => us.map((u) => [r2(u.x), r2(u.y), r2(u.rot), u.st]), extra: { length: 110 }, charge: chargeOf(us) };
  for (let k = 0, t = 0; t < JUMP_TIME && us.some((u) => u.doneT == null); k++, t += STEP) {
    yield now;
    us.forEach((u, i) => {
      if (u.doneT != null) return;
      const f = air[i];
      if (!f.flying) {
        const onRamp = u.x >= rampStart;
        const th = onRamp ? JUMP.angle : 0;
        u.load = slopeLoad(th);
        const boosting = pedal(u, hands[i], u.s.boost > 0 && u.e > 0);
        const a = (thrust(u, boosting, 1, Math.cos(th)) - u.s.mass * G * Math.sin(th) - u.s.rr * u.s.mass * G - u.s.drag * u.v * u.v) / u.s.mass;
        drainE(u, boosting);
        u.v = Math.max(u.gas ? 0.5 : 0, u.v + a * STEP);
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
      const boosting = pedal(u, hands[i], u.e > 0) && u.s.boostSlot === 'under';
      const lift = Math.min(7, u.s.lift * 0.04 * sp * sp) + (boosting ? 3 : 0);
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
  decoy: DecoyBot;
  r: Robot;
  /** Seconds left spinning on oil, and until the oil dropper and spike shooter are ready. */
  spun: number;
  oil: number;
  gun: number;
  /** Seconds until the mini-bot's next zap. */
  zap: number;
  boosting: boolean;
}
const BODY = 0.9;
/** Seconds to paddle back out of the moat. A robot that would sink sooner than this is lost. */
const SWIM = 3;
/** Longest each fight can last, in seconds. */
export const ARENA_TIME = { sumo: 30, icesumo: 30, battle: 45, moat: 45, mudbrawl: 45 } as const;
/** Mini-bot: first zap after `first` seconds, then one every `every`. */
export const MINIBOT = { first: 3, every: 1.5, range: 8, dmg: 10 };
/** The Sumo rings and the moat platform close in: [share lost by the end, seconds before it starts]. */
const SHRINK: Partial<Record<EventId, [number, number]>> = { sumo: [0.6, 8], icesumo: [0.6, 8], moat: [0.4, 8] };
/** Radius of an arena after t seconds, from its starting radius. */
export function ringAt(event: EventId, radius: number, t: number): number {
  const k = SHRINK[event];
  return k ? radius * (1 - k[0] * clamp((t - k[1]) / (ARENA_TIME[event as ArenaId] - k[1]), 0, 1)) : radius;
}
/**
 * Decoy: a little look-alike that drives itself. It heads for the spot `gap` metres from its robot towards the nearest rival
 * within `sees`, and only stops a hit when it is really in the way. A hit from another side gets through.
 */
export const DECOY = { hp: 90, speed: 6, gap: 2.1, sees: 7 };
/** Being wedged costs a decoy as much as the hardest hammer blow. */
const BIG_HIT = 30;
interface DecoyBot { x: number; y: number; /** Hit points. */ left: number }
/** Is the decoy between the robot at (x, y) and whoever is attacking from (ax, ay)? */
function inTheWay(d: DecoyBot, x: number, y: number, ax: number, ay: number): boolean {
  if (d.left <= 0) return false;
  const dx = d.x - x, dy = d.y - y, vx = ax - x, vy = ay - y, l = Math.hypot(dx, dy) * Math.hypot(vx, vy);
  return Math.hypot(dx, dy) < DECOY.gap + 1 && l > 0 && (dx * vx + dy * vy) / l > 0.4;
}
const chase = (d: DecoyBot, x: number, y: number, speed: number) => {
  const dx = x - d.x, dy = y - d.y, l = Math.hypot(dx, dy), k = Math.min(1, (speed * STEP) / (l || 1));
  d.x += dx * k;
  d.y += dy * k;
};
type ArenaId = 'sumo' | 'battle' | 'icesumo' | 'moat' | 'mudbrawl';
/** A driver's stick: where to go in arena coordinates (length 0..1 is the throttle), and whether boost is held. */
export interface Steer { x: number; y: number; boost: boolean }
/** Screen directions to arena directions: the TV draws depth up and to the right (KX, KY in Stadium.tsx), so "up" on the stick is not plain +y. */
export function stickToArena(right: number, up: number): { x: number; y: number } {
  const y = up / 0.5, x = right - 0.42 * y;
  const len = Math.hypot(x, y) || 1, want = Math.min(1, Math.hypot(right, up));
  return { x: (x / len) * want, y: (y / len) * want };
}
/** An event played live, for robots with a remote control. `steer[i]` (fights) or `hands[i]` (everything else) null leaves robot i on autopilot. */
export interface LiveRun { steer: (Steer | null)[]; hands: Hands; step: (seconds: number) => void; frame: () => number[][]; extra: () => Record<string, any>; charge: (i: number) => number; done: () => SimResult | null }
export function liveRun(event: Exclude<EventId, 'manual'>, rs: Robot[], seed: number, chaos = 1, opts: SimOpts = {}): LiveRun {
  const steer: (Steer | null)[] = rs.map(() => null), hands: Hands = rs.map(() => null);
  const run = isArena(event) ? arenaRun(event, rs, new Rng(seed), chaos, steer) : race(event, rs, new Rng(seed), chaos, opts, hands);
  let result: SimResult | null = null, view: LiveView = { frame: () => [], extra: {} };
  const next = () => {
    const r = run.next();
    if (r.done) result = r.value;
    else view = r.value;
  };
  next();
  return {
    steer, hands,
    step: (seconds) => { for (let left = seconds; left > 1e-6 && !result; left -= STEP) next(); },
    frame: () => (result ? result.frames[result.frames.length - 1] : view.frame()),
    extra: () => view.extra,
    charge: (i) => view.charge?.(i) ?? 1,
    done: () => result,
  };
}
/** Longest each event can last played live, in seconds. */
export function liveTime(event: EventId): number {
  if (event in ARENA_TIME) return ARENA_TIME[event as ArenaId];
  if (event in TIME_LIMIT) return TIME_LIMIT[event as LineId];
  if (event in COURSE_TIME) return COURSE_TIME[event as CourseId];
  if (event === 'potato') return POTATO.time + POTATO.cheer + 1;
  return event === 'hill' ? HILL_TIME : event === 'jump' ? JUMP_TIME : event === 'tug' ? 3 * (TUG_TIME + TUG_REST * SAMPLE * STEP) : RUMBLE.time;
}
/** The whole fight at once, everyone on autopilot. */
const arena = (event: ArenaId, rs: Robot[], rng: Rng, chaos: number) => finish(arenaRun(event, rs, rng, chaos));
/** The fight, one STEP at a time: yields before every step (and once before the first). */
function* arenaRun(event: ArenaId, rs: Robot[], rng: Rng, chaos: number, steer: (Steer | null)[] = []): Stepped {
  const n = rs.length;
  /** Sumo rules (pushed out = out) or brawl rules (damage, flips). */
  const sumo = event === 'sumo' || event === 'icesumo';
  /** Ice cuts every robot's grip; mud caps speed (terrain wheels less so) and soaks up momentum. */
  const grip = event === 'icesumo' ? 0.3 : 1;
  const mud = event === 'mudbrawl';
  const R = sumo ? 8 + n * 0.35 : 10 + n * 0.5;
  const T = ARENA_TIME[event];
  const bs: Bot[] = rs.map((r, i) => {
    const a = (i / n) * Math.PI * 2;
    const s = stats(r);
    return { s, x: Math.cos(a) * R * 0.62, y: Math.sin(a) * R * 0.62, vx: 0, vy: 0, h: a + Math.PI, e: s.energy, hp: s.hp, out: null, flipped: 0, swim: 0, cool: 0.5 + i * 0.07, form: 1 + rng.noise() * CHAOS[chaos] * 0.4, decoy: { x: Math.cos(a) * (R * 0.62 + DECOY.gap), y: Math.sin(a) * (R * 0.62 + DECOY.gap), left: s.decoy }, zap: MINIBOT.first, boosting: false, r, spun: 0, oil: OIL.first, gun: SPIKE_GUN.first };
  });
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const zaps: [number, number, number][] = [];
  const alive = () => bs.filter((b) => b.out == null);
  // Who each robot would rather chase when two rivals are about as close, so nobody's seat makes them the usual target.
  const taste = bs.map(() => bs.map(() => rng.next() * 0.5));
  /** Whether the robot's decoy is in the way of this attacker, and takes the whole hit. */
  const decoyed = (di: number, from: Bot, dmg: number) => {
    const d = bs[di];
    if (!inTheWay(d.decoy, d.x, d.y, from.x, from.y)) return false;
    d.decoy.left = Math.max(0, d.decoy.left - dmg);
    if (!d.decoy.left) notes.push([di, '%’s decoy took one hit too many.']);
    return true;
  };
  const hurt = (di: number, dmg: number) => {
    if (dmg >= POP) pop(di);
    bs[di].hp -= dmg * (bs[di].s.bumper ? 0.75 : 1);
  };
  const log: GadgetLog = { slicks: [], shots: [], pops: [] };
  const pop = (i: number) => {
    const b = bs[i];
    if (!b.s.balloon) return;
    b.r = popped(b.r);
    b.s = stats(b.r);
    log.pops.push([r2(t), i]);
    notes.push([i, '% lost its balloon with a bang.']);
  };
  /** One step of wheel and boost force along the robot's heading. */
  const drive = (b: Bot, throttle: number, boosting: boolean) => {
    const fwd = b.vx * Math.cos(b.h) + b.vy * Math.sin(b.h);
    const pow = powerOf(b.e, b.s);
    const wheel = Math.min(b.s.drive * b.form * pow * Math.max(0, 1 - fwd / Math.min(b.s.top, 9, mud ? 2 + 6 * b.s.rough + (b.s.plow ? 2 : 0) : 99)), b.s.mu * grip * b.s.mass * G);
    const F = wheel * throttle + (boosting ? b.s.boost : 0);
    b.boosting = boosting;
    b.e = charge(b.e, b.s, b.s.drain + (boosting ? b.s.boostDrain : 0));
    b.vx += (F / b.s.mass) * Math.cos(b.h) * STEP;
    b.vy += (F / b.s.mass) * Math.sin(b.h) * STEP;
  };
  const facing = (a: Bot, b: Bot) => Math.cos(Math.atan2(b.y - a.y, b.x - a.x) - a.h);
  const eliminate = (i: number, t: number, why: string) => {
    if (bs[i].out != null) return;
    bs[i].out = t;
    notes.push([i, why]);
  };
  const frame = () => bs.map((b) => [r2(b.x), r2(b.y), r2(b.h), b.out != null ? ST.out : b.swim > 0 ? ST.stuck : b.flipped > 0 ? ST.flipped : b.spun > 0 ? ST.spin : b.boosting ? ST.boost : ST.ok, Math.round(b.hp), ...(b.s.decoy ? [r2(b.decoy.x), r2(b.decoy.y), Math.ceil(b.decoy.left)] : [])]);
  const now: LiveView = { frame, charge: (i) => bs[i].e / bs[i].s.energy, extra: { radius: R, hp: bs.map((b) => b.s.hp), zaps, gadgets: log } };
  let t = 0;
  for (let k = 0; t < T && alive().length > 1; k++, t += STEP) {
    yield now;
    bs.forEach((b, i) => {
      b.boosting = false;
      if (b.out != null || b.swim > 0) return;
      if (b.flipped > 0) {
        // Stable robots can right themselves after a moment; the rest are stuck.
        if (b.s.repair || (!sumo && b.s.stability >= 1.05)) {
          b.flipped -= recover(b.s);
        }
        return;
      }
      if (b.spun > 0) {
        b.spun -= recover(b.s);
        b.h += 7 * STEP;
        return;
      }
      const hand = steer[i];
      if (hand) {
        // Driven from a phone: turns a little quicker than the autopilot, to make up for the round trip.
        const push = Math.min(1, Math.hypot(hand.x, hand.y));
        let off = 0;
        if (push > 0.15) {
          off = ((Math.atan2(hand.y, hand.x) - b.h + Math.PI * 5) % (Math.PI * 2)) - Math.PI;
          const turn = 4 * STEP;
          b.h += clamp(off, -turn, turn);
          off -= clamp(off, -turn, turn);
        }
        drive(b, push > 0.15 ? (Math.abs(off) < 1 ? push : push * 0.3) : 0, hand.boost && b.s.boost > 0 && b.e > 0);
        return;
      }
      const others = bs.filter((o) => o !== b && o.out == null && o.swim <= 0);
      if (!others.length) return;
      const far = (o: Bot) => Math.hypot(o.x - b.x, o.y - b.y) + taste[i][bs.indexOf(o)];
      const tgt = others.reduce((m, o) => (far(o) < far(m) ? o : m));
      const want = Math.atan2(tgt.y - b.y, tgt.x - b.x);
      let diff = ((want - b.h + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const turn = 2.6 * STEP;
      b.h += clamp(diff, -turn, turn);
      diff -= clamp(diff, -turn, turn);
      const d = Math.hypot(tgt.x - b.x, tgt.y - b.y);
      const boosting = b.s.boost > 0 && b.e > b.s.energy * 0.3 && d < 4 && Math.abs(diff) < 0.4;
      drive(b, Math.abs(diff) < 1 ? 1 : 0.3, boosting);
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
      const brake = (b.flipped > 0 ? 0.6 : b.spun > 0 ? 0.25 : b.s.mu) * grip * G * STEP;
      side = Math.sign(side) * Math.max(0, Math.abs(side) - brake);
      if (fwd < 0) fwd = Math.min(0, fwd + brake);
      fwd *= 1 - (mud ? 1.6 : 0.5) * STEP;
      b.vx = fwd * cos - side * sin;
      b.vy = fwd * sin + side * cos;
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
    }
    // Decoys scurry towards the nearest threat, or tag along behind.
    for (const b of bs) {
      if (b.decoy.left <= 0 || b.out != null) continue;
      let near: Bot | null = null, nd = DECOY.sees;
      for (const o of bs) {
        const d = Math.hypot(o.x - b.x, o.y - b.y);
        if (o !== b && o.out == null && o.swim <= 0 && d < nd) { near = o; nd = d; }
      }
      const at = near ? Math.atan2(near.y - b.y, near.x - b.x) : b.h + Math.PI;
      chase(b.decoy, b.x + Math.cos(at) * DECOY.gap, b.y + Math.sin(at) * DECOY.gap, DECOY.speed);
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
        const ima = 1 / (a.s.mass + a.s.planted),
          imc = 1 / (c.s.mass + c.s.planted);
        const over = BODY * 2 - d;
        a.x -= nx * over * (ima / (ima + imc));
        a.y -= ny * over * (ima / (ima + imc));
        c.x += nx * over * (imc / (ima + imc));
        c.y += ny * over * (imc / (ima + imc));
        if (closing <= 0) continue;
        const jimp = (1.3 * closing) / (ima + imc);
        // A plow blade facing the hit shoves harder.
        const plowA = a.s.plow && facing(a, c) > 0.6 ? 0.25 : 0,
          plowC = c.s.plow && facing(c, a) > 0.6 ? 0.25 : 0;
        a.vx -= jimp * (1 + plowC) * ima * nx;
        a.vy -= jimp * (1 + plowC) * ima * ny;
        c.vx += jimp * (1 + plowA) * imc * nx;
        c.vy += jimp * (1 + plowA) * imc * ny;
        if (closing < 1.2) continue;
        for (const [att, def, di] of [
          [a, c, j],
          [c, a, i],
        ] as [Bot, Bot, number][]) {
          if (def.flipped > 0) continue;
          const f = facing(att, def);
          const ram = sumo ? 0 : closing * (1 + (att.s.mass + att.s.planted) * 0.06) * (f > 0.6 ? 1.4 : 0.5);
          const blow = Math.max(ram, f > 0.7 ? BIG_HIT * Math.min(1, att.s.flip) : 0);
          if (blow > 0 && decoyed(di, att, blow)) continue;
          const side = facing(def, att), armored = def.s.armor.includes(side > 0.7 ? 'front' : side < -0.7 ? 'rear' : 'wheels');
          if (!sumo) hurt(di, ram * (armored ? 0.5 : 1));
          if (def.s.thorns && f > 0.6) {
            if (sumo) pop(bs.indexOf(att));
            else hurt(bs.indexOf(att), def.s.thorns);
          }
          if (att.s.flip > 0 && f > 0.7) {
            const p = att.s.flip * clamp(1.25 - def.s.stability, 0.05, 1) * Math.min(1, closing / 5) * (armored || def.s.armor.includes('under') ? 0.5 : 1);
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
      if (!sumo && decoyed(bs.indexOf(tgt), b, b.s.attack)) continue;
      const side = facing(tgt, b);
      const armored = tgt.s.armor.some((x) => x === 'topFront' || x === 'topRear' || (x === 'front' && side > 0.7) || (x === 'rear' && side < -0.7));
      const dmg = b.s.attack * (armored ? 0.5 : 1);
      if (!sumo) hurt(bs.indexOf(tgt), dmg);
      else pop(bs.indexOf(tgt));
      const ang = Math.atan2(tgt.y - b.y, tgt.x - b.x);
      const kick = (dmg * (sumo ? 0.5 : 0.25)) / tgt.s.mass;
      tgt.vx += Math.cos(ang) * kick * 4;
      tgt.vy += Math.sin(ang) * kick * 4;
    }
    // Mini-bots: a weak zap at the nearest rival in range.
    bs.forEach((b, i) => {
      if (!b.s.minibot || b.out != null || b.swim > 0) return;
      b.zap -= STEP;
      if (b.zap > 0) return;
      let best = -1, bd = MINIBOT.range;
      bs.forEach((o, j) => {
        const d = Math.hypot(o.x - b.x, o.y - b.y);
        if (j !== i && o.out == null && o.swim <= 0 && d < bd) { best = j; bd = d; }
      });
      if (best < 0) return;
      b.zap = MINIBOT.every;
      const o = bs[best];
      zaps.push([r2(t), i, best]);
      if (!sumo) { if (!decoyed(best, b, MINIBOT.dmg)) hurt(best, MINIBOT.dmg); }
      else {
        const ang = Math.atan2(o.y - b.y, o.x - b.x);
        pop(best);
        o.vx += Math.cos(ang) * 1.2;
        o.vy += Math.sin(ang) * 1.2;
      }
    });
    // Oil, spikes and repairs.
    bs.forEach((b, i) => {
      if (b.out != null || b.swim > 0) return;
      if (b.s.repair && !sumo) b.hp = Math.min(b.s.hp, b.hp + REPAIR.hp * STEP);
      b.oil -= STEP;
      b.gun -= STEP;
      if (b.flipped > 0 || b.spun > 0) return;
      const rivals = bs.map((o, j) => ({ o, j, d: Math.hypot(o.x - b.x, o.y - b.y) })).filter(({ o, j }) => j !== i && o.out == null && o.swim <= 0);
      // It drips out of the back, so somebody has to be there.
      if (b.s.oil && b.oil <= 0 && rivals.some(({ o, d }) => d < 6 && facing(b, o) < 0)) {
        b.oil = OIL.every;
        log.slicks.push({ t: r2(t), x: r2(b.x - Math.cos(b.h) * 1.6), y: r2(b.y - Math.sin(b.h) * 1.6), by: i });
      }
      if (b.s.spikeGun && b.gun <= 0) {
        const at = rivals.filter(({ o, d }) => d < SPIKE_GUN.range && facing(b, o) > 0.9).sort((x, y) => x.d - y.d)[0];
        if (at) {
          b.gun = SPIKE_GUN.every / 3;
          log.shots.push([r2(t), i, at.j]);
          if (sumo) {
            pop(at.j);
            at.o.vx += Math.cos(b.h) * 1.2;
            at.o.vy += Math.sin(b.h) * 1.2;
          } else if (!decoyed(at.j, b, SPIKE_GUN.dmg)) hurt(at.j, SPIKE_GUN.dmg);
        }
      }
      const slick = log.slicks.find((q) => !q.on && q.by !== i && Math.hypot(q.x - b.x, q.y - b.y) < 1.2);
      if (slick) {
        slick.on = [i, r2(t)];
        b.spun = OIL.spin;
        notes.push([i, '% found the oil slick.']);
      }
    });
    // Eliminations.
    const edge = ringAt(event, R, t);
    bs.forEach((b, i) => {
      if (b.out != null) return;
      const r = Math.hypot(b.x, b.y);
      if (sumo) {
        if (r > edge) eliminate(i, t, event === 'icesumo' ? '% slid right off the ice.' : '% got shoved out of the ring.');
      } else if (event === 'moat') {
        // No walls: off the edge is the moat. Floaters, and anything that sinks slowly enough, swim back after a few seconds (and a soaking); the rest are lost.
        if (b.swim > 0) {
          b.swim -= STEP;
          if (b.swim <= 0) {
            b.x = (b.x / r) * (edge - 1.5);
            b.y = (b.y / r) * (edge - 1.5);
          }
        } else if (r > edge) {
          if (b.s.buoy < b.s.mass && SINK_DEPTH / sinkRate(b.s.buoy / b.s.mass) < SWIM) eliminate(i, t, '% fell in the moat and sank.');
          else {
            b.swim = SWIM;
            b.hp -= 15;
            b.flipped = 0;
            b.x = (b.x / r) * (edge + 1.2);
            b.y = (b.y / r) * (edge + 1.2);
            notes.push([i, '% fell in the moat, floated, and climbed back out.']);
          }
        }
        if (b.out == null && b.hp <= 0) eliminate(i, t, '% was smashed to scrap.');
        else if (b.out == null && b.flipped > 0 && b.s.stability < 1.05 && !b.s.repair) eliminate(i, t, "% is stuck on its back and can't get up.");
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
        else if (b.flipped > 0 && b.s.stability < 1.05 && !b.s.repair) eliminate(i, t, "% is stuck on its back and can't get up.");
      }
    });
    if (k % SAMPLE === 0) frames.push(frame());
  }
  frames.push(frame());
  const value = bs.map((b) => (b.out != null ? b.out : sumo ? 1000 + (R - Math.hypot(b.x, b.y)) - (b.flipped > 0 ? 50 : 0) : 1000 + b.hp));
  const label = bs.map((b) => (b.out != null ? `out at ${b.out.toFixed(1)} s` : sumo ? 'still in the ring' : `survived (${Math.max(0, Math.round(b.hp))} hp)`));
  return { event, dt: STEP * SAMPLE, frames, value, label, notes, extra: now.extra };
}

// ---------- tug of war: three Swiss rounds, all matches at once ----------
/** A match that ends with the rope this close to the middle (of 4 to the mud) is a tie: half a win each. */
export const TUG_TIE = 0.5;
const TUG_TIME = 12, TUG_REST = 4;
function* tug(rs: Robot[], rng: Rng, chaos: number, hands: Hands = []): Stepped {
  const n = rs.length;
  const ss = rs.map(stats);
  const form = rs.map(() => 1 + rng.noise() * CHAOS[chaos] * 0.4);
  const wins = Array(n).fill(0),
    margin = Array(n).fill(0),
    played = Array(n).fill(0);
  // Win rate over the matches actually pulled, so sitting a round out neither helps nor hurts.
  const rate = (i: number) => wins[i] / Math.max(1, played[i]);
  const met = new Set<string>();
  const rounds: { pairs: [number, number][]; bye: number | null; winners: number[]; over: boolean }[] = [];
  const frames: number[][][] = [];
  const roundAt: number[] = [];
  const notes: [number, string][] = [];
  const order = rng.shuffle(Array.from({ length: n }, (_, i) => i));
  let shot: number[][] = Array.from({ length: n }, () => [0, -1, 0, ST.ok, 0]), left = ss.map((s) => s.energy);
  const now: LiveView = { frame: () => shot, extra: { rounds, length: 100 }, charge: (i) => left[i] / ss[i].energy };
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
    const winners: number[] = [];
    rounds.push({ pairs, bye, winners, over: false });
    const e = ss.map((s) => s.energy);
    left = e;
    const going = (i: number) => hands[i]?.go ?? true;
    const boosts = (i: number, t: number) => ss[i].boost > 0 && (hands[i] ? hands[i]!.boost && e[i] > 0 : e[i] > ss[i].energy * 0.35 && t > 1);
    const pull = (i: number, boosting: boolean) => {
      const s = ss[i];
      const pow = powerOf(e[i], s);
      // Pulling hard lifts the front: unstable robots lose some grip.
      const grip = s.mu * s.mass * G * clamp(0.75 + 0.25 * s.stability, 0.6, 1.1);
      return (going(i) ? Math.min(s.drive * form[i] * pow, grip) : 0) + (boosting ? s.boost * 0.6 : 0);
    };
    for (let k = 0, t = 0; t < TUG_TIME && st.some((m) => !m.done); k++, t += STEP) {
      pairs.forEach(([a, b], m) => {
        const M = st[m];
        if (M.done) return;
        const ba = boosts(a, t);
        const bb = boosts(b, t);
        const net = pull(a, ba) - pull(b, bb);
        e[a] = charge(e[a], ss[a], ss[a].drain * (going(a) ? 1 : 0.25) + (ba ? ss[a].boostDrain : 0));
        e[b] = charge(e[b], ss[b], ss[b].drain * (going(b) ? 1 : 0.25) + (bb ? ss[b].boostDrain : 0));
        M.v = (M.v + (net / (ss[a].mass + ss[b].mass)) * STEP) * (1 - 1.5 * STEP);
        M.p += M.v * STEP;
        if (Math.abs(M.p) >= 4) M.done = true;
      });
      const f: number[][] = Array.from({ length: n }, () => [0, -1, 0, ST.ok, rd]);
      pairs.forEach(([a, b], m) => {
        f[a] = [r2(st[m].p), m, 0, ST.ok, rd];
        f[b] = [r2(-st[m].p), m, 0, ST.ok, rd];
      });
      shot = f;
      if (k % SAMPLE === 0) {
        frames.push(f);
        roundAt.push(rd);
      }
      yield now;
    }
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
    rounds[rd].over = true;
    // A short pause frame between rounds.
    for (let z = 0; z < TUG_REST * SAMPLE; z++) {
      yield now;
      if (z % SAMPLE) continue;
      frames.push(frames[frames.length - 1]);
      roundAt.push(rd);
    }
  }
  const value = wins.map((_, i) => rate(i) * 300 + margin[i]);
  const label = wins.map((w, i) => `${w} win${w === 1 ? '' : 's'}${played[i] < 3 ? ` of ${played[i]}` : ''}`);
  return { event: 'tug', dt: STEP * SAMPLE, frames, value, label, notes, extra: { rounds, roundAt } };
}
// ---------- Rumble Run: one shared lane, weapons on ----------
export const RUMBLE = { length: 160, time: 50, rough: [55, 105] as [number, number], width: 1.5, funnel: 45, damage: 4 };
/** Half the width of the line-up: room for everyone side by side, so nobody starts in front. */
export const rumbleLine = (n: number) => clamp(0.64 * (n - 1), RUMBLE.width, 5);
/** Half the width of the lane x metres in: the wide start line narrows into one lane. */
export const rumbleWidth = (x: number, n: number) => RUMBLE.width + (rumbleLine(n) - RUMBLE.width) * (1 - clamp(x / RUMBLE.funnel, 0, 1));
function* rumble(rs: Robot[], rng: Rng, chaos: number, hands: Hands = []): Stepped {
  const us = runners(rs, rng, chaos);
  const n = rs.length;
  const L = RUMBLE.length;
  const hammer = rs.map((r) => partsOf(r).includes('hammer'));
  const spikes = rs.map((r) => amt(r, 'spikes'));
  // Side by side on a wide line, in random order.
  const lat: number[] = rng.shuffle(us.map((_, i) => (n < 2 ? 0 : rumbleLine(n) * ((2 * i) / (n - 1) - 1))));
  const hp = us.map((u) => u.s.hp);
  // Trouble in the lane comes from behind, so decoys drive just behind their robot (y is sideways).
  const decoy: DecoyBot[] = us.map((u, i) => ({ x: -DECOY.gap, y: lat[i], left: u.s.decoy }));
  const cool = us.map((_, i) => 0.8 + i * 0.05), fcool = us.map(() => 0), zap = us.map(() => MINIBOT.first);
  const frames: number[][][] = [];
  const notes: [number, string][] = [];
  const zaps: [number, number, number][] = [];
  const noted = us.map(() => new Set<string>());
  const note = (i: number, key: string, text: string) => {
    if (noted[i].has(key)) return;
    noted[i].add(key);
    notes.push([i, text]);
  };
  const live = (u: Runner) => u.doneT == null && u.st !== ST.out;
  const decoyed = (j: number, from: number, dmg: number) => {
    if (us[from].x > us[j].x || decoy[j].left <= 0 || Math.abs(decoy[j].y - lat[from]) > 0.7) return false;
    decoy[j].left = Math.max(0, decoy[j].left - dmg);
    note(j, 'decoy', '%’s decoy got in the way of a hit.');
    return true;
  };
  const toys = gadgets(us, notes, (i, k) => i !== k && live(us[k]), () => true, (from, to) => {
    if (decoyed(to, from, SPIKE_GUN.dmg)) return true;
    hurt(to, SPIKE_GUN.dmg / 2); // everything in Rumble Run hits harder already
    return false;
  });
  const hurt = (j: number, dmg: number) => {
    if (dmg >= POP) toys.pop(j, t);
    hp[j] -= dmg * RUMBLE.damage * (us[j].s.bumper ? 0.75 : 1);
  };
  /** The nearest robot just ahead in roughly the same line. */
  const aheadOf = (i: number, reach: number, side: number) => {
    let best = -1, bd = reach;
    us.forEach((o, j) => {
      const d = o.x - us[i].x;
      if (j !== i && live(o) && d > 0 && d < bd && Math.abs(lat[j] - lat[i]) < side) { best = j; bd = d; }
    });
    return best;
  };
  let t = 0;
  const extra = { length: L, shared: true, line: rumbleLine(n), hp: us.map((u) => u.s.hp), rough: RUMBLE.rough, zaps, gadgets: toys.log };
  const frame = () => us.map((u, i) => [r2(u.x), 0, 0, u.st, Math.round(hp[i]), r2(lat[i]), ...(u.s.decoy ? [r2(decoy[i].x), r2(decoy[i].y), Math.ceil(decoy[i].left)] : [])]);
  const now: LiveView = { frame, extra, charge: chargeOf(us) };
  const turns = us.map((_, i) => i);
  for (let k = 0; t < RUMBLE.time && us.some(live); k++, t += STEP) {
    yield now;
    // A fresh order every step: whoever moves first gets in front of the others, so no seat may always go first.
    rng.shuffle(turns).forEach((i) => {
      const u = us[i];
      if (!live(u)) return;
      if (u.wait > 0) {
        u.wait -= recover(u.s);
        u.v = Math.max(0, u.v - 10 * STEP);
        u.x += u.v * STEP;
        if (u.wait <= 0) u.st = ST.ok;
        return;
      }
      const rough = u.x >= RUMBLE.rough[0] && u.x < RUMBLE.rough[1];
      const boosting = pedal(u, hands[i], u.s.boost > 0 && u.e > u.s.energy * 0.4 && !rough);
      const a = (thrust(u, boosting) - u.s.rr * u.s.mass * G - u.s.drag * u.v * u.v) / u.s.mass;
      drainE(u, boosting);
      u.v = Math.max(0, u.v + a * STEP);
      if (rough) u.v = Math.min(u.v, 3 + 9 * u.s.rough);
      grapple(us, i, notes);
      if (u.s.repair) hp[i] = Math.min(u.s.hp, hp[i] + REPAIR.hp * STEP);
      if (toys.step(i, t)) return;
      // Weapons on whoever is just ahead.
      cool[i] -= STEP;
      fcool[i] -= STEP;
      const tgt = aheadOf(i, 2.5, 1.2);
      if (tgt >= 0) {
        const o = us[tgt];
        if (hammer[i] && cool[i] <= 0) {
          cool[i] = 1.1;
          if (!decoyed(tgt, i, u.s.attack)) {
            hurt(tgt, u.s.attack * (o.s.armor.some((x) => x !== 'front' && x !== 'under') ? 0.5 : 1));
            if (o.wait <= 0) { o.v *= 0.4; o.wait = 0.8; o.st = ST.stuck; }
          }
          note(i, 'hammer', '% hammered the robot in front.');
        }
        if (u.s.flip > 0 && fcool[i] <= 0 && o.x - u.x < 1.5 && u.v > o.v + 1) {
          fcool[i] = 2;
          const p = u.s.flip * clamp(1.25 - o.s.stability, 0.05, 1) * Math.min(1, (u.v - o.v) / 4) * (o.s.armor.some((x) => x === 'rear' || x === 'under') ? 0.5 : 1);
          if (chaos === 0 ? p > 0.3 : rng.chance(p)) {
            if (!decoyed(tgt, i, BIG_HIT)) { o.st = ST.flipped; o.wait = 2; o.v = 0; note(tgt, 'flip', '% got flipped mid-race.'); }
          }
        }
      }
      // Blocked: ram the robot in front, then steer around it.
      const blk = aheadOf(i, 1.9, 1.0);
      if (blk >= 0) {
        const o = us[blk];
        const closing = u.v - o.v;
        if (closing > 1.5) {
          const ram = closing * (1 + (u.s.mass + u.s.planted) * 0.06) * (1 + 0.5 * spikes[i]) * (u.s.plow ? 1.25 : 1);
          if (!decoyed(blk, i, ram)) hurt(blk, ram * (o.s.armor.includes('rear') ? 0.5 : 1));
          if (o.s.thorns) { hurt(i, o.s.thorns / RUMBLE.damage); note(i, 'thorns', '% rammed a robot covered in spikes.'); }
          o.v += closing * 0.3 * (u.s.plow ? 1.25 : 1);
        }
        if (u.v > o.v) u.v = o.v;
        const dir = Math.abs(lat[blk]) > rumbleWidth(u.x, n) - 0.5 ? -Math.sign(lat[blk]) : lat[i] >= lat[blk] ? 1 : -1;
        lat[i] += dir * 2.2 * STEP;
      }
      lat[i] = clamp(lat[i], -rumbleWidth(u.x, n), rumbleWidth(u.x, n));
      u.st = boosting ? ST.boost : ST.ok;
      u.x += u.v * STEP;
      if (u.x >= L) {
        u.x = L;
        u.doneT = t;
        u.st = ST.done;
      }
    });
    // Mini-bots zap anyone within reach, front or back.
    us.forEach((u, i) => {
      if (!u.s.minibot || !live(u)) return;
      zap[i] -= STEP;
      if (zap[i] > 0) return;
      let best = -1, bd = 10;
      us.forEach((o, j) => {
        const d = Math.abs(o.x - u.x);
        if (j !== i && live(o) && d < bd) { best = j; bd = d; }
      });
      if (best < 0) return;
      zap[i] = MINIBOT.every;
      zaps.push([r2(t), i, best]);
      if (!decoyed(best, i, MINIBOT.dmg)) hurt(best, MINIBOT.dmg);
    });
    // Decoys slide across to whoever is closest behind.
    us.forEach((u, i) => {
      if (!live(u) || decoy[i].left <= 0) return;
      let near = -1, nd = DECOY.sees;
      us.forEach((o, j) => { const d = u.x - o.x; if (j !== i && live(o) && d >= 0 && d < nd) { near = j; nd = d; } });
      decoy[i].x = u.x - DECOY.gap;
      const to = near < 0 ? lat[i] : clamp(lat[near], lat[i] - 1.2, lat[i] + 1.2);
      decoy[i].y += clamp(to - decoy[i].y, -DECOY.speed * 0.5 * STEP, DECOY.speed * 0.5 * STEP);
    });
    us.forEach((u, i) => {
      if (live(u) && hp[i] <= 0) {
        u.st = ST.out;
        u.v = 0;
        note(i, 'wreck', '% was wrecked before the line.');
      }
    });
    if (k % SAMPLE === 0) frames.push(frame());
  }
  frames.push(frame());
  const value = us.map((u) => (u.doneT != null ? 1000 - u.doneT : u.x));
  const label = us.map((u) => (u.doneT != null ? `${u.doneT.toFixed(2)} s` : u.st === ST.out ? `wrecked at ${u.x.toFixed(1)} m` : `${u.x.toFixed(1)} m`));
  return { event: 'rumble', dt: STEP * SAMPLE, frames, value, label, notes, extra };
}

// ---------- Manual Mode: played live from the phones ----------
export type ManualMove = 'jump' | 'duck';
export interface ManualObstacle { x: number; kind: 'log' | 'bar' }
export interface ManualBot {
  x: number;
  y: number;
  vy: number;
  v: number;
  top: number;
  jumpV: number;
  /** Seconds left stunned after a hit, and how long a hit stuns this robot. */
  stun: number;
  stunFor: number;
  /** Seconds left ducking. */
  duck: number;
  hits: number;
  doneT: number | null;
  /** Autopilot: the obstacle it last decided on, and whether it gets it right. */
  plan: number;
  planOk: boolean;
}
export interface ManualState { t: number; obs: ManualObstacle[]; bots: ManualBot[]; over: boolean }
export const MANUAL = { length: 200, time: 32, gravity: 20, duck: 0.7, logH: 0.5, autoSkill: 0.85 };
export function manualStart(rs: Robot[], seed: number): ManualState {
  const rng = new Rng(seed);
  const obs: ManualObstacle[] = [];
  for (let x = 18; x < MANUAL.length - 10; x += 10 + rng.next() * 7) obs.push({ x: r2(x), kind: rng.next() < 0.5 ? 'log' : 'bar' });
  const bots = rs.map((r): ManualBot => {
    const s = stats(r);
    const tough = s.armor.includes('front') || s.bumper;
    return { x: 0, y: 0, vy: 0, v: 0, top: clamp(s.top * 0.55, 6, 12), jumpV: 7 + s.lift * 2, stun: 0, stunFor: tough ? 0.48 : 0.8, duck: 0, hits: 0, doneT: null, plan: -1, planOk: true };
  });
  return { t: 0, obs, bots, over: false };
}
/** Advance the live race by `dt` seconds. `act[i]` is a button press from robot i since the last step. */
export function manualStep(S: ManualState, dt: number, act: (ManualMove | null | undefined)[]) {
  S.bots.forEach((b, i) => {
    const m = act[i];
    if (m === 'jump' && b.y <= 0 && b.doneT == null) b.vy = b.jumpV;
    if (m === 'duck' && b.y <= 0 && b.doneT == null) b.duck = MANUAL.duck;
  });
  const sub = 0.025;
  for (let left = dt; left > 1e-6 && !S.over; left -= sub) {
    const h = Math.min(sub, left);
    S.t += h;
    for (const b of S.bots) {
      if (b.doneT != null) continue;
      if (b.stun > 0) b.stun -= h;
      else b.v = Math.min(b.top, b.v + 6 * h);
      b.duck = Math.max(0, b.duck - h);
      if (b.y > 0 || b.vy > 0) {
        b.vy -= MANUAL.gravity * h;
        b.y = Math.max(0, b.y + b.vy * h);
        if (b.y === 0) b.vy = 0;
      }
      const px = b.x;
      b.x += b.v * h;
      for (const o of S.obs) {
        if (!(px < o.x && b.x >= o.x)) continue;
        const hit = o.kind === 'log' ? b.y < MANUAL.logH : b.duck <= 0 || b.y > 0.2;
        if (hit) {
          b.v *= 0.3;
          b.stun = b.stunFor;
          b.hits++;
        }
      }
      if (b.x >= MANUAL.length) {
        b.x = MANUAL.length;
        b.doneT = r2(S.t);
      }
    }
    if (S.t >= MANUAL.time || S.bots.every((b) => b.doneT != null)) S.over = true;
  }
}
/** What a computer driver presses now: it reads each obstacle once and gets it right MANUAL.autoSkill of the time. */
export function manualAutoMove(S: ManualState, i: number, rng: Rng): ManualMove | null {
  const b = S.bots[i];
  if (b.doneT != null || b.y > 0 || b.duck > 0) return null;
  const k = S.obs.findIndex((o) => o.x > b.x);
  if (k < 0) return null;
  const o = S.obs[k];
  const d = o.x - b.x;
  if (d > Math.max(1.5, b.v * (o.kind === 'log' ? 0.32 : 0.45))) return null;
  if (b.plan !== k) {
    b.plan = k;
    b.planOk = rng.next() < MANUAL.autoSkill;
  }
  if (!b.planOk) return null;
  return o.kind === 'log' ? 'jump' : 'duck';
}
export function manualResult(S: ManualState): SimResult {
  const value = S.bots.map((b) => (b.doneT != null ? 1000 - b.doneT : b.x));
  const label = S.bots.map((b) => (b.doneT != null ? `${b.doneT.toFixed(2)} s` : `${b.x.toFixed(1)} m`) + (b.hits ? `, ${b.hits} hit${b.hits > 1 ? 's' : ''}` : ''));
  const notes: [number, string][] = [];
  const clean = S.bots.findIndex((b) => b.hits === 0 && b.doneT != null);
  if (clean >= 0) notes.push([clean, '% cleared every obstacle.']);
  const worst = S.bots.reduce((w, b, i) => (b.hits > (S.bots[w]?.hits ?? -1) ? i : w), 0);
  if (S.bots[worst]?.hits >= 4) notes.push([worst, `% hit ${S.bots[worst].hits} obstacles. Ouch.`]);
  const fr = () => S.bots.map((b) => [r2(b.x), r2(b.y), 0, b.doneT != null ? ST.done : b.stun > 0 ? ST.stuck : b.y > 0 ? ST.air : ST.ok]);
  return { event: 'manual', dt: 0.1, frames: [fr()], value, label, notes, extra: { length: MANUAL.length, obs: S.obs } };
}
/** Manual Mode with every robot on autopilot (for bots' planning and tests). */
function manualAuto(rs: Robot[], rng: Rng): SimResult {
  const S = manualStart(rs, Math.floor(rng.next() * 1e9));
  const frames: number[][][] = [];
  while (!S.over) {
    manualStep(S, 0.1, S.bots.map((_, i) => manualAutoMove(S, i, rng)));
    frames.push(S.bots.map((b) => [r2(b.x), r2(b.y), 0, b.doneT != null ? ST.done : b.stun > 0 ? ST.stuck : b.y > 0 ? ST.air : ST.ok]));
  }
  return { ...manualResult(S), frames };
}

/** For tuning: metres covered on one Hot Potato surface in `secs` from a standing start. */
export function surfaceTrial(g: Omit<HotSurface, 'at'>, r: Robot, secs: number, seed: number): number {
  const run = course('potato', [r, {}], new Rng(seed), 1, undefined, { fuse: secs + 1, surfaces: [{ ...g, at: 0, from: 0 }] });
  for (let t = 0; ; t += STEP) {
    const n = run.next();
    if (n.done) return 0;
    if (t >= secs) return n.value.frame()[0][0];
  }
}
