import type { Rng } from '../../shared/rng';
import type { GlobalSettings } from '../../shared/types';

/**
 * Bot skill (lobby setting):
 *  - dumb: seat-fillers. Random, minimal moves, only what keeps the game moving.
 *  - smart: tries to win, tuned to land a little below an average human.
 */
export function botSkill(global: GlobalSettings): number {
  return global.botSkill === 'dumb' ? 0 : 0.55;
}
export function botDumb(global: GlobalSettings): boolean {
  return global.botSkill === 'dumb';
}
/** True when the bot makes the "good" play this time. Never for dumb bots. */
export function botGood(global: GlobalSettings, rng: Rng, weight = 1): boolean {
  const s = botSkill(global);
  return s > 0 && rng.chance(Math.min(0.95, s * weight));
}
/** How wide a numeric miss is, as a fraction of the plausible range. */
export function botSpread(global: GlobalSettings): number {
  return 1.15 - botSkill(global);
}
/** Picks an item, leaning toward higher scores for smart bots; uniform for dumb ones. */
export function botWeighted<T>(global: GlobalSettings, rng: Rng, items: T[], score: (t: T) => number): T {
  const k = botSkill(global) * 7;
  const ws = items.map((t) => Math.pow(Math.max(0.01, score(t)), k));
  let x = rng.next() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) if ((x -= ws[i]) <= 0) return items[i];
  return items[items.length - 1];
}
