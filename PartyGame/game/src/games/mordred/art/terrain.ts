// Paints the quest maps: a page of an old atlas, 1920 by 1024. The land is worked out first (how high, how wet, how wooded), washed with
// colour and lit from the top left; then coasts, woods and mountains are inked on, and last Camelot and wherever the quest ends. The places
// in between and the roads to them come out of the fog as the party rides, so they are drawn over the top (Map.tsx), like whatever moves.
// All the painting knows is how many places there are at each stop (`rows`), and it keeps the ground they stand on dry and clear. It takes a
// few seconds, a few milliseconds a frame, so nothing on screen stutters.
import { Rng } from '../../../../shared/rng';
import { C, deadwood, dim, INK, L, lit, oak, P, pine, reeds, rock, tuft } from './ink';
import { CASTLE_ART, GOAL_ART } from './places';

export const MAP_W = 1920, MAP_H = 1024;
/** Where a quest ends, as a place number. More than any map has. */
export const GOAL = 99;
const CAMP = -1;
export interface Point { x: number; y: number }
type Line = [number, number][];

const ENDS: [camp: Line[0], goal: Line[0]][] = [[[118, 620], [1360, 545]], [[118, 500], [1370, 640]], [[118, 660], [1360, 520]], [[118, 540], [1365, 610]], [[118, 730], [1365, 510]]];
export const endOf = (quest: number, n: number): Point => { const [x, y] = ENDS[quest][n === CAMP ? 0 : 1]; return { x, y }; };
/** Where a place stands: `layer` stops from camp, and `lane` rows above (-) or below the middle of its column. A little out of line, so it looks like country. */
export function standAt(quest: number, rows: number[], layer: number, lane: number): Point {
  const wide = rows.length > 3 ? [345, 588, 831, 1074] : [405, 735, 1065], n = rows[layer - 1], gap = n > 1 ? Math.min(270, 620 / (n - 1)) : 0, r = new Rng(quest * 900 + layer * 70 + Math.round(lane * 2 + 20)), odd = Math.round(lane + (n - 1) / 2) % 2 ? 1 : -1;
  return { x: wide[layer - 1] + odd * (n > 4 ? 16 : 5) + r.range(-10, 10), y: 592 + lane * gap + r.range(-1, 1) * Math.min(15, gap * 0.07) };
}
/** How big the places are drawn: smaller where they stand close together. */
export const sizeFor = (rows: number[]) => Math.min(rows.length > 3 ? 0.8 : 0.94, [0.94, 0.94, 0.94, 0.94, 0.86, 0.77, 0.7][Math.max(...rows)] ?? 0.7);
/** The road between two places, as a run of points: a lazy wander rather than a ruled line. */
export function roadPoints(p: Point, q: Point): Point[] {
  const r = new Rng(Math.round(p.x * 7 + p.y * 13 + q.x * 3 + q.y * 5)), dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, sway = Math.min(34, len * 0.1);
  const k1 = r.range(-sway, sway), k2 = -k1 * r.range(0.4, 1.1) + r.range(-10, 10), out: Point[] = [];
  const c1 = { x: p.x + dx * 0.33 + nx * k1, y: p.y + dy * 0.33 + ny * k1 }, c2 = { x: p.x + dx * 0.67 + nx * k2, y: p.y + dy * 0.67 + ny * k2 };
  for (let i = 0; i <= 26; i++) {
    const t = i / 26, u = 1 - t;
    out.push({ x: u * u * u * p.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * q.x, y: u * u * u * p.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * q.y });
  }
  return out;
}
/** Somewhere on the map, and how to find it: camp is stop 0, and the far end comes after the last stop. */
export interface Stand extends Point { n: number; layer: number; lane: number }
/** The road from one of them to the next. One that skips a stop goes round the outside of it. */
export function roadOf(quest: number, rows: number[], a: Stand, b: Stand): Point[] {
  if (b.layer - a.layer < 2) return roadPoints(a, b);
  const l = Math.round((a.layer + b.layer) / 2), side = a.lane + b.lane > 0 ? 1 : -1, p = standAt(quest, rows, l, (side * (rows[l - 1] - 1)) / 2), cx = 2 * p.x - (a.x + b.x) / 2, cy = 2 * (p.y + side * (side < 0 ? 62 : 82)) - (a.y + b.y) / 2;
  return Array.from({ length: 27 }, (_, i) => { const t = i / 26, u = 1 - t; return { x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y }; });
}
export const pathOf = (pts: Point[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');

// ---------------------------------------------------------------- the lie of the land

/** Smooth noise, about -1 to 1. */
function noiseOf(seed: number) {
  const r = new Rng(seed), perm = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256);
  const base = r.shuffle(Array.from({ length: 256 }, (_, i) => i));
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
  for (let i = 0; i < 256; i++) { const a = r.next() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const at = (x: number, y: number) => {
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const h = (i: number, j: number, px: number, py: number) => { const k = perm[perm[(X + i) & 255] + ((Y + j) & 255)]; return gx[k] * px + gy[k] * py; };
    const a = h(0, 0, fx, fy), b = h(1, 0, fx - 1, fy), c = h(0, 1, fx, fy - 1), d = h(1, 1, fx - 1, fy - 1);
    return (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v) * 1.5;
  };
  return { at, fbm(x: number, y: number, n: number) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < n; i++) { s += a * at(x * f, y * f); a *= 0.5; f *= 2.03; } return s; } };
}
const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
/** How far a point is from a river. Anything over 60 only counts as far away. */
function toLine(x: number, y: number, line: Line) {
  let best = 1e9;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i];
    if ((x < ax - 60 && x < bx - 60) || (x > ax + 60 && x > bx + 60) || (y < ay - 60 && y < by - 60) || (y > ay + 60 && y > by + 60)) continue;
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}
/** Rounds the corners off a river. */
function flow(line: Line, times = 3): Line {
  for (let k = 0; k < times; k++) line = line.flatMap((p, i): Line => { const n = line[i + 1]; return !n ? [p] : [...(i ? [] : [p]), [p[0] * 0.75 + n[0] * 0.25, p[1] * 0.75 + n[1] * 0.25], [p[0] * 0.25 + n[0] * 0.75, p[1] * 0.25 + n[1] * 0.75]]; });
  return line;
}

type RGB = [number, number, number];
interface Region {
  /** Above 0 is land, and about 160 pixels of slope to 1. `n` is a little noise to roughen it with. */
  land: (x: number, y: number, n: number) => number;
  rivers: { line: Line; wide: number }[];
  wood: (x: number, y: number) => number;
  peaks: (x: number, y: number) => number;
  relief: number;
  low: RGB; mid: RGB; high: RGB; shore: RGB; shallow: RGB; deep: RGB;
  /** Worn earth: the roads and the yards they run into. */
  earth: string; earthD: string;
  /** The light everything here is seen in. */
  light: string;
  trees: string[]; hills: string[]; bits: string[];
  names: { text: string; x: number; y: number; size: number; bend?: number; sea?: boolean }[];
  /** Left bare for them: middle x, middle y, half width, half height. */
  keep?: number[][];
  /** Fields and other flourishes, before anything is inked on top. */
  extra?: (c: CanvasRenderingContext2D) => void;
}

/** What something small stands in. */
const foot = (inner: string, w = 17) => `<ellipse cx="${w * 0.45}" cy="0" rx="${w}" ry="${w * 0.27}" fill="#2d2013" opacity=".2"/>${inner}`;
const crag = (a: string, snow: string | null, v: number) => {
  const shape = ['M-62 20L-40 -14L-30 -10L-6 -62L6 -50L14 -56L38 -12L46 -16L64 20Q0 30 -62 20z', 'M-58 20L-34 -30L-22 -22L-2 -48L12 -72L30 -36L38 -40L60 20Q0 28 -58 20z', 'M-66 20L-46 -8L-36 -38L-26 -30L-14 -44L2 -28L16 -58L34 -20L44 -24L66 20Q0 30 -66 20z'][v];
  const dark = ['M-6 -62L6 -50L14 -56L38 -12L46 -16L64 20Q36 26 10 26Q18 -4 4 -22Q6 -40 -6 -62z', 'M12 -72L30 -36L38 -40L60 20Q36 25 14 25Q24 -10 10 -30Q16 -52 12 -72z', 'M16 -58L34 -20L44 -24L66 20Q40 26 20 26Q26 0 14 -16Q20 -38 16 -58z'][v];
  const cap = ['M-6 -62L6 -50L14 -56L24 -36L14 -40L6 -30L-3 -40L-16 -36z', 'M12 -72L26 -44L17 -48L10 -38L2 -50L-2 -48z', 'M16 -58L27 -34L18 -38L11 -30L6 -38zM-36 -38L-26 -30L-22 -34L-26 -20L-34 -24L-41 -23z'][v];
  return P(shape, a) + dim(dark, 0.3) + (snow ? P(cap, snow, 1.6) : '') + L(['M18 -28l10 18M24 -34l14 26M12 -12l8 18M-22 -20l-10 18M-12 -34l-7 14', 'M26 -30l12 26M34 -28l12 26M20 -8l8 20M-14 -28l-10 22', 'M26 -20l12 24M34 -10l10 20M22 2l6 14M-30 -20l-10 20M-14 -30l-8 18'][v], INK, 1.5, 'opacity=".55"');
};
const fade = (a: string) => { const id = 'f' + a.slice(1); return [`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="${a}"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></linearGradient></defs>`, `url(#${id})`]; };
const down = (a: string, w = 1) => { const [defs, fill] = fade(a); return defs + P(`M${-50 * w} 14Q${-26 * w} -20 ${2 * w} -20Q${30 * w} -18 ${52 * w} 14z`, fill, 0) + `<path d="M${6 * w} -20Q${30 * w} -17 ${50 * w} 11Q${30 * w} 10 ${20 * w} 2Q${20 * w} -10 ${6 * w} -20z" fill="#2b1836" opacity=".13"/>` + L(`M${-47 * w} 10Q${-26 * w} -20 ${2 * w} -20Q${30 * w} -18 ${49 * w} 10`, INK, 2) + L(`M${18 * w} -11l${5 * w} 9M${26 * w} -7l${5 * w} 9M${34 * w} -1l${4 * w} 7`, INK, 1.4, 'opacity=".5"'); };
const mesa = (a: string) => P('M-50 16L-40 -26Q-20 -32 6 -30L34 -26L48 16Q0 24 -50 16z', a) + dim('M10 -30L34 -26L48 16Q28 20 14 20z', 0.28) + L('M-44 -10H40M-46 2H44M-26 -26v10M-8 -28v9M22 -24v12', INK, 1.4, 'opacity=".5"');
const dune = (a: string) => fade(a)[0] + P('M-50 12Q-20 -18 6 -14Q14 -4 50 12z', fade(a)[1], 0) + L('M-46 8Q-20 -18 6 -14Q14 -4 46 8M6 -14Q14 -2 2 8', INK, 1.8) + dim('M6 -14Q14 -4 46 8Q18 11 2 11Q14 0 6 -14z', 0.2);
const boulder = (snow: boolean) => rock(0, 0, 0.8, '#a9aeb8') + (snow ? P('M-9 -9Q-4 -14 3 -14Q9 -11 10 -7Q0 -10 -9 -9z', C.snow, 0) : '');
const cow = P('M-11 0v-8M-5 0v-7M6 0v-7M11 0v-8', 'none', 2.2) + P('M-14 -7Q-15 -17 -5 -17H9L17 -21L21 -15L15 -11Q14 -6 8 -6H-9Q-13 -5 -14 -7z', '#fbf4e4', 1.7) + P('M-6 -17q5 5 9 0zM6 -9q4 -5 7 1z', '#7a4a2c', 0);
const ship = P('M-34 -6Q0 4 36 -10Q30 14 16 15H-18Q-30 12 -34 -6z', C.wood) + L('M-6 -4V-62M16 -4V-48', INK, 3) + P('M-28 -54Q-6 -46 16 -54Q22 -34 14 -16Q-6 -10 -26 -16Q-20 -34 -28 -54z', '#f6ecd2') + P('M-8 -50h5v13h13v5h-13v14h-5v-14h-13v-5h13z', C.red, 0) + P('M6 -44Q18 -40 30 -44Q34 -28 28 -14Q18 -10 8 -13z', '#efe0bd') + P('M-6 -62l16 -5l-4 7l4 6l-16 0z', C.red, 1.6) + L('M-44 18q9 -6 18 0t18 0t18 0t18 0t18 0', '#eefaf8', 2.6);
const serpent = P('M-58 10Q-56 -20 -38 -20Q-22 -18 -24 10zM-16 10Q-14 -14 0 -14Q14 -12 12 10zM20 10Q18 -20 26 -34Q24 -50 38 -52Q54 -52 60 -40Q52 -34 42 -36Q36 -26 40 10z', '#5f9187') + P('M-58 10q-14 -4 -18 -16q10 0 18 6z', '#5f9187') + dim('M-36 -20Q-22 -18 -24 10H-32Q-28 -10 -36 -20zM2 -14Q14 -12 12 10H4Q8 -6 2 -14z', 0.24) + L('M-48 -14l-3 -7M-38 -20l1 -8M-28 -14l5 -6M0 -14l1 -7M28 -34l-7 -3M28 -22l-7 0', INK, 2.6) + `<circle cx="44" cy="-44" r="2.200" fill="${INK}"/>` + L('M-70 14q9 -6 18 0t18 0t18 0t18 0t18 0t18 0t18 0', '#eefaf8', 2.6);
const wave = L('M-12 0q6 -6 12 0t12 0', '#f4fffc', 2.2, 'opacity=".8"');
const crack = L('M-24 -4L-10 2L-2 -4L10 4L24 0M-10 2L-6 12M10 4L16 -8', '#8a6238', 2, 'opacity=".6"');

const field = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number, col: string, rows: string) => {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-w / 2, -h / 2 + 5); c.lineTo(w / 2 - 6, -h / 2); c.lineTo(w / 2, h / 2 - 4); c.lineTo(-w / 2 + 6, h / 2); c.closePath();
  c.fillStyle = col; c.globalAlpha = 0.8; c.fill(); c.save(); c.clip(); c.strokeStyle = rows; c.globalAlpha = 0.55; c.lineWidth = 2;
  for (let i = -h / 2 + 5; i < h / 2; i += 7) { c.beginPath(); c.moveTo(-w / 2, i); c.quadraticCurveTo(0, i + 5, w / 2, i - 2); c.stroke(); }
  c.restore(); c.globalAlpha = 0.8; c.strokeStyle = '#5c6b34'; c.lineWidth = 3.4; c.setLineDash([5, 4]); c.stroke(); c.restore();
};
const riverQ0 = flow([[262, -30], [225, 150], [248, 330], [225, 480], [262, 612], [240, 745], [215, 860], [262, 1060]]);
const streamQ2 = flow([[955, -30], [967, 140], [925, 330], [967, 480], [933, 690], [971, 850], [940, 1060]]);
const riverQ4 = flow([[235, -30], [240, 120], [262, 230], [268, 310], [235, 372], [160, 385], [60, 432], [-40, 420]]);

/** The country was laid out when the quests ended 85 nearer; this carries the far side of it along with them. */
const east = (x: number) => x - 85 * Math.max(0, Math.min(1, (x - 900) / 400));
const REGIONS = ([
  { // Cornwall in high summer, and the sea
    land: (x, y, n) => Math.min(0.9, (1235 + 175 * bump(0, y, 0, 545, 1, 95) + 60 * Math.sin(y / 130) - x) / 165 + n * 0.8), rivers: [{ line: riverQ0, wide: 13 }], relief: 1,
    wood: (x, y) => 1.05 * bump(x, y, 480, 930, 330, 120) + 0.95 * bump(x, y, 900, 940, 260, 100) + 0.8 * bump(x, y, 560, 150, 230, 90) + 0.7 * bump(x, y, 850, 460, 90, 70) + 0.75 * bump(x, y, 60, 860, 130, 150) + 0.6 * bump(x, y, 90, 220, 120, 130), peaks: () => 0,
    low: [186, 200, 122], mid: [160, 184, 104], high: [203, 203, 140], earth: '#e6d09a', earthD: '#c9ab6c', light: '#ffe48a', shore: [232, 214, 160], shallow: [150, 200, 200], deep: [78, 138, 158],
    trees: [oak(0, 0, 1, C.leaf), oak(0, 0, 1, C.leafL), oak(0, 0, 1, C.leafD), oak(0, 0, 1, C.leaf), pine(0, 0, 0.9)], hills: [down('#a9bf72'), down('#b5c67c')], bits: [tuft(0, 0, 0.9), tuft(0, 0, 0.9), cow, rock(0, 0, 0.5)],
    names: [{ text: 'THE HONEYWOOD', x: 560, y: 988, size: 27, bend: 14 }, { text: 'WEST MARCH', x: 160, y: 236, size: 21, bend: -8 }, { text: 'THE SUNDERED SEA', x: 1640, y: 720, size: 36, bend: -30, sea: true }],
    extra: (c) => { field(c, 548, 372, 92, 58, 0.12, '#d9c46a', '#a8893a'); field(c, 838, 215, 100, 60, -0.12, '#b9c86c', '#7e9444'); field(c, 540, 700, 98, 60, -0.1, '#c9b35c', '#a08034'); field(c, 835, 700, 90, 56, 0.16, '#b5cc70', '#7e9444'); },
  },
  { // the lake country: more water than land
    land: (x, y, n) => Math.min(0.8, (Math.hypot((x - 945) / 440, (y - 600) / 262) - 1) * 2.1 + n * 1.15) - 1.6 * bump(x + n * 90, y - n * 60, 235, 775, 90, 46) - 1.6 * bump(x - n * 80, y + n * 60, 250, 235, 76, 40) - 1.5 * bump(x + n * 260, y - n * 170, 1700, 380, 210, 130) + 1.9 * bump(x, y, 860, 455, 48, 26) + 1.8 * bump(x, y, 1130, 740, 60, 28),
    rivers: [{ line: flow([[-30, 330], [90, 350], [250, 240], [420, 420], [560, 480]]), wide: 9 }, { line: flow([[1415, 720], [1500, 860], [1610, 930], [1680, 1060]]), wide: 12 }], relief: 0.55,
    wood: (x, y) => 0.75 * bump(x, y, 560, 170, 300, 80) + 0.7 * bump(x, y, 190, 940, 240, 90) + 0.6 * bump(x, y, 1190, 250, 170, 90) + 0.6 * bump(x, y, 840, 985, 260, 46), peaks: () => 0,
    low: [178, 196, 146], mid: [160, 186, 138], high: [198, 206, 164], earth: '#dccf9f', earthD: '#b9aa76', light: '#a8dccb', shore: [206, 206, 162], shallow: [166, 208, 204], deep: [92, 148, 162],
    trees: [oak(0, 0, 0.95, '#7f9f6a'), oak(0, 0, 0.95, '#93b07a'), pine(0, 0, 0.9, '#527a63'), oak(0, 0, 0.9, '#6b8c5c')], hills: [down('#a4b98a')], bits: [reeds(0, 0, 0.62), reeds(0, 0, 0.62), reeds(0, 0, 0.55), tuft(0, 0, 0.9)],
    names: [{ text: 'SEDGEMOOR', x: 150, y: 905, size: 23, bend: -10 }, { text: 'THE DROWNED MERE', x: 1680, y: 385, size: 24, bend: 12, sea: true }],
  },
  { // the green downs
    land: () => 0.7, rivers: [{ line: streamQ2, wide: 9 }], relief: 1.05,
    wood: (x, y) => 0.95 * bump(x, y, 1130, 940, 200, 90) + 0.95 * bump(x, y, 1190, 250, 170, 100) + 0.7 * bump(x, y, 200, 300, 130, 110) + 0.75 * bump(x, y, 1440, 640, 190, 200) + 0.6 * bump(x, y, 540, 985, 200, 50), peaks: (x, y) => 0.55 * bump(x, y, 1650, 220, 300, 130) + 0.5 * bump(x, y, 850, 130, 400, 40),
    low: [170, 192, 104], mid: [150, 182, 92], high: [204, 210, 134], earth: '#e3d199', earthD: '#c2ab6b', light: '#eaf08c', shore: [196, 200, 130], shallow: [150, 200, 196], deep: [96, 156, 166],
    trees: [oak(0, 0, 1, C.leaf), oak(0, 0, 1, C.leafL), oak(0, 0, 1, C.leafD), pine(0, 0, 0.9), pine(0, 0, 0.9, C.pineD)], hills: [down('#a3bd68'), down('#aec774'), down('#99b45f', 1.25)], bits: [tuft(0, 0, 0.9), tuft(0, 0, 0.9), rock(0, 0, 0.45)],
    names: [{ text: 'THE LONG DOWNS', x: 168, y: 236, size: 20, bend: -8 }, { text: 'GREEN MARCHES', x: 1355, y: 800, size: 25, bend: 12 }],
    keep: [[180, 455, 100, 50]],
    extra: (c) => { field(c, 250, 890, 104, 60, 0.12, '#bcd077', '#86a04a'); field(c, 545, 235, 96, 56, -0.1, '#d3c266', '#a08c3c'); chalkHorse(c, 180, 452); },
  },
  { // the waste, and the one lake left in it
    land: (x, y, n) => Math.min(0.8, (Math.hypot((x - 1300) / 205, (y - 668) / 78) - 1) * 1.6 + n * 0.5), rivers: [], relief: 0.9,
    wood: (x, y) => 0.4 * bump(x, y, 1330, 800, 160, 50) + 0.3 * bump(x, y, 1390, 520, 90, 60), peaks: (x, y) => 0.8 * bump(x, y, 700, 130, 560, 42) + 0.75 * bump(x, y, 1650, 860, 250, 120) + 0.7 * bump(x, y, 120, 900, 160, 90) + 0.6 * bump(x, y, 1620, 250, 200, 110),
    low: [226, 194, 138], mid: [214, 176, 116], high: [238, 214, 164], earth: '#f0dcae', earthD: '#d2ab72', light: '#ffc060', shore: [186, 184, 122], shallow: [150, 198, 196], deep: [88, 146, 158],
    trees: [deadwood(0, 0, 0.75), deadwood(0, 0, 0.65), oak(0, 0, 0.75, '#9a9a58')], hills: [dune('#e6c88e'), dune('#dcbb7e'), mesa('#cf9a63')], bits: [crack, crack, crack, rock(0, 0, 0.5, '#c9ab82'), dune('#e6c88e'), tuft(0, 0, 0.8, '#a08a4a')],
    names: [{ text: 'THE WASTE LAND', x: 168, y: 236, size: 20, bend: -8 }, { text: 'DUST SEA', x: 1275, y: 895, size: 26, bend: 12 }],
    extra: (c) => { const line = flow([[560, -30], [600, 180], [545, 420], [600, 700], [540, 880], [570, 1060]]); for (const [w, col, a] of [[30, '#b98d55', 0.5], [22, '#efd9a8', 0.75]] as const) stroke(c, line, w, col, a); },
  },
  { // the mountains in winter
    land: () => 0.75, rivers: [{ line: riverQ4, wide: 14 }], relief: 1.15,
    wood: (x, y) => 0.75 * bump(x, y, 230, 850, 150, 90) + 0.6 * bump(x, y, 840, 720, 110, 60) + 0.7 * bump(x, y, 1130, 960, 170, 50) + 0.55 * bump(x, y, 540, 760, 90, 50) + 0.5 * bump(x, y, 90, 330, 110, 90), peaks: (x, y) => 1.05 * bump(x, y, 760, 120, 700, 60) + 0.95 * bump(x, y, 850, 455, 420, 60) + 0.9 * bump(x, y, 545, 470, 170, 60) + 0.8 * bump(x, y, 850, 735, 420, 50) + 0.8 * bump(x, y, 230, 560, 60, 60) + 0.85 * bump(x, y, 830, 985, 520, 34) + 0.85 * bump(x, y, 1180, 330, 80, 70) + 0.95 * bump(x, y, 1640, 480, 260, 420),
    low: [226, 232, 236], mid: [212, 222, 230], high: [250, 251, 251], earth: '#d8d0c0', earthD: '#b0aca6', light: '#a9d0f0', shore: [206, 220, 230], shallow: [196, 222, 234], deep: [150, 190, 212],
    trees: [pine(0, 0, 0.95, C.pine, true), pine(0, 0, 0.9, C.pineD, true), pine(0, 0, 0.8, C.pine, true)], hills: [down('#eef2f4'), down('#e4ebef')], bits: [boulder(true), tuft(0, 0, 0.8, '#8a97a0'), boulder(true)],
    names: [{ text: 'MORDRED’S TEETH', x: 168, y: 262, size: 19, bend: -8 }, { text: 'THE PALE PASSES', x: 1375, y: 790, size: 25, bend: 12 }],
  },
] as Region[]).map((g): Region => ({ ...g, land: (x, y, n) => g.land(east(x), y, n), wood: (x, y) => g.wood(east(x), y), peaks: (x, y) => g.peaks(east(x), y) }));
function stroke(c: CanvasRenderingContext2D, line: Line, w: number, col: string, a = 1) {
  c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.restore();
}
/** Cut into the hillside, as they do round there. */
function chalkHorse(c: CanvasRenderingContext2D, x: number, y: number) {
  c.save(); c.translate(x, y); c.scale(0.95, 0.8); c.strokeStyle = '#fbf8ec'; c.lineCap = c.lineJoin = 'round';
  const s = (w: number, d: string) => { c.lineWidth = w; c.stroke(new Path2D(d)); };
  s(9, 'M-60 10Q-30 -16 0 -8Q26 -2 40 -26'); s(7, 'M40 -26Q50 -34 60 -24M44 -28l2 -10'); s(5.5, 'M-58 10Q-78 4 -88 -10M-40 0L-54 28L-46 44M-28 -8L-20 22L-30 40M8 -6L22 22L16 40M20 -8L44 14L58 10');
  c.restore();
}

/** Every place a map with these rows could have, whether or not anybody has seen it yet. */
const stands = (quest: number, rows: number[]) => rows.flatMap((n, l) => Array.from({ length: n }, (_, i) => ({ layer: l + 1, lane: i - (n - 1) / 2, ...standAt(quest, rows, l + 1, i - (n - 1) / 2) })));
/** How high the ground is, given a little noise. Above 0 is dry, and there is always dry ground under a place. */
function heightOf(quest: number, rows: number[]) {
  const g = REGIONS[quest], noise = noiseOf(quest * 71 + 13), z = sizeFor(rows), dry = stands(quest, rows);
  const height = (x: number, y: number, n: number) => {
    let e = g.land(x, y, n);
    for (const v of g.rivers) { const d = toLine(x, y, v.line); if (d < 60) e = Math.min(e, (d - v.wide * (1 + n * 0.5)) / 26); }
    if (e < 0.4) for (const s of dry) { const dx = (x - s.x) / (112 * z), dy = (y - s.y - 8) / (50 * z); if (dx * dx + dy * dy < 1.6) e = Math.max(e, 0.42 * (1 - dx * dx - dy * dy) + n * 0.25); }
    return e;
  };
  return { noise, height };
}
/** Is there water here? For whoever draws the roads. */
export function wetAt(quest: number, rows: number[]) {
  const { noise, height } = heightOf(quest, rows);
  return (x: number, y: number) => height(x, y, noise.fbm(x / 210, y / 210, 4)) < 0.01;
}
/** What the ground is made of, for whatever is drawn on it later. */
export const groundOf = (quest: number) => { const g = REGIONS[quest], css = (c: RGB, k = 1) => `rgb(${c.map((v) => Math.round(v * k)).join(' ')})`; return { earth: g.earth, earthD: g.earthD, light: g.light, high: css(g.high), low: css(g.low, 0.9), water: css(g.shallow, 0.92) }; };
/** A patch of trodden ground: a rough round. */
export function patch(x: number, y: number, rx: number, seed: number, flat = 0.36): string {
  const q = new Rng(seed), n = 18, f = (v: number) => v.toFixed(1), ring = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = q.range(0.86, 1.08); return [x + Math.cos(a) * rx * k, y + Math.sin(a) * rx * flat * k]; });
  return ring.map(([a, b], i) => { const [c, d] = ring[(i + 1) % n], [e, g] = ring[(i + n - 1) % n]; return `${i ? '' : `M${f((a + e) / 2)} ${f((b + g) / 2)}`}Q${f(a)} ${f(b)} ${f((a + c) / 2)} ${f((b + d) / 2)}`; }).join('') + 'z';
}

// ---------------------------------------------------------------- painting

const loaded = new Map<string, Promise<HTMLImageElement>>();
function picture(src: string) {
  let p = loaded.get(src);
  if (!p) loaded.set(src, (p = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('A drawing would not load.')); i.src = src; })));
  return p;
}
const BOX = 90;
const sized = (inner: string, x: number, y: number, w: number, h: number, k: number) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${Math.ceil(w * k)}" height="${Math.ceil(h * k)}">${inner}</svg>`)}`;
const stampOf = (inner: string, k: number) => picture(sized(inner, -BOX, -BOX, BOX * 2, BOX * 1.6, k));
/** Milliseconds of painting in a frame. */
const SLICE = 7;
/** The next frame, or soon enough if the page is hidden and there aren't any. */
const frameGap = () => new Promise<void>((ok) => { let went = false; const go = () => { if (!went) { went = true; ok(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 60); });
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Paints one quest's map, for a road with this many places at each stop. `res`: pixels to a map unit. Resolves false if `stop` said to give up. */
export async function paintMap(canvas: HTMLCanvasElement, quest: number, rows: number[], res = 1, stop: () => boolean = () => false): Promise<boolean> {
  let since = performance.now();
  /** Lets a frame through if this one has had its share. False: give up. */
  const breathe = async () => { if (performance.now() - since > SLICE) { await frameGap(); since = performance.now(); } return !stop(); };
  const g = REGIONS[quest], { noise, height } = heightOf(quest, rows), r = new Rng(quest * 509 + 3), W = MAP_W, H = MAP_H;
  canvas.width = Math.round(W * res); canvas.height = Math.round(H * res);
  const c = canvas.getContext('2d')!;
  // The land, at half size: colour and light don't need more, and the ink goes on sharp afterwards.
  const S = 2, w = W / S, h = H / S, high = new Float32Array(w * h), tall = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = i * S, y = j * S, n = noise.fbm(x / 210, y / 210, 4);
      const e = height(x, y, n);
      high[j * w + i] = e;
      tall[j * w + i] = Math.max(e, -0.05) * 0.5 + g.relief * (0.44 * noise.fbm(x / 300 + 40, y / 200 + 9, 2) + 0.45 * g.peaks(x, y));
    }
    if (j % 2 && !(await breathe())) return false;
  }
  // How light each bit of ground is, and a slow drift of colour across it.
  const tone = new Float32Array(w * h), drift = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i, wash = noise.fbm(i / 85 + 7, j / 62 + 3, 2), sx = tall[k + (i < w - 1 ? 1 : 0)] - tall[k - (i ? 1 : 0)], sy = tall[k + (j < h - 1 ? w : 0)] - tall[k - (j ? w : 0)];
      drift[k] = wash;
      tone[k] = high[k] > 0 ? 0.52 + clamp((-sx * 3.1 - sy * 3.6) * 7, -0.42, 0.42) + wash * 0.34 : clamp(-high[k] * 1.35 + wash * 0.25);
    }
    if (j % 2 && !(await breathe())) return false;
  }
  const sheet = document.createElement('canvas'); sheet.width = W; sheet.height = H;
  const speck = Float32Array.from({ length: 4096 }, () => r.next());
  const sc = sheet.getContext('2d')!, STRIP = 16, dusk: RGB = [g.mid[0] * 0.92, g.mid[1] * 0.93, g.mid[2] * 0.93], land = [dusk, g.mid, g.low, g.high], sea = [g.shallow, mix(g.shallow, g.deep, 0.5), g.deep];
  /** Which wash a tone falls in. Only a pixel or two either side of an edge is ever a mixture. */
  const flat = (cols: RGB[], t: number): RGB => { const v = clamp(t) * cols.length - 0.5, n = Math.max(0, Math.min(cols.length - 2, Math.floor(v))), f = clamp((v - n - 0.5) * 16 + 0.5); return v <= 0 ? cols[0] : v >= cols.length - 1 ? cols[cols.length - 1] : mix(cols[n], cols[n + 1], f); };
  for (let top = 0; top < H; top += STRIP) {
    const px = sc.createImageData(W, STRIP), d = px.data;
    for (let j = 0; j < STRIP; j++) {
      const y = top + j, fy = Math.min(h - 1.001, y / S), j0 = Math.floor(fy), v = fy - j0;
      for (let x = 0; x < W; x++) {
        const fx = Math.min(w - 1.001, x / S), i0 = Math.floor(fx), u = fx - i0, k = j0 * w + i0;
        const up = (f: Float32Array) => (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + w] * (1 - u) + f[k + w + 1] * u) * v;
        const e = up(high), t = up(tone), wash = up(drift);
        let col = e > 0 ? flat(land, t) : flat(sea, t);
        if (e > 0 && e < 0.13) col = mix(g.shore, col, clamp((e - 0.09) * 26));
        const edge = Math.min(x, W - x, y * 1.2, (H - y) * 1.2) + wash * 60, old = clamp(1 - edge / 120) * 0.5, grain = 0.988 + speck[(x * 13 + y * 761) & 4095] * 0.024;
        col = mix(col, [150, 112, 70], old);
        const q = (j * W + x) * 4;
        d[q] = col[0] * grain; d[q + 1] = col[1] * grain; d[q + 2] = col[2] * grain; d[q + 3] = 255;
      }
    }
    sc.putImageData(px, 0, top);
    if (!(await breathe())) return false;
  }
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(sheet, 0, 0, canvas.width, canvas.height);
  c.scale(res, res);
  const at = (x: number, y: number) => high[clamp(Math.round(y / S), 0, h - 1) * w + clamp(Math.round(x / S), 0, w - 1)];

  // Ink: the coast, and ripples following it out.
  const contour = async (level: number, width: number, col: string, a: number, step = 3) => {
    const line = new Path2D();
    for (let j = 0; j + step < h; j += step) { if (j % 8 === 0) await breathe(); for (let i = 0; i + step < w; i += step) {
      const v = [high[j * w + i], high[j * w + i + step], high[(j + step) * w + i + step], high[(j + step) * w + i]].map((q) => q - level), pts: number[][] = [];
      const cut = (p: number, q: number, ax: number, ay: number, bx: number, by: number) => { if (v[p] > 0 !== v[q] > 0) { const t = v[p] / (v[p] - v[q]); pts.push([(i + (ax + (bx - ax) * t) * step) * S, (j + (ay + (by - ay) * t) * step) * S]); } };
      cut(0, 1, 0, 0, 1, 0); cut(1, 2, 1, 0, 1, 1); cut(2, 3, 1, 1, 0, 1); cut(3, 0, 0, 1, 0, 0);
      for (let q = 0; q + 1 < pts.length; q += 2) { line.moveTo(pts[q][0], pts[q][1]); line.lineTo(pts[q + 1][0], pts[q + 1][1]); }
    } }
    c.save(); c.strokeStyle = col; c.globalAlpha = a; c.lineWidth = width; c.lineCap = 'round'; c.stroke(line); c.restore();
  };
  await contour(-0.1, 2, '#f2fffb', 0.55); await contour(-0.23, 1.7, '#f2fffb', 0.36); await contour(-0.4, 1.5, '#f2fffb', 0.2);
  await contour(0.035, 7, '#6b4a26', 0.16); await contour(0, 3, INK, 0.85);
  g.extra?.(c);
  if (!(await breathe())) return false;

  // Names of regions, big and faint, the way atlases do them.
  for (const n of g.names) {
    c.save(); c.font = `italic 700 ${n.size}px 'Palatino Linotype', Palatino, Georgia, serif`; c.textAlign = 'center'; c.fillStyle = n.sea ? '#1f4a5a' : '#4a3018'; c.globalAlpha = n.sea ? 0.55 : 0.66;
    const gap = n.size * 0.95, half = (n.text.length - 1) / 2;
    [...n.text].forEach((ch, i) => { const t = (i - half) / half; c.save(); c.translate(n.x + (i - half) * gap, n.y + (n.bend ?? 0) * t * t); c.rotate(Math.atan((2 * (n.bend ?? 0) * t) / (half * gap))); c.fillText(ch, 0, 0); c.restore(); });
    c.restore();
  }

  // Camelot and the far end, and the worn ground round them.
  const z = sizeFor(rows), open = stands(quest, rows), spots = [CAMP, GOAL].map((n) => ({ n, ...endOf(quest, n), art: n === CAMP ? CASTLE_ART : GOAL_ART[quest] }));
  for (const p of spots) {
    const wide = (p.art.yard ?? 74) + 16;
    if (wide <= 16 || at(p.x, p.y) <= 0.05) continue;
    const all = new Path2D(patch(p.x, p.y + 9, wide, quest * 100 + p.n));
    c.fillStyle = g.earth; c.fill(all); c.save(); c.clip(all); c.fillStyle = g.earthD; c.globalAlpha = 0.5; c.fill(new Path2D(patch(p.x + 10, p.y + 22, wide * 0.98, quest * 77 + p.n))); c.globalAlpha = 1; c.fillStyle = g.earth; c.fill(new Path2D(patch(p.x - 4, p.y + 4, wide * 0.9, quest * 77 + p.n))); c.restore();
    c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke(all);
  }
  if (!(await breathe())) return false;

  // Everything that stands up, drawn from the back of the map to the front so it overlaps properly.
  // Room is left for every road there might be, or the gaps in the woods would show where the real ones go before anybody has been.
  const last = rows.length, col = (l: number) => (l === 0 ? [{ lane: 0, ...endOf(quest, CAMP) }] : l > last ? [{ lane: 0, ...endOf(quest, GOAL) }] : open.filter((s) => s.layer === l));
  const road = Array.from({ length: last + 1 }, (_, l) => col(l).flatMap((a) => col(l + 1).filter((b) => l === 0 || l === last || Math.abs(a.lane - b.lane) <= 1).flatMap((b) => roadPoints(a, b)))).flat();
  const clear = (x: number, y: number, reach: number) =>
    ![...spots, ...open.map((s) => ({ ...s, n: 0 }))].some((s) => { const big = s.n === GOAL ? 1.45 : s.n === CAMP ? 1.12 : z; return Math.abs(s.x - x) < (92 + reach) * big && y - s.y > -(74 + reach * 0.4) * big && y - s.y < (s.n === GOAL ? 128 : 88) + reach; }) && !road.some((p) => Math.abs(p.x - x) < 14 + reach * 0.7 && p.y - y < 11 + reach * 0.2 && y - p.y < 12 + reach);
  const named = (x: number, y: number) => g.names.some((n) => Math.abs(n.x - x) < n.text.length * n.size * 0.5 + 14 && y > n.y - n.size - Math.abs(n.bend ?? 0) && y < n.y + 46);
  interface Stamp { y: number; draw: () => void }
  const stand: Stamp[] = [], k = res * 1.1;
  const [trees, hills, bits, crags] = await Promise.all([g.trees.map((t) => foot(t)), g.hills, g.bits, [0, 1, 2].map((v) => crag(quest === 3 ? '#c08d5c' : quest === 2 ? '#9fae7e' : '#a3abb8', quest === 4 ? C.snow : null, v))].map((set) => Promise.all(set.map((s) => stampOf(s, k)))));
  if (stop()) return false;
  const put = (img: HTMLImageElement, x: number, y: number, s: number, flip = false) => stand.push({ y, draw: () => { c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.drawImage(img, -BOX, -BOX, BOX * 2, BOX * 1.6); c.restore(); } });
  const taken: number[][] = [...(g.keep ?? [])], room = (x: number, y: number, dx: number, dy: number) => !taken.some((t) => Math.abs(t[0] - x) < dx + t[2] && Math.abs(t[1] - y) < dy + t[3]);
  for (let i = 0; i < 2600; i++) {
    if (i % 16 === 0 && !(await breathe())) return false;
    const x = r.range(26, W - 26), y = r.range(70, H - 22), p = g.peaks(x, y);
    if (p < 0.3 || r.next() > p || at(x, y) < 0.3 || at(x - 30, y) < 0.1 || at(x + 30, y) < 0.1 || !clear(x, y, 46) || named(x, y) || !room(x, y, 26, 9)) continue;
    taken.push([x, y, 26, 9]); put(r.pick(crags), x, y, r.range(0.62, 0.9) * (0.75 + p * 0.45));
  }
  for (let i = 0; i < 420; i++) {
    if (i % 16 === 0 && !(await breathe())) return false;
    const x = r.range(40, W - 40), y = r.range(110, H - 30);
    if (at(x, y) < 0.3 || [-44, -22, 22, 44].some((d) => at(x + d, y) < 0.2) || !clear(x, y, 34) || named(x, y) || g.wood(x, y) > 0.45 || !room(x, y, 40, 18) || r.next() > g.relief * 0.55) continue;
    taken.push([x, y, 34, 14]); put(r.pick(hills), x, y, r.range(0.7, 1.05), r.chance(0.12));
  }
  const woods: number[][] = [];
  for (let i = 0; i < 9000 && woods.length < 560; i++) {
    if (i % 16 === 0 && !(await breathe())) return false;
    const x = r.range(16, W - 16), y = r.range(60, H - 14), f = g.wood(x, y) + noise.at(x / 70 + 90, y / 70) * 0.28;
    if (f < 0.34 || r.next() > f || at(x, y) < 0.09 || !clear(x, y, 6) || named(x, y) || woods.some((t) => Math.abs(t[0] - x) < 15 && Math.abs(t[1] - y) < 9) || !room(x, y, 4, 2)) continue;
    woods.push([x, y]); put(r.pick(trees), x, y, r.range(0.78, 1.02));
  }
  for (let i = 0; i < 700; i++) {
    if (i % 16 === 0 && !(await breathe())) return false;
    const x = r.range(30, W - 30), y = r.range(90, H - 20), e = at(x, y);
    if (e < 0.12 || !clear(x, y, 4) || named(x, y) || g.wood(x, y) > 0.4 || !room(x, y, 16, 10) || r.next() > 0.32) continue;
    taken.push([x, y, 14, 8]); put(r.chance(0.3) ? r.pick(trees) : r.pick(bits), x, y, r.range(0.72, 1));
  }
  const ripple = await stampOf(wave, k);
  for (let i = 0; i < 700; i++) { if (i % 16 === 0) await breathe(); const x = r.range(30, W - 30), y = r.range(80, H - 20); if (at(x, y) > -0.34 || !clear(x, y, 0) || named(x, y) || !room(x, y, 20, 12)) continue; taken.push([x, y, 18, 10]); put(ripple, x, y, r.range(0.7, 1.1)); }
  if (quest === 0) { put(await stampOf(ship, k), 1575, 350, 1.25); put(await stampOf(serpent, k), 1700, 900, 1.2); }
  if (quest === 1) put(await stampOf(serpent, k), 1320, 445, 0.7);

  // Things grow up against whatever has been standing for a while.
  const shrub = await stampOf(foot(P('M-13 0Q-19 -6 -13 -11Q-11 -18 -3 -16Q4 -21 9 -14Q17 -13 14 -5Q15 1 9 1Q0 3 -13 0z', quest === 4 ? '#e6edf1' : quest === 3 ? '#9a9a58' : C.leafD) + L('M-7 -8q3 -3 6 -1M3 -9q3 -3 6 0', INK, 1.3, 'opacity=".5"'), 14), k);
  for (const p of spots) for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1, wide = p.n === GOAL ? 122 : 108, x = p.x + side * wide * r.range(0.82, 1.1), y = p.y + r.range(-14, 34);
    if (at(x, y) < 0.14 || road.some((q) => Math.abs(q.x - x) < 21 && Math.abs(q.y - y) < 15)) continue;
    put(r.chance(0.45) ? shrub : r.pick(bits.slice(0, 2)), x, y, r.range(0.75, 1.05), r.chance(0.5));
  }
  /** A drawing in this country's light, and the shape of its shadow. */
  const lit2 = (img: HTMLImageElement, wide: number, deep: number) => {
    const make = (col: string, a: number) => { const t = document.createElement('canvas'); t.width = Math.ceil(wide * res); t.height = Math.ceil(deep * res); const q = t.getContext('2d')!; q.drawImage(img, 0, 0, t.width, t.height); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = a; q.fillStyle = col; q.fillRect(0, 0, t.width, t.height); return t; };
    return { face: make(g.light, 0.1), shade: make('#2d1f2c', 1) };
  };
  for (const s of spots) {
    if (!(await breathe())) return false;
    const big = s.n === GOAL, [bx, by, bw, bh] = big ? [-122, -160, 244, 230] : [-98, -130, 196, 176], z = big ? 1.12 : 1.05;
    const img = await picture(sized((s.art.wet && at(s.x, s.y) > 0 ? s.art.wet : '') + s.art.still, bx, by, bw, bh, res * z)), { face, shade } = lit2(img, bw * z, bh * z);
    stand.push({ y: s.y + 6, draw: () => {
      // Laid down on the ground behind it, away from the light.
      if (at(s.x, s.y) > 0) { c.save(); c.globalAlpha = 0.2; c.transform(1, 0, -0.55, 0.3, s.x, s.y + 9); c.drawImage(shade, 0, 0, shade.width, (shade.height * (6 - by)) / bh, bx * z, by * z, bw * z, (6 - by) * z); c.restore(); }
      c.drawImage(face, s.x + bx * z, s.y + by * z, bw * z, bh * z);
    } });
  }
  if (stop()) return false;
  stand.sort((a, b) => a.y - b.y);
  for (const [i, s] of stand.entries()) { s.draw(); if (i % 6 === 0 && !(await breathe())) return false; }
  compass(c, 1660, 170 + (quest === 2 || quest === 4 ? 430 : 0), quest);
  frame(c);
  return true;
}

function compass(c: CanvasRenderingContext2D, x: number, y: number, quest: number) {
  if (quest === 0 || quest === 1) [x, y] = [1700, 560]; else [x, y] = [1690, 700];
  c.save(); c.translate(x, y); c.globalAlpha = 0.92; c.strokeStyle = INK; c.lineWidth = 2;
  c.fillStyle = 'rgba(246,233,200,.55)'; c.beginPath(); c.arc(0, 0, 70, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, 62, 0, 7); c.stroke();
  for (const [len, wide, turn] of [[58, 11, Math.PI / 4], [92, 15, 0]]) for (let i = 0; i < 4; i++) {
    c.save(); c.rotate(turn + (i * Math.PI) / 2);
    for (const side of [-1, 1]) { c.beginPath(); c.moveTo(0, -len); c.lineTo(side * wide, -wide); c.lineTo(0, 0); c.closePath(); c.fillStyle = side < 0 ? (turn ? '#d9b36a' : '#b8472f') : '#f6ecd2'; c.fill(); c.stroke(); }
    c.restore();
  }
  c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fillStyle = C.gold; c.fill(); c.stroke();
  c.font = "700 26px 'Palatino Linotype', Palatino, Georgia, serif"; c.textAlign = 'center'; c.fillStyle = INK; c.fillText('N', 0, -100); c.restore();
}
function frame(c: CanvasRenderingContext2D) {
  c.save(); c.strokeStyle = INK; c.globalAlpha = 0.75; c.lineWidth = 3; c.strokeRect(13, 13, MAP_W - 26, MAP_H - 26); c.lineWidth = 1.4; c.strokeRect(21, 21, MAP_W - 42, MAP_H - 42);
  c.setLineDash([26, 26]); c.lineWidth = 6; c.globalAlpha = 0.5; c.strokeRect(17, 17, MAP_W - 34, MAP_H - 34); c.restore();
}
