// Zion, a real beagle who drops in on some games now and then (see narrator-guests.ts): the portrait for the bottom bar, in the style of
// the hosts' ones, and a small one who trots along with the search party in Seektopia.
import type { ReactNode } from 'react';
import type { NarratorId } from '../narrators';
import type { Speaker } from '../narrator-guests';
import { NarratorFace } from './NarratorFace';

const TAN = '#bd6f31', EAR = '#4d2b1c', COAT = '#241b19', WHITE = '#fffaf3', INK = '#17121a', RED = '#cf3540';
/** The same shape on the other side of his nose. */
const Both = ({ children }: { children: ReactNode }) => <>{children}<g transform="translate(100 0) scale(-1 1)">{children}</g></>;

/** From his photos: a copper face between two black bands, long dark ears, white only round the muzzle, a black coat and a star on his collar. */
export function ZionFace({ talking = false }: { talking?: boolean }) {
  return (
    <svg className={`nar-face nar-zion${talking ? ' talking' : ''}`} viewBox="0 0 100 100" aria-hidden>
      <defs>
        <radialGradient id="zf-back" cx=".5" cy=".3" r=".85"><stop offset="0" stopColor="#c9eaf2" /><stop offset="1" stopColor="#4f8fae" /></radialGradient>
        <linearGradient id="zf-ear" x1=".3" y1="0" x2=".5" y2="1"><stop offset="0" stopColor="#8a5130" /><stop offset=".5" stopColor="#5b331f" /><stop offset="1" stopColor="#3b211a" /></linearGradient>
        <linearGradient id="zf-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cf8443" /><stop offset="1" stopColor={TAN} /></linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#zf-back)" />
      <path d="M12 100 C14 84 30 76 50 76 S86 84 88 100z" fill={COAT} /><path d="M33 100 C31 90 34 80 40 74 H60 C66 80 69 90 67 100z" fill={WHITE} />
      <path d="M33.5 80 Q50 90 66.5 80 L67.5 86 Q50 96.5 32.5 86z" fill={RED} /><path d="M33.5 80 Q50 90 66.5 80 L66.8 81.8 Q50 92 33.2 81.8z" fill="#e8636a" opacity=".6" />
      <path d="M50 87.4 l1.9 3.9 l4.3 .6 l-3.1 3 l.7 4.3 l-3.8 -2 l-3.8 2 l.7 -4.3 l-3.1 -3 l4.3 -.6z" fill="#f6c14d" stroke="#a5721d" strokeWidth=".8" strokeLinejoin="round" />
      <g className="sway"><g transform="rotate(-3 50 60)">
        <path d="M50 12 C64 12 73 20 74.5 36 C75.5 50 70 61 63 67 H37 C30 61 24.5 50 25.5 36 C27 20 36 12 50 12z" fill="url(#zf-face)" />
        <path d="M50 12 C55 12 57 14 56.5 18 C55.5 26 53 31 50 35 C47 31 44.5 26 43.5 18 C43 14 45 12 50 12z" fill={EAR} opacity=".13" />
        <Both>
          {/* the black band, from the crown down behind the eye */}
          <path d="M44 12.4 C33 13 26 20 25.3 36 C25 46 28 55 32 61 C30.5 50 30.5 40 33 31 C35 23 39 17 46 13z" fill={COAT} />
          <ellipse cx="39" cy="33" rx="5.5" ry="3.4" fill="#e09a58" opacity=".4" />
        </Both>
        <path d="M50 42 C52.2 42 53 47 55 50.5 C62 52 67.5 57.5 67.5 64 C67.5 72.5 59.5 77.5 50 77.5 S32.5 72.5 32.5 64 C32.5 57.5 38 52 45 50.5 C47 47 47.8 42 50 42z" fill={WHITE} />
        <path d="M34 68 C38 74.5 44 77.5 50 77.5 S62 74.5 66 68 C62 72.5 56 74.5 50 74.5 S38 72.5 34 68z" fill="#e3d8cf" />
        <g className="lids"><Both>
          <path d="M33.8 41.8 C34.3 37.6 37.5 35.6 40.6 35.9 C44.2 36.3 46 39.2 45.5 42.6 C44.9 46.4 42.3 48 39.8 47.8 C36.6 47.5 34.6 45 33.8 41.8z" fill={INK} />
        </Both>
          {/* light from one side, so these don't mirror */}
          {[40, 60].map((x) => <g key={x}><path d={`M${x - 3.7} 43.2 a3.9 3.9 0 0 0 7.4 0 q-3.7 2 -7.4 0z`} fill="#7a4627" /><circle cx={x + 1.5} cy="39.8" r="1.6" fill="#fff" /><circle cx={x - 1.6} cy="43.8" r=".7" fill="#fff" opacity=".7" /></g>)}
        </g>
        <Both>
          <g transform="translate(-1.4 0)"><path d="M31.5 20.5 C20.5 19 13.5 31 11 47 C9 61 10.5 75.5 19 78 C28 80 32.5 68 32.5 55 C32.5 44 35 31 31.5 20.5z" fill="url(#zf-ear)" />
          <path d="M31.5 20.5 C34.5 31 32.5 44 32.5 55 C32.5 60 31.8 65 30.3 69 C30 57 28.5 46 29.5 35 C29.8 29 30.5 24 31.5 20.5z" fill={TAN} opacity=".85" /></g>
          {[[41, 66.5], [38, 64.5], [39, 68.8]].map(([x, y]) => <circle key={y} cx={x} cy={y} r=".65" fill="#b9a99f" />)}
        </Both>
        <g className="rest"><path d="M50 63 V67 M50 67 C48.5 70.5 43.5 70.8 41.5 68 M50 67 C51.5 70.5 56.5 70.8 58.5 68" fill="none" stroke={INK} strokeWidth="1.7" strokeLinecap="round" /></g>
        <g className="mouth"><path d="M42.5 67 Q50 70 57.5 67 C57.5 74 54 77.5 50 77.5 S42.5 74 42.5 67z" fill="#5b1a24" /><path d="M45.5 73 Q50 70 54.5 73 C54 76 52 77.3 50 77.3 S46 76 45.5 73z" fill="#f08a86" /></g>
        <path d="M41.8 56.5 C42 53 46 52 50 52 S58 53 58.2 56.5 C58.3 60.5 53.5 64.5 50 64.5 S41.7 60.5 41.8 56.5z" fill={INK} /><path d="M44.5 55.5 Q48 53.3 52 54.2" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".45" />
      </g></g>
    </svg>
  );
}

/** Whoever is talking, host or guest. */
export const SpeakerFace = ({ who, talking, bare }: { who: Speaker; talking?: boolean; bare?: boolean }) =>
  who === 'zion' ? <ZionFace talking={talking} /> : <NarratorFace who={who as NarratorId} talking={talking} bare={bare} />;

/** On the map, about as tall as a player's counter. `t`: a clock for the legs and tail. Knows nothing the seekers don't. */
export function Hound({ x, y, t, trot, left, size = 1 }: { x: number; y: number; t: number; trot: boolean; left?: boolean; size?: number }) {
  const step = trot ? Math.sin(t * 13) : 0, wag = Math.sin(t * (trot ? 14 : 5)) * 14, sniff = trot ? 0 : Math.max(0, Math.sin(t * 0.9)) * 9;
  /** White socks, brown where they meet the coat. Drawn at twice the size. */
  const leg = (at: number, swing: number, far = false) => {
    const foot = at + swing * 5, sock = far ? '#d6cac0' : WHITE;
    return <><path d={`M${at} 2 Q${at + swing * 0.8} 9 ${foot} 16`} fill="none" stroke={sock} strokeWidth="4.6" strokeLinecap="round" /><path d={`M${foot} 17 h2.2`} stroke={sock} strokeWidth="4.2" strokeLinecap="round" /><path d={`M${at} 1 L${at + swing * 1.2} 6`} stroke={far ? '#8f5224' : TAN} strokeWidth="5.2" strokeLinecap="round" /></>;
  };
  return <g className="sk-moving" style={{ transform: `translate(${x}px,${y}px)` }} pointerEvents="none">
    <ellipse cy="10" rx="12" ry="2.6" fill="#1c2b28" opacity=".45" />
    <g transform={`scale(${(left ? -size : size) * 0.52} ${size * 0.52}) translate(0 ${-Math.abs(step) * 3})`}>
      <g transform={`rotate(${wag} -18 -7)`}><path d="M-18 -7 C-24 -10 -26 -15 -25.5 -21" fill="none" stroke={COAT} strokeWidth="4.6" strokeLinecap="round" /><path d="M-25.4 -20 C-25 -25 -23.5 -28 -21.5 -30.5" fill="none" stroke={WHITE} strokeWidth="4" strokeLinecap="round" /></g>
      {leg(-13, -step, true)}{leg(9, step, true)}
      <path d="M-21 -4 C-21 -11 -16 -14 -9 -13.5 C-2 -13 4 -14 8 -18 L18 -14 C18.5 -5 17 2 11 5 C5 6.5 0 4.5 -6 4.5 C-9 7.5 -21 7 -21 -4z" fill={COAT} />
      <path d="M12 -16 L18.5 -13 C19 -5 17 3 11 5.5 C7 7 3 6 0 5 C7 3 9 -5 12 -16z" fill={WHITE} /><path d="M-20 1 C-17 7 -10 7.5 -6 4.5 C-10 4 -14 2 -16 -1z" fill={TAN} />
      {leg(-10, step)}{leg(12, -step)}
      <g transform={`rotate(${sniff} 12 -14) translate(0 ${sniff * 0.6})`}>
        <path d="M8.5 -17.5 C12 -14 16 -12.5 19.5 -13 L18.8 -9 C14 -8.5 9.5 -11 6.5 -14z" fill={RED} />
        <path d="M9 -25 C9 -33 15 -36 20.5 -35 C26 -34 27.5 -30.5 28.5 -27.5 L37 -25.5 C39 -22 36.5 -17.5 32 -17 C26 -15.5 21 -13.5 16 -14 C11 -14.5 9 -19 9 -25z" fill={TAN} />
        <path d="M9 -25 C9 -33 15 -36 20.5 -35 C16.5 -33.5 14 -29 14 -24 C14 -19 13 -16.5 12 -15.5 C10 -17.5 9 -21 9 -25z" fill={COAT} />
        <path d="M28.5 -27 L37 -25.5 C39 -22 36.5 -17.5 32 -17 C28 -16 25 -15 22 -14.5 C23 -18 25 -22.5 28.5 -27z" fill={WHITE} /><ellipse cx="37" cy="-24.2" rx="2.6" ry="2.3" fill={INK} /><path d="M35.5 -20 C33 -18.8 30.5 -18.6 28.5 -19" fill="none" stroke={INK} strokeWidth="1" strokeLinecap="round" />
        <circle cx="24" cy="-27.5" r="2.1" fill={INK} /><circle cx="24.7" cy="-28.2" r=".7" fill="#fff" />
        <path d="M15.5 -32 C9 -31 6.5 -23 7.5 -16 C8.2 -11 12.5 -10 15 -14 C18 -19 19.5 -26 15.5 -32z" fill={EAR} transform={`rotate(${step * 10} 15 -31)`} />
      </g>
    </g>
    <title>Zion</title>
  </g>;
}
