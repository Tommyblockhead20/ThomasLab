// Missing Letters, The Big Board, Room Survey and Two Doors, on the TV and on the phone. First versions: see whoknew-shows.ts.
import { useEffect, useState } from 'react';
import { Avatar, ChoiceList, ErrorText, LookAtTV, TextEntry, Waiting, usePlayers, useSend } from '../../ui/common';
import { callout } from '../../ui/fx';
import { BankAsk } from './Phone';
import './shows.css';

type Get = ReturnType<typeof usePlayers>;
type Name = (id?: string) => string;
const TEAMS = ['Pink team', 'Gold team'];

// ---------- on the TV ----------
export function ShowScreen({ v, get }: { v: any; get: Get }) {
  const s = v.special, nm: Name = (id) => (id ? (get(id)?.name ?? '?') : '?'), inNow = s.done?.length ?? 0;
  switch (v.phase) {
    case 'quizWrite':
      return <div className="screen-center"><h1 className="screen-title">{s.questions} quick questions</h1><p className="screen-sub">They’re on your phone. The show is made from your answers. {inNow} finished.</p></div>;
    case 'letPlay':
    case 'letTell':
      return <LetterWall key={s.n} s={s} over={v.phase === 'letTell'} get={get} nm={nm} />;
    case 'boardPick':
    case 'boardBet':
    case 'boardAsk':
    case 'boardTell':
      return <BigBoard s={s} phase={v.phase} get={get} nm={nm} />;
    case 'surveyWrite':
      return <div className="screen-center"><h1 className="screen-title">Fill in the survey</h1><p className="screen-sub">Be obvious! You score when the other team guesses what you said. {inNow} finished.</p><div className="ws-sides">{s.sides.map((side: string[], k: number) => <p key={k} className={`team${k}`}><b>{TEAMS[k]}</b> {side.map(nm).join(', ')}</p>)}</div></div>;
    case 'surveyPlay':
    case 'surveyTell':
      return s.boards ? <SurveyBoards s={s} over={v.phase === 'surveyTell'} nm={nm} /> : null;
    case 'doorsAsk':
      return <div className="screen-center"><h1 className="screen-title">{s.pair.map(nm).join(' and ')}</h1><p className="screen-sub">{s.total} questions, two closed doors. Same answer, or not? {inNow} finished.</p></div>;
    case 'doorsOpen':
    case 'doorsTell':
      return s.ask ? <DoorsOpen s={s} get={get} nm={nm} /> : null;
    default:
      return null;
  }
}

function Tiles({ words, small = false }: { words: (string | null)[][]; small?: boolean }) {
  return <div className={`ws-tiles ${small ? 'small' : ''} ${words.flat().length > 34 ? 'long' : ''}`}>{words.map((w, i) => <span key={i}>{w.map((c, j) => <i key={`${j}${c}`} className={c ? 'on' : ''}>{c}</i>)}</span>)}</div>;
}

function LetterWall({ s, over, get, nm }: { s: any; over: boolean; get: Get; nm: Name }) {
  useEffect(() => { if (over && s.solvers.length) callout('SOLVED IT', { sub: `${nm(s.solvers[0])} first`, tone: 'gold', burst: 'confetti' }); }, [over]);
  const l = s.last;
  return (
    <div className="wk-question">
      <div className="row gap"><span className="wk-chip">{s.closing ? 'One last puzzle' : `Puzzle ${s.n} of ${s.total}`}</span><b className="ws-topic">{s.topic}</b></div>
      <Tiles words={s.words} />
      <p className="screen-sub">{over ? (s.solvers.length ? `Solved by ${s.solvers.map(nm).join(', ')}` : 'Nobody got it in time') : s.up ? <><b>{nm(s.up)}</b>, call a letter</> : l ? `${l.by ? `${nm(l.by)}: ` : ''}${l.letter}. ${l.n ? (l.n === 1 ? 'Just one' : `${l.n} of them`) : 'None!'}` : ''}</p>
      {!over && <div className="ws-under"><span>Used: {s.called.join(' ') || '–'}</span>{s.solvers.length > 0 && <span className="row gap">Solved {s.solvers.map((id: string) => <Avatar key={id} p={get(id)} size="sm" showName={false} />)}</span>}</div>}
    </div>
  );
}

function BigBoard({ s, phase, get, nm }: { s: any; phase: string; get: Get; nm: Name }) {
  if (phase === 'boardPick')
    return (
      <div className="wk-question">
        <div className="ws-board">{s.columns.map((c: string) => <b key={c}>{c}</b>)}{s.squares.map((n: number | null, i: number) => <span key={i} className={n === null ? 'gone' : ''}>{n ?? ''}</span>)}</div>
        <p className="screen-sub"><b>{nm(s.up)}</b>, pick a square</p>
      </div>
    );
  if (phase === 'boardBet') return <div className="screen-center"><p className="wk-chip">The hidden wager</p><h1 className="screen-title">{s.about}</h1><p className="screen-sub">Risk up to a third of your points on your phone. {s.done.length} in.</p></div>;
  const over = phase === 'boardTell';
  return (
    <div className="wk-question">
      <div className="row gap"><span className="wk-chip">{s.ask.col} · {s.ask.value}</span>{s.wager && <b className="ws-topic">Wagers are on!</b>}</div>
      <h1 className="wk-qtext small">{s.ask.text}</h1>
      <div className="ws-options">
        {s.ask.options.map((o: string) => (
          <div key={o} className={`wk-opt ${over ? (o === s.right ? 'right' : 'dim') : ''}`}>
            <b>{o}</b>
            {over && <span className="row">{Object.entries(s.said as Record<string, string>).filter(([, x]) => x === o).map(([id]) => <Avatar key={id} p={get(id)} size="sm" showName={false} />)}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function SurveyBoards({ s, over, nm }: { s: any; over: boolean; nm: Name }) {
  return (
    <div className="wk-question">
      <div className="row gap"><span className="wk-chip">Survey {s.n} of {s.total}</span></div>
      <h1 className="wk-qtext small">{s.prompt}</h1>
      <div className="ws-survey">
        {s.boards.map((b: any[], k: number) => (
          <div key={k} className={`team${k}`}>
            <p><b>{TEAMS[k]}</b> guessing {TEAMS[1 - k].toLowerCase()}’s answers</p>
            <ol>{b.map((x, i) => <li key={i} className={x.found ? 'found' : x.text ? 'missed' : ''}><span>{x.text ?? i + 1}</span>{x.text && <small>{over ? x.by.map(nm).join(', ') : nm(x.found)}</small>}{x.text && <em>{x.count}</em>}</li>)}{!b.length && <li className="missed"><span>They left it blank</span></li>}</ol>
            <div className="ws-strikes" aria-label={`${s.misses[k].length} of ${s.strikes} misses`}>{Array.from({ length: s.strikes }, (_, i) => <span key={i} className={i < s.misses[k].length ? 'x' : ''}>✕</span>)}<small>{s.misses[k].slice(-2).map((m: any) => m.text).join(' · ')}</small></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DoorsOpen({ s, get, nm }: { s: any; get: Get; nm: Name }) {
  // The first door opens a moment after the question; the second once the server says what's behind it.
  const [knocked, setKnocked] = useState(false), over = !!s.calls, match = over && s.matched.at(-1);
  useEffect(() => { setKnocked(false); const t = setTimeout(() => setKnocked(true), 2200); return () => clearTimeout(t); }, [s.n]);
  useEffect(() => { if (match) callout('SAME!', { tone: 'gold', burst: 'hearts' }); }, [match, s.n]);
  const open = [knocked || over, over], right = Object.entries((s.calls ?? {}) as Record<string, boolean>).filter(([, c]) => c === match).map(([id]) => id);
  return (
    <div className="wk-question">
      <div className="ws-count">{Array.from({ length: s.total }, (_, i) => <span key={i} className={i in s.matched ? (s.matched[i] ? 'yes' : 'no') : ''}>{i in s.matched ? (s.matched[i] ? '=' : '≠') : i + 1}</span>)}</div>
      <h1 className="wk-qtext small">{s.ask}</h1>
      <div key={s.n} className={`ws-doors ${match ? 'match' : ''}`}>{s.pair.map((id: string, i: number) => <div key={id} className={open[i] ? 'open' : ''} style={{ '--pc': get(id)?.color } as React.CSSProperties}><div className="behind"><b>{open[i] ? s.said[i] : ''}</b></div><div className="door"><span>{nm(id)}</span></div></div>)}</div>
      <div className="screen-sub row gap">{!over ? ' ' : right.length ? <>Called it {right.map((id) => <Avatar key={id} p={get(id)} size="sm" showName={false} />)}</> : 'Nobody called it'}</div>
    </div>
  );
}

// ---------- on the phone ----------
export function ShowPhone({ v, nm }: { v: any; nm: Name }) {
  const { send, busy, error } = useSend(), s = v.special, me = s.me ?? {}, won = s.gains[v.you];
  switch (v.phase) {
    case 'quizWrite':
      return me.ask ? <BankAsk key={me.ask.id} q={me.ask} n={me.n} total={me.total} skipsLeft={9} busy={busy} error={error} onSend={(value) => send('tell', { id: me.ask.id, value }, true)} /> : <Waiting text="All done" />;
    case 'letPlay':
      return me.solved ? <Waiting text="Solved it!" sub="Don’t say it out loud." /> : <Solver key={s.n} s={s} calling={me.calling} nm={nm} />;
    case 'letTell':
    case 'boardTell':
    case 'surveyTell':
    case 'doorsTell':
      return <LookAtTV text={won ? `${won > 0 ? '+' : ''}${won}` : 'Nothing this time'} sub={s.points[v.you] ? `${s.points[v.you]} so far` : undefined} />;
    case 'boardPick':
      if (!me.picking) return <LookAtTV text={`${nm(s.up)} is picking`} />;
      return (
        <div className="phone-task">
          <p className="phone-label">Pick a square</p>
          <div className="ws-board phone">{s.columns.map((c: string) => <b key={c}>{c}</b>)}{s.squares.map((n: number | null, i: number) => <button key={i} disabled={busy || n === null} onClick={() => send('square', { i })}>{n ?? ''}</button>)}</div>
          <ErrorText error={error} />
        </div>
      );
    case 'boardBet':
      if (me.bet !== null) return <Waiting text={me.bet ? `${me.bet} on the line` : 'Playing it safe'} />;
      return (
        <div className="phone-task">
          <p className="phone-label">How sure are you about “{s.about}”?</p>
          <ChoiceList options={[['Nothing', 0], ['A little', 1 / 3], ['Most of it', 2 / 3], ['All I can', 1]].map(([label, f]) => ({ value: String(Math.round(me.most * Number(f))), label, sub: f ? `${Math.round(me.most * Number(f))} points` : 'Safe' }))} onPick={(n) => send('wager', { n: Number(n) })} disabled={busy} />
          <p className="hint">Right wins it, wrong loses it.</p>
          <ErrorText error={error} />
        </div>
      );
    case 'boardAsk': {
      if (me.answer !== null) return <Waiting />;
      const mine = s.who === v.you, others = v.special.crowd ?? 0;
      return (
        <div className="phone-task">
          <p className="phone-label">{mine ? 'This one’s about you' : `${s.ask.col} · ${s.ask.value}`}</p>
          <h2 className="phone-q">{mine ? 'How many of the others will get it right?' : s.ask.text}</h2>
          <ChoiceList options={(mine ? Array.from({ length: others }, (_, i) => String(i)) : s.ask.options).map((o: string) => ({ value: o, label: o }))} onPick={(value) => send('answer', { value })} disabled={busy} />
          <ErrorText error={error} />
        </div>
      );
    }
    case 'surveyWrite':
      return me.prompt ? <Fill key={me.n} prompt={me.prompt} n={me.n + 1} total={s.questions} /> : <Waiting text="All filled in" sub={me.side >= 0 ? `You’re on the ${TEAMS[me.side].toLowerCase()}.` : undefined} />;
    case 'surveyPlay': {
      if (me.side < 0) return <LookAtTV />;
      const board = s.boards[me.side], left = board.filter((x: any) => !x.found).length;
      if (me.out) return <LookAtTV text={left ? 'Out of guesses' : 'You found them all!'} />;
      return (
        <div className="phone-task">
          <p className="phone-label">{TEAMS[me.side]} · {left} to find · {s.strikes - s.misses[me.side].length} misses left</p>
          <h2 className="phone-q">{s.prompt}</h2>
          <p className="hint">What did the other team say? Your whole team shares the misses, so talk it over.</p>
          <TextEntry onSubmit={(text) => send('guess', { text }, true)} max={28} busy={busy} label="Guess" placeholder="They said…" clearOnSend submitAtDeadline={false} />
          <ErrorText error={error} />
          <p className="hint">{[...board.filter((x: any) => x.found).map((x: any) => `✓ ${x.text}`), ...s.misses[me.side].map((m: any) => `✕ ${m.text}`)].join('   ')}</p>
        </div>
      );
    }
    case 'doorsAsk':
      if (me.behind) return me.ask ? <BankAsk key={me.ask.id} q={me.ask} n={me.n} total={me.total} skipsLeft={0} busy={busy} error={error} onSend={(value) => send('tell', { id: me.ask.id, value }, true)} /> : <Waiting text="Stay behind your door" />;
      if (!me.call) return <Waiting text="All called" />;
      return (
        <div className="phone-task wk-yesno">
          <p className="phone-label">{me.i + 1} of {s.total}. Will {s.pair.map(nm).join(' and ')} say the same?</p>
          <h2 className="phone-q">{me.call.text}</h2>
          <p className="hint">{me.call.options.join(' · ')}</p>
          <div><button className="yes" disabled={busy} onClick={() => send('call', { i: me.i, yes: true }, true)}>Same</button><button className="no" disabled={busy} onClick={() => send('call', { i: me.i, yes: false }, true)}>Different</button></div>
          <ErrorText error={error} />
        </div>
      );
    default:
      return <LookAtTV />;
  }
}

/** Your turn or not, the box to solve it stays put, so half a sentence is never lost. */
function Solver({ s, calling, nm }: { s: any; calling: boolean; nm: Name }) {
  const { send, busy, error } = useSend();
  return (
    <div className="phone-task ws-solver">
      <p className="phone-label">{s.topic}</p>
      <Tiles words={s.words} small />
      <TextEntry onSubmit={(text) => send('solve', { text })} max={90} busy={busy} label="Solve" placeholder="The whole sentence" autoFocus={false} submitAtDeadline={false} />
      <ErrorText error={error} />
      <p className={`phone-label ${calling ? 'ws-turn' : ''}`}>{calling ? 'Your turn: call a letter' : s.up ? `${nm(s.up)} is calling a letter` : ' '}</p>
      <div className="ws-keys">{[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => <button key={c} disabled={!calling || busy || s.called.includes(c)} className={s.called.includes(c) ? 'used' : ''} onClick={() => send('letter', { letter: c }, true)}>{c}</button>)}</div>
    </div>
  );
}

function Fill({ prompt, n, total }: { prompt: string; n: number; total: number }) {
  const { send, busy, error } = useSend(), [a, setA] = useState(''), [b, setB] = useState('');
  return (
    <form className="phone-task" onSubmit={(e) => { e.preventDefault(); void send('fill', { answers: [a, b] }, true); }}>
      <p className="phone-label">Survey {n} of {total}</p>
      <h2 className="phone-q">{prompt}</h2>
      <p className="hint">Two answers. Go for what most people would say.</p>
      <input className="ws-input" value={a} maxLength={28} autoFocus autoComplete="off" placeholder="First answer" aria-label="First answer" onChange={(e) => setA(e.target.value)} />
      <input className="ws-input" value={b} maxLength={28} autoComplete="off" placeholder="Second answer" aria-label="Second answer" onChange={(e) => setB(e.target.value)} />
      <button className="btn big" disabled={busy || !a.trim() || !b.trim()}>Next</button>
      <ErrorText error={error} />
    </form>
  );
}
