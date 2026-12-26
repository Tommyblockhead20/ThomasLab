// King of the Skill phone controller. Times every answer locally (ms since the question appeared).
import { useEffect, useRef, useState } from 'react';
import { CATEGORY_ICONS, CATEGORY_NAMES } from '../../../shared/kingskill-names';
import { ErrorText, LookAtTV, NumberEntry, TextEntry, Waiting, useAtDeadline, usePlayers, useSend } from '../../ui/common';
import type { GameViewProps } from '../index';
import { WorldMap } from './WorldMap';
import { AnswerStyle } from './Screen';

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
      const top = r ? (r.void ? (r.correct ? 'Right, but frozen' : 'Frozen out') : r.correct === true ? 'Right' : r.correct === false ? 'Wrong' : r.miss ?? '') : 'No answer';
      return <LookAtTV text={`${top}${r?.points ? ` · +${r.points}` : ''}`} sub={v.answer ? `Answer: ${v.answer}` : undefined} />;
    }
    default:
      return <LookAtTV />;
  }
}

function Question({ v, send, busy, error }: { v: any; send: ReturnType<typeof useSend>['send']; busy: boolean; error: string | null }) {
  const q = v.question;
  const t0 = useRef(performance.now());
  const [now, setNow] = useState(0);
  useEffect(() => {
    const h = setInterval(() => setNow(performance.now() - t0.current), 50);
    return () => clearInterval(h);
  }, []);
  const lockLeft = v.isSolo ? 0 : Math.max(0, q.readMs - now);
  const frozen = !v.isSolo && (v.freezes as number[]).some((f) => now >= f && now < f + v.freezeMs);
  const go = (value: any) => send('answer', { seq: q.seq, ms: Math.max(150, Math.round(performance.now() - t0.current)), value });
  // The server allows 100 ms of slack, so the buttons open a touch early rather than eating a click right at zero.
  const blocked = busy || lockLeft > 100;
  // The status line always takes up its space (blank when there's nothing to say), so the buttons never jump.
  const status = lockLeft > 0 ? `Wait… ${(lockLeft / 1000).toFixed(1)}` : frozen ? 'Frozen: an answer now can’t knock them off, but a right one still scores.' : q.graceMs ? `Your time gets +${q.graceMs / 1000} s against the king.` : '';
  // What a wild guess costs, for as long as there is nothing more urgent to say.
  const risk = v.isSolo ? 'Wrong and you fall.' : q.type === 'choice' ? `One try. A wrong pick freezes your whole side for ${v.freezeMs / 1000} s.` : 'One try, so make it count.';
  const head = (
    <>
      <p className="ks-role">{v.isSolo ? 'You’re on the hill' : 'Knock them off'}{q.don ? ' · Double or nothing' : ''}</p>
      <AnswerStyle q={q} />
      {!q.run && <p className="phone-label">{q.q}</p>}
      {q.type !== 'closest' && <p className="ks-lock">{lockLeft > 0 ? `${status} ` : status}{(!status || lockLeft > 0) && <span className="ks-risk">{risk}</span>}</p>}
    </>
  );
  let input: React.ReactNode = null;
  if (q.type === 'choice')
    input = (
      <div className="choices">
        {q.options.map((o: string, k: number) => (
          <button key={k} className="choice" disabled={blocked} onClick={() => go(k)}>
            {o}
          </button>
        ))}
      </div>
    );
  else if (q.type === 'typed') input = lockLeft > 100 ? null : <TextEntry max={30} busy={blocked} onSubmit={(t) => void go(t)} label="Buzz in" />;
  else if (q.kind === 'location') input = <PinInput onSubmit={go} busy={busy} />;
  else if (q.run) input = <RunInput q={q} t0={t0.current} send={send} busy={busy} />;
  else if (q.kind === 'order') input = <OrderInput items={q.items} onSubmit={go} busy={busy} />;
  else input = <NumberEntry min={q.min} max={q.max} unit={q.unit} step={q.kind === 'year' || q.kind === 'percent' ? 1 : 0.01} busy={busy} onSubmit={go} />;
  return (
    <div className="phone-task">
      {head}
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
  const from = q.run[k], next = q.run[k + 1];
  const go = (up: boolean) => {
    if (tapped.current != null) return;
    const at = performance.now();
    tapped.current = at;
    void send('step', { seq: q.seq, k, up, ms: Math.max(150, Math.round(at - t0 - waited.current)) }, true).then((ok) => { if (!ok) resume(); });
  };
  if (!next) return null;
  return (
    <>
      <RunMarks q={q} />
      <div className="ks-run-pair" key={k}>
        <div className={`ks-run-from ${k ? (q.marks[k - 1] ? 'yes' : 'no') : ''}`}>
          {k > 0 && <small>{q.marks[k - 1] ? '✓ Right!' : '✗ Wrong.'}</small>}
          <span>{from.name}</span>
          <b>{from.text}</b>
        </div>
        <p className="ks-run-ask">{q.q}</p>
        <div className="ks-run-next"><small>{k + 1} of {q.run.length - 1}</small><span>{next.name}</span></div>
      </div>
      <div className="ks-run-btns">
        <button className="btn big" disabled={busy} onClick={() => go(false)}><RunArrow word={q.down} />{q.down}<small>{q.up === 'After' ? '' : 'than '}{from.name}</small></button>
        <button className="btn big" disabled={busy} onClick={() => go(true)}><RunArrow word={q.up} up />{q.up}<small>{q.up === 'After' ? '' : 'than '}{from.name}</small></button>
      </div>
    </>
  );
}

/** Up for the bigger number, down for the smaller one; dates point back and forward instead. */
function RunArrow({ word, up }: { word: string; up?: boolean }) {
  return <i aria-hidden="true">{word === 'After' ? '▶' : word === 'Before' ? '◀' : up ? '▲' : '▼'}</i>;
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
      <WorldMap onPin={setPin} pin={pin} />
      <button className="btn big" disabled={!pin || busy} onClick={() => ((sent.current = false), lock())}>
        Lock in pin
      </button>
    </>
  );
}

function OrderInput({ items, onSubmit, busy }: { items: { i: number; label: string }[]; onSubmit: (order: number[]) => void; busy: boolean }) {
  const [order, setOrder] = useState<number[]>([]);
  const sent = useRef(false);
  const lock = () => {
    if (order.length === items.length && !sent.current) {
      sent.current = true;
      onSubmit(order);
    }
  };
  useAtDeadline(lock);
  return (
    <>
      <p className="hint">Tap them in order, first to last.</p>
      <div className="choices">
        {items.map((it) => {
          const k = order.indexOf(it.i);
          return (
            <button key={it.i} className={`choice ${k >= 0 ? 'picked' : ''}`} disabled={busy} onClick={() => setOrder(k >= 0 ? order.filter((x) => x !== it.i) : [...order, it.i])}>
              {k >= 0 ? `${k + 1}. ` : ''}
              {it.label}
            </button>
          );
        })}
      </div>
      <button className="btn big" disabled={order.length !== items.length || busy} onClick={() => ((sent.current = false), lock())}>
        Lock in order
      </button>
    </>
  );
}
