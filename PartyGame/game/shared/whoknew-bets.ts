// Who Knew?'s final bets: everyone guesses a number, then puts chips on whichever guess they trust. The closest guess that
// isn't too high wins, and the further it was from the middle, the more it pays.

export interface Slot {
  /** What the slot stands for, or null for "all of them are too high". */
  value: number | null;
  /** Whose guess it is. */
  by: string[];
  /** A winning free chip is worth this many times itself. Points of your own are always double or nothing. */
  pays: number;
}
export interface Bet { /** Slot for the free chip. */ free: number | null; /** Slot for their own points. */ own: number | null; stake: number }
export interface Settled { win: number; deltas: Record<string, number> }

/** More guesses than this and the closest ones share a slot, or the board can't be read. */
export const MAX_SLOTS = 8;
/** Per bet: the free chip everyone gets, and the share of their score they may put up as well. */
export const BETS = [{ free: 75, share: 0 }, { free: 100, share: 0.2 }, { free: 125, share: 1 / 3 }];
/** For whoever's guess wins, on top of any bets. */
export const AUTHOR_BONUS = 100;
/** The best odds there are. Higher ones let a single lucky chip outweigh the whole game before it. */
const TOP_ODDS = 4;
export const stakeLimit = (score: number, share: number) => Math.max(0, Math.floor((score * share) / 10) * 10);

/** Slots from low to high, under "all too high". The middle pays double, and it goes up from there. */
export function makeSlots(guesses: [id: string, value: number][]): Slot[] {
  const map = new Map<number, string[]>();
  for (const [id, v] of guesses) map.set(v, [...(map.get(v) ?? []), id]);
  let list = [...map].sort((a, b) => a[0] - b[0]).map(([value, by]) => ({ value, by }));
  while (list.length > MAX_SLOTS) {
    // The two nearest neighbours, for their size, become one at the lower value.
    let at = 0, least = Infinity;
    for (let i = 0; i + 1 < list.length; i++) { const gap = (list[i + 1].value - list[i].value) / Math.max(1, Math.abs(list[i + 1].value)); if (gap < least) { least = gap; at = i; } }
    list = [...list.slice(0, at), { value: list[at].value, by: [...list[at].by, ...list[at + 1].by] }, ...list.slice(at + 2)];
  }
  const mid = (list.length - 1) / 2;
  return [{ value: null, by: [], pays: TOP_ODDS }, ...list.map((s, i) => ({ ...s, pays: Math.min(TOP_ODDS, 2 + Math.ceil(Math.abs(i - mid))) }))];
}
/** The slot that wins: the highest one that isn't over. */
export function winningSlot(slots: Slot[], answer: number): number {
  let win = 0;
  slots.forEach((s, i) => { if (s.value !== null && s.value <= answer) win = i; });
  return win;
}
/** Winning free chips pay the odds. Points put up are doubled or lost: at the odds, one bet could outweigh the whole game. */
export function settle(slots: Slot[], answer: number, bets: Map<string, Bet>, free: number): Settled {
  const win = winningSlot(slots, answer), deltas: Record<string, number> = {};
  const give = (id: string, n: number) => { deltas[id] = (deltas[id] ?? 0) + n; };
  for (const [id, b] of bets) {
    give(id, 0);
    if (b.free === win) give(id, free * slots[win].pays);
    if (b.own !== null && b.stake) give(id, b.own === win ? b.stake : -b.stake);
  }
  for (const id of slots[win].by) give(id, AUTHOR_BONUS);
  return { win, deltas };
}
