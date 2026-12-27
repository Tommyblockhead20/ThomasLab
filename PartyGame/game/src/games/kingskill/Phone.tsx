// King of the Skill phone controller. Times every answer locally (ms since the question appeared).
import { useEffect, useRef, useState } from 'react';
import { CATEGORY_ICONS, CATEGORY_NAMES } from '../../../shared/kingskill-names';
import { getNet } from '../../net';
import { Avatar, ErrorText, LookAtTV, NumberEntry, RankList, TextEntry, Waiting, useAtDeadline, usePlayers, useSend } from '../../ui/common';
import type { GameViewProps } from '../index';
import { points } from './Screen';
import { GeoMap, loadWorld } from '../../ui/GeoMap';

// Before anyone asks for it: a phone on a weak connection shouldn't wait for its map with the clock running.
void loadWorld().catch(() => {});

export function KingPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const { send, busy, error } = useSend();
  const nm = (id?: string) => (id ? (get(id)?.name ?? '?') : '?');
  switch (v.phase) {
    case 'handoff':
      return <LookAtTV text={v.isSolo ? 'You’re up!' : `${nm(v.solo)} takes the hill`} />;
    case 'pick':
      if (!v.isSolo) return <LookAtTV text={`${nm(v.solo)} is picking a category`} />;
      return (
        <div className="phone-task">
          <p className="phone-label">Pick your category</p>
          <div className="ks-cats">
            {v.offered.map((c: string) => (
              <button key={c} className="choice" disabled={busy} onClick={() => send('pick', { cat: c })}>
                {CATEGORY_ICONS[c]} {CATEGORY_NAMES[c]}
              </button>
            ))}
          </div>
          <ErrorText error={error} />
        </div>
      );
    case 'question':
      if (v.answered && v.question.run) return <div className="phone-task"><RunMarks q={v.question} /><ol className="ks-run-list">{v.question.run.map((x: any, k: number) => <li key={k}><span>{x.name}</span><b>{x.text}</b></li>)}</ol><Waiting text={`${v.question.marks.filter(Boolean).length} of ${v.question.marks.length} right`} sub={v.isSolo ? 'Hold the hill…' : undefined} /></div>;
      if (v.answered && v.froze) return <div className="ks-iceblock"><b className="ks-cost">{points(v.cost)}</b><LookAtTV mood="shock" text="You froze your side!" /></div>;
      if (v.answered) return <Waiting text={`Locked in: ${v.mine}`} sub={v.isSolo ? 'Hold the hill…' : undefined} />;
      return <Question key={v.question.seq} v={v} send={send} busy={busy} error={error} />;
    case 'jackpot':
      if (!v.isSolo) return <LookAtTV text={`${nm(v.solo)} is deciding…`} />;
      return (
        <div className="phone-task">
          <p className="phone-label">Five in a row!</p>
          <button className="btn big" disabled={busy} onClick={() => send('jackpot', { choice: 'bank' })}>
            Bank +{v.streakPts}
          </button>
          <button className="btn big ghost" disabled={busy} onClick={() => send('jackpot', { choice: 'double' })}>
            Double or nothing (+{v.streakPts * 2})
          </button>
          <ErrorText error={error} />
        </div>
      );
    case 'reveal':
    case 'retired': {
      const r = v.mineResult;
      const top = r ? (r.correct === true ? 'Right' : r.correct === false ? 'Wrong' : r.miss ?? '') : 'No answer';
      return <LookAtTV text={`${top}${r?.points ? ` · ${points(r.points)}` : ''}`} sub={v.answer ? `Answer: ${v.answer}` : undefined} />;
    }
    default:
      return <LookAtTV />;
  }
}

/** An answer tapped while the buttons are still closed goes off this long after they open, so being quick by hand is never worse. */
const QUEUED = 600;
/** Each phone starts its own clock when the question shows up, so a slow connection costs nothing. One that comes back to a question already
 *  going (after a pause, a reload or a nap) goes by the server's instead, or it would sit through the reading time all over again. */
const LATE = 1500;
/**
 * The buttons say it all: they fill up while the question is being read, and frost over when somebody on your side guesses wrong. Tapping one early
 * is fine. It waits its turn, and can be changed until it goes. The ones that waited go off in the order they were tapped.
 */
function Question({ v, send, busy, error }: { v: any; send: ReturnType<typeof useSend>['send']; busy: boolean; error: string | null }) {
  const q = v.question, get = usePlayers(getNet().state.snap!), king = get(v.solo);
  const t0 = useRef(performance.now() - (q.asked > LATE ? q.asked : 0)), [now, setNow] = useState(0), [queued, setQueued] = useState<{ value: any; tap: number; due: number } | null>(null), sent = useRef(false);
  useEffect(() => {
    const h = setInterval(() => setNow(performance.now() - t0.current), 50);
    return () => clearInterval(h);
  }, []);
  // A phone that slept through part of it catches up, rather than holding its buttons shut.
  useEffect(() => { if (!q.run && q.asked > performance.now() - t0.current + LATE) t0.current = performance.now() - q.asked; }, [q.asked]);
  const at = () => performance.now() - t0.current, race = q.type !== 'closest' && !v.isSolo;
  const ice = race ? (v.freezes as { ms: number; by: string }[]).filter((f) => now >= f.ms && now < f.ms + v.freezeMs).at(-1) : undefined;
  const locked = race && now < q.readMs, open = !locked && !ice;
  const go = (value: any, tap = at(), ms = tap) => {
    if (sent.current) return;
    sent.current = true;
    void send('answer', { seq: q.seq, ms: Math.max(150, Math.round(ms)), tap: Math.round(tap), value }).then((ok) => { if (!ok) sent.current = false; });
  };
  /** Whatever is tapped early goes off once the buttons have opened, or thawed (matching THAW_MS on the server). */
  const hold = (value: any) => { const tap = at(); setQueued({ value, tap, due: Math.round(ice ? ice.ms + v.freezeMs + 100 + (100 * (tap - ice.ms)) / v.freezeMs : q.readMs + QUEUED + (100 * tap) / q.readMs) }); };
  const tap = (value: any) => (!race || open ? go(value) : queued?.value === value ? setQueued(null) : hold(value));
  useEffect(() => { if (queued && now >= queued.due) go(queued.value, queued.tap, queued.due); });
  useAtDeadline(() => { if (queued && !locked) go(queued.value, queued.tap, queued.due); }, 250);
  const state = locked ? 'locked' : ice ? 'iced' : '';
  let input: React.ReactNode = null;
  if (q.type === 'choice')
    input = (
      <div className={`choices ks-answers ${state}`} style={{ '--read': locked ? now / q.readMs : 1 } as React.CSSProperties}>
        {q.options.map((o: string, k: number) => (
          <button key={k} className={`choice ${queued?.value === k ? 'queued' : ''}`} disabled={busy} onClick={() => tap(k)}>
            <span>{o}</span>
          </button>
        ))}
        {ice && <div key={ice.ms} className="ks-ice"><Avatar p={get(ice.by)} size="md" /></div>}
      </div>
    );
  else if (q.type === 'typed')
    input = (
      <div className={`ks-answers ks-typed ${state} ${queued ? 'queued' : ''}`} style={{ '--read': locked ? now / q.readMs : 1 } as React.CSSProperties}>
        <TextEntry max={30} busy={busy} onSubmit={(t) => { if (open || !race) go(t); else hold(t); return false; }} onEdit={() => setQueued(null)} label="Buzz" submitAtDeadline={!locked} />
      </div>
    );
  else if (q.kind === 'location') input = <PinInput onSubmit={go} busy={busy} />;
  else if (q.run) input = <RunInput q={q} t0={t0.current} send={send} busy={busy} />;
  else if (q.kind === 'order') input = <RankList items={q.items.map((it: any) => ({ value: String(it.i), label: it.label }))} top="First" bottom="Last" busy={busy} onSubmit={(o) => go(o.map(Number))} />;
  else input = <NumberEntry min={q.min} max={q.max} unit={q.unit} step={q.kind === 'year' || q.kind === 'percent' ? 1 : 0.01} busy={busy} onSubmit={go} />;
  return (
    <div className="phone-task">
      <div className={`ks-side ${v.isSolo ? 'king' : 'mob'}`}>
        <span className="ks-target"><i aria-hidden>👑</i><Avatar p={king} size="md" showName={false} badge={v.kingIn ? '✓' : undefined} /></span>
        <b>{v.isSolo ? 'You’re on the hill' : `Beat ${king?.name ?? 'the king'}`}{q.graceMs && !v.isSolo ? <em>+{q.graceMs / 1000} s</em> : null}{q.type === 'choice' && !v.isSolo ? <em className="ks-risk">❄️ {points(v.cost)}</em> : null}</b>
      </div>
      <h2 className="phone-q">{q.q}</h2>
      {input}
      <ErrorText error={error} />
    </div>
  );
}

/** One dot per guess: right, wrong, or still to come. */
function RunMarks({ q }: { q: any }) {
  return (
    <div className="ks-run-marks">
      {q.run.slice(1).map((_: any, k: number) => {
        const m = q.marks[k];
        return <span key={k} className={`ks-mark ${m === true ? 'yes' : m === false ? 'no' : 'void'}`}>{m === true ? '✓' : m === false ? '✗' : ''}</span>;
      })}
    </div>
  );
}

/** Higher or lower. The clock stops from each tap until the server has shown the number, so a slow connection costs nothing. */
function RunInput({ q, t0, send, busy }: { q: any; t0: number; send: ReturnType<typeof useSend>['send']; busy: boolean }) {
  const k: number = q.marks.length, waited = useRef(0), tapped = useRef<number | null>(null);
  const resume = () => {
    if (tapped.current != null) waited.current += performance.now() - tapped.current;
    tapped.current = null;
  };
  useEffect(resume, [k]);
  const from = q.run[k], next = q.run[k + 1], dates = q.up === 'After';
  const [gone, setGone] = useState<{ k: number; up: boolean } | null>(null);
  const go = (up: boolean) => {
    if (tapped.current != null) return;
    const at = performance.now();
    tapped.current = at;
    setGone({ k, up });
    void send('step', { seq: q.seq, k, up, ms: Math.max(150, Math.round(at - t0 - waited.current)) }, true).then((ok) => { if (!ok) { setGone(null); resume(); } });
  };
  if (!next) return null;
  const pick = (up: boolean) => (
    <button className={`ks-way ${up ? 'up' : 'down'} ${gone?.k === k && gone.up === up ? 'taken' : ''}`} disabled={busy} onClick={() => go(up)}>
      <i aria-hidden>{dates ? (up ? '▶' : '◀') : up ? '▲' : '▼'}</i>{up ? q.up : q.down}
    </button>
  );
  return (
    <>
      <RunMarks q={q} />
      {/* The new one hangs over a scale with the known one in the middle: more is above it and less below, or for dates, later is to the right. */}
      <div className="ks-new" key={`n${k}`}><b>{next.name}</b></div>
      <div className={`ks-scale ${dates ? 'across' : ''}`}>
        {pick(!dates)}
        <div key={k} className={`ks-known ${k ? (q.marks[k - 1] ? 'yes' : 'no') : ''}`}>
          <span>{from.name}</span>
          <b>{from.text}</b>
        </div>
        {pick(dates)}
      </div>
    </>
  );
}

function PinInput({ onSubmit, busy }: { onSubmit: (p: { lat: number; lng: number }) => void; busy: boolean }) {
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const sent = useRef(false);
  const lock = () => {
    if (pin && !sent.current) {
      sent.current = true;
      onSubmit(pin);
    }
  };
  useAtDeadline(lock); // a dropped pin counts even if time runs out before "Lock in"
  return (
    <>
      <GeoMap className="tall" onPin={setPin} pin={pin} />
      <button className="btn big" disabled={!pin || busy} onClick={() => ((sent.current = false), lock())}>
        {pin ? 'Lock in pin' : 'Drop a pin'}
      </button>
    </>
  );
}
