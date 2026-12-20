import type { Atlas, Block, Hex, Leg, Mode } from '../../../shared/seektopia-atlas';
import { transitInfrastructure } from '../../../shared/seektopia-atlas';

export interface Point { x: number; y: number }
export interface Curve { start: Point; c1: Point; c2: Point; end: Point }
export const tileRadius = 28;
export const tileWidth = Math.sqrt(3) * tileRadius;
export const hexCorners: Point[] = Array.from({ length: 6 }, (_, i) => {
  const angle = (60 * i - 30) * Math.PI / 180;
  return { x: tileRadius * Math.cos(angle), y: tileRadius * Math.sin(angle) };
});
export const regionalXY = (c: Hex) => ({ x: 34 + tileWidth * (c.x + (c.y % 2) * .5), y: 34 + tileRadius * 1.5 * c.y });
export const townGrid = { left: 108, top: 45, column: 96, row: 87 };
export const townXY = (c: Block) => ({
  x: townGrid.left + (c.x + .5) * townGrid.column + Math.sin(c.y * .92 + c.x * .74) * 10,
  y: townGrid.top + (c.y + .5) * townGrid.row + Math.sin(c.x * .81 + c.y * .43) * 11,
});
export const readPoint = (point: Point) => point.x.toFixed(2) + ' ' + point.y.toFixed(2);
const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function contour(cells: Hex[]) {
  const edges = new Map<string, { start: Point; end: Point }>();
  for (const cell of cells) {
    const center = regionalXY(cell);
    const points = hexCorners.map(p => ({ x: center.x + p.x, y: center.y + p.y }));
    for (let i = 0; i < points.length; i++) {
      const start = points[i], end = points[(i + 1) % points.length];
      const a = readPoint(start), b = readPoint(end);
      const key = a < b ? a + '/' + b : b + '/' + a;
      if (edges.has(key)) edges.delete(key);
      else edges.set(key, { start, end });
    }
  }
  const outgoing = new Map<string, Point[]>();
  for (const { start, end } of edges.values()) {
    const key = readPoint(start);
    const ends = outgoing.get(key) ?? [];
    ends.push(end);
    outgoing.set(key, ends);
  }
  const loops: string[] = [];
  for (const { start } of edges.values()) {
    if (!outgoing.get(readPoint(start))?.length) continue;
    const points = [start];
    let next = start;
    do {
      const key = readPoint(next);
      const end = outgoing.get(key)?.shift();
      if (!end) break;
      next = end;
      points.push(end);
    } while (readPoint(next) !== readPoint(start));
    if (points.length < 4) continue;
    points.pop();
    const opening = mid(points.at(-1)!, points[0]);
    loops.push('M' + readPoint(opening) + points.map((p, i) =>
      'Q' + readPoint(p) + ' ' + readPoint(mid(p, points[(i + 1) % points.length]))).join('') + 'Z');
  }
  return loops.join('');
}

const regionPaths = (atlas: Atlas) => ({
    lake: contour(atlas.cells.filter(c => c.biome === 'lake')),
    hills: contour(atlas.cells.filter(c => c.biome === 'hill' || c.biome === 'mountain')),
    mountains: contour(atlas.cells.filter(c => c.biome === 'mountain')),
    wood: contour(atlas.cells.filter(c => c.biome === 'wood')),
    marsh: contour(atlas.cells.filter(c => c.biome === 'marsh')),
    pasture: contour(atlas.cells.filter(c => c.biome === 'pasture')),
    heath: contour(atlas.cells.filter(c => c.biome === 'heath')),
    coastal: contour(atlas.cells.filter(c => c.biome === 'coastal')),
    saltmarsh: contour(atlas.cells.filter(c => c.biome === 'saltmarsh')),
    lakefront: contour(atlas.cells.filter(c => c.biome === 'lakefront')),
});

function bezier(previous: Point, start: Point, end: Point, next: Point): Curve {
  return {
    start, end,
    c1: { x: start.x + (end.x - previous.x) * .14, y: start.y + (end.y - previous.y) * .14 },
    c2: { x: end.x - (next.x - start.x) * .14, y: end.y - (next.y - start.y) * .14 },
  };
}
const pathPart = (c: Curve) => 'C' + readPoint(c.c1) + ' ' + readPoint(c.c2) + ' ' + readPoint(c.end);
export function curvePath(curves: Curve[]) {
  return curves.length ? 'M' + readPoint(curves[0].start) + curves.map(pathPart).join('') : '';
}

export function makeCartography(atlas: Atlas) {
  const infrastructurePaths = new Map<string, string>();
  const segments = new Map<string, Curve>();
  const infrastructure = new Map<string, Curve>();
  const reverse = (curve: Curve): Curve => ({ start: curve.end, c1: curve.c2, c2: curve.c1, end: curve.start });
  // Draw a shared approach once. Each service references the same curve when it passes through that approach.
  const layers: Mode[] = ['row', 'canal', 'train', 'coach', 'ferry'];
  for (const { id, mode, nodes } of [...atlas.corridors].sort((a, b) => layers.indexOf(a.mode) - layers.indexOf(b.mode))) {
    const points = nodes.map(pointId => regionalXY(atlas.cells[pointId]));
    const kind = transitInfrastructure(mode);
    const pieces: Curve[][] = [];
    let run: Curve[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const forward = '/' + nodes[i] + '/' + nodes[i + 1];
      const back = '/' + nodes[i + 1] + '/' + nodes[i];
      let curve = infrastructure.get(kind + forward);
      if (curve) {
        if (run.length) { pieces.push(run); run = []; }
      } else {
        const start = points[i], end = points[i + 1];
        curve = bezier(points[i - 1] ?? start, start, end, points[i + 2] ?? end);
        const water = mode === 'train' ? infrastructure.get('channel' + forward) : undefined;
        if (water) {
          const dx = end.x - start.x, dy = end.y - start.y, size = Math.hypot(dx, dy);
          const side = nodes[i] < nodes[i + 1] ? 1 : -1;
          const bank = (p: Point): Point => ({ x: p.x + side * dy / size * 17, y: p.y - side * dx / size * 17 });
          curve = { start, end, c1: bank(water.c1), c2: bank(water.c2) };
        }
        infrastructure.set(kind + forward, curve);
        infrastructure.set(kind + back, reverse(curve));
        run.push(curve);
      }
      segments.set(mode + forward, curve);
      segments.set(mode + back, reverse(curve));
      segments.set(id + forward, curve);
      segments.set(id + back, reverse(curve));
    }
    if (run.length) pieces.push(run);
    infrastructurePaths.set(id, pieces.map(curvePath).join(' '));
  }
  const trails = atlas.links.filter(link => link.valleyRoad || link.footTrail);
  for (const { a, b, valleyRoad } of trails) {
    const point = (id: number) => regionalXY(atlas.cells[id]);
    const along = (other: number, at: number) => {
      const next = trails.filter(link => !!link.valleyRoad === !!valleyRoad &&
        (link.a === at && link.b !== other || link.b === at && link.a !== other));
      if (next.length !== 1) return point(at);
      return point(next[0].a === at ? next[0].b : next[0].a);
    };
    const curve = segments.get('coach/' + a + '/' + b) ?? bezier(along(b, a), point(a), point(b), along(a, b));
    segments.set('walk/' + a + '/' + b, curve);
    segments.set('walk/' + b + '/' + a, reverse(curve));
    if (valleyRoad) {
      segments.set('horse/' + a + '/' + b, curve);
      segments.set('horse/' + b + '/' + a, reverse(curve));
    }
  }
  const banks = Array.from({ length: atlas.height }, (_, row) => {
    const c = atlas.cells.slice(row * atlas.width, (row + 1) * atlas.width).find(h => h.biome === 'sea')!;
    const p = regionalXY(c);
    return { x: p.x - tileWidth * .54, y: p.y };
  });
  banks.unshift({ x: banks[0].x, y: -20 });
  banks.push({ x: banks.at(-1)!.x, y: atlas.height * 42 + 65 });
  const coast = curvePath(banks.slice(1).map((end, i) => bezier(banks[i - 1] ?? banks[i], banks[i], end, banks[i + 2] ?? end)));
  const sea = coast + 'H' + (atlas.width * tileWidth + 65) + 'V-20Z';
  return { contours: regionPaths(atlas), coast, sea, infrastructurePaths, segments };
}
export type Cartography = ReturnType<typeof makeCartography>;

export function routeCurve(chart: Cartography | undefined, mode: Mode, leg: Leg, xy: (id: number) => Point) {
  const route = chart?.segments.get((leg.line ?? mode) + '/' + leg.from + '/' + leg.to);
  if (route) return route;
  const a = xy(leg.from), b = xy(leg.to);
  return { start: a, end: b, c1: mid(a, b), c2: mid(a, b) };
}
function sample(curve: Curve, t: number) {
  const u = 1 - t;
  const interpolate = (key: keyof Point) => u ** 3 * curve.start[key] + 3 * u ** 2 * t * curve.c1[key] + 3 * u * t ** 2 * curve.c2[key] + t ** 3 * curve.end[key];
  return { x: interpolate('x'), y: interpolate('y') };
}
export function curvePosition(curve: Curve, progress: number) {
  const p = sample(curve, progress);
  const a = sample(curve, Math.max(0, progress - .02));
  const b = sample(curve, Math.min(1, progress + .02));
  return { ...p, angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI };
}
