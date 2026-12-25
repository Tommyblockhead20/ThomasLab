// What makes the TV's map feel alive: the day passing, town lights, cloud shadows, birds, rings when somebody asks, and the players
// themselves riding about. Everything here is drawn from the game's own clock, in map coordinates.
import { memo, useMemo } from 'react';
import type { PlayerInfo } from '../../../shared/types';
import { type Atlas } from '../../../shared/seektopia-atlas';
import type { RoundResult } from '../../../shared/seektopia-view';
import { useCharacterPic } from '../../ui/character';
import { curvePath, curvePosition, regionalXY, routeCurve, type Cartography, type Point } from './atlas-geometry';

/** Seconds of game time from one noon to the next. */
const DAY = 540;
/** 0 in daylight, 1 at midnight; and how golden the light is at dawn and dusk. */
export function skyAt(seconds: number) {
  const turn = (((seconds / DAY) % 1) + 1) % 1, sun = Math.cos(turn * Math.PI * 2);
  return { night: Math.max(0, Math.min(1, (0.1 - sun) / 0.8)), gold: Math.max(0, 1 - Math.abs(sun - 0.12) / 0.42) };
}
const Lights = memo(function Lights({ atlas, id }: { atlas: Atlas; id: string }) {
  return <>{atlas.cells.filter(c => c.settlement).map(c => {
    const p = regionalXY(c), r = c.settlement === 'city' ? 34 : c.settlement === 'large town' ? 26 : c.settlement === 'small town' ? 20 : 15;
    return <g key={c.id}><circle cx={p.x} cy={p.y} r={r} fill={`url(#${id}-lamp)`} />{[-4, 1, 6].slice(0, r / 10).map(x => <rect key={x} x={p.x + x} y={p.y - 1.5} width="2" height="2.6" fill="#ffe9a3" />)}</g>;
  })}</>;
});
/** Night falls over the whole map, lamps come on, and cloud shadows drift across. */
export function Sky({ atlas, now, width, height, id }: { atlas: Atlas; now: number; width: number; height: number; id: string }) {
  const { night, gold } = skyAt(now);
  return <g pointerEvents="none" aria-hidden="true">
    <defs>
      <radialGradient id={id + '-lamp'}><stop offset="0" stopColor="#ffd97a" stopOpacity=".95" /><stop offset=".4" stopColor="#ffb648" stopOpacity=".42" /><stop offset="1" stopColor="#ffb648" stopOpacity="0" /></radialGradient>
      <radialGradient id={id + '-cloud'}><stop offset="0" stopColor="#1d3336" stopOpacity=".3" /><stop offset=".6" stopColor="#1d3336" stopOpacity=".17" /><stop offset="1" stopColor="#1d3336" stopOpacity="0" /></radialGradient>
    </defs>
    {night < .9 && [0, 1, 2, 3, 4].map(n => {
      const x = ((n * 397 + now * (5 + n)) % (width + 420)) - 210, y = height * ((n * 0.23 + .1) % 1) + Math.sin(now / 40 + n) * 24;
      return <g key={n} transform={`translate(${x} ${y})`} opacity={1 - night}><ellipse rx={118 + n * 12} ry={46} fill={`url(#${id}-cloud)`} /><ellipse cx="66" cy="22" rx="86" ry="38" fill={`url(#${id}-cloud)`} /></g>;
    })}
    {gold > .02 && <rect x="-60" y="-60" width={width + 120} height={height + 120} fill="#ff8a3c" opacity={gold * .2} />}
    {night > .02 && <><rect x="-60" y="-60" width={width + 120} height={height + 120} fill="#0c1a52" opacity={night * .46} /><g opacity={night}><Lights atlas={atlas} id={id} /></g></>}
    {night < .5 && [0, 1].map(n => {
      const t = now * 15 + n * 700, x = (t % (width + 300)) - 150, y = height * (.24 + n * .4) + Math.sin(now / 9 + n * 2) * 40;
      return <g key={'bird' + n} transform={`translate(${x} ${y})`} fill="none" stroke="#33403c" strokeWidth="1.5" strokeLinecap="round" opacity=".75">
        {[[0, 0], [-11, 7], [-11, -8], [-22, 13], [-21, -15]].map(([dx, dy], i) => { const flap = Math.sin(now * 7 + i) * 2.4; return <path key={i} d={`M${dx - 4} ${dy - flap}Q${dx - 1} ${dy + 1} ${dx} ${dy + 1}Q${dx + 1} ${dy + 1} ${dx + 4} ${dy - flap}`} />; })}
      </g>;
    })}
  </g>;
}
/** While the hider is on the run, question marks turn up all over. They know nothing: any town is as likely as another. */
export function Rumours({ atlas, now, count = 6 }: { atlas: Atlas; now: number; count?: number }) {
  const towns = useMemo(() => atlas.cells.filter(c => c.eligible), [atlas]);
  return <g pointerEvents="none" aria-hidden="true">{Array.from({ length: count }, (_, n) => {
    const time = now / 2.6 + n / count, beat = Math.floor(time), t = time - beat, town = towns[(beat * 7919 + n * 104729) % towns.length], p = regionalXY(town);
    const grow = Math.min(1, t * 5) * Math.min(1, (1 - t) * 5);
    return <g key={n} transform={`translate(${p.x} ${p.y - 16 - t * 8}) scale(${grow})`}><circle r="12" fill="#27343c" stroke="#f1c278" strokeWidth="2" /><text textAnchor="middle" y="6" fill="#ffe0a3" style={{ font: '700 17px Georgia, serif' }}>?</text></g>;
  })}</g>;
}
/** Rings running out from where a question was asked. */
export function Rings({ at, now, color = '#ffd27a' }: { at: Point; now: number; color?: string }) {
  return <g pointerEvents="none" aria-hidden="true">{[0, 1, 2].map(n => { const t = ((now / 2.4 + n / 3) % 1 + 1) % 1; return <circle key={n} cx={at.x} cy={at.y} r={14 + t * 150} fill="none" stroke={color} strokeWidth={5 * (1 - t) + .5} opacity={(1 - t) * .9} />; })}</g>;
}
/** A player on the map: their character's face on a counter, hopping while the party is on foot. */
export function Counter({ p, x, y, hop, size = 11 }: { p: PlayerInfo; x: number; y: number; hop: number; size?: number }) {
  const pic = useCharacterPic(p, 'idle', true);
  return <g className="sk-moving" style={{ transform: `translate(${x}px,${y}px)` }}>
    <ellipse cy={size + 1} rx={size * .8} ry="3" fill="#1c2b28" opacity=".45" />
    <g transform={`translate(0 ${-Math.abs(hop) * 5})`}>
      <circle r={size} fill={p.color} stroke="#fff1ce" strokeWidth="1.8" />
      {pic ? <image href={pic} x={-size * 1.02} y={-size * 1.02} width={size * 2.04} height={size * 2.04} style={{ clipPath: 'circle(49%)' }} /> : <text className="sk-map-avatar" y="5">{p.avatar}</text>}
    </g>
    <title>{p.name}</title>
  </g>;
}
/** The hider's secret journey, drawn out step by step once they have been found (or haven't). `t`: 0 to 1. */
export function Trail({ trail, atlas, chart, t, hider }: { trail: RoundResult['trail']; atlas: Atlas; chart: Cartography; t: number; hider?: PlayerInfo }) {
  const xy = (i: number) => regionalXY(atlas.cells[i]);
  const curves = useMemo(() => trail.map(s => routeCurve(chart, s.mode, { ...s, start: 0, end: 1 }, xy)), [trail, chart, atlas]);
  if (!curves.length) return null;
  const done = Math.min(curves.length - .001, t * curves.length), k = Math.floor(done), at = curvePosition(curves[k], done - k);
  const end = t >= 1 ? curves.at(-1)!.end : at;
  return <g pointerEvents="none">
    <path d={curvePath(curves.slice(0, t >= 1 ? undefined : k + 1))} fill="none" stroke="#fff3d1" strokeWidth="9" strokeLinecap="round" opacity=".8" />
    <path d={curvePath(curves.slice(0, t >= 1 ? undefined : k + 1))} fill="none" stroke="#b1492f" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 9" />
    {trail.filter((s, i) => i < k && s.mode !== trail[i + 1]?.mode).map((s, i) => { const p = xy(s.to); return <circle key={i} cx={p.x} cy={p.y} r="6" fill="#f5dfad" stroke="#b1492f" strokeWidth="2.4" />; })}
    {t >= 1 && <Rings at={end} now={t * 3} color="#ff8d63" />}
    {hider && <Counter p={hider} x={end.x} y={end.y - 14} hop={t < 1 ? Math.sin(t * 60) : 0} size={14} />}
  </g>;
}
/** The hiding block, with a light on it, and whoever was in it. `since`: seconds since the camera got there. */
export function Found({ p, at, since }: { p: PlayerInfo; at: Point; since: number }) {
  const t = Math.max(0, Math.min(1, since / .6)), pop = t < 1 ? 1 - Math.pow(1 - t, 3) * Math.cos(t * 7) : 1;
  return <g pointerEvents="none">
    <path fillRule="evenodd" d={`M-3000-3000H6000V6000H-3000ZM${at.x - 74} ${at.y}a74 74 0 1 0 148 0a74 74 0 1 0-148 0`} fill="#071821" opacity={.55 * t} />
    <Rings at={at} now={since} color="#ffd27a" />
    <g transform={`translate(${at.x} ${at.y - 12}) scale(${Math.max(.01, pop)})`}><Counter p={p} x={0} y={0} hop={Math.sin(since * 5)} size={27} /></g>
  </g>;
}
