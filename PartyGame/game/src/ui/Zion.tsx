// Zion, a real beagle who drops in on some games now and then (see narrator-guests.ts): the portrait for the bottom bar, in the style of
// the hosts' ones, and a small one who trots along with the search party in Seektopia.
import type { NarratorId } from '../narrators';
import type { Speaker } from '../narrator-guests';
import { NarratorFace } from './NarratorFace';

const TAN = '#b8692c', LIGHT = '#d08a45', EAR = '#4a2a1c', COAT = '#231a18', WHITE = '#fffaf3', INK = '#17121a';

/** From his photos: a copper face framed in black, dark brown ears, white only round the muzzle, a black coat and a star on his collar. */
export function ZionFace({ talking = false }: { talking?: boolean }) {
  return (
    <svg className={`nar-face nar-zion${talking ? ' talking' : ''}`} viewBox="0 0 100 100" aria-hidden>
      <defs>
        <radialGradient id="zf-back" cx=".5" cy=".3" r=".85"><stop offset="0" stopColor="#ffe0a0" /><stop offset="1" stopColor="#d08a35" /></radialGradient>
        <linearGradient id="zf-ear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a4526" /><stop offset=".55" stopColor={EAR} /><stop offset="1" stopColor="#38201a" /></linearGradient>
        <linearGradient id="zf-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={LIGHT} /><stop offset="1" stopColor={TAN} /></linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#zf-back)" />
      {/* white chest between black shoulders */}
      <path d="M14 100 q3 -20 24 -24 h24 q21 4 24 24z" fill={COAT} /><path d="M33 100 q-1 -14 5 -25 h24 q6 11 5 25z" fill={WHITE} />
      <path d="M33 79 q17 10 34 0 l1.5 6 q-18.5 10.5 -37 0z" fill="#c8323a" /><path d="M56 83.3 l9.5 -3.3 l1.4 5.6 l-9.5 3.500z" fill={INK} />
      <path d="M50 87.5 l1.7 3.7 l4 .5 l-3 2.7 l.8 4 l-3.5 -2 l-3.5 2 l.8 -4 l-3 -2.7 l4 -.5z" fill="#f2b63c" stroke="#9a6a1c" strokeWidth=".8" strokeLinejoin="round" />
      <g className="sway">
        {/* black from the crown down behind the cheeks, with the copper face inside it */}
        <path d="M50 12 q28 0 29 30 q0 20 -11 28 h-36 q-11 -8 -11 -28 q1 -30 29 -30z" fill={COAT} />
        <path d="M50 15.5 q17 1 21 17 q3 14 0 24 q-3 12 -12 17 h-18 q-9 -5 -12 -17 q-3 -10 0 -24 q4 -16 21 -17z" fill="url(#zf-face)" />
        <path d="M50 15.5 q5 .3 6 5 q-1.5 9 -6 15 q-4.5 -6 -6 -15 q1 -4.7 6 -5z" fill={COAT} opacity=".28" />
        {/* the muzzle, and a short white wedge up the nose */}
        <path d="M50 39 q2.5 2 3.5 8 q3 3 8.5 7 q6 5 5 12.5 q-1.5 11.5 -17 11.5 t-17 -11.5 q-1 -7.5 5 -12.5 q5.5 -4 8.5 -7 q1 -6 3.5 -8z" fill={WHITE} />
        <path className="zion-ear" d="M29 20 q-13 2 -17 20 q-4 22 3 33 q7 7 14 -2 q5 -10 3 -27 q0 -14 -3 -24z" fill="url(#zf-ear)" /><path d="M29.5 24 q4 13 3 28 q-3 -3 -4.5 -12 q-1 -9 1.5 -16z" fill={TAN} />
        <path className="zion-ear right" d="M71 20 q13 2 17 20 q4 22 -3 33 q-7 7 -14 -2 q-5 -10 -3 -27 q0 -14 3 -24z" fill="url(#zf-ear)" /><path d="M70.5 24 q-4 13 -3 28 q3 -3 4.5 -12 q1 -9 -1.5 -16z" fill={TAN} />
        <g className="lids">
          {[39, 61].map((x) => <g key={x}><ellipse cx={x} cy="42" rx="7.2" ry="7" fill={INK} /><circle cx={x} cy="42" r="5.3" fill="#4a2c1c" /><circle cx={x} cy="42" r="3.3" fill={INK} /><circle cx={x + 1.8} cy="39.7" r="1.9" fill="#fff" /><circle cx={x - 2} cy="44.3" r=".9" fill="#fff" opacity=".6" /></g>)}
        </g>
        <path d="M31.5 32.5 q5 -5 11 -1.5 M68.5 32.5 q-5 -5 -11 -1.5" fill="none" stroke="#7a4320" strokeWidth="2.2" strokeLinecap="round" />
        <g className="mouth"><path d="M43 68.5 q7 3 14 0 q0 8 -7 8 t-7 -8z" fill="#6b1f2a" /><path d="M46 71.5 q4 -1.5 8 0 q.5 6 -4 6 t-4 -6z" fill="#f08a86" /></g>
        <path d="M50 62 v5 M50 67 q-5 4 -10 .5 M50 67 q5 4 10 .5" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
        <path d="M41 55 q9 -6 18 0 q1.5 7 -9 9 q-10.5 -2 -9 -9z" fill={INK} /><ellipse cx="47" cy="55.6" rx="3" ry="1.3" fill="#fff" opacity=".42" />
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
  /** White socks, brown where they meet the coat. */
  const leg = (at: number, swing: number, back = false) => <><path d={`M${at} 1 l${swing * 2.6} 8`} stroke={back ? '#d9cfc4' : WHITE} strokeWidth="2.7" strokeLinecap="round" /><path d={`M${at} 0 l${swing * 0.9} 2.6`} stroke={TAN} strokeWidth="3" strokeLinecap="round" /></>;
  return <g className="sk-moving" style={{ transform: `translate(${x}px,${y}px)` }} pointerEvents="none">
    <ellipse cy="10" rx="11" ry="2.6" fill="#1c2b28" opacity=".45" />
    <g transform={`scale(${left ? -size : size} ${size}) translate(0 ${-Math.abs(step) * 1.6})`}>
      <g transform={`rotate(${wag} -9 -3)`}><path d="M-9 -3 q-3.5 -3 -3.7 -7" fill="none" stroke={COAT} strokeWidth="2.6" strokeLinecap="round" /><path d="M-12.6 -9.5 q-.2 -4 1 -6.5" fill="none" stroke={WHITE} strokeWidth="2.5" strokeLinecap="round" /></g>
      {leg(-7, -step, true)}{leg(6, step, true)}
      <path d="M-10.5 -2 q0 -5.5 5 -5.5 h10 q5 0 5 5.5 q0 5 -4.5 5 h-10.5 q-5 0 -5 -5z" fill={COAT} />
      <path d="M5 -6 q5 1 4.5 5 q0 4.5 -4.5 4.5 h-7 q5 -1 6 -4 q.3 -3 1 -5.500z" fill={WHITE} /><path d="M-9.5 1 q3 2.5 6.5 1 q-3.5 -.5 -4.5 -2.500z" fill={TAN} />
      {leg(-5, step)}{leg(7.5, -step)}
      <g transform={`rotate(${sniff} 8 -5) translate(0 ${sniff * 0.35})`}>
        <path d="M6 -4.5 q3 2 7 -.5 l.6 2 q-4 2.6 -8 .6z" fill="#c8323a" />
        <path d="M6 -8 q0 -7 6.5 -7 q4.5 0 5.5 4 l3.5 1.2 q1.5 3 -1.5 4.3 h-7 q-5 1 -7 -2.500z" fill={TAN} /><path d="M6 -8.5 q.3 -6.5 6.5 -6.5 q1.5 0 2.6 .6 q-5 .4 -6 6z" fill={COAT} />
        <path d="M16 -9.5 l5.5 -.3 q1.3 2.9 -1.5 4.1 h-6 q0 -2.5 2 -3.800z" fill={WHITE} /><circle cx="21.2" cy="-9.2" r="1.6" fill={INK} /><circle cx="15.2" cy="-11.5" r="1.2" fill={INK} />
        <path d="M9.5 -14 q-5 1 -4.5 8.5 q.8 4.5 3.6 2.2 q2.8 -3 2.4 -8.700z" fill={EAR} transform={`rotate(${step * 12} 9 -13)`} />
      </g>
    </g>
    <title>Zion</title>
  </g>;
}
