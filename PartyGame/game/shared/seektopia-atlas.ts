import { Rng } from './rng';

export const MODES = {
  walk: { name: 'Walk', speed: 1, interval: 0, color: '#806849' },
  horse: { name: 'Horseback', speed: 1.5, interval: 0, color: '#ac5f40' },
  coach: { name: 'Stagecoach', speed: 3.2, interval: 0, color: '#bf7e34' },
  row: { name: 'Rowboat', speed: 1.5, interval: 0, color: '#438d97' },
  canal: { name: 'Canal boat', speed: 2.4, interval: 36, color: '#33786d' },
  ferry: { name: 'Steamboat', speed: 4.5, interval: 36, color: '#275e8a' },
  train: { name: 'Steam train', speed: 6, interval: 40, color: '#393847' },
} as const;
export type Mode = keyof typeof MODES;
/** The regional playtest boost is for walking and riding, above the selected transport pace. */
export const regionalModeSpeed = (mode: Mode, pace: number) => mode === 'walk' || mode === 'horse' ? pace * 1.5 : pace;
type Infrastructure = 'rail' | 'road' | 'channel' | 'ferry';
export const MAX_TRANSIT_APPROACHES = 6;
const infrastructure: Partial<Record<Mode, Infrastructure>> = { train: 'rail', coach: 'road', row: 'channel', canal: 'channel', ferry: 'ferry' };
export const transitInfrastructure = (mode: Mode) => infrastructure[mode];
export type Biome = 'sea' | 'lake' | 'coastal' | 'saltmarsh' | 'lakefront' | 'marsh' | 'pasture' | 'grass' | 'wood' | 'heath' | 'hill' | 'mountain';
export const BIOME_NAMES: Record<Biome, string> = {
  sea: 'Open sea', lake: 'Lake', coastal: 'Coastal dunes', saltmarsh: 'Salt marsh', lakefront: 'Lakeshore',
  marsh: 'Freshwater marsh', pasture: 'Farmland', grass: 'Meadow', wood: 'Woodland', heath: 'Heath', hill: 'Foothills', mountain: 'High mountains',
};
export type PlaceSize = 'village' | 'small town' | 'large town' | 'city';
export interface Site {
  id: number; x: number; y: number; name: string; tags: string[]; elevation: number; region: string;
  services?: { mode: Mode; name: string }[];
}
export interface Hex extends Site {
  q: number; r: number; biome: Biome; settlement?: PlaceSize; eligible: boolean;
  /** Buildings of each kind inside a settlement, counted from its town plan. */
  counts?: Record<string, number>;
}
export type StreetKind = 'main' | 'lane';
export const STREET_WIDTH_LABEL: Record<StreetKind, string> = { main: 'Wide street', lane: 'Narrow lane' };
interface StreetFrontage { name: string; kind: StreetKind }
export interface TownStreet extends StreetFrontage { blocks: number[] }
export interface Link {
  a: number; b: number; modes: Mode[]; pass?: boolean; bridge?: boolean; street?: StreetKind;
  valleyRoad?: boolean; footTrail?: 'path' | 'saddle';
}
export interface Corridor { id: string; name: string; mode: Mode; nodes: number[]; stops: number[] }
export interface AtlasSpec { seed: number; players: number; size: number; density: number }
export interface Atlas {
  seed: number; name: string; width: number; height: number; start: number; cells: Hex[]; links: Link[];
  lines: Partial<Record<Mode, string>>; corridors: Corridor[]; spec: AtlasSpec;
}
export interface Block extends Site { kind: string; hiding: boolean; height: number; streetDegree: number; streets: StreetFrontage[] }
export interface Town {
  hexId: number; name: string; width: number; height: number; blocks: Block[]; links: Link[]; streets: TownStreet[]; entrance: number; center: number; water: boolean;
  arrivals: Partial<Record<Mode, number>>;
}
export interface Leg { from: number; to: number; start: number; end: number; line?: string; stop?: boolean; footOnlyPass?: 'trail' | 'saddle'; valleyRoad?: boolean }
export interface Route { mode: Mode; name: string; to: number; depart: number; arrive: number; legs: Leg[] }
export function footOnlyPasses(route: Route) {
  const passes: Leg[] = [];
  let current: Leg | undefined;
  for (const leg of route.legs) {
    if (!leg.footOnlyPass) { current = undefined; continue; }
    if (!current) passes.push(leg);
    else if (leg.footOnlyPass === 'saddle') passes[passes.length - 1] = leg;
    current = leg;
  }
  return passes;
}

const sizes = [704, 556, 398, 280, 200];
export const targetTimes = [[15, 5], [13, 5], [11, 4], [9, 3], [7, 3]];
const prefixes = ['Alder', 'Bramble', 'Copper', 'Dun', 'Elm', 'Fern', 'Grove', 'Hawthorn', 'Iron', 'Juniper', 'Kettle', 'Lark', 'Moss', 'North', 'Oak', 'Pine', 'Quarry', 'Rook', 'Silver', 'Thistle', 'Vale', 'Willow', 'Yew'];
// The generated name endings each have one canonical rhyme for the word-list clue.
const townNameEndings = {
  bridge: 'ridge', brook: 'hook', bury: 'cherry', combe: 'room', croft: 'loft',
  dale: 'sail', den: 'pen', field: 'shield', ford: 'board', gate: 'late',
  haven: 'raven', holt: 'bolt', mere: 'dear', mill: 'hill', port: 'fort',
  stead: 'bread', ton: 'run', wick: 'brick', wood: 'good',
};
const suffixes = Object.keys(townNameEndings) as (keyof typeof townNameEndings)[];
export function settlementRhyme(name: string): string | undefined {
  const lower = name.toLowerCase();
  const ending = suffixes.find(suffix => lower.endsWith(suffix));
  return ending && townNameEndings[ending];
}
const districts = ['Briar Uplands', 'Crown March', 'Fennick Shore', 'Low Alder', 'Northcairn', 'Rook Vale'];
const rural = ['church', 'market', 'inn', 'mine', 'monastery', 'university', 'blacksmith'];
const castleChance: Record<PlaceSize, number> = { village: .06, 'small town': .13, 'large town': .25, city: .45 };
const axial = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const hexDistance = (a: Pick<Hex, 'q' | 'r'>, b: Pick<Hex, 'q' | 'r'>) =>
  Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
export const blockDistance = (a: Site, b: Site) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const isLand = (c: Hex) => c.biome !== 'sea' && c.biome !== 'lake';

function chartPath(from: Hex, to: Hex, neighbors: (cell: Hex) => Hex[], cost: (a: Hex, b: Hex) => number,
  turn?: (from: Hex | undefined, at: Hex, to: Hex) => boolean): Hex[] {
  type Step = { at: Hex; previous?: Step; distance: number };
  const open = new Map<string, Step>([[String(from.id), { at: from, distance: 0 }]]);
  const bestKnown = new Map([[String(from.id), 0]]);
  while (open.size) {
    let key = '', next: Step | undefined, best = Infinity;
    for (const [id, step] of open) {
      const estimate = step.distance + hexDistance(step.at, to);
      if (estimate < best) { best = estimate; next = step; key = id; }
    }
    if (!next) break;
    if (next.at === to) {
      const path: Hex[] = [];
      for (let step: Step | undefined = next; step; step = step.previous) path.unshift(step.at);
      return path;
    }
    open.delete(key);
    for (const cell of neighbors(next.at)) {
      if (turn && !turn(next.previous?.at, next.at, cell)) continue;
      const travel = next.distance + cost(next.at, cell);
      const state = turn ? next.at.id + '/' + cell.id : String(cell.id);
      if (travel >= (bestKnown.get(state) ?? Infinity)) continue;
      // Restricted turns can make returning to an earlier hex attractive. A corridor never doubles back through itself.
      if (turn) {
        let visited: Step | undefined = next;
        while (visited && visited.at !== cell) visited = visited.previous;
        if (visited) continue;
      }
      bestKnown.set(state, travel);
      open.set(state, { at: cell, previous: next, distance: travel });
    }
  }
  throw new Error('Atlas corridor has no route.');
}

export function makeAtlas(seed: number, players: number, size = 0, density = 30): Atlas {
  const rng = new Rng(seed);
  const count = size || sizes[players - 2] || sizes[0];
  // Portrait: hexes are wider than their row pitch, so .7 columns per row draws about 4:5 on screen.
  const width = Math.round(Math.sqrt(count * .7));
  const height = Math.round(count / width);
  const variation = rng.range(0, Math.PI * 2);
  const mouthRow = Math.round((.48 + .043 * Math.sin(variation)) * (height - 1));
  const shoreAt = (y: number) => Math.max(8, Math.min(width - 2, Math.round(width - 2.6 -
    (width * .12) * Math.exp(-((y - mouthRow) ** 2) / (height * .53)) +
    (width * .049) * Math.sin(y * 4.7 / height + variation) + .65 * Math.sin(y * 1.15 + variation))));
  const valley = (x: number) => {
    const u = x / (shoreAt(mouthRow) - 1);
    const amplitude = height * .135;
    return mouthRow + Math.sin(u * 7 + variation) * amplitude * (1 - u) +
      Math.sin(u * 7.9) * amplitude * .8 * Math.sin(Math.PI * Math.min(1, u));
  };
  const lakeX = Math.round(width * .27);
  const lakeY = Math.round(height * .77);
  const name = ({ 27: 'Alder Reach', 91: 'Copper Coast', 185: 'Westmere' } as Record<number, string>)[seed] ?? rng.pick(prefixes) + ' Reach';
  const cells: Hex[] = [];
  for (let r = 0; r < height; r++) for (let x = 0; x < width; x++) {
    const y = r;
    const id = y * width + x;
    const shore = shoreAt(y);
    const lake = ((x - lakeX + (y - lakeY) * .6) / (1 + width * .049)) ** 2 +
      ((y - lakeY) / (.72 + height * .039)) ** 2 < 1;
    const tarn = x <= Math.min(shore, shoreAt(y - 1), shoreAt(y + 1)) - 3 && ((x - width * .73) / (width * .051)) ** 2 +
      ((y - height * .77 + (x - width * .73) * .28) / (height * .064)) ** 2 < 1;
    const ridgeY = height * .22 + Math.sin(x * .3 + variation) * height * .063;
    const ridge = Math.exp(-(((x - width * .24) / (width * .23)) ** 2)) *
      Math.exp(-(((y - ridgeY) / (height * .163)) ** 2));
    const foothills = Math.exp(-(((x - width * .61) / (width * .19)) ** 2 + ((y - height * .73) / (height * .21)) ** 2));
    const lowland = Math.exp(-((y - valley(x)) ** 2) / 2.2);
    const elevation = x >= shore ? 0 : Math.max(2, Math.round(24 + ridge * 115 + foothills * 48 - lowland * 19 +
      12 * Math.sin(x * .29 + y * .62 + variation) + rng.int(13)));
    const forest = Math.sin(x * .41 + variation) + Math.cos(y * .5 - x * .24) + Math.sin(x * .82 + y * .72) * .29;
    const nearCoast = shore - x <= 2;
    const estuary = nearCoast && Math.abs(y - mouthRow) <= height * .16 && elevation < 53;
    const biome: Biome = x >= shore ? 'sea' : lake || tarn ? 'lake' : estuary ? 'saltmarsh' :
      nearCoast && elevation < 47 ? 'coastal' : elevation >= 86 ? 'mountain' :
      lowland > .44 && x > width * .49 && elevation < 28 ? 'marsh' : forest > .61 && elevation < 67 ? 'wood' :
      elevation >= 56 ? 'hill' : elevation > 37 && forest < -.27 ? 'heath' : lowland > .23 || forest < -.37 ? 'pasture' : 'grass';
    const tags: string[] = [biome];
    const region = districts[Math.min(2, Math.floor(x / shore * 3)) + (r > valley(x) ? 3 : 0)];
    cells.push({ id, x, y, q: x - Math.floor(r / 2), r, biome, elevation, tags, region, name: biome === 'sea' ? 'Outer Sea' : lake ? 'Mirror Lake' : tarn ? 'Foxwater' : 'Hex '+(x + 1)+'·'+(y + 1), eligible: false });
  }

  const at = (x: number, y: number) => x >= 0 && x < width && y >= 0 && y < height ? cells[y * width + x] : undefined;
  const neighbors = (c: Hex) => axial.flatMap(([dq, dr]) => {
    const row = c.r + dr;
    const cell = at(c.q + dq + Math.floor(row / 2), row);
    return cell ? [cell] : [];
  });
  for (const c of cells) if (isLand(c)) {
    const adjacent = neighbors(c);
    if (adjacent.some(b => b.biome === 'sea')) c.tags.push('coast');
    if (adjacent.some(b => b.biome === 'lake')) {
      c.tags.push('lakefront');
      if (c.biome !== 'mountain' && c.biome !== 'coastal' && c.biome !== 'saltmarsh') {
        c.biome = 'lakefront';
        c.tags[0] = 'lakefront';
      }
    }
  }
  const land = cells.filter(isLand);
  const coast = (y: number) => at(shoreAt(y) - 1, y)!;
  const closestLand = (x: number, y: number) => land.reduce((a, b) =>
    Math.hypot(a.x - x, a.y - y) <= Math.hypot(b.x - x, b.y - y) ? a : b);
  const landNeighbors = (c: Hex) => neighbors(c).filter(isLand);
  const mouth = coast(mouthRow);
  const estuaryPort = Array.from({ length: height - 4 }, (_, y) => coast(y + 2)).filter(c => {
    const sea = neighbors(c).filter(n => n.biome === 'sea');
    return sea.some(n => n.y < c.y) && sea.some(n => n.y > c.y);
  }).sort((a, b) => hexDistance(a, mouth) - hexDistance(b, mouth))[0];
  const ports = [coast(1), ...(estuaryPort ? [estuaryPort] : []), coast(height - 2)];
  const riverSource = closestLand(0, valley(0));
  const river = chartPath(riverSource, mouth, landNeighbors, (a, b) =>
    1 + Math.abs(b.y - valley(b.x)) * 1.6 + Math.max(0, b.elevation - a.elevation) / 39);
  const riverIds = new Set(river.map(c => c.id));
  const approaches = cells.map(() => new Set<string>());
  const hasApproach = (kind: Infrastructure, from: Hex, to: Hex) => approaches[from.id].has(kind + '/' + to.id);
  function reserve(kind: Infrastructure, path: Hex[]) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      approaches[a.id].add(kind + '/' + b.id);
      approaches[b.id].add(kind + '/' + a.id);
    }
    return path;
  }
  reserve('channel', river);
  function corridor(kind: Infrastructure, from: Hex, to: Hex, cost: (a: Hex, b: Hex) => number, nearby = landNeighbors) {
    const candidate = (a: Hex, b: Hex) => hasApproach(kind, a, b) ||
      !landNeighbors(a).some(via => hasApproach(kind, a, via) && hasApproach(kind, via, b));
    const available = (cell: Hex) => nearby(cell).filter(next => candidate(cell, next));
    const room = (c: Hex) => approaches[c.id].size <= MAX_TRANSIT_APPROACHES - (c === from || c === to ? 1 : 2);
    const finish = (path: Hex[]) => {
      // A bend through a third hex gains nothing when the two ends already share a direct link.
      for (let i = 1; i + 1 < path.length;) {
        if (hasApproach(kind, path[i - 1], path[i + 1]) && nearby(path[i - 1]).includes(path[i + 1])) path.splice(i, 1);
        else i++;
      }
      return reserve(kind, path);
    };
    try {
      return finish(chartPath(from, to, cell => available(cell).filter(next => hasApproach(kind, cell, next) || room(cell) && room(next)), cost));
    } catch {
      // A busy junction with one slot left can still carry a route along existing infrastructure before it branches.
      return finish(chartPath(from, to, available, cost, (previous, at, next) => {
        const incoming = Number(!!previous && !hasApproach(kind, at, previous));
        const outgoing = Number(!hasApproach(kind, at, next));
        return approaches[at.id].size + incoming + outgoing <= MAX_TRANSIT_APPROACHES &&
          approaches[next.id].size + outgoing <= MAX_TRANSIT_APPROACHES;
      }));
    }
  }
  /** Once a branch reaches the trunk, carry it along the existing line to its destination. */
  function joinTrunk(kind: Infrastructure, from: Hex, trunk: Hex[], cost: (a: Hex, b: Hex) => number, nearby = landNeighbors) {
    const positions = new Map(trunk.map((cell, i) => [cell.id, i]));
    return corridor(kind, from, trunk.at(-1)!, (a, b) => positions.has(a.id) ? 1 : cost(a, b) + 2, cell => {
      const i = positions.get(cell.id);
      return i === undefined ? nearby(cell) : trunk.slice(i + 1, i + 2);
    });
  }
  const atAxial = (q: number, r: number) => at(q + Math.floor(r / 2), r);
  const parallel = (kind: Infrastructure, a: Hex, b: Hex) => axial.some(([dq, dr]) => {
    const from = atAxial(a.q + dq, a.r + dr), to = atAxial(b.q + dq, b.r + dr);
    return from && to && hasApproach(kind, from, to);
  });
  for (const c of river) c.tags.push('river');
  const banks = Array.from({ length: width }, (_, x) => {
    const column = river.filter(c => c.x === x);
    return column.length ? column.reduce((sum, c) => sum + c.y, 0) / column.length : mouth.y;
  });
  for (const c of land) if (c.y > banks[c.x]) c.tags.push('south-bank');
  const cityX = Math.floor(width * .43), cityY = valley(cityX) + 1;
  const firstCity = land.filter(c => !riverIds.has(c.id) && c.tags.includes('south-bank')).sort((a, b) =>
    Math.hypot(a.x - cityX, a.y - cityY) - Math.hypot(b.x - cityX, b.y - cityY))[0];
  const reservoir = land.filter(c => neighbors(c).some(b => b.biome === 'lake' && b.name === 'Mirror Lake')).sort((a, b) => b.x - a.x || b.y - a.y)[0];
  function cut(from: Hex, trunk: Hex[], bank: number, avoid = new Set<number>()) {
    const head = trunk[0], dx = head.x - from.x, dy = head.y - from.y;
    const axisLength = Math.hypot(dx, dy);
    const allowed = new Set(trunk.map(c => c.id));
    const nearbyWater = new Set(land.filter(c => [...approaches[c.id]].some(s => s.startsWith('channel/'))).flatMap(c => neighbors(c).map(n => n.id)));
    return joinTrunk('channel', from, trunk, (a, b) => {
      const u = axisLength ? Math.min(1, Math.max(0, ((b.x - from.x) * dx + (b.y - from.y) * dy) / (axisLength ** 2))) : 0;
      const bend = axisLength ? Math.sin(Math.PI * u) * height * .16 * bank / axisLength : 0;
      const deviation = Math.hypot(b.x - from.x - dx * u + dy * bend, b.y - from.y - dy * u - dx * bend);
      const alongWater = parallel('channel', a, b) ? 16 : 0;
      const highGround = Math.max(0, b.elevation - 50) * .3 + (b.biome === 'mountain' ? 12 : 0);
      const nearAnother = !allowed.has(b.id) && nearbyWater.has(b.id);
      return 1 + Math.abs(b.elevation - a.elevation) / 16 + highGround + deviation * .58 + alongWater + (nearAnother ? 5 : 0) +
        (riverIds.has(b.id) && !allowed.has(b.id) ? 20 : 0);
    }, cell => landNeighbors(cell).filter(n => allowed.has(n.id) || !avoid.has(n.id)));
  }
  const mirrorCut = cut(reservoir, [firstCity], 1, riverIds);
  // The canal enters the River Wren itself and shares its channel downstream to the established mouth landing.
  const riverTrunk = river.slice(river.findIndex(c => c.x >= firstCity.x));
  const riverMergeEnd = Math.max(1, riverTrunk.length - 2);
  const canalApproach = cut(firstCity, riverTrunk.slice(0, riverMergeEnd), 1, new Set([...riverIds, ...mirrorCut.map(c => c.id)]));
  const mirrorCanal = [...mirrorCut, ...canalApproach.slice(1), ...riverTrunk.slice(riverMergeEnd)];
  const mirrorIds = new Set(mirrorCanal.map(c => c.id));
  const cityOnCanal = mirrorCut.length - 1;
  const northJunction = Math.min(cityOnCanal + 1, mirrorCanal.length - 2);
  const southJunction = Math.max(1, cityOnCanal - 2);
  const sharedCanal = mirrorCanal.slice(southJunction, northJunction + 1).reverse();
  const northTrunk = mirrorCanal.slice(northJunction, northJunction + 4).reverse();
  const northCut = cut(closestLand(firstCity.x + width * .15, 1), northTrunk, -1, mirrorIds);
  const southCut = cut(closestLand(firstCity.x + width * .08, height - 2), mirrorCanal.slice(0, southJunction + 1), -1,
    new Set([...mirrorIds, ...northCut.map(c => c.id)])).reverse();
  const crossCanal = [...northCut, ...sharedCanal.slice(1), ...southCut.slice(1)];
  const railStart = closestLand(1, Math.round(height * .65));
  const railCost = (a: Hex, b: Hex) => 1 + Math.abs(a.elevation - b.elevation) / 24 + Math.max(0, b.elevation - 57) / 18 +
    (parallel('channel', a, b) || hasApproach('channel', a, b) ? 4 : 0);
  const approach = corridor('rail', railStart, firstCity, railCost);
  const shoreJunction = at(shoreAt(mouthRow) - 2, mouthRow)!;
  const easternRail = corridor('rail', firstCity, shoreJunction, (a, b) => railCost(a, b) + (approach.includes(b) ? 500 : 0));
  const rail = [...approach, ...easternRail.slice(1)];
  const uplandStart = closestLand(width * .25, 1);
  const cityApproaches = [approach.slice(0, -1), easternRail.slice(1).reverse()];
  const nearestTrack = (path: Hex[]) => Math.min(...path.map(c => hexDistance(c, uplandStart)));
  cityApproaches.sort((a, b) => nearestTrack(a) - nearestTrack(b));
  const [trunk, opposite] = cityApproaches;
  // A web, not a hub: the Upland line meets the valley a few stations out rather than at the start city, and the
  // cross-country coaches set off from valley towns too, so the first hider has no instant pick of every direction.
  const uplandJunction = trunk[Math.max(0, trunk.length - 4)];
  const upland = joinTrunk('rail', uplandStart, trunk.slice(0, trunk.indexOf(uplandJunction) + 1), (a, b) => railCost(a, b) + (parallel('rail', a, b) ? 5 : 0),
    c => landNeighbors(c).filter(n => n !== firstCity && !opposite.includes(n)));
  const westHub = approach[Math.round((approach.length - 1) * .5)];
  const eastHub = easternRail[Math.round((easternRail.length - 1) * .5)];
  const coastalCost = (a: Hex, b: Hex) => railCost(a, b) + Math.abs(b.x - shoreAt(b.y) + 2) * .84 +
    (rail.includes(b) && b !== shoreJunction ? 42 : 0);
  const northCoast = corridor('rail', ports[0], shoreJunction, coastalCost, c => landNeighbors(c).filter(n => n === shoreJunction || n.y < mouthRow));
  const southCoast = corridor('rail', shoreJunction, ports.at(-1)!, (a, b) => coastalCost(a, b) + Math.max(0, mouthRow - b.y) * 6,
    c => landNeighbors(c).filter(n => !northCoast.includes(n)));
  const coastRail = [...northCoast, ...southCoast.slice(1)];
  const coach = corridor('road', closestLand(0, height * .29), ports[0], (a, b) =>
    1 + Math.abs(a.elevation - b.elevation) / 36 + Math.max(0, b.elevation - 53) / 35 + (rail.includes(b) ? 2 : 0) +
      Math.abs(b.y - height * (.22 + Math.sin(b.x / width * 7.5 + variation) * .109)) * .46);
  const roadCost = (a: Hex, b: Hex) => hasApproach('road', a, b) ? 1 : 1.3 + Math.abs(a.elevation - b.elevation) / 36 +
    Math.max(0, b.elevation - 63) / 25 + (parallel('rail', a, b) || parallel('channel', a, b) ? 2.3 : 0) +
    (parallel('road', a, b) ? 3 : 0);
  // Where the map leaves no room for a coach to reach its valley town, it falls back to the city.
  const either = (first: () => Hex[], fallback: () => Hex[]) => { try { return first(); } catch { return fallback(); } };
  const westernCoach = either(() => corridor('road', closestLand(width * .075, height * .87), westHub, roadCost),
    () => corridor('road', closestLand(width * .075, height * .87), firstCity, roadCost));
  const rimCost = (a: Hex, b: Hex) => roadCost(a, b) + Math.max(0, b.x - width * .18) * 1.6;
  const northRim = corridor('road', coach[0], railStart, rimCost);
  const westRim = [...northRim, ...corridor('road', railStart, westernCoach[0], (a, b) =>
    rimCost(a, b) + (northRim.includes(b) && b !== westernCoach[0] ? 500 : 0)).slice(1)];
  const lakeCoach = corridor('road', reservoir, ports.at(-1)!, (a, b) =>
    roadCost(a, b) + Math.max(0, height * .65 - b.y) * .82);
  const crossCost = (a: Hex, b: Hex) => roadCost(a, b) + .28 * Math.abs(b.y - (mouthRow - height * .14));
  const crossCoach = either(() => corridor('road', eastHub, estuaryPort ?? shoreJunction, crossCost),
    () => corridor('road', firstCity, estuaryPort ?? shoreJunction, crossCost));
  const offshore = (a: Hex, b: Hex, within: (n: Hex) => boolean) => corridor('ferry', a, b,
    (_a, b) => 1 + Math.max(0, shoreAt(b.y) + 1 - b.x) * .3, c => neighbors(c).filter(n => n === b || (n.biome === 'sea' && within(n))));
  const ferry = estuaryPort ? [
    ...offshore(ports[0], estuaryPort, c => c.y < estuaryPort.y),
    ...offshore(estuaryPort, ports.at(-1)!, c => c.y > estuaryPort.y).slice(1),
  ] : offshore(ports[0], ports.at(-1)!, () => true);
  const stops = (path: Hex[], fractions: number[]) => [...new Set(fractions.map(f => path[Math.round((path.length - 1) * f)]))];
  const seenNames = new Set<string>();
  const settlement = (c: Hex, size?: PlaceSize) => {
    if (!c.settlement) {
      do { c.name = rng.pick(prefixes) + rng.pick(suffixes); } while (seenNames.has(c.name));
      seenNames.add(c.name);
      c.settlement = size ?? rng.pick<PlaceSize>(['village', 'village', 'small town', 'small town', 'large town', 'city']);
      c.tags.push('settlement', ...rng.sample(rural, 2));
      c.eligible = true;
    } else if (size) c.settlement = size;
  };
  const corridors: Corridor[] = [];
  const paths: { corridor: Corridor; path: Hex[] }[] = [];
  const mark = (c: Hex, ...tags: string[]) => { for (const tag of tags) if (!c.tags.includes(tag)) c.tags.push(tag); };
  function service(id: string, label: string, mode: Mode, path: Hex[], stopsAt: Hex[]) {
    const corridor = { id, name: label, mode, nodes: path.map(c => c.id), stops: [...new Set(stopsAt.map(c => c.id))] };
    corridors.push(corridor);
    paths.push({ corridor, path });
    for (const c of new Set(stopsAt)) {
      settlement(c, c === firstCity || c === mouth ? 'city' : mode === 'train' ? 'large town' : undefined);
      (c.services ??= []).push({ mode, name: label });
      if (mode === 'train') {
        mark(c, 'station');
        if (c === path[0] || c === path.at(-1)) mark(c, 'rail-terminus');
      }
      if (mode === 'coach') mark(c, 'coach', 'stable');
      if (mode === 'ferry') mark(c, 'port', 'dock');
      if (mode === 'canal' || mode === 'row') mark(c, 'dock');
    }
    if (mode === 'train') for (const c of path) mark(c, 'rail');
    if (mode === 'canal') {
      for (const c of path) mark(c, 'canal');
      for (const c of stops(path.filter(c => !riverIds.has(c.id)), [.23, .72])) mark(c, 'lock');
    }
  }
  service('valley-rail', 'Valley Main Express', 'train', rail, rail.filter(c => new Set([firstCity, uplandJunction, westHub, eastHub, ...stops(rail, [0, 1])]).has(c)));
  service('upland-rail', 'Upland Express', 'train', upland, stops(upland, [0, .43, 1]));
  service('shore-rail', 'Coast Express', 'train', coastRail, [shoreJunction, ...stops(coastRail, [0, .24, .78, 1])]);
  const riverLandings = stops(river, [.15, .39, .66, 1]);
  const canalStops = (path: Hex[]) => {
    const count = Math.max(5, Math.min(8, Math.round(path.length / 3)));
    const candidates = path.filter(c => !riverIds.has(c.id) || riverLandings.includes(c));
    const stations = new Set([...stops(candidates, Array.from({ length: count }, (_, i) => i / (count - 1))), firstCity]);
    return path.filter(c => stations.has(c));
  };
  service('mirror-wren-canal', 'Mirror–Wren Canal', 'canal', mirrorCanal, canalStops(mirrorCanal));
  service('cross-canal', 'North–South Canal', 'canal', crossCanal, canalStops(crossCanal));
  service('post-road', 'Crown Post Road', 'coach', coach, stops(coach, [0, .2, .4, .6, .8, 1]));
  service('west-coach', 'West Market Coach', 'coach', westernCoach, stops(westernCoach, [0, .33, .66, 1]));
  service('lake-coach', 'Lakes & Coast Coach', 'coach', lakeCoach, stops(lakeCoach, [0, .2, .4, .6, .8, 1]));
  service('estuary-coach', 'Estuary Cross Coach', 'coach', crossCoach, stops(crossCoach, [0, .33, .66, 1]));
  const rimStops = new Set([...stops(westRim, [0, .25, .5, .75, 1]), railStart]);
  service('west-rim-coach', 'West Rim Coach', 'coach', westRim, westRim.filter(c => rimStops.has(c)));
  service('coast-packet', 'Outer Coast Packet', 'ferry', ferry, ports);
  service('wren-river', 'River Wren', 'row', river, riverLandings);
  for (const c of land) {
    const lines = corridors.filter(line => line.stops.includes(c.id));
    if (lines.filter(line => line.mode === 'train').length >= 2) mark(c, 'rail-interchange');
    const canals = lines.filter(line => line.mode === 'canal').length;
    if (canals >= 2 || canals === 1 && lines.some(line => line.mode === 'row')) mark(c, 'canal-intersection');
  }
  for (const c of land) if (c.tags.includes('station') && c.tags.includes('coach')) mark(c, 'rail-coach');
  const initial = land.filter(c => c.eligible).length;
  for (const c of rng.sample(land.filter(c => !c.settlement && c.biome !== 'mountain'), Math.round(land.length * density / 100) - initial)) settlement(c);
  // Every city sits on a line, and of two neighbouring large towns at least one does: big places off the network read wrong.
  const served = (c: Hex) => !!c.services?.length;
  for (const c of land) if (c.settlement === 'city' && !served(c)) c.settlement = 'large town';
  for (const c of land) if (c.settlement === 'large town' && !served(c) && landNeighbors(c).some(n => n.settlement === 'large town' && !served(n))) c.settlement = 'small town';
  // Each railway also runs a stopping train, alternating with the express: it calls at every settlement on the line,
  // while the express calls only at the big stations (large towns and cities).
  for (const express of corridors.filter(c => c.mode === 'train')) {
    const path = paths.find(p => p.corridor === express)!.path;
    const halts = path.filter(c => c.settlement);
    const corridor = { id: express.id + '-stopping', name: express.name.replace(' Express', ' Stopping'), mode: 'train' as Mode, nodes: express.nodes, stops: halts.map(c => c.id) };
    corridors.push(corridor);
    paths.push({ corridor, path });
    for (const c of halts) {
      (c.services ??= []).push({ mode: 'train', name: corridor.name });
      mark(c, 'station');
      if (!express.stops.includes(c.id)) mark(c, 'halt');
    }
  }
  const market = land.find(c => c.settlement && c !== firstCity && !c.tags.includes('station'));
  if (market) market.eligible = false;
  for (const c of land) {
    if (c.settlement === 'city') c.tags.push('city');
    if (c.settlement && (c.settlement !== 'village' || c.x % 3 === 0) && !c.tags.includes('stable')) c.tags.push('stable');
    if (c.settlement && new Rng((seed * 16777619) ^ (c.id + 65537)).chance(castleChance[c.settlement])) mark(c, 'castle');
  }

  const links = new Map<string, Link>();
  const horseRoots = cells.map(c => c.id);
  const horseRoot = (id: number): number => horseRoots[id] === id ? id : (horseRoots[id] = horseRoot(horseRoots[id]));
  function connect(a: Hex, b: Hex, mode: Mode, marks?: Pick<Link, 'bridge' | 'pass'>) {
    const key = [a.id, b.id].sort((i, j) => i - j).join('/');
    const link = links.get(key) ?? { a: a.id, b: b.id, modes: [], ...marks };
    if (!link.modes.includes(mode)) link.modes.push(mode);
    if (mode === 'horse') horseRoots[horseRoot(a.id)] = horseRoot(b.id);
    links.set(key, link);
  }
  const crossingLinks: [Hex, Hex][] = [];
  const roots = cells.map(c => c.id);
  const root = (id: number): number => roots[id] === id ? id : (roots[id] = root(roots[id]));
  function road(a: Hex, b: Hex, bridge: boolean) {
    const pass = a.biome === 'mountain' || b.biome === 'mountain';
    connect(a, b, 'walk', { bridge, pass });
    if (bridge) { mark(a, 'bridge'); mark(b, 'bridge'); }
    // Riding follows lower saddles and gentle slopes, regardless of which way the road runs.
    if (!pass || Math.max(a.elevation, b.elevation) <= 102 && Math.abs(a.elevation - b.elevation) <= 19) connect(a, b, 'horse');
    roots[root(a.id)] = root(b.id);
  }
  for (const a of land) for (const b of landNeighbors(a)) {
    if (b.id <= a.id) continue;
    const side = (c: Hex) => c.r > valley(c.x);
    const crossing = side(a) !== side(b);
    const bridge = crossing && (Math.min(a.x, b.x) % 4 === 1 || a === mouth || b === mouth);
    if (crossing && !bridge) crossingLinks.push([a, b]);
    else road(a, b, bridge);
  }
  for (const [a, b] of crossingLinks) if (root(a.id) !== root(b.id)) road(a, b, true);
  for (const { corridor, path } of paths) for (let i = 1; i < path.length; i++) {
    connect(path[i - 1], path[i], corridor.mode);
    if (corridor.mode === 'coach') connect(path[i - 1], path[i], 'horse');
  }
  for (const c of land) if (c.settlement) {
    c.counts = {};
    for (const block of makeTown({ seed } as Atlas, c).blocks) c.counts[block.kind] = (c.counts[block.kind] ?? 0) + 1;
    // The map's landmark tags follow what is really in town.
    for (const kind of COUNTED_KINDS) if (c.counts[kind]) mark(c, kind);
  }
  const atlas: Atlas = { seed, name, width, height, cells, links: [...links.values()], start: firstCity.id, corridors, spec: { seed, players, size, density },
    lines: { train: 'Railway', ferry: 'Outer Coast Packet', canal: 'Canal boat', coach: 'Stagecoach', row: 'River Wren' } };
  // A high settlement with stables needs a bridle road down to the main riding network.
  const walkFromCity = routeTable(atlas, firstCity.id, 'walk', 1);
  for (const stable of land.filter(c => c.tags.includes('stable'))) {
    if (horseRoot(stable.id) === horseRoot(firstCity.id)) continue;
    const access = walkFromCity(stable.id, 0)?.legs;
    for (const { from, to } of access?.slice().reverse() ?? []) {
      if (horseRoot(to) === horseRoot(firstCity.id)) break;
      connect(cells[from], cells[to], 'horse');
    }
  }
  markValleyRoads(atlas, links);
  return atlas;
}

const terminal: Record<Mode, string | null> = { walk: null, horse: 'stable', coach: 'coach', row: 'dock', canal: 'dock', ferry: 'port', train: 'station' };
/** The tag a settlement needs before you can set off by this mode there (null: anywhere). */
export const boardingTag = (mode: Mode) => terminal[mode];
export function canDisembark(hex: Hex, mode: Mode) {
  const tag = mode === 'horse' ? null : terminal[mode];
  return !tag || hex.tags.includes(tag);
}
export function legSeconds(a: Hex, b: Hex, mode: Mode, speed: number) {
  const climb = Math.abs(a.elevation - b.elevation);
  const rough = [a.biome, b.biome].some(biome => ['mountain', 'marsh', 'saltmarsh', 'heath', 'wood'].includes(biome));
  const overland = mode === 'walk' || mode === 'horse';
  return 7.2 * Math.max(1, hexDistance(a, b)) * (overland ? 1 + climb / 95 + (rough ? 0.25 : 0) : 1) / MODES[mode].speed / speed;
}
/** Public through-running service. The clocks of its stops share one departure phase. */
export function serviceLegs(atlas: Atlas, corridor: Corridor, speed: number, reverse: boolean): Leg[] {
  const { mode } = corridor;
  const nodes = reverse ? corridor.nodes.slice().reverse() : corridor.nodes;
  let time = 0;
  return nodes.slice(1).map((to, i) => {
    const from = nodes[i], start = time;
    const end = start + legSeconds(atlas.cells[from], atlas.cells[to], mode, speed);
    const stop = corridor.stops.includes(to);
    const dwell = mode === 'canal' && atlas.cells[to].tags.includes('lock') ? 2.2 : stop ? 1.1 : 0;
    time = end + dwell / speed;
    return { from, to, start, end, line: corridor.id, stop };
  });
}
export function serviceDeparture(now: number, interval: number, offset: number) {
  return interval ? Math.ceil((now - offset - 1e-8) / interval) * interval + offset : now;
}
export function servicePhase(id: string, reverse: boolean, interval: number) {
  // A stopping train runs half an interval after its line's express, so the two alternate.
  const base = id.replace(/-stopping$/, '');
  let code = 0;
  for (const letter of base) code = (code * 31 + letter.charCodeAt(0)) % 101;
  return ((code / 101 + (reverse ? .5 : 0) + (base !== id ? .5 : 0)) % 1) * interval;
}
/** Saddling a hired horse; tuned with extras/tools/seektopia-balance.ts so horseback stays a last-mile choice. */
/** The stops still ahead on a journey where the riders may get off early (the final stop is excluded), as leg indexes. */
export function laterStops(atlas: Atlas, route: Route, now: number) {
  return route.legs.flatMap((leg, i) => i < route.legs.length - 1 && leg.end > now && (leg.stop ?? canDisembark(atlas.cells[leg.to], route.mode)) ? [i] : []);
}
export const SADDLE_SECONDS = 8;
/** Coaches are hired on demand at any coach stop: harnessing the team takes this long. */
export const HITCH_SECONDS = 6;
export function routeTable(atlas: Atlas, origin: number, mode: Mode, speed: number, closed: Link | null = null) {
  const start = atlas.cells[origin];
  const tag = terminal[mode];
  if (tag && !start.tags.includes(tag)) return () => null;
  const baseInterval = MODES[mode].interval;
  if (baseInterval) {
    const scheduled = atlas.corridors.filter(c => c.mode === mode && c.stops.includes(origin)).flatMap(corridor =>
      [false, true].map(reverse => ({ corridor, reverse, line: serviceLegs(atlas, corridor, speed, reverse) })));
    return (to: number, now: number, schedule = 1): Route | null => {
      const interval = baseInterval * schedule;
      const trips = scheduled.flatMap(({ corridor, line, reverse }) => {
        if (origin === to || !corridor.stops.includes(to)) return [];
        const from = line.findIndex(l => l.from === origin);
        const end = from < 0 ? -1 : line.findIndex((leg, i) => i >= from && leg.to === to);
        if (end < 0 || from < 0) return [];
        const trip = line.slice(from, end + 1);
        if (closed && trip.some(leg => (leg.from === closed.a && leg.to === closed.b) || (leg.from === closed.b && leg.to === closed.a))) return [];
        const offset = trip[0].start;
        const depart = serviceDeparture(now, interval, offset + servicePhase(corridor.id, reverse, interval));
        const legs = trip.map(l => ({ ...l, start: depart + (l.start - offset), end: depart + (l.end - offset) }));
        return [{ mode, name: corridor.name, to, depart, arrive: legs.at(-1)!.end, legs }];
      });
      return trips.sort((a, b) => a.arrive - b.arrive)[0] ?? null;
    };
  }
  const regional = new Map<number, { to: number; seconds: number; link: Link }[]>();
  for (const link of atlas.links) {
    if (!link.modes.includes(mode) || (closed?.a === link.a && closed.b === link.b)) continue;
    const a = atlas.cells[link.a], b = atlas.cells[link.b];
    const seconds = legSeconds(a, b, mode, speed);
    for (const [from, to] of [[a.id, b.id], [b.id, a.id]]) {
      if (!regional.has(from)) regional.set(from, []);
      regional.get(from)!.push({ to, seconds, link });
    }
  }
  const distances = new Map([[origin, 0]]);
  const previous = new Map<number, { from: number; link: Link }>();
  const frontier = new Set([origin]);
  while (frontier.size) {
    let nearest = origin, best = Infinity;
    for (const id of frontier) {
      const distance = distances.get(id)!;
      if (distance < best) { best = distance; nearest = id; }
    }
    frontier.delete(nearest);
    for (const { to, seconds, link } of regional.get(nearest) ?? []) if (best + seconds < (distances.get(to) ?? Infinity)) {
      distances.set(to, best + seconds);
      previous.set(to, { from: nearest, link });
      frontier.add(to);
    }
  }
  return (to: number, now: number, _schedule = 1): Route | null => {
    if (to === origin || !previous.has(to) || !canDisembark(atlas.cells[to], mode)) return null;
    const depart = now + (mode === 'horse' ? SADDLE_SECONDS : mode === 'coach' ? HITCH_SECONDS : 0) / speed;
    const legs: Leg[] = [];
    for (let i = to; i !== origin;) {
      const { from, link } = previous.get(i)!;
      const leg: Leg = { from, to: i, start: depart + distances.get(from)!, end: depart + distances.get(i)! };
      if (mode === 'walk' && link.pass && !link.modes.includes('horse')) leg.footOnlyPass = link.footTrail === 'saddle' ? 'saddle' : 'trail';
      if ((mode === 'walk' || mode === 'horse') && link.valleyRoad) leg.valleyRoad = true;
      legs.unshift(leg);
      i = from;
    }
    return { mode, name: atlas.lines[mode] ?? MODES[mode].name, to, depart, arrive: depart + distances.get(to)!, legs };
  };
}

/** Signpost a few routes where taking the valley is worth the extra distance. */
function markValleyRoads(atlas: Atlas, links: Map<string, Link>) {
  const mountains = atlas.cells.filter(c => c.biome === 'mountain');
  const nearby = atlas.cells.filter(c => c.settlement && c.tags.includes('stable') &&
    mountains.some(peak => hexDistance(c, peak) <= 3));
  const routeLinks = (route: Route) => route.legs.map(({ from, to }) => links.get(Math.min(from, to) + '/' + Math.max(from, to))!);
  const candidates: { road: Link[]; trail: Link[]; saving: number }[] = [];
  for (const [i, from] of nearby.entries()) {
    const walkTo = routeTable(atlas, from.id, 'walk', 1);
    const rideTo = routeTable(atlas, from.id, 'horse', 1);
    for (const to of nearby.slice(i + 1)) {
      const distance = hexDistance(from, to);
      if (distance < 3 || distance > 9) continue;
      const walk = walkTo(to.id, 0);
      if (!walk?.legs.some(leg => leg.footOnlyPass)) continue;
      const ride = rideTo(to.id, 0);
      if (!ride || ride.legs.length <= walk.legs.length || walk.arrive - ride.arrive < 3) continue;
      const highest = (route: Route) => Math.max(from.elevation, ...route.legs.map(leg => atlas.cells[leg.to].elevation));
      if (highest(walk) - highest(ride) < 10) continue;
      const road = routeLinks(ride);
      candidates.push({ saving: walk.arrive - ride.arrive, road, trail: routeLinks(walk).filter(link => !road.includes(link)) });
    }
  }
  let marked = 0;
  const passHeight = (link: Link) => atlas.cells[link.a].elevation + atlas.cells[link.b].elevation;
  for (const { road, trail } of candidates.sort((a, b) => b.saving - a.saving)) {
    if (road.some(link => link.valleyRoad) || trail.some(link => link.footTrail)) continue;
    for (const link of road) link.valleyRoad = true;
    for (const link of trail) link.footTrail = 'path';
    const saddle = trail.filter(link => link.pass && !link.modes.includes('horse')).sort((a, b) => passHeight(b) - passHeight(a))[0];
    saddle.footTrail = 'saddle';
    if (++marked >= (atlas.cells.length >= 500 ? 2 : 1)) break;
  }
}

const townNames: Record<string, string[]> = {
  church: ['Bell Chapel', 'St. Elin’s Vestry', 'Candle Court'], mill: ['Flour Loft', 'Wheel House', 'Old Grist Yard'],
  inn: ['Copper Kettle Inn', 'Fox & Lantern', 'The Coach House'], market: ['Apple Arcade', 'Covered Market', 'Spice Court'],
  green: ['Linden Green', 'Orchard Walk', 'The Common'],
  house: ['Rose Cottage', 'Slate House', 'Hawthorn Terrace'], square: ['Clock Square', 'Jubilee Court', 'Fountain Square'],
  blacksmith: ['Anvil Yard', 'Farrier’s Shed'], factory: ['Steam Works', 'Engine Works', 'Foundry'], castle: ['Castle Keep', 'Old Castle'],
  mine: ['Mine Office', 'Ore Shed'], monastery: ['Cloister Garden', 'Abbey Gate'], university: ['College Gate', 'Lecture Court'],
  gate: ['Town Gate'], station: ['Railway Station'], stable: ['Town Stables'], dock: ['Boat Wharf'], port: ['Ferry Port'],
  field: ['Barley Field', 'Hay Meadow', 'Turnip Patch'],
};
/** The eight kinds of building a town keeps a count of (0-7 each); houses and fields fill the rest. */
export const COUNTED_KINDS = ['church', 'inn', 'market', 'factory', 'mill', 'blacksmith', 'green', 'square'] as const;
/** Curses send the seekers to these inside the hiding town, so every town has at least one. */
const ALWAYS = ['church', 'inn', 'market', 'blacksmith', 'square'];
type CountedKind = typeof COUNTED_KINDS[number];
const TOWN_GRID: Record<PlaceSize, [number, number]> = {
  city: [8, 10], 'large town': [7, 9], 'small town': [6, 7], village: [5, 6],
};
const TOWN_COUNTS: Record<PlaceSize, Record<CountedKind, number>> = {
  village: { church: 1, inn: 1, market: 1, factory: 0, mill: 0, blacksmith: 1, green: 1, square: 1 },
  'small town': { church: 2, inn: 2, market: 2, factory: 1, mill: 1, blacksmith: 2, green: 2, square: 2 },
  'large town': { church: 3, inn: 2, market: 4, factory: 2, mill: 2, blacksmith: 3, green: 3, square: 4 },
  city: { church: 4, inn: 3, market: 6, factory: 4, mill: 3, blacksmith: 4, green: 5, square: 6 },
};
const TOWN_WARDS = [
  ['Lantern Ward', 'Bell Ward', 'Hawthorn Ward'],
  ['Spindle Ward', 'Clock Ward'],
  ['Foundry Ward', 'Orchard Ward', 'Clover Ward'],
];

function townStreets(width: number, height: number, entrance: number, center: number, water: boolean, blocks: Block[], rng: Rng): Link[] {
  const mainColumn = entrance % width, mainRow = Math.floor(center / width);
  const arterialCount = Math.max(2, Math.round(blocks.length / 15) + rng.int(3) - 1);
  const mainRows = new Set([mainRow]);
  const mainColumns = new Set([mainColumn]);
  const rowCount = Math.ceil(arterialCount / 2);
  if (water && rowCount > 1) mainRows.add(height - 1);
  const addLines = (lines: Set<number>, length: number, count: number) => {
    const open = Array.from({ length }, (_, i) => i).filter(i => !lines.has(i));
    for (const index of rng.sample(open, count - lines.size)) lines.add(index);
  };
  addLines(mainRows, height, rowCount);
  addLines(mainColumns, width, arterialCount - rowCount);
  const links: Link[] = [];
  const roots = blocks.map(block => block.id);
  const root = (id: number): number => roots[id] === id ? id : (roots[id] = root(roots[id]));
  const build = (edge: Link) => {
    links.push(edge);
    roots[root(edge.a)] = root(edge.b);
  };
  const lanes: { link: Link; priority: number }[] = [];
  for (const block of blocks) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (block.x + dx >= width || block.y + dy >= height) continue;
      const next = blocks[block.id + dx + dy * width];
      const main = dy ? mainColumns.has(block.x) : mainRows.has(block.y);
      const frontage = Math.abs(block.x - mainColumn) + Math.abs(block.y - mainRow);
      const edge: Link = { a: block.id, b: next.id, modes: ['walk'], street: main ? 'main' : 'lane' };
      if (main) build(edge);
      else {
        const fields = Number(block.kind === 'field') + Number(next.kind === 'field');
        lanes.push({ link: edge, priority: rng.next() + (frontage <= 2 ? .22 : 0) - fields * .4 });
      }
    }
  }
  // Build the useful shortcuts first. Connect quieter streets and field paths wherever the town would otherwise split.
  const possible = 2 * blocks.length - width - height;
  const target = Math.round(possible * ((width === 8 ? .74 : width === 7 ? .72 : .68) + rng.range(-.035, .035)));
  for (const { link, priority } of lanes.sort((a, b) => b.priority - a.priority)) {
    if (links.length < target || root(link.a) !== root(link.b)) build(link);
  }
  return links.sort((a, b) => a.a - b.a || a.b - b.b);
}

/** A street is one continuous run on its own axis, even when it crosses another street. */
function nameTownStreets(links: Link[], blocks: Block[], entrance: number, center: number, water: boolean, rng: Rng): TownStreet[] {
  const lines = new Map<string, Link[]>();
  for (const link of links) {
    const a = blocks[link.a], b = blocks[link.b];
    const key = a.y === b.y ? 'row/' + a.y : 'column/' + a.x;
    const line = lines.get(key);
    if (line) line.push(link);
    else lines.set(key, [link]);
  }
  const stems = rng.shuffle([...prefixes, ...suffixes.map(name => name[0].toUpperCase() + name.slice(1))]);
  const streets: TownStreet[] = [];
  for (const [key, line] of lines) {
    let street: TownStreet | undefined;
    for (const link of line) {
      const kind = link.street ?? 'lane';
      if (street?.kind !== kind || street.blocks.at(-1) !== link.a) {
        const stub = stems[streets.length % stems.length];
        const suffix = streets.length >= stems.length ? ' ' + (Math.floor(streets.length / stems.length) + 1) : '';
        const name = kind === 'lane' ? stub + ' Lane' + suffix :
          key === 'column/' + blocks[entrance].x ? 'High Street' :
          key === 'row/' + blocks[center].y ? 'Market Road' :
          water && key === 'row/' + blocks.at(-1)!.y ? 'Quay Road' : stub + ' Avenue' + suffix;
        street = { name, kind, blocks: [link.a] };
        streets.push(street);
      }
      street.blocks.push(link.b);
    }
  }
  for (const { name, kind, blocks: ids } of streets) for (const id of ids) blocks[id].streets.push({ name, kind });
  return streets;
}

export function makeTown(atlas: Atlas, hex: Hex): Town {
  const rng = new Rng((atlas.seed * 16777619) ^ (hex.id + 1));
  const size = hex.settlement ?? 'village';
  const [width, height] = TOWN_GRID[size];
  const typical = TOWN_COUNTS[size];
  const water = hex.tags.some(tag => ['river', 'coast', 'dock', 'lakefront', 'canal'].includes(tag));
  const entrance = Math.floor(width / 2);
  const blocks: Block[] = [];
  // Atlas counts and town plans use the same per-kind draw. A facility only appears where the regional map has it.
  const plan: string[] = [];
  for (const kind of COUNTED_KINDS) {
    const drawn = typical[kind] + rng.int(5) - 2;
    plan.push(...Array<string>(Math.max(ALWAYS.includes(kind) ? 1 : 0, Math.min(7, drawn))).fill(kind));
  }
  const extra = rng.int(3);
  for (const tag of ['station', 'stable', 'port', 'dock', 'mine', 'castle', 'monastery', 'university']) {
    if (!hex.tags.includes(tag)) continue;
    if (tag === 'dock' && hex.tags.includes('port') && !hex.tags.includes('river') &&
      !hex.services?.some(service => service.mode === 'row' || service.mode === 'canal')) continue;
    plan.push(...Array<string>(tag === 'mine' ? 1 + Math.min(extra, size === 'village' ? 1 : 2) : 1).fill(tag));
  }
  const layout = rng.fork();
  const centerRow = Math.floor(height * .42) + (height >= 9 ? layout.int(2) : 0);
  const center = centerRow * width + entrance;
  const worksX = layout.chance(.5) ? 0 : width - 1;
  const southEdge = height - 1;
  const cells = Array.from({ length: width * height }, (_, i) => i).filter(i => i !== entrance);
  const filler = Math.max(0, cells.length - plan.length);
  const fields = Math.round(filler * (hex.settlement === 'city' ? 0.15 : hex.settlement === 'large town' ? 0.25 : hex.settlement === 'small town' ? 0.35 : 0.45));
  const lots = cells.map(id => {
    const x = id % width, y = Math.floor(id / width);
    return { id, x, y, core: Math.abs(x - entrance) + Math.abs(y - centerRow), drift: layout.next() };
  });
  const kinds = new Map<number, string>([[entrance, 'gate'], [center, 'square']]);
  plan.splice(plan.indexOf('square'), 1);
  const remaining = lots.filter(lot => lot.id !== center);
  const score = (lot: typeof lots[number], kind: string) => {
    const { x, y, core, drift } = lot;
    switch (kind) {
      case 'port': return (southEdge - y) * 8 + width - x + drift;
      case 'dock': return (southEdge - y) * 8 + x * .6 + drift;
      case 'station': return Math.min(x, width - x - 1) * 4 + Math.abs(y - centerRow) + drift;
      case 'stable': return y * 4 + Math.abs(x - entrance) + drift;
      case 'mine': case 'factory': case 'blacksmith':
        return Math.abs(x - worksX) + Math.abs(y - southEdge + 1) + drift * 2;
      case 'mill': return (water ? southEdge - y : Math.abs(x - worksX)) * 2 + drift * 2;
      case 'castle': case 'monastery': return Math.min(x, width - x - 1) + y + drift * 3;
      case 'green': return Math.abs(core - 3) + drift * 3;
      case 'inn': return y * .75 + Math.abs(x - entrance) + drift * 1.5;
      default: return core + drift * 3;
    }
  };
  // Fit the transport stops first, then distribute the other lots around the center and workshop quarter.
  const order = ['port', 'dock', 'station', 'stable', ...ALWAYS, 'castle', 'mine', 'factory', 'mill', 'monastery', 'university', 'green'];
  const place = (kind: string) => {
    remaining.sort((a, b) => score(a, kind) - score(b, kind));
    const lot = remaining.shift();
    if (lot) kinds.set(lot.id, kind);
  };
  const landmarks = plan.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  for (const kind of new Set(landmarks)) place(kind);
  for (const kind of landmarks.filter((kind, i) => landmarks.indexOf(kind) !== i)) place(kind);
  // Give the remaining houses a compact footprint, with fields clustered towards the edges.
  remaining.sort((a, b) => b.core + b.drift - a.core - a.drift);
  for (const lot of remaining.slice(0, fields)) kinds.set(lot.id, 'field');
  const names = new Map<string, number>();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const id = y * width + x;
    const kind = kinds.get(id) ?? 'house';
    const label = rng.pick(townNames[kind]);
    const count = (names.get(label) ?? 0) + 1;
    names.set(label, count);
    const tags = [kind];
    if (id === center) tags.push('town-center');
    const wardRow = TOWN_WARDS[Math.floor(y * TOWN_WARDS.length / height)];
    const region = wardRow[Math.floor(x * wardRow.length / width)];
    if (water && y >= height - 2) tags.push('water');
    if (hex.tags.includes('river') && y === height - 1) tags.push('river');
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) tags.push('edge');
    blocks.push({ id, x, y, name: kind === 'stable' && hex.tags.includes('coach') ? 'Coach Yard' : label + (count > 1 ? ' ' + count : ''), tags, region, kind,
      elevation: Math.max(0, hex.elevation + (height - y) * 2 + rng.int(6)), height: kind === 'church' ? 5 : kind === 'green' || kind === 'field' ? 0 : rng.int(4) + 1, streetDegree: 0, streets: [],
      hiding: id !== entrance && kind !== 'field' && (kind !== 'green' || id % 2 === 0) });
  }
  const links = townStreets(width, height, entrance, center, water, blocks, layout);
  const streets = nameTownStreets(links, blocks, entrance, center, water, layout);
  for (const link of links) {
    blocks[link.a].streetDegree++;
    blocks[link.b].streetDegree++;
  }
  for (const block of blocks) if (block.streetDegree === 2) {
    const ends = links.flatMap(l => l.a === block.id ? [blocks[l.b]] : l.b === block.id ? [blocks[l.a]] : []);
    if (ends[0].x !== ends[1].x && ends[0].y !== ends[1].y) block.tags.push('street-corner');
  }
  const gate = blocks[entrance];
  gate.tags.push('town-gate');
  const gateStreet = new Set([entrance]);
  for (const axis of ['x', 'y'] as const) {
    const queue = [entrance];
    const found = new Set(queue);
    for (let i = 0; i < queue.length; i++) for (const link of links) {
      const next = link.a === queue[i] ? link.b : link.b === queue[i] ? link.a : -1;
      if (next < 0 || found.has(next) || blocks[next][axis] !== gate[axis]) continue;
      found.add(next);
      gateStreet.add(next);
      queue.push(next);
    }
  }
  for (const id of gateStreet) blocks[id].tags.push('gate-street');
  for (const link of links) for (const [a, b] of [[link.a, link.b], [link.b, link.a]]) {
    if (blocks[b].kind === 'green' && !blocks[a].tags.includes('by-green')) blocks[a].tags.push('by-green');
  }
  const arrivals: Town['arrivals'] = { walk: entrance };
  for (const [mode, kind] of [['train', 'station'], ['horse', 'stable'], ['coach', 'stable'], ['row', 'dock'], ['canal', 'dock'], ['ferry', 'port']] as const) {
    const block = blocks.find(block => block.kind === kind);
    if (block && (mode !== 'coach' || hex.tags.includes('coach'))) arrivals[mode] = block.id;
  }
  return { hexId: hex.id, name: hex.name, width, height, water, blocks, links, streets, entrance, center, arrivals };
}

/** The leg a walk is partway along: a walk can change course, finishing this leg first. */
export function walkingLeg(route: Route | null | undefined, now: number) {
  return route?.mode === 'walk' ? route.legs.find(l => l.end > now) : undefined;
}
/** Change course mid-walk: finish the current leg, then follow the new walk from its end (or stop there). */
export function continueWalk(route: Route, now: number, next: Route | null): Route {
  const leg = walkingLeg(route, now)!;
  return next ? { ...next, depart: leg.start, legs: [leg, ...next.legs] } : { ...route, to: leg.to, arrive: leg.end, legs: [leg] };
}
export function townRoute(town: Town, from: number, to: number, now: number, speed: number): Route | null {
  const previous = new Map<number, number>([[from, from]]);
  const queue = [from];
  for (let i = 0; i < queue.length && !previous.has(to); i++) {
    const at = queue[i];
    for (const link of town.links) {
      const next = link.a === at ? link.b : link.b === at ? link.a : -1;
      if (next < 0 || previous.has(next)) continue;
      previous.set(next, at);
      queue.push(next);
    }
  }
  if (!previous.has(to) || from === to) return null;
  const steps: number[] = [];
  for (let i = to; i !== from; i = previous.get(i)!) steps.unshift(i);
  const duration = 3.5 / speed;
  const legs = steps.map((step, i) => ({ from: i ? steps[i - 1] : from, to: step, start: now + i * duration, end: now + (i + 1) * duration }));
  return { mode: 'walk', name: 'On foot', to, depart: now, arrive: legs.at(-1)!.end, legs };
}
