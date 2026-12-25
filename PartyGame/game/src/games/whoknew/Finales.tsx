// The Lineup, Down the middle, Seating plan and Prove it, on the TV and on the phone. (The other finales are in Specials.tsx.)
import { useEffect, useState } from 'react';
import { Avatar, ChoiceList, ErrorText, LookAtTV, TextEntry, Waiting, useAtDeadline, usePlayers, useSend } from '../../ui/common';
import { callout } from '../../ui/fx';
import { BankAsk } from './Phone';
import { ShowPhone, ShowScreen } from './Shows';

type Get = ReturnType<typeof usePlayers>;
type Name = (id?: string) => string;

// ---------- on the TV ----------
export function FinaleScreen({ v, get, studio }: { v: any; get: Get; studio: boolean }) {
  const s = v.special, nm: Name = (id) => (id ? (get(id)?.name ?? '?') : '?'), inNow = s.done?.length ?? 0;
  switch (v.phase) {
    case 'lineWrite':
      return <div className="screen-center"><h1 className="screen-title">Two quick questions</h1><p className="screen-sub">They’re about you, and they’re on your phone. {inNow} finished.</p></div>;
    case 'lineAsk':
    case 'lineTell':
      return <Line s={s} over={v.phase === 'lineTell'} get={get} nm={nm} />;
    case 'splitWrite':
      return <div className="screen-center"><h1 className="screen-title">Split them down the middle</h1><p className="screen-sub">Write a yes or no question for the others. “Have you ever…”, “Would you…”, “Could you…” {inNow} in.</p></div>;
    case 'splitAnswer':
      return <div className="screen-center"><h1 className="screen-title">Yes or no?</h1><p className="screen-sub">Answer all {s.questions.length} on your phone. Nobody sees who said what. {inNow} finished.</p></div>;
    case 'splitCall':
      return <div className="wk-question"><h1 className="wk-qtext small">Which one split the room best?</h1><div className={`wk-papers ${s.questions.length > 6 ? 'many' : ''}`}>{s.questions.map((t: string, i: number) => <div key={i} style={{ '--i': i } as React.CSSProperties}><p>{t}</p></div>)}</div></div>;
    case 'splitTell':
      return <SplitTell key={s.n} s={s} get={get} nm={nm} />;
    case 'seatPlan':
    case 'seatReveal':
      return <Seats s={s} over={v.phase === 'seatReveal'} get={get} nm={nm} studio={studio} />;
    case 'provePick':
    case 'proveBet':
    case 'proveReady':
    case 'proveGo':
    case 'proveTell':
      return <Prove s={s} phase={v.phase} get={get} nm={nm} />;
    default:
      return <ShowScreen v={v} get={get} />;
  }
}

function Line({ s, over, get, nm }: { s: any; over: boolean; get: Get; nm: Name }) {
  const stand = s.stand as string[], before = over ? stand.filter((id) => id !== s.up) : stand, picks = (s.picks ?? {}) as Record<string, string>;
  const values = Object.fromEntries(stand.map((id, i) => [id, s.values[i]])), at = over ? stand.indexOf(s.up) : -1;
  const gap = (g: number) => {
    const who = Object.keys(picks).filter((id) => Number(picks[id]) === g);
    // The right gap has just been filled by the newcomer's own card.
    return <div key={`g${g}`} className={`gap ${over ? (s.right.includes(g) ? 'right' : 'wrong') : ''}`}>{over ? <div className="who">{who.map((id) => <Avatar key={id} p={get(id)} size="sm" showName={false} />)}</div> : <i>?</i>}</div>;
  };
  const card = (id: string, up = false) => <div key={id} className={`spot ${up ? 'up' : ''}`} style={{ '--pc': get(id)?.color } as React.CSSProperties}><b>{values[id]}</b><small>{nm(id)}</small></div>;
  return (
    <div className="wk-question">
      <div className="wk-qhead"><span className="wk-chip">Line {s.line} of {s.lines}</span><span className="wk-count">{over ? `Worth ${s.worth}` : `Worth ${s.worth} · ${s.left} still to place`}</span></div>
      <h1 className="wk-qtext small">{s.text}</h1>
      <h2 className="wk-capline">{over ? `${nm(s.up)}: ${values[s.up]}` : `Where does ${nm(s.up)} go?`}</h2>
      <div className="wk-line">
        <em>Least</em>
        {gap(0)}
        {before.map((id, i) => <span key={id}>{over && at === i && card(s.up, true)}{card(id)}{gap(i + 1)}</span>)}
        {over && at === before.length && card(s.up, true)}
        <em>Most</em>
      </div>
    </div>
  );
}

function SplitTell({ s, get, nm }: { s: any; get: Get; nm: Name }) {
  const q = s.split, all = Math.max(1, q.yes + q.no);
  useEffect(() => {
    if (!q.last) return;
    const t = setTimeout(() => callout(q.even === 1 ? 'PERFECT SPLIT' : 'BEST SPLIT', { sub: nm(q.by), tone: 'gold', burst: 'confetti' }), 1600);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="wk-question">
      <div className="wk-qhead"><span className="wk-chip">{q.last ? 'The best split' : `${s.n} of ${s.total}`}</span><span className="wk-count">written by {nm(q.by)}</span></div>
      <h1 className="wk-qtext">{q.text}</h1>
      <div className="wk-tug">
        <div className="yes" style={{ '--to': `${(q.yes / all) * 100}%` } as React.CSSProperties}><b>Yes {q.yes}</b></div>
        <div className="no"><b>{q.no} No</b></div>
        <i />
      </div>
      <h2 className="wk-capline">+{s.gains[q.by] ?? 0} for {nm(q.by)}</h2>
      {q.last && q.callers.length > 0 && <div className="wk-spotted"><span>Called it:</span>{q.callers.map((id: string) => <Avatar key={id} p={get(id)} size="sm" />)}</div>}
    </div>
  );
}

function Seats({ s, over, get, nm, studio }: { s: any; over: boolean; get: Get; nm: Name; studio: boolean }) {
  const n = s.guests.length, clues = s.clues as { text: string; about?: { who: string; text: string }[] }[];
  const best = Object.entries((s.hits ?? {}) as Record<string, number>).filter(([, k]) => k === n).map(([id]) => id);
  useEffect(() => {
    if (!over || !best.length) return;
    const t = setTimeout(() => callout('PERFECT HOST', { sub: best.length > 2 ? `${best.length} of you` : best.map(nm).join(' & '), tone: 'gold', burst: 'confetti' }), 2500);
    return () => clearTimeout(t);
  }, [over]);
  return (
    <div className={`wk-dinner ${over ? 'over' : ''}`}>
      {!over && (
        <div className="table">
          <h1>Who sits where?</h1>
          <p>Tonight’s guests: {s.guests.map(nm).join(', ')}</p>
          <div className="chairs">{Array.from({ length: n }, (_, i) => <span key={i}><i /><b>{i + 1}</b></span>)}</div>
          <div className="cloth"><small>left</small><small>right</small></div>
          <p className="hint">{s.done.length} locked in. A whole table pays best, and sooner pays more.</p>
        </div>
      )}
      {over && <h2 className="order">{(s.stand as string[]).map((id, i) => <span key={id}><small>{i + 1}</small> {nm(id)}</span>)}</h2>}
      <ol className="clues">
        {clues.map((c, i) => <li key={i}>{c.text}{c.about && <small>{c.about.map((a) => nm(a.who)).join(' · ')}</small>}</li>)}
        {s.more > 0 && <li className="more">{s.more} more to come…</li>}
      </ol>
      {over && <div className="wk-bet-results">{Object.entries(s.gains as Record<string, number>).sort((a, b) => b[1] - a[1]).map(([id, k]) => <span key={id} className={k ? 'up' : ''}>{get(id)?.name} {s.hits[id]}/{n} <b>+{k}</b></span>)}</div>}
    </div>
  );
}

const LEVELS = ['Steady', 'Bold', 'Reckless'];
function Prove({ s, phase, get, nm }: { s: any; phase: string; get: Get; nm: Name }) {
  const d = s.dare, over = phase === 'proveTell', bets = Object.entries((s.bets ?? {}) as Record<string, boolean>), side = (yes: boolean) => bets.filter(([, b]) => b === yes).map(([id]) => id);
  useEffect(() => {
    if (!over) return;
    const right = side(s.did).length, t = setTimeout(() => {
      if (s.did && d.level === 2) callout('LEGENDARY', { sub: nm(s.who), tone: 'gold', burst: 'confetti' });
      else if (bets.length > 2 && right === 1) callout('LONE BELIEVER', { sub: nm(side(s.did)[0]), tone: 'hot', burst: 'sparkle' });
    }, 900);
    return () => clearTimeout(t);
  }, [over]);
  if (phase === 'provePick') return <div className="screen-center"><p className="wk-chip">Dare {s.n} of {s.total}</p><h1 className="screen-title">{nm(s.who)} is picking a dare</h1><p className="screen-sub">The further they go, the more it pays.</p></div>;
  const row = (yes: boolean) => <div className={`side ${yes ? 'yes' : 'no'} ${over ? (s.did === yes ? 'won' : 'lost') : ''}`}><b>{yes ? 'They will' : 'No chance'}</b><div>{side(yes).map((id) => <Avatar key={id} p={get(id)} size="sm" />)}</div></div>;
  return (
    <div className="wk-question wk-prove">
      <div className="wk-qhead"><span className="wk-chip">Dare {s.n} of {s.total}</span><span className="wk-count">{LEVELS[d.level]} · worth {d.pays} to {nm(s.who)}</span></div>
      <h1 className="wk-qtext">{d.text}</h1>
      {phase === 'proveBet' ? <h2 className="wk-capline">{d.target} {d.unit} in {d.secs} seconds. Will {nm(s.who)} do it?</h2> : (
        <div className="wk-score">
          {bets.length > 0 && row(true)}
          <div className="count"><strong key={s.count}>{phase === 'proveReady' ? 'Ready…' : s.count}</strong><span>of {d.target} {d.unit}</span><div className="bar"><i style={{ width: `${Math.min(100, (s.count / d.target) * 100)}%` }} /></div></div>
          {bets.length > 0 && row(false)}
        </div>
      )}
      <p className="hint">{over ? (s.did ? `${nm(s.who)} did it! +${s.gains[s.who] ?? 0}` : s.count >= s.dare.target * 0.75 ? `So close, ${nm(s.who)}.` : `Good try, ${nm(s.who)}.`) : `${nm(s.ref)} is the referee.`}</p>
    </div>
  );
}

// ---------- on the phone ----------
export function FinalePhone({ v, nm }: { v: any; nm: Name }) {
  const s = v.special, me = s.me ?? {}, { send, busy, error } = useSend(), won = s.gains[v.you];
  switch (v.phase) {
    case 'lineWrite':
      return me.ask ? <BankAsk key={me.ask.id} q={me.ask} n={me.n} total={s.questions} skipsLeft={9} busy={busy} error={error} onSend={(value) => send('tell', { id: me.ask.id, value })} /> : <Waiting text="Got it!" sub="See you in the line." />;
    case 'lineAsk':
      if (me.isMe) return <LookAtTV text="They’re placing you" sub="Poker face! You get what the others average." />;
      if (me.picked !== null) return <Waiting />;
      return (
        <div className="phone-task wk-spotpick">
          <h2 className="phone-q">{s.text}</h2>
          <p className="phone-label">Where does {nm(s.up)} go?</p>
          <span className="end">Least</span>
          <button className="btn" disabled={busy} onClick={() => send('pick', { gap: 0 })}>Here</button>
          {s.stand.map((id: string, i: number) => <div key={id}><p><b>{s.values[i]}</b> {nm(id)}</p><button className="btn" disabled={busy} onClick={() => send('pick', { gap: i + 1 })}>Here</button></div>)}
          <span className="end">Most</span>
          <ErrorText error={error} />
        </div>
      );
    case 'lineTell':
      return <LookAtTV text={won ? `+${won}` : 'Not there'} sub={s.up === v.you ? 'That was you. You get the average.' : undefined} />;
    case 'splitWrite':
      return me.sent ? <Waiting text="Yours is in" /> : <SplitWrite />;
    case 'splitAnswer': {
      const i = me.todo[0];
      if (i === undefined) return <Waiting text="All answered" />;
      return (
        <div className="phone-task wk-yesno">
          <p className="phone-label">{me.todo.length} to go. Nobody sees your answers.</p>
          <h2 className="phone-q">{s.questions[i]}</h2>
          <div><button className="yes" disabled={busy} onClick={() => send('say', { i, yes: true }, true)}>Yes</button><button className="no" disabled={busy} onClick={() => send('say', { i, yes: false }, true)}>No</button></div>
          <ErrorText error={error} />
        </div>
      );
    }
    case 'splitCall':
      if (me.picked !== null) return <Waiting />;
      return (
        <div className="phone-task">
          <p className="phone-label">Which one came closest to half and half?</p>
          <ChoiceList options={s.questions.map((t: string, i: number) => ({ value: String(i), label: t }))} onPick={(i) => send('pick', { i: Number(i) })} disabled={busy} />
          <ErrorText error={error} />
        </div>
      );
    case 'splitTell':
      return <LookAtTV text={won ? `+${won}` : s.split.by === v.you ? 'That was yours' : `${s.split.yes} yes, ${s.split.no} no`} sub={s.points[v.you] ? `${s.points[v.you]} so far` : undefined} />;
    case 'seatPlan':
      return me.plan ? <Waiting text="Table set" sub={me.plan.map(nm).join(' · ')} /> : <Seater guests={s.guests} clues={s.clues} nm={nm} />;
    case 'seatReveal':
      return <LookAtTV text={won ? `+${won}` : 'What a mess'} sub={s.hits[v.you] !== undefined ? `${s.hits[v.you]} of ${s.guests.length} in the right seat` : undefined} />;
    case 'provePick':
      return me.role === 'who' ? <PickDare dares={me.dares} pays={me.pays} /> : <LookAtTV text={`${nm(s.who)} is picking a dare`} sub={me.role === 'ref' ? 'You’re the referee for this one.' : undefined} />;
    case 'proveBet':
      if (me.role === 'who') return <LookAtTV text="They’re betting on you" sub={`${s.dare.text}. ${s.dare.target} in ${s.dare.secs} seconds.`} />;
      if (me.role === 'ref') return <LookAtTV text="You’re the referee" sub={`You’ll tap once for every one of the ${s.dare.unit} you accept. You get what the bettors average, so be fair.`} />;
      if (me.bet !== null) return <Waiting text={me.bet ? 'You believe in them' : 'You doubt them'} />;
      return (
        <div className="phone-task wk-yesno">
          <p className="phone-label">{s.dare.text}: {s.dare.target} in {s.dare.secs} seconds</p>
          <h2 className="phone-q">Will {nm(s.who)} do it?</h2>
          <div><button className="yes" disabled={busy} onClick={() => send('bet', { yes: true })}>Yes</button><button className="no" disabled={busy} onClick={() => send('bet', { yes: false })}>No chance</button></div>
          <p className="hint">Being right when most are wrong pays up to double.</p>
          <ErrorText error={error} />
        </div>
      );
    case 'proveReady':
    case 'proveGo':
      if (me.role !== 'ref') return <LookAtTV text={me.role === 'who' ? (v.phase === 'proveGo' ? 'GO!' : 'Get ready…') : `${s.dare.target} ${s.dare.unit}?`} sub={me.role === 'who' ? `${s.dare.text}: ${s.dare.target} ${s.dare.unit}, out loud` : me.bet === null ? undefined : me.bet ? 'You said they’ll do it.' : 'You said no chance.'} />;
      return (
        <div className="phone-task wk-counter">
          <p className="phone-label">{s.dare.text}</p>
          <button className="tap" disabled={v.phase !== 'proveGo'} onClick={() => send('count', {}, true)}><b>{v.phase === 'proveGo' ? s.count : 'Ready'}</b><span>{v.phase === 'proveGo' ? `of ${s.dare.target}. Tap for each one!` : 'Tap once for each one you accept'}</span></button>
          <button className="btn small ghost" disabled={v.phase !== 'proveGo' || !s.count} onClick={() => send('count', { undo: true }, true)}>Take one back</button>
        </div>
      );
    case 'proveTell':
      return <LookAtTV text={won ? `+${won}` : 'No points this time'} sub={me.role === 'ref' ? 'Thanks, ref. You get the average.' : undefined} />;
    default:
      return <ShowPhone v={v} nm={nm} />;
  }
}

const STARTERS = ['Have you ever', 'Would you', 'Could you', 'Do you secretly'];
function SplitWrite() {
  const { send, busy, error } = useSend(), [k, setK] = useState(0);
  return (
    <div className="phone-task">
      <p className="phone-label">Write a yes or no question</p>
      <p className="hint">You want exactly half of the others to say yes. For example: “{STARTERS[k]} …?”</p>
      <TextEntry onSubmit={(text) => send('write', { text })} max={90} busy={busy} label="Send" placeholder={`${STARTERS[k]}…`} />
      <button className="btn small ghost" onClick={() => setK((k + 1) % STARTERS.length)}>Another idea</button>
      <ErrorText error={error} />
    </div>
  );
}

/** Tap a guest, then a seat (or the other way round); tap a seated guest to stand them up again. */
function Seater({ guests, clues, nm }: { guests: string[]; clues: { text: string }[]; nm: Name }) {
  const { send, busy, error } = useSend(), [seats, setSeats] = useState<(string | null)[]>(() => guests.map(() => null)), [hold, setHold] = useState<string | null>(null);
  // Out of time: whoever is still standing takes the seats that are left.
  useAtDeadline(() => { const rest = guests.filter((id) => !seats.includes(id)); if (rest.length < guests.length) void send('plan', { order: seats.map((x) => x ?? rest.shift()!) }); });
  const sit = (i: number) => {
    const next = seats.map((x) => (x === hold ? null : x)), was = seats[i];
    if (hold) { next[i] = hold; setSeats(next); setHold(was !== hold ? was : null); }
    else if (was) { next[i] = null; setSeats(next); setHold(was); }
  };
  return (
    <div className="phone-task wk-seater">
      <div className="seats">{seats.map((id, i) => <button key={i} className={id ? 'full' : hold ? 'open' : ''} onClick={() => sit(i)}><small>{i + 1}</small>{id ? nm(id) : ''}</button>)}</div>
      <p className="hint">{hold ? `Tap a seat for ${nm(hold)}.` : 'Tap a guest, then their seat. 1 is on the left.'}</p>
      <div className="guests">{guests.filter((id) => !seats.includes(id)).map((id) => <button key={id} className={hold === id ? 'on' : ''} onClick={() => setHold(hold === id ? null : id)}>{nm(id)}</button>)}</div>
      <button className="btn big" disabled={busy || seats.includes(null)} onClick={() => void send('plan', { order: seats })}>Lock it in</button>
      <ErrorText error={error} />
      <ol>{clues.map((c, i) => <li key={i}>{c.text}</li>)}</ol>
    </div>
  );
}

function PickDare({ dares, pays }: { dares: { id: string; text: string; unit: string; secs: number; targets: number[] }[]; pays: number[] }) {
  const { send, busy, error } = useSend();
  return (
    <div className="phone-task wk-dares">
      <p className="phone-label">Pick a dare, and how far you’ll go</p>
      {dares.map((d) => (
        <div key={d.id}>
          <b>{d.text}</b> <small>{d.secs} seconds</small>
          <div>{d.targets.map((t, i) => <button key={i} className={`l${i}`} disabled={busy} onClick={() => send('dare', { id: d.id, level: i })}><b>{t}</b><small>+{pays[i]}</small></button>)}</div>
        </div>
      ))}
      <ErrorText error={error} />
    </div>
  );
}
