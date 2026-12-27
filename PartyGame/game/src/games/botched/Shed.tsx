// A robot being worked on, for the TV: under a sheet, because nobody gets to see it yet. Sparks fly while its builder is busy. Once they are
// done it rolls into the light, still covered, with its headlights on.
import { useEffect, useRef } from 'react';
import { playSfx } from '../../audio';

/** What is under there: only a rough idea, and not a true one. */
const SHAPES = [
  'M34 84 Q30 52 48 46 Q58 26 84 30 Q112 24 128 44 Q152 48 148 84 q-9 7 -19 0 t-19 0 t-19 0 t-19 0 t-19 0 t-19 0 z',
  'M34 84 Q32 60 52 58 L62 58 Q66 20 96 22 Q124 22 126 52 Q150 58 148 84 q-9 7 -19 0 t-19 0 t-19 0 t-19 0 t-19 0 t-19 0 z',
  'M34 84 Q30 60 56 54 Q70 46 92 48 L108 24 L122 30 L124 52 Q152 58 148 84 q-9 7 -19 0 t-19 0 t-19 0 t-19 0 t-19 0 t-19 0 z',
  'M34 84 Q28 44 60 40 Q92 34 124 42 Q154 50 148 84 q-9 7 -19 0 t-19 0 t-19 0 t-19 0 t-19 0 t-19 0 z',
];
const SPARKS = [[-26, -20], [-8, -32], [14, -28], [28, -12], [-32, -4], [22, -34], [2, -22]];

export function Shed({ ready, color, n }: { ready: boolean; color: string; n: number }) {
  const was = useRef(ready);
  useEffect(() => { if (ready && !was.current) playSfx('whoosh'); was.current = ready; }, [ready]);
  return (
    <svg className={`bt-shed ${ready ? 'ready' : ''}`} viewBox="0 0 180 112" preserveAspectRatio="xMidYMax meet" style={{ '--i': n, '--pc': color } as React.CSSProperties} aria-hidden>
      <path className="beam" d="M84 -70 H96 L160 104 H20 Z" />
      <path d="M4 104 H176" stroke="#5d7a7d" strokeWidth="3" strokeLinecap="round" /><path d="M14 104 V110 M166 104 V110" stroke="#5d7a7d" strokeWidth="4" strokeLinecap="round" />
      <g className="rig">
        <g className="wheels">{[58, 124].map((x) => <g key={x} transform={`translate(${x} 92)`}><g className="wheel"><circle r="11.5" fill="#171c22" /><circle r="5" fill="#8fa3a8" /><path d="M0 -10 V10 M-10 0 H10" stroke="#59686d" strokeWidth="2.5" /></g></g>)}</g>
        <path className="sheet" d={SHAPES[n % SHAPES.length]} /><path className="folds" d="M60 82 Q62 62 72 50 M92 84 Q92 60 96 44 M120 82 Q120 66 112 54" />
        <g className="lamps"><ellipse cx="136" cy="70" rx="6" ry="7" /><path d="M140 66 L178 52 V92 L140 76 Z" /></g>
      </g>
      <g className="work" transform="translate(44 74)">
        <g className="arm"><path d="M-30 14 L-10 2" stroke="#c98b52" strokeWidth="7" strokeLinecap="round" /><path d="M-12 -9 l9 -5 l7 12 l-9 5 z" fill="#aab7bf" stroke="#26313a" strokeWidth="2" strokeLinejoin="round" /></g>
        {SPARKS.map(([x, y], i) => <path key={i} className="spark" style={{ '--x': `${x}px`, '--y': `${y}px`, animationDelay: `${(i * 0.13 + n * 0.21) % 0.9}s` } as React.CSSProperties} d="M-2 0 H2" />)}
        <circle className="flash" r="9" />
      </g>
    </svg>
  );
}
