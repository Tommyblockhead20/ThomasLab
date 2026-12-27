// Botched phone controller: robot builder, tinkering, lobby stats and voting.
import { useEffect, useRef, useState } from 'react';
import { getNet } from '../../net';
import { BASES, EVENT_BY_ID, MULTI, PART_BY_ID, SLOTS, SLOT_NAME, ST, START_PART_LIMIT, STEEL, applyTinker, bars, rebase, spotsFor, cannotAdd, cannotBuildAdd, cannotUpgrade, extras, filledSlots, type EventDef, type PartId, type Robot, type Slot } from '../../../shared/botched-rules';
import { ErrorText, LookAtTV, Waiting, usePlayers, useSend } from '../../ui/common';
import type { GameViewProps } from '../index';
import { RobotPic } from './Robot';
import { CourseArt, PartArt } from './WorkshopArt';

/** The events coming up for a vote, before it opens: pictures behind glass with a lock on, and a tap only rattles it. */
function Soon({ list }: { list: EventDef[] }) {
  const [tap, setTap] = useState(0);
  if (!list.length) return null;
  return (
    <div className={`bt-soon ${tap ? 'rattle' : ''}`} key={tap} onClick={() => { setTap((n) => n + 1); navigator.vibrate?.(30); }}>
      <i role="img" aria-label="Voting hasn't opened yet">🔒</i>
      {list.map((c) => <div key={c.id}><CourseArt event={c.id} size={84} /><b>{c.name}</b></div>)}
    </div>
  );
}

export function BotchedPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const color = snap.you?.color ?? '#888';
  const { send, busy, error } = useSend();
  const robot: Robot = v.robot ?? {};
  const get = usePlayers(snap);
  const mates: string[] = v.teammates ?? [];
  const teamHint = mates.length > 0 && <p className="hint bt-team-hint">Building with {mates.map((m) => get(m)?.name ?? '?').join(' & ')}</p>;

  switch (v.phase) {
    case 'intro':
      return <LookAtTV text="Botched!" />;
    case 'build':
      if (v.ready)
        return (
          <div className="phone-task bt-phone-pane">
            <div className="bt-workbench" style={{ borderTopColor: color }}><RobotPic robot={robot} color={color} size={260} /></div>
            <Waiting
              text="Robot locked in."
              sub={
                <button className="btn ghost small" disabled={busy} onClick={() => send('build', { robot, ready: false })}>
                  Keep tinkering
                </button>
              }
            />
          </div>
        );
      return (
        <>
          {teamHint}
          <Builder robot={robot} hand={v.hand ?? []} color={color} busy={busy} error={error} onChange={(r, ready) => send('build', { robot: r, ready })} />
        </>
      );
    case 'modify':
      return (
        <>
          {teamHint}
          <Modify robot={robot} color={color} v={v} send={send} busy={busy} error={error} />
        </>
      );
    case 'lobby':
      return (
        <div className="phone-task bt-phone-pane">
          <p className="phone-label">Make your case: which event suits your robot?</p>
          <Soon list={v.candidates ?? []} />
          {robot.box && <p className="bt-box-open" role="status"><PartArt part={robot[robot.box]!} size={44} /><span>Your mystery box is <b>{PART_BY_ID[robot[robot.box]!].name}</b><small>{PART_BY_ID[robot[robot.box]!].note}</small></span></p>}
          <div className="bt-workbench" style={{ borderTopColor: color }}><RobotPic robot={robot} color={color} size={240} /></div>
          <Bars robot={robot} candidates={v.candidates} />
        </div>
      );
    case 'vote':
      return (
        <div className="phone-task bt-phone-pane">
          <p className="phone-label">{v.two ? `Pick two of the six (${v.two.length}/2)` : 'Which event?'}</p>
          <div className="bt-event-vote">
            {(v.candidates as EventDef[]).map(c => (
              <button key={c.id} className="bt-cand" data-event={c.id} aria-pressed={v.two ? v.two.includes(c.id) : v.voted === c.id} disabled={busy}
                onClick={() => send('vote', { event: c.id })}>
                <CourseArt event={c.id} size={91} />
                <span><b>{c.name}</b><small>{c.blurb}</small></span>
              </button>
            ))}
          </div>
          <Bars robot={robot} candidates={v.candidates} compact />
          <ErrorText error={error} />
        </div>
      );
    case 'run':
      if (v.stage) {
        const stage = v.stage === 'final' ? 'Final' : v.stage === 'heat1' ? 'Heat 1' : 'Heat 2';
        return <LookAtTV text={`${EVENT_BY_ID[v.event as 'drag']?.name ?? 'Event'} · ${stage}`} sub={v.racing ? 'Your robot is in this one.' : v.stage === 'final' ? 'You missed the final. Cheer anyway.' : 'Your robot races in the other heat.'} />;
      }
      return <LookAtTV text={`${EVENT_BY_ID[v.event as 'drag']?.name ?? 'Event'} in progress`} />;
    case 'fight':
      if (!v.racing) return <LookAtTV text={EVENT_BY_ID[v.event as 'drag']?.name ?? 'Fight'} sub="Your robot fights in the other heat." />;
      if (!v.driving) return <LookAtTV text={`${EVENT_BY_ID[v.event as 'drag']?.name ?? 'Fight'} in progress`} sub="Your robot drives itself." />;
      if (v.state === ST.out) return <LookAtTV text="You're out!" />;
      if (v.pedals) return <PedalPad started={v.started} state={v.state} canBoost={v.canBoost} charge={v.charge} waiting={v.waiting} tug={v.event === 'tug'} />;
      return <DrivePad started={v.started} state={v.state} canBoost={v.canBoost} />;
    case 'live':
      if (!v.racing) return <LookAtTV text="Manual Mode" sub="Your robot races in the other heat." />;
      return <ManualPad started={v.started} done={v.done} hits={v.hits} />;
    case 'heat':
      return <LookAtTV text={!v.ran ? 'Heat results' : v.through ? "You're in the final!" : `Out in the heat (${v.place}${ord(v.place)})`} sub={v.ran ? undefined : v.through ? 'Your robot made the final.' : 'Your heat is still to come.'} />;
    case 'results':
      return <LookAtTV text={v.mine ? `You placed ${v.mine.place}${ord(v.mine.place)}` : 'Results'} sub={v.mine ? `${v.mine.label} · +${Math.round(v.mine.points)}${v.mine.sponsor ? ` (${v.mine.sponsor} from your sponsor)` : ''}` : undefined} />;
    default:
      return <LookAtTV />;
  }
}

const ord = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');

/** A bare Boxy: what every first build is measured against. */
const STOCK: Robot = { base: 'box' };

/** Tap a part, then a glowing spot on the robot. Tap a filled spot to clear it. */
function Builder({ robot, hand, color, busy, error, onChange }: { robot: Robot; hand: PartId[]; color: string; busy: boolean; error: string | null; onChange: (r: Robot, ready: boolean) => void }) {
  const [part, setPart] = useState<PartId | null>(null);
  /** A spot tapped first: then only what fits there lights up. */
  const [spot, setSpot] = useState<Slot | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const count = extras(robot);
  // A part picked but not placed yet still counts in the bars.
  const [trying, setTrying] = useState(false);
  const fits = part ? spotsFor(robot, part).filter((s) => !cannotBuildAdd(robot, part, s)) : [];
  const tryOn = (p: PartId): Robot | null => { const s = spotsFor(robot, p).find((x) => !cannotBuildAdd(robot, p, x)); return s ? { ...robot, [s]: p } : null; };
  const tried = trying && part ? tryOn(part) : null;
  const onSlot = (s: Slot) => {
    setTrying(false);
    if (robot[s]) {
      const r = { ...robot };
      delete r[s];
      setMsg(null);
      return onChange(r, false);
    }
    if (!part) return setSpot(spot === s ? null : s);
    const why = cannotBuildAdd(robot, part, s);
    if (why) return setMsg(why);
    setMsg(null);
    setPart(null);
    onChange({ ...robot, [s]: part }, false);
  };
  const usable = (p: PartId) => (spot ? [spot] : spotsFor(robot, p)).some((s) => spotsFor(robot, p).includes(s) && !cannotBuildAdd(robot, p, s));
  const pickPart = (p: PartId) => {
    setMsg(null);
    if (spot) { setSpot(null); setTrying(false); return onChange({ ...robot, [spot]: p }, false); }
    setTrying(part !== p);
    setPart(part === p ? null : p);
  };
  return (
    <div className="phone-task bt-phone-pane">
      <header className="bt-workhead"><h2>Build your robot</h2><div className="bt-sockets" role="img" aria-label={`${count} of ${START_PART_LIMIT} parts`}>{Array.from({ length: START_PART_LIMIT }, (_, i) => { const p = SLOTS.map((s) => robot[s]).filter(Boolean)[i]; return <i key={i} className={p ? PART_BY_ID[p].rarity : ''}>{p && <PartArt part={p} size={30} />}</i>; })}</div></header>
      <div className="bt-workbench" style={{ borderTopColor: color }}>
        <RobotPic robot={robot} color={color} size={300} onSlot={onSlot} highlight={spot ? [spot] : fits} />
      </div>
      <div className="bt-bases">
        {BASES.map((b) => (
          <button key={b.id} className={`bt-base ${(robot.base ?? 'box') === b.id ? 'on' : ''}`} aria-pressed={(robot.base ?? 'box') === b.id} disabled={busy} onClick={() => (setTrying(false), setSpot(null), onChange(rebase(robot, b.id), false))} title={b.good}>
            <RobotPic robot={{ base: b.id }} color={color} size={76} compact />
            <b>{b.name}</b>
          </button>
        ))}
      </div>
      {(msg || !part) && <p className="hint bt-work-hint">{msg ?? `${BASES.find((b) => b.id === (robot.base ?? 'box'))?.good}.`}</p>}
      <PartGrid hand={hand} robot={robot} part={part} onPick={pickPart} canUse={usable} />
      <Bars robot={tried ?? robot} was={STOCK} />
      <button className="btn bt-commit dock" disabled={busy} onClick={() => onChange(robot, true)}>
        {count === 0 ? 'Lock in stock robot' : 'Lock in robot'}
      </button>
      <ErrorText error={error} />
    </div>
  );
}

/** Tinker: tap your parts to mark them for removal (as many as you like), then add or upgrade one part from the crate.
 *  Upgrading = picking a part you already own and dropping it on its own spot. The preview is exactly what the server will apply. */
function Modify({ robot, color, v, send, busy, error }: { robot: Robot; color: string; v: any; send: (t: string, d?: any) => any; busy: boolean; error: string | null }) {
  const [removes, setRemoves] = useState<Slot[]>([]);
  const [add, setAdd] = useState<{ part: PartId; slot: Slot } | null>(null);
  const [part, setPart] = useState<PartId | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [trying, setTrying] = useState(false);
  const ch = v.change;
  // Whatever is picked counts if time runs out, even without "Lock it in" (a choice locked in earlier still wins).
  useEffect(() => {
    if (!ch) getNet().act('modify', { op: 'draft', removes, add }).catch(() => {});
  }, [removes, add, !!ch]);
  if (ch) {
    const res = ch.pass ? null : applyTinker(robot, ch);
    const after = res && 'robot' in res ? res.robot : robot;
    return (
      <div className="phone-task">
        <RobotPic robot={after} color={color} size={220} />
        <Waiting
          text={ch.pass || !res || !('label' in res) ? 'Leaving it as is.' : res.label.charAt(0).toUpperCase() + res.label.slice(1) + '.'}
          sub={
            <button className="btn ghost small" disabled={busy} onClick={() => send('modify', { op: 'undo' })}>
              Change my mind
            </button>
          }
        />
      </div>
    );
  }
  const hand: PartId[] = v.hand ?? [];
  // Robot after the removals; the add/upgrade lands on this.
  const mid: Robot = { ...robot, lv: { ...robot.lv } };
  for (const s of removes) {
    delete mid[s];
    delete mid.lv![s];
  }
  const targets = (p: PartId) => SLOTS.filter((s) => (mid[s] === p ? !cannotUpgrade(mid, s) : spotsFor(mid, p).includes(s) && !cannotAdd(mid, p, s, v.limit)));
  const res = applyTinker(robot, { removes, add: add ?? undefined }, hand);
  const preview = 'robot' in res ? res.robot : mid;
  const fits = part ? targets(part) : [];
  const attempt = trying && part && fits[0] ? applyTinker(robot, { removes, add: { part, slot: fits[0] } }, hand) : null;
  const tried = attempt && 'robot' in attempt ? attempt.robot : null;
  /** Puts parts back or takes them off. The new part stays unless it no longer fits, and then it says so. */
  const remove = (next: Slot[]) => {
    setRemoves(next);
    if (!add || !('error' in applyTinker(robot, { removes: next, add }, hand))) return;
    setAdd(null);
    setMsg(`${PART_BY_ID[add.part].name} no longer fits, so it's back in the crate.`);
  };
  const onSlot = (s: Slot) => {
    setMsg(null);
    setTrying(false);
    if (part && fits.includes(s)) {
      if (add && (add.part !== part || add.slot !== s)) setMsg(`${PART_BY_ID[part].name} ${add.part === part ? 'moved' : `replaced ${PART_BY_ID[add.part].name}`}: one new part per round.`);
      setAdd({ part, slot: s });
      return setPart(null);
    }
    if (add?.slot === s) return setAdd(null);
    if (robot[s]) return remove(removes.includes(s) ? removes.filter((x) => x !== s) : [...removes, s]);
    if (part) setMsg("That part can't go there.");
  };
  const label = 'label' in res ? res.label : '';
  const upgrade = !!add && mid[add.slot] === add.part;
  const upgradeHere = part ? fits.filter((s) => mid[s] === part) : [];
  return (
    <div className="phone-task bt-phone-pane">
      <header className="bt-workhead"><h2>Tinker</h2></header>
      <div className="bt-cands-mini">
        {(v.candidates as EventDef[]).map((c) => (
          <span key={c.id}>
            <CourseArt event={c.id} size={32} /> {c.name}
          </span>
        ))}
      </div>
      <div className="bt-workbench" style={{ borderTopColor: color }}>
        <RobotPic robot={preview} color={color} size={280} onSlot={onSlot} highlight={part ? fits : filledSlots(robot)} />
      </div>
      <div className={`bt-newpart ${add ? 'full' : ''}`} role="status">
        {add ? (
          <>
            <PartArt part={add.part} size={36} />
            <span><b>{upgrade ? 'Upgrading' : 'Adding'} {PART_BY_ID[add.part].name}</b></span>
            <button className="btn small ghost" onClick={() => (setAdd(null), setMsg(null))}>Take off</button>
          </>
        ) : (
          <span><b>＋ New part</b></span>
        )}
      </div>
      {filledSlots(robot).length > 0 && (
        <div className="bt-removing">
          {filledSlots(robot).map((s) => {
            const off = removes.includes(s);
            return <button key={s} className={`bt-own ${off ? 'off' : ''}`} aria-pressed={off} onClick={() => (setMsg(null), remove(off ? removes.filter((x) => x !== s) : [...removes, s]))}><PartArt part={robot[s]!} size={26} /><span>{PART_BY_ID[robot[s]!]?.name}</span><i aria-hidden>{off ? '↩' : '✕'}</i></button>;
          })}
        </div>
      )}
      <p className="hint">
        {msg ??
          (part && add && part !== add.part
            ? `Placing this takes ${PART_BY_ID[add.part].name} back off.`
            : part
            ? upgradeHere.length
              ? 'Same spot upgrades it to ★2.'
              : ''
            : '')}
      </p>
      <PartGrid hand={hand} robot={mid} part={part} onPick={(p) => (setTrying(part !== p), setPart(part === p ? null : p))} canUse={(p) => targets(p).length > 0} showUpgrades chosen={add?.part} />
      <Bars robot={tried ?? preview} was={robot} candidates={v.candidates} />
      <div className="bt-modes">
        <button className="btn" disabled={busy || !label} onClick={() => send('modify', { op: 'set', removes, add })}>
          {label ? 'Lock it in' : 'Pick a change'}
        </button>
        <button className="btn small ghost" disabled={busy} onClick={() => send('modify', { op: 'pass' })}>
          Change nothing
        </button>
      </div>
      <ErrorText error={error ?? ('error' in res && (removes.length || add) ? res.error : null)} />
    </div>
  );
}

/** This round's crate shows illustrated parts and the details for the selected part. */
function PartGrid({ hand, robot, part, onPick, canUse, showUpgrades = false, chosen }: { hand: PartId[]; robot: Robot; part: PartId | null; onPick: (p: PartId) => void; canUse: (p: PartId) => boolean; showUpgrades?: boolean; /** The one new part already on the robot: the rest step back. */ chosen?: PartId }) {
  const order = { rare: 0, uncommon: 1, common: 2 } as const;
  const parts = hand.map((p) => PART_BY_ID[p]).filter(Boolean).sort((a, b) => order[a.rarity] - order[b.rarity]);
  const sel = part ? PART_BY_ID[part] : null;
  return (
    <>
      <div className="bt-parts">
        {parts.map((p) => {
          const slots = showUpgrades ? SLOTS.filter((slot) => robot[slot] === p.id) : [];
          const badge = chosen === p.id ? '✓ on your robot' : slots.some((slot) => !cannotUpgrade(robot, slot)) ? '★ upgrade' : slots.length && MULTI.includes(p.id) ? '+ copy' : null;
          return (
            <button key={p.id} className={`bt-part ${p.rarity} ${part === p.id ? 'on' : ''} ${chosen === p.id ? 'chosen' : chosen ? 'aside' : ''}`} aria-pressed={part === p.id} disabled={!canUse(p.id)} onClick={() => onPick(p.id)}>
              <PartArt part={p.id} />
              <b>{p.name}</b>
              {badge && <em className="bt-owned">{badge}</em>}
            </button>
          );
        })}
      </div>
      <p className="bt-part-note" role="status">
        {sel?.note}
        {sel && STEEL.includes(sel.id) && <small>Steel: slower in magnet fields</small>}
      </p>
    </>
  );
}

/** Ten little blocks a rating. `was`: what to compare with, so gained blocks show green and lost ones orange. It stays put while
 *  you try things: a stock Boxy for the first build, last round's robot when tinkering. */
function Bars({ robot, was, candidates = [], compact }: { robot: Robot; was?: Robot; candidates?: EventDef[]; compact?: boolean }) {
  const keys = new Set(candidates.flatMap((c) => c.keys as string[]));
  const before = was && Object.fromEntries(bars(was).map((b) => [b.key, b.value]));
  return (
    <div className={`bt-bars ${compact ? 'compact' : ''}`}>
      {bars(robot).map((b) => {
        const old = before?.[b.key] ?? b.value;
        return (
          <div key={b.key} className={keys.has(b.key) ? 'key' : ''}>
            <span>{b.label}</span>
            <div className="bt-blocks" role="meter" aria-label={b.label} aria-valuemin={0} aria-valuemax={10} aria-valuenow={b.value}>
              {Array.from({ length: 10 }, (_, k) => <i key={k} className={k < Math.min(old, b.value) ? 'on' : k < b.value ? (b.cost ? 'loss' : 'gain') : k < old ? (b.cost ? 'gain' : 'loss') : ''} />)}
            </div>
            <b aria-hidden="true">{b.value}</b>
          </div>
        );
      })}
    </div>
  );
}

/** What the thumbs are doing, sent to the server as it changes. */
function useControls() {
  const now = useRef({ x: 0, y: 0, boost: false });
  const sent = useRef('');
  // The stick moves far more often than the live ticks (10 a second), so send at that pace, and only what changed.
  useEffect(() => {
    const t = setInterval(() => {
      const s = JSON.stringify(now.current);
      if (s === sent.current || (!sent.current && !now.current.x && !now.current.y && !now.current.boost)) return;
      sent.current = s;
      getNet().act('steer', now.current).catch(() => { sent.current = 'retry'; });
    }, 80);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** Remote control in a race: hold to go, hold to boost. Let go and the robot rolls to a stop. */
function PedalPad({ started, state, canBoost, charge, waiting, tug }: { started: boolean; state: number; canBoost: boolean; charge: number; waiting: boolean; tug: boolean }) {
  const now = useControls();
  const [held, setHeld] = useState({ go: false, boost: false });
  const press = (k: 'go' | 'boost', on: boolean) => {
    if (k === 'go') now.current.x = on ? 1 : 0;
    else now.current.boost = on;
    setHeld((h) => ({ ...h, [k]: on }));
    if (on && navigator.vibrate) navigator.vibrate(10);
  };
  const hold = (k: 'go' | 'boost') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); press(k, true); },
    onPointerUp: () => press(k, false),
    onPointerCancel: () => press(k, false),
    onLostPointerCapture: () => press(k, false),
  });
  if (state === ST.done) return <LookAtTV text="Finished!" />;
  if (state === ST.sunk) return <LookAtTV text="You sank!" />;
  const label = !started ? 'Get ready…' : waiting ? 'Your leg is coming up…' : state === ST.flipped ? 'Flipped over!' : state === ST.spin ? 'Spinning out!' : state === ST.stuck ? 'Stuck!' : state === ST.air ? 'Flying!' : charge <= 0 ? 'Battery flat!' : held.go ? 'Watch the TV!' : tug ? 'Hold to pull!' : 'Hold to go!';
  return (
    <div className="phone-stack bt-drive bt-pedals">
      <p className="phone-label">{label}</p>
      <div className="bt-charge" role="meter" aria-label="Battery" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(charge * 100)}><i style={{ width: `${charge * 100}%`, background: charge < 0.25 ? '#ef6f6c' : '#7ce38b' }} /><span>Battery</span></div>
      <div className="bt-pedal-row">
        {canBoost && <button className={`bt-manual-btn duck ${held.boost ? 'held' : ''}`} {...hold('boost')}>BOOST<small>uses battery</small></button>}
        <button className={`bt-manual-btn jump ${held.go ? 'held' : ''}`} {...hold('go')}><span aria-hidden="true">▶</span>{tug ? 'PULL' : 'GO'}<small>hold</small></button>
      </div>
    </div>
  );
}

/** Remote control: a stick that steers in the direction you push it on the TV, plus a boost button if the robot has one. */
function DrivePad({ started, state, canBoost }: { started: boolean; state: number; canBoost: boolean }) {
  const [at, setAt] = useState({ x: 0, y: 0 });
  const now = useControls();
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width * 0.36), y = -(e.clientY - r.top - r.height / 2) / (r.height * 0.36);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    x = Math.round(x * 100) / 100;
    y = Math.round(y * 100) / 100;
    Object.assign(now.current, { x, y });
    setAt({ x, y });
  };
  const stop = () => { Object.assign(now.current, { x: 0, y: 0 }); setAt({ x: 0, y: 0 }); };
  return (
    <div className="phone-stack bt-drive">
      <p className="phone-label">{!started ? 'Get ready…' : state === ST.flipped ? 'Flipped over!' : state === ST.spin ? 'Spinning out!' : state === ST.stuck ? 'Swimming back…' : 'You’re driving! Watch the TV.'}</p>
      <div className="bt-stick" role="application" aria-label="Steering stick" onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)} onPointerUp={stop} onPointerCancel={stop}>
        <i style={{ transform: `translate(calc(-50% + ${at.x * 36}cqw), calc(-50% - ${at.y * 36}cqw))` }} />
      </div>
      {canBoost && (
        <button className="bt-manual-btn duck bt-boost" onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); now.current.boost = true; }} onPointerUp={() => (now.current.boost = false)} onPointerCancel={() => (now.current.boost = false)}>
          BOOST<small>hold</small>
        </button>
      )}
    </div>
  );
}

/** Manual Mode controller: two big buttons. Presses go straight to the server (no busy lock), so mashing works. */
function ManualPad({ started, done, hits }: { started: boolean; done: boolean; hits: number }) {
  const press = (move: 'jump' | 'duck') => {
    if (navigator.vibrate) navigator.vibrate(10);
    getNet().act('manual', { move }).catch(() => {});
  };
  if (done) return <LookAtTV text="Finished!" sub={hits ? `${hits} hit${hits > 1 ? 's' : ''} on the way.` : 'Clean run!'} />;
  return (
    <div className="phone-stack bt-manual-pad">
      <p className="phone-label">{started ? 'Watch your lane on the TV!' : 'Get ready…'}</p>
      <button className="bt-manual-btn jump" onPointerDown={(e) => { e.preventDefault(); press('jump'); }}>JUMP<small>over logs</small></button>
      <button className="bt-manual-btn duck" onPointerDown={(e) => { e.preventDefault(); press('duck'); }}>DUCK<small>under bars</small></button>
    </div>
  );
}
