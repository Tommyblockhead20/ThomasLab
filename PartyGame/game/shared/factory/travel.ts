import { direction, type Layout, type Floor, type Job } from './sim';

export type Point = [number, number];
export function counterX(f: Layout, i: number) {
  return (i ? 1 : -1) * (2.35 + 0.75 * f.counterPos[i]);
}
export const ports: Record<string, Point> = {
  Timber: [-7.34, -2.44],
  Metal: [7.34, -2.44],
  Saw: [-4.9, -2.44],
  Lathe: [0, -2.44],
  Press: [4.9, -2.44],
  Bender: [-5.44, 0],
  Dock: [0, 2.51],
  Recycle: [6.4, 0.75],
};
export function station(f: Floor, s: string): Point {
  if (s === 'Rack' || s === 'Dowel') return [(s === 'Rack') !== f.rackLeft ? 2.43 : -2.43, -2.44];
  return ports[s];
}
export function spawn(n: number): Point {
  return [n ? 0.5 : -0.5, 0];
}
const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function distance(path: Point[]) {
  return path.slice(1).reduce((d, p, i) => d + length(path[i], p), 0);
}
// The center counters leave three crossings between the supply and delivery aisles.
function walk(a: Point, b: Point, f: Floor): Point[] {
  if ((a[1] >= 1.1 && b[1] >= 1.1) || (a[1] <= -1.1 && b[1] <= -1.1)) return [a, b];
  const gap = (x: number) => (Math.abs(x) < Math.abs(counterX(f, x > 0 ? 1 : 0)) - 1.5 ? 0 : Math.sign(x));
  if (
    gap(a[0]) === gap(b[0]) &&
    (!gap(a[0]) || Math.min(Math.abs(a[0]), Math.abs(b[0])) > Math.abs(counterX(f, a[0] > 0 ? 1 : 0)) + 1.5)
  )
    return [a, b];
  const paths: Point[][] = [];
  for (const z of [-1.35, 1.35]) {
    if (a[1] * z >= 0 && b[1] * z >= 0) paths.push([a, [a[0], z], [b[0], z], b]);
  }
  if (!paths.length)
    for (const x of [counterX(f, 0) - 1.75, 0, counterX(f, 1) + 1.75]) {
      const z = Math.sign(a[1]) * 1.35;
      paths.push([a, [x, z], [x, -z], b]);
    }
  return paths.sort((p, q) => distance(p) - distance(q))[0];
}
export function journey(f: Floor, id: string, job: Job, slot: number) {
  const at = (i: number, output = false): Point =>
    i >= 2
      ? [counterX(f, i - 2), 1.45]
      : [((i === 0) !== f.swapped ? -5 : 5) + direction(f, i) * (output ? 2.05 : -2.05), 2.51];
  const ship = job.to === 'Dock';
  const source = ship
    ? at(job.bay!, true)
    : job.key.startsWith('build:')
      ? at(job.bay!)
      : job.sourceBay !== undefined
        ? at(job.sourceBay)
        : station(f, job.from);
  const dest = ship || job.bay === undefined ? station(f, job.to) : at(job.bay);
  const approach = walk(f.positions[id], source, f),
    haul = walk(source, dest, f);
  // Constant walking speed plus handling at each end. Reserve whole planning windows.
  const pickup = 0.45 + distance(approach) / 2.65;
  const seconds = pickup + 0.55 + distance(haul) / 2.65;
  return { ...job, approach, haul, pickup, seconds, start: slot, arrival: slot + Math.ceil(seconds / 6) };
}
export type Trip = ReturnType<typeof journey>;
