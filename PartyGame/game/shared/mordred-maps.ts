// Minions of Mordred: the maps the quests are ridden on, three for each player count and level (about how often Good should win a game played on them, by bots).
// The tables behind the picks are in extras/tools/mordred-maps-v3.md, and that folder keeps its own untouched copy. Players only ever see a stop or two at a time.
/** Map shapes, numbered place by place, first stop first. */
export interface Shape { name: string; /** Stops, then roads: "3-3-3 a". */ note: string; start: number[]; layer: number[]; lane: number[]; to: number[][]; /** Stops where scouts see well, or badly, and traps already lying about. */ clear?: number[]; mist?: number[]; /** The same, one place at a time. */ hill?: number[]; marsh?: number[]; snares?: number; /** Neighbours with no side path between them. */ wall?: string[] }
/** Fewest and most stops on the way through. */
export const stops = (s: Shape) => { const f = (n: number[], pick: (...x: number[]) => number): number => (n.length ? 1 + pick(...n.map((i) => f(s.to[i], pick))) : 0); return [f(s.start, Math.min), f(s.start, Math.max)]; };
/** Rows of places, then where each place's roads go: '01 12 23' is three places with two roads each. `add` is roads that skip a stop, as "stop.lane>stop.lane". `wall` is where the side paths stop: "2.1" is no path between the second and third places of stop 2. */
function map(name: string, w: number[], steps: string[], more: { add?: string[]; wall?: string[] } = {}): Shape {
  const first = w.map((_, i) => w.slice(0, i).reduce((x, y) => x + y, 0)), id = (s: string) => { const [l, i] = s.split('.').map(Number); return l === 0 ? -1 : first[l - 1] + i; };
  const layer = w.flatMap((n, l) => Array(n).fill(l + 1)), lane = w.flatMap((n) => Array.from({ length: n }, (_, i) => i - (n - 1) / 2));
  const start = Array.from({ length: w[0] }, (_, i) => i), to: number[][] = layer.map(() => []);
  steps.forEach((s, l) => { const from = s.split(' '); if (from.length !== w[l]) throw new Error(`${name}: step ${l + 1}`); from.forEach((x, i) => { to[first[l] + i] = [...x].map((d) => { if (+d >= w[l + 1]) throw new Error(`${name}: ${s}`); return first[l + 1] + +d; }); }); });
  for (const r of more.add ?? []) { const [a, b] = r.split('>').map(id); (a < 0 ? start : to[a]).push(b); }
  return { name, note: w.join('-'), start, layer, lane, to, ...(more.wall ? { wall: more.wall.map((x) => `${id(x)}-${id(x) + 1}`) } : {}) };
}
const X3 = '01 02 12', L4 = '01 12 12 23', A4 = '01 012 123 23', W4 = '01 02 13 23', V4 = '01 01 23 23', A5 = '01 012 123 234 34', L5 = '01 12 13 23 34';
const T34 = '01 12 23', T43 = '01 01 12 12', T45 = '01 12 23 34', T54 = '01 01 12 23 23', F34 = '012 12 123', F43 = '01 02 02 12', F45 = '012 123 123 234', F54 = '01 012 12 123 23';
export const BASE: Shape[] = [
  map('Crossroads', [3, 3, 3], [X3, X3]), map('Switchback', [3, 3, 3], ['01 01 12', '01 12 12']), map('Tangle', [3, 3, 3], ['02 01 12', '01 12 02']),
  map('Barrel', [3, 4, 3], [T34, T43]), map('Cask', [3, 4, 3], [F34, F43]), map('Waist', [4, 3, 4], [T43, T34]), map('Broad waist', [4, 3, 4], [F43, F34]),
  map('Opening', [3, 3, 4], [X3, T34]), map('Closing', [4, 4, 3], [L4, T43]), map('Shoulder', [3, 4, 4], [T34, L4]), map('Delta', [3, 4, 5], [T34, T45]), map('Broad delta', [3, 4, 5], [F34, F45]),
  map('Meadow', [4, 4, 4], [A4, A4]), map('Four lanes', [4, 4, 4], [L4, L4]), map('Weave', [4, 4, 4], [W4, W4]), map('River', [4, 4, 4], [L4, V4], { wall: ['2.1', '3.1'] }), map('Two valleys', [4, 4, 4], [V4, V4], { wall: ['1.1', '2.1', '3.1'] }),
  map('Moor', [5, 5, 5], [A5, A5]), map('Five lanes', [5, 5, 5], [L5, L5]), map('Ridge', [5, 5, 5], [A5, '01 012 12 34 34'], { wall: ['2.2', '3.2'] }),
  map('Big barrel', [4, 5, 4], [T45, T54]), map('Great barrel', [4, 5, 4], [F45, F54]), map('Big waist', [5, 4, 5], [T54, T45]), map('Great waist', [5, 4, 5], [F54, F45]),
  map('Narrowing', [5, 4, 3], [T54, T43]), map('Kite', [3, 5, 4], ['01 123 34', T54]), map('Fanfare', [3, 5, 5], ['012 123 234', A5]),
  map('Wishbone', [2, 3, 3], ['01 12', X3]), map('Little delta', [2, 3, 4], ['01 12', T34]), map('Fork', [2, 4, 4], ['01 23', L4]), map('Broad fork', [2, 4, 4], ['012 123', A4]), map('Spray', [2, 4, 5], ['01 23', T45]),
  // Four stops
  map('Long crossroads', [3, 3, 3, 3], [X3, X3, X3]), map('Long switchback', [3, 3, 3, 3], ['01 01 12', '01 12 12', '01 01 12']), map('Long barrel', [3, 4, 4, 3], [T34, L4, T43]), map('Long cask', [3, 4, 4, 3], [F34, A4, F43]),
  map('Caterpillar', [3, 4, 3, 4], [T34, T43, T34]), map('Concertina', [4, 3, 4, 3], [T43, T34, T43]), map('Big caterpillar', [4, 5, 4, 5], [T45, T54, T45]),
  map('Long meadow', [4, 4, 4, 4], [A4, A4, A4]), map('Long four lanes', [4, 4, 4, 4], [L4, L4, L4]), map('Long weave', [4, 4, 4, 4], [W4, W4, W4]),
  map('Long river', [4, 4, 4, 4], [L4, V4, V4], { wall: ['2.1', '3.1', '4.1'] }), map('Ford', [4, 4, 4, 4], [V4, L4, V4], { wall: ['1.1', '2.1', '3.1', '4.1'] }),
  map('Long fork', [2, 3, 4, 4], ['01 12', T34, L4]), map('Spindle', [2, 4, 4, 3], ['01 23', L4, T43]), map('Long delta', [2, 3, 4, 5], ['01 12', T34, T45]), map('Long narrowing', [5, 4, 4, 3], [T54, L4, T43]),
  map('Long moor', [4, 5, 5, 4], [F45, A5, F54]), map('Long kite', [3, 5, 5, 3], ['01 123 34', A5, '01 01 02 12 12']),
  // Split by water or cliffs, with no side paths across
  map('Parting', [2, 4, 4], ['01 23', V4], { wall: ['2.1', '3.1'] }), map('Long parting', [2, 4, 4, 4], ['01 23', L4, V4], { wall: ['2.1', '3.1', '4.1'] }), map('Three glens', [3, 6, 6], ['01 23 45', '01 01 23 23 45 45'], { wall: ['2.1', '2.3', '3.1', '3.3'] }),
  map('Islands', [4, 4, 4, 3], [V4, V4, T43], { wall: ['1.1', '2.1', '3.1'] }), map('Late river', [3, 4, 4, 4], [T34, L4, V4], { wall: ['3.1', '4.1'] }), map('Estuary', [3, 4, 5], [T34, '01 01 34 34'.replace('01 01', '01 12')], { wall: ['2.1', '3.2'] }),
  // Roads that skip a stop
  map('Side roads', [3, 4, 4, 3], [T34, L4, T43], { add: ['1.0>3.0', '1.2>3.3'] }), map('Late shortcut', [4, 4, 4, 4], [L4, L4, L4], { add: ['2.0>4.0', '2.3>4.3'] }), map('Back gate', [3, 3, 4, 3], [X3, T34, T43], { add: ['0.0>2.0'] }), map('Old highway', [2, 4, 4, 4], ['01 23', L4, L4], { add: ['0.0>2.1', '0.0>2.2'] }),
];
const col = (s: Shape, l: number) => s.layer.flatMap((x, i) => (x === l ? [i] : [])), mid = (s: Shape, l: number) => { const c = col(s, l); return c[c.length >> 1]; };
const last = (s: Shape) => Math.max(...s.layer);
/** Side paths a map loses: every one, or only the middle one of each stop. */
const gaps = (s: Shape, pick: (c: number[]) => number[]) => ({ wall: [...new Set([...(s.wall ?? []), ...Array.from({ length: last(s) }, (_, i) => col(s, i + 1)).flatMap((c) => pick(c).map((x) => `${x}-${x + 1}`))])] });
const TAGS: Record<string, (s: Shape) => Partial<Shape>> = {
  'old snare': () => ({ snares: 1 }), '2 old snares': () => ({ snares: 2 }), '3 old snares': () => ({ snares: 3 }),
  marsh: (s) => ({ marsh: [mid(s, 2)] }), '2 marshes': (s) => ({ marsh: [mid(s, 2), mid(s, 3)] }),
  hill: (s) => ({ hill: [mid(s, 1)] }), '2 hills': (s) => ({ hill: [mid(s, 1), mid(s, 2)] }),
  'hills all the way': (s) => ({ hill: Array.from({ length: last(s) }, (_, i) => mid(s, i + 1)) }),
  'high ground': (s) => ({ hill: Array.from({ length: last(s) }, (_, i) => col(s, i + 1).slice(0, 2)).flat() }),
  cliff: (s) => gaps(s, (c) => (c.length > 2 ? [c[(c.length >> 1) - 1]] : [])), 'no side paths': (s) => gaps(s, (c) => c.slice(0, -1)),
};
/** "Barrel + old snare": the shape, and then what is special about it. */
export function named(name: string): Shape {
  const [b, t] = name.split(' + '), s = BASE.find((x) => x.name === b), tags = t ? t.split(', ') : []; if (!s || tags.some((x) => !TAGS[x])) throw new Error(name);
  return { ...s, ...Object.assign({}, ...tags.map((x) => TAGS[x](s))), name };
}
for (const s of BASE) {
  const [a, b] = stops(s); if (a < 3 || b > 4) throw new Error(`${s.name}: ${a}-${b} stops`);
  s.to.forEach((e, i) => {
    if (s.layer[i] === last(s)) return; const next = col(s, s.layer[i] + 1);
    if (e.length < 2 || new Set(e).size !== e.length || next.every((n) => e.includes(n))) throw new Error(`${s.name}: place ${i} has roads ${e}`);
  });
  s.layer.forEach((_, i) => { if (!s.start.includes(i) && !s.to.some((e) => e.includes(i))) throw new Error(`${s.name}: no road to ${i}`); });
}
/** What PICKS is sorted by. */
export const LEVELS = [30, 40, 50, 60, 70];
/** The three choices for about 30, 40, 50, 60 and 70% Good wins, by player count. Numbered 1 to 105 in this order. */
export const PICKS: Record<number, string[][]> = {
  5: [["Islands + 2 old snares", "Weave + 2 old snares", "Caterpillar + 2 old snares"], ["Four lanes + old snare", "Cask + old snare", "Barrel + old snare"], ["Three glens + old snare", "Meadow + old snare", "Side roads + no side paths, old snare"], ["Long cask", "Broad delta", "Late river"], ["Great barrel", "Two valleys", "Big caterpillar"]],
  6: [["Long crossroads + 3 old snares", "Switchback + marsh, 3 old snares", "Caterpillar + marsh, 3 old snares"], ["Islands + 3 old snares", "Parting + marsh, 3 old snares", "Long barrel + 3 old snares"], ["Kite + 2 old snares", "Cask + 2 old snares", "Meadow + 2 old snares"], ["Barrel + no side paths, old snare", "Big barrel + 2 old snares", "Three glens + 2 old snares"], ["Long weave + old snare", "Ridge + 2 old snares", "Late river"]],
  7: [["Kite + 2 old snares", "Islands + marsh, 2 old snares", "Cask + marsh, old snare"], ["Three glens + old snare", "Caterpillar + old snare", "Estuary + old snare"], ["Delta", "Barrel", "Long kite"], ["Long four lanes", "Long parting", "Big barrel"], ["Moor + no side paths", "Weave + no side paths", "Ridge + no side paths"]],
  8: [["Caterpillar + marsh, 3 old snares", "Long switchback + 3 old snares", "Long barrel + 3 old snares"], ["Weave + 3 old snares", "Barrel + 3 old snares", "Islands + 3 old snares"], ["Big barrel + 2 old snares", "Four lanes + 2 old snares", "Switchback + no side paths, 2 old snares"], ["River + old snare", "Three glens + 2 old snares", "Closing + old snare"], ["Great barrel + old snare", "Broad delta", "Side roads + no side paths, old snare"]],
  9: [["Islands + 2 old snares", "Broad waist + 2 old snares", "Long barrel + 2 old snares"], ["Switchback + marsh, old snare", "Old highway", "Four lanes + 2 old snares"], ["Late shortcut", "Big barrel", "Long switchback"], ["Side roads + no side paths", "Broad delta", "Estuary"], ["River + hill", "Great barrel + hill", "Kite + hill"]],
  10: [["Ford", "Long meadow", "Weave"], ["Long kite", "Three glens", "Switchback"], ["Long moor + hill", "Great barrel + hill", "Four lanes + no side paths, 2 hills"], ["Caterpillar + hills all the way", "Long barrel + hills all the way", "River + hills all the way"], ["Estuary + high ground", "Barrel + high ground", "Side roads + high ground"]],
  11: [["Islands + 3 old snares", "Caterpillar + 3 old snares", "Long crossroads + marsh, 2 old snares"], ["Long barrel + 2 old snares", "Long switchback + 2 old snares", "Broad waist + old snare"], ["Waist", "Opening + old snare", "Late river + old snare"], ["Cask", "Kite + old snare", "Barrel + no side paths, old snare"], ["Weave + no side paths, hill", "Great barrel + no side paths, hill", "Meadow + no side paths, hill"]],
};
for (const v of Object.values(PICKS)) v.flat().forEach(named);
