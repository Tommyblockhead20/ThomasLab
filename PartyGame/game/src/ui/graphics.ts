// The Graphics setting: full 3D, or the classic flat drawings. Kept per device, like sound and motion.
import { useSyncExternalStore } from 'react';

const KEY = 'rumpus:classic', heard = new Set<() => void>();
let classic = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
/** 3D broke on this page: flat until it is reloaded, whatever the setting says. */
let safe = false;
export const graphics = {
  get classic() { return classic || safe; },
  setSafe(v: boolean) { if (safe !== v) { safe = v; heard.forEach((f) => f()); } },
  setClassic(v: boolean) {
    classic = v;
    try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* private mode: lasts until reload */ }
    heard.forEach((f) => f());
  },
  subscribe(f: () => void) { heard.add(f); return () => void heard.delete(f); },
};
export const useClassic = () => useSyncExternalStore(graphics.subscribe, () => graphics.classic);
