// Who Knew?'s final bets: the betting table on the TV, and the chips on the phone.
import { useEffect, useRef, useState } from 'react';
import type { Slot } from '../../../shared/whoknew-bets';
import { Avatar, ErrorText, NumberEntry, Waiting, useAtDeadline, useSend, usePlayers } from '../../ui/common';
import { callout } from '../../ui/fx';

type Get = ReturnType<typeof usePlayers>;
type TableSlot = Slot & { chips: { id: string; free: number; own: number }[] };
const num = (n: number) => n.toLocaleString('en-US');
const label = (s: Slot) => (s.value === null ? 'All too high' : num(s.value));

/** The TV below the studio: the question, then the guesses as a row of felt squares with what each one pays. */
export function BetTable({ v, get, studio }: { v: any; get: Get; /** The answer and the winnings are up there already. */ studio: boolean }) {
  const b = v.bet, slots = b.slots as TableSlot[], over = v.phase === 'betReveal';
  const winners = over ? Object.entries(b.deltas as Record<string, number>).sort((x, y) => y[1] - x[1]) : [];
  useEffect(() => {
    if (!over) return;
    const t = setTimeout(() => {
      const [id, n] = winners[0] ?? [];
      if (n && n >= 600) callout('JACKPOT', { sub: `${get(id)?.name} +${num(n)}`, tone: 'gold', burst: 'confetti' });
      else if (winners.length && winners.every(([, x]) => x <= 0)) callout('HOUSE WINS', { sub: 'Not one chip', tone: 'cool' });
    }, 2000);
    return () => clearTimeout(t);
  }, [over, b.n]);
  return (
    <div className="wk-question wk-bets">
      <div className="wk-qhead">
        <span className="wk-chip">Final bet {b.n} of {b.total}</span>
        <span className="wk-count">{v.phase === 'betGuess' ? 'Guess first. Then everyone bets.' : `Free chip: ${b.free}${b.share ? ` · your own points (up to ${b.share > 0.3 ? 'a third' : 'a fifth'}): double or nothing` : ''}`}</span>
      </div>
      <h1 className={`wk-qtext ${slots.length ? 'small' : ''}`}>{b.text}</h1>
      {!slots.length && <p className="screen-sub">Type your best guess{b.unit ? ` (${b.unit})` : ''}. Closest without going over wins, so don’t aim too high.</p>}
      {slots.length > 0 && (
        <div className="wk-felt" style={{ gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))` }}>
          {slots.map((s, i) => (
            <div key={i} className={`wk-slot ${s.value === null ? 'none' : ''} ${over ? (i === b.win ? 'win' : 'lose') : ''}`} style={{ '--i': i } as React.CSSProperties}>
              <small className="pays">pays {s.pays}×</small>
              <b>{label(s)}</b>
              <div className="by">{s.by.slice(0, 4).map((id) => <Avatar key={id} p={get(id)} size="sm" showName={s.by.length === 1} />)}</div>
              <div className="chips">
                {s.chips.map((c, k) => <span key={c.id} className={c.own ? 'big' : ''} style={{ '--pc': get(c.id)?.color, animationDelay: `${300 + k * 130 + i * 60}ms` } as React.CSSProperties}>{num(c.free + c.own)} {get(c.id)?.name}</span>)}
              </div>
            </div>
          ))}
        </div>
      )}
      {over && !studio && (
        <div className="wk-bet-end">
          <p className="wk-answer late">{num(b.correct)} <small>{b.unit}</small></p>
          <div className="wk-bet-results">
            {winners.map(([id, n]) => <span key={id} className={n > 0 ? 'up' : n < 0 ? 'down' : ''}>{get(id)?.name} <b>{n > 0 ? '+' : ''}{num(n)}</b></span>)}
          </div>
        </div>
      )}
    </div>
  );
}

export function BetPhone({ v }: { v: any }) {
  const { send, busy, error } = useSend(), b = v.bet;
  if (v.phase === 'betReveal') return <Outcome v={v} />;
  if (v.answered) return <Waiting text={v.phase === 'betGuess' ? 'Guess in. Betting is next…' : 'Chips down. Good luck!'} />;
  if (v.phase === 'betGuess')
    return (
      <div className="phone-task">
        <p className="phone-label">Final bet {b.n} of {b.total}</p>
        <h2 className="phone-q">{b.text}</h2>
        <p className="hint">Closest without going over wins. You don’t have to bet on yourself.</p>
        <NumberEntry key={b.n} unit={b.unit} min={0} max={b.max} busy={busy} onSubmit={(value) => send('answer', { value })} />
        <ErrorText error={error} />
      </div>
    );
  return <PlaceChips key={b.n} v={v} />;
}

function Outcome({ v }: { v: any }) {
  const n = v.bet.deltas[v.you] ?? 0;
  return <div className="phone-task wk-betphone"><p className="phone-label">The answer was {num(v.bet.correct)} {v.bet.unit}</p><h1 className={n > 0 ? 'up' : n < 0 ? 'down' : ''}>{n > 0 ? '+' : ''}{num(n)}</h1><p className="hint">{n > 0 ? 'Money well placed.' : n < 0 ? 'The house thanks you.' : 'Nothing gained, nothing lost.'}</p></div>;
}

/** Two chips: the free one, then as much of your own as you dare. Tap a guess to put the chip you are holding on it. */
function PlaceChips({ v }: { v: any }) {
  const { send, busy, error } = useSend(), b = v.bet, slots = b.slots as TableSlot[], limit: number = v.limit;
  const [free, setFree] = useState<number | null>(null), [own, setOwn] = useState<number | null>(null), [part, setPart] = useState(0.5), [hold, setHold] = useState<'free' | 'own'>('free');
  const stake = own === null ? 0 : Math.max(limit ? 10 : 0, Math.floor((limit * part) / 10) * 10), sent = useRef(false);
  const lock = () => { sent.current = true; void send('bet', { free, own: stake ? own : null, stake: own === null ? 0 : stake }).then((ok) => { if (!ok) sent.current = false; }); };
  // Chips already on the table count when the time runs out.
  useAtDeadline(() => { if (!sent.current && (free !== null || own !== null)) lock(); });
  const put = (i: number) => {
    if (hold === 'free') { setFree(free === i ? null : i); if (limit && free !== i) setHold('own'); }
    else setOwn(own === i ? null : i);
  };
  return (
    <div className="phone-task wk-betphone">
      <h2 className="phone-q">{b.text}</h2>
      <div className="wk-holding" role="radiogroup" aria-label="Which chip">
        <button role="radio" aria-checked={hold === 'free'} className={hold === 'free' ? 'on' : ''} onClick={() => setHold('free')}>Free chip<b>{b.free}</b></button>
        {limit > 0 && <button role="radio" aria-checked={hold === 'own'} className={`own ${hold === 'own' ? 'on' : ''}`} onClick={() => setHold('own')}>Your points<b>{own === null ? 'optional' : num(stake)}</b></button>}
      </div>
      <p className="hint">{hold === 'own' ? 'Double or nothing, wherever you put it.' : 'Costs you nothing. Pays what the square says.'}</p>
      {hold === 'own' && (
        <div className="wk-parts">
          {([[0.25, 'A bit'], [0.5, 'Half'], [1, `All ${num(limit)}`]] as const).map(([p, t]) => <button key={p} className={part === p ? 'on' : ''} onClick={() => setPart(p)}>{t}</button>)}
        </div>
      )}
      <div className="wk-spots">
        {slots.map((s, i) => (
          <button key={i} className={free === i || own === i ? 'on' : ''} onClick={() => put(i)}>
            <b>{label(s)}</b>
            <small>{hold === 'own' ? 'doubles it' : `pays ${s.pays}×`}</small>
            <span>{free === i && <i>{b.free}</i>}{own === i && <i className="own">{num(stake)}</i>}</span>
          </button>
        ))}
      </div>
      <button className="btn big" disabled={busy || (free === null && own === null)} onClick={lock}>Lock it in</button>
      <ErrorText error={error} />
    </div>
  );
}
