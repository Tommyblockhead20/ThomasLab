// The evidence going round the table: one folder per player, sliding along to the next person at every step. While somebody is at work there is a
// drawing or a few lines appearing on the page; when they hand it in, the folder closes and gets its stamp.
import { useEffect, useState } from 'react';
import type { PlayerInfo } from '../../../shared/types';
import { playSfx } from '../../audio';
import './folders.css';

const DOODLES = ['M30 74 Q42 40 56 66 T84 58 M40 82 H80', 'M34 78 V52 L58 38 L82 52 V78 Z M52 78 V62 H66 V78', 'M58 40 a18 18 0 1 0 .1 0 M46 78 q12 8 26 0', 'M32 80 L52 46 L66 66 L76 54 L88 80 Z'];

export function Folders({ players, done, stage, writing }: { players: PlayerInfo[]; done: string[]; stage: number; /** Words rather than a drawing. */ writing: boolean }) {
  const n = players.length;
  // Turns up where it was last time, then moves on by one.
  const [at, setAt] = useState(Math.max(0, stage - 1));
  useEffect(() => {
    if (at === stage) return;
    const t = setTimeout(() => { setAt(stage); playSfx('whoosh'); }, 450);
    return () => clearTimeout(t);
  }, [stage]);
  return (
    <div className="cc-folders" style={{ '--n': n } as React.CSSProperties} aria-hidden>
      {players.map((p, i) => {
        const seat = (i + at) % n, holder = players[seat], shut = at === stage && done.includes(holder.id), wrapped = at > 0 && seat < at % n && seat === 0;
        return (
          <div key={p.id} className={`cc-folder ${shut ? 'shut' : ''} ${wrapped ? 'wrap' : ''}`} style={{ '--seat': seat, '--i': i, '--pc': holder.color } as React.CSSProperties}>
            <svg viewBox="0 0 120 104">
              <path d="M8 18 q0 -8 8 -8 h30 l8 9 h50 q8 0 8 8 v66 q0 8 -8 8 h-88 q-8 0 -8 -8z" fill="#b98a45" />
              <g className="page"><path d="M20 22 h80 v70 h-80z" fill="#fffdf4" />
                {writing ? [38, 50, 62, 74].map((y, k) => <path key={y} className="words" style={{ animationDelay: `${k * 0.55 - i * 0.31}s` }} d={`M30 ${y} H${[88, 80, 90, 62][k]}`} pathLength="100" stroke="#3a3a46" strokeWidth="4" strokeLinecap="round" />)
                  : <path className="ink" d={DOODLES[i % DOODLES.length]} pathLength="100" fill="none" stroke="#2a2a35" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
              </g>
              <path className="cover" d="M8 34 q0 -6 8 -6 h88 q8 0 8 6 v59 q0 8 -8 8 h-88 q-8 0 -8 -8z" fill="#e0b063" />
              <g className="seal"><circle cx="60" cy="65" r="19" fill="none" stroke="#b3202c" strokeWidth="5" /><path d="M50 65 l8 9 l14 -18" fill="none" stroke="#b3202c" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></g>
              <rect className="tab" x="14" y="8" width="26" height="9" rx="3" />
            </svg>
          </div>
        );
      })}
    </div>
  );
}
