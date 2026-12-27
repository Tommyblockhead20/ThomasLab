// Zion, a real two-year-old beagle who drops in on some games (see narrator-guests.ts): the portrait for the bottom bar, in the style of
// the hosts' ones, and a small one who trots along with the search party in Seektopia.
import type { NarratorId } from '../narrators';
import type { Speaker } from '../narrator-guests';
import { NarratorFace } from './NarratorFace';

const TAN = '#c98445', DARK = '#8a5327', WHITE = '#fffaf0', INK = '#1d1626';

export function ZionFace({ talking = false }: { talking?: boolean }) {
  return (
    <svg className={`nar-face nar-zion${talking ? ' talking' : ''}`} viewBox="0 0 100 100" aria-hidden>
      <defs>
        <radialGradient id="zf-back" cx=".5" cy=".3" r=".85"><stop offset="0" stopColor="#bfe6a8" /><stop offset="1" stopColor="#3f8a5a" /></radialGradient>
        <linearGradient id="zf-ear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a5642f" /><stop offset="1" stopColor={DARK} /></linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#zf-back)" />
      {/* chest, collar and a tag */}
      <path d="M24 100 q4 -22 26 -22 t26 22z" fill={WHITE} /><path d="M24 100 q3 -17 13 -20 q-3 10 -2 20z M76 100 q-3 -17 -13 -20 q3 10 2 20z" fill="#3a2a26" />
      <path d="M32 82 q18 10 36 0 l1 6 q-19 10 -38 0z" fill="#e0483e" /><circle cx="50" cy="93" r="4.4" fill="#ffd84d" stroke="#b8862f" strokeWidth="1" />
      <g className="sway">
        <path d="M50 14 q25 0 27 28 q1 18 -10 27 q-8 8 -17 8 t-17 -8 q-11 -9 -10 -27 q2 -28 27 -28z" fill={TAN} />
        {/* the white stripe opens out into the muzzle */}
        <path d="M50 14 q4 0 4.5 14 q1 13 8 19 q8 6 7 15 q-2 15 -19.5 15 t-19.5 -15 q-1 -9 7 -15 q7 -6 8 -19 q.5 -14 4.5 -14z" fill={WHITE} />
        <path className="zion-ear" d="M29 21 q-14 1 -17 20 q-3 21 5 30 q8 5 13 -5 q5 -12 4 -25 q-1 -12 -5 -20z" fill="url(#zf-ear)" />
        <path className="zion-ear right" d="M71 21 q14 1 17 20 q3 21 -5 30 q-8 5 -13 -5 q-5 -12 -4 -25 q1 -12 5 -20z" fill="url(#zf-ear)" />
        <g className="lids">
          {[38.5, 61.5].map((x) => <g key={x}><ellipse cx={x} cy="42" rx="6.2" ry="6.8" fill="#3b2316" /><circle cx={x + 1.8} cy="39.6" r="2" fill="#fff" /><circle cx={x - 2} cy="44.5" r=".9" fill="#fff" opacity=".7" /></g>)}
        </g>
        <path d="M31 33 q6 -5 12 -2 M69 33 q-6 -5 -12 -2" fill="none" stroke={DARK} strokeWidth="2.6" strokeLinecap="round" />
        <g className="mouth"><path d="M43 65.5 q7 3 14 0 q0 9 -7 9 t-7 -9z" fill="#6b1f2a" /><path d="M46 69 q4 -1.5 8 0 q.5 7 -4 7 t-4 -7z" fill="#f08a86" /></g>
        <path d="M50 60 v4.5 M50 64.5 q-5 4 -10 0 M50 64.5 q5 4 10 0" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        <path d="M42 54 q8 -5 16 0 q1 6 -8 7.5 q-9 -1.5 -8 -7.500z" fill={INK} /><ellipse cx="47" cy="54.6" rx="2.6" ry="1.2" fill="#fff" opacity=".5" />
      </g>
    </svg>
  );
}

/** Whoever is talking, host or guest. */
export const SpeakerFace = ({ who, talking, bare }: { who: Speaker; talking?: boolean; bare?: boolean }) =>
  who === 'zion' ? <ZionFace talking={talking} /> : <NarratorFace who={who as NarratorId} talking={talking} bare={bare} />;

/** On the map, about as tall as a player's counter. `t`: a clock for the legs and tail. Knows nothing the seekers don't. */
export function Hound({ x, y, t, trot, left, size = 1 }: { x: number; y: number; t: number; trot: boolean; left?: boolean; size?: number }) {
  const step = trot ? Math.sin(t * 13) : 0, wag = Math.sin(t * (trot ? 14 : 5)) * 14, sniff = trot ? 0 : Math.max(0, Math.sin(t * 0.9)) * 9;
  const leg = (at: number, swing: number, fill: string) => <path d={`M${at} 2 l${swing * 2.6} 7`} stroke={fill} strokeWidth="2.7" strokeLinecap="round" />;
  return <g className="sk-moving" style={{ transform: `translate(${x}px,${y}px)` }} pointerEvents="none">
    <ellipse cy="10" rx="11" ry="2.6" fill="#1c2b28" opacity=".45" />
    <g transform={`scale(${left ? -size : size} ${size}) translate(0 ${-Math.abs(step) * 1.6})`}>
      <g transform={`rotate(${wag} -9 -3)`}><path d="M-9 -3 q-4 -4 -3.5 -10" fill="none" stroke="#3a2a26" strokeWidth="2.6" strokeLinecap="round" /><path d="M-12.4 -10 l-.1 -3" stroke={WHITE} strokeWidth="2.6" strokeLinecap="round" /></g>
      {leg(-7, -step, DARK)}{leg(6, step, '#d8cdbb')}
      <path d="M-10 -2 q0 -5 5 -5 h9 q5 0 5 5 q0 5.5 -5 5.5 h-9 q-5 0 -5 -5.500z" fill={WHITE} stroke="#4a3426" strokeWidth=".7" />
      <path d="M-10 -2.5 q0 -4.5 5 -4.5 h7 q1 5 -3 6 q-6 2 -9 -1.500z" fill="#3a2a26" /><path d="M-10 -2.5 q0 4 3.5 4 q3 -1 2.5 -3 q-4 1 -6 -1z" fill={TAN} />
      {leg(-5, step, TAN)}{leg(8, -step, WHITE)}
      <g transform={`rotate(${sniff} 8 -5) translate(0 ${sniff * 0.35})`}>
        <path d="M6 -8 q0 -7 6.5 -7 q4.5 0 5.5 4 l3.5 1.2 q1.5 3 -1.5 4.3 h-7 q-5 1 -7 -2.500z" fill={TAN} stroke="#4a3426" strokeWidth=".7" />
        <path d="M14.5 -10.5 l7 .7 q1.3 2.9 -1.5 4.1 h-6 q-1.5 -2.5 .5 -4.800z" fill={WHITE} /><circle cx="21.2" cy="-9.2" r="1.5" fill={INK} /><circle cx="15" cy="-11.6" r="1.150" fill={INK} />
        <path d={`M9.5 -14 q-5 1 -4.5 8 q.8 4.5 3.6 2.2 q2.8 -3 2.4 -8.200z`} fill={DARK} transform={`rotate(${step * 12} 9 -13)`} />
      </g>
    </g>
    <title>Zion</title>
  </g>;
}
