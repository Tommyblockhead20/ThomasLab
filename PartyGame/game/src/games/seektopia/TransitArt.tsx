import type { Leg, Mode } from '../../../shared/seektopia-atlas';
import { curvePosition, routeCurve, tileWidth, type Cartography, type Point } from './atlas-geometry';

type Pose = Point & { angle: number };
type MovingMode = Exclude<Mode, 'walk'>;

/** Follow the actual track behind the engine, including turns at a junction. */
export function trailingPose(chart: Cartography | undefined, mode: Mode, legs: Leg[], index: number,
  progress: number, distance: number, xy: (id: number) => Point): Pose {
  let fraction = progress - distance / tileWidth;
  while (fraction < 0 && index > 0) { index--; fraction++; }
  const curve = routeCurve(chart, mode, legs[index], xy);
  const point = curvePosition(curve, Math.max(0, Math.min(1, fraction)));
  if (fraction >= 0) return point;
  const radians = point.angle * Math.PI / 180;
  return { x: point.x + Math.cos(radians) * fraction * tileWidth, y: point.y + Math.sin(radians) * fraction * tileWidth, angle: point.angle };
}

function VehicleFrame({ pose, scale, children }: { pose: Pose; scale: number; children: React.ReactNode }) {
  const left = Math.abs(pose.angle) > 90;
  const angle = left ? pose.angle - Math.sign(pose.angle) * 180 : pose.angle;
  return <g transform={`translate(${pose.x.toFixed(2)} ${pose.y.toFixed(2)})`}>
    <g data-facing={left ? 'left' : 'right'} transform={`rotate(${angle.toFixed(2)}) scale(${left ? -scale : scale} ${scale})`}>{children}</g>
  </g>;
}

function Wheel({ x, y, r, spin }: { x: number; y: number; r: number; spin: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill="#563a36" stroke="#202e2e" strokeWidth=".95" />
    <g data-wheel transform={`rotate(${spin})`}>
      <path d={`M0 ${-r + .45}V${r - .45} M${-r + .45} 0H${r - .45}`} stroke="#ce9371" strokeWidth=".75" />
      <path d={`M0 ${-r + .45}V${r - .45} M${-r + .45} 0H${r - .45}`} stroke="#a56354" strokeWidth=".68" transform="rotate(45)" />
    </g>
    <circle r=".77" fill="#edba85" />
  </g>;
}

function Smoke({ x, y, moving }: { x: number; y: number; moving: boolean }) {
  if (!moving) return null;
  return <g className="sk-exhaust" transform={`translate(${x} ${y})`}>
    <circle className="sk-steam" r="2.4" />
    <circle className="sk-steam" r="2.4" style={{ animationDelay: '-.44s' }} />
    <circle className="sk-steam" r="2.4" style={{ animationDelay: '-.88s' }} />
  </g>;
}

function Engine({ spin, moving }: { spin: number; moving: boolean }) {
  const phase = spin * Math.PI / 180;
  const crank = `translate(${(Math.cos(phase) * 1.2).toFixed(2)} ${(Math.sin(phase) * 1.2).toFixed(2)})`;
  return <g strokeLinejoin="round">
    <ellipse cx="0" cy="4" rx="17" ry="3.6" fill="#1b3032" opacity=".44" />
    <path d="M-14 0H14l4 3-5 1H-14Z" fill="#874638" stroke="#302e2e" strokeWidth="1" />
    <Wheel x={-9} y={4} r={3.5} spin={spin} /><Wheel x={-1.7} y={4} r={3.5} spin={spin} /><Wheel x={9} y={4.5} r={2.4} spin={spin} />
    <path d="M-12-1v-9h9v9Zm9-2v-5h13l3 2v5H-3Z" fill="#284b4a" stroke="#223433" strokeWidth="1.2" />
    <path d="M-15-9l2-3h9l3 2v1Zm13 0 2-1h10l3 2H-2Z" fill="#52746a" stroke="#263b37" strokeWidth=".8" />
    <path d="M-10-8h4v4h-4Z" fill="#f2ca83" stroke="#524238" strokeWidth=".85" />
    <path d="M-2-7H7m-5-2v6m4-6v6" fill="none" stroke="#ae925b" strokeWidth=".9" />
    <path d="M8-8v-5H7v-1h5v1h-1v5Z" fill="#3f413c" stroke="#293331" strokeWidth=".75" />
    <path d="M13-5h2v2h-2m2 3 4 2-4 1" fill="#ffda91" stroke="#7d583d" strokeWidth=".85" />
    <path data-linkage d="M-9 4H-2L5 1" transform={crank} fill="none" stroke="#eed0a3" strokeWidth="1.05" strokeLinecap="round" />
    <Smoke x={10} y={-15} moving={moving} />
  </g>;
}

function Carriage({ tender, spin }: { tender?: boolean; spin: number }) {
  return <g strokeLinejoin="round">
    <path d="M-10 4H10" stroke="#303630" strokeWidth="1" />
    <Wheel x={-5.8} y={4.7} r={2.05} spin={spin} /><Wheel x={5.8} y={4.7} r={2.05} spin={spin} />
    {tender ? <>
      <path d="M-8-4H8v7H-8Z" fill="#3d4e48" stroke="#283a36" />
      <path d="M-8-4l2-2 5-2 4 1 5 3Z" fill="#3a3838" stroke="#2a3430" strokeWidth=".7" />
      <path d="M-6 0H6" stroke="#bc976c" strokeWidth=".85" />
    </> : <>
      <path d="M-10-7H10v10H-10Z" fill="#8a483f" stroke="#3f3731" />
      <path d="M-11-7l3-3H8l3 3Z" fill="#635044" stroke="#41382f" strokeWidth=".85" />
      <path d="M-8-5h3v4h-3Zm5 0h3v4h-3Zm5 0h3v4H2Zm5 0h2v4H7Z" fill="#eed2a0" />
      <path d="M-9 1H9" stroke="#dcb580" strokeWidth=".68" />
    </>}
  </g>;
}

function Wake({ moving, wide = false }: { moving: boolean; wide?: boolean }) {
  return moving && <g className="sk-wake" fill="none" stroke="#f5efce" strokeLinecap="round">
    <path d={wide ? 'M-15-4q-9-3-18-2m18 9q-9 4-18 3M-18 0q-6 1-12 0' : 'M-8-4q-8-2-15-2m15 10q-8 2-15 2m7-6h-9'} strokeWidth={wide ? 1.1 : .8} />
  </g>;
}

function Steamer({ spin, moving }: { spin: number; moving: boolean }) {
  return <g strokeLinejoin="round">
    <Wake wide moving={moving} />
    <path d="M-22-2q4-6 12-7h21l13 6-8 7H-15Z" fill="#223e45" stroke="#243633" strokeWidth="1.15" />
    <path d="M-21-2h44l-7 6H-15Z" fill="#874c40" stroke="#263937" strokeWidth=".8" />
    <path d="M-18-3l6-4H11l10 4-7 3h-26Z" fill="#dcba7e" stroke="#554d3e" strokeWidth=".7" />
    <path d="M-12-6v-5H9v7Z" fill="#e6d5ac" stroke="#554d3e" strokeWidth=".9" />
    <path d="M-13-11l4-2H9l3 2Z" fill="#557b77" stroke="#40534a" strokeWidth=".75" />
    <path d="M-10-9h3m2 0h3m2 0h3m2 0h3" stroke="#765946" strokeWidth="1.25" />
    <path d="M2-12v-8h4v8Z" fill="#71584b" stroke="#48443a" strokeWidth=".8" />
    <path d="M2-18h4m-5-2h6" stroke="#dc9870" strokeWidth="1.25" />
    <Wheel x={-3} y={1.4} r={3.7} spin={spin} />
    <path d="M-7 2v-2a4 4 0 0 1 8 0v2" fill="none" stroke="#eed7a0" strokeWidth="1.15" />
    <path d="M15-7v-6l5 1-5 2" stroke="#584d40" strokeWidth=".65" fill="#c77854" />
    <Smoke x={4} y={-21} moving={moving} />
  </g>;
}

function CanalBoat({ moving }: { moving: boolean }) {
  return <g strokeLinejoin="round">
    <Wake moving={moving} />
    <path d="M-16-5h25l10 3-5 6h-29l-3-3Z" fill="#625240" stroke="#223f42" strokeWidth="1.1" />
    <path d="M-15-4H9l7 2-5 2h-26Z" fill="#bda275" stroke="#695844" strokeWidth=".9" />
    <path d="M-13-4v-5h12v5l-5 2-7-1Z" fill="#a75843" stroke="#51443a" strokeWidth="1" />
    <path d="M-14-9h13l2 2h-13Z" fill="#ca8563" stroke="#614d3f" strokeWidth=".65" />
    <path d="M-10-7v2m4-2v2M3-3v-3h7l2 3Z" fill="#626e5e" stroke="#edcf95" strokeWidth=".72" />
    <path d="M-17 1H14" stroke="#d2a46e" strokeWidth=".85" />
  </g>;
}

function Rowboat({ spin, moving }: { spin: number; moving: boolean }) {
  const oar = moving ? Math.sin(spin / 38) * 32 : 0;
  return <g strokeLinejoin="round">
    <Wake moving={moving} />
    <path d="M-12 0q4-6 12-6 6 0 13 6-7 7-13 7-8 0-12-7Z" fill="#a26f45" stroke="#3d473a" strokeWidth="1" />
    <path d="M-9 0q4-4 9-4 4 0 9 4-5 5-9 5-5 0-9-5Z" fill="#d1ab72" stroke="#715238" strokeWidth=".75" />
    <path d="M-4-4v8m8-8v8" stroke="#815d3e" strokeWidth="1.25" />
    <path d="M0 0v-11m0 0-2-2m2 2 2-2" transform={`rotate(${oar} 0 0)`} stroke="#efe1b9" strokeWidth="1.25" strokeLinecap="round" />
    <path d="M0 0v11m0 0-2 2m2-2 2 2" transform={`rotate(${-oar} 0 0)`} stroke="#efe1b9" strokeWidth="1.25" strokeLinecap="round" />
    <path d="M-2-2 2-1v3h-4Z" fill="#5d5547" />
  </g>;
}

function Horse({ spin, moving, x = 0 }: { spin: number; moving: boolean; x?: number }) {
  const trot = moving ? Math.sin(spin / 35) * 23 : 0;
  return <g transform={`translate(${x} 0)`} strokeLinejoin="round">
    <path d="M-6-2q-6-5-8 2" stroke="#493d35" strokeWidth="1.6" fill="none" />
    <path d="M-8-3q2-5 10-3l3-5 4 1 3 4-3 2-4-1-2 5h-9Z" fill="#ac7651" stroke="#4c4138" strokeWidth="1" />
    <path d="M4-8l2-4 2 3m-13 4h7l-2 3h-5Z" fill="#425653" stroke="#52453c" strokeWidth=".9" />
    <path d="M-5-1l-1 5-2 2m4-6 1 5 2 1" transform={`rotate(${trot} -5 0)`} fill="none" stroke="#594638" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M3-2 5 2 4 6m1-8 3 4 1 3" transform={`rotate(${-trot} 4 0)`} fill="none" stroke="#594638" strokeWidth="1.3" strokeLinecap="round" />
  </g>;
}

function Coach({ spin, moving }: { spin: number; moving: boolean }) {
  return <g strokeLinejoin="round">
    <Horse x={16} spin={spin} moving={moving} />
    <path d="M-7 2 22-5M3-3l9 1" stroke="#725943" strokeWidth="1.1" />
    <path d="M-12-9h14l4 4v8h-18Z" fill="#8b413a" stroke="#493932" strokeWidth="1.1" />
    <path d="M-14-9l3-3H2l5 3Z" fill="#405751" stroke="#38413b" strokeWidth="1" />
    <path d="M-9-7h4v5h-4Zm6 0h4v5h-4Z" fill="#f1c780" stroke="#544c3e" strokeWidth=".7" />
    <path d="M-11 1H4" stroke="#ddac70" strokeWidth="1.1" />
    <Wheel x={-9} y={4} r={3.6} spin={spin} /><Wheel x={3} y={4.5} r={2.6} spin={spin} />
  </g>;
}

export function Vehicle({ mode, pose, behind, spin, moving, active }: {
  mode: MovingMode; pose: Pose; behind?: (distance: number) => Pose; spin: number; moving: boolean; active?: boolean;
}) {
  const scale = active ? 1 : .83;
  return <g className="sk-moving" data-transit={active ? 'party-' + mode : mode}>
    {mode === 'train' && behind && <>
      <VehicleFrame pose={behind(36 * scale)} scale={scale}><Carriage spin={spin} /></VehicleFrame>
      <VehicleFrame pose={behind(21.5 * scale)} scale={scale}><Carriage tender spin={spin} /></VehicleFrame>
    </>}
    <VehicleFrame pose={pose} scale={scale}>
      {active && <ellipse rx={mode === 'coach' ? 29 : 22} ry="10" fill="#f8dc9a" opacity=".55" />}
      {mode === 'train' ? <Engine spin={spin} moving={moving} /> :
        mode === 'ferry' ? <Steamer spin={spin} moving={moving} /> :
        mode === 'canal' ? <CanalBoat moving={moving} /> :
        mode === 'row' ? <Rowboat spin={spin} moving={moving} /> :
        mode === 'coach' ? <Coach spin={spin} moving={moving} /> : <Horse spin={spin} moving={moving} />}
    </VehicleFrame>
  </g>;
}
