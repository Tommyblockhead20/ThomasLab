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

/** Trains and boats are drawn from above, so they can point any way along the line. The horse and coach are drawn from the side
 *  (`side`): they face left or right and only lean a little, or they'd climb the map on their hind legs. */
function VehicleFrame({ pose, scale, side, children }: { pose: Pose; scale: number; side?: boolean; children: React.ReactNode }) {
  const left = Math.abs(pose.angle) > 90;
  const lean = left ? pose.angle - Math.sign(pose.angle) * 180 : pose.angle;
  const angle = side ? Math.max(-22, Math.min(22, lean)) : pose.angle;
  return <g transform={`translate(${pose.x.toFixed(2)} ${pose.y.toFixed(2)})`}>
    <g data-facing={left ? 'left' : 'right'} transform={`rotate(${angle.toFixed(2)}) scale(${side && left ? -scale : scale} ${scale})`}>{children}</g>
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

/** Everything from here to the rowboat is seen from above, heading right. */
function Engine({ spin, moving }: { spin: number; moving: boolean }) {
  const push = (Math.cos(spin * Math.PI / 180) * 1.3).toFixed(2);
  return <g strokeLinejoin="round">
    <rect x="-16" y="-7.4" width="33" height="14.8" rx="4" fill="#1b3032" opacity=".3" />
    <path d="M-10-6.3h5m2 0h5m3 0h4M-10 6.3h5m2 0h5m3 0h4" stroke="#262f2d" strokeWidth="1.8" />
    <path d="M-15-5.4H13l3.5 2.4v6L13 5.4H-15Z" fill="#874638" stroke="#302e2e" strokeWidth="1" />
    <path data-linkage d="M-8-6.5H3M-8 6.5H3" transform={`translate(${push} 0)`} stroke="#eed0a3" strokeWidth="1.05" strokeLinecap="round" />
    <path d="M-5-3.8H11q3.2 0 3.2 3.8T11 3.8H-5Z" fill="#2b5553" stroke="#1f3332" strokeWidth="1.1" />
    <path d="M-4-1.8H11" stroke="#6f968c" strokeWidth="1.3" strokeLinecap="round" opacity=".8" />
    <path d="M0-3.8v7.6m5-7.6v7.6" stroke="#c9a764" strokeWidth=".9" />
    <circle cx="2.5" r="1.7" fill="#d9b566" stroke="#7a5f33" strokeWidth=".6" />
    <circle cx="10" r="2.4" fill="#3f413c" stroke="#1f2726" strokeWidth=".9" /><circle cx="10" r="1" fill="#111716" />
    <path d="M-15.5-5.6h9.5q1.2 0 1.2 1.2v8.8q0 1.2-1.2 1.2h-9.5Z" fill="#52746a" stroke="#263b37" strokeWidth="1" />
    <path d="M-15-1.8h9.6M-15 1.8h9.6" stroke="#3d5a51" strokeWidth=".7" />
    <circle cx="16.2" r="1.5" fill="#ffda91" stroke="#7d583d" strokeWidth=".7" />
    <Smoke x={10} y={-1} moving={moving} />
  </g>;
}

function Carriage({ tender }: { tender?: boolean }) {
  return <g strokeLinejoin="round">
    <path d="M-12 0H12" stroke="#2c332f" strokeWidth="1.7" />
    {tender ? <>
      <rect x="-8" y="-5.2" width="16" height="10.4" rx="1.2" fill="#3d4e48" stroke="#26342f" />
      <path d="M-6-3.4H6V3.4H-6Z" fill="#26282a" />
      <path d="M-4.5-1.5l2-1.2 1.5 1.7m1.5-1.5 2.5-.4.6 2m-6 2.4 2.2-.6 1 1.6m2-1.8 1.8.8" fill="none" stroke="#5d6062" strokeWidth="1" strokeLinecap="round" />
    </> : <>
      <rect x="-10" y="-5.4" width="20" height="10.8" rx="1.5" fill="#8a483f" stroke="#3f2f2b" />
      <rect x="-9.2" y="-3.7" width="18.4" height="7.4" rx="1.2" fill="#7a5f4e" />
      <path d="M-7 0H7" stroke="#e6cb9b" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M-5-3.7v7.4m5-7.4v7.4m5-7.4v7.4" stroke="#5d463a" strokeWidth=".7" />
    </>}
  </g>;
}

function Wake({ moving, wide = false }: { moving: boolean; wide?: boolean }) {
  return moving && <g className="sk-wake" fill="none" stroke="#f5efce" strokeLinecap="round">
    <path d={wide ? 'M-17-6q-9-1-17-4m17 16q-9 1-17 4M-20 0h-11' : 'M-8-4q-8-2-15-2m15 10q-8 2-15 2m7-6h-9'} strokeWidth={wide ? 1.1 : .8} />
  </g>;
}

function Steamer({ spin, moving }: { spin: number; moving: boolean }) {
  const turn = (spin / 24) % 2.2;
  return <g strokeLinejoin="round">
    <Wake wide moving={moving} />
    <path d="M-20-6.5Q-23 0-20 6.5L8 7.5Q19 6 25 0 19-6 8-7.5Z" fill="#874c40" stroke="#243633" strokeWidth="1.2" />
    <path d="M-18-5Q-20 0-18 5L8 5.8Q16 4.6 21 0 16-4.6 8-5.8Z" fill="#dcba7e" stroke="#554d3e" strokeWidth=".7" />
    {/* paddle wheels, one each side */}
    {[-1, 1].map(s => <g key={s} transform={`translate(-3 ${s * 8.6})`}>
      <rect x="-5.5" y="-2.1" width="11" height="4.2" rx="1.5" fill="#eed7a0" stroke="#48443a" strokeWidth=".9" />
      <path d={[0, 1, 2, 3].map(i => `M${(-4.4 + ((i * 2.2 + (moving ? turn : 0)) % 8.8)).toFixed(2)}-1.5v3`).join('')} stroke="#a56354" strokeWidth="1.1" />
    </g>)}
    <rect x="-14" y="-4" width="22" height="8" rx="1.5" fill="#e6d5ac" stroke="#554d3e" strokeWidth=".9" />
    <rect x="-13" y="-2.8" width="20" height="5.6" rx="1.2" fill="#557b77" stroke="#40534a" strokeWidth=".7" />
    <rect x="9.5" y="-2.6" width="4" height="5.2" rx="1" fill="#f2ca83" stroke="#554d3e" strokeWidth=".8" />
    <circle cx="1" r="2.7" fill="#c77854" stroke="#48443a" strokeWidth=".9" /><circle cx="1" r="1.3" fill="#2b2723" />
    <path d="M-20 0h-4l1-2.2 3 .6" fill="#c77854" stroke="#584d40" strokeWidth=".6" />
    <Smoke x={1} y={-1} moving={moving} />
  </g>;
}

/** A narrowboat: long, thin and steered by a tiller, with flowerpots on the roof. */
function CanalBoat({ moving }: { moving: boolean }) {
  return <g strokeLinejoin="round">
    <Wake moving={moving} />
    <path d="M-16-3.8Q-18.5 0-16 3.8H13Q18 3 20.5 0 18-3 13-3.8Z" fill="#3d5b56" stroke="#223f42" strokeWidth="1.1" />
    <path d="M9-2.6H13Q16.5-2 18 0 16.5 2 13 2.6H9Z" fill="#bda275" stroke="#695844" strokeWidth=".7" />
    <rect x="-11" y="-2.9" width="19" height="5.8" rx=".9" fill="#a75843" stroke="#51332a" strokeWidth=".9" />
    <path d="M-10-1.7H7M-10 1.7H7" stroke="#e9c07c" strokeWidth=".7" />
    <circle cx="-7.5" r="1" fill="#2f2c29" /><circle cx="0" r="1.2" fill="#7f9f63" /><circle cx="3.5" r="1.2" fill="#d98a8f" />
    <path d="M-13 0h-7" stroke="#e6cf9f" strokeWidth="1.1" strokeLinecap="round" />
  </g>;
}

function Rowboat({ spin, moving }: { spin: number; moving: boolean }) {
  const oar = moving ? Math.sin(spin / 38) * 32 : 0;
  return <g strokeLinejoin="round">
    <Wake moving={moving} />
    <path d="M-12 0q4-6 12-6 6 0 13 6-7 7-13 7-8 0-12-7Z" fill="#a26f45" stroke="#3d473a" strokeWidth="1" />
    <path d="M-9 0q4-4 9-4 4 0 9 4-5 5-9 5-5 0-9-5Z" fill="#d1ab72" stroke="#715238" strokeWidth=".75" />
    <path d="M-4-4v8m8-8v8" stroke="#815d3e" strokeWidth="1.25" />
    {[-1, 1].map(s => <g key={s} transform={`rotate(${-s * oar} 0 0)`}>
      <path d={`M0 0V${s * 10}`} stroke="#efe1b9" strokeWidth="1.25" strokeLinecap="round" />
      <ellipse cy={s * 12} rx="1.5" ry="3" fill="#efe1b9" stroke="#8d7a55" strokeWidth=".5" />
    </g>)}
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
      <VehicleFrame pose={behind(46 * scale)} scale={scale}><Carriage /></VehicleFrame>
      <VehicleFrame pose={behind(25.5 * scale)} scale={scale}><Carriage tender /></VehicleFrame>
    </>}
    <VehicleFrame pose={pose} scale={scale} side={mode === 'coach' || mode === 'horse'}>
      {active && <ellipse rx={mode === 'coach' ? 29 : 22} ry="10" fill="#f8dc9a" opacity=".55" />}
      {mode === 'train' ? <Engine spin={spin} moving={moving} /> :
        mode === 'ferry' ? <Steamer spin={spin} moving={moving} /> :
        mode === 'canal' ? <CanalBoat moving={moving} /> :
        mode === 'row' ? <Rowboat spin={spin} moving={moving} /> :
        mode === 'coach' ? <Coach spin={spin} moving={moving} /> : <Horse spin={spin} moving={moving} />}
    </VehicleFrame>
  </g>;
}
