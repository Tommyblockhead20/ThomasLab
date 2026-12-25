// The 3D police lineup, and 3D mugshots. Both quietly give way to the flat version without 3D or on Classic graphics.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PlayerInfo } from '../../shared/types';
import { playSfx } from '../audio';
import { useClassic } from './graphics';
import type { Mood } from './character-models';
import type { Lineup, LineupLook, Standing } from './three/lineup';
import type { Person } from './three/suspects';

interface Kit { lineup: typeof import('./three/lineup'); suspects: typeof import('./three/suspects'); models: typeof import('./character-models') }
let kit: Kit | null = null, asked: Promise<Kit | null> | null = null;
const load = () => (asked ??= Promise.all([import('./three/lineup'), import('./three/suspects'), import('./character-models')])
  .then(([lineup, suspects, models]) => (kit = { lineup, suspects, models }))
  .catch((e) => (console.warn('The 3D lineup is unavailable.', e), null)));
/** The 3D pieces once they are here, or null: still loading, no WebGL, or Classic graphics. */
function useKit() {
  const classic = useClassic(), [, again] = useState(0);
  useEffect(() => { let on = true; if (!classic && !kit) void load().then(() => on && again((n) => n + 1)); return () => void (on = false); }, [classic]);
  return classic ? null : kit;
}

/** Someone in the row: a made-up suspect, or one of the players as their own character. */
export interface InRow { id: string; suspect?: Omit<Person, 'hair' | 'skin' | 'shirt'> & Partial<Person> & { name?: string }; player?: PlayerInfo; state?: Standing['state']; mood?: Mood }
const person = (k: Kit, s: NonNullable<InRow['suspect']>): Person => ({ ...k.suspects.faceOf(s.name ?? ''), ...s });

export function LineupStage({ row, look, height, flat = null, children }: { row: InRow[]; look: LineupLook; height: string; flat?: ReactNode; /** Laid over the stage. */ children?: ReactNode }) {
  const k = useKit(), host = useRef<HTMLDivElement>(null), stage = useRef<Lineup | null>(null), live = useRef(row), [failed, setFailed] = useState(false);
  live.current = row;
  const people = (kk: Kit): Standing[] => live.current.map((r) => ({
    id: r.id, state: r.state, mood: r.mood,
    key: r.player ? `${r.player.avatar}|${r.player.color}|${(r.player.look ?? []).join()}` : JSON.stringify(r.suspect),
    build: () => (r.player ? kk.models.buildCharacter(r.player) : kk.suspects.buildSuspect(person(kk, r.suspect!))),
  }));
  useEffect(() => {
    if (!k || !host.current) return;
    let raf = 0, last = performance.now(), said = 0;
    try {
      stage.current = new k.lineup.Lineup(host.current, look);
      stage.current.set(people(k));
    } catch (e) { console.warn('The 3D lineup could not start.', e); setFailed(true); return; }
    const tick = (now: number) => {
      const s = stage.current;
      if (!s) return;
      raf = requestAnimationFrame(tick);
      s.draw(Math.min(0.1, (now - last) / 1000), document.documentElement.classList.contains('calm'));
      last = now;
      if (s.settled < 0) said = 0;
      if (s.settled >= 0 && said < 1) { said = 1; playSfx('sting'); }
      if (look.cage && s.settled >= 1 && said < 2) { said = 2; playSfx('crash'); }
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); stage.current?.dispose(); stage.current = null; };
  }, [k]);
  const key = JSON.stringify(row.map((r) => [r.id, r.state, r.mood, r.suspect, r.player?.avatar, r.player?.color, r.player?.look]));
  useEffect(() => { if (k) stage.current?.set(people(k)); }, [key]);
  if (!k || failed) return <>{flat}</>;
  return <div className="lineup-stage" style={{ height }} ref={host}>{children}</div>;
}

/** A suspect's face as a picture, or `flat` until (or unless) 3D is there. */
export function Mugshot({ suspect, size, flat }: { suspect: NonNullable<InRow['suspect']>; size: number; flat: ReactNode }) {
  const k = useKit(), [url, setUrl] = useState<string | null>(null), key = JSON.stringify(suspect);
  useEffect(() => {
    if (!k) return setUrl(null);
    try { setUrl(k.lineup.mugshot(key, () => k.suspects.buildSuspect(person(k, suspect)))); } catch { setUrl(null); }
  }, [k, key]);
  return url ? <img className="mugshot" src={url} width={size} height={size} alt="" draggable={false} /> : <>{flat}</>;
}

/** Players in a lineup as their own characters, with something under each. `guilty`: who the spotlight picks out. */
export function PlayerLineup({ players, guilty = [], look, height = '34vh', moodOf, label, flat }: { players: PlayerInfo[]; guilty?: string[]; look: LineupLook; height?: string; moodOf?: (p: PlayerInfo) => Mood; label?: (p: PlayerInfo) => ReactNode; flat: ReactNode }) {
  if (!useKit()) return <>{flat}</>;
  return (
    <div className="lineup-players">
      <LineupStage look={look} height={height} flat={flat} row={players.map((p) => ({ id: p.id, player: p, state: guilty.includes(p.id) ? 'guilty' : 'in', mood: moodOf?.(p) }))} />
      <div className="lineup-labels" style={{ gridTemplateColumns: `repeat(${players.length}, minmax(0, 1fr))` }}>
        {players.map((p) => <div key={p.id}><div className="avatar-name" style={{ '--pc': p.color } as React.CSSProperties}>{p.name}</div>{label?.(p)}</div>)}
      </div>
    </div>
  );
}
/** Whether the 3D lineup will be drawn, for screens that lay themselves out differently around it. */
export const useLineup3D = () => !!useKit();
/** True once the spotlight has had time to find whoever it is after. `on`: a reveal is running. Without 3D it is a plain drum roll. */
export function useFound(on: boolean, wait = 1900) {
  const [found, setFound] = useState(false);
  useEffect(() => {
    if (!on) return setFound(false);
    const t = setTimeout(() => setFound(true), wait);
    return () => clearTimeout(t);
  }, [on, wait]);
  return found;
}
