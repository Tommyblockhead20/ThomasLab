// How each player's character feels right now, worked out from the scoreboard so every game gets it for free:
// whoever just scored cheers, and whoever missed out while others scored sulks for a moment.
import { useSyncExternalStore } from 'react';
import { getNet } from '../net';
import type { Mood } from './character-models';

const moods = new Map<string, Mood>(), heard = new Set<() => void>(), was = new Map<string, number>();
let timer: ReturnType<typeof setTimeout> | undefined, watching = false, room = '';
const tell = () => heard.forEach((f) => f());
function watch() {
  if (watching) return;
  watching = true;
  getNet().subscribe(() => {
    const snap = getNet().state.snap;
    if (!snap) return;
    const at = snap.code + snap.stage + snap.gameId;
    const gains = snap.players.map((p) => ({ id: p.id, by: p.score - (was.get(p.id) ?? p.score) }));
    snap.players.forEach((p) => was.set(p.id, p.score));
    // A new game puts everyone back to nought, which is nobody's loss.
    if (at !== room) { room = at; return; }
    const up = gains.filter((g) => g.by > 0), best = Math.max(0, ...up.map((g) => g.by));
    if (!up.length) return;
    moods.clear();
    for (const g of gains) if (g.by >= best * 0.6 && g.by > 0) moods.set(g.id, 'cheer');
      else if (g.by < 0 || (g.by === 0 && up.length * 2 >= gains.length)) moods.set(g.id, 'sad');
    tell();
    clearTimeout(timer);
    timer = setTimeout(() => { moods.clear(); tell(); }, 6000);
  });
}
export const currentMood = (id: string): Mood => moods.get(id) ?? 'idle';
export function watchMoods(f: () => void) { watch(); heard.add(f); return () => void heard.delete(f); }
export function useMood(id: string | undefined): Mood {
  return useSyncExternalStore(watchMoods, () => (id && moods.get(id)) || 'idle');
}
