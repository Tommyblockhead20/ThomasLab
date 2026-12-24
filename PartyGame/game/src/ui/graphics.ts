// The Graphics setting: full 3D, or the classic flat drawings. Kept per device, like sound and motion.
import { useSyncExternalStore } from 'react';

const KEY = 'rumpus:classic', heard = new Set<() => void>();
let classic = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
export const graphics = {
  get classic() { return classic; },
  setClassic(v: boolean) {
    classic = v;
    try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* private mode: lasts until reload */ }
    heard.forEach((f) => f());
  },
  subscribe(f: () => void) { heard.add(f); return () => void heard.delete(f); },
};
export const useClassic = () => useSyncExternalStore(graphics.subscribe, () => classic);
