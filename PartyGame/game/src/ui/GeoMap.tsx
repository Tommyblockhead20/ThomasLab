// The map of the real world, for Who Knew's answers and King of the Skill's pins: coasts, countries, states and provinces, lakes
// and rivers, more of them the closer in it is. The land is drawn on a canvas; pins and names sit on top as SVG.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

export interface GeoPin { lat: number; lon: number; label?: string; color?: string; /** The right answer: bigger, with a star, and last to land. */ star?: boolean; /** When it lands, in seconds, instead of one after the other. */ at?: number }
/** Every point of a line, six numbers each: where it is on a globe (x, y, z), its longitude, and its Equal Earth width and height. */
interface Shape { v: Float32Array; /** The middle of it on the globe, and how far round from there it reaches. */ c: Vec; r: number }
type Vec = [number, number, number];
interface World { land: { c: number; rings: Shape[] }[]; borders: Shape[]; states: Shape[][]; lakes: Shape[][]; rivers: Shape[] }
/** The middle of the view, in radians, and how many pixels one radian is there. */
interface View { lon: number; lat: number; s: number }

// NEVER Mercator (owner's rule). Every size is true: Equal Earth for the whole world, turned so the view is in the middle, and
// Lambert's azimuthal equal-area closer in, which is what an atlas would use for one country. In between, one eases into the other.
const RAD = Math.PI / 180, HALF_WIDE = 2.7066, turn = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Equal Earth (Savric, Patterson, Jenny 2018): how wide one radian of longitude is at this latitude, and how high up it goes. */
function equalEarth(lat: number): [number, number] {
  const t = Math.asin((Math.sqrt(3) / 2) * Math.sin(lat)), t2 = t * t, t6 = t2 * t2 * t2;
  return [(2 * Math.sqrt(3) * Math.cos(t)) / (3 * (1.340264 - 0.243318 * t2 + t6 * (0.006251 + 0.034164 * t2))), t * (1.340264 - 0.081106 * t2 + t6 * (0.000893 + 0.003796 * t2))];
}
const vec = (lat: number, lon: number): Vec => [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
/** Nobody lives or pins beyond these. */
const TOP = 80 * RAD, BOTTOM = -57 * RAD, HIGH = equalEarth(TOP)[1], LOW = equalEarth(BOTTOM)[1];

/** Turns a view into a function that places a point, in pixels from its middle. */
function lens(v: View, w: number, h: number) {
  const [sf, cf, sl, cl] = [Math.sin(v.lat), Math.cos(v.lat), Math.sin(v.lon), Math.cos(v.lon)], y0 = equalEarth(v.lat)[1], corner = Math.hypot(w, h) / 2 / v.s;
  /** 1 when close in, 0 for the whole world. */
  const near = Math.max(0, Math.min(1, (1.35 - corner) / 0.55));
  const place = (x: number, y: number, z: number, lon: number, a: number, e: number, out: [number, number]) => {
    let px = 0, py = 0;
    if (near < 1) { px = a * (lon - v.lon); py = y0 - e; }
    if (near > 0) {
      const k = Math.sqrt(2 / Math.max(1e-4, 1 + cf * (cl * x + sl * y) + sf * z)), qx = k * (cl * y - sl * x), qy = -k * (cf * z - sf * (cl * x + sl * y));
      px += (qx - px) * near; py += (qy - py) * near;
    }
    out[0] = px * v.s; out[1] = py * v.s;
  };
  const at = (lat: number, lon: number): [number, number] => {
    const [x, y, z] = vec(lat, lon), [a, e] = equalEarth(lat), out: [number, number] = [0, 0];
    place(x, y, z, v.lon + turn(lon - v.lon), a, e, out);
    return out;
  };
  /** Which place is this many pixels from the middle? Homes in on it. */
  const find = (px: number, py: number): { lat: number; lon: number } => {
    let lat = Math.max(-1.5, Math.min(1.5, v.lat - py / v.s)), lon = v.lon + px / v.s / Math.max(0.2, Math.cos(lat));
    for (let i = 0; i < 14; i++) {
      const [x, y] = at(lat, lon), d = 1e-4, [xa, ya] = at(lat + d, lon), [xo, yo] = at(lat, lon + d), ex = px - x, ey = py - y;
      if (Math.hypot(ex, ey) < 0.05) break;
      const A = (xo - x) / d, B = (xa - x) / d, C = (yo - y) / d, D = (ya - y) / d, det = A * D - B * C || 1e-9, cap = (n: number) => Math.max(-0.5, Math.min(0.5, n));
      lon += cap((ex * D - B * ey) / det);
      lat = Math.max(-1.5, Math.min(1.5, lat + cap((A * ey - C * ex) / det)));
    }
    return { lat, lon: turn(lon) };
  };
  return { near, corner, place, at, find, c: vec(v.lat, v.lon), /** How far round the globe can be seen. */ seen: near === 1 ? 2 * Math.asin(Math.min(1, corner / 2)) * 1.1 : near > 0 ? 2.2 : Math.PI };
}

function decode(line: string): Shape {
  const out: number[] = [], sum: Vec = [0, 0, 0];
  let i = 0, lon = 0, lat = 0;
  const next = () => {
    let v = 0, shift = 0, b;
    do { b = line.charCodeAt(i++) - 63; v |= (b & 31) << shift; shift += 5; } while (b >= 32);
    return v & 1 ? ~(v >> 1) : v >> 1;
  };
  while (i < line.length) {
    lon += next(); lat += next();
    const la = (lat / 100) * RAD, lo = (lon / 100) * RAD, p = vec(la, lo), [a, e] = equalEarth(la);
    out.push(...p, lo, a, e);
    for (const k of [0, 1, 2]) sum[k] += p[k];
  }
  const n = Math.hypot(...sum) || 1, c = sum.map((x) => x / n) as Vec;
  let low = 1;
  for (let k = 0; k < out.length; k += 6) low = Math.min(low, out[k] * c[0] + out[k + 1] * c[1] + out[k + 2] * c[2]);
  return { v: Float32Array.from(out), c, r: Math.acos(Math.max(-1, Math.min(1, low))) };
}
let world: World | null = null, asked: Promise<World> | null = null;
/** Fetched once, as soon as a game that has maps loads, so it is there before the first map is. */
export const loadWorld = () => (asked ??= import('./geo-data').then((d) => (world = {
  land: d.LAND.map(([c, rings]) => ({ c, rings: rings.map(decode) })), borders: d.BORDERS.map(decode), states: d.STATES.map((l) => l.map(decode)),
  lakes: d.LAKES.map((l) => l.map(decode)), rivers: d.RIVERS.map(decode),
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

const LAND = ['#b5dc9a', '#f3dd98', '#f3bfa3', '#c3cff0', '#dcc2ea'], SEA = '#4a9acb', SPACE = '#2f6f9b', INK = '#3f5f49';
/** How many degrees across the view is. */
const across = (w: number, v: View) => (w / v.s < 3.4 ? (4 * Math.asin(w / v.s / 4)) / RAD : 360);

function draw(ctx: CanvasRenderingContext2D, world: World, w: number, h: number, v: View, dot: number) {
  const L = lens(v, w, h), wide = across(w, v), out: [number, number] = [0, 0], flat = L.near === 0;
  ctx.fillStyle = flat ? SPACE : SEA;
  ctx.fillRect(0, 0, w, h);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.save();
  if (flat) {
    // The whole world has an edge: half way round from the middle.
    ctx.beginPath();
    for (const side of [-1, 1]) for (let i = 0; i <= 60; i++) {
      const [a, e] = equalEarth(side * (-90 + i * 3) * RAD);
      ctx.lineTo(w / 2 - side * a * Math.PI * v.s, h / 2 + (equalEarth(v.lat)[1] - e) * v.s);
    }
    ctx.closePath();
    ctx.fillStyle = SEA;
    ctx.fill();
    ctx.clip();
  }
  const seen = (s: Shape) => L.seen + s.r >= Math.PI || s.c[0] * L.c[0] + s.c[1] * L.c[1] + s.c[2] * L.c[2] > Math.cos(L.seen + s.r);
  const trace = ({ v: p, c }: Shape, close: boolean) => {
    const mid = Math.atan2(c[1], c[0]), shift = v.lon + turn(mid - v.lon) - mid;
    // Something lying across the edge of the world is drawn at both ends, and the edge cuts it.
    for (const more of flat ? [0, 2 * Math.PI, -2 * Math.PI] : [0]) {
      let px = 1e9, py = 1e9;
      for (let i = 0, n = p.length; i < n; i += 6) {
        L.place(p[i], p[i + 1], p[i + 2], p[i + 3] + shift + more, p[i + 4], p[i + 5], out);
        const x = out[0] + w / 2, y = out[1] + h / 2;
        if (i === 0 && more && (x < -w || x > 2 * w)) break;
        // Points closer together than this can't be told apart.
        if (i && i < n - 6 && Math.abs(x - px) < 1 && Math.abs(y - py) < 1) continue;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        px = x; py = y;
      }
      if (close) ctx.closePath();
    }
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
    for (const r of rings) if (r.r * v.s > 1 && seen(r)) { trace(r, true); any = true; }
    if (!any) continue;
    ctx.fillStyle = LAND[c];
    ctx.fill('evenodd');
    ctx.stroke();
  }
  if (wide < 70) line(world.rivers, SEA, wide < 30 ? 1.8 : 1.1);
  for (const [t, from] of [[0, 200], [1, 90]]) if (wide < from) line(world.states[t], INK, wide < 60 ? 1.5 : 0.9, wide < 60 ? [6, 4] : []);
  line(world.borders, '#26402f', wide > 120 ? 1 : 2.4);
  // Last, so borders and state lines stop at the shore of a lake.
  ctx.fillStyle = SEA; ctx.strokeStyle = INK; ctx.lineWidth = 1 * dot;
  ctx.beginPath();
  for (const l of world.lakes) if (l[0].r * v.s > 3 && seen(l[0])) for (const r of l) trace(r, true);
  ctx.fill('evenodd');
  if (wide < 120) ctx.stroke();
  ctx.restore();
}

type Rect = [number, number, number, number];
const clash = (a: Rect, b: Rect) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/** The whole world, less a strip of empty Pacific at each end. */
const least = (w: number) => (w * 1.12) / (2 * HALF_WIDE);
/** The view that shows all of these, never closer in than `closest` degrees across. */
function around(pins: { lat: number; lon: number }[], w: number, h: number, closest: number): View {
  const whole = least(Math.max(w, 1));
  if (!pins.length) return hold({ lon: 0, lat: 0, s: whole }, w, h);
  // Across the Pacific when that is the shorter way round.
  const xs = pins.map((p) => p.lon * RAD).sort((a, b) => a - b);
  let cut = 0, gap = xs[0] + 2 * Math.PI - xs[xs.length - 1];
  for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > gap) { gap = xs[i] - xs[i - 1]; cut = i; }
  const ys = pins.map((p) => p.lat * RAD), most = w / (4 * Math.sin((closest * RAD) / 4));
  let v: View = { lon: turn(xs[cut] + (2 * Math.PI - gap) / 2), lat: (Math.min(...ys) + Math.max(...ys)) / 2, s: whole * 2 };
  // The shape of the map depends on where it is looking from, so it takes a few looks to frame it.
  for (let i = 0; i < 6; i++) {
    const L = lens(v, w, h), at = pins.map((p) => L.at(p.lat * RAD, p.lon * RAD)), px = at.map((p) => p[0]), py = at.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...px), Math.max(...px), Math.min(...py), Math.max(...py)];
    const s = Math.max(whole, Math.min(most, (v.s * w * 0.68) / Math.max(1e-6, x1 - x0), (v.s * h * 0.6) / Math.max(1e-6, y1 - y0)));
    // A little low in the frame: the names stand on top of the pins.
    v = { ...L.find((x0 + x1) / 2, (y0 + y1) / 2 - (h * 0.03 * v.s) / s), s };
  }
  // Off the edge of the usual map only for a pin that is out there, such as one of the poles.
  const usual = hold(v, w, h), L = lens(usual, w, h);
  return pins.every((p) => { const [x, y] = L.at(p.lat * RAD, p.lon * RAD); return Math.abs(x) < w * 0.46 && y > -h * 0.42 && y < h * 0.47; }) ? usual : v;
}
/** Keeps the view on the inhabited world. */
function hold(v: View, w: number, h: number): View {
  const s = Math.max(least(w), Math.min(least(w) * 60, v.s)), half = h / 2 / s;
  // From a height on the map back to its latitude.
  const back = (y: number) => { let lat = y; for (let i = 0; i < 12; i++) { const d = 1e-4, e = equalEarth(lat)[1]; lat = Math.max(-1.5, Math.min(1.5, lat - (e - y) / ((equalEarth(lat + d)[1] - e) / d))); } return lat; };
  // Closer in the edges of the map no longer matter, so it can look straight at the far north.
  const near = lens({ ...v, s }, w, h).near, low = back(LOW + half), high = back(HIGH - half);
  return { s, lon: turn(v.lon), lat: half * 2 >= HIGH - LOW ? back((HIGH + LOW) / 2) : Math.max(low + (Math.min(low, -48 * RAD) - low) * near, Math.min(high + (Math.max(high, 74 * RAD) - high) * near, v.lat)) };
}

export function GeoMap({ pins = [], lines = [], closest = 9, onPin, pin, className = '' }: {
  pins?: GeoPin[]; lines?: [number, number][];
  /** Never closer in than this many degrees across. */
  closest?: number;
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
  const home = useMemo(() => around(pins, w, h, closest), [key, w, h, closest]);
  const view = moved ? hold(moved, w, h) : home, dot = Math.max(1, Math.min(2.2, w / 620));
  useLayoutEffect(() => {
    const c = canvas.current, ctx = c?.getContext('2d');
    if (!c || !ctx || !w || !h || !world) return;
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * size.zoom);
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, world, w, h, view, dot);
  }, [world, size, view.lon, view.lat, view.s]);

  const eye = lens(view, w, h);
  const at = (lat: number, lon: number): [number, number] => { const [x, y] = eye.at(lat * RAD, lon * RAD); return [x + w / 2, y + h / 2]; };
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
  // ---- moving about
  const live = useRef({ view, w, h }), fingers = useRef(new Map<number, { x: number; y: number }>()), still = useRef(true), glide = useRef(0);
  live.current = { view, w, h };
  useEffect(() => () => cancelAnimationFrame(glide.current), []);
  /** The view at this scale that has the place now under `from` under `to`. */
  const carry = (v: View, from: { x: number; y: number }, to: { x: number; y: number }, s = v.s): View => {
    const g = lens(v, w, h).find(from.x - w / 2, from.y - h / 2);
    let n = hold({ ...v, s }, w, h);
    for (let i = 0; i < 4; i++) {
      const L = lens(n, w, h), [x, y] = L.at(g.lat, g.lon);
      n = { ...L.find(x - (to.x - w / 2), y - (to.y - h / 2)), s: n.s };
    }
    return hold(n, w, h);
  };
  const go = (to: View | null) => {
    cancelAnimationFrame(glide.current);
    const from = live.current.view, end = to ?? around([], w, h, closest), t0 = performance.now(), dLon = turn(end.lon - from.lon);
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 320), e = 1 - (1 - k) ** 3, s = from.s * (end.s / from.s) ** e;
      // Moves as the scale does, so the place it closes in on stays put.
      const m = Math.abs(end.s / from.s - 1) < 0.01 ? e : (1 / from.s - 1 / s) / (1 / from.s - 1 / end.s);
      setMoved({ lon: from.lon + dLon * m, lat: from.lat + (end.lat - from.lat) * m, s });
      if (k < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  };
  const local = (e: { clientX: number; clientY: number }) => {
    const b = box.current!.getBoundingClientRect(), k = w / b.width;
    return { x: (e.clientX - b.left) * k, y: (e.clientY - b.top) * k };
  };
  const base = least(w), far = view.s < base * 2.5;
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
      if (other) {
        const d0 = Math.hypot(was.x - other.x, was.y - other.y), d1 = Math.hypot(now.x - other.x, now.y - other.y);
        live.current.view = carry(v, { x: (was.x + other.x) / 2, y: (was.y + other.y) / 2 }, { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }, v.s * (d1 / Math.max(20, d0)));
      } else live.current.view = carry(v, was, now);
      setMoved(live.current.view);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const had = fingers.current.delete(e.pointerId);
      if (!had || !still.current || fingers.current.size) return;
      const p = local(e), v = live.current.view, g = lens(v, w, h).find(p.x - w / 2, p.y - h / 2);
      // The whole world is too small to aim at: the first tap goes there, the next one pins it.
      if (far) return go(hold({ ...g, s: base * 6 }, w, h));
      onPin({ lat: +(g.lat / RAD).toFixed(3), lng: +(g.lon / RAD).toFixed(3) });
    },
    onPointerCancel: (e: React.PointerEvent) => void fingers.current.delete(e.pointerId),
    onWheel: (e: React.WheelEvent) => { const p = local(e), v = live.current.view; setMoved(carry(v, p, p, v.s * 1.0015 ** -e.deltaY)); },
  };
  const dropped = pin && at(pin.lat, pin.lng);
  return (
    <div ref={box} className={`geo ${onPin ? 'live' : ''} ${className}`} role={onPin ? undefined : 'img'} aria-label={onPin ? undefined : `Map${pins.some((p) => p.label) ? ` showing ${pins.map((p) => p.label).filter(Boolean).join(', ')}` : ''}`} {...touch}>
      <canvas ref={canvas} />
      {w > 0 && <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
        {lines.map(([a, b], i) => spots[a] && spots[b] && <line key={i} x1={spots[a][0]} y1={spots[a][1]} x2={spots[b][0]} y2={spots[b][1]} pathLength={1} className="geo-line" stroke={pins[b].star ? pins[a].color : undefined} strokeWidth={px * 0.2} style={{ animationDelay: `${pins[a].at !== undefined ? pins[a].at! + 0.3 : 0.5 + i * 0.2}s` }} />)}
        {pins.map((p, i) => {
          const [x, y] = spots[i], tag = tags[i];
          // Where it is and how it lands are two layers: an animated transform replaces the one that says where.
          return <g key={i} transform={`translate(${x},${y})`}>
            <g className={`geo-pin ${p.star ? 'star' : ''}`} style={{ animationDelay: `${p.at ?? (p.star ? 0.7 : 0.15 + i * 0.12)}s` }}>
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
        <button type="button" aria-label="Zoom in" disabled={view.s > base * 55} onClick={() => go(hold({ ...view, s: view.s * 2 }, w, h))}>+</button>
        <button type="button" aria-label="Zoom out" disabled={view.s <= base * 1.01} onClick={() => go(hold({ ...view, s: view.s / 2 }, w, h))}>−</button>
        <button type="button" aria-label="Whole world" disabled={view.s <= base * 1.01} onClick={() => go(null)}>🌍</button>
      </div>}
    </div>
  );
}
