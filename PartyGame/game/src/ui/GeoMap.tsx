// The map of the real world, for Who Knew's answers and King of the Skill's pins: coasts, countries, states and provinces, lakes
// and rivers, more of them the closer in it is. The land is drawn on a canvas; pins and names sit on top as SVG.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

type Data = typeof import('./geo-data');
export interface GeoPin { lat: number; lon: number; label?: string; color?: string; /** The right answer: bigger, with a star, and last to land. */ star?: boolean }
interface Shape { xy: Float32Array; box: [number, number, number, number] }
interface World { land: { c: number; rings: Shape[] }[]; borders: Shape[]; states: Shape[][]; lakes: Shape[][]; rivers: Shape[][]; data: Data }
/** Middle of the view in map units (the world is 1 wide), and how many pixels one unit is. */
interface View { x: number; y: number; s: number }

const X = (lon: number) => lon / 360;
/** Mercator, as on every phone map, so shapes look right however close in. */
const Y = (lat: number) => -Math.log(Math.tan(Math.PI / 4 + (Math.max(-84, Math.min(84, lat)) * Math.PI) / 360)) / (2 * Math.PI);
const lonAt = (x: number) => ((((x * 360 + 180) % 360) + 360) % 360) - 180;
const latAt = (y: number) => (Math.atan(Math.sinh(-y * 2 * Math.PI)) * 180) / Math.PI;
/** Nobody lives or pins beyond these. */
const TOP = Y(80), BOTTOM = Y(-57);

function decode(line: string): Shape {
  const out: number[] = [], box: Shape['box'] = [9, 9, -9, -9];
  let i = 0, lon = 0, lat = 0;
  const next = () => {
    let v = 0, shift = 0, b;
    do { b = line.charCodeAt(i++) - 63; v |= (b & 31) << shift; shift += 5; } while (b >= 32);
    return v & 1 ? ~(v >> 1) : v >> 1;
  };
  while (i < line.length) {
    lon += next(); lat += next();
    const x = X(lon / 100), y = Y(lat / 100);
    out.push(x, y);
    box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
  }
  return { xy: Float32Array.from(out), box };
}
let world: World | null = null, asked: Promise<World> | null = null;
/** Fetched once, as soon as a game that has maps loads, so it is there before the first map is. */
export const loadWorld = () => (asked ??= import('./geo-data').then((d) => (world = {
  land: d.LAND.map(([c, rings]) => ({ c, rings: rings.map(decode) })), borders: d.BORDERS.map(decode), states: d.STATES.map((l) => l.map(decode)),
  lakes: d.LAKES.map((l) => l.map(decode)), rivers: d.RIVERS.map((l) => l.map(decode)), data: d,
}), (e) => { asked = null; throw e; }));
function useWorld() {
  const [w, set] = useState(world);
  useEffect(() => {
    if (w) return;
    let on = true, t: ReturnType<typeof setTimeout> | undefined;
    const go = () => void loadWorld().then((x) => on && set(x), () => { if (on) t = setTimeout(go, 1500); });
    go();
    return () => { on = false; clearTimeout(t); };
  }, [w]);
  return w;
}

const LAND = ['#b5dc9a', '#f3dd98', '#f3bfa3', '#c3cff0', '#dcc2ea'], SEA = '#4a9acb', INK = '#3f5f49';

function draw(ctx: CanvasRenderingContext2D, world: World, w: number, h: number, v: View, dot: number) {
  const x0 = v.x - w / 2 / v.s, x1 = v.x + w / 2 / v.s, y0 = v.y - h / 2 / v.s, y1 = v.y + h / 2 / v.s, wide = (360 * w) / v.s;
  ctx.fillStyle = SEA;
  ctx.fillRect(0, 0, w, h);
  ctx.lineJoin = ctx.lineCap = 'round';
  // A world to each side, for views across the Pacific.
  for (const k of [-1, 0, 1]) {
    if (k + 0.5 < x0 || k - 0.5 > x1) continue;
    const seen = ({ box: b }: Shape) => b[2] + k > x0 && b[0] + k < x1 && b[3] > y0 && b[1] < y1;
    const trace = ({ xy }: Shape, close: boolean) => {
      let px = 1e9, py = 1e9;
      for (let i = 0, n = xy.length; i < n; i += 2) {
        const x = (xy[i] + k - v.x) * v.s + w / 2, y = (xy[i + 1] - v.y) * v.s + h / 2;
        // Points closer together than this can't be told apart.
        if (i && i < n - 2 && Math.abs(x - px) < 0.7 && Math.abs(y - py) < 0.7) continue;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        px = x; py = y;
      }
      if (close) ctx.closePath();
    };
    const line = (list: Shape[], color: string, width: number, dash: number[] = []) => {
      ctx.beginPath();
      for (const s of list) if (seen(s)) trace(s, false);
      ctx.strokeStyle = color; ctx.lineWidth = width * dot; ctx.setLineDash(dash.map((d) => d * dot)); ctx.stroke(); ctx.setLineDash([]);
    };
    ctx.strokeStyle = INK;
    ctx.lineWidth = (wide > 120 ? 0.8 : 1.4) * dot;
    for (const { c, rings } of world.land) {
      ctx.beginPath();
      let any = false;
      for (const r of rings) if (seen(r) && (r.box[2] - r.box[0]) * v.s + (r.box[3] - r.box[1]) * v.s > 1.5) { trace(r, true); any = true; }
      if (!any) continue;
      ctx.fillStyle = LAND[c];
      ctx.fill('evenodd');
      ctx.stroke();
    }
    if (wide < 80) line(world.rivers[0], SEA, wide < 30 ? 2 : 1.2);
    if (wide < 26) line(world.rivers[1], SEA, 1.2);
    for (const [t, from] of [[0, 200], [1, 90], [2, 34]]) if (wide < from) line(world.states[t], INK, wide < 60 ? 1.5 : 0.9, wide < 60 ? [6, 4] : []);
    line(world.borders, '#26402f', wide > 120 ? 1 : 2.4);
    // Last, so borders and state lines stop at the shore of a lake.
    ctx.fillStyle = SEA; ctx.strokeStyle = INK; ctx.lineWidth = 1 * dot;
    ctx.beginPath();
    for (const l of world.lakes) if (seen(l[0]) && (l[0].box[2] - l[0].box[0]) * v.s > 5) for (const r of l) trace(r, true);
    ctx.fill('evenodd');
    if (wide < 120) ctx.stroke();
  }
}

type Rect = [number, number, number, number];
const clash = (a: Rect, b: Rect) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/** The view that shows all of these, never closer in than `least` degrees across. */
function around(pins: { lat: number; lon: number }[], w: number, h: number, least: number): View {
  const whole = Math.max(w, 1);
  if (!pins.length) return { x: 0, y: (TOP + BOTTOM) / 2, s: whole };
  // Across the Pacific when that is the shorter way round.
  const xs = pins.map((p) => X(p.lon)).sort((a, b) => a - b);
  let cut = 0, gap = xs[0] + 1 - xs[xs.length - 1];
  for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > gap) { gap = xs[i] - xs[i - 1]; cut = i; }
  const left = xs[cut], right = left + 1 - gap, ys = pins.map((p) => Y(p.lat)), top = Math.min(...ys), low = Math.max(...ys);
  const s = Math.max(whole, Math.min((w * 0.68) / Math.max(1e-6, right - left), (h * 0.6) / Math.max(1e-6, low - top), w / (least / 360)));
  // A little low in the frame: the names stand on top of the pins.
  return hold({ x: (left + right) / 2, y: (top + low) / 2 - (h * 0.03) / s, s }, h);
}
function hold(v: View, h: number): View {
  const half = h / 2 / v.s, x = v.x > 0.5 ? v.x - 1 : v.x < -0.5 ? v.x + 1 : v.x;
  return { ...v, x, y: half * 2 >= BOTTOM - TOP ? (TOP + BOTTOM) / 2 : Math.max(TOP + half, Math.min(BOTTOM - half, v.y)) };
}

export function GeoMap({ pins = [], lines = [], names, least = 9, onPin, pin, className = '' }: {
  pins?: GeoPin[]; lines?: [number, number][];
  /** Country and state names: not while people are guessing where something is. */
  names?: boolean;
  /** Never closer in than this many degrees across. */
  least?: number;
  /** Makes it a map to move around and drop a pin on. */
  onPin?: (p: { lat: number; lng: number }) => void; pin?: { lat: number; lng: number } | null; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), world = useWorld();
  const [size, setSize] = useState({ w: 0, h: 0, zoom: 1 }), [moved, setMoved] = useState<View | null>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const look = () => setSize((o) => {
      const w = el.clientWidth, h = el.clientHeight, zoom = w ? el.getBoundingClientRect().width / w : 1;
      return Math.abs(o.w - w) < 1 && Math.abs(o.h - h) < 1 && Math.abs(o.zoom - zoom) < 0.02 ? o : { w, h, zoom };
    });
    look();
    const ro = new ResizeObserver(look);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { w, h } = size, key = JSON.stringify(pins.map((p) => [p.lat, p.lon]));
  const home = useMemo(() => around(pins, w, h, least), [key, w, h, least]);
  const view = moved ? hold(moved, h) : home, dot = Math.max(1, Math.min(2.2, w / 620));
  useLayoutEffect(() => {
    const c = canvas.current, ctx = c?.getContext('2d');
    if (!c || !ctx || !w || !h || !world) return;
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * size.zoom);
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, world, w, h, view, dot);
  }, [world, size, view.x, view.y, view.s]);

  const at = (lat: number, lon: number): [number, number] => {
    let x = X(lon) - view.x;
    x -= Math.round(x);
    return [x * view.s + w / 2, (Y(lat) - view.y) * view.s + h / 2];
  };
  // ---- pins: each name goes where it covers the least
  const px = Math.round(Math.max(13, Math.min(30, w / 34))), spots = pins.map((p) => at(p.lat, p.lon)), r = px * 0.42;
  const taken: Rect[] = spots.map(([x, y]) => [x - r, y - r, x + r, y + r]);
  const tags = pins.map((p, i) => {
    if (!p.label) return null;
    const [x, y] = spots[i], tw = p.label.length * px * 0.6, up = p.star ? r * 1.6 : r;
    const tries: { x: number; y: number; a: 'middle' | 'start' | 'end'; box: Rect }[] = [
      { x, y: y - up - px * 0.4, a: 'middle', box: [x - tw / 2, y - up - px * 1.35, x + tw / 2, y - up - px * 0.15] },
      { x, y: y + up + px * 1.05, a: 'middle', box: [x - tw / 2, y + up + px * 0.1, x + tw / 2, y + up + px * 1.3] },
      { x: x + up + px * 0.4, y: y + px * 0.35, a: 'start', box: [x + up + px * 0.3, y - px * 0.6, x + up + px * 0.4 + tw, y + px * 0.6] },
      { x: x - up - px * 0.4, y: y + px * 0.35, a: 'end', box: [x - up - px * 0.4 - tw, y - px * 0.6, x - up - px * 0.3, y + px * 0.6] },
    ];
    const cost = (b: Rect) => taken.reduce((n, t, j) => n + (j === i ? 0 : clash(b, t)), 0) + (b[0] < 4 || b[2] > w - 4 || b[1] < 4 || b[3] > h - 4 ? tw * px : 0);
    const best = tries.reduce((a, b) => (cost(b.box) < cost(a.box) - 1 ? b : a));
    taken.push(best.box);
    return best;
  });
  // ---- names of places, wherever they fit around the pins
  const words: { t: string; x: number; y: number; big: boolean; px: number }[] = [];
  if (names && world && w) {
    const level = Math.log2(view.s / 256), wide = (360 * w) / view.s, full = [...taken];
    const put = (t: string, lat: number, lon: number, big: boolean) => {
      const [x, y] = at(lat, lon), f = px * (big ? 0.82 : 0.7), tw = t.length * f * (big ? 0.72 : 0.68), b: Rect = [x - tw / 2 - 3, y - f, x + tw / 2 + 3, y + f * 0.5];
      if (b[0] < 2 || b[2] > w - 2 || b[1] < 2 || b[3] > h - 2 || full.some((o) => clash(b, o))) return;
      full.push(b);
      words.push({ t, x, y: y + f * 0.3, big, px: f });
    };
    for (const [t, lat, lon, from] of world.data.COUNTRY_NAMES) if (level + 0.7 >= from) put(t === 'United States of America' ? 'United States' : t, lat, lon, true);
    if (wide < 80) for (const [t, lat, lon] of world.data.STATE_NAMES) put(t, lat, lon, false);
  }

  // ---- moving about
  const live = useRef({ view, w, h }), fingers = useRef(new Map<number, { x: number; y: number }>()), still = useRef(true), glide = useRef(0);
  live.current = { view, w, h };
  useEffect(() => () => cancelAnimationFrame(glide.current), []);
  const near = (v: View, fx: number, fy: number, s: number): View => {
    const size = Math.max(w, Math.min(w * 60, s)), x = v.x + (fx - w / 2) / v.s, y = v.y + (fy - h / 2) / v.s;
    return { x: x - (fx - w / 2) / size, y: y - (fy - h / 2) / size, s: size };
  };
  const go = (to: View | null) => {
    cancelAnimationFrame(glide.current);
    const from = live.current.view, end = to ?? around([], w, h, least), t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 320), e = 1 - (1 - k) ** 3, s = from.s * (end.s / from.s) ** e;
      // Moves as the scale does, so the place it closes in on stays put.
      const m = Math.abs(end.s - from.s) < 1 ? e : (1 / from.s - 1 / s) / (1 / from.s - 1 / end.s);
      setMoved({ x: from.x + (end.x - from.x) * m, y: from.y + (end.y - from.y) * m, s });
      if (k < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  };
  const local = (e: { clientX: number; clientY: number }) => {
    const b = box.current!.getBoundingClientRect(), k = w / b.width;
    return { x: (e.clientX - b.left) * k, y: (e.clientY - b.top) * k };
  };
  const far = view.s < w * 2.5;
  const touch = onPin && {
    onPointerDown: (e: React.PointerEvent) => {
      if ((e.target as Element).closest('button')) return;
      cancelAnimationFrame(glide.current);
      e.currentTarget.setPointerCapture(e.pointerId);
      if (!fingers.current.size) still.current = true;
      fingers.current.set(e.pointerId, local(e));
      if (fingers.current.size > 1) still.current = false;
    },
    onPointerMove: (e: React.PointerEvent) => {
      const f = fingers.current, was = f.get(e.pointerId);
      if (!was) return;
      const now = local(e);
      if (still.current && Math.hypot(now.x - was.x, now.y - was.y) < 7) return;
      still.current = false;
      const other = [...f].find(([id]) => id !== e.pointerId)?.[1], v = live.current.view;
      f.set(e.pointerId, now);
      let next: View;
      if (other) {
        const d0 = Math.hypot(was.x - other.x, was.y - other.y), d1 = Math.hypot(now.x - other.x, now.y - other.y), m0 = { x: (was.x + other.x) / 2, y: (was.y + other.y) / 2 }, m1 = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
        const z = near(v, m0.x, m0.y, v.s * (d1 / Math.max(20, d0)));
        next = { ...z, x: z.x - (m1.x - m0.x) / z.s, y: z.y - (m1.y - m0.y) / z.s };
      } else next = { ...v, x: v.x - (now.x - was.x) / v.s, y: v.y - (now.y - was.y) / v.s };
      live.current.view = hold(next, h);
      setMoved(live.current.view);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const had = fingers.current.delete(e.pointerId);
      if (!had || !still.current || fingers.current.size) return;
      const p = local(e), v = live.current.view;
      // The whole world is too small to aim at: the first tap goes there, the next one pins it.
      if (far) return go(hold({ x: v.x + (p.x - w / 2) / v.s, y: v.y + (p.y - h / 2) / v.s, s: w * 6 }, h));
      onPin({ lat: +latAt(v.y + (p.y - h / 2) / v.s).toFixed(3), lng: +lonAt(v.x + (p.x - w / 2) / v.s).toFixed(3) });
    },
    onPointerCancel: (e: React.PointerEvent) => void fingers.current.delete(e.pointerId),
    onWheel: (e: React.WheelEvent) => { const p = local(e); setMoved(hold(near(live.current.view, p.x, p.y, live.current.view.s * 1.0015 ** -e.deltaY), h)); },
  };
  const dropped = pin && at(pin.lat, pin.lng);
  return (
    <div ref={box} className={`geo ${onPin ? 'live' : ''} ${className}`} role={onPin ? undefined : 'img'} aria-label={onPin ? undefined : `Map${pins.some((p) => p.label) ? ` showing ${pins.map((p) => p.label).filter(Boolean).join(', ')}` : ''}`} {...touch}>
      <canvas ref={canvas} />
      {w > 0 && <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
        {words.map((t) => <text key={t.t + t.x} x={t.x} y={t.y} fontSize={t.px} className={`geo-name ${t.big ? 'big' : ''}`} textAnchor="middle">{t.t}</text>)}
        {lines.map(([a, b], i) => spots[a] && spots[b] && <line key={i} x1={spots[a][0]} y1={spots[a][1]} x2={spots[b][0]} y2={spots[b][1]} pathLength={1} className="geo-line" stroke={pins[b].star ? pins[a].color : undefined} strokeWidth={px * 0.2} style={{ animationDelay: `${0.5 + i * 0.2}s` }} />)}
        {pins.map((p, i) => {
          const [x, y] = spots[i], tag = tags[i];
          // Where it is and how it lands are two layers: an animated transform replaces the one that says where.
          return <g key={i} transform={`translate(${x},${y})`}>
            <g className={`geo-pin ${p.star ? 'star' : ''}`} style={{ animationDelay: `${p.star ? 0.7 : 0.15 + i * 0.12}s` }}>
              <circle r={p.star ? r * 1.5 : r} fill={p.color ?? '#fff'} stroke="#1b1b2f" strokeWidth={px * 0.14} />
              {p.star && <text y={px * 0.42} fontSize={px * 1.2} textAnchor="middle" className="geo-star">★</text>}
              {tag && <text x={tag.x - x} y={tag.y - y} fontSize={px} textAnchor={tag.a} className="geo-tag">{p.label}</text>}
            </g>
          </g>;
        })}
        {dropped && <g transform={`translate(${dropped[0]},${dropped[1]})`}><g key={`${pin!.lat},${pin!.lng}`} className="geo-pin">
          <path d="M0 0C-5 -11 -13 -15 -13 -25A13 13 0 0 1 13 -25C13 -15 5 -11 0 0Z" fill="#ffc93c" stroke="#1b1b2f" strokeWidth={2.5} /><circle cy={-25} r={4.5} fill="#1b1b2f" />
        </g></g>}
      </svg>}
      {onPin && <div className="geo-zoom">
        <button type="button" aria-label="Zoom in" disabled={view.s > w * 55} onClick={() => go(hold(near(view, w / 2, h / 2, view.s * 2), h))}>+</button>
        <button type="button" aria-label="Zoom out" disabled={view.s <= w * 1.01} onClick={() => go(hold(near(view, w / 2, h / 2, view.s / 2), h))}>−</button>
        <button type="button" aria-label="Whole world" disabled={view.s <= w * 1.01} onClick={() => go(null)}>🌍</button>
      </div>}
    </div>
  );
}
