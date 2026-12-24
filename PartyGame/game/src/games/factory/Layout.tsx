import { useRef, useState, type PointerEvent } from 'react';
import type { FactoryView } from '../../../server/games/factory';
import { direction, layoutKey, readLayout, machinesFor, name, perkInfo, recipes, type Floor, type Layout } from '../../../shared/factory/sim';
import { activePieces, cellsOf, layoutProblem, span, COLS, ROWS, type Piece } from '../../../shared/factory/travel';
import { getNet } from '../../net';
import { PerkIcon } from './Items';
import { Tomorrow } from './Break';
import './layout.css';

type Props = { v: FactoryView; names: Record<string, string>; time: string; lag?: number };
type Spot = { c: number; r: number };
const SIZE = 44,
  PAD = 6;
const LABEL: Partial<Record<Piece, string>> = { counter0: 'Counter', counter1: 'Counter', Dock: 'Ship', Recycle: '♻' };
function pieceName(plan: Layout, piece: Piece) {
  if (piece.startsWith('belt')) return name(plan, piece === 'belt0' ? 0 : 1);
  if (piece.startsWith('counter')) return name(plan, piece === 'counter0' ? 2 : 3);
  return piece === 'Dock' ? 'Shipping dock' : piece;
}
/** The layout with one piece moved to a square (swapping places with a one-square piece already there), or null. */
function moved(plan: Layout, tools: readonly string[], piece: Piece, c: number, r: number): Layout | null {
  const old = plan.place[piece];
  if (old[0] === c && old[1] === r) return null;
  if (c < 0 || r < 0 || c + span(piece) > COLS || r >= ROWS) return null;
  const place = { ...plan.place };
  if (span(piece) === 1) {
    const other = activePieces(tools).find(
      (p) => p !== piece && cellsOf(p, place[p]).some(([x, y]) => x === c && y === r),
    );
    if (other && span(other) === 1) place[other] = old;
  }
  place[piece] = [c, r];
  const next = { ...plan, place };
  return layoutProblem(next, tools) ? null : next;
}
function MapView({
  plan,
  tools,
  copper,
  edit,
}: {
  plan: Layout;
  tools: readonly string[];
  copper: boolean;
  edit?: (next: Layout) => void;
}) {
  const [selected, select] = useState<Piece>();
  const [ghost, setGhost] = useState<Spot>();
  const [rejected, setRejected] = useState(false);
  const drag = useRef<{ piece: Piece; x: number; y: number; grab: number; moved: boolean } | undefined>(undefined);
  const svg = useRef<SVGSVGElement>(null);
  const pieces = activePieces(tools);
  function point(e: PointerEvent) {
    const transform = svg.current?.getScreenCTM();
    return transform && new DOMPoint(e.clientX, e.clientY).matrixTransform(transform.inverse());
  }
  const cellOf = (x: number, y: number): Spot => ({ c: Math.floor((x - PAD) / SIZE), r: Math.floor((y - PAD) / SIZE) });
  function place(piece: Piece, c: number, r: number) {
    const next = edit && moved(plan, tools, piece, c, r);
    if (next) {
      edit!(next);
      setRejected(false);
    } else if (plan.place[piece][0] !== c || plan.place[piece][1] !== r) setRejected(true);
  }
  function bind(piece: Piece) {
    if (!edit) return {};
    return {
      role: 'button',
      tabIndex: 0,
      'aria-label': `${pieceName(plan, piece)}, column ${plan.place[piece][0] + 1}, row ${plan.place[piece][1] + 1}`,
      'aria-pressed': selected === piece,
      className: 'tw-piece' + (selected === piece ? ' selected' : ''),
      onKeyDown: (e: React.KeyboardEvent) => {
        const [c, r] = plan.place[piece];
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (step) {
          e.preventDefault();
          select(piece);
          place(piece, c + step[0], r + step[1]);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select(piece);
          setRejected(false);
        }
      },
      onPointerDown: (e: PointerEvent<SVGGElement>) => {
        if (!e.isPrimary || e.button !== 0) return;
        const at = point(e);
        if (!at) return;
        select(piece);
        setRejected(false);
        drag.current = { piece, x: at.x, y: at.y, grab: cellOf(at.x, at.y).c - plan.place[piece][0], moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
        e.stopPropagation();
      },
    };
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const at = point(e),
      held = drag.current;
    if (!at || !held) return;
    if (!held.moved && Math.hypot(held.x - at.x, held.y - at.y) < 6) return;
    held.moved = true;
    const { c, r } = cellOf(at.x, at.y);
    setGhost({ c: c - held.grab, r });
  }
  function drop(e: PointerEvent<SVGSVGElement>) {
    const at = point(e),
      held = drag.current;
    drag.current = undefined;
    setGhost(undefined);
    if (!at) return;
    const { c, r } = cellOf(at.x, at.y);
    if (held?.moved) place(held.piece, c - held.grab, r);
    else if (!held && selected && edit) place(selected, c, r); // tap an open square to move the selected piece there
  }
  const tint = copper ? '#ff9461' : '#57e4c5';
  const targets: Spot[] = [];
  if (edit && selected)
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (moved(plan, tools, selected, c, r)) targets.push({ c, r });
  const fits = ghost && selected && targets.some((t) => t.c === ghost.c && t.r === ghost.r);
  const box = (p: Piece) => ({ x: PAD + plan.place[p][0] * SIZE + 2, y: PAD + plan.place[p][1] * SIZE + 2, w: span(p) * SIZE - 4 });
  function art(p: Piece) {
    const { x, y, w } = box(p);
    const cx = x + w / 2,
      cy = y + 20;
    if (p === 'belt0' || p === 'belt1') {
      const i = p === 'belt0' ? 0 : 1;
      const d = direction(plan, i);
      return (
        <>
          <rect x={x} y={y} width={w} height={SIZE - 4} rx="6" fill="#102234" stroke="#ffbe40" strokeWidth="3" />
          {[-1, 0, 1].map((k) => (
            <path
              key={k}
              transform={`translate(${cx + k * 38} ${cy - 3}) scale(${d} 1)`}
              d="M-9 0H8M1 -7L9 0L1 7"
              stroke="#ffca52"
              strokeWidth="4"
              fill="none"
              strokeLinejoin="round"
            />
          ))}
          <text x={cx} y={y + 36} fontSize="10" fill="#fff9e1">
            {(d > 0 ? 'In → Out' : 'Out ← In') + (plan.driver === i ? ' ⚡' : '')}
          </text>
        </>
      );
    }
    const raw = ['Timber', 'Dowel', 'Metal', 'Plastic', 'Fabric'].includes(p);
    const fill = p.startsWith('counter') ? '#ffca7e' : p === 'Rack' ? tint : raw ? '#6b3e22' : p === 'Dock' ? '#112537' : '#122739';
    const ink = p.startsWith('counter') || p === 'Rack' ? '#122739' : raw ? '#ffe2b0' : '#fff6da';
    return (
      <>
        <rect x={x} y={y} width={w} height={SIZE - 4} rx="6" fill={fill} stroke={p === 'Dock' ? '#fff4cd' : undefined} />
        <text x={cx} y={cy + (p === 'Recycle' ? 6 : 4)} fontSize={p === 'Recycle' ? 20 : 9.5} fill={p === 'Recycle' ? '#c1ec70' : ink}>
          {LABEL[p] ?? p}
        </text>
      </>
    );
  }
  return (
    <>
      <svg
        className={'tw-map' + (edit ? ' tw-map-edit' : '')}
        ref={svg}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={() => {
          drag.current = undefined;
          setGhost(undefined);
        }}
        viewBox={`0 0 ${COLS * SIZE + PAD * 2} ${ROWS * SIZE + PAD * 2}`}
        role={edit ? 'group' : 'img'}
        aria-label={`Workshop layout: ${pieces.map((p) => `${pieceName(plan, p)} ${plan.place[p][0] + 1}-${plan.place[p][1] + 1}`).join(', ')}`}
      >
        <rect x="1" y="1" width={COLS * SIZE + PAD * 2 - 2} height={ROWS * SIZE + PAD * 2 - 2} rx="12" fill="#233c52" stroke={tint} strokeWidth="3" />
        {Array.from({ length: COLS * ROWS }, (_, n) => (
          <rect
            key={n}
            x={PAD + (n % COLS) * SIZE + 1}
            y={PAD + Math.floor(n / COLS) * SIZE + 1}
            width={SIZE - 2}
            height={SIZE - 2}
            rx="4"
            fill={(n % COLS) % 2 === Math.floor(n / COLS) % 2 ? '#2b4861' : '#29435a'}
          />
        ))}
        {targets.map((t) => (
          <rect
            key={t.c + '/' + t.r}
            className={'tw-anchor' + (ghost?.c === t.c && ghost.r === t.r ? ' is-target' : '')}
            x={PAD + t.c * SIZE + 6}
            y={PAD + t.r * SIZE + 6}
            width={span(selected!) * SIZE - 12}
            height={SIZE - 12}
            rx="5"
            opacity=".55"
            pointerEvents="none"
          />
        ))}
        {pieces.map((p) => (
          <g key={p} {...bind(p)}>
            {art(p)}
          </g>
        ))}
        {ghost && selected && (
          <rect
            x={PAD + ghost.c * SIZE + 2}
            y={PAD + ghost.r * SIZE + 2}
            width={span(selected) * SIZE - 4}
            height={SIZE - 4}
            rx="6"
            fill={fits ? tint : '#b76255'}
            opacity=".7"
            stroke="#fff2dd"
            pointerEvents="none"
          />
        )}
      </svg>
      {edit && (
        <div className="tw-map-actions">
          <small role="status">
            {rejected
              ? 'Blocked: every station needs an open square beside it, all joined by a walkway.'
              : selected
                ? pieceName(plan, selected) + ' selected · Drag it or tap a marked square.'
                : 'Tap or drag anything to move it.'}
          </small>
          {(selected === 'belt0' || selected === 'belt1') && (
            <button
              onClick={() => {
                const reversed: [boolean, boolean] = [...plan.reversed];
                const i = selected === 'belt0' ? 0 : 1;
                reversed[i] = !reversed[i];
                edit({ ...plan, reversed });
              }}
            >
              ↻ Rotate belt
            </button>
          )}
          {(selected === 'belt0' || selected === 'belt1') &&
            plan.driver !== null &&
            plan.driver !== (selected === 'belt0' ? 0 : 1) && (
              <button onClick={() => edit({ ...plan, driver: selected === 'belt0' ? 0 : 1 })}>⚡ Fast belt here</button>
            )}
        </div>
      )}
    </>
  );
}

/** Upgrades a crew already owns, as one short line. */
function owned(f: Floor) {
  return [...(f.line ? [recipes[f.line].label + ' line'] : []), ...f.perks.map((k) => perkInfo(k).title)].join(' · ');
}
/** Next day mode: tonight's three upgrade cards for one crew. Each player taps one; the most votes wins. */
export function PerkCards({ v, f, n, host, lag }: { v: FactoryView; f: Floor; n: number; host: boolean; lag?: number }) {
  const cards = v.perkOffers[n] ?? [];
  const votes = v.perkVotes[n] ?? {};
  const me = getNet().state.snap?.you?.id;
  const colors = getNet().state.snap?.players;
  const [error, setError] = useState('');
  if (!cards.length) return null;
  async function pick(key: string) {
    setError('');
    try {
      if (lag) await new Promise((done) => setTimeout(done, lag));
      await getNet().act('factory:perk', { match: v.match, key });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="tw-perks">
      <small>{owned(f) ? 'Already yours: ' + owned(f) : host ? 'Tomorrow’s upgrade' : ''}</small>
      <div className="tw-perk-row">
        {cards.map((key) => {
          const info = perkInfo(key);
          const voters = Object.keys(votes).filter((id) => votes[id] === key);
          return (
            <button key={key} disabled={host} aria-pressed={me ? votes[me] === key : false} onClick={() => void pick(key)}>
              <PerkIcon perk={key} />
              <b>{info.title}</b>
              <span>{info.text}</span>
              <div className="tw-votes" aria-label={`${voters.length} votes`}>
                {voters.map((id) => <i key={id} style={{ background: colors?.find((p) => p.id === id)?.color ?? '#ffd05a' }} />)}
              </div>
            </button>
          );
        })}
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
/** Everyone taps this to end a planning phase early; the timer still runs for anyone who doesn't. */
export function SkipVote({ v, lag }: { v: FactoryView; lag?: number }) {
  const me = getNet().state.snap?.you?.id;
  const [sent, setSent] = useState(false);
  const mine = Boolean(me && v.ready.includes(me));
  async function toggle() {
    setSent(true);
    try {
      if (lag) await new Promise((done) => setTimeout(done, lag));
      await getNet().act('factory:skip', { match: v.match });
    } catch {
      /* phase already moved on */
    } finally {
      setSent(false);
    }
  }
  return (
    <button className="tw-skip" aria-pressed={mine} disabled={sent} onClick={() => void toggle()}>
      {mine ? 'Ready ✓' : 'Ready to start'} · {v.ready.length}/{v.readyNeed}
    </button>
  );
}
export function WorkshopSetup({ v, names, time, lag }: Props) {
  const voting = v.phase === 'vote',
    host = lag === undefined;
  const saved = voting ? v.vote : v.draft;
  const [pending, setPending] = useState<typeof saved>();
  const [error, setError] = useState('');
  const revision = useRef(0);
  const sending = pending && (saved?.revision ?? 0) < pending.revision;
  const key = (sending ? pending : saved)?.key;
  async function send(key: string) {
    const n = (revision.current = Math.max(revision.current, saved?.revision ?? 0) + 1);
    setPending({ revision: n, key });
    setError('');
    try {
      if (lag) await new Promise((done) => setTimeout(done, lag));
      await getNet().act(voting ? 'factory:vote' : 'factory:refit', { match: v.match, key, revision: n });
    } catch (e) {
      if (n === revision.current) {
        setPending(undefined);
        setError((e as Error).message);
      }
    }
  }
  return (
    <section className={'tw tw-design' + (host ? ' is-tv' : '')}>
      <header>
        <strong>{voting ? 'Choose a layout' : v.phase === 'break' ? `After day ${v.round}` : 'Your workshop'}</strong>
        <b>{time}</b>
      </header>
      <div className="tw-design-crews">
        {v.floors.map((f, n) => {
          const copper = (v.crewIndex ?? n) === 1;
          const plan = readLayout(key ?? layoutKey(f));
          const map = (p: Layout) => <MapView plan={p} tools={machinesFor(f.set)} copper={copper} />;
          const change = (next: Layout) => send(layoutKey(next));
          const options = v.ballots[n];
          return (
            <div key={f.ids[0]}>
              <strong style={{ color: copper ? '#ffab79' : '#74e1bf' }}>
                {copper ? '◆ Copper' : '● Mint'}
                {v.phase === 'break' ? ' · ' + f.score + ' revenue' : ''}
              </strong>
              {v.phase === 'break' && !host && (
                <>
                  <h3 className="tw-step">1. Vote for an upgrade</h3>
                  <PerkCards v={v} f={f} n={n} host={host} lag={lag} />
                  <h3 className="tw-step">2. Arrange tomorrow’s workshop</h3>
                  <Tomorrow v={v} compact />
                </>
              )}
              {voting ? (
                <div className="tw-ballots">
                  {options.map((o) => (
                    <button
                      key={o.key}
                      disabled={host || options.length < 2}
                      aria-pressed={key === o.key}
                      onClick={() => send(o.key)}
                    >
                      <b>
                        {options.length < 2 ? 'Layout locked' : names[o.owner]} {key === o.key ? '✓' : ''}
                      </b>
                      {map(readLayout(o.key))}
                    </button>
                  ))}
                  {!options.length && map(f)}
                  {options.length < 2 && <small>Waiting for the other crew</small>}
                </div>
              ) : (
                <MapView plan={plan} tools={machinesFor(f.set)} copper={copper} edit={host ? undefined : change} />
              )}
            </div>
          );
        })}
      </div>
      {host ? (
        v.ready.length > 0 && (
          <small role="status">
            {v.ready.length}/{v.readyNeed} ready to skip ahead
          </small>
        )
      ) : (
        <SkipVote v={v} lag={lag} />
      )}
      {!host && (
        <small role="status">
          {error ||
            (sending
              ? 'Saving…'
              : voting
                ? v.ballots[0].length > 1
                  ? key
                    ? 'Vote saved · tap to change'
                    : 'Tap your pick · ties are drawn at random'
                  : ''
                : '')}
        </small>
      )}
    </section>
  );
}
