// Simple SVG suspect portrait built from four traits: hair colour, eyewear, shirt and headwear.
// Original artwork, drawn with basic shapes so it stays readable at thumbnail size on a TV.

import { Mugshot } from '../../ui/LineupStage';

export type Traits = { hair: string; eyes: string; top: string; hat: string };

const HAIR: Record<string, string> = { black: '#23201f', blonde: '#ecc75a', red: '#c4462b', brown: '#7a4a26', gray: '#a9b2bd', purple: '#923ed9' };
const TOP: Record<string, string> = { red: '#d8343a', blue: '#2f6fd6', green: '#2f9e4f', yellow: '#f2c230', striped: '#f7f5ee', star: '#f7f5ee' };
const SKIN = '#e9b98f';

/** The same person for the 3D models. */
export const traitPerson = (t: Traits) => ({ skin: SKIN, hair: HAIR[t.hair] ?? '#555', shirt: TOP[t.top] ?? '#777', pattern: t.top === 'striped' || t.top === 'star' ? (t.top as 'striped' | 'star') : undefined, wear: { eyes: t.eyes, hat: t.hat } });

export function SuspectPortrait(p: { traits: Traits; size?: number; className?: string }) {
  return <Mugshot suspect={traitPerson(p.traits)} size={(p.size ?? 96) * 1.15} flat={<FlatPortrait {...p} />} />;
}
function FlatPortrait({ traits, size = 96, className = '' }: { traits: Traits; size?: number; className?: string }) {
  const hair = HAIR[traits.hair] ?? '#555';
  const top = TOP[traits.top] ?? '#777';
  return (
    <svg className={`sw-portrait ${className}`} viewBox="0 0 100 110" width={size} height={size * 1.1} role="img" aria-label={describe(traits)}>
      {/* shirt */}
      <path d="M14 110 Q16 80 50 78 Q84 80 86 110 Z" fill={top} />
      {traits.top === 'striped' && <path d="M26 90 H74 L79 96 H21 Z M17 102 H83 L85 108 H15 Z" fill="#22252b" />}
      {traits.top === 'star' && <path d="M50 90 L53 96 L60 97 L55 102 L56 109 L50 106 L44 109 L45 102 L40 97 L47 96 Z" fill="#a62354" />}
      <path d="M42 79 L50 90 L58 79 Z" fill={SKIN} />
      {/* hair (back) */}
      {traits.hat !== 'tophat' && <ellipse cx="50" cy="48" rx="27" ry="27" fill={hair} />}
      {traits.hat === 'tophat' && <ellipse cx="50" cy="52" rx="26" ry="22" fill={hair} />}
      {/* neck + face */}
      <rect x="43" y="66" width="14" height="14" fill={SKIN} />
      <circle cx="50" cy="50" r="21" fill={SKIN} />
      {/* fringe */}
      {traits.hat === 'none' && <path d="M29 46 Q34 24 50 25 Q66 24 71 46 Q62 34 50 36 Q40 33 29 46 Z" fill={hair} />}
      {/* eyes + eyewear */}
      <Eyes kind={traits.eyes} />
      <path d="M43 61 Q50 66 57 61" stroke="#7a4a32" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* headwear */}
      <Hat kind={traits.hat} hair={hair} />
    </svg>
  );
}

function Eyes({ kind }: { kind: string }) {
  const dots = (
    <>
      <circle cx="42" cy="50" r="2.6" fill="#2a2a2a" />
      <circle cx="58" cy="50" r="2.6" fill="#2a2a2a" />
    </>
  );
  switch (kind) {
    case 'glasses':
      return (
        <g>
          {dots}
          <g stroke="#2a2a2a" strokeWidth="2.2" fill="rgba(255,255,255,.25)">
            <circle cx="42" cy="50" r="7" />
            <circle cx="58" cy="50" r="7" />
          </g>
          <path d="M49 50 L51 50 M29 48 L35 50 M65 50 L71 48" stroke="#2a2a2a" strokeWidth="2.2" />
        </g>
      );
    case 'shades':
      return (
        <g fill="#111">
          <rect x="33" y="45" width="15" height="9" rx="3" />
          <rect x="52" y="45" width="15" height="9" rx="3" />
          <path d="M48 48 L52 48 M29 47 L33 48 M67 48 L71 47" stroke="#111" strokeWidth="2.4" />
        </g>
      );
    case 'monocle':
      return (
        <g>
          {dots}
          <circle cx="58" cy="50" r="7" stroke="#c9a227" strokeWidth="2.4" fill="rgba(255,255,255,.3)" />
          <path d="M64 54 Q70 66 64 78" stroke="#c9a227" strokeWidth="1.4" fill="none" strokeDasharray="2 2" />
        </g>
      );
    case 'goggles':
      return (
        <g>
          <path d="M28 49 H72" stroke="#2a2a2a" strokeWidth="4" />
          <path d="M31 43 H69 L68 52 Q64 60 51 55 Q36 60 32 52 Z" fill="#ea941b" stroke="#432814" strokeWidth="2.5" />
          <path d="M38 50 L43 46 M54 50 L59 46" stroke="#ffe6ac" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'patch':
      return (
        <g>
          {dots}
          <path d="M30 43 L70 55" stroke="#242326" strokeWidth="2.5" />
          <path d="M33 44 H49 V52 Q48 57 41 57 Q34 57 33 52 Z" fill="#242326" />
        </g>
      );
    default:
      return dots;
  }
}

function Hat({ kind, hair }: { kind: string; hair: string }) {
  switch (kind) {
    case 'cap':
      return (
        <g>
          <path d="M28 40 Q30 20 50 20 Q70 20 72 40 Z" fill="#7a4fb0" />
          <path d="M66 38 Q82 37 88 42 L70 42 Z" fill="#5e3a8c" />
          <circle cx="50" cy="21" r="2.2" fill="#5e3a8c" />
          <path d="M29 46 Q30 41 36 40 L34 47 Z M71 46 Q70 41 64 40 L66 47 Z" fill={hair} />
        </g>
      );
    case 'tophat':
      return (
        <g>
          <rect x="35" y="2" width="30" height="30" rx="2" fill="#1d1d22" />
          <rect x="35" y="24" width="30" height="5" fill="#b0283a" />
          <rect x="25" y="30" width="50" height="6" rx="3" fill="#1d1d22" />
        </g>
      );
    case 'beanie':
      return (
        <g>
          <path d="M27 42 Q27 16 50 16 Q73 16 73 42 Z" fill="#2c8c8c" />
          <rect x="26" y="36" width="48" height="8" rx="3" fill="#226e6e" />
          <path d="M34 24 L66 24 M31 30 L69 30" stroke="#3aa6a6" strokeWidth="2" />
          <circle cx="50" cy="13" r="5" fill="#e8e3d3" />
        </g>
      );
    case 'sunhat':
      return (
        <g>
          <path d="M32 36 Q33 22 50 22 Q65 22 68 36 Z" fill="#e3ac56" stroke="#a9742c" strokeWidth="2" />
          <path d="M32 33 H68" stroke="#4f6133" strokeWidth="4" />
          <ellipse cx="50" cy="39" rx="35" ry="5" fill="#efbb73" stroke="#a9742c" strokeWidth="2" />
        </g>
      );
    case 'partyhat':
      return (
        <g>
          <path d="M31 38 L50 5 L69 38 Z" fill="#ee4a81" stroke="#94234f" strokeWidth="2" />
          <path d="M38 27 H62 M34 34 H66" stroke="#fff0aa" strokeWidth="3" />
          <circle cx="50" cy="5" r="4.5" fill="#fff0aa" />
        </g>
      );
    default:
      return null;
  }
}

const EYES_L: Record<string, string> = { none: 'no eyewear', glasses: 'round glasses', shades: 'sunglasses', monocle: 'a monocle', goggles: 'ski goggles', patch: 'an eye patch' };
const TOP_L: Record<string, string> = { striped: 'a black-and-white striped shirt', star: 'a white shirt with a star' };
const HAT_L: Record<string, string> = { none: 'no hat', cap: 'a baseball cap', tophat: 'a top hat', beanie: 'a beanie', sunhat: 'a wide sun hat', partyhat: 'a cone party hat' };

export function describe(t: Traits) {
  return `${t.hair} hair, ${EYES_L[t.eyes]}, ${TOP_L[t.top] ?? `a plain ${t.top} shirt`}, ${HAT_L[t.hat]}`;
}
