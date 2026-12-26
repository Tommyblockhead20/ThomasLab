// The Dollhouse special in Who Knew?: a typical day, boiled down to a few taps, and where it puts you at any hour.

export type Room = 'bed' | 'bath' | 'study' | 'gym' | 'kitchen' | 'living' | 'garden' | 'out';
export interface Thing { key: string; icon: string; label: string; room: Room }
const T = (room: Room, icon: string, key: string, label: string): Thing => ({ room, icon, key, label });

export const MORNINGS: Thing[] = [
  T('kitchen', '☕', 'coffee', 'Coffee first'), T('kitchen', '🥞', 'breakfast', 'A real breakfast'), T('bath', '🚿', 'shower', 'Long shower'), T('bed', '📱', 'scroll', 'Phone in bed'),
  T('bed', '⏰', 'snooze', 'Snooze, snooze, snooze'), T('gym', '🏋️', 'workout', 'Work out'), T('garden', '🐕', 'dog', 'Walk the dog'), T('living', '🧒', 'kids', 'Get the kids ready'), T('out', '🏃', 'rush', 'Run out the door'),
];
export const FUN: Thing[] = [
  T('living', '📺', 'tv', 'TV or movies'), T('living', '🎮', 'games', 'Video games'), T('kitchen', '🍳', 'cook', 'Cooking'), T('living', '📖', 'read', 'Reading'), T('gym', '🏋️', 'gym', 'Working out'), T('out', '🍻', 'friends', 'Out with friends'),
  T('study', '🎸', 'music', 'Playing music'), T('study', '🎨', 'craft', 'Making things'), T('garden', '🌱', 'plants', 'Garden or plants'), T('bed', '📱', 'phone', 'Lying down with my phone'), T('living', '🧸', 'family', 'Kids or family time'),
  T('kitchen', '🍕', 'snack', 'Snacking'), T('garden', '🐕', 'pet', 'Time with a pet'), T('kitchen', '🧹', 'clean', 'Cleaning, somehow'), T('study', '💻', 'computer', 'On the computer'), T('out', '🛍️', 'errands', 'Shops and errands'),
];
export const WORK: Thing[] = [
  T('study', '💻', 'home', 'Work from home'), T('out', '🏢', 'office', 'Go in to work'), T('out', '🎒', 'school', 'School or college'), T('living', '🧺', 'house', 'Run the house'), T('bed', '🦥', 'none', 'Nothing, gloriously'),
];
export const MAX_FUN = 3;

/** Hours are 0 to 23.5, in halves. */
export interface Day { wake: number; bed: number; morning: string; work: string; from: number; to: number; fun: string[] }
/** The day as it is played: from, to and how long an hour takes. The dead of night is left out, and the working day flies by,
 *  since most people spend them in the same place. */
const PACE: [from: number, to: number, each: number][] = [[5, 10, 1], [10, 16, 0.3], [16, 25, 1]];

/** The hour on the clock, `share` (0 to 1) of the way through the round. */
export function hourAt(share: number): number {
  let left = Math.min(1, Math.max(0, share)) * PACE.reduce((n, [a, b, each]) => n + (b - a) * each, 0);
  for (const [a, b, each] of PACE) {
    const long = (b - a) * each;
    if (left <= long) return a + left / each;
    left -= long;
  }
  return PACE.at(-1)![1];
}
export const typicalDay = (): Day => ({ wake: 7.5, bed: 23, morning: '', work: '', from: 9, to: 17, fun: [] });

const hour = (v: unknown) => { const n = Math.round(Number(v) * 2) / 2; return Number.isFinite(n) && n >= 0 && n < 24 ? n : null; };
/** A day as sent by a phone, checked. Null if anything is missing. */
export function cleanDay(v: any): Day | null {
  const wake = hour(v?.wake), bed = hour(v?.bed), from = hour(v?.from), to = hour(v?.to);
  if (wake === null || bed === null || from === null || to === null || wake === bed) return null;
  if (!MORNINGS.some((x) => x.key === v.morning) || !WORK.some((x) => x.key === v.work) || !Array.isArray(v.fun)) return null;
  const fun = [...new Set(v.fun as string[])].filter((k) => FUN.some((x) => x.key === k)).slice(0, MAX_FUN);
  return fun.length ? { wake, bed, from, to, morning: v.morning, work: v.work, fun } : null;
}
/** Is `h` inside a stretch that may run past midnight? */
const within = (h: number, a: number, b: number) => (a <= b ? h >= a && h < b : h >= a || h < b);

/** Where they are and what they are up to at an hour (any number; it wraps). */
export function whereAt(d: Day, at: number): { room: Room; icon: string; what: string } {
  const h = ((at % 24) + 24) % 24, up = (h - d.wake + 24) % 24, awake = (d.bed - d.wake + 24) % 24;
  const be = (t: Thing) => ({ room: t.room, icon: t.icon, what: t.key });
  if (up >= awake) return { room: 'bed', icon: '😴', what: 'sleep' };
  if (awake - up <= 0.5) return { room: 'bath', icon: '🦷', what: 'teeth' };
  if (d.work !== 'none' && within(h, d.from, d.to)) return be(WORK.find((x) => x.key === d.work)!);
  if (up < 1.25) return be(MORNINGS.find((x) => x.key === d.morning)!);
  if (h >= 12.5 && h < 13.25) return { room: 'kitchen', icon: '🥪', what: 'lunch' };
  if (h >= 18.5 && h < 19.5) return { room: 'kitchen', icon: '🍽️', what: 'dinner' };
  return be(FUN.find((x) => x.key === d.fun[Math.floor(up / 1.5) % d.fun.length])!);
}
export const clockText = (h: number) => { const m = Math.floor(((h % 24) + 24) % 24 * 2) / 2, n = Math.floor(m); return `${n % 12 || 12}:${m % 1 ? '30' : '00'} ${n < 12 ? 'AM' : 'PM'}`; };
