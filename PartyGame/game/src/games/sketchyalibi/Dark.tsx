// The parts of Sketchy Alibi that move: easels while people draw, a flashlight that finds each alibi after the lights go out, the light that
// hunts over the places while the murderer guesses and stops on the one they said, and the box the secret votes drop into.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { PlayerInfo } from '../../../shared/types';

import { playSfx } from '../../audio';
import './dark.css';

const calm = () => document.documentElement.classList.contains('calm');

const SCRIBBLES = [
  'M20 58 Q32 24 44 52 T66 44 T94 56 M34 66 H88', 'M30 62 V36 L60 22 L90 36 V62 Z M52 62 V46 H68 V62', 'M60 24 a19 19 0 1 0 .1 0 M52 40 v4 M68 40 v4 M50 52 q10 8 20 0',
  'M24 64 L46 32 L62 52 L76 38 L96 64 Z M84 26 a5 5 0 1 0 .1 0', 'M38 64 q-10 -30 22 -34 q34 4 22 34 M46 44 h28 M60 30 v34',
];
/** A frame for everyone who is drawing. The curtain closes on it once they hand theirs in. */
export function Easels({ players, done }: { players: PlayerInfo[]; done: string[] }) {
  return (
    <div className="sa-easels" style={{ '--n': players.length } as React.CSSProperties} aria-hidden>
      {players.map((p, i) => (
        <div key={p.id} className={`sa-easel ${done.includes(p.id) ? 'done' : ''}`} style={{ '--i': i, '--pc': p.color } as React.CSSProperties}>
          <svg viewBox="0 0 120 112">
            <path d="M34 84 L22 110 M86 84 L98 110 M60 84 V106" stroke="#5a3718" strokeWidth="5" strokeLinecap="round" />
            <rect x="8" y="6" width="104" height="80" rx="2" fill="#b98324" /><rect x="8" y="6" width="104" height="80" rx="2" fill="none" stroke="#f6d58a" strokeWidth="2" /><rect x="15" y="13" width="90" height="66" fill="#fffdf6" />
            <path className="ink" d={SCRIBBLES[i % SCRIBBLES.length]} pathLength="100" fill="none" stroke="#2a1a22" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
            <g className="pen"><path d="M70 60 l22 -26 l7 6 l-22 26 l-9 3z" fill="#f2b33d" stroke="#2a1a22" strokeWidth="1.6" strokeLinejoin="round" /><path d="M92 34 l5 -6 l7 6 l-5 6z" fill="#e8788a" stroke="#2a1a22" strokeWidth="1.6" strokeLinejoin="round" /></g>
            <g className="drape"><path className="l" d="M14 12 H61 V80 Q50 76 38 80 T14 80 Z" fill="#8e1f3a" /><path className="r" d="M106 12 H59 V80 Q70 76 82 80 T106 80 Z" fill="#8e1f3a" /></g>
            <path className="tick" d="M46 46 l11 12 l20 -24" fill="none" stroke="#ffe2a0" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      ))}
    </div>
  );
}

/** The lights are out. A beam finds everything marked data-lit in turn, and then they come back on. */
export function Flashlight({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), shade = useRef<HTMLDivElement>(null), [stage, setStage] = useState<'dark' | 'flicker' | 'lit'>(() => (calm() ? 'lit' : 'dark'));
  useEffect(() => {
    if (stage === 'lit') return;
    if (stage === 'flicker') { const t = setTimeout(() => setStage('lit'), 900); return () => clearTimeout(t); }
    const stops = [...(box.current?.querySelectorAll<HTMLElement>('[data-lit]') ?? [])], each = Math.min(1150, 6000 / Math.max(1, stops.length)), t0 = performance.now();
    let raf = 0, last = t0, x = innerWidth * 0.5, y = innerHeight * 0.95, at = -1;
    playSfx('buzz');
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000), k = Math.floor((now - t0 - 800) / each);
      last = now;
      if (k >= stops.length) return setStage('flicker');
      if (k > at) { at = k; playSfx('tick'); }
      const r = stops[Math.max(0, k)]?.getBoundingClientRect();
      if (r && now - t0 > 500) { x += (r.left + r.width / 2 - x) * Math.min(1, dt * 8); y += (r.top + r.height * 0.42 - y) * Math.min(1, dt * 8); }
      const el = shade.current;
      if (el && r) {
        el.style.setProperty('--x', `${(x + Math.sin(now / 310) * 7).toFixed(1)}px`);
        el.style.setProperty('--y', `${(y + Math.cos(now / 370) * 6).toFixed(1)}px`);
        el.style.setProperty('--r', `${Math.max(150, r.width * 0.72).toFixed(0)}px`);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stage]);
  return <><div ref={box}>{children}</div>{stage !== 'lit' && createPortal(<div ref={shade} className={`sa-shade ${stage}`} aria-hidden />, document.body)}</>;
}

/**
 * The places it could have been, with a light wandering over them. `guess` is what they said (null: nothing) once it is out; `truth` is where
 * it really was. The light lands, then the answer.
 */
export function GuessHunt({ places, guess, truth, title }: { places: { key: string; name: string }[]; guess?: string | null; truth?: string; title: ReactNode }) {
  const out = guess !== undefined, [at, setAt] = useState(() => Math.floor(Math.random() * places.length)), [step, setStep] = useState(0);
  const grid = useRef<HTMLDivElement>(null), beam = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (out || calm()) return;
    const t = setInterval(() => setAt((a) => (a + 1 + Math.floor(Math.random() * (places.length - 1))) % places.length), 950);
    return () => clearInterval(t);
  }, [out, places.length]);
  useEffect(() => {
    if (!out) return;
    const home = places.findIndex((p) => p.key === guess), n = places.length;
    // A few quick looks elsewhere first.
    const hops = calm() ? [] : [0, 260, 540, 860];
    const timers = hops.map((ms, i) => setTimeout(() => { setAt((home < 0 ? i * 2 + 1 : home + (hops.length - i) * 2 + 1) % n); playSfx('tick'); }, ms));
    timers.push(setTimeout(() => { setAt(home); setStep(1); playSfx('sting'); }, calm() ? 0 : 1250));
    timers.push(setTimeout(() => { setStep(2); playSfx(guess === truth ? 'lose' : 'correct'); }, calm() ? 0 : 2150));
    return () => timers.forEach(clearTimeout);
  }, [out]);
  useEffect(() => {
    const el = grid.current?.children[at] as HTMLElement | undefined, b = beam.current;
    if (!b) return;
    b.style.opacity = el ? '1' : '0';
    if (el) { const p = b.parentElement!; b.style.left = `${el.offsetLeft + el.offsetWidth / 2 - p.offsetLeft}px`; b.style.top = `${el.offsetTop + el.offsetHeight / 2 - p.offsetTop}px`; b.style.width = `${el.offsetWidth * 1.35}px`; }
  }, [at, step]);
  return (
    <div className="sa-hunt">
      {title}
      <div className={`sa-places ${out ? 'out' : ''} step${step}`} ref={grid} data-loose style={{ '--cols': places.length <= 4 ? 2 : places.length <= 9 ? 3 : 4 } as React.CSSProperties}>
        {places.map((p, i) => (
          <div key={p.key} className={`sa-place ${i === at ? 'lit' : ''} ${step >= 2 && p.key === truth ? 'true' : ''} ${step >= 2 && p.key === guess && guess !== truth ? 'wrong' : ''}`}><span>{p.name}</span></div>
        ))}
        <div className="sa-beams"><div className="sa-beam" ref={beam} /></div>
      </div>
    </div>
  );
}

/** Each secret vote flies from its voter's card (data-voter) into the box. */
export function BallotBox({ done }: { done: string[] }) {
  const box = useRef<HTMLDivElement>(null), had = useRef(new Set(done)), [fly, setFly] = useState<{ id: string; x: number; y: number }[]>([]), [shake, setShake] = useState(0);
  const key = done.join();
  useEffect(() => {
    const fresh = done.filter((id) => !had.current.has(id));
    fresh.forEach((id) => had.current.add(id));
    if (!fresh.length || !box.current || calm()) return;
    const b = box.current.getBoundingClientRect(), scale = b.width / (box.current.offsetWidth || 1);
    const from = fresh.map((id) => { const r = document.querySelector(`[data-voter="${CSS.escape(id)}"]`)?.getBoundingClientRect(); return { id, x: r ? (r.left + r.width / 2 - b.left - b.width / 2) / scale : 0, y: r ? (r.top + 20 - b.top) / scale : -200 }; });
    setFly((f) => [...f, ...from]);
    const t = [setTimeout(() => { setShake((n) => n + 1); playSfx('pop'); }, 850), setTimeout(() => setFly((f) => f.filter((x) => !fresh.includes(x.id))), 1100)];
    return () => t.forEach(clearTimeout);
  }, [key]);
  return (
    <div className="sa-ballots" ref={box} aria-hidden>
      {fly.map((f) => <i key={f.id} className="sa-ballot" style={{ '--x': `${f.x}px`, '--y': `${f.y}px` } as React.CSSProperties} />)}
      <svg key={shake} className={shake ? 'thud' : ''} viewBox="0 0 150 120">
        <path d="M10 34 L28 14 H122 L140 34 Z" fill="#7a4a1c" /><rect x="10" y="34" width="130" height="82" rx="4" fill="#9a622a" /><rect x="10" y="34" width="130" height="82" rx="4" fill="none" stroke="#f6c667" strokeWidth="4" />
        <rect x="46" y="21" width="58" height="7" rx="3.5" fill="#24110a" /><path d="M75 58 l6 13 l14 2 l-10 10 l3 14 l-13 -7 l-13 7 l3 -14 l-10 -10 l14 -2z" fill="#f6c667" />
      </svg>
    </div>
  );
}
