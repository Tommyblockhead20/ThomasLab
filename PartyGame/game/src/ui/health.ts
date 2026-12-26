// Keeps an eye on this screen: every drawing loop runs through here, so one that breaks is noticed, reported and replaced by simple
// graphics instead of leaving a blank. Also remembers what has been going on, for the Fix it panel and the saved report.
import { report, getNet } from '../net';
import { graphics } from './graphics';

interface Loop { name: string; last: number; gap: number; bad: number }
const loops = new Set<Loop>();
const diary: string[] = [];
const since = Date.now();
export function note(text: string) {
  diary.push(`${((Date.now() - since) / 1000).toFixed(1)}s ${text}`.slice(0, 400));
  if (diary.length > 120) diary.shift();
}
export const recent = () => diary.slice();
for (const level of ['warn', 'error'] as const) {
  const real = console[level].bind(console);
  console[level] = (...a: unknown[]) => {
    try {
      note(`${level}: ${a.map((x) => (x instanceof Error ? `${x.message} ${(x.stack ?? '').split('\n')[1]?.trim() ?? ''}` : typeof x === 'string' ? x : String(x))).join(' ')}`);
    } catch { /* noting it down must never be what breaks */ }
    real(...a);
  };
}

/** Something drawn in 3D has given up. Everything goes flat until the page is reloaded; the Graphics setting itself is left alone. */
export function goSimple(why: string, e?: unknown) {
  if (graphics.classic) return;
  report(`3D stopped: ${why}`, e ?? why);
  graphics.setSafe(true);
}
// The graphics chip can drop a canvas at any time. The event doesn't bubble, but it can be caught on the way down.
document.addEventListener('webglcontextlost', () => goSimple('the graphics chip let go of a canvas'), true);

/**
 * Calls `frame` before every repaint until stopped. A frame that throws is skipped; three in a row and the loop ends, `dead` is told, and
 * 3D is switched off for this page (unless `flat`: it was plain drawing to begin with).
 */
export function runLoop(name: string, frame: (now: number) => void, dead?: (e: unknown) => void, flat = false): () => void {
  const me: Loop = { name, last: performance.now(), gap: 16, bad: 0 };
  loops.add(me);
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); loops.delete(me); };
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    me.gap += (Math.min(2000, Math.max(0, now - me.last)) - me.gap) * 0.1;
    me.last = now;
    try { frame(now); me.bad = 0; } catch (e) {
      if (++me.bad === 1) console.warn(`${name}: a frame failed.`, e);
      if (me.bad < 3) return;
      stop();
      if (flat) report(`${name} stopped drawing`, e); else goSimple(name, e);
      dead?.(e);
    }
  };
  raf = requestAnimationFrame(tick);
  return stop;
}
/** Frames a second of the slowest thing being drawn right now, or null when nothing moves. */
export const speed = () => (loops.size ? Math.min(60, Math.round(1000 / Math.max(1, ...[...loops].map((l) => l.gap)))) : null);
export const drawing = () => [...loops].map((l) => `${l.name} ${Math.round(1000 / Math.max(1, l.gap))}/s`);

let chip: string | null = null;
/** What draws 3D here. A name with "SwiftShader" or "Basic Render" in it means there is no working graphics chip. */
export function graphicsChip(): string {
  if (chip) return chip;
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info');
    chip = gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'no 3D here';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { chip = 'no 3D here'; }
  return chip;
}

/** Is there anything to look at in `el`? Words, a picture, or a drawing of some size. */
export function hasContent(el: HTMLElement): boolean {
  if (el.innerText.trim()) return true;
  return [...el.querySelectorAll('canvas, svg, img')].some((x) => { const r = x.getBoundingClientRect(); return r.width > 40 && r.height > 40; });
}

let last = '', watching = false;
/** Notes each new screen as it comes, from the first time this is called. */
export function watchRoom() {
  if (watching) return;
  watching = true;
  getNet().subscribe(() => {
    const { snap, connected } = getNet().state, now = `${connected ? '' : 'offline '}${snap ? `${snap.stage} ${snap.gameId} ${snap.view?.phase ?? ''}${snap.paused ? ' paused' : ''}` : 'no room'}`;
    if (now !== last) note((last = now));
  });
}
