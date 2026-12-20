import { memo, useMemo } from 'react';
import { isLand, MODES, regionalModeSpeed, serviceLegs, servicePhase, type Atlas, type Hex, type Leg, type Mode } from '../../../shared/seektopia-atlas';
import { curvePath, curvePosition, regionalXY, routeCurve, type Cartography, type Point } from './atlas-geometry';
import { trailingPose, Vehicle } from './TransitArt';
import { TerrainHexes } from './HexTerrain';

const ref = (id: string) => 'url(#' + id + ')';

export function PassMark({ x, y, angle, selected = false }: Point & { angle: number; selected?: boolean }) {
  const rock = selected ? '#255b57' : '#6a7765';
  return <g transform={`translate(${x} ${y}) rotate(${angle})`} data-foot-only-pass={selected ? 'route' : 'atlas'}>
    <title>Foot-only pass</title>
    <path d="M-12-4 0-13l12 9-5 2-7-3-6 3ZM-12 4l6-2 6 3 7-3 5 2L0 13Z" fill={rock}
      stroke="#f6e9c5" strokeWidth="1.3" strokeLinejoin="round" />
    <path d="M-14 0H14" stroke={selected ? '#fff0c8' : '#ede0b9'} strokeWidth="2.3" strokeLinecap="round" />
  </g>;
}

function MountainRoads({ atlas, chart }: { atlas: Atlas; chart: Cartography }) {
  const roads: string[] = [], trails: string[] = [], passes: (Point & { angle: number; key: string })[] = [];
  for (const link of atlas.links) {
    if (!link.valleyRoad && !link.footTrail) continue;
    const curve = chart.segments.get('walk/' + link.a + '/' + link.b)!;
    const path = curvePath([curve]);
    if (link.valleyRoad && !link.modes.includes('coach')) roads.push(path);
    if (link.footTrail && !link.valleyRoad) trails.push(path);
    if (link.footTrail === 'saddle') passes.push({ ...curvePosition(curve, .5), key: link.a + '/' + link.b });
  }
  return <g className="sk-mountain-roads" fill="none" strokeLinecap="round">
    <path d={roads.join('')} stroke="#796b4d" strokeWidth="3.1" opacity=".67" />
    <path d={roads.join('')} stroke="#ead2a0" strokeWidth="1.7" />
    <path d={trails.join('')} stroke="#f7e4b3" strokeWidth="2.15" opacity=".88" />
    <path d={trails.join('')} stroke="#655f4a" strokeWidth="1.25" strokeDasharray="1.4 3.4" opacity=".88" />
    {passes.map(({ key, ...pose }) => <PassMark key={key} {...pose} />)}
  </g>;
}

export const AtlasTerrain = memo(function AtlasTerrain({ atlas, chart, id, width, height }: {
  atlas: Atlas; chart: Cartography; id: string; width: number; height: number;
}) {
  const { contours, infrastructurePaths } = chart;
  const canals = atlas.corridors.filter(c => c.mode === 'canal');
  // Stopping trains share their express's track: draw each railway once.
  const railways = atlas.corridors.filter(c => c.mode === 'train' && !c.id.endsWith('-stopping'));
  const pathFor = (mode: Mode) => infrastructurePaths.get(atlas.corridors.find(c => c.mode === mode)!.id);
  const canalHead = atlas.cells[canals[0].nodes[0]];
  const lakeNear = atlas.cells.filter(c => c.biome === 'lake' && c.name === 'Mirror Lake').sort((a, b) =>
    Math.hypot(a.x - canalHead.x, a.y - canalHead.y) - Math.hypot(b.x - canalHead.x, b.y - canalHead.y))[0];
  const lakeLanding = regionalXY(canalHead);
  const lakePoint = lakeNear && regionalXY(lakeNear);
  const landingAngle = lakePoint && Math.atan2(lakePoint.y - lakeLanding.y, lakePoint.x - lakeLanding.x) * 180 / Math.PI;
  return <g className="sk-atlas-art" pointerEvents="none" aria-hidden="true">
    <defs>
      <linearGradient id={id + '-land'} x2=".84" y2="1"><stop stopColor="#ebe4bd" /><stop offset=".52" stopColor="#d9d6aa" /><stop offset="1" stopColor="#e5ca9b" /></linearGradient>
      <linearGradient id={id + '-ocean'} x2="1" y2=".2"><stop stopColor="#54999b" /><stop offset="1" stopColor="#1f6278" /></linearGradient>
      <linearGradient id={id + '-forest'} x2=".65" y2="1"><stop stopColor="#a9bc8f" /><stop offset="1" stopColor="#6e967e" /></linearGradient>
      <pattern id={id + '-current'} width="43" height="28" patternUnits="userSpaceOnUse">
        <path d="M2 8q5-2 10 0t10 0m5 12q4-2 8 0m-27 1h7" fill="none" stroke="#e7e8cc" strokeWidth=".83" opacity=".38" strokeLinecap="round" />
      </pattern>
      <pattern id={id + '-fiber'} width="17" height="19" patternUnits="userSpaceOnUse">
        <path d="M1 4h1m7 5h2m-8 7h2m10 2h1" stroke="#3f5648" strokeWidth=".8" opacity=".16" />
        <path d="M3 9h1m12-6h1m-6 10h1" stroke="#ffefd3" opacity=".45" />
      </pattern>
      <clipPath id={id + '-frame'}><rect width={width} height={height} /></clipPath>
      <clipPath id={id + '-sea'}><path d={chart.sea} /></clipPath>
    </defs>
    <g clipPath={ref(id + '-frame')}>
      <rect width={width} height={height} fill={ref(id + '-land')} />
      <path d={contours.pasture} fill="#aeca83" opacity=".76" stroke="#a4ba79" strokeWidth="6" strokeOpacity=".26" />
      <path d={contours.heath} fill="#bd9eaa" opacity=".62" stroke="#a28b9e" strokeWidth="5" strokeOpacity=".21" />
      <path d={contours.hills} fill="#ad9c78" opacity=".46" stroke="#ad956c" strokeWidth="14" strokeLinejoin="round" strokeOpacity=".15" />
      <path d={contours.mountains} fill="#a0a49a" opacity=".61" stroke="#92968a" strokeWidth="7" strokeOpacity=".18" />
      <path d={contours.wood} fill={ref(id + '-forest')} opacity=".65" stroke="#839373" strokeOpacity=".28" strokeWidth="9" />
      <path d={contours.marsh} fill="#a8b798" opacity=".7" />
      <path d={contours.coastal} fill="#dcd2a7" opacity=".93" stroke="#cab989" strokeWidth="6" strokeOpacity=".35" />
      <path d={contours.saltmarsh} fill="#8eaf91" opacity=".9" />
      <path d={contours.lakefront} fill="#9fbb90" opacity=".92" stroke="#6b9e84" strokeWidth="5" strokeOpacity=".21" />
      <TerrainHexes atlas={atlas} />
      <path d={contours.lake} fill="#76afb0" stroke="#8bb8a2" strokeWidth="5" />
      <path d={contours.lake} fill="none" stroke="#476f74" strokeWidth="1.35" />
      <path d={contours.lake} fill={ref(id + '-current')} />
      <path d={chart.sea} fill={ref(id + '-ocean')} />
      <g clipPath={ref(id + '-sea')}>
        <path d={chart.coast} fill="none" stroke="#65a9ac" strokeWidth="105" opacity=".32" />
        <path d={chart.coast} fill="none" stroke="#83b9b3" strokeWidth="69" opacity=".44" />
        <path d={chart.coast} fill="none" stroke="#a4c4af" strokeWidth="32" opacity=".57" />
        <path d={chart.coast} fill="none" stroke="#e0dfb6" strokeWidth="5" opacity=".72" />
      </g>
      <path d={chart.coast} fill="none" stroke="#5b857a" strokeWidth="1.8" />
      <path d={chart.sea} fill={ref(id + '-current')} />
      <rect width={width} height={height} fill={ref(id + '-fiber')} />
      <path d={pathFor('ferry')} fill="none" stroke="#e3dfbc" strokeWidth="1.45" strokeDasharray="2 6" opacity=".76" />
      <path d={pathFor('row')} fill="none" stroke="#6e957d" strokeWidth="28" strokeLinecap="round" opacity=".28" />
      <path d={pathFor('row')} fill="none" stroke="#a8b892" strokeWidth="17" strokeLinecap="round" opacity=".76" />
      <MountainRoads atlas={atlas} chart={chart} />
      {atlas.corridors.filter(c => c.mode === 'coach').map(line => <g key={line.id} data-line={line.id}>
        <path d={infrastructurePaths.get(line.id)} fill="none" stroke="#937856" strokeWidth="5.8" strokeLinecap="round" opacity=".6" />
        <path d={infrastructurePaths.get(line.id)} fill="none" stroke="#eed6a2" strokeWidth="3.5" strokeLinecap="round" />
        <path d={infrastructurePaths.get(line.id)} fill="none" stroke="#b99e70" strokeWidth=".65" strokeDasharray="1 3" strokeLinecap="round" />
      </g>)}
      <path d={pathFor('row')} fill="none" stroke="#587f79" strokeWidth="13" strokeLinecap="round" opacity=".46" />
      <path d={pathFor('row')} fill="none" stroke="#e0d5ac" strokeWidth="10.4" strokeLinecap="round" opacity=".83" />
      <path d={pathFor('row')} fill="none" stroke="#337c87" strokeWidth="8" strokeLinecap="round" />
      <path d={pathFor('row')} fill="none" stroke="#85bcc0" strokeWidth="4" strokeLinecap="round" />
      {lakePoint && <g transform={`translate(${lakeLanding.x} ${lakeLanding.y}) rotate(${landingAngle})`}>
        <path d="M17-2h14v4H17Z" fill="#806a50" stroke="#d8bc82" strokeWidth="1.1" />
        <path d="M20-2v4m3-4v4m3-4v4m3-4v4" stroke="#c2a271" strokeWidth=".65" />
      </g>}
      {canals.map((canal, i) => <g key={canal.id} data-line={canal.id}>
        <path d={infrastructurePaths.get(canal.id)} fill="none" stroke="#4b6b61" strokeWidth="9.2" strokeLinecap="round" />
        <path d={infrastructurePaths.get(canal.id)} fill="none" stroke="#e4d3a0" strokeWidth="7" strokeLinecap="round" />
        <path d={infrastructurePaths.get(canal.id)} fill="none" stroke={['#3b86a0', '#438e7d'][i]} strokeWidth="5" strokeLinecap="round" />
        <path d={infrastructurePaths.get(canal.id)} fill="none" stroke="#a9c7ad" opacity=".65" strokeWidth=".75" strokeDasharray="5 8" strokeLinecap="round" />
      </g>)}
      {railways.map(line => <g key={line.id} data-line={line.id}>
        <path d={infrastructurePaths.get(line.id)} fill="none" stroke="#6b6056" strokeOpacity=".55" strokeWidth="6.8" />
        <path d={infrastructurePaths.get(line.id)} fill="none" stroke="#53443a" strokeWidth="6.6" strokeDasharray="1.3 2.9" />
        <path d={infrastructurePaths.get(line.id)} fill="none" stroke="#283c3b" strokeWidth="3.7" />
        <path d={infrastructurePaths.get(line.id)} fill="none" stroke="#ded0a6" strokeWidth="1.65" />
      </g>)}
      {atlas.cells.filter(c => c.tags.includes('lock')).map(c => {
        const p = regionalXY(c);
        const segment = canals.find(s => s.nodes.includes(c.id))!;
        const index = segment.nodes.indexOf(c.id);
        const next = segment.nodes[Math.min(index + 1, segment.nodes.length - 1)];
        const curve = chart.segments.get(segment.id + '/' + c.id + '/' + next);
        const angle = curve ? curvePosition(curve, 0).angle : 0;
        return <g key={c.id} transform={'translate(' + p.x + ' ' + p.y + ') rotate(' + angle + ')'}>
          <path d="M-8-5H8v10H-8Z" fill="#e1c896" stroke="#4a6051" strokeWidth="1.2" />
          <path d="M-9-2.9H9v5.8H-9Z" fill="#548e91" stroke="#536d60" strokeWidth=".9" />
          <path d="M-7-3-4 0-7 3M7-3 4 0 7 3" fill="none" stroke="#674c3c" strokeWidth="1.4" />
          <path d="M-5-4.8v1.7m5-1.7v1.7m5-1.7v1.7m-10 6.2v1.7m5-1.7v1.7m5-1.7v1.7" stroke="#9f875f" strokeWidth=".7" />
        </g>;
      })}
      <rect x="8" y="8" width={width - 16} height={height - 16} fill="none" stroke="#3d635b" opacity=".39" strokeWidth="1.4" />
      <rect x="11" y="11" width={width - 22} height={height - 22} fill="none" stroke="#f9efd2" opacity=".8" />
    </g>
  </g>;
});

/** Lines serving a place, counting an express and its stopping train as one line. */
export const lineCount = (cell: Hex) => new Set(cell.services?.map(s => s.name.replace(/ (Express|Stopping)$/, '')) ?? []).size;
/** Four distinct marks, smallest to largest: village (one cottage), small town (two houses), large town (houses and a spire),
 *  city (a walled cluster with towers). */
export function SettlementMark({ cell, reachable }: { cell: Hex; reachable?: boolean }) {
  const size = cell.settlement === 'city' ? 3 : cell.settlement === 'large town' ? 2 : cell.settlement === 'small town' ? 1 : 0;
  const stroke = reachable ? '#1c5549' : '#52493d';
  return <g transform={'scale(' + [.85, 1, 1.15, 1.3][size] + ')'}>
    <ellipse cx="0" cy="2.3" rx={[6, 9, 12, 15][size]} ry="4.6" fill="#4a5045" opacity=".28" />
    {size === 0 && <path d="M-4 3v-5l4-4 4 4v5Z" fill="#e8d7ac" stroke={stroke} strokeWidth="1.3" />}
    {size === 1 && <path d="M-8 3v-6l4-4 4 4v6m1 0v-4l3-3 3 3v4Z" fill="#e8d7ac" stroke={stroke} strokeWidth="1.3" />}
    {size === 2 && <>
      <path d="M-10 3v-6l4-4 4 4v6m8 0v-4l3-3 3 3v4Z" fill="#e8d7ac" stroke={stroke} strokeWidth="1.3" />
      <path d="M-2 3v-9l3-6 3 6v9Z" fill="#a56449" stroke="#4f493f" strokeWidth="1.2" />
    </>}
    {size === 3 && <>
      <path d="M-13 4v-7h26v7Z" fill="#cdb98c" stroke={stroke} strokeWidth="1.3" />
      <path d="M-13-3v-4h3v2h3v-2h3v2" fill="none" stroke={stroke} strokeWidth="1.1" />
      <path d="M-12 4v-11h4v11m16 0v-11h4v11" fill="#b9a374" stroke="#4f493f" strokeWidth="1.1" />
      <path d="M-5 4v-8l3-3 3 3v8m1 0v-6l3-3 3 3v6" fill="#e8d7ac" stroke={stroke} strokeWidth="1.2" />
      <path d="M-1-4v-6l2-6 2 6v6Z" fill="#a56449" stroke="#4f493f" strokeWidth="1.1" />
    </>}
    {lineCount(cell) > 1 && <path d="M11-9l3 3-3 3-3-3Z" fill="#ddad58" stroke="#4e4c3d" strokeWidth="1" />}
    {cell.tags.includes('station') && (cell.tags.includes('halt') ?
      <g transform="translate(-13 -7)"><title>Halt: stopping trains only</title><rect x="-3" y="-3" width="6" height="6" rx="1" fill="#f3e6c4" stroke="#393847" strokeWidth="1.3" /></g> :
      <g transform="translate(-13 -7)"><title>Express station: every train stops</title><rect x="-4" y="-4" width="8" height="8" rx="1.2" fill="#393847" stroke="#f3e6c4" strokeWidth="1" /><path d="M-2 0h4" stroke="#f3e6c4" strokeWidth="1.6" /></g>)}
    {!cell.eligible && <circle r="2.1" cx="10" cy="-4" fill="#263f41" />}
    {reachable && <ellipse cy="1.7" rx={[10, 12.5, 14, 16][size]} ry="8" fill="none" stroke="#21635b" strokeWidth="1.8" />}
  </g>;
}

export function Traffic({ atlas, chart, now, pace, schedule }: { atlas: Atlas; chart: Cartography; now: number; pace: number; schedule: number }) {
  const services = useMemo(() => atlas.corridors.filter(({ mode }) => mode === 'train' || mode === 'canal' || mode === 'ferry')
    .flatMap(corridor => [false, true].map(reverse => ({
      id: corridor.id, mode: corridor.mode, legs: serviceLegs(atlas, corridor, regionalModeSpeed(corridor.mode, pace), reverse), reverse, interval: MODES[corridor.mode].interval * schedule,
    }))), [atlas, pace, schedule]);
  const xy = (i: number) => regionalXY(atlas.cells[i]);
  const moving: { key: string; mode: 'train' | 'canal' | 'ferry'; legs: Leg[]; index: number; progress: number; underway: boolean }[] = [];
  for (const { id, mode, legs, reverse, interval } of services) {
    const phase = servicePhase(id, reverse, interval);
    const latest = Math.floor((now - phase) / interval);
    for (let i = latest; i > latest - 5; i--) {
      const age = now - phase - i * interval;
      const index = legs.findIndex(l => l.end > age);
      if (index < 0 || (mode !== 'train' && mode !== 'canal' && mode !== 'ferry')) continue;
      const leg = legs[index];
      moving.push({ key: id + '/' + reverse + '/' + i, mode, legs, index, underway: age >= leg.start,
        progress: Math.max(0, (age - leg.start) / (leg.end - leg.start)) });
    }
  }
  return <g pointerEvents="none" aria-hidden="true">{moving.map(({ key, mode, legs, index, progress, underway }) =>
    <Vehicle key={key} mode={mode} pose={curvePosition(routeCurve(chart, mode, legs[index], xy), progress)}
      behind={mode === 'train' ? distance => trailingPose(chart, mode, legs, index, progress, distance, xy) : undefined}
      spin={(index + progress) * 780} moving={underway} />)}</g>;
}

export function Harbour({ atlas, cell }: { atlas: Atlas; cell: Hex }) {
  if (!cell.tags.includes('port')) return null;
  const p = regionalXY(cell);
  const water = atlas.cells.filter(c => !isLand(c) && c.biome === 'sea').map(c => regionalXY(c))
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  const angle = water ? Math.atan2(water.y - p.y, water.x - p.x) * 180 / Math.PI : 0;
  return <g transform={'rotate(' + angle + ')'}>
    <path d="M8-8h15v4h-4v12h-4V-4H8Z" fill="#8e7151" stroke="#e2c48b" strokeWidth="1" />
    <path d="M10-8v4m3-4v4m3-4v4m3-4v4m-4 3h4m-4 3h4m-4 3h4" stroke="#c2a472" strokeWidth=".74" />
    <path d="M22-7v-8l4 2-4 1" fill="#bc7752" stroke="#564940" strokeWidth=".65" />
  </g>;
}
