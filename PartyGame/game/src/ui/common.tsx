// Reusable UI pieces for the presentation screen and phones.
import { NARRATORS, type NarratorId } from '../narrators';
import { SpeakerFace } from './Zion';
import { speakerName, type Speaker } from '../narrator-guests';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PlayerInfo, Results, ResultsRecap, Snapshot, TimerView } from '../../shared/types';
import { ACHIEVEMENT_BY_ID } from '../../shared/achievements';
import { GAME_BY_ID } from '../../shared/games';
import { countOne } from '../../shared/text';
import { getNet, serverNow, useNet } from '../net';
import { onCaption, playSfx } from '../audio';
import { REWARD_OF } from '../../shared/cosmetics';
import { Character, useCharacterPic } from './character';
import type { Mood } from './character-models';
import { useClassic } from './graphics';
import { useMood } from './moods';
import { PartyStage } from './PartyStage';
import { burst, CountUp, phaseKey, useFlip } from './fx';

export function useNow(interval = 250) {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    const t = window.setInterval(() => setNow(serverNow()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}

export function secondsLeft(timer: TimerView | null, now: number) {
  if (!timer) return null;
  const ms = timer.remaining ?? timer.endsAt - now;
  return Math.max(0, Math.ceil(ms / 1000));
}

export function Timer({ timer, big = false, tick = false }: { timer: TimerView | null; big?: boolean; tick?: boolean }) {
  const now = useNow();
  const s = secondsLeft(timer, now);
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (tick && s != null && s !== last.current) {
      if (s <= 5 && s > 3) playSfx('tick');
      else if (s <= 3 && s > 0) playSfx('tock');
      else if (s === 0 && last.current != null && last.current > 0) playSfx('timeup');
    }
    last.current = s;
  }, [s, tick]);
  if (!timer || s == null) return null;
  const frac = Math.min(1, (timer.remaining ?? timer.endsAt - now) / timer.total);
  const r = big ? 44 : 22;
  const c = 2 * Math.PI * r;
  return (
    <div className={`timer ${big ? 'big' : ''} ${s <= 5 ? 'urgent' : ''} ${timer.remaining != null ? 'paused' : ''}`} role="timer" aria-label={`${s} seconds left`}>
      <svg viewBox={`0 0 ${r * 2 + 8} ${r * 2 + 8}`}>
        <circle cx={r + 4} cy={r + 4} r={r} className="timer-track" />
        <circle cx={r + 4} cy={r + 4} r={r} className="timer-arc" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, frac))} transform={`rotate(-90 ${r + 4} ${r + 4})`} />
      </svg>
      <span>{s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : s}</span>
      {timer.label && big && <small className={timer.label.length > 14 ? 'long' : undefined}>{timer.label}</small>}
    </div>
  );
}

/** The player's own character, from the shoulders up, cheering or sulking along with the scores. An emoji until 3D is ready. */
function Face({ p }: { p: PlayerInfo }) {
  const mood = useMood(p.id), classic = useClassic(), [frame, setFrame] = useState(0);
  useEffect(() => {
    if (mood !== 'cheer' || document.documentElement.classList.contains('calm')) return setFrame(0);
    const t = setInterval(() => setFrame((f) => 1 - f), 260);
    return () => clearInterval(t);
  }, [mood]);
  const pic = useCharacterPic(classic ? undefined : p, mood, true, frame);
  return pic ? <span className="avatar-pic"><img src={pic} alt="" draggable={false} /></span> : <span>{p.avatar}</span>;
}

export function Avatar({ p, size = 'md', showName = true, dim = false, badge }: { p: PlayerInfo | undefined; size?: 'sm' | 'md' | 'lg'; showName?: boolean; dim?: boolean; badge?: ReactNode }) {
  if (!p) return null;
  return (
    <div className={`avatar ${size} ${dim || !p.connected ? 'dim' : ''}`} title={p.name}>
      <div className="avatar-face" style={{ background: p.color }}>
        <Face p={p} />
        {badge != null && <em className="avatar-badge">{badge}</em>}
      </div>
      {showName && <div className="avatar-name">{p.name}</div>}
    </div>
  );
}

/** The person of the moment, full size and moving. Just their picture without 3D. */
export function Star({ p, size = 220, mood }: { p: PlayerInfo | undefined; size?: number; mood?: Mood }) {
  const feel = useMood(p?.id), classic = useClassic();
  if (!p) return null;
  if (classic) return <Avatar p={p} size="lg" />;
  return (
    <div className={`star ${p.connected ? '' : 'dim'}`}>
      <Character p={p} size={size} mood={mood ?? feel} />
      <div className="avatar-name" style={{ '--pc': p.color } as React.CSSProperties}>{p.name}</div>
    </div>
  );
}

export function usePlayers(snap: Snapshot) {
  const map = new Map(snap.players.map((p) => [p.id, p]));
  return (id: string | null | undefined) => (id ? map.get(id) : undefined);
}

export function PlayerRow({ players, done, highlight }: { players: PlayerInfo[]; done?: string[]; highlight?: string[] }) {
  const d = new Set(done ?? []);
  return (
    <div className="player-row">
      {players.map((p) => (
        <Avatar key={p.id} p={p} size="sm" badge={d.has(p.id) ? '✓' : undefined} dim={done ? !d.has(p.id) : false} />
      ))}
      {highlight && null}
    </div>
  );
}

/** Phone: your own character, going along with the scores. Shows `children` instead on the TV or without 3D. */
function Me({ mood, children }: { mood?: Mood; children: ReactNode }) {
  const you = useNet().snap?.you, feel = useMood(you?.id), classic = useClassic();
  if (!you || classic) return <>{children}</>;
  return <Character p={you} size={150} mood={mood && mood !== 'idle' ? mood : feel} />;
}

/** Phone: nothing to do right now. */
export function LookAtTV({ text = 'Look at the TV!', sub, mood: watching }: { text?: string; sub?: ReactNode; /** How your character takes it. Left out: however the scores are going. */ mood?: Mood }) {
  return (
    <div className="look">
      <Me mood={watching ?? 'idle'}><div className="look-icon tv" aria-hidden>📺</div></Me>
      <h2>{text}</h2>
      {sub && <p>{sub}</p>}
    </div>
  );
}

export function Waiting({ text = 'Got it!', sub }: { text?: string; sub?: ReactNode }) {
  return (
    <div className="look">
      <div className="look-icon sent" aria-hidden>
        <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23" /><path d="M14 27 l8 8 l16 -18" /></svg>
      </div>
      <Me mood="dance">{null}</Me>
      <h2>{text}</h2>
      <div className="dots" aria-hidden><i /><i /><i /></div>
      {sub && <p>{sub}</p>}
    </div>
  );
}

/** The screen moved on before an answer got there: say so, rather than let it look as if it counted. */
function tooLate() {
  document.querySelector('.too-late')?.remove();
  const d = document.createElement('div');
  d.className = 'too-late';
  d.setAttribute('role', 'status');
  d.textContent = '⏱ Too late!';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2200);
}

/** A send button that shows errors and prevents double taps. */
export function useSend() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** `quiet`: a small step on the way to something, so no sparkle. */
  const send = async (type: string, data?: unknown, quiet = false) => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    const step = phaseKey(getNet().state.snap?.view);
    try {
      await getNet().act(type, data);
      if (navigator.vibrate) navigator.vibrate(15);
      if (!quiet) burst('sparkle', { x: 0.5, y: 0.85, n: 14 });
      return true;
    } catch (e) {
      const why = (e as Error).message, snap = getNet().state.snap;
      if (snap?.stage === 'playing' && phaseKey(snap.view) !== step && !/already/i.test(why)) tooLate();
      else setError(why);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { send, busy, error, setError };
}

export function ErrorText({ error }: { error: string | null }) {
  return error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : null;
}

/** How long a tapped answer takes to settle before it is sent. */
const SETTLE = 650;
/** Pick one. The tapped answer fills up for a moment before it goes, so a slip of the thumb can still be put right by tapping another. */
export function ChoiceList({ options, onPick, picked, disabled }: { options: { value: string; label: ReactNode; sub?: ReactNode; color?: string }[]; onPick: (v: string) => void; picked?: string | null; disabled?: boolean }) {
  const [mine, setMine] = useState<string | null>(null), sent = useRef(false), latest = useRef(onPick);
  latest.current = onPick;
  const fire = (v: string | null) => { if (v === null || sent.current) return; sent.current = true; latest.current(v); };
  useEffect(() => {
    if (mine === null) return;
    sent.current = false;
    // With the clock about to run out, or already at zero, there is no time to settle.
    const { snap } = getNet().state, left = !snap?.paused && snap?.timer ? snap.timer.endsAt - serverNow() : Infinity;
    const go = setTimeout(() => fire(mine), left < SETTLE + 400 ? 0 : SETTLE);
    // Still here a while later: it didn't go through, so it can be tapped again.
    const again = setTimeout(() => { sent.current = false; setMine(null); }, SETTLE + 2500);
    return () => { clearTimeout(go); clearTimeout(again); };
  }, [mine]);
  useAtDeadline(() => fire(mine), 400);
  return (
    <div className="choices">
      {options.map((o) => (
        <button key={o.value} className={`choice ${picked === o.value ? 'on' : ''} ${mine === o.value ? 'settling' : mine !== null ? 'dim' : ''}`} style={o.color ? { borderColor: o.color } : undefined} disabled={disabled && mine === null} onClick={() => !sent.current && setMine(mine === o.value ? null : o.value)}>
          <span>{o.label}</span>
          {o.sub && <small>{o.sub}</small>}
        </button>
      ))}
    </div>
  );
}

/** Tick as many as you like, or exactly `count`. The button counts along and says what is missing. */
export function PickMany({ options, count, busy, verb = 'Lock in', onSubmit }: { options: { value: string; label: ReactNode }[]; count?: number; busy?: boolean; verb?: string; onSubmit: (values: string[]) => void }) {
  const [on, setOn] = useState<string[]>([]), need = count ? count - on.length : on.length ? 0 : 1;
  const toggle = (v: string) => setOn((o) => (o.includes(v) ? o.filter((x) => x !== v) : count && o.length >= count ? [...o.slice(1), v] : [...o, v]));
  return (
    <>
      <div className="choices ticks">
        {options.map((o) => <button key={o.value} role="checkbox" aria-checked={on.includes(o.value)} className={`choice ${on.includes(o.value) ? 'on' : ''}`} onClick={() => toggle(o.value)}><i aria-hidden /><span>{o.label}</span></button>)}
      </div>
      <button className="btn big dock" disabled={need > 0 || busy} onClick={() => onSubmit(on)}>
        {need > 0 ? (count ? `Pick ${need}${on.length ? ' more' : ''}` : 'Tick everyone it fits') : count ? verb : `${verb} ${on.length}`}
      </button>
    </>
  );
}

/** Put things in order: numbered places along the top, first and last named, that fill as things are tapped. Tap a filled one to empty it. */
export function RankList({ items, onSubmit, top = 'Most', bottom = 'Least', busy }: { items: { value: string; label: ReactNode }[]; onSubmit: (order: string[]) => void; top?: string; bottom?: string; busy?: boolean }) {
  const [order, setOrder] = useState<string[]>([]), sent = useRef(false);
  // The last one can only go in the last place.
  const add = (v: string) => setOrder((o) => { const next = [...o, v], rest = items.filter((i) => !next.includes(i.value)); return rest.length === 1 ? [...next, rest[0].value] : next; });
  const drop = (v: string) => setOrder((o) => o.filter((x) => x !== v));
  const full = order.length === items.length, left = items.length - order.length;
  const lock = () => { if (full && !sent.current) { sent.current = true; onSubmit(order); } };
  useAtDeadline(lock);
  return (
    <div className="rank">
      <ol className="rank-slots">
        {items.map((_, k) => {
          const it = items.find((i) => i.value === order[k]);
          return (
            <li key={k} className={it ? 'full' : k === order.length ? 'next' : ''}>
              <button disabled={!it} onClick={() => it && drop(it.value)} aria-label={it ? 'Take it back out' : `Place ${k + 1}`}>
                <b>{k + 1}</b><span>{it?.label}</span>{it && <i aria-hidden>✕</i>}
              </button>
              {(k === 0 || k === items.length - 1) && <small>{k ? bottom : top}</small>}
            </li>
          );
        })}
      </ol>
      <div className="choices">
        {items.filter((it) => !order.includes(it.value)).map((it) => <button key={it.value} className="choice" onClick={() => add(it.value)}><span>{it.label}</span></button>)}
      </div>
      <button className="btn big dock" disabled={!full || busy} onClick={() => { sent.current = false; lock(); }}>
        {full ? 'Lock in' : `${left} to go`}
      </button>
    </div>
  );
}

export function NumberEntry({ onSubmit, unit, min, max, step = 1, busy, label = 'Lock in' }: { onSubmit: (n: number) => void; unit?: string; min?: number; max?: number; step?: number; busy?: boolean; label?: string }) {
  const [v, setV] = useState('');
  const n = Number(v);
  const ok = v.trim() !== '' && Number.isFinite(n) && (min == null || n >= min) && (max == null || n <= max);
  const sent = useRef(false);
  // A valid number left in the box is sent when the timer runs out.
  useAtDeadline(() => {
    if (ok && !sent.current) {
      sent.current = true;
      onSubmit(n);
    }
  });
  return (
    <form
      className="number-entry"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) {
          sent.current = true;
          onSubmit(n);
        }
      }}
    >
      <div className="row">
        <input
          inputMode={step % 1 ? 'decimal' : 'numeric'}
          type="text"
          value={v}
          onChange={(e) => {
            // Only characters that can make a valid answer: digits, a minus if negatives are allowed, a point if decimals are.
            const t = e.target.value.replace(step % 1 ? /[^0-9.\-]/g : /[^0-9\-]/g, '');
            const clean = (min != null && min >= 0 ? t.replace(/-/g, '') : t.replace(/(?!^)-/g, '')).replace(/(\..*)\./g, '$1');
            setV(clean);
          }}
          autoFocus
          aria-label="Your answer"
        />
        {unit && <span className="unit">{unit}</span>}
      </div>
      <button className="btn big" disabled={!ok || busy}>
        {label}
      </button>
    </form>
  );
}

/** Calls `fn` just before the phase timer runs out (re-arms when the timer changes, e.g. +10s or pause). */
export function useAtDeadline(fn: () => void, leadMs = 600) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const net = getNet();
    let deadline: number | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      const snap = net.state.snap;
      const endsAt = snap?.paused ? undefined : snap?.timer?.endsAt;
      if (endsAt === deadline) return;
      deadline = endsAt;
      clearTimeout(timeout);
      if (endsAt != null) timeout = setTimeout(() => ref.current(), Math.max(0, endsAt - serverNow() - leadMs));
    };
    arm();
    const unsubscribe = net.subscribe(arm);
    return () => {
      unsubscribe();
      clearTimeout(timeout);
    };
  }, [leadMs]);
}

/** Text answer box. Whatever is typed is sent when the timer runs out, even without pressing the button. */
export function TextEntry({ onSubmit, placeholder, max = 60, busy, label = 'Send', clearOnSend = false, autoFocus = true, submitAtDeadline = true, onEdit }: { onEdit?: () => void; onSubmit: (t: string) => Promise<boolean> | boolean | void; placeholder?: string; max?: number; busy?: boolean; label?: string; clearOnSend?: boolean; autoFocus?: boolean; submitAtDeadline?: boolean }) {
  const [v, setV] = useState('');
  const sent = useRef(false);
  const submit = async (t: string) => {
    if (!t.trim()) return;
    const r = await onSubmit(t.trim());
    if (r !== false && !clearOnSend) sent.current = true;
    if (clearOnSend && r !== false) setV('');
  };
  useAtDeadline(() => {
    if (submitAtDeadline && !sent.current && v.trim()) void submit(v);
  });
  return (
    <form
      className="text-entry"
      onSubmit={async (e) => {
        e.preventDefault();
        await submit(v);
      }}
    >
      <input value={v} maxLength={max} placeholder={placeholder} onChange={(e) => { setV(e.target.value); onEdit?.(); }} autoFocus={autoFocus} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label={placeholder ?? 'Your answer'} />
      <button className="btn" disabled={!v.trim() || busy}>
        {label}
      </button>
    </form>
  );
}

/** A scoreboard's beats, in milliseconds: where everyone stood, then the points land, then the rows change places. */
export const BOARD_COUNT = 800, BOARD_SETTLE = 2300;
/** 0, 1 or 2: how far through those beats a screen is. Straight to the end in calm mode. */
function useBoardBeat() {
  const calm = document.documentElement.classList.contains('calm');
  const [beat, setBeat] = useState(calm ? 2 : 0);
  useEffect(() => {
    if (calm) return;
    const a = setTimeout(() => setBeat(1), BOARD_COUNT), b = setTimeout(() => setBeat(2), BOARD_SETTLE);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  return beat;
}
/** The scores the last scoreboard of this game ended on, so the next one can start from them. */
const lastBoard = { game: '', scores: new Map<string, number>() };

export function Scoreboard({ snap, deltas }: { snap: Snapshot; deltas?: Record<string, number> }) {
  const all = snap.players.filter((p) => p.inGame), game = `${snap.code}:${snap.gameSeq}`;
  const [start] = useState(() => {
    const known = lastBoard.game === game;
    return { known: known || !!deltas, was: new Map(all.map((p) => [p.id, deltas ? p.score - (deltas[p.id] ?? 0) : known ? lastBoard.scores.get(p.id) ?? p.score : 0])) };
  });
  const before = (p: PlayerInfo) => start.was.get(p.id) ?? p.score;
  const beat = useBoardBeat(), standing = beat === 2 ? (p: PlayerInfo) => p.score : before;
  const ps = all.slice().sort((a, b) => standing(b) - standing(a)), order = ps.map((p) => p.id).join();
  const rank = (p: PlayerInfo, by: (p: PlayerInfo) => number) => 1 + all.filter((o) => by(o) > by(p)).length;
  // Nobody has climbed anywhere when everyone was level.
  const ranked = start.known && all.some((p) => before(p) !== before(all[0]));
  const ref = useRef<HTMLOListElement>(null), first = useRef(order);
  useFlip(ref, order);
  useEffect(() => {
    if (first.current === order) return;
    first.current = order;
    playSfx('swoosh');
  }, [order]);
  const scores = all.map((p) => `${p.id}=${p.score}`).join();
  useEffect(() => { lastBoard.game = game; lastBoard.scores = new Map(all.map((p) => [p.id, p.score])); }, [game, scores]);
  return (
    <ol className={`scoreboard beat${beat} ${ps.length > 5 ? 'two' : ''}`} ref={ref} style={{ '--rows': Math.ceil(ps.length / 2) } as React.CSSProperties}>
      {ps.map((p, i) => {
        const gain = Math.round(p.score - before(p)), climbed = ranked && beat === 2 ? rank(p, before) - rank(p, standing) : 0;
        return (
          <li key={p.id} data-flip={p.id} className={`${standing(p) === standing(ps[0]) && standing(p) > 0 ? 'lead' : ''} ${climbed > 0 ? 'climbed' : ''}`} style={{ animationDelay: `${i * 60}ms` }}>
            {climbed !== 0 && <em className={`sb-move ${climbed > 0 ? 'up' : 'down'}`} aria-label={`${climbed > 0 ? 'up' : 'down'} ${Math.abs(climbed)}`}>{climbed > 0 ? '▲' : '▼'}{Math.abs(climbed)}</em>}
            <span className="sb-rank">{rank(p, standing)}</span>
            <Avatar p={p} size="sm" showName={false} />
            <span className="sb-name">{p.name}</span>
            {start.known && gain !== 0 ? <span className={`sb-delta ${gain < 0 ? 'loss' : ''}`}>{gain > 0 ? '+' : '−'}{Math.abs(gain).toLocaleString()}</span> : null}
            <span className="sb-score">
              <CountUp value={beat ? p.score : before(p)} ms={1300} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** When each step of the podium comes up, by place: third, second, then the winner. The 3D one (three/party.ts) keeps the same time. */
const PODIUM_AT = [0, 2300, 1200, 300];

export function ResultsView({ snap, results }: { snap: Snapshot; results: Results }) {
  const get = usePlayers(snap);
  const meta = GAME_BY_ID[results.gameId];
  const ranked = results.standings.filter((s) => s.rank > 0);
  // Ties can put more than three people on it.
  const podium = ranked.filter((s) => s.rank <= 3).slice(0, 5), below = ranked.filter((s) => !podium.includes(s) && (s.rank > 3 || ranked.length > 5));
  const flatPodium = (
    <div className="podium">
    {podium.map((s, i) => (
      <div key={s.id} className={`podium-step p${s.rank}`} style={{ animationDelay: `${PODIUM_AT[s.rank]}ms` }}>
        {s.rank === 1 && <div className="crown" aria-hidden>👑</div>}
        <Character p={get(s.id)} size={i === 0 ? 190 : 160} mood={s.rank === 1 ? 'cheer' : 'idle'} />
        <div className="avatar-name">{get(s.id)?.name}</div>
        <div className="podium-score">
          <CountUp value={s.score} from={0} wait={PODIUM_AT[s.rank] + 300} ms={1500} />
        </div>
        <div className="podium-block">{s.rank}</div>
      </div>
    ))}
  </div>
  );
  return (
    <div className={`results ${podium.length > 1 ? 'ranked' : ''}`}>
      <div className="results-rays" aria-hidden />
      <h1 className="results-title">{meta.title}{/[?!]$/.test(meta.title) ? ' Final' : ': final'} results</h1>
      {results.verdict && <div className="verdict">{results.verdict}</div>}
      <p className="results-headline">{results.headline}</p>
      {podium.length > 0 && (
        <PartyStage mode="podium" accent={meta.palette.accent} flat={flatPodium} guests={ranked.flatMap((s) => { const p = get(s.id); return p ? [{ p, rank: s.rank }] : []; })} label={(p) => {
          const s = ranked.find((x) => x.id === p.id)!;
          return <><div className="avatar-name" style={{ '--pc': p.color } as React.CSSProperties}>{p.name}</div>{podium.includes(s) && <div className="podium-score"><CountUp value={s.score} from={0} wait={PODIUM_AT[s.rank] + 300} ms={1500} /></div>}</>;
        }} />
      )}
      {below.length > 0 && (
        <ol className="rest">
          {below.map((s, i) => (
            <li key={s.id} style={{ animationDelay: `${200 + i * 70}ms` }}>
              <b>{s.rank}.</b> {get(s.id)?.name}: {s.score.toLocaleString()}
            </li>
          ))}
        </ol>
      )}
      {results.awards.length > 0 && (
        <div className="awards">
          {results.awards.map((a, i) => (
            <div className="award" key={i} style={{ animationDelay: `${(podium.length > 1 ? 3300 : 800) + i * 250}ms` }}>
              <div className="award-icon">{a.icon ?? '🏅'}</div>
              <div>
                <b>{a.title}</b>
                <div>
                  {a.playerId ? <strong>{get(a.playerId)?.name}</strong> : null} {countOne(a.detail ?? '')}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {results.unlocked && results.unlocked.length > 0 && (
        <div className="awards ach-tv">
          {results.unlocked.map((u, i) => {
            const def = ACHIEVEMENT_BY_ID[u.achievementId];
            // Everyone gets Warm-Up on their first night, and the server can't tell which pack ones a guest already has: phones only.
            if (!def || def.id === 'pk_first_game' || (u.note === 'guest' && def.game === 'pack')) return null;
            return (
              <div className="award ach-tv-card" key={`${u.playerId}-${u.achievementId}`} style={{ animationDelay: `${(podium.length > 1 ? 3600 : 1000) + i * 220}ms` }}>
                <div className="award-icon">{def.icon}</div>
                <div>
                  <b>🏆 {def.title}</b>
                  <div>
                    <strong>{get(u.playerId)?.name}</strong> · {def.desc}
                    {u.note === 'again' ? ' (again)' : REWARD_OF[def.id] ? ` · Unlocked: ${REWARD_OF[def.id].name}` : ''}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {results.recap && <RecapScroll recap={results.recap} name={(id) => get(id)?.name ?? '?'} />}
    </div>
  );
}

/** A box that slowly scrolls its list top to bottom and back (Who Knew?'s answers on the results screen). */
function RecapScroll({ recap, name }: { recap: ResultsRecap; name: (id: string) => string }) {
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [dist, setDist] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setDist(Math.max(0, (list.current?.scrollHeight ?? 0) - (box.current?.clientHeight ?? 0))), 300);
    return () => clearTimeout(t);
  }, [recap]);
  return (
    <div className="recap">
      <h2>{recap.title}</h2>
      <div className="recap-box" ref={box}>
        <div className="recap-list" ref={list} style={dist ? ({ '--dist': `-${dist}px`, animationDuration: `${Math.max(12, dist / 25)}s` } as React.CSSProperties) : undefined} data-scroll={dist ? '' : undefined}>
          {recap.rows.map((r) => (
            <div className="recap-row" key={r.label}>
              <b>{r.label}</b>
              <div className="recap-answers">
                {r.answers.map((a) => (
                  <span key={a.id}>
                    {name(a.id)}: <i>{a.text}</i>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The host and what they are saying, at the left of the bottom bar: the one part of the TV no game draws on, so captions
 * never cover anything. A tip waits here for a gap in the talking. `grand`: the opening, where the host stands up tall.
 */
export function Presenter({ tip, who: host, pair, bare, grand }: { tip?: string | null; who: NarratorId; /** Everyone in charge, when there are two: they sit side by side and take turns. */ pair?: NarratorId[]; bare?: boolean; grand?: boolean }) {
  const [said, setSaid] = useState<{ line: string | null; talking: boolean; who: Speaker | null }>({ line: null, talking: false, who: null });
  useEffect(() => {
    const off = onCaption((line, talking, by) => setSaid({ line, talking, who: by }));
    return () => void off();
  }, []);
  // Whoever is talking has the chair, and it goes back to the host after.
  const text = said.line ?? tip, who = said.talking || said.line ? said.who ?? host : host, later = who !== 'zion' && bare && NARRATORS[who].later, name = later || speakerName(who);
  return (
    <div className="presenter">
      {(pair && pair.length > 1 ? pair : [who]).map((id, i) => (
        <span key={i} className={`nar-card${grand ? ' grand' : ''}${said.talking && id === who ? ' talking' : ''}${said.talking && id !== who ? ' waiting' : ''}`} title={id === who ? name : speakerName(id)}>
          <SpeakerFace key={id} who={id} talking={said.talking && id === who} bare={bare} />
          {grand && <b>{id === who ? name : speakerName(id)}</b>}
        </span>
      ))}
      {text && (
        <p key={text} className="caption" aria-live="polite">
          {!said.line ? <b>Tip </b> : (who !== host || (pair && pair.length > 1)) && <b>{who === 'zion' ? 'Zion' : name.split(' ').at(-1)} </b>}
          {text}
        </p>
      )}
    </div>
  );
}

/** Open pop-ups, oldest first: Esc closes only the newest. */
const modals: object[] = [];
export function Modal({ children, onClose, wide }: { children: ReactNode; onClose: () => void; wide?: boolean }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const me = {};
    modals.push(me);
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || modals.at(-1) !== me) return;
      e.stopImmediatePropagation();
      close.current();
    };
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('keydown', key, true); modals.splice(modals.indexOf(me), 1); };
  }, []);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={`modal${wide ? ' modal-wide' : ''}`} onClick={(e) => e.stopPropagation()} role="dialog">
        {children}
        <button className="btn ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

export function plural(n: number, word: string, pluralWord = word + 's') {
  return `${n} ${n === 1 ? word : pluralWord}`;
}

/** Situational title for a between-rounds scoreboard. Replaces a fixed "Scores after round X of Y" with
 *  whatever is actually going on, so the headline itself carries the drama instead of an extra overlay.
 *  Remembers the leader from the previous scores screen (per mount of the host app) to spot lead changes. */
const lastLeader = { id: null as string | null };
export function useScoresTitle(snap: Snapshot, round: number, rounds: number, deltas?: Record<string, number>, unit = 'round'): string {
  const ps = snap.players.filter((p) => p.inGame).slice().sort((a, b) => b.score - a.score);
  const [top, second] = ps;
  const tieAtTop = !!second && second.score === top.score;
  const prevLeader = deltas
    ? ps.map((p) => ({ id: p.id, s: p.score - (deltas[p.id] ?? 0) })).sort((a, b) => b.s - a.s)[0]?.id ?? null
    : lastLeader.id;
  const title = useRef<string | null>(null);
  const key = `${snap.gameId}:${round}`;
  const keyRef = useRef('');
  if (keyRef.current !== key) {
    keyRef.current = key;
    const left = rounds - round;
    const gap = second ? top.score - second.score : 0;
    const tail = left === 1 ? ` · one ${unit} left` : left === 0 ? '' : ` · ${unit} ${round} of ${rounds}`;
    let t: string;
    const after = `After ${unit} ${round} of ${rounds}`;
    if (!top || top.score === 0) t = left === 0 ? `Final ${unit} done` : after;
    else if (tieAtTop) {
      const n = ps.filter((p) => p.score === top.score).length;
      t = (n > 2 ? `${n}-way tie at the top` : `${top.name} and ${second.name}, dead even`) + tail;
    } else if (round > 1 && prevLeader && prevLeader !== top.id) t = `${top.name} takes the lead` + tail;
    else if (second && second.score > 0 && top.score >= second.score * 2 && round > 1) t = `${top.name} is running away with it` + tail;
    else if (second && gap <= Math.max(1, top.score * 0.08)) t = `Neck and neck` + tail;
    else if (left === 0) t = `${top.name} holds on`;
    else if (round > 1 && prevLeader === top.id) t = `${top.name} still in front` + tail;
    else t = after;
    title.current = t;
    lastLeader.id = tieAtTop ? null : top?.id ?? null;
  }
  return title.current!;
}

/** The headline over a between-rounds scoreboard. It waits for the rows to settle, or it would give the new leader away. */
export function ScoresTitle(p: { snap: Snapshot; round: number; rounds: number; deltas?: Record<string, number> }) {
  const news = useScoresTitle(p.snap, p.round, p.rounds, p.deltas), plain = `After round ${p.round} of ${p.rounds}`, on = useBoardBeat() === 2;
  return <h1 key={on ? 'news' : 'plain'} className={`screen-title ${on && news !== plain ? 'scores-news' : ''}`}>{on ? news : plain}</h1>;
}

/** One situational standings line ("Mia takes the lead · case 2 of 3") for screens whose headline is already taken. */
export function StandingsLine({ snap, round, rounds, deltas, unit }: { snap: Snapshot; round: number; rounds: number; deltas?: Record<string, number>; unit?: string }) {
  const t = useScoresTitle(snap, round, rounds, deltas, unit);
  return <p className="standings-line">{t}</p>;
}
