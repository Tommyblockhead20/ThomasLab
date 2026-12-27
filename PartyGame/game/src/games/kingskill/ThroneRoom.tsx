// The throne room along the top of the King of the Skill screens. Without 3D, or on Classic graphics, `useThrone` says so and
// the screens keep their flat layout.
import { useEffect, useRef, useState } from 'react';
import type { Snapshot } from '../../../shared/types';
import type { Mood } from '../../ui/character-models';
import { playSfx } from '../../audio';
import { useClassic } from '../../ui/graphics';
import { goSimple, runLoop } from '../../ui/health';
import type { Court, ThroneRoom as Room } from './three/throne';

type Kit = typeof import('./three/throne');
let kit: Kit | null = null, asked: Promise<Kit | null> | null = null;
const load = () => (asked ??= import('./three/throne').then((m) => (kit = m)).catch((e) => (console.warn('The 3D throne room is unavailable.', e), null)));
/** Whether the throne room can be drawn. */
export function useThrone() {
  const classic = useClassic(), [, again] = useState(0);
  useEffect(() => { let on = true; if (!classic && !kit) void load().then(() => on && again((n) => n + 1)); return () => void (on = false); }, [classic]);
  return !classic && !!kit;
}

/** Share of the page's height, by what else has to fit. */
const HEIGHT: Record<string, number> = { intro: 38, handoff: 46, pick: 42, question: 31, reveal: 27, retired: 32, jackpot: 44 };

/** Who sits where, and how they all feel about it. */
function courtOf(snap: Snapshot, v: any): Court {
  const o = v.outcome, over = v.phase === 'reveal' || v.phase === 'retired', fell = over && (o?.kind === 'dethroned' || o?.kind === 'don-lose');
  const won = over && !fell, rich = over && (o?.kind === 'retired' || o?.kind === 'don-win');
  const king: string | undefined = v.phase === 'intro' ? undefined : fell ? o?.by : v.solo, mood: Record<string, Mood> = {};
  const players = snap.players.filter((p) => p.inGame);
  for (const { id } of players) {
    const r = v.results?.find((x: any) => x.id === id), right = r && (r.correct ?? r.points > 0);
    mood[id] = v.phase === 'question' ? (v.answered?.includes(id) ? 'clap' : 'think')
      : v.phase === 'handoff' ? (id === king ? 'cheer' : 'clap')
      : v.phase === 'jackpot' ? (id === king ? 'think' : 'shock')
      : v.phase === 'measure' ? 'think'
      : v.phase === 'pick' ? (id === king ? 'think' : 'idle')
      : !over ? 'idle'
      : o?.kind !== 'survived' && !rich && !fell ? (id === king ? 'idle' : 'sad')
      : id === king ? (rich ? 'dance' : 'cheer')
      : id === v.solo ? 'sad' : fell ? (right ? 'cheer' : 'clap') : right ? 'clap' : 'sad';
  }
  const streak = fell ? 0 : (v.streak ?? 0) + (won && !rich && o?.kind === 'survived' ? 1 : 0);
  // How near anybody else came: right as well, and not far behind.
  const mine = v.results?.find((r: any) => r.id === v.solo), near = v.results?.some((r: any) => r.id !== v.solo && (r.correct ?? r.points > 0) && r.ms != null && mine?.ms != null && Math.abs(r.ms + (r.penaltyMs ?? 0) - mine.ms) < 1500);
  const held = over && o?.kind === 'survived' ? (near ? 2 : 1) : 0;
  return { held, king, players, mood, streak: v.phase === 'intro' ? 0 : streak, coronation: v.phase === 'handoff', risky: !!v.question?.don && !fell, payday: rich };
}

export function ThroneRoom({ snap, v, short }: { snap: Snapshot; v: any; /** There is a map or the like to fit in as well. */ short?: boolean }) {
  const host = useRef<HTMLDivElement>(null), room = useRef<Room | null>(null), court = courtOf(snap, v), live = useRef(court), [failed, setFailed] = useState(false);
  live.current = court;
  useEffect(() => {
    if (!kit || !host.current) return;
    const el = host.current;
    let last = performance.now();
    try {
      room.current = new kit.ThroneRoom(el);
      room.current.set(live.current);
    } catch (e) { console.warn('The 3D throne room could not start.', e); setFailed(true); goSimple('throne room', e); return; }
    const tick = (now: number) => {
      const r = room.current;
      if (!r) return;
      r.draw(Math.min(0.1, (now - last) / 1000), document.documentElement.classList.contains('calm'));
      last = now;
      for (const tag of el.querySelectorAll<HTMLElement>('[data-guest]')) {
        const s = r.spot(tag.dataset.guest!);
        tag.style.opacity = s?.on ? '1' : '0';
        if (s) tag.style.transform = `translate(-50%, 0) translate(${s.x.toFixed(1)}px, ${Math.min(s.y, el.clientHeight - tag.offsetHeight - 2).toFixed(1)}px)`;
      }
    };
    const stop = runLoop('throne room', tick, () => setFailed(true));
    return () => { stop(); room.current?.dispose(); room.current = null; };
  }, []);
  useEffect(() => { if (court.held) playSfx(court.held === 2 ? 'drum' : 'coin'); }, [court.held]);
  const key = JSON.stringify([court.held, court.king, court.mood, court.streak, court.risky, court.payday, court.players.map((p) => [p.id, p.avatar, p.color, p.look])]);
  useEffect(() => room.current?.set(live.current), [key]);
  if (failed) return null;
  return (
    <div className="throne-room" style={{ height: `${short ? 18 : (HEIGHT[v.phase] ?? 34)}vh` }} ref={host} aria-hidden>
      {court.players.map((p) => (
        <div key={p.id} data-guest={p.id} className="party-tag">
          <div className={`avatar-name ${v.wrong?.includes(p.id) ? 'icy' : v.phase === 'question' && v.answered?.includes(p.id) ? 'done' : ''}`} style={{ '--pc': p.color, maxWidth: p.id === court.king ? 'none' : undefined } as React.CSSProperties}>{p.id === court.king ? '👑 ' : ''}{p.name}</div>
        </div>
      ))}
    </div>
  );
}
