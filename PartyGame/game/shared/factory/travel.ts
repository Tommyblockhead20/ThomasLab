// Workshop geometry: an 8 x 6 grid of 2-unit squares. Every station sits on a square (belts take three in a row)
// and can be placed anywhere during setup, as long as each station keeps a free square to stand on and all of those
// squares join up. Workers walk square to square around the equipment (diagonals only past open corners).
import { direction, name, machinesFor, type Layout, type Floor, type Job } from './sim';

export type Point = [number, number];
export type Cell = [number, number];
export const COLS = 8,
  ROWS = 6,
  CELL = 2;
export const PIECES = [
  'Saw',
  'Lathe',
  'Press',
  'Bender',
  'Molder',
  'Sewing',
  'Timber',
  'Dowel',
  'Metal',
  'Plastic',
  'Fabric',
  'Rack',
  'counter0',
  'counter1',
  'belt0',
  'belt1',
  'Dock',
  'Recycle',
] as const;
export type Piece = (typeof PIECES)[number];
const TOOLS = ['Saw', 'Lathe', 'Press', 'Bender', 'Molder', 'Sewing'];
const RAW_FOR: Partial<Record<Piece, string>> = { Dowel: 'Lathe', Plastic: 'Molder', Fabric: 'Sewing' };
export const span = (p: Piece) => (p === 'belt0' || p === 'belt1' ? 3 : p === 'Dock' ? 2 : 1);
/** The starting workshop: tools along the back wall, counters mid-floor, belts and dock at the front. */
export const defaultPlace: Record<Piece, Cell> = {
  Timber: [0, 0],
  Saw: [1, 0],
  Dowel: [2, 0],
  Lathe: [3, 0],
  Rack: [4, 0],
  Press: [5, 0],
  Metal: [6, 0],
  Bender: [0, 2],
  counter0: [2, 2],
  counter1: [5, 2],
  Recycle: [7, 2],
  Molder: [0, 3],
  Plastic: [1, 3],
  Fabric: [6, 3],
  Sewing: [7, 3],
  belt0: [0, 5],
  Dock: [3, 5],
  belt1: [5, 5],
};
/** Pieces on the floor with these tools unlocked. Locked tools (and their raw bins) take no space. */
export function activePieces(tools: readonly string[]): Piece[] {
  return PIECES.filter((p) => (TOOLS.includes(p) ? tools.includes(p) : !RAW_FOR[p] || tools.includes(RAW_FOR[p]!)));
}
export function center(c: number, r: number): Point {
  return [(c - (COLS - 1) / 2) * CELL, (r - (ROWS - 1) / 2) * CELL];
}
/** World centre of a piece (belts: their middle square). */
export function pieceCenter(f: Pick<Layout, 'place'>, p: Piece): Point {
  const [c, r] = f.place[p];
  const [x, z] = center(c, r);
  return [x + ((span(p) - 1) * CELL) / 2, z];
}
const inside = (c: number, r: number) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
const index = (c: number, r: number) => r * COLS + c;
export function cellsOf(p: Piece, at: Cell): Cell[] {
  return Array.from({ length: span(p) }, (_, k) => [at[0] + k, at[1]] as Cell);
}
type Grid = { owner: (Piece | null)[]; ok: boolean };
export function occupancy(place: Record<Piece, Cell>, pieces: readonly Piece[]): Grid {
  const owner: (Piece | null)[] = new Array(COLS * ROWS).fill(null);
  let ok = true;
  for (const p of pieces)
    for (const [c, r] of cellsOf(p, place[p])) {
      if (!inside(c, r) || owner[index(c, r)]) ok = false;
      else owner[index(c, r)] = p;
    }
  return { owner, ok };
}
const free = (g: Grid, c: number, r: number) => inside(c, r) && !g.owner[index(c, r)];
/** Squares a worker can use: one per station, two per belt (its loading and unloading ends). The dock is one target. */
function targets(f: Layout, pieces: readonly Piece[]): Cell[][] {
  const out: Cell[][] = [];
  for (const p of pieces) {
    const [c, r] = f.place[p];
    if (span(p) === 3) out.push([[c, r]], [[c + 2, r]]);
    else out.push(cellsOf(p, [c, r]));
  }
  return out;
}
function access(g: Grid, [c, r]: Cell): Cell[] {
  // Front first, then the sides, then behind: the default standing square when nothing else decides.
  return (
    [
      [c, r + 1],
      [c - 1, r],
      [c + 1, r],
      [c, r - 1],
    ] as Cell[]
  ).filter(([x, y]) => free(g, x, y));
}
function components(g: Grid) {
  const label = new Array<number>(COLS * ROWS).fill(-1);
  let n = 0;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (!free(g, c, r) || label[index(c, r)] >= 0) continue;
      const queue: Cell[] = [[c, r]];
      label[index(c, r)] = n;
      while (queue.length) {
        const [x, y] = queue.pop()!;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (free(g, x + dx, y + dy) && label[index(x + dx, y + dy)] < 0) {
            label[index(x + dx, y + dy)] = n;
            queue.push([x + dx, y + dy]);
          }
      }
      n++;
    }
  return label;
}
/** Why a layout can't be used, or '' when it can. */
export function layoutProblem(f: Layout, tools: readonly string[]): string {
  const pieces = activePieces(tools);
  const g = occupancy(f.place, pieces);
  if (!g.ok) return 'Pieces overlap or leave the floor.';
  const label = components(g);
  const reach = targets(f, pieces).map((t) => new Set(t.flatMap((cell) => access(g, cell)).map(([c, r]) => label[index(c, r)])));
  if (reach.some((s) => !s.size)) return 'Every station needs a free square in front of it.';
  for (const s of reach[0]) if (reach.every((t) => t.has(s))) return '';
  return 'Leave a walkway that reaches every station.';
}
/**
 * Repairs a layout for a new tool set: pieces keep their square when they can, newly unlocked tools that land on
 * something move to the nearest open square, and a layout that still doesn't work falls back to the default.
 */
export function fitLayout<L extends Layout>(f: L, tools: readonly string[]): L {
  if (!layoutProblem(f, tools)) return f;
  const pieces = activePieces(tools);
  const place = { ...f.place };
  const taken: Grid = { owner: new Array(COLS * ROWS).fill(null), ok: true };
  const fits = (p: Piece, at: Cell) => cellsOf(p, at).every(([c, r]) => free(taken, c, r));
  for (const p of pieces) {
    if (!fits(p, place[p])) {
      const options: Cell[] = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (fits(p, [c, r])) options.push([c, r]);
      const [c0, r0] = place[p];
      options.sort((a, b) => Math.hypot(a[0] - c0, a[1] - r0) - Math.hypot(b[0] - c0, b[1] - r0));
      if (!options.length) return { ...f, place: { ...defaultPlace } };
      place[p] = options[0];
    }
    for (const [c, r] of cellsOf(p, place[p])) taken.owner[index(c, r)] = p;
  }
  const fixed = { ...f, place };
  return layoutProblem(fixed, tools) ? { ...f, place: { ...defaultPlace } } : fixed;
}

/** Floors carry no tool list, so routes use the tools unlocked for the floor's workshop. */
function gridFor(f: Floor) {
  return occupancy(f.place, activePieces(machinesFor(f.set)));
}
export function cellAt(p: Point): Cell {
  const clamp = (n: number, hi: number) => Math.max(0, Math.min(hi, n));
  return [
    clamp(Math.round(p[0] / CELL + (COLS - 1) / 2), COLS - 1),
    clamp(Math.round(p[1] / CELL + (ROWS - 1) / 2), ROWS - 1),
  ];
}
/** Nearest free square to a point (a worker left standing where a machine now is steps out of it). */
function nearestFree(g: Grid, p: Point): Cell {
  const [c, r] = cellAt(p);
  if (free(g, c, r)) return [c, r];
  let best: Cell = [c, r],
    d = Infinity;
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const [cx, cz] = center(x, y);
      const e = Math.hypot(cx - p[0], cz - p[1]);
      if (free(g, x, y) && e < d) [best, d] = [[x, y], e];
    }
  return best;
}
const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
/** Shortest square-to-square distances from one square, with the previous square on each route. */
function search(g: Grid, start: Cell) {
  const dist = new Array<number>(COLS * ROWS).fill(Infinity);
  const prev = new Array<number>(COLS * ROWS).fill(-1);
  const done = new Array<boolean>(COLS * ROWS).fill(false);
  dist[index(...start)] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) break;
    done[u] = true;
    const c = u % COLS,
      r = Math.floor(u / COLS);
    for (const [dx, dy] of STEPS) {
      const x = c + dx,
        y = r + dy;
      if (!free(g, x, y)) continue;
      if (dx && dy && (!free(g, c + dx, r) || !free(g, c, r + dy))) continue;
      const v = index(x, y),
        nd = dist[u] + (dx && dy ? Math.SQRT2 : 1);
      if (nd < dist[v]) [dist[v], prev[v]] = [nd, u];
    }
  }
  return { dist, prev };
}
function clear(g: Grid, a: Point, b: Point) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!len) return true;
  const nx = (-(b[1] - a[1]) / len) * 0.4,
    nz = ((b[0] - a[0]) / len) * 0.4;
  for (let s = 0; s <= len; s += 0.2) {
    const t = s / len,
      x = a[0] + (b[0] - a[0]) * t,
      z = a[1] + (b[1] - a[1]) * t;
    for (const k of [-1, 0, 1]) {
      const [c, r] = cellAt([x + nx * k, z + nz * k]);
      if (!free(g, c, r)) return false;
    }
  }
  return true;
}
// Walking speed in floor units per second (was 2.65, now 30% faster).
export const pace = 2.65 * 1.3;
/** Walking speed for a crew; footwear (next day mode) adds to it. */
export const speed = (f: Pick<Floor, 'perks'>) => pace * (f.perks?.includes('skates') ? 1.45 : f.perks?.includes('shoes') ? 1.2 : 1);
const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function distance(path: Point[]) {
  return path.slice(1).reduce((d, p, i) => d + length(path[i], p), 0);
}
/** A walking route between two points on the floor, around every station, straightened where the way is open. */
export function walk(a: Point, b: Point, f: Floor): Point[] {
  if (a[0] === b[0] && a[1] === b[1]) return [a, b];
  const g = gridFor(f);
  const from = nearestFree(g, a),
    to = nearestFree(g, b);
  const { prev } = search(g, from);
  const cells: number[] = [];
  for (let u = index(...to); u >= 0 && u !== index(...from); u = prev[u]) cells.unshift(u);
  if (cells.length && prev[cells[0]] < 0 && cells[0] !== index(...from)) return [a, b]; // unreachable: walk straight
  const raw: Point[] = [a, center(...from), ...cells.slice(0, -1).map((u) => center(u % COLS, Math.floor(u / COLS))), b];
  // The first centre only matters when the worker starts off-centre inside a blocked square.
  const pts = raw.filter((p, i) => i === 0 || i === raw.length - 1 || length(p, raw[i - 1]) > 0.01);
  const out: Point[] = [pts[0]];
  for (let i = 0; i < pts.length - 1; ) {
    let j = pts.length - 1;
    while (j > i + 1 && !clear(g, pts[i], pts[j])) j--;
    out.push(pts[j]);
    i = j;
  }
  return out.length > 1 ? out : [a, b];
}
/** The square a phone destination refers to: a station, or one end of a belt ("Left belt", "Left belt out"). */
export function targetCell(f: Layout, target: string): Cell | undefined {
  for (let i = 0; i < 4; i++) {
    const piece = (i < 2 ? 'belt' + i : 'counter' + (i - 2)) as Piece;
    const [c, r] = f.place[piece];
    const end = (output: boolean): Cell => [direction(f, i) > 0 === output ? c + 2 : c, r];
    if (target === name(f, i)) return i < 2 ? end(false) : [c, r];
    if (i < 2 && target === name(f, i) + ' out') return end(true);
  }
  return (PIECES as readonly string[]).includes(target) ? f.place[target as Piece] : undefined;
}
/** Where the station itself is (workers face it while working; parts rest on it). */
export function station(f: Layout, target: string): Point {
  if (target === 'Dock') return pieceCenter(f, 'Dock');
  const cell = targetCell(f, target);
  return cell ? center(...cell) : [0, 0];
}
/** The standing point for a destination: its free square nearest the worker (or its front square). */
export function spot(f: Floor, target: string, from?: Point): Point {
  const cell = targetCell(f, target);
  if (!cell) return [0, 0];
  const g = gridFor(f);
  const options = (target === 'Dock' ? cellsOf('Dock', cell) : [cell]).flatMap((c) => access(g, c));
  if (!options.length) return center(...cell);
  if (!from) return center(...options[0]);
  const { dist } = search(g, nearestFree(g, from));
  const best = options.reduce((a, b) => (dist[index(...b)] < dist[index(...a)] ? b : a));
  return center(...best);
}
/** Starting squares for a crew: the open floor nearest the middle of the room. */
export function spawn(f: Floor, n: number): Point {
  const g = gridFor(f);
  const open: Cell[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (free(g, c, r)) open.push([c, r]);
  const mid: Point = [0, 1];
  open.sort((a, b) => length(center(...a), mid) - length(center(...b), mid) || a[0] - b[0]);
  return center(...(open[n % Math.max(1, open.length)] ?? [3, 4]));
}
/** A point part-way along a path (fraction 0..1). */
export function along(path: Point[], fraction: number): Point {
  let left = distance(path) * Math.max(0, Math.min(1, fraction));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      len = length(a, b);
    if (left <= len) return len ? [a[0] + ((b[0] - a[0]) * left) / len, a[1] + ((b[1] - a[1]) * left) / len] : b;
    left -= len;
  }
  return path[path.length - 1];
}
export function journey(f: Floor, id: string, job: Job, slot: number) {
  const bay = (i: number, output = false) => name(f, i) + (i < 2 && output ? ' out' : '');
  const ship = job.to === 'Dock' && !job.op;
  const sourceName = ship
    ? bay(job.bay!, true)
    : job.key.startsWith('build:')
      ? bay(job.bay!)
      : job.sourceBay !== undefined
        ? bay(job.sourceBay)
        : job.from;
  const source = spot(f, sourceName, f.positions[id]);
  const destName = job.op ? undefined : ship || job.bay === undefined ? job.to : bay(job.bay);
  const dest = destName ? spot(f, destName, source) : source;
  const approach = walk(f.positions[id], source, f),
    haul = walk(source, dest, f);
  // Constant walking speed plus handling at each end. Reserve whole planning windows.
  const pickup = 0.45 + distance(approach) / speed(f);
  const seconds = pickup + 0.55 + distance(haul) / speed(f);
  return { ...job, approach, haul, pickup, seconds, start: slot, arrival: slot + Math.ceil(seconds / 6) };
}
export type Trip = ReturnType<typeof journey>;
