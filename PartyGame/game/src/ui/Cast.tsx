// Everyone's character along the bottom of the TV during a game: thinking until they've answered, cheering or sulking with
// the scores. They stand behind the screen's own content and step out of sight whenever that content needs the room.
import { useEffect, useRef, useState } from 'react';
import type { GameId, PlayerInfo, Snapshot } from '../../shared/types';
import { currentMood, watchMoods } from './moods';
import type { Mood } from './character-models';
import { PartyStage } from './PartyStage';

/** These fill the whole screen themselves, or have the characters in them already. */
const WITHOUT: GameId[] = ['botched', 'factory', 'kingskill', 'seektopia', 'zoning'];
/** Who has finished this step, when the screen says so. */
const doneIn = (view: any): string[] | null => [view?.done, view?.answered, view?.ready].find((x) => Array.isArray(x)) ?? null;

/** Is there anything to read or look at here? */
function busy(x: number, y: number, main: Element) {
  let el = document.elementFromPoint(x, y);
  if (!el || !main.contains(el)) return false;
  // The row of little portraits says what the cast says: it gives way to them (see .cast in styles.css), not the other way round.
  if (el.closest('.player-row')) return false;
  if (/^(IMG|SVG|CANVAS|BUTTON|INPUT|VIDEO|PATH)$/i.test(el.tagName)) return true;
  for (; el && el !== main; el = el.parentElement) {
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) return true;
    const s = getComputedStyle(el), a = s.backgroundColor.match(/[\d.]+/g);
    if (s.backgroundImage !== 'none' || (a && (a[3] === undefined || +a[3] > 0.12)) || s.boxShadow !== 'none') return true;
  }
  return false;
}

export function Cast({ snap, main }: { snap: Snapshot; main: React.RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLDivElement>(null), [clear, setClear] = useState(false), [there, setThere] = useState(false), [, again] = useState(0);
  useEffect(() => watchMoods(() => again((n) => n + 1)), []);
  const off = WITHOUT.includes(snap.gameId);
  useEffect(() => {
    if (off) return;
    const look = () => {
      const r = ref.current?.getBoundingClientRect(), m = main.current;
      if (!r || !m) return;
      // Already on a stage set higher up the screen.
      const up = !!m.querySelector('[data-cast]');
      setThere(up);
      if (up) return setClear(false);
      let hits = 0;
      // Fine enough to notice one name plate or the last row of a list: big groups fill the screen right down to here.
      for (let i = 0; i < 24 && !hits; i++) for (const v of [0.03, 0.2, 0.4, 0.6, 0.8]) if (busy(r.left + ((i + 0.5) / 24) * r.width, r.top + v * r.height, m)) hits++;
      setClear(!hits);
    };
    const t = setInterval(look, 500);
    return () => clearInterval(t);
  }, [off]);
  if (off) return null;
  const done = doneIn(snap.view), players = snap.players.filter((p) => p.inGame);
  const moodOf = (p: PlayerInfo): Mood => {
    const m = currentMood(p.id);
    return m !== 'idle' ? m : !done ? 'idle' : done.includes(p.id) ? 'clap' : 'think';
  };
  return (
    <div ref={ref} className={`cast ${clear ? '' : 'away'}`} style={{ '--n': players.length } as React.CSSProperties} aria-hidden>
      {!there && <PartyStage mode="cast" flat={null} guests={players.map((p) => ({ p, mood: moodOf(p) }))}
        label={(p) => <div className={`avatar-name ${done?.includes(p.id) ? 'done' : ''}`} style={{ '--pc': p.color } as React.CSSProperties}>{p.name}</div>} />}
    </div>
  );
}
