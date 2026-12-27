// Nobody can scroll a TV, or lean in to read it. Whatever is taller than the room left for it shrinks until it fits, and whatever
// leaves room to spare grows into it.
import { useEffect } from 'react';

/** Smaller than this can't be read from a sofa, so it stops here. */
const SMALLEST = 0.6;
/** Screens are laid out for a small laptop (1366 x 768); this is how much bigger they may get on the one in use. */
export const biggest = () => Math.max(1, Math.min(2.6, 1.2 * Math.min(window.innerWidth / 1366, window.innerHeight / 768)));

/** `key` changes with every new screen, which starts again at full size. `bar`: pixels kept free at the bottom. */
export function useFit(ref: React.RefObject<HTMLElement | null>, key: string, bar = 56, off = false) {
  useEffect(() => {
    const el = ref.current;
    if (!el || off) return;
    let size = 1, stuck = false, cut = 0;
    el.style.zoom = ''; el.style.removeProperty('--fit');
    const tall = () => lowest(el) * size, clipped = () => atRest(el, () => clip(el));
    const fit = () => {
      const room = window.innerHeight - bar - (window.scrollY + el.getBoundingClientRect().top), had = tall();
      if (stuck || had <= room + 3 || size <= SMALLEST || room < 200) return;
      const was = size;
      size = Math.max(SMALLEST, size * Math.max(0.8, (room / had) * 0.995));
      el.style.zoom = String(size);
      // Pictures as wide as the page just grow back, and the text would be smaller for nothing.
      if (tall() > had * 0.985) { size = was; el.style.zoom = String(size); stuck = true; }
    };
    // Things keep arriving on a screen (scores, late pictures), so look again now and then. It measures afresh once everything
    // has loaded; after that it only shrinks, because a screen that breathed in and out would be worse than a slightly small one.
    const again = () => {
      for (let i = 0; i < 4; i++) fit();
      if (size === 1) grow();
    };
    /** The biggest size at which nothing leaves the screen, and no name or box gets cut that was whole before. */
    const grow = () => {
      const room = window.innerHeight - bar - (window.scrollY + el.getBoundingClientRect().top), most = biggest();
      cut = clipped();
      if (room < 200 || most < 1.04) return;
      const good = (z: number) => {
        size = z;
        el.style.zoom = String(z);
        // Scenery stays the size it was, so the room goes to the words.
        el.style.setProperty('--fit', String(z));
        return tall() <= room + 3 && clipped() <= cut + 6;
      };
      if (good(most)) return;
      let lo = 1, hi = most;
      for (let i = 0; i < 5; i++) { const z = (lo + hi) / 2; if (good(z)) lo = z; else hi = z; }
      good(lo);
    };
    again();
    const resized = () => { size = 1; stuck = false; el.style.zoom = ''; el.style.removeProperty('--fit'); again(); };
    /** A sentence that got longer after its screen grew must not slide under something: give some of the growth back. */
    const watch = () => {
      fit();
      while (size > 1 && clipped() > cut + 6) {
        size = Math.max(1, size * 0.93);
        el.style.zoom = String(size);
        el.style.setProperty('--fit', String(size));
      }
    };
    const t = setInterval(watch, 400), once = setTimeout(resized, 1100);
    window.addEventListener('resize', resized);
    // Some screens swap what's on them halfway: don't show the new part hanging off the bottom until the next look.
    const swap = new ResizeObserver(() => fit());
    swap.observe(el);
    return () => { swap.disconnect(); clearInterval(t); clearTimeout(once); window.removeEventListener('resize', resized); el.style.zoom = ''; el.style.removeProperty('--fit'); };
  }, [ref, key, bar, off]);
}
/** Measures with every entrance over: something stamped on at three times its size would look as if it didn't fit. Nothing is drawn in between. */
function atRest<T>(el: HTMLElement, measure: () => T): T {
  const moved: [Animation, CSSNumberish | null][] = [];
  for (const a of el.getAnimations?.({ subtree: true }) ?? []) {
    const end = Number(a.effect?.getComputedTiming().endTime);
    if (!Number.isFinite(end) || a.playState === 'finished') continue;
    moved.push([a, a.currentTime]);
    a.currentTime = end;
  }
  try { return measure(); } finally { for (const [a, t] of moved) a.currentTime = t; }
}

/** How far things stick out sideways or don't fit inside their own box, all added up. */
function clip(el: HTMLElement) {
  let sum = Math.max(0, el.scrollWidth - el.clientWidth);
  for (const x of el.querySelectorAll<HTMLElement>('*')) {
    // `data-loose`: badges and lights may stick out of it on purpose, like the ready tick on a face.
    // Inline text has no box, and a character's or a robot's picture may hang out of its frame. Name tags on a 3D stage follow
    // whoever is walking about in it, and are cut short to suit: that says nothing about the page.
    if (!x.clientWidth || !x.clientHeight || !x.textContent || x.closest('[data-loose], .avatar-face, .party-stage, .stage-set, .throne-room')) continue;
    const wide = x.scrollWidth - x.clientWidth, tall = x.scrollHeight - x.clientHeight;
    if (wide > 1) sum += wide;
    if (tall > 4) sum += tall;
  }
  return sum;
}
/**
 * How far down the contents go, by the layout alone: entrances and idle wobbles move things about without needing any room.
 * With a fixed height, contents can hang out below their box, so this looks two levels in.
 */
function lowest(el: HTMLElement) {
  let low = el.offsetHeight;
  for (const x of el.querySelectorAll<HTMLElement>(':scope > *, :scope > * > *')) {
    if (x.offsetHeight === undefined || x.closest('[aria-hidden=true]') || /absolute|fixed/.test(getComputedStyle(x).position)) continue;
    let y = x.offsetHeight;
    for (let p: HTMLElement | null = x; p && p !== el; p = p.offsetParent as HTMLElement | null) y += p.offsetTop;
    low = Math.max(low, y);
  }
  return low;
}

/**
 * An entrance waits, invisible, for the browser to get round to starting it. A computer busy with 3D can leave it waiting for
 * seconds, which is a blank screen. Any still waiting after a moment is put where it should have got to by now.
 */
export function useEntrances(ref: React.RefObject<HTMLElement | null>, key: string) {
  useEffect(() => {
    const from = performance.now();
    const start = () => {
      const now = document.timeline.currentTime;
      if (now === null) return;
      for (const a of ref.current?.getAnimations?.({ subtree: true }) ?? []) if (a.pending && a.playState === 'running') a.startTime = Number(now) - Math.max(0, performance.now() - from - 300);
    };
    const timers = [500, 900, 1500, 2500, 4000].map((ms) => setTimeout(start, ms));
    return () => timers.forEach(clearTimeout);
  }, [ref, key]);
}
