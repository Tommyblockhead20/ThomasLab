// Robot drawings for Botched: a side view (used on phones and in side-on events) and a top-down token.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { PART_BY_ID, SLOT_NAME, kindOf, slotsOf, type Robot, type Slot } from '../../../shared/botched-rules';
import { MountedPart } from './WorkshopArt';

/**
 * Side view in robot units: x forward (right), y up (drawn upward). The group's origin is ground level
 * under the middle of the chassis, so a scene can translate/rotate it like the simulation body.
 */
export function RobotSide({ robot, color, boost, flipped, onSlot, highlight = [], picked }: { robot: Robot; color: string; boost?: boolean; flipped?: boolean; onSlot?: (s: Slot) => void; highlight?: Slot[]; picked?: Slot | null }) {
  const big = robot.wheels === 'bigWheels',
    grippy = robot.wheels === 'grippy',
    floaty = robot.wheels === 'pontoons',
    treads = robot.wheels === 'treads';
  const wr = big ? 0.36 : treads ? 0.22 : 0.26;
  const lift = wr - 0.26;
  const base = robot.base ?? 'box';
  const L = -lift;
  const roof = base === 'tower' ? -1.22 : base === 'dome' ? -.86 : base === 'lowrider' ? -.59 : base === 'skiff' ? -.72 : base === 'hauler' ? -.88 : -.77;
  const length = base === 'tower' ? .78 : base === 'lowrider' ? 1.13 : base === 'hauler' ? 1.06 : 1;
  const low = base === 'lowrider', tower = base === 'tower', dome = base === 'dome', skiff = base === 'skiff', hauler = base === 'hauler';
  const attachments: Record<Exclude<Slot, 'wheels'>, { x: number; y: number; angle: number; dx: number; dy: number }> = {
    front: { x: length, y: dome ? -.66 : -.43, angle: -90, dx: .20, dy: 0 },
    chin: { x: length, y: -.2, angle: -90, dx: .20, dy: 0 },
    rear: { x: -length, y: -.48, angle: 90, dx: -.20, dy: 0 },
    topFront: { x: low ? .5 : tower ? .4 : .46, y: low ? -.55 : roof, angle: 0, dx: 0, dy: -.16 },
    roofMid: { x: hauler ? -.15 : -.2, y: hauler ? roof : -.62, angle: 0, dx: 0, dy: -.16 },
    mast: { x: 0, y: roof - .42, angle: 0, dx: 0, dy: -.16 },
    topRear: { x: low ? -.82 : tower ? -.4 : skiff ? -.2 : -.46, y: low ? -.65 : roof, angle: 0, dx: 0, dy: -.16 },
    under: { x: skiff ? .27 : 0, y: -.29, angle: 180, dx: 0, dy: .12 },
    keel: { x: -.27, y: -.2, angle: 180, dx: 0, dy: .12 },
  };
  /** Smaller parts where the spots sit close together. */
  const size = (s: Slot) => (dome && (s === 'front' || s === 'chin')) || (tower && s === 'mast') || (low && kindOf(s) === 'topRear') || (low && s === 'topFront') || s === 'keel' ? .5 : .68;
  // Chassis outline per base, in robot units (y up is negative in SVG).
  const shell =
    base === 'lowrider'
      ? `M-1.15 ${L - 0.3} L1.0 ${L - 0.3} L1.2 ${L - 0.52} L-1.05 ${L - 0.66} Q-1.18 ${L - 0.64} -1.15 ${L - 0.5} Z`
      : base === 'tower'
        ? `M-0.78 ${L - 0.28} L0.78 ${L - 0.28} L0.78 ${L - 1.12} Q0.78 ${L - 1.22} 0.66 ${L - 1.22} L-0.66 ${L - 1.22} Q-0.78 ${L - 1.22} -0.78 ${L - 1.12} Z`
        : base === 'skiff'
          ? `M-0.92 ${L - 0.28} L0.78 ${L - 0.28} Q1.12 ${L - 0.4} 1.22 ${L - 0.74} L-1.05 ${L - 0.72} Q-1.08 ${L - 0.4} -0.92 ${L - 0.28} Z`
        : base === 'hauler'
          ? `M-1.06 ${L - 0.28} L1.06 ${L - 0.28} L1.06 ${L - 0.8} L0.98 ${L - 1.06} Q0.96 ${L - 1.12} 0.9 ${L - 1.12} L0.5 ${L - 1.12} Q0.44 ${L - 1.12} 0.44 ${L - 1.06} L0.44 ${L - 0.88} L-0.98 ${L - 0.88} Q-1.06 ${L - 0.88} -1.06 ${L - 0.8} Z`
        : base === 'dome'
          ? `M-1.02 ${L - 0.28} L1.02 ${L - 0.28} L1.02 ${L - 0.42} C1.0 ${L - 1.15} -1.0 ${L - 1.15} -1.02 ${L - 0.42} Z`
          : `M-1 ${L - 0.28} L1 ${L - 0.28} L1 ${L - 0.66} Q1 ${L - 0.78} 0.86 ${L - 0.78} L-0.86 ${L - 0.78} Q-1 ${L - 0.78} -1 ${L - 0.66} Z`;
  const eye: [number, number] = base === 'lowrider' ? [0.82, L - 0.46] : base === 'tower' ? [0.52, L - 0.95] : base === 'dome' ? [0.62, L - 0.62] : base === 'skiff' ? [0.6, L - 0.56] : hauler ? [0.74, L - 0.88] : [0.72, L - 0.6];
  const mount = (slot: Slot) => onSlot ? {
    className: 'bt-slot',
    role: 'button',
    tabIndex: 0,
    'aria-label': SLOT_NAME[slot] + (robot[slot] ? ', ' + PART_BY_ID[robot[slot]!].name : ', empty'),
    onClick: () => onSlot(slot),
    onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      onSlot(slot);
    },
  } : {};
  const gid = useId();
  return (
    <g className={`bt-robot ${flipped ? 'flipped' : ''}`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={0.45} />
          <stop offset="0.45" stopColor="#fff" stopOpacity={0} />
          <stop offset="1" stopColor="#000" stopOpacity={0.35} />
        </linearGradient>
      </defs>
      <ellipse cx={0} cy={0.02} rx={1.15} ry={0.07} fill="#000" opacity={0.25} />
      {/* wheels / treads */}
      {treads && <rect x={-0.62 - wr - 0.06} y={-2 * wr - 0.06} width={1.24 + 2 * wr + 0.12} height={2 * wr + 0.12} rx={wr + 0.06} fill="#2b2b2b" stroke="#777" strokeWidth={0.07} strokeDasharray="0.1 0.07" className="bt-tread" />}
      {(treads ? [-0.62, 0, 0.62] : [-0.62, 0.62]).map((x) => (
        <g key={x}>
          <circle cx={x} cy={-wr} r={wr} fill={floaty ? '#ffc94d' : '#222'} stroke={grippy ? '#ff9f1c' : floaty ? '#a8761a' : '#666'} strokeWidth={grippy ? 0.09 : 0.05} strokeDasharray={grippy ? '0.08 0.06' : undefined} />
          <circle cx={x} cy={-wr} r={wr * 0.38} fill="#bbb" stroke="#555" strokeWidth={0.03} />
          <line x1={x - wr * 0.3} y1={-wr} x2={x + wr * 0.3} y2={-wr} stroke="#555" strokeWidth={0.03} />
        </g>
      ))}
      {/* chassis */}
      <path d={shell} fill={color} stroke="#111" strokeWidth={0.05} strokeLinejoin="round" />
      <path d={shell} fill={`url(#${gid})`} />
      {base === 'box' && <line x1={-0.2} y1={L - 0.3} x2={-0.2} y2={L - 0.76} stroke="#000" strokeOpacity={0.25} strokeWidth={0.03} />}
      {base === 'tower' && <rect x={-0.55} y={L - 0.75} width={0.6} height={0.3} rx={0.05} fill="#000" opacity={0.2} />}
      {base === 'skiff' && <path d={`M-0.98 ${L - 0.62} L1.12 ${L - 0.62}`} fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={0.06} />}
      {hauler && <path d={`M0.44 ${L - 0.88} L0.44 ${L - 0.31} M-0.9 ${L - 0.72} L0.3 ${L - 0.72} M-0.9 ${L - 0.6} L0.3 ${L - 0.6} M-0.9 ${L - 0.48} L0.3 ${L - 0.48}`} fill="none" stroke="#000" strokeOpacity={0.25} strokeWidth={0.05} />}
      {hauler && <path d={`M1.06 ${L - 0.34} L1.15 ${L - 0.34} L1.15 ${L - 0.52}`} fill="none" stroke="#a9b4bd" strokeWidth={0.07} strokeLinecap="round" strokeLinejoin="round" />}
      {base === 'dome' && <path d={`M-0.6 ${L - 0.5} Q0 ${L - 0.95} 0.6 ${L - 0.5}`} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={0.05} />}
      {[-0.8, 0.8].map((x) => base !== 'tower' && <circle key={x} cx={x * (base === 'lowrider' ? 1.1 : 1)} cy={L - 0.36} r={0.03} fill="#000" opacity={0.4} />)}
      <circle cx={eye[0]} cy={eye[1]} r={0.1} fill="#fff" stroke="#111" strokeWidth={0.02} />
      <circle cx={eye[0] + 0.03} cy={eye[1]} r={0.05} fill="#111" className="bt-eye" />
      {boost && <path d="M-1.02-.5Q-1.4-.63-1.64-.41Q-1.37-.24-1.02-.33Z" transform={`translate(0 ${-lift})`} className="bt-flame" fill="#ffab63" stroke="#ffdf9d" strokeWidth={.04} />}
      {tower && <line x1={0} y1={roof + L} x2={0} y2={roof + L - .42} stroke="#5a6670" strokeWidth={.06} />}
      {skiff && <path d={`M-.42 ${L - .27} L-.12 ${L - .27} L-.2 ${L - .15} L-.36 ${L - .15} Z`} fill="#5a6670" />}
      {slotsOf(robot).filter((s): s is Exclude<Slot, 'wheels'> => s !== 'wheels').map((s) => {
        const p = robot[s], k = kindOf(s);
        const { x, y, angle, dx, dy } = attachments[s];
        const px = x + dx, py = y + L + dy;
        const mirror = k === 'front' && p === 'wedge';
        const rotation = p === 'magnet' ? 180 : p === 'spikes' ? angle + (k === 'front' ? 180 : k === 'rear' ? -180 : 0) :
          k === 'under' && (p === 'booster' || p === 'fan') ? -90 : 0;
        const hot = highlight.includes(s);
        return (
          <g key={s} {...mount(s)}>
            {(onSlot || hot) && <circle cx={px} cy={py} r={.22} className={`bt-hot ${hot ? 'on' : ''} ${picked === s ? 'picked' : ''}`} />}
            {(p || hot) && <g transform={`translate(${x} ${y + L}) rotate(${angle})`} pointerEvents="none">
              <ellipse cy=".055" rx=".25" ry=".125" fill="#101b24" opacity=".48" />
              <path d="M-.26.062v-.08l.045-.045h.43l.045.045v.08Z" fill="#273943" stroke="#121e26" strokeWidth=".027" />
              <path d="M-.17.018v-.122l.05-.07h.24l.05.07v.122Z" fill="#526572" stroke="#25353e" strokeWidth=".026" />
              <path d="M-.23-.018h.46m-.36-.076.047-.057H.10" stroke="#a6a9a1" strokeWidth=".018" fill="none" />
              <circle cx="-.195" cy=".026" r=".024" fill="#c9c9b6" stroke="#26343a" strokeWidth=".01" />
              <circle cx=".195" cy=".026" r=".024" fill="#c9c9b6" stroke="#26343a" strokeWidth=".01" />
            </g>}
            {p && <g transform={`translate(${px} ${py})`}><MountedPart part={p}
              width={k === 'under' ? .51 : p === 'wings' ? size(s) * 1.2 : size(s)} angle={rotation} mirror={mirror} /></g>}
            {p && robot.lv?.[s] === 2 && (
              <text x={px + .23} y={py - .16} fontSize={.2} textAnchor="middle" className="bt-lv">
                ★2
              </text>
            )}
          </g>
        );
      })}
      {onSlot && (
        <g {...mount('wheels')}>
          <circle cx={0.55} cy={-wr + 0.09} r={0.22} className={`bt-hot ${highlight.includes('wheels') ? 'on' : ''} ${picked === 'wheels' ? 'picked' : ''}`} />
        </g>
      )}
    </g>
  );
}

/** A standalone side-view picture. */
export function RobotPic({ robot, color, size = 120, compact = false, ...rest }: { robot: Robot; color: string; size?: number; compact?: boolean } & Omit<Parameters<typeof RobotSide>[0], 'robot' | 'color'>) {
  // The Tower's mast reaches higher.
  const tall = robot.base === 'tower' && !compact ? 2.15 : 1.8;
  return (
    <svg viewBox={compact ? '-1.35 -1.3 2.7 1.4' : `-1.72 ${-tall} 3.44 ${tall + 0.1}`} width={size} height={size * (compact ? 1.4 / 2.7 : (tall + 0.1) / 3.44)} className="bt-pic">
      <RobotSide robot={robot} color={color} {...rest} />
    </svg>
  );
}

/** Plays back simulation frames in real time. Returns the fractional frame index. */
export function usePlayback(frames: number, dt: number, speed: number) {
  const [i, setI] = useState(0);
  const start = useRef(performance.now());
  useEffect(() => {
    start.current = performance.now();
    let raf = 0;
    const tick = () => {
      const t = ((performance.now() - start.current) / 1000) * speed;
      const k = Math.min(frames - 1, t / dt);
      setI(k);
      if (k < frames - 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [frames, dt, speed]);
  return i;
}

/** Linear interpolation between two frames for one robot (angles take the short way round). */
export function lerpFrame(frames: number[][][], k: number, r: number): number[] {
  k = Math.max(0, Math.min(frames.length - 1, k || 0));
  const a = frames[Math.floor(k)][r],
    b = frames[Math.min(frames.length - 1, Math.floor(k) + 1)][r];
  const f = k - Math.floor(k);
  let dr = b[2] - a[2];
  if (dr > Math.PI) dr -= Math.PI * 2;
  if (dr < -Math.PI) dr += Math.PI * 2;
  const out = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + dr * f, f < 0.5 ? a[3] : b[3], a[4] ?? 0];
  // Rumble Run: sideways position in the shared lane.
  // After it (or straight after the hit points in arenas): where the decoy is, and the hits it has left.
  for (let j = 5; j < a.length; j++) out.push(a[j] + ((b[j] ?? a[j]) - a[j]) * f);
  return out;
}
