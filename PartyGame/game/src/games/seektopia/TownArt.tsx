import type { Block, StreetKind, Town } from '../../../shared/seektopia-atlas';
import { townGrid, type Point } from './atlas-geometry';

const roadOrder: StreetKind[] = ['lane', 'main'];
const roadWidth = { lane: 7, main: 18 };
const roadColor = { lane: '#ead9b2', main: '#fcf2d7' };

export function TownRoads({ town, xy, names }: { town: Town; xy: (id: number) => Point; names: boolean }) {
  return <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
    {roadOrder.map(kind => {
      const d = town.links.filter(link => (link.street ?? 'lane') === kind).map(link => {
        const a = xy(link.a), b = xy(link.b);
        return `M${a.x} ${a.y}L${b.x} ${b.y}`;
      }).join(' ');
      return <g key={kind} data-street={kind}>
        <path d={d} stroke={kind === 'main' ? '#ad956a' : '#b9a780'} strokeWidth={roadWidth[kind] + 2.5} />
        <path d={d} stroke={roadColor[kind]} strokeWidth={roadWidth[kind]} />
      </g>;
    })}
    {names && town.streets.filter(street => street.kind === 'main').map(street => {
      const [start, next] = street.blocks;
      const a = xy(start), vertical = town.blocks[start].x === town.blocks[next].x;
      const x = vertical ? a.x : townGrid.left - 12;
      const y = vertical ? townGrid.top - 20 : a.y + 3;
      const leader = vertical ? { x1: x, x2: x, y1: y + 6, y2: a.y - 41 } :
        { x1: x + 6, x2: a.x - 36, y1: a.y, y2: a.y };
      return <g key={street.name}>
        <line {...leader} stroke="#907653" strokeWidth="1.4" />
        <text className="sk-road-label" x={x} y={y} textAnchor={vertical ? 'middle' : 'end'}>{street.name}</text>
      </g>;
    })}
  </g>;
}

export function TownLandscape({ town, width, height, paper }: { town: Town; width: number; height: number; paper: string }) {
  const shore = height - 37;
  const wards = new Map<string, { west: number; north: number; east: number; south: number }>();
  for (const block of town.blocks) {
    const x = townGrid.left + block.x * townGrid.column, y = townGrid.top + block.y * townGrid.row;
    const box = wards.get(block.region);
    if (!box) wards.set(block.region, { west: x, north: y, east: x + townGrid.column, south: y + townGrid.row });
    else { box.east = Math.max(box.east, x + townGrid.column); box.south = Math.max(box.south, y + townGrid.row); }
  }
  const coast = `M0 ${shore - 6}Q${width * .18} ${shore + 14} ${width * .37} ${shore - 3}T${width * .72} ${shore - 1}T${width} ${shore - 8}`;
  return <g pointerEvents="none">
    <defs>
      <linearGradient id={paper + '-town'} x2=".62" y2="1"><stop stopColor="#f6eac8" /><stop offset=".52" stopColor="#e8d7ab" /><stop offset="1" stopColor="#decb9b" /></linearGradient>
      <linearGradient id={paper + '-harbour'} x2="0" y2="1"><stop stopColor="#6a9b98" /><stop offset="1" stopColor="#366e78" /></linearGradient>
    </defs>
    <rect width={width} height={height} fill={`url(#${paper}-town)`} />
    <path d={`M0 0H${width * .32}Q${width * .17} 63 0 ${height * .23}Z M${width} 0V${height * .34}Q${width * .85} 75 ${width * .79} 0Z`}
      fill="#a5ae85" opacity=".25" />
    {[...wards].map(([name, rect], i) => <rect key={name} x={rect.west} y={rect.north} width={rect.east - rect.west} height={rect.south - rect.north}
      fill={['#9eac7d', '#f8e2ba', '#a5af89', '#b5ba83', '#f6e3be', '#bf9c74', '#f9e1ba', '#9bb180'][i]} opacity=".26" />)}
    <rect width={width} height={height} fill={`url(#${paper})`} />
    {town.water && <>
      <path d={coast + `V${height}H0Z`} fill={`url(#${paper}-harbour)`} />
      <path d={coast} fill="none" stroke="#546e67" strokeWidth="2" />
      {[5, 12].map(dy => <path key={dy} d={coast} transform={`translate(0 ${dy})`} fill="none" stroke="#d9e4c9" strokeWidth=".95" opacity={dy === 5 ? .64 : .38} />)}
      {[20, 28, 35].map((dy, i) => <path key={dy} d={`M${18 + 22 * i} ${shore + dy}q${width * .20} 3 ${width * .40} -1t${width * .42} -1`}
        fill="none" stroke="#d6e3cb" strokeWidth="1.15" opacity=".38" />)}
    </>}
    <rect x="7" y="7" width={width - 14} height={height - 14} rx="3" fill="none" stroke="#6c6752" opacity=".56" strokeWidth="1.15" />
    <rect x="10" y="10" width={width - 20} height={height - 20} rx="2" fill="none" stroke="#fcf1d2" opacity=".71" />
  </g>;
}

const roofColors: Record<string, string> = {
  house: '#965b47', church: '#5e6d6b', station: '#55767a', mill: '#69735e', stable: '#a47447',
  inn: '#a5634a', factory: '#805249', blacksmith: '#715949', port: '#416f76',
  monastery: '#856b51', university: '#a87251', mine: '#62564a', dock: '#667a6c',
};

function Cottage({ x, y, roof, scale = 1 }: { x: number; y: number; roof: string; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`} strokeLinejoin="round">
    <path d="M-13 6 13 5 18 10-9 13Z" fill="#725c45" opacity=".25" />
    <path d="M-11-5 0-9 12-4 12 6 0 10-11 5Z" fill="#ecd4a6" stroke="#735d49" />
    <path d="M0-9 12-4 12 6 0 10Z" fill="#b69a73" />
    <path d="M-13-5-5-14 7-16 14-6 0-1Z" fill={roof} stroke="#684c3d" />
    <path d="M-13-5-5-14 0-1Z" fill="#f6dfad" opacity=".2" />
    <path d="M-7 0v3m5 0v4m8-4v5m4-8v2" fill="none" stroke="#6f5f51" strokeWidth="1.25" />
  </g>;
}

function Tree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <ellipse cx="3" cy="5" rx="8" ry="4" fill="#5d6244" opacity=".3" />
    <path d="M0 5V-3" stroke="#735e45" strokeWidth="1.3" />
    <circle cy="-4" r="6" fill="#69845e" stroke="#526e53" />
    <circle cx="-2" cy="-6" r="3" fill="#89a270" />
  </g>;
}

export function TownBuildings({ block }: { block: Pick<Block, 'kind'> }) {
  const { kind } = block;
  if (kind === 'gate') return <g>
    <path d="M-29-14H29V16H-29Z" fill="#cbb58b" stroke="#9a8766" />
    <path d="M-21 11V-16H-13V-10H-5V-16H5V-10H13V-16H21V11H8V1a8 8 0 0 0-16 0v10Z"
      fill="#9f957e" stroke="#655e4f" strokeWidth="1.5" />
    <path d="M-18-7h5m26 0h5m-35 11h5m24 0h5" stroke="#d7c9a9" strokeWidth="2" />
  </g>;
  if (kind === 'castle') return <g>
    <path d="M-31-16-20-27H21L32-15V17l-14 8H-24l-8-10Z" fill="#b6ad86" stroke="#8c7e5f" />
    <path d="M-21 18v-37h6v6h6v-6h6v9h7v-9h6v6h6v-6h6v37H6V9a6 6 0 0 0-12 0v9Z"
      fill="#89928a" stroke="#52605a" strokeWidth="1.5" />
    <path d="M-17-5h8m18 0h8m-33 7h7m17 0h8" stroke="#c7cbb2" strokeWidth="2" />
  </g>;
  if (kind === 'field') return <g transform="rotate(-7)">
    <path d="M-34-16 29-22 35 16-29 21Z" fill="#b9af77" stroke="#9a8c62" />
    <path d="M-32-9 31-15m-62 13 63-6m-62 13 64-6m-63 13 64-6m-63 13 64-6"
      fill="none" stroke="#8e915f" strokeWidth="1.6" />
    <path d="M-34-16 29-22" stroke="#e2d7a4" strokeWidth="3" />
  </g>;
  if (kind === 'green') return <g>
    <path d="M-33-13Q-16-28 12-24T31 9Q21 23-6 21T-33-13Z" fill="#a5ae7e" stroke="#899468" />
    <path d="M-25 12Q-13-8 4-1T26-13M8 14Q8 0-10-16" stroke="#eadeb5" strokeWidth="2.8" fill="none" />
    <Tree x={-21} y={-9} /><Tree x={18} y={-11} size={1.2} /><Tree x={18} y={12} />
  </g>;
  if (kind === 'square' || kind === 'market') return <g>
    <rect x="-35" y="-24" width="70" height="46" rx="4" fill="#e4ce9c" stroke="#aa8e61" strokeWidth="1.5" />
    <path d="M-34-11h68m-68 11h68m-68 11h68m-46-34v44m23-44v44" stroke="#c9ab76" opacity=".8" />
    {kind === 'square' ? <>
      <Tree x={-25} y={-12} size={.8} /><Tree x={25} y={10} size={.8} />
      <ellipse rx="10" ry="6.5" fill="#789c97" stroke="#7d795e" strokeWidth="2" /><path d="M0 3V-6" stroke="#eee1bc" strokeWidth="1.8" />
    </> : [-23, -5, 13].map((x, i) => <g key={x} transform={`translate(${x} ${i % 2 ? -6 : 1})`}>
      <path d="M0 9V-3h12V9" fill="#ab895d" stroke="#765849" />
      <path d="M-2-3 1-10h10l4 7Z" fill={i === 1 ? '#819274' : '#ae6956'} stroke="#785c4b" />
      <path d="M2-9 1-4m5-5v5m3-5 2 5" stroke="#f4deb2" />
    </g>)}
  </g>;
  if (kind === 'factory' || kind === 'blacksmith') return <g strokeLinejoin="round">
    <path d="M-36-11-25-23 28-22 34 14 25 23-30 21Z" fill="#c8ac83" stroke="#a8906d" />
    <path d="M-28 2 5-7 29-2 32 16 3 22-25 13Z" fill="#7d695a" opacity=".35" />
    <path d="M-28-5-14-13 8-7 8 15-12 19-28 12Z" fill="#bb896e" stroke="#694e43" />
    <path d="M8-7 26-14 26 11 8 15Z" fill="#986a59" stroke="#694e43" />
    <path d="M-30-5-21-21-5-22 6-13 17-22 29-13 8-5-12-11Z" fill={kind === 'factory' ? '#795755' : '#6f6056'} stroke="#654d42" />
    <path d="M-24 0-16 2v7l-8-2Zm12 3 8 2v7l-8-2Z" fill="#e8c28c" stroke="#795947" strokeWidth="1" />
    <path d="M18-9v-19l5-2 2 19-7 2Z" fill="#8d5e55" stroke="#654d42" />
    {kind === 'factory' && <path d="M26-14v-15l4-1 2 14-6 2Z M-25 9l20 6 10-2" fill="#946155" stroke="#624d43" />}
  </g>;
  if (kind === 'mill' || kind === 'station' || kind === 'inn') {
    const roof = roofColors[kind];
    return <g>
      <path d="M-35-17-22-26 29-22 35 14 20 24-31 18Z" fill="#dbc197" stroke="#a58b66" />
      <Cottage x={-9} y={-2} roof={roof} scale={1.35} />
      <Cottage x={15} y={4} roof={roof} scale={.9} />
      {kind === 'mill' && <g transform="translate(17 6)"><circle r="9" fill="#ad9170" stroke="#614e3b" strokeWidth="1.6" /><path d="M0-8V8M-8 0H8M-6-6 6 6m0-12L-6 6" stroke="#6c543b" strokeWidth="1.5" /><circle r="2" fill="#e4cc9b" /></g>}
      {kind === 'station' && <path d="M-28 14h56m-56 5h56m-54-7v9m8-9v9m8-9v9m8-9v9m8-9v9m8-9v9m8-9v9" stroke="#696b5e" strokeWidth="1.2" />}
      {kind === 'inn' && <path d="M5-10v13m0-11h14v8H9V-8" fill="#b7604f" stroke="#694d3d" strokeWidth="1.55" />}
    </g>;
  }
  const roof = roofColors[kind] ?? roofColors.house;
  return <g>
    <path d="M-34-16-21-26 30-22 35 13 22 22-31 18Z" fill={kind === 'house' ? '#b9b487' : '#d8c294'} stroke="#b1a177" />
    {kind === 'house' && <><Tree x={27} y={-13} size={.8} /><path d="M-32 15h62" stroke="#a79b6e" strokeDasharray="3 2" /></>}
    <Cottage x={-15} y={-2} roof={roof} scale={kind === 'house' ? 1 : 1.12} />
    <Cottage x={12} y={3} roof={kind === 'house' ? '#887861' : roof} scale={.88} />
    {kind === 'church' && <path d="M8 0V-16l5-14 5 14V-3L13 0Zm5-27v-8m-3 3h6" fill="#647a76" stroke="#4e5c56" strokeWidth="1.5" />}
    {(kind === 'dock' || kind === 'port') && <path d="M-25 16h51v9H5m-25-9v12m15-12v10m18-10v13m10-13v10" fill="none" stroke="#7f6b51" strokeWidth="2.2" />}
    {kind === 'port' && <path d="M17-8v-23l12 4-12 4" fill="#a95343" stroke="#645650" strokeWidth="1.4" />}
    {kind === 'stable' && <path d="M-25 11v9h50v-9m-42 2v8m10-8v8m10-8v8m10-8v8" fill="none" stroke="#795d44" strokeWidth="1.5" />}
    {kind === 'mine' && <path d="M11 14v-5a6 6 0 0 1 12 0v5H11Z" fill="#53473e" stroke="#9f8463" strokeWidth="2" />}
  </g>;
}
