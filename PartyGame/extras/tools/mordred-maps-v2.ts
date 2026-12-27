// Minions of Mordred: map shapes for balancing, version 2 (hills, marshes, more 3 and 4 stop maps), with how each one plays in mordred-maps-v2.md. Nothing in the game uses it yet.
/** Map shapes, numbered place by place, first stop first. */
export interface Shape { name: string; /** Stops, then roads: "3-3-3 a". */ note: string; start: number[]; layer: number[]; lane: number[]; to: number[][]; /** Stops where scouts see well, or badly, and traps already lying about. */ clear?: number[]; mist?: number[]; /** The same, one place at a time. */ hill?: number[]; marsh?: number[]; snares?: number }
type Link = 'a' | 'n' | 'f';
/** Rows of places. 'n': two roads on from each. 'a': straight on and either side. 'f': everywhere. Then roads to add or take away, as [from, to] by "stop.lane", 0.0 being camp. */
function rows(name: string, w: number[], link: Link | Link[], more: { add?: string[]; cut?: string[]; only?: Record<string, string> } = {}): Shape {
  const first = w.map((_, i) => w.slice(0, i).reduce((x, y) => x + y, 0)), id = (s: string) => { const [l, i] = s.split('.').map(Number); return l === 0 ? -1 : first[l - 1] + i; };
  const layer = w.flatMap((n, l) => Array(n).fill(l + 1)), lane = w.flatMap((n) => Array.from({ length: n }, (_, i) => i - (n - 1) / 2));
  let start = Array.from({ length: w[0] }, (_, i) => i);
  const to = layer.map((l, i) => {
    if (l === w.length) return [];
    const next = layer.map((_, j) => j).filter((j) => layer[j] === l + 1), k = Array.isArray(link) ? link[l - 1] : link;
    if (k === 'f') return next;
    const near = [...next].sort((a, b) => Math.abs(lane[a] - lane[i]) - Math.abs(lane[b] - lane[i]) || (lane[i] > 0 ? b - a : a - b));
    const within = next.filter((j) => Math.abs(lane[j] - lane[i]) <= 1);
    return (k === 'n' || within.length < 2 ? near.slice(0, 2) : within).sort((a, b) => a - b);
  });
  const get = (n: number) => (n < 0 ? start : to[n]), set = (n: number, v: number[]) => { if (n < 0) start = v; else to[n] = v; };
  for (const [a, bs] of Object.entries(more.only ?? {})) set(id(a), bs.split(' ').filter(Boolean).map(id));
  for (const r of more.add ?? []) { const [a, b] = r.split('>').map(id); set(a, [...get(a), b]); }
  for (const r of more.cut ?? []) { const [a, b] = r.split('>').map(id); set(a, get(a).filter((x) => x !== b)); }
  return { name, note: `${w.join('-')} ${Array.isArray(link) ? link.join('') : link}`, start, layer, lane, to };
}
export const SHAPES: Shape[] = [
  // Two stops
  rows('Short fork', [2, 2], 'f'), rows('Short classic', [3, 3], 'a'), rows('Short web', [3, 3], 'f'), rows('Short wide', [4, 4], 'a'), rows('Short wide web', [4, 4], 'f'),
  rows('Short huge', [5, 5], 'a'), rows('Short huge web', [5, 5], 'f'), rows('Short funnel', [4, 2], 'f'), rows('Short fan', [2, 4], 'f'), rows('Short big fan', [2, 5], 'f'), rows('Short big funnel', [5, 2], 'f'), rows('Short 3 then 2', [3, 2], 'f'),
  // Three stops
  rows('Classic', [3, 3, 3], 'a'), rows('Web', [3, 3, 3], 'f'), rows('Ladder', [2, 2, 2], 'f'), rows('Classic, two roads', [3, 3, 3], 'n'), rows('Fork start', [2, 3, 3], 'a'), rows('Narrow end', [3, 3, 2], 'a'),
  rows('Wide', [4, 4, 4], 'a'), rows('Wide, two roads', [4, 4, 4], 'n'), rows('Wide web', [4, 4, 4], 'f'), rows('Huge', [5, 5, 5], 'a'), rows('Huge, two roads', [5, 5, 5], 'n'), rows('Huge web', [5, 5, 5], 'f'),
  rows('Diamond', [2, 4, 2], 'a'), rows('Hourglass', [4, 2, 4], 'f'), rows('Fan', [2, 3, 4], 'a'), rows('Funnel', [4, 3, 2], 'a'), rows('Big fan', [2, 4, 5], 'a'), rows('Big funnel', [5, 4, 2], 'a'), rows('Pinch', [3, 2, 3], 'f'), rows('Fan web', [2, 3, 5], 'f'),
  rows('Two valleys', [2, 4, 4], 'n', { only: { '1.0': '2.0 2.1', '1.1': '2.2 2.3', '2.0': '3.0 3.1', '2.1': '3.0 3.1', '2.2': '3.2 3.3', '2.3': '3.2 3.3' } }),
  rows('Three valleys', [3, 6], 'n', { only: { '1.0': '2.0 2.1', '1.1': '2.2 2.3', '1.2': '2.4 2.5' } }),
  rows('Branching', [2, 4, 8], 'n', { only: { '1.0': '2.0 2.1', '1.1': '2.2 2.3', '2.0': '3.0 3.1', '2.1': '3.2 3.3', '2.2': '3.4 3.5', '2.3': '3.6 3.7' } }),
  rows('Lopsided', [3, 3, 3], 'n', { only: { '1.0': '2.0 2.1 2.2', '1.1': '2.1 2.2', '1.2': '2.1 2.2', '2.0': '3.0 3.1 3.2', '2.1': '3.0 3.1', '2.2': '3.1 3.2' } }),
  // Four stops
  rows('Long ladder', [2, 2, 2, 2], 'f'), rows('Long classic', [3, 3, 3, 3], 'a'), rows('Long web', [3, 3, 3, 3], 'f'), rows('Long wide', [4, 4, 4, 4], 'a'), rows('Long wide web', [4, 4, 4, 4], 'f'), rows('Long diamond', [2, 3, 3, 2], 'a'), rows('Zigzag', [3, 2, 3, 2], 'f'), rows('Long fan', [2, 3, 4, 5], 'a'), rows('Long funnel', [5, 4, 3, 2], 'a'),
  // Five stops
  rows('Epic ladder', [2, 2, 2, 2, 2], 'f'), rows('Epic classic', [3, 3, 3, 3, 3], 'a'), rows('Epic zigzag', [2, 3, 2, 3, 2], 'f'), rows('Epic wide', [4, 4, 4, 4, 4], 'a'),
  // Roads of different lengths
  rows('Shortcut at the start', [3, 3, 3], 'a', { add: ['0.0>2.1'] }), rows('Shortcut at the end', [3, 3, 3, 2], 'a', { add: ['2.0>4.0', '2.2>4.1'] }), rows('Tunnel', [3, 3, 3], 'a', { add: ['1.0>3.0', '1.2>3.2'] }),
  rows('High road, low road', [2, 2, 2, 2], 'f', { only: { '0.0': '1.0 1.1', '1.0': '4.0 4.1', '1.1': '2.0 2.1' } }), rows('Leapfrog', [2, 2, 2, 2], 'f', { add: ['0.0>2.0', '1.0>3.0', '1.1>3.1', '2.0>4.0', '2.1>4.1'] }),
];
const also = (of: string, tag: string, x: Partial<Shape>) => SHAPES.push({ ...SHAPES.find((s) => s.name === of)!, ...x, name: `${of} + ${tag}` });
SHAPES.push(rows('Short 6 then 2', [6, 2], 'f'), rows('Short twin valleys', [2, 4], 'n', { only: { '1.0': '2.0 2.1', '1.1': '2.2 2.3' } }), rows('Short four valleys', [4, 8], 'n', { only: { '1.0': '2.0 2.1', '1.1': '2.2 2.3', '1.2': '2.4 2.5', '1.3': '2.6 2.7' } }));
for (const m of ['Ladder', 'Fork start', 'Classic', 'Fan web', 'Long ladder']) also(m, 'old snare', { snares: 1 });
for (const m of ['Ladder', 'Classic', 'Fork start']) also(m, '2 old snares', { snares: 2 });
for (const m of ['Ladder', 'Fork start', 'Classic']) also(m, 'mist', { mist: [1, 2, 3] });
for (const m of ['Ladder', 'Fan']) also(m, 'mist, old snare', { mist: [1, 2, 3], snares: 1 });
for (const m of ['Short fork', 'Short 3 then 2', 'Short big funnel', 'Classic', 'Three valleys', 'Huge']) also(m, 'lookout first', { clear: [1] });
for (const m of ['Short fork', 'Short big funnel', 'Three valleys', 'Classic']) also(m, 'lookouts', { clear: [1, 2, 3] });
for (const m of ['Classic']) also(m, 'lookout last', { clear: [3] });
export const shape = (name: string) => SHAPES.find((s) => s.name === name)!;
// Every way through is three or four stops.
SHAPES.push(
  rows('Hop', [2, 2, 2, 2], 'f', { add: ['1.0>3.0', '1.1>3.1'] }), rows('Bypass', [3, 3, 3, 3], 'a', { add: ['1.0>3.0', '1.2>3.2'] }), rows('Back door', [2, 3, 3, 2], 'a', { add: ['0.0>2.1'] }),
  rows('Long valleys', [2, 4, 4, 2], 'n', { only: { '1.0': '2.0 2.1', '1.1': '2.2 2.3', '2.0': '3.0 3.1', '2.1': '3.0 3.1', '2.2': '3.2 3.3', '2.3': '3.2 3.3' } }),
  rows('Side by side', [2, 4, 4], 'n', { only: { '1.0': '2.0 2.1 2.2', '1.1': '2.1 2.2 2.3', '2.0': '3.0 3.1', '2.1': '3.0 3.1', '2.2': '3.2 3.3', '2.3': '3.2 3.3' } }),
  rows('Bottleneck', [4, 2, 3], 'f'), rows('Late narrows', [4, 4, 2], 'a'), rows('Long narrows', [3, 3, 3, 2], 'a'));
const mid = (of: string, l: number) => { const s = shape(of), at = s.layer.flatMap((x, i) => (x === l ? [i] : [])); return at[at.length >> 1]; };
const BASES = ['Ladder', 'Fork start', 'Classic', 'Fan web', 'Long ladder', 'Hop', 'Web', 'Long classic'];
for (const m of BASES) {
  if (!SHAPES.some((s) => s.name === `${m} + old snare`)) also(m, 'old snare', { snares: 1 });
  also(m, 'hill first', { hill: [mid(m, 1)] }); also(m, 'marsh', { marsh: [mid(m, 2)] }); also(m, 'misty middle', { mist: [2] });
  also(m, 'hill and marsh', { hill: [mid(m, 2)], marsh: [mid(m, 3)] });
}
for (const m of ['Ladder', 'Classic', 'Fork start', 'Pinch', 'Zigzag', 'Narrow end', 'Two valleys', 'Funnel']) { if (m !== 'Classic') also(m, 'lookout first', { clear: [1] }); also(m, 'lookout twice', { clear: [1, 2] }); }
for (const m of ['Two valleys', 'Diamond', 'Zigzag', 'Pinch', 'Branching']) also(m, 'old snare', { snares: 1 });
for (const m of ['Ladder', 'Long ladder', 'Hop', 'Classic', 'Fork start']) { also(m, 'marsh, old snare', { marsh: [mid(m, 2)], snares: 1 }); also(m, 'marsh, 2 old snares', { marsh: [mid(m, 2)], snares: 2 }); }
also('Long ladder', '2 old snares', { snares: 2 });
for (const m of ['Ladder', 'Long ladder', 'Hop', 'Classic', 'Fork start', 'Long classic']) { also(m, 'hills all the way', { hill: [1, 2, 3, 4].filter((l) => shape(m).layer.includes(l)).map((l) => mid(m, l)) }); also(m, 'two hills', { hill: [mid(m, 1), mid(m, 2)] }); }
for (const m of ['Long ladder', 'Hop', 'Long classic']) also(m, 'lookout twice', { clear: [1, 2] });
/** Fewest and most stops on the way through. */
export const stops = (s: Shape) => { const f = (n: number[], pick: (...x: number[]) => number): number => (n.length ? 1 + pick(...n.map((i) => f(s.to[i], pick))) : 0); return [f(s.start, Math.min), f(s.start, Math.max)]; };
export const FAIR = SHAPES.filter((s) => { const [a, b] = stops(s); return a >= 3 && b <= 4 && !(s.mist?.length === 3); });
for (const s of SHAPES) for (const [i, e] of [s.start, ...s.to].entries()) if (e.length === 1 || new Set(e).size !== e.length || (i > 0 && !e.length && s.layer[i - 1] !== Math.max(...s.layer))) throw new Error(`${s.name}: place ${i - 1} has roads ${e}`);
