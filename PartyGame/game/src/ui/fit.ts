// Nobody can scroll a TV. Whatever is taller than the room left for it shrinks until it fits.
import { useEffect } from 'react';

/** Smaller than this can't be read from a sofa, so it stops here. */
const SMALLEST = 0.6;

/** `key` changes with every new screen, which starts again at full size. `bar`: pixels kept free at the bottom. */
export function useFit(ref: React.RefObject<HTMLElement | null>, key: string, bar = 56, off = false) {
  useEffect(() => {
    const el = ref.current;
    if (!el || off) return;
    let size = 1, stuck = false;
    el.style.zoom = '';
    const tall = () => lowest(el) * size;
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
    const again = () => { for (let i = 0; i < 4; i++) fit(); };
    again();
    const resized = () => { size = 1; stuck = false; el.style.zoom = ''; again(); };
    const t = setInterval(fit, 400), once = setTimeout(resized, 1100);
    window.addEventListener('resize', resized);
    return () => { clearInterval(t); clearTimeout(once); window.removeEventListener('resize', resized); el.style.zoom = ''; };
  }, [ref, key, bar, off]);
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
