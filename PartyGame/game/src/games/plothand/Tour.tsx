// The opening tour: the real phone controller, running on a sample phone, with one part lit at a time.
import { useLayoutEffect, useRef, useState } from 'react';
import type { TourSpot, TourStep } from '../../../shared/plothand-tour';
import type { Snapshot } from '../../../shared/types';
import { serverNow } from '../../net';
import { PlotHandPhone } from './Phone';

const WIDTH = 390,
  HEIGHT = 780;
/** What each step points at, in the phone's own markup. */
const FIND: Record<TourSpot, string> = { story: '.ph-story', cards: '.ph-tiles', free: '.ph-free', plot: '.ph-tiles .custom', line: '.ph-line', turn: '.ph-clock', puzzles: '.ph-mini', vote: '.phone-task' };
const MODE_LABEL: Record<string, string> = { teams: 'Team stories', rotate: 'Pass-along stories', owners: 'Secret owners' };

/** Steps where the sample line has been written. */
const LATER: TourSpot[] = ['line', 'plot', 'turn', 'puzzles'];

function sample(at: TourSpot, mode: string, plotUses: number, turnCards: number) {
  const hand = [['spoon', 'n'], ['thunder', 'n'], ['steal', 'v'], ['wobble', 'v'], ['juggle', 'v'], ['pirate', 'n'], ['sticky', 'a'], ['enormous', 'a'], ['gently', 'r'], ['lighthouse', 'n']].map(([word, pos]) => ({ word, pos }));
  const title = 'Story 2';
  if (at === 'vote')
    return mode === 'free'
      ? { phase: 'read', reading: true, title, text: 'The keeper packed a basket of soup. Then the gulls gently stole the enormous spoon.' }
      : { phase: 'vote', kind: 'sentences', stories: [{ id: 'a', title: 'The keeper packed a basket of soup…' }, { id: 'b', title: 'Grandma flew to the moon with a…' }, { id: 'c', title: 'Somebody ate the trophy, and the…' }], sentences: [{ id: '1', text: 'Then the gulls gently stole the enormous spoon.' }, { id: '2', text: 'Grandma juggled the moon.' }] };
  const later = LATER.includes(at);
  return {
    phase: 'write',
    mode: mode === 'teams' ? 'teams' : 'rotate',
    title,
    turn: 3,
    turns: 8,
    turnCards,
    myTurn: at !== 'puzzles',
    turnEnds: serverNow() + 24_000,
    turnMs: 30_000,
    submitted: at === 'puzzles' && mode !== 'teams',
    text: 'The keeper packed a basket of soup. Then the gulls',
    previous: 'The keeper packed a basket of soup.',
    current: 'Then the gulls',
    hand,
    custom: 'kazoo',
    customLeft: plotUses || null,
    demo: later ? (turnCards > 1 ? ['stole', 'the', 'spoon', '.'] : ['stole', 'them', '.']) : [],
    randomAt: 0,
    offers: [{ slot: 0, pos: 'n', label: 'Unscramble' }, { slot: 1, pos: 'v', label: 'Quick sum' }, { slot: 2, pos: 'a', pick: true, label: 'Memory' }],
  };
}

export function Tour({ snap, v }: { snap: Snapshot; v: { mode: string; free: boolean; tour: TourStep[]; tourAt: number; plotUses: number; turnCards: number } }) {
  const steps = v.tour ?? [];
  const step = Math.min(steps.length - 1, v.tourAt ?? 0);
  const at = steps[step]?.at ?? 'story';
  const page = useRef<HTMLDivElement>(null);
  const [ring, setRing] = useState<{ x: number; y: number; w: number; h: number; shift: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const fit = () => setZoom(Math.min(1.4, (window.innerHeight * 0.7) / HEIGHT));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  // Measure the lit part in the phone's own pixels, then slide the page so it sits mid-screen.
  useLayoutEffect(() => {
    const el = page.current;
    if (!el) return;
    el.setAttribute('inert', '');
    const measure = () => {
      const target = el.querySelector(FIND[at]);
      if (!target) return;
      const a = el.getBoundingClientRect(), b = target.getBoundingClientRect();
      const k = a.width / WIDTH;
      const y = (b.top - a.top) / k, h = b.height / k;
      const shift = Math.max(0, Math.min(el.offsetHeight - HEIGHT, y + Math.min(h, 520) / 2 - HEIGHT / 2));
      setRing({ x: (b.left - a.left) / k - 6, y: y - 6, w: b.width / k + 12, h: h + 12, shift });
    };
    measure();
    const later = setTimeout(measure, 400);
    return () => clearTimeout(later);
  }, [at, zoom]);
  const me = snap.players[0] ?? { id: 'demo', name: 'You', color: '#f2b84b', avatar: '🦊', score: 0, connected: true, inGame: true, vip: false };
  const fake = { ...snap, role: 'player', you: me } as Snapshot;
  return (
    <div className="ph-tour">
      <div className="ph-device" style={{ width: WIDTH * zoom, height: HEIGHT * zoom }} aria-hidden>
        <div className="ph-device-page phone game-plothand" ref={page} style={{ width: WIDTH, transform: `scale(${zoom}) translateY(${-(ring?.shift ?? 0)}px)` }}>
          <main className="phone-main">
            <PlotHandPhone key={LATER.includes(at) ? 'late' : at === 'vote' ? 'vote' : 'early'} snap={fake} view={sample(at, v.free ? 'free' : v.mode, v.plotUses, v.turnCards)} />
          </main>
          {ring && <i className="ph-ring" style={{ left: ring.x, top: ring.y, width: ring.w, height: ring.h }} />}
        </div>
      </div>
      <div className="ph-tour-side">
        <h1 className="screen-title ph-logo">Plotpourri</h1>
        <p className="screen-sub">{v.free ? 'Free play' : MODE_LABEL[v.mode]}</p>
        <p key={step} className="ph-tour-caption">{steps[step]?.text}</p>
        <div className="ph-tour-dots">
          {steps.map((_, i) => (
            <i key={i} className={i === step ? 'on' : i < step ? 'done' : ''} />
          ))}
        </div>
      </div>
    </div>
  );
}
