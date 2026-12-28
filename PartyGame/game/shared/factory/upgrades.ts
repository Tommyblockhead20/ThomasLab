// Next day mode: the night shop. A crew earns gears each night and spends them together on upgrades from three shelves. What they own
// stays for the rest of the match and shows on their floor (src/games/factory/decor.ts), and many upgrades feed each other: doubled
// parts want a shop window to sell the spares, an express bell wants late cover, a chute wants a second driver.
import { Rng } from '../rng';
import { alone, machinesFor, parts, recipes, sets, type Floor, type Machine, type Product } from './sim';

export type Shelf = 'tools' | 'crew' | 'shop';
export const SHELVES: Record<Shelf, string> = { tools: 'Machines', crew: 'Floor', shop: 'Shop front' };
export interface Upgrade { shelf: Shelf; cost: number; title: string; text: string; /** Only offered once the crew owns this (a prefix like "turbo" will do). */ needs?: string }

const PLAIN: Record<string, Upgrade> = {
  double: { shelf: 'tools', cost: 3, title: 'Twin tooling', text: 'Every job makes two parts, if the machine has room.', needs: 'turbo' },
  hopper: { shelf: 'tools', cost: 1, title: 'Deep trays', text: 'Machines hold 3 things instead of 2.' },
  shoes: { shelf: 'crew', cost: 2, title: 'Running shoes', text: 'Your crew walks 20% faster.' },
  skates: { shelf: 'crew', cost: 2, title: 'Roller skates', text: 'Your crew is 45% faster than on foot.', needs: 'shoes' },
  twin: { shelf: 'crew', cost: 1, title: 'Second driver', text: 'Both belts assemble instantly.' },
  chute: { shelf: 'crew', cost: 3, title: 'Dock chute', text: 'Finished toys with an order ship themselves.', needs: 'twin' },
  jigs: { shelf: 'crew', cost: 3, title: 'Simple jigs', text: 'Every tool job is down to one step.' },
  patience: { shelf: 'shop', cost: 1, title: 'Loyal customers', text: 'Orders wait 30 seconds longer.' },
  wrap: { shelf: 'shop', cost: 3, title: 'Gift wrap', text: 'The ★ oldest order pays +2 more.' },
  brand: { shelf: 'shop', cost: 3, title: 'Neon sign', text: 'Your toy line pays another +3.', needs: 'line' },
  bell: { shelf: 'shop', cost: 3, title: 'Express bell', text: 'Quick deliveries pay +2, but customers leave 30 seconds sooner.' },
  cover: { shelf: 'shop', cost: 1, title: 'Late cover', text: 'Expired orders cost nothing.' },
  window: { shelf: 'shop', cost: 2, title: 'Shop window', text: 'Toys nobody ordered still sell, for 1 a part.' },
};
export function perkInfo(key: string): Upgrade {
  const [kind, arg] = key.split(':');
  if (kind === 'line') return { shelf: 'shop', cost: 2, title: recipes[arg as Product].label + ' line', text: 'Ordered twice as often and pays +3.' };
  if (kind === 'turbo') return { shelf: 'tools', cost: 1, title: 'Turbo ' + arg, text: 'Parts come out of the ' + arg + ' instantly.' };
  if (kind === 'feed')
    return { shelf: 'tools', cost: 3, title: arg + ' feeder', text: Object.values(parts).find((p) => p.machine === arg)!.source + ' loads itself into the ' + arg + '.' };
  return PLAIN[key];
}
export const hasPerk = (f: Pick<Floor, 'perks'>, key: string) => f.perks?.includes(key) ?? false;
/** Everything a crew has, its toy line first. */
export const ownedPerks = (f: Pick<Floor, 'perks' | 'line'>) => [...(f.line ? ['line:' + f.line] : []), ...f.perks];
/** The next step of something this crew has. */
const follows = (f: Floor, needs: string) => ownedPerks(f).some((k) => k === needs || k.startsWith(needs + ':'));
/** Nothing takes any time to make in a one-person workshop, so there is nothing for these to speed up. */
const pointless = (f: Floor, key: string) => alone(f) && (key === 'twin' || key.startsWith('turbo'));
const ready = (f: Floor, key: string) => {
  const { needs } = perkInfo(key);
  return !needs || pointless(f, needs) || follows(f, needs);
};
/** A machine's spots, a crew's speed and how simple its tools are all depend on what it has bought. */
export const machineSpots = (f: Pick<Floor, 'perks'>) => (hasPerk(f, 'hopper') ? 3 : 2);
/** Steps in a tool job: three, or two in the first workshop, or just one with simple jigs. */
export const toolSteps = (f: Pick<Floor, 'perks' | 'set'>) => (hasPerk(f, 'jigs') ? 1 : f.set === 0 ? 2 : 3);

/** Tonight's shelves for a crew: two upgrades on each. `day` is tomorrow's workshop. */
export function perkOffers(f: Floor, day: number, seed: number): string[] {
  const rng = new Rng(seed), tools = machinesFor(day) as Machine[], owned = ownedPerks(f);
  const all = [
    ...tools.flatMap((m) => ['turbo:' + m, 'feed:' + m]),
    ...sets[day].toys.map((t) => 'line:' + t),
    ...Object.keys(PLAIN),
  ].filter((k) => !owned.includes(k) && !pointless(f, k) && ready(f, k));
  return (Object.keys(SHELVES) as Shelf[]).flatMap((shelf) => {
    const pool = rng.shuffle(all.filter((k) => perkInfo(k).shelf === shelf));
    // The next step of something they already have comes first, so a plan started tonight can be finished.
    const next = pool.filter((k) => follows(f, perkInfo(k).needs ?? '-')), picks = next.slice(0, 1);
    for (const k of pool) {
      if (picks.length >= 2) break;
      // Two of a kind on one shelf (two toy lines, two turbos) is not much of a choice.
      const same = picks.some((p) => p.split(':')[0] === k.split(':')[0]);
      if (!picks.includes(k) && (!same || pool.every((o) => picks.includes(o) || o.split(':')[0] === k.split(':')[0]))) picks.push(k);
    }
    return picks;
  });
}
/** Gears a crew is paid tonight, and why. */
export function wages(clean: boolean, behind: boolean) {
  return [
    { why: 'Night shift', gears: 4 },
    ...(clean ? [{ why: 'No late orders', gears: 1 }] : []),
    ...(behind ? [{ why: 'Catching up', gears: 1 }] : []),
  ];
}
/** Takes tonight's purchase and pays for it. Returns what a refund has to put back, or null if they can't have it. */
export function buyPerk(f: Floor, key: string): { key: string; line?: Product } | null {
  const { cost } = perkInfo(key);
  if (ownedPerks(f).includes(key) || !ready(f, key) || cost > f.gears) return null;
  const receipt = { key, line: f.line };
  f.gears -= cost;
  if (key.startsWith('line:')) f.line = key.slice(5) as Product;
  else f.perks.push(key);
  f.version++;
  return receipt;
}
export function refundPerk(f: Floor, receipt: { key: string; line?: Product }) {
  f.gears += perkInfo(receipt.key).cost;
  if (receipt.key.startsWith('line:')) f.line = receipt.line;
  else f.perks = f.perks.filter((k) => k !== receipt.key);
  f.version++;
}
/** Does this crew still meet what it bought? (A refund can take the ground from under a second purchase.) */
export const stillReady = ready;
