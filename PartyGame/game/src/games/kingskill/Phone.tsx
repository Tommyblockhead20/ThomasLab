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
      return <LookAtTV text={`${top}${r?.points ? ` · +${r.points}` : ''}`} sub={`Answer: ${v.answer}`} />;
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
  const head = (
    <>
      <p className="ks-role">{v.isSolo ? 'You’re on the hill' : 'Knock them off'}{q.don ? ' · Double or nothing' : ''}</p>
      <AnswerStyle q={q} />
      <p className="phone-label">{q.q}</p>
      {q.type !== 'closest' && !v.isSolo && <p className="ks-lock">{status || ' '}</p>}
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
  else if (q.type === 'typed') input = lockLeft > 100 ? null : <TextEntry max={20} busy={blocked} onSubmit={(t) => void go(t)} label="Buzz in" />;
  else if (q.kind === 'location') input = <PinInput onSubmit={go} busy={busy} />;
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
