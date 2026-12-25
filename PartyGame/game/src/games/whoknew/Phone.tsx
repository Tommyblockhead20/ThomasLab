// Who Knew? phone controller.
import { useState } from 'react';
import { ChoiceList, ErrorText, LookAtTV, NumberEntry, RankList, TextEntry, Waiting, useAtDeadline, useSend } from '../../ui/common';
import type { GameViewProps } from '../index';
import { BetPhone } from './Bets';
import { SpecialPhone } from './Specials';

export function WhoKnewPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const { send, busy, error } = useSend();
  const me = snap.you?.id;

  if (v.special) return <SpecialPhone snap={snap} v={v} />;
  switch (v.phase) {
    case 'ask':
      if (!v.ask) return <Waiting text="Thanks! Waiting for everyone else…" />;
      return <BankAsk key={v.ask.id} q={v.ask} n={v.n} total={v.total} skipsLeft={v.skipsLeft ?? 0} busy={busy} error={error} onSend={(value) => send('bank', { id: v.ask.id, value })} />;
    case 'question': {
      const q = v.q;
      if (!q) return <LookAtTV />;
      if (v.answered) return <Waiting />;
      if (q.brake === me)
        return (
          <div className="phone-task">
            <p className="phone-label">Spotlight: this one is about you</p>
            <h2 className="phone-q">{q.text}</h2>
            <p className="hint">You can't score on it. Instead: how many of the others will get it right? Exact = 50, off by one = 25.</p>
            <ChoiceList options={Array.from({ length: v.players ?? 2 }, (_, i) => ({ value: String(i), label: String(i) }))} onPick={(n) => send('answer', { value: Number(n) })} disabled={busy} />
            <ErrorText error={error} />
          </div>
        );
      return (
        <div className="phone-task">
          <p className="phone-label">
            Round {q.round} · Question {q.n} of {q.total}{q.mult > 1 ? ` · ${q.mult}× points` : ''}
          </p>
          <h2 className="phone-q">{q.text}</h2>
          <Answer q={q} me={me} busy={busy} onSend={(data) => send('answer', data)} />
          <ErrorText error={error} />
        </div>
      );
    }
    case 'reveal':
      if (v.brake) return <LookAtTV text={v.brake.bonus ? `Good read! +${v.brake.bonus}` : `${v.brake.hits} got it. You guessed ${v.brake.guess ?? 'nothing'}.`} />;
      if (v.team) return <LookAtTV text={`${v.answered ? (v.points ? `You: +${v.points}. ` : 'You missed. ') : "You didn't answer. "}Team +${v.team.gain}${v.team.both ? ' (both!)' : ''} · total ${v.team.total}`} />;
      if (!v.answered) return <LookAtTV text="You didn't answer that one." />;
      return <LookAtTV text={v.points ? `+${v.points} points${v.closest ? ' (closest guess!)' : ''}` : 'No points this time.'} />;
    case 'betGuess':
    case 'betPlace':
    case 'betReveal':
      return <BetPhone v={v} />;
    default:
      return <LookAtTV />;
  }
}

function Answer({ q, me, busy, onSend }: { q: any; me?: string; busy: boolean; onSend: (data: unknown) => void }) {
  if (q.input === 'pick')
    return (
      <ChoiceList
        options={q.options.filter((o: any) => !(q.noSelf && o.value === me)).map((o: any) => ({ value: o.value, label: o.player === me ? `${o.label} (you)` : o.label }))}
        onPick={(value) => onSend({ value })}
        disabled={busy}
      />
    );
  if (q.input === 'rank') {
    const [top, bottom] = String(q.unit ?? 'first to last').split(' to ');
    return <RankList items={q.options.map((o: any) => ({ value: o.value, label: o.player === me ? `${o.label} (you)` : o.label }))} top={top} bottom={bottom} busy={busy} onSubmit={(order) => onSend({ order })} />;
  }
  if (q.input === 'multi') return <MultiPick options={q.options.map((o: any) => ({ value: o.value, label: o.player === me ? `${o.label} (you)` : o.label }))} count={q.pickCount} busy={busy} onSubmit={(values) => onSend({ values })} />;
  if (q.input === 'match') return <MatchEntry left={q.left} right={q.right} busy={busy} onSubmit={(pairs) => onSend({ pairs })} />;
  const decimals = q.category === 'math'; // counts, hours and miles are whole numbers; close guesses still score
  return <NumberEntry key={q.n} unit={q.unit} min={q.min} max={q.max} step={decimals ? 0.1 : 1} busy={busy} onSubmit={(value) => onSend({ value })} />;
}

/** Tap a player, then tap their answer. Each answer is used once. */
function MatchEntry({ left, right, busy, onSubmit }: { left: { value: string; label: string }[]; right: { value: string; label: string }[]; busy: boolean; onSubmit: (pairs: Record<string, string>) => void }) {
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<string | null>(left[0]?.value ?? null);
  const used = new Set(Object.values(pairs));
  const pickRight = (r: string) => {
    if (!sel) return;
    const next = { ...pairs };
    for (const k of Object.keys(next)) if (next[k] === r) delete next[k];
    next[sel] = r;
    setPairs(next);
    setSel(left.find((l) => !next[l.value])?.value ?? null);
  };
  const done = left.every((l) => pairs[l.value]);
  return (
    <div className="wk-matchentry">
      <p className="hint">Tap a player, then their answer.</p>
      <div className="choices">
        {left.map((l) => (
          <button key={l.value} className={`choice ${sel === l.value ? 'on' : ''}`} onClick={() => setSel(l.value)}>
            <span>{l.label}</span>
            <small>{pairs[l.value] ? right.find((r) => r.value === pairs[l.value])?.label : '—'}</small>
          </button>
        ))}
      </div>
      <div className="pf-choices">
        {right.map((r) => (
          <button key={r.value} className={`choice ${used.has(r.value) ? 'used' : ''}`} disabled={!sel} onClick={() => pickRight(r.value)}>
            {r.label}
          </button>
        ))}
      </div>
      <button className="btn big" disabled={!done || busy} onClick={() => onSubmit(pairs)}>
        Lock in matches
      </button>
    </div>
  );
}

/** Toggle players on and off, then lock in. With a count, exactly that many. */
function MultiPick({ options, count, busy, onSubmit }: { options: { value: string; label: string }[]; count?: number; busy: boolean; onSubmit: (values: string[]) => void }) {
  const [on, setOn] = useState<string[]>([]);
  const toggle = (v: string) => setOn((o) => (o.includes(v) ? o.filter((x) => x !== v) : count && o.length >= count ? [...o.slice(1), v] : [...o, v]));
  const ok = count ? on.length === count : true;
  return (
    <div>
      <p className="hint">{count ? `Pick ${count}.` : 'Tap everyone who fits. Leaving people out is an answer too.'}</p>
      <div className="choices">
        {options.map((o) => (
          <button key={o.value} className={`choice ${on.includes(o.value) ? 'on' : ''}`} onClick={() => toggle(o.value)}>
            <span>
              {on.includes(o.value) ? '✓ ' : ''}
              {o.label}
            </span>
          </button>
        ))}
      </div>
      <button className="btn big" disabled={!ok || busy} onClick={() => onSubmit(on)}>
        Lock in{count ? '' : ` (${on.length})`}
      </button>
    </div>
  );
}

/** One question about yourself, from the in-game question bank. */
export function BankAsk({ q, n, total, skipsLeft, busy, error, onSend }: { q: any; n: number; total: number; skipsLeft: number; busy: boolean; error: string | null; onSend: (value: unknown) => void }) {
  return (
    <div className="phone-task">
      <p className="phone-label">
        About you · {n} of {total}
      </p>
      <h2 className="phone-q">{q.ask}</h2>
      {q.kind === 'num' && <NumAsk q={q} busy={busy} onSend={onSend} />}
      {q.kind === 'scale' && (
        <div className="wk-scale">
          <div className="wk-scale-btns">
            {Array.from({ length: 10 }, (_, i) => (
              <button key={i} className="choice" disabled={busy} onClick={() => onSend(i + 1)}>
                {i + 1}
              </button>
            ))}
          </div>
          <div className="row spread hint">
            <span>1 = {q.lo}</span>
            <span>10 = {q.hi}</span>
          </div>
        </div>
      )}
      {q.kind === 'choice' && <ChoiceList options={q.options.map((o: string) => ({ value: o, label: o }))} onPick={onSend} disabled={busy} />}
      {q.kind === 'date' && <DateEntry busy={busy} onSubmit={onSend} />}
      {q.kind === 'text' && <TextEntry placeholder={q.placeholder} max={40} busy={busy} onSubmit={(t) => onSend(t)} />}
      <div className="row gap">
        {q.na && (
          <button className="btn ghost" disabled={busy} onClick={() => onSend('n/a')}>
            {q.na}
          </button>
        )}
        <button className="btn ghost" disabled={busy || skipsLeft <= 0} onClick={() => onSend(null)}>
          {skipsLeft > 0 ? `Skip (${skipsLeft} left)` : 'No skips left'}
        </button>
      </div>
      <ErrorText error={error} />
    </div>
  );
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function DateEntry({ busy, onSubmit }: { busy: boolean; onSubmit: (v: { m: number; d: number; y: number }) => void }) {
  const [m, setM] = useState(0);
  const [d, setD] = useState(0);
  const [y, setY] = useState(0);
  useAtDeadline(() => m && d && y && onSubmit({ m, d, y })); // a filled-in date counts when time runs out
  return (
    <div className="stack gap">
      <div className="row gap">
        <select value={m || ''} onChange={(e) => setM(Number(e.target.value))}>
          <option value="">Month</option>
          {MONTHS_SHORT.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}
        </select>
        <select value={d || ''} onChange={(e) => setD(Number(e.target.value))}>
          <option value="">Day</option>
          {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
        <select value={y || ''} onChange={(e) => setY(Number(e.target.value))}>
          <option value="">Year</option>
          {Array.from({ length: 103 }, (_, i) => 2022 - i).map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </div>
      <button className="btn big" disabled={busy || !m || !d || !y} onClick={() => onSubmit({ m, d, y })}>
        Send
      </button>
    </div>
  );
}

/** Whole-number questions with 16 or fewer sensible answers get buttons (a capped one ends in "N+"); the rest get a typed box. */
function NumAsk({ q, busy, onSend }: { q: any; busy?: boolean; onSend: (v: any) => void }) {
  const lo = q.min ?? 0;
  const whole = !q.step || q.step >= 1;
  const top = q.cap ?? (whole && q.max != null && q.max - lo + 1 <= 16 ? q.max : null);
  if (!whole || top == null) return <NumberEntry unit={q.unit} min={q.min} max={q.max} step={q.step ?? 1} busy={busy} onSubmit={onSend} />;
  return (
    <div className="wk-scale">
      <div className="wk-scale-btns">
        {Array.from({ length: top - lo + 1 }, (_, i) => (
          <button key={i} className="choice" disabled={busy} onClick={() => onSend(lo + i)}>
            {lo + i}
            {q.cap != null && lo + i === top ? '+' : ''}
          </button>
        ))}
      </div>
      {q.unit && <p className="hint">{q.unit}</p>}
    </div>
  );
}
