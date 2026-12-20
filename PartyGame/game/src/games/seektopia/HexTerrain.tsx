import { hexDistance, isLand, type Atlas, type Biome, type Hex } from '../../../shared/seektopia-atlas';
import { hexCorners, readPoint, regionalXY, tileRadius } from './atlas-geometry';

type Ground = Exclude<Biome, 'sea' | 'lake'>;
const tint: Record<Ground, string> = {
  grass: '#e4d7a8', pasture: '#adbf7b', wood: '#87a181', hill: '#c0ab82', mountain: '#9a9d8d', heath: '#bea0a8',
  marsh: '#a6ba98', saltmarsh: '#8dad94', lakefront: '#9eb58c', coastal: '#e8d7a4',
};
const noise = (cell: number, channel: number) => {
  const value = Math.sin((cell + 1) * 35.191 + channel * 47.363) * 58327.672;
  return value - Math.floor(value);
};
const outline = hexCorners.map(p => p.x + ',' + p.y).join(' ');
const rim = (steps: number[]) => steps.map((step, i) =>
  (i === 0 ? 'M' : 'L') + (hexCorners[step].x * .94).toFixed(2) + ' ' + (hexCorners[step].y * .94).toFixed(2)).join('');
const rimLight = rim([3, 4, 5, 0]), rimShadow = rim([0, 1, 2, 3]);

function Ridge({ cell }: { cell: Hex }) {
  const height = Math.max(16, Math.min(28, 17 + (cell.elevation - 72) * .21));
  const summit = -height + 4, peak = (noise(cell.id, 5) - .5) * 12;
  const ridge = peak * .45 + 6;
  return <g transform={`translate(${(noise(cell.id, 7) - .5) * 7} 5)`} strokeLinejoin="round">
    <path d="M-24 7q6-6 14-6h20q8 2 14 7l-6 4-22 2-16-4Z" fill="#687e74" opacity=".40" />
    <path d={`M-23 8l8-6 5-8 6 3 5 12-9 2Zm17 1 12-11 8-10 7 8 2 10-13 4Z`}
      fill="#96a18c" stroke="#6c8477" strokeWidth=".7" />
    <path d={`M-19 7-11-2l4-7 ${peak} ${summit} ${ridge} ${summit + 9} 12-2l9 9-9 3-13-1-8 2Z`}
      fill="#acb099" stroke="#617a72" strokeWidth=".9" />
    <path d={`M${peak} ${summit} ${ridge} ${summit + 9} 12-2l9 9-9 3L1 7l2-6-4-5 2-6Z`} fill="#627f7d" />
    <path d={`M-16 6-7-6l4-5 2 7-4 3-3 6m14-15 3 6 6 8m-9-6 3 6 8 5`}
      fill="none" stroke="#d4cbb0" strokeWidth=".66" opacity=".79" />
    {cell.elevation > 81 && <path d={`M-7-9 ${peak} ${summit} ${ridge} ${summit + 9}l-2 1-2-2-2 4-3-3-3 4-1-3Z`}
      fill="#f1e8d0" stroke="#e2ddc6" strokeWidth=".45" />}
  </g>;
}

function Grove({ cell }: { cell: Hex }) {
  const anchor = noise(cell.id, 11) * 11 - 5;
  const trees = [[-12, 1, .72], [9, -5, .88], [-3, 5, 1.03], [12, 9, .62]];
  return <g transform={`translate(${anchor} 0)`}>
    <path d="M-21 7q2-8 11-8 6-5 14-1 7-1 12 3l1 7-7 5H-12Z" fill="#648875" opacity=".30" />
    {trees.slice(0, noise(cell.id, 2) > .62 ? 3 : 4).map(([x, y, scale], i) => <g key={i}
      transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 1v5m-4 0h11" stroke="#495d49" strokeWidth=".75" opacity=".65" />
      <path d="M0-12q2 3 4 5L2-6l4 4H3l5 4Q1 6-7 2l5-5h-3l4-4h-2Z"
        fill={i % 2 ? '#4e7665' : '#577f66'} stroke="#466654" strokeWidth=".7" />
      <path d="M0-10-2-6h2l-4 4h3l-4 4Q-1 3 0 3Z" fill="#acb37d" opacity=".71" />
    </g>)}
  </g>;
}

function Fields({ cell }: { cell: Hex }) {
  const angle = noise(cell.id, 4) * 54 - 27;
  return <g transform={`rotate(${angle})`} strokeLinejoin="round">
    <path d="M-17-7-2-9v9l-16 2Zm18-2 14 2-2 9H1ZM-17 5l15-3 0 11-14 1Z" fill="#8d9e69" fillOpacity=".60" stroke="#728659" strokeWidth=".68" />
    <path d="M1 3h12l2 8-14 2Z" fill="#d7bd7d" fillOpacity=".88" stroke="#a79460" strokeWidth=".68" />
    <path d="M-15-4-4-6M-15-1l11-2M3-6l10 1M3-3l9 1M-14 7-4 5m-10 5 10-2m7-2h9m-8 3 8-1"
      fill="none" stroke="#ede0a5" strokeOpacity=".69" strokeWidth=".78" />
    <path d="M-19 4-1 0l16 3 3 4" fill="none" stroke="#d7c797" strokeWidth="1.3" />
  </g>;
}

function GroundDetail({ tile }: { tile: Hex }) {
  if (tile.biome === 'wood') return <Grove cell={tile} />;
  if (tile.biome === 'pasture') return noise(tile.id, 1) > .26 ? <Fields cell={tile} /> : null;
  const turn = (noise(tile.id, 2) - .5) * 27;
  if (tile.biome === 'marsh' || tile.biome === 'lakefront' || tile.biome === 'saltmarsh') return <g transform={`rotate(${turn})`}>
    <path d="M-17 2q6-5 11-3 5 2 10-2 5-3 11 0M-12 8q5-2 9 0t11 0" fill="none" stroke="#5f9995" strokeWidth=".95" opacity=".64" />
    <path d="M-13 1v-7m0 6-3-5m3 5 3-6M4 10V4m0 6 3-5M13 1v-6m0 7 3-6" fill="none" stroke="#637d59" strokeWidth=".82" opacity=".73" strokeLinecap="round" />
  </g>;
  if (tile.biome === 'heath') return <g transform={`rotate(${turn})`} fill="none" stroke="#8e7080" strokeWidth=".92" strokeLinecap="round" opacity=".65">
    <path d="M-14 5q2-5 5 0m-2-3v-3m5 7q2-5 5 0m-3-3v-4m8 8q2-6 5 0m-3-4 1-4m4 0q2-5 5 0m-2-3v-3" />
    <path d="m-12 0 1-1m6 1 1-1m10 1 1-1m6-4 1-1" stroke="#d3a59b" strokeWidth="1.4" />
  </g>;
  if (tile.biome === 'coastal') return <path d="M-20 5q7-5 13-3t11 0q7-4 16 0M-14 10q6-3 12-1t13-2M-9-2q4-2 11 0m7-4q6-2 9 1"
    transform={`rotate(${turn})`} fill="none" stroke="#ad8f5d" strokeWidth=".82" opacity=".58" strokeLinecap="round" />;
  return noise(tile.id, 0) > .46 ? <path d="M-15 6q4-3 9-1m10 4q4-2 9-1M-8-1l2-3m11 1 2-2m-20 3 2-2"
    transform={`rotate(${turn})`} fill="none" stroke="#858c62" strokeWidth=".74" opacity=".52" strokeLinecap="round" /> : null;
}

const reliefBands = [
  { elevation: 47, tint: '#e1c797', line: '#97845d', opacity: .35 },
  { elevation: 61, tint: '#c9b27f', line: '#8a785a', opacity: .31 },
  { elevation: 75, tint: '#bca477', line: '#786e58', opacity: .38 },
  { elevation: 88, tint: '#819589', line: '#657c71', opacity: .39 },
  { elevation: 103, tint: '#7c9189', line: '#5b776f', opacity: .39 },
  { elevation: 118, tint: '#abb1a1', line: '#57726a', opacity: .55 },
  { elevation: 133, tint: '#d6d3ba', line: '#637b71', opacity: .66 },
];

/** Interpolate relief between hex centers so every line continues across the seam. */
function Relief({ atlas }: { atlas: Atlas }) {
  const { width, height, cells } = atlas;
  const triangles: Hex[][] = [];
  for (let y = 0; y < height - 1; y++) for (let x = 0; x < width - 1; x++) {
    const upper = y * width + x, lower = upper + width, shift = y % 2;
    const left = [cells[upper], cells[upper + 1], cells[lower + shift]];
    const right = [cells[lower + 1], cells[lower], cells[upper + 1 - shift]];
    if (left.every(isLand)) triangles.push(left);
    if (right.every(isLand)) triangles.push(right);
  }
  const points = cells.map(regionalXY);
  const slopeInk = cells.filter(tile => isLand(tile) && tile.elevation >= 62).flatMap(tile => {
    let dx = 0, dy = 0;
    const center = points[tile.id];
    for (let y = Math.max(0, tile.y - 1); y <= Math.min(height - 1, tile.y + 1); y++) {
      for (let x = Math.max(0, tile.x - 1); x <= Math.min(width - 1, tile.x + 1); x++) {
        const neighbor = cells[y * width + x];
        if (!isLand(neighbor) || hexDistance(tile, neighbor) !== 1) continue;
        const point = points[neighbor.id], rise = tile.elevation - neighbor.elevation;
        dx += (point.x - center.x) * rise;
        dy += (point.y - center.y) * rise;
      }
    }
    const grade = Math.hypot(dx, dy) / (tileRadius * 5);
    if (grade < 10) return [];
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    return <g key={tile.id} transform={`translate(${readPoint(center)}) rotate(${angle})`}>
      <path d="M-9-8q8 1 14 3M-12-3q11 0 20 3M-10 2q11 0 23 3M-4 8q8 0 15 2"
        fill="none" stroke="#445e55" strokeWidth=".83" strokeLinecap="round" opacity={Math.min(.36, grade / 80)} />
    </g>;
  });
  return <g className="sk-terrain-relief" aria-hidden="true">
    {reliefBands.map(({ elevation, tint, line, opacity }) => {
      const fills: string[] = [], contours: string[] = [];
      for (const triangle of triangles) {
        const polygon: string[] = [], crossings: string[] = [];
        for (let i = 0; i < 3; i++) {
          const a = triangle[i], b = triangle[(i + 1) % 3];
          const start = points[a.id], end = points[b.id];
          if (a.elevation >= elevation) polygon.push(readPoint(start));
          if ((a.elevation >= elevation) === (b.elevation >= elevation)) continue;
          const t = (elevation - a.elevation) / (b.elevation - a.elevation);
          const crossing = readPoint({ x: start.x + t * (end.x - start.x), y: start.y + t * (end.y - start.y) });
          crossings.push(crossing);
          polygon.push(crossing);
        }
        if (polygon.length >= 3) fills.push('M' + polygon.join('L') + 'Z');
        if (crossings.length === 2) contours.push('M' + crossings.join('L'));
      }
      return <g key={elevation}>
        <path d={fills.join('')} fill={tint} fillOpacity={opacity} />
        <path d={contours.join('')} fill="none" stroke={line} strokeWidth={elevation === 88 ? 1.25 : .87}
          opacity=".52" strokeLinecap="round" />
      </g>;
    })}
    {slopeInk}
  </g>;
}

export function TerrainHexes({ atlas }: { atlas: Atlas }) {
  const land = atlas.cells.filter(isLand);
  const peaks: Hex[] = [];
  for (const tile of land.filter(tile => tile.biome === 'mountain').sort((a, b) => b.elevation - a.elevation)) {
    const summit = peaks[0];
    if (summit && (tile.elevation < Math.max(99, summit.elevation - 25) || peaks.some(peak => hexDistance(tile, peak) < 3))) continue;
    peaks.push(tile);
  }
  return <g className="sk-terrain-hexes" aria-hidden="true">
    {land.map(tile => {
      const { x, y } = regionalXY(tile);
      const light = noise(tile.id, 7);
      return <polygon key={tile.id} points={outline} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
        fill={tint[tile.biome as Ground]} fillOpacity={.28 + light * .22} />;
    })}
    <Relief atlas={atlas} />
    {land.map(tile => {
      const { x, y } = regionalXY(tile);
      const light = noise(tile.id, 7);
      const upland = tile.biome === 'hill' || tile.biome === 'mountain';
      const summit = peaks.includes(tile);
      return <g key={tile.id} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
        <polygon points={outline} fill="none" stroke="#696b53" strokeOpacity={upland ? .22 : .17} strokeWidth=".7" />
        {!upland && <>
          <path d={rimLight} stroke="#fff1c9" strokeOpacity=".31" strokeWidth=".7" fill="none" />
          <path d={rimShadow} stroke="#716958" strokeOpacity={.12 + light * .1} strokeWidth=".75" fill="none" />
        </>}
        {summit ? <g transform={tile === peaks[0] ? 'scale(1.28)' : 'scale(.94)'}><Ridge cell={tile} /></g> : !upland && <GroundDetail tile={tile} />}
      </g>;
    })}
  </g>;
}
