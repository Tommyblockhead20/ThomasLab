// Puts a 3D stage set (ui/three/stageset.ts) on the page as a strip, with labels that follow things on it. Without 3D, or on
// Classic graphics, `use` says so and the screen keeps its flat layout.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useClassic } from './graphics';
import { goSimple, runLoop } from './health';
import { keepApart } from './tags';
import type { StageSet } from './three/stageset';

export interface Tag { id: string; node: ReactNode }
export function stageSet<Kit, S>(what: string, get: () => Promise<Kit>, make: (kit: Kit, host: HTMLElement) => StageSet<S>) {
  let kit: Kit | null = null, asked: Promise<unknown> | null = null, broken = false;
  const load = () => (asked ??= get().then((m) => (kit = m)).catch((e) => console.warn(`The 3D ${what} is unavailable.`, e)));
  /** Whether the set can be drawn. */
  function use() {
    const classic = useClassic(), [, again] = useState(0);
    useEffect(() => { let on = true; if (!classic && !kit) void load().then(() => on && again((n) => n + 1)); return () => void (on = false); }, [classic]);
    return !classic && !broken && !!kit;
  }
  /** `cast`: the players are on it, so they needn't also stand at the foot of the screen. */
  function Stage({ state, height, tags = [], cast, children }: { state: S; /** Share of the page's height, in percent. */ height: number; tags?: Tag[]; cast?: boolean; children?: ReactNode }) {
    const host = useRef<HTMLDivElement>(null), set = useRef<StageSet<S> | null>(null), live = useRef(state), [failed, setFailed] = useState(false);
    live.current = state;
    useEffect(() => {
      const el = host.current;
      if (!kit || !el) return;
      let last = performance.now(), spread = 0;
      try {
        set.current = make(kit, el);
        set.current.set(live.current);
      } catch (e) { console.warn(`The 3D ${what} could not start.`, e); broken = true; setFailed(true); goSimple(what, e); return; }
      const tick = (now: number) => {
        const s = set.current;
        if (!s) return;
        s.draw(Math.min(0.1, (now - last) / 1000), document.documentElement.classList.contains('calm'));
        last = now;
        const apart = now - spread > 250, placed: { el: HTMLElement; x: number; y: number }[] = [];
        if (apart) spread = now;
        for (const tag of el.querySelectorAll<HTMLElement>('[data-guest]')) {
          const at = s.spot(tag.dataset.guest!);
          tag.style.opacity = at?.on ? '1' : '0';
          // Never half past an edge.
          if (!at) continue;
          const x = Math.max(tag.offsetWidth / 2 + 3, Math.min(at.x, el.clientWidth - tag.offsetWidth / 2 - 3)), y = Math.min(at.y, el.clientHeight - tag.offsetHeight - 2);
          tag.style.transform = `translate(-50%, 0) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          if (at.on && apart) placed.push({ el: tag, x, y });
        }
        if (apart) keepApart(placed);
      };
      const stop = runLoop(what, tick, () => { broken = true; setFailed(true); });
      return () => { stop(); set.current?.dispose(); set.current = null; };
    }, []);
    const key = JSON.stringify(state);
    useEffect(() => set.current?.set(live.current), [key]);
    if (failed) return null;
    return (
      <div className="stage-set" style={{ height: `${height}vh` }} ref={host} data-cast={cast ? '' : undefined} aria-hidden>
        {tags.map((g) => <div key={g.id} data-guest={g.id} className="party-tag">{g.node}</div>)}
        {children}
      </div>
    );
  }
  return { use, Stage };
}
