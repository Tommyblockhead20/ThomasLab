// Reusable UI pieces for the presentation screen and phones.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PlayerInfo, Results, ResultsRecap, Snapshot, TimerView } from '../../shared/types';
import { GAME_BY_ID } from '../../shared/games';
import { getNet, serverNow } from '../net';
import { onCaption, playSfx } from '../audio';
import { burst, CountUp, useFlip } from './fx';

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
      {timer.label && big && <small>{timer.label}</small>}
    </div>
  );
}

export function Avatar({ p, size = 'md', showName = true, dim = false, badge }: { p: PlayerInfo | undefined; size?: 'sm' | 'md' | 'lg'; showName?: boolean; dim?: boolean; badge?: ReactNode }) {
  if (!p) return null;
  return (
    <div className={`avatar ${size} ${dim || !p.connected ? 'dim' : ''}`} title={p.name}>
      <div className="avatar-face" style={{ background: p.color }}>
        <span>{p.avatar}</span>
        {badge != null && <em className="avatar-badge">{badge}</em>}
      </div>
      {showName && <div className="avatar-name">{p.name}</div>}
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

/** Phone: nothing to do right now. */
export function LookAtTV({ text = 'Look at the TV!', sub }: { text?: string; sub?: ReactNode }) {
  return (
    <div className="look">
      <div className="look-icon tv" aria-hidden>📺</div>
      <h2>{text}</h2>
      {sub && <p>{sub}</p>}
    </div>
  );
}

export function Waiting({ text = 'Got it! Waiting for everyone else…', sub }: { text?: string; sub?: ReactNode }) {
  return (
    <div className="look">
      <div className="look-icon sent" aria-hidden>
        <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23" /><path d="M14 27 l8 8 l16 -18" /></svg>
      </div>
      <h2>{text}</h2>
      <div className="dots" aria-hidden><i /><i /><i /></div>
      {sub && <p>{sub}</p>}
    </div>
  );
}

/** A send button that shows errors and prevents double taps. */
export function useSend() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (type: string, data?: unknown) => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try {
      await getNet().act(type, data);
      if (navigator.vibrate) navigator.vibrate(15);
      burst('sparkle', { x: 0.5, y: 0.85, n: 14 });
      return true;
    } catch (e) {
      setError((e as Error).message);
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

export function ChoiceList({ options, onPick, picked, disabled }: { options: { value: string; label: ReactNode; sub?: ReactNode; color?: string }[]; onPick: (v: string) => void; picked?: string | null; disabled?: boolean }) {
  return (
    <div className="choices">
      {options.map((o) => (
        <button key={o.value} className={`choice ${picked === o.value ? 'on' : ''}`} style={o.color ? { borderColor: o.color } : undefined} disabled={disabled} onClick={() => onPick(o.value)}>
          <span>{o.label}</span>
          {o.sub && <small>{o.sub}</small>}
        </button>
      ))}
    </div>
  );
}

/** Tap-to-order list: tap items in order; tap again to remove. */
export function RankList({ items, onSubmit, top = 'Most', bottom = 'Least', busy }: { items: { value: string; label: ReactNode }[]; onSubmit: (order: string[]) => void; top?: string; bottom?: string; busy?: boolean }) {
  const [order, setOrder] = useState<string[]>([]);
  const toggle = (v: string) => setOrder((o) => (o.includes(v) ? o.filter((x) => x !== v) : [...o, v]));
  const complete = order.length >= items.length - 1;
  const final = complete ? [...order, ...items.map((i) => i.value).filter((v) => !order.includes(v))] : order;
  return (
    <div className="rank">
      <p className="hint">
        Tap in order, starting with <b>{top}</b>. Tap again to undo.
      </p>
      <div className="choices">
        {items.map((it) => {
          const idx = final.indexOf(it.value);
          return (
            <button key={it.value} className={`choice ${idx >= 0 ? 'on' : ''}`} onClick={() => toggle(it.value)}>
              <b className="rank-num">{idx >= 0 ? idx + 1 : ''}</b>
              <span>{it.label}</span>
            </button>
          );
        })}
      </div>
      <p className="hint">
        1 = {top} · {items.length} = {bottom}
      </p>
      <button className="btn big" disabled={!complete || busy} onClick={() => onSubmit(final)}>
        Lock in order
      </button>
    </div>
  );
}

export function NumberEntry({ onSubmit, unit, min, max, step = 1, busy, label = 'Lock in' }: { onSubmit: (n: number) => void; unit?: string; min?: number; max?: number; step?: number; busy?: boolean; label?: string }) {
  const [v, setV] = useState('');
  const n = Number(v);
  const ok = v.trim() !== '' && Number.isFinite(n) && (min == null || n >= min) && (max == null || n <= max);
  return (
    <form
      className="number-entry"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSubmit(n);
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

export function TextEntry({ onSubmit, placeholder, max = 60, busy, label = 'Send', clearOnSend = false, autoFocus = true }: { onSubmit: (t: string) => Promise<boolean> | void; placeholder?: string; max?: number; busy?: boolean; label?: string; clearOnSend?: boolean; autoFocus?: boolean }) {
  const [v, setV] = useState('');
  return (
    <form
      className="text-entry"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!v.trim()) return;
        const r = await onSubmit(v.trim());
        if (clearOnSend && r !== false) setV('');
      }}
    >
      <input value={v} maxLength={max} placeholder={placeholder} onChange={(e) => setV(e.target.value)} autoFocus={autoFocus} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label={placeholder ?? 'Your answer'} />
      <button className="btn" disabled={!v.trim() || busy}>
        {label}
      </button>
    </form>
  );
}

export function Scoreboard({ snap, deltas, limit }: { snap: Snapshot; deltas?: Record<string, number>; limit?: number }) {
  const ps = snap.players.filter((p) => p.inGame).slice().sort((a, b) => b.score - a.score);
  const ref = useRef<HTMLOListElement>(null);
  useFlip(ref, ps.map((p) => p.id).join());
  return (
    <ol className="scoreboard" ref={ref}>
      {ps.slice(0, limit ?? ps.length).map((p, i) => (
        <li key={p.id} data-flip={p.id} className={i === 0 && p.score > 0 ? 'lead' : ''} style={{ animationDelay: `${i * 60}ms` }}>
          <span className="sb-rank">{i + 1}</span>
          <Avatar p={p} size="sm" showName={false} />
          <span className="sb-name">{p.name}</span>
          {deltas?.[p.id] ? <span className="sb-delta">+{Math.round(deltas[p.id])}</span> : null}
          <span className="sb-score">
            <CountUp value={p.score} ms={1400} />
          </span>
        </li>
      ))}
    </ol>
  );
}

export function ResultsView({ snap, results }: { snap: Snapshot; results: Results }) {
  const get = usePlayers(snap);
  const meta = GAME_BY_ID[results.gameId];
  const podium = results.standings.slice(0, 3);
  return (
    <div className="results">
      <div className="results-rays" aria-hidden />
      <h1 className="results-title">{meta.title}: final results</h1>
      {results.verdict && <div className="verdict">{results.verdict}</div>}
      <p className="results-headline">{results.headline}</p>
      <div className="podium">
        {podium.map((s, i) => (
          <div key={s.id} className={`podium-step p${s.rank}`} style={{ animationDelay: `${(2 - i) * 300}ms` }}>
            {s.rank === 1 && <div className="crown" aria-hidden>👑</div>}
            <Avatar p={get(s.id)} size="lg" />
            <div className="podium-score">
              <CountUp value={s.score} ms={1800} />
            </div>
            <div className="podium-block">{s.rank}</div>
          </div>
        ))}
      </div>
      {results.standings.length > 3 && (
        <ol className="rest" start={4}>
          {results.standings.slice(3).map((s) => (
            <li key={s.id}>
              <b>{s.rank}.</b> {get(s.id)?.name}: {s.score.toLocaleString()}
            </li>
          ))}
        </ol>
      )}
      {results.awards.length > 0 && (
        <div className="awards">
          {results.awards.map((a, i) => (
            <div className="award" key={i} style={{ animationDelay: `${800 + i * 250}ms` }}>
              <div className="award-icon">{a.icon ?? '🏅'}</div>
              <div>
                <b>{a.title}</b>
                <div>
                  {a.playerId ? <strong>{get(a.playerId)?.name}</strong> : null} {a.detail}
                </div>
              </div>
            </div>
          ))}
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

/** The presenter: an original animated microphone character with captions. */
export function Presenter({ compact = false }: { compact?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    const off = onCaption(setText);
    return () => {
      off();
    };
  }, []);
  return (
    <div className={`presenter ${text ? 'talking' : ''} ${compact ? 'compact' : ''}`}>
      <svg className="mic" viewBox="0 0 80 110" aria-hidden>
        <rect x="34" y="62" width="12" height="34" rx="5" fill="#2d2d3a" />
        <ellipse cx="40" cy="100" rx="22" ry="7" fill="#2d2d3a" />
        <g className="mic-head">
          <rect x="14" y="6" width="52" height="62" rx="26" fill="#ff7a59" />
          <path d="M20 30 h40 M18 40 h44 M20 50 h40" stroke="#ffb199" strokeWidth="3" strokeLinecap="round" />
          <circle cx="30" cy="30" r="6" fill="#fff" />
          <circle cx="50" cy="30" r="6" fill="#fff" />
          <circle className="pupil" cx="31" cy="31" r="3" fill="#222" />
          <circle className="pupil" cx="51" cy="31" r="3" fill="#222" />
          <ellipse className="mouth" cx="40" cy="50" rx="9" ry="3" fill="#5a1a1a" />
        </g>
      </svg>
      {text && (
        <div className="caption" aria-live="polite">
          {text}
        </div>
      )}
    </div>
  );
}

export function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog">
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

/** One situational standings line ("Mia takes the lead · case 2 of 3") for screens whose headline is already taken. */
export function StandingsLine({ snap, round, rounds, deltas, unit }: { snap: Snapshot; round: number; rounds: number; deltas?: Record<string, number>; unit?: string }) {
  const t = useScoresTitle(snap, round, rounds, deltas, unit);
  return <p className="standings-line">{t}</p>;
}
