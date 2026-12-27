// Visual effects shared by every game: particle bursts, screen shake, scene transitions,
// animated backdrops per game, counting numbers and reorder animation for lists.
// Everything here is decoration only; it never changes game state.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { GameId } from '../../shared/types';

/** Calm mode is an in-game setting (audioPrefs.calm), not the OS flag: Windows with animations off would otherwise kill every effect. */
const reduced = () => typeof document !== 'undefined' && document.documentElement.classList.contains('calm');

// ---------------------------------------------------------------- particles

export type BurstKind = 'confetti' | 'sparkle' | 'coins' | 'smoke' | 'ink' | 'sparks' | 'hearts' | 'paper';
interface BurstOpts {
  x?: number; // 0..1 of the viewport
  y?: number;
  n?: number;
  colors?: string[];
  spread?: number; // radians
  power?: number;
}
type Listener = (k: BurstKind, o: BurstOpts) => void;
const listeners = new Set<Listener>();

/** Fire a particle burst. Positions are fractions of the window. */
export function burst(kind: BurstKind, opts: BurstOpts = {}) {
  if (reduced()) return;
  listeners.forEach((l) => l(kind, opts));
}

/** Shake the whole screen (host or phone). */
export function shake(strength: 'soft' | 'hard' = 'soft') {
  if (reduced()) return;
  const el = document.getElementById('root');
  if (!el) return;
  el.animate(
    strength === 'hard'
      ? [{ transform: 'translate(0,0)' }, { transform: 'translate(-12px,6px) rotate(-.6deg)' }, { transform: 'translate(10px,-8px) rotate(.5deg)' }, { transform: 'translate(-8px,4px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'translate(0,0)' }]
      : [{ transform: 'translate(0,0)' }, { transform: 'translate(-5px,0)' }, { transform: 'translate(5px,0)' }, { transform: 'translate(-3px,0)' }, { transform: 'translate(0,0)' }],
    { duration: strength === 'hard' ? 500 : 300, easing: 'ease-out' },
  );
}

/** A bowling-alley style callout: a big stamped word across the TV, with an optional line under it.
 *  Queued so two never overlap; the same text twice within 6s is dropped. */
export type CalloutTone = 'gold' | 'hot' | 'cool';
let calloutBusyUntil = 0;
let lastCallout = { text: '', at: 0 };
export function callout(text: string, opts: { sub?: string; tone?: CalloutTone; burst?: BurstKind; /** Milliseconds to hold it back, for something on screen that has to land first. */ after?: number } = {}) {
  const now = Date.now();
  if (lastCallout.text === text && now - lastCallout.at < 6000) return;
  lastCallout = { text, at: now };
  const wait = Math.max(opts.after ?? 0, calloutBusyUntil - now);
  calloutBusyUntil = now + wait + 2300;
  setTimeout(() => {
    const d = document.createElement('div');
    d.className = `callout tone-${opts.tone ?? 'gold'}${reduced() ? ' still' : ''}`;
    d.setAttribute('role', 'status');
    const b = document.createElement('b');
    b.textContent = text;
    d.appendChild(b);
    if (opts.sub) {
      const sm = document.createElement('small');
      sm.textContent = opts.sub;
      d.appendChild(sm);
    }
    document.body.appendChild(d);
    if (opts.burst) burst(opts.burst, { n: 70 });
    setTimeout(() => d.remove(), 2200);
  }, wait);
}

/** A full-screen flash in a colour (camera flash, red alert). */
export function flash(color = '#fff', duration = 450) {
  if (reduced()) return;
  const d = document.createElement('div');
  d.className = 'fx-flash';
  d.style.background = color;
  document.body.appendChild(d);
  d.animate([{ opacity: 0.75 }, { opacity: 0 }], { duration, easing: 'ease-out' }).onfinish = () => d.remove();
}

interface P {
  x: number; y: number; vx: number; vy: number; rot: number; vr: number; life: number; max: number;
  size: number; color: string; shape: 'rect' | 'circle' | 'star' | 'text' | 'blob' | 'line'; text?: string; g: number; drag: number; fade: boolean;
}

const PALETTE = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff', '#ffffff'];

function makeParticles(kind: BurstKind, o: BurstOpts, w: number, h: number): P[] {
  const x0 = (o.x ?? 0.5) * w,
    y0 = (o.y ?? 0.5) * h;
  const colors = o.colors ?? PALETTE;
  const pw = (o.power ?? 1) * Math.min(w, h) / 900;
  const out: P[] = [];
  const n = o.n ?? { confetti: 140, sparkle: 40, coins: 26, smoke: 22, ink: 30, sparks: 60, hearts: 18, paper: 30 }[kind];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * (o.spread ?? (kind === 'confetti' ? 1.6 : Math.PI * 2));
    const sp = (kind === 'smoke' ? 2 + Math.random() * 3 : kind === 'sparks' ? 8 + Math.random() * 14 : 6 + Math.random() * 14) * pw;
    const c = colors[(Math.random() * colors.length) | 0];
    const base: P = { x: x0, y: y0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, life: 0, max: 90 + Math.random() * 60, size: 8 + Math.random() * 8, color: c, shape: 'rect', g: 0.32, drag: 0.985, fade: false };
    if (kind === 'confetti') out.push({ ...base, size: 7 + Math.random() * 9, shape: Math.random() < 0.3 ? 'circle' : 'rect', max: 160 + Math.random() * 80, g: 0.22 });
    if (kind === 'sparkle') out.push({ ...base, shape: 'star', g: 0.05, drag: 0.93, max: 50 + Math.random() * 30, fade: true, size: 10 + Math.random() * 14 });
    if (kind === 'coins') out.push({ ...base, shape: 'text', text: Math.random() < 0.7 ? '🪙' : '💰', size: 26 + Math.random() * 14, g: 0.4 });
    if (kind === 'hearts') out.push({ ...base, shape: 'text', text: ['❤️', '💖', '✨'][i % 3], size: 22 + Math.random() * 16, g: -0.05, drag: 0.95, fade: true });
    if (kind === 'smoke') out.push({ ...base, shape: 'blob', color: o.colors ? c : `rgba(${120 + Math.random() * 60 | 0},${120 + Math.random() * 60 | 0},${130 + Math.random() * 60 | 0},.55)`, size: 30 + Math.random() * 40, g: -0.04, drag: 0.96, fade: true, max: 70 + Math.random() * 40 });
    if (kind === 'ink') out.push({ ...base, shape: 'blob', color: o.colors ? c : '#1d3557', size: 6 + Math.random() * 18, g: 0.5, drag: 0.9, fade: true, max: 40 + Math.random() * 30 });
    if (kind === 'sparks') out.push({ ...base, shape: 'line', color: o.colors ? c : ['#fff3b0', '#ffb703', '#fb8500'][i % 3], size: 2 + Math.random() * 2, g: 0.35, drag: 0.97, fade: true, max: 30 + Math.random() * 30 });
    if (kind === 'paper') out.push({ ...base, shape: 'rect', color: o.colors ? c : '#fffdf7', size: 16 + Math.random() * 12, g: 0.12, drag: 0.97, max: 160, vr: (Math.random() - 0.5) * 0.15 });
  }
  return out;
}

function star(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 ? r * 0.3 : r;
    const a = (i * Math.PI) / 4;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/** Mount once per app: a canvas over everything that draws bursts. */
export function FxLayer() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    let ps: P[] = [];
    let raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = () => {
      cv.width = innerWidth * dpr;
      cv.height = innerHeight * dpr;
    };
    size();
    window.addEventListener('resize', size);
    const frame = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ps = ps.filter((p) => p.life < p.max && p.y < innerHeight + 80);
      for (const p of ps) {
        p.life++;
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.g;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        const t = p.life / p.max;
        ctx.save();
        ctx.globalAlpha = p.fade ? Math.max(0, 1 - t) : t > 0.85 ? (1 - t) / 0.15 : 1;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          const flip = Math.cos(p.life * 0.2 + p.rot);
          ctx.fillRect(-p.size / 2, (-p.size / 4) * flip, p.size, (p.size / 2) * flip);
        } else if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'star') star(ctx, p.size * (1 - t * 0.5));
        else if (p.shape === 'blob') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * (0.6 + t * 0.8), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'line') {
          ctx.rotate(-p.rot + Math.atan2(p.vy, p.vx));
          ctx.fillRect(-p.size * 5, -p.size / 2, p.size * 10, p.size);
        } else if (p.text) {
          ctx.font = `${p.size}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.text, 0, 0);
        }
        ctx.restore();
      }
      raf = ps.length ? requestAnimationFrame(frame) : 0;
      if (!ps.length) ctx.clearRect(0, 0, innerWidth, innerHeight);
    };
    const on: Listener = (k, o) => {
      ps.push(...makeParticles(k, o, innerWidth, innerHeight));
      if (ps.length > 900) ps = ps.slice(-900);
      if (!raf) raf = requestAnimationFrame(frame);
    };
    listeners.add(on);
    return () => {
      listeners.delete(on);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
    };
  }, []);
  return <canvas ref={ref} className="fx-layer" aria-hidden />;
}

/** Visuals that go with each sound effect, so every game gets them for free. */
export function sfxVisual(name: string, game: GameId | 'lobby') {
  const theme: Record<string, string[]> = {
    whoknew: ['#ffd166', '#ef476f', '#ffffff', '#7597de'],
    barelydrawn: ['#1d3557', '#e63946', '#457b9d', '#f4a261'],
    chain: ['#f4d35e', '#ee6352', '#f0f0f0'],
    sketchyalibi: ['#f6c667', '#c7f0db', '#fbeee0', '#b23a48'],
    silentwitness: ['#cfd7c7', '#f6aa1c', '#40798c'],
    plothand: ['#f2b84b', '#e8a0b4', '#b9a3e3', '#9fc49a'],
    zoning: ['#13315c', '#f26419', '#86bbd8', '#33658a'],
    botched: ['#58a4b0', '#ff9f1c', '#f4f4f9', '#ffbf69'],
    mordred: ['#e9c46a', '#c8553d', '#7fb285', '#f7f0dc'],
    lobby: PALETTE,
  };
  const colors = theme[game] ?? PALETTE;
  switch (name) {
    case 'win':
      burst('confetti', { x: 0.2, y: 0.9, colors, spread: 1.2 });
      burst('confetti', { x: 0.8, y: 0.9, colors, spread: 1.2 });
      setTimeout(() => burst('confetti', { x: 0.5, y: 0.8, colors, n: 120 }), 350);
      break;
    case 'start':
      burst('confetti', { x: 0.5, y: 1, colors, n: 90, power: 1.2 });
      break;
    case 'correct':
      burst(game === 'barelydrawn' ? 'ink' : 'sparkle', { x: 0.5, y: 0.45, colors, n: 36 });
      break;
    case 'coin':
      burst('coins', { x: 0.5, y: 0.55 });
      break;
    case 'crash':
      shake('hard');
      burst('smoke', { x: 0.5, y: 0.6 });
      burst('sparks', { x: 0.5, y: 0.6 });
      break;
    case 'build':
      burst('smoke', { x: 0.5, y: 0.75, n: 10, colors: ['rgba(200,190,170,.5)'] });
      break;
    case 'wrong':
    case 'buzz':
      shake('soft');
      break;
    case 'sting':
      flash(game === 'chain' || game === 'sketchyalibi' || game === 'silentwitness' ? '#8b0000' : '#ef476f', 600);
      shake('soft');
      break;
    case 'reveal':
      flash('#ffffff', 350);
      break;
    case 'drum':
      document.getElementById('root')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.012)' }, { transform: 'scale(1)' }], { duration: 160, iterations: 5 });
      break;
    case 'join':
      burst('sparkle', { x: 0.25, y: 0.75, n: 18, colors });
      break;
  }
}

// ---------------------------------------------------------------- scene transitions

/** Re-runs the game's entrance animation on `el` whenever `k` changes (not on first mount). */
export function useSceneChange(k: string, ref: React.RefObject<HTMLElement | null>, wipe = false) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el || reduced()) return;
    el.classList.remove('scene-in');
    void el.offsetWidth;
    el.classList.add('scene-in');
    if (wipe) {
      const w = document.createElement('div');
      w.className = 'fx-wipe';
      el.parentElement?.appendChild(w);
      setTimeout(() => w.remove(), 900);
    }
  }, [k]);
}

/** A stable key for "the screen changed": phase plus whichever counters the view has. */
export function phaseKey(view: any): string {
  if (!view || typeof view !== 'object') return '';
  // `scene`: phases that share one screen, so nothing starts over between them.
  return [view.scene ?? view.phase, view.round, view.q?.id ?? (typeof view.q === 'number' ? view.q : ''), view.turn, view.step, typeof view.event === 'string' ? view.event : view.event?.id ?? '', view.index].join('|');
}

// ---------------------------------------------------------------- numbers and lists

/** A number that counts up (or down) to its new value. `from`: count to the first value too, from here. `wait`: milliseconds before it starts. */
export function CountUp({ value, from: first, wait = 0, ms = 900, format = (n: number) => Math.round(n).toLocaleString() }: { value: number; from?: number; wait?: number; ms?: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(first ?? value);
  const from = useRef(first ?? value);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    const a = from.current,
      b = value;
    if (a === b) return;
    if (reduced()) {
      from.current = b;
      setShown(b);
      return;
    }
    let raf = 0;
    const start = window.setTimeout(() => {
      setBump((x) => x + 1);
      const t0 = performance.now();
      const step = (t: number) => {
        const k = Math.max(0, Math.min(1, (t - t0) / ms));
        const e = 1 - Math.pow(1 - k, 3);
        from.current = k < 1 ? a + (b - a) * e : b;
        setShown(from.current);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, wait);
    return () => {
      clearTimeout(start);
      cancelAnimationFrame(raf);
    };
  }, [value, ms, wait]);
  return (
    <span className={`countup ${bump ? 'bump' : ''}`} key={bump}>
      {format(shown)}
    </span>
  );
}

/** FLIP: children with data-flip="key" slide from their old place when the list reorders. */
export function useFlip(ref: React.RefObject<HTMLElement | null>, dep: unknown) {
  const last = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>('[data-flip]'));
    // Measured from the list itself, so the page resizing around it doesn't send every row sliding.
    const next = new Map<string, DOMRect>(), from = el.getBoundingClientRect();
    // On a screen shrunk to fit, what we measure is already shrunk but what we set isn't.
    const zoom = (el as { currentCSSZoom?: number }).currentCSSZoom || 1;
    for (const it of items) {
      const k = it.dataset.flip!;
      const at = it.getBoundingClientRect(), r = new DOMRect(at.x - from.x, at.y - from.y, at.width, at.height);
      next.set(k, r);
      const prev = last.current.get(k);
      if (prev && !reduced()) {
        const dy = (prev.top - r.top) / zoom,
          dx = (prev.left - r.left) / zoom;
        // Whoever is climbing passes in front of whoever is dropping.
        const up = dy > 0 || (dy === 0 && dx > 0) || dx > 2, lift = up ? { zIndex: 2, scale: 1.04 } : { zIndex: 1, scale: 0.98 };
        if (Math.abs(dy) > 2 || Math.abs(dx) > 2) it.animate([{ transform: `translate(${dx}px,${dy}px)`, scale: 1, zIndex: lift.zIndex }, { scale: lift.scale, zIndex: lift.zIndex, offset: 0.4 }, { transform: 'none', scale: 1, zIndex: lift.zIndex }], { duration: 800, easing: 'cubic-bezier(.3,.8,.3,1.05)' });
      }
    }
    last.current = next;
  }, [dep]);
}

// ---------------------------------------------------------------- backdrops

const rand = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
};

const PH_PETALS = ['#f2b84b', '#e8a0b4', '#b9a3e3', '#9fc49a'];
const PH_WORDS = ['suddenly', 'gravy', 'llama', 'whispered', 'the', 'moist', 'alas', 'banjo', 'exploded', 'tuesday', 'kazoo', 'forever'];

function Field({ n, seed, render }: { n: number; seed: number; render: (i: number, r: () => number) => ReactNode }) {
  const r = rand(seed);
  return <>{Array.from({ length: n }, (_, i) => render(i, r))}</>;
}

/** Animated scenery behind each game. Pure decoration (CSS animations), behind all content. */
export function Backdrop({ game, lobby = false }: { game: GameId; lobby?: boolean }) {
  if (lobby) return <div className="bd-layer bk-lobby" aria-hidden><Field n={7} seed={7} render={(i, r) => <i key={i} className={`blob s${i % 4}`} style={{ left: `${r() * 100 - 15}%`, top: `${r() * 70 - 10}%`, animationDelay: `${-r() * 20}s`, animationDuration: `${14 + r() * 16}s` }} />} /></div>;
  switch (game) {
    case 'whoknew':
      return (
        <div className="bd-layer bk-whoknew" aria-hidden>
          <Field n={60} seed={3} render={(i, r) => <i key={i} className="star" style={{ left: `${r() * 100}%`, top: `${r() * 100}%`, animationDelay: `${-r() * 4}s`, transform: `scale(${0.4 + r()})` }} />} />
          <div className="beam b1" />
          <div className="beam b2" />
          <div className="bulbs top" />
          <div className="bulbs bottom" />
        </div>
      );
    case 'barelydrawn':
      return (
        <div className="bd-layer bk-barelydrawn" aria-hidden>
          <div className="margin-line" />
          <Field n={9} seed={11} render={(i, r) => <span key={i} className="doodle" style={{ left: `${r() * 92}%`, top: `${r() * 90}%`, animationDelay: `${-r() * 12}s`, rotate: `${(r() - 0.5) * 40}deg` }}>{['✏️', '〰', '☆', '♡', '⟳', '✎', '◌', '△', '☺'][i]}</span>} />
        </div>
      );
    case 'chain':
      return (
        <div className="bd-layer bk-chain" aria-hidden>
          <div className="blinds" />
          <Field n={70} seed={5} render={(i, r) => <i key={i} className="rain" style={{ left: `${r() * 100}%`, animationDelay: `${-r() * 2}s`, animationDuration: `${0.6 + r() * 0.6}s`, opacity: 0.15 + r() * 0.3 }} />} />
          <div className="lamp" />
        </div>
      );
    case 'sketchyalibi':
      return (
        <div className="bd-layer bk-sketchyalibi" aria-hidden>
          <div className="deco" />
          <div className="candle c1" />
          <div className="candle c2" />
          <Field n={24} seed={9} render={(i, r) => <i key={i} className="mote" style={{ left: `${r() * 100}%`, top: `${r() * 100}%`, animationDelay: `${-r() * 18}s`, animationDuration: `${12 + r() * 12}s` }} />} />
        </div>
      );
    case 'silentwitness':
      return (
        <div className="bd-layer bk-silentwitness" aria-hidden>
          <div className="cone" />
          <div className="scan" />
          <div className="mirror" />
        </div>
      );
    case 'plothand':
      return (
        <div className="bd-layer bk-plothand" aria-hidden>
          <Field n={16} seed={13} render={(i, r) => <i key={i} className="petal" style={{ left: `${r() * 100}%`, animationDelay: `${-r() * 30}s`, animationDuration: `${18 + r() * 16}s`, background: PH_PETALS[i % 4] }} />} />
          <Field n={12} seed={17} render={(i, r) => <i key={'w' + i} className="steamword" style={{ left: `${40 + r() * 20}%`, animationDelay: `${-r() * 16}s`, animationDuration: `${12 + r() * 6}s`, color: PH_PETALS[i % 4] }}>{PH_WORDS[i % PH_WORDS.length]}</i>} />
          <div className="pot"><i className="steam s1" /><i className="steam s2" /><i className="steam s3" /></div>
        </div>
      );
    case 'zoning':
      return (
        <div className="bd-layer bk-zoning" aria-hidden>
          <div className="grid" />
          <Field n={5} seed={19} render={(i, r) => <i key={i} className="cloud" style={{ top: `${5 + r() * 60}%`, animationDelay: `${-r() * 80}s`, animationDuration: `${60 + r() * 50}s`, scale: `${0.6 + r()}` }} />} />
          <div className="skyline" />
        </div>
      );
    case 'mordred':
      return (
        <div className="bd-layer bk-mordred" aria-hidden>
          <i className="moon" />
          <svg className="range" viewBox="0 0 1600 400" preserveAspectRatio="none">
            <path className="far" d="M0 400V210L150 120L290 220L430 90L600 230L760 130L900 210L1080 70L1230 210L1380 130L1600 240V400z" />
            <path className="near" d="M0 400V290Q200 200 420 280T820 270T1240 280T1600 260V400z" />
          </svg>
          <Field n={4} seed={23} render={(i, r) => <i key={i} className="mist" style={{ top: `${50 + r() * 40}%`, animationDelay: `${-r() * 60}s`, animationDuration: `${50 + r() * 40}s` }} />} />
        </div>
      );
    case 'botched':
      return (
        <div className="bd-layer bk-botched" aria-hidden>
          <div className="hazard top" />
          <div className="hazard bottom" />
          {/* g1 and g2 mesh: pitch radius = 10 px per tooth (same tooth size), centres 212 px apart at 33.69° (see theme.css),
              periods in proportion to tooth count (24 s / 18 s), and each turned so a g1 tooth sits in a g2 gap at the contact point. */}
          <svg className="gear g1" viewBox="-130 -130 260 260"><g transform="rotate(26.19)"><path d={gearPath(12, 129, 111)} /></g><circle r="30" /></svg>
          <svg className="gear g2" viewBox="-100 -100 200 200"><g transform="rotate(183.69)"><path d={gearPath(9, 99, 81)} /></g><circle r="24" /></svg>
          <svg className="gear g3" viewBox="-50 -50 100 100"><path d={gearPath(16, 46, 38)} /><circle r="14" /></svg>
        </div>
      );
  }
  return null;
}

function gearPath(teeth: number, outer: number, inner: number) {
  const pts: string[] = [];
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2,
      a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 ? inner : outer;
    pts.push(`${(Math.cos(a0) * r).toFixed(1)},${(Math.sin(a0) * r).toFixed(1)}`, `${(Math.cos(a1) * r).toFixed(1)},${(Math.sin(a1) * r).toFixed(1)}`);
  }
  return 'M' + pts.join('L') + 'Z';
}
