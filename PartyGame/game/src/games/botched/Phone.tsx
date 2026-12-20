// Botched phone controller: robot builder, tinkering, lobby stats and voting.
import { useEffect, useState } from 'react';
import { getNet } from '../../net';
import { BASES, EVENT_BY_ID, MULTI, PART_BY_ID, SLOTS, SLOT_NAME, UPGRADABLE, applyTinker, bars, cannotAdd, cannotUpgrade, extras, filledSlots, partsOf, type EventDef, type PartId, type Robot, type Slot } from '../../../shared/botched-rules';
import { ErrorText, LookAtTV, Waiting, usePlayers, useSend } from '../../ui/common';
import type { GameViewProps } from '../index';
import { RobotPic } from './Robot';
import { CourseArt, PartArt } from './WorkshopArt';
import './botched.css';

export function BotchedPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const color = snap.you?.color ?? '#888';
  const { send, busy, error } = useSend();
  const robot: Robot = v.robot ?? {};
  const get = usePlayers(snap);
  const mates: string[] = v.teammates ?? [];
  const teamHint = mates.length > 0 && <p className="hint bt-team-hint">Building with {mates.map((m) => get(m)?.name ?? '?').join(' & ')}. You share one robot: either of you can change it.</p>;

  switch (v.phase) {
    case 'intro':
      return <LookAtTV text="Botched!" sub="Read the rules on the TV. You'll build a robot next." />;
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
          <Builder robot={robot} hand={v.hand ?? []} color={color} limit={v.limit} busy={busy} error={error} onChange={(r, ready) => send('build', { robot: r, ready })} />
        </>
      );
    case 'modify':
      return (
        <>
          {teamHint}
          <Modify robot={robot} color={color} v={v} send={send} busy={busy} error={error} />
        </>
      );
    case 'reveal':
    case 'lobby':
      return (
        <div className="phone-task bt-phone-pane">
          <p className="phone-label">{v.phase === 'lobby' ? 'Make your case: which event suits your robot?' : 'Your robot'}</p>
          <div className="bt-workbench" style={{ borderTopColor: color }}><RobotPic robot={robot} color={color} size={240} /></div>
          <Bars robot={robot} candidates={v.candidates} />
        </div>
      );
    case 'vote':
      return (
        <div className="phone-task bt-phone-pane">
          <p className="phone-label">Which event?</p>
          <div className="bt-event-vote">
            {(v.candidates as EventDef[]).map(c => (
              <button key={c.id} className="bt-cand" data-event={c.id} aria-pressed={v.voted === c.id} disabled={busy}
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
        return <LookAtTV text={`${EVENT_BY_ID[v.event as 'drag']?.name ?? 'Event'} · ${stage}`} sub={v.racing ? 'Your robot is in this one. Watch the TV.' : v.stage === 'final' ? 'You missed the final. Cheer anyway.' : 'Your robot races in the other heat.'} />;
      }
      return <LookAtTV text={`${EVENT_BY_ID[v.event as 'drag']?.name ?? 'Event'} in progress`} sub="Watch your robot on the TV." />;
    case 'heat':
      return <LookAtTV text={!v.ran ? 'Heat results' : v.through ? "You're in the final!" : `Out in the heat (${v.place}${ord(v.place)})`} sub={v.ran ? undefined : v.through ? 'Your robot made the final.' : 'Your heat is still to come.'} />;
    case 'results':
      return <LookAtTV text={v.mine ? `You placed ${v.mine.place}${ord(v.mine.place)}` : 'Results'} sub={v.mine ? `${v.mine.label} · +${Math.round(v.mine.points)}` : undefined} />;
    default:
      return <LookAtTV />;
  }
}

const ord = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');

/** Tap a part, then a glowing spot on the robot. Tap a filled spot to clear it. */
function Builder({ robot, hand, color, limit, busy, error, onChange }: { robot: Robot; hand: PartId[]; color: string; limit: number; busy: boolean; error: string | null; onChange: (r: Robot, ready: boolean) => void }) {
  const [part, setPart] = useState<PartId | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const count = extras(robot);
  const fits = part ? PART_BY_ID[part].slots.filter((s) => !cannotAdd(robot, part, s, limit)) : [];
  const onSlot = (s: Slot) => {
    if (robot[s]) {
      const r = { ...robot };
      delete r[s];
      setMsg(`Removed ${PART_BY_ID[robot[s]!].name}.`);
      return onChange(r, false);
    }
    if (!part) return setMsg('Pick a part first.');
    const why = cannotAdd(robot, part, s, limit);
    if (why) return setMsg(why);
    setMsg(null);
    setPart(null);
    onChange({ ...robot, [s]: part }, false);
  };
  return (
    <div className="phone-task bt-phone-pane">
      <header className="bt-workhead"><h2>Build your robot</h2><span>{count} / {limit} parts</span></header>
      <div className="bt-workbench" style={{ borderTopColor: color }}>
        <RobotPic robot={robot} color={color} size={300} onSlot={onSlot} highlight={fits} />
      </div>
      <div className="bt-bases">
        {BASES.map((b) => (
          <button key={b.id} className={`bt-base ${(robot.base ?? 'box') === b.id ? 'on' : ''}`} aria-pressed={(robot.base ?? 'box') === b.id} disabled={busy} onClick={() => onChange({ ...robot, base: b.id }, false)} title={b.good}>
            <RobotPic robot={{ base: b.id }} color={color} size={76} compact />
            <b>{b.name}</b>
          </button>
        ))}
      </div>
      {(msg || !part) && <p className="hint bt-work-hint">{msg ?? `${BASES.find((b) => b.id === (robot.base ?? 'box'))?.good}. Pick a part, then a spot.`}</p>}
      <PartGrid hand={hand} robot={robot} limit={limit} part={part} onPick={(p) => setPart(part === p ? null : p)} canUse={(p) => PART_BY_ID[p].slots.some((s) => !cannotAdd(robot, p, s, limit))} />
      <button className="btn bt-commit" disabled={busy} onClick={() => onChange(robot, true)}>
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
  const targets = (p: PartId) => SLOTS.filter((s) => (mid[s] === p ? !cannotUpgrade(mid, s) : PART_BY_ID[p].slots.includes(s) && !cannotAdd(mid, p, s, v.limit)));
  const res = applyTinker(robot, { removes, add: add ?? undefined }, hand);
  const preview = 'robot' in res ? res.robot : mid;
  const fits = part ? targets(part) : [];
  const onSlot = (s: Slot) => {
    setMsg(null);
    if (add?.slot === s) return setAdd(null);
    if (part && fits.includes(s)) {
      setAdd({ part, slot: s });
      return setPart(null);
    }
    if (robot[s]) {
      if (add && removes.includes(s) === false && add.slot === s) return;
      setRemoves((r) => (r.includes(s) ? r.filter((x) => x !== s) : [...r, s]));
      if (add) setAdd(null); // removals can change where the add fits, so pick it again
      return;
    }
    setMsg(part ? "That part can't go there." : 'Pick a part from the crate, or tap one of yours to remove it.');
  };
  const label = 'label' in res ? res.label : '';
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
      {removes.length > 0 && (
        <div className="bt-removing">
          {removes.map((s) => (
            <button key={s} className="bt-chip" onClick={() => setRemoves((r) => r.filter((x) => x !== s))}>
              ✕ {PART_BY_ID[robot[s]!]?.name} <small>(undo)</small>
            </button>
          ))}
        </div>
      )}
      <p className="hint">
        {msg ??
          (part
            ? upgradeHere.length
              ? `Tap its own spot to upgrade it (★2), or another glowing spot${MULTI.includes(part) ? ' for a second copy' : ''}.`
              : 'Tap a glowing spot.'
            : add
              ? `${PART_BY_ID[add.part].name} → ${SLOT_NAME[add.slot]}. Tap it again to take it back.`
              : 'Tap your parts to remove them (any number). Then add or upgrade one part.')}
      </p>
      <PartGrid hand={hand} robot={mid} limit={v.limit} part={part} onPick={(p) => setPart(part === p ? null : p)} canUse={(p) => targets(p).length > 0} owned={partsOf(robot)} />
      <div className="bt-modes">
        <button className="btn" disabled={busy || !label} onClick={() => send('modify', { op: 'set', removes, add })}>
          {label ? 'Lock it in' : 'Pick a change'}
        </button>
        <button className="btn small ghost" disabled={busy} onClick={() => send('modify', { op: 'pass' })}>
          Leave it as is
        </button>
      </div>
      <ErrorText error={error ?? ('error' in res && (removes.length || add) ? res.error : null)} />
    </div>
  );
}

/** This round's crate shows illustrated parts and the details for the selected part. */
function PartGrid({ hand, robot, limit, part, onPick, canUse, owned = [] }: { hand: PartId[]; robot: Robot; limit: number; part: PartId | null; onPick: (p: PartId) => void; canUse?: (p: PartId) => boolean; owned?: PartId[] }) {
  const order = { rare: 0, uncommon: 1, common: 2 } as const;
  const parts = hand.map((p) => PART_BY_ID[p]).filter(Boolean).sort((a, b) => order[a.rarity] - order[b.rarity]);
  const sel = part ? PART_BY_ID[part] : null;
  return (
    <>
      {sel && (
        <div className={`bt-part-info ${sel.rarity}`}>
          <b>
            <PartArt part={sel.id} size={38} /> {sel.name}
          </b>
          <span className="up">+ {sel.good}</span>
          <span className="down">− {sel.bad}</span>
          <small>
            Tap a glowing spot ({sel.where}).{UPGRADABLE.includes(sel.id) ? ' Upgradable once.' : ''}
            {MULTI.includes(sel.id) ? ' Can stack copies.' : ''}
          </small>
        </div>
      )}
      <div className="bt-parts">
        {parts.map((p) => (
          <button key={p.id} className={`bt-part ${p.rarity} ${part === p.id ? 'on' : ''}`} aria-pressed={part === p.id} disabled={canUse ? !canUse(p.id) : !p.slots.some((s) => !cannotAdd(robot, p.id, s, limit))} onClick={() => onPick(p.id)}>
            <PartArt part={p.id} />
            <b>{p.name}</b>
            {owned.includes(p.id) && <em className="bt-owned">{UPGRADABLE.includes(p.id) ? '★ upgrade' : '+ copy'}</em>}
          </button>
        ))}
      </div>
    </>
  );
}

function Bars({ robot, candidates = [], compact }: { robot: Robot; candidates?: EventDef[]; compact?: boolean }) {
  const keys = new Set(candidates.flatMap((c) => c.keys as string[]));
  return (
    <div className={`bt-bars ${compact ? 'compact' : ''}`}>
      {bars(robot).map((b) => (
        <div key={b.key} className={keys.has(b.key) ? 'key' : ''}>
          <span>{b.label}</span>
          <div className="bt-meter" role="meter" aria-label={b.label} aria-valuemin={0} aria-valuemax={10} aria-valuenow={b.value}>
            <i style={{ width: `${b.value * 10}%` }} />
          </div>
          <b aria-hidden="true">{b.value.toFixed(1)}</b>
        </div>
      ))}
    </div>
  );
}
