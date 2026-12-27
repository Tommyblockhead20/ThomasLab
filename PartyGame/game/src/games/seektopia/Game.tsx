import { biggest } from '../../ui/fit';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Snapshot } from '../../../shared/types';
import { BIOME_NAMES, blockDistance, boardingTag, continueWalk, footOnlyPasses, walkingLeg, hexDistance, laterStops, MODES, regionalModeSpeed, routeTable, serviceDeparture, serviceLegs, servicePhase, STREET_WIDTH_LABEL, townRoute, type Mode, type Route } from '../../../shared/seektopia-atlas';
import { makeSketch, QUESTION_CATEGORIES, questionDraw, RHYME_WORD_COUNT, type Category } from '../../../shared/seektopia-clues';
import { cardFloor, CURSES, type Card } from '../../../shared/seektopia-cards';
import { UNOPPOSED, type Channel, type Decision, type HiderView, type Proposal, type PublicCurse, type PublicView, type SeektopiaView } from '../../../shared/seektopia-view';
import type { GameViewProps } from '..';
import { getNet } from '../../net';
import { PhotoImage, PhotoPicker, SeekMap, SketchImage } from './Map';
import { guestHere } from '../../audio';
import { Found, Rumours, Trail } from './Living';
import { townXY } from './atlas-geometry';
import { Moments, Results, Tour, TourPhone } from './Show';

export const timestr = (seconds: number) => {
  const n = Math.max(0, Math.ceil(seconds));
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
};
export const phaseTitle = { intro: 'How to play', planning: 'Planning', hiding: 'Head start', regional: 'Regional search', local: 'Local search', reveal: 'Reveal' };
const beforeSearch = (view: PublicView) => view.phase === 'intro' || view.phase === 'planning' || view.phase === 'hiding';
const channels: Channel[] = ['move', 'question', 'investigate'];
const modeIcon: Record<Mode, string> = { walk: '🚶', horse: '🏇', coach: '🐴', train: '🚂', row: '🚣', canal: '🛶', ferry: '⛴️' };
const allModes = Object.keys(MODES) as Mode[];
type Act = (type: string, data?: unknown) => void;
/** With one seeker every action happens at once. With more, a button carries an empty seat for everyone it takes (Pips), and tapping it sits you down in one. */
const solo = (view: PublicView) => view.seekers.length <= 1;
const small = (text: string) => text[0].toLowerCase() + text.slice(1);
/** The same, for screen readers. */
const voteTo = (view: PublicView, text: string) => solo(view) ? text : 'Vote to ' + small(text);
/** One seat for each vote it takes: a face for everyone who is in, and yours, faint, in the seat that is waiting for you. */
function Pips({ view, snap, voters = [] }: { view: PublicView; snap: Snapshot; voters?: string[] }) {
  if (solo(view)) return null;
  const you = snap.you, open = Math.max(0, view.needed - voters.length), invite = !!voters.length && !!you && !voters.includes(you.id);
  return <span className="sk-pips" aria-hidden="true">
    {voters.map(id => { const p = snap.players.find(p => p.id === id); return <i key={id} className="in" style={{ background: p?.color }}>{p?.avatar}</i>; })}
    {Array.from({ length: open }, (_, k) => <i key={k} className={invite && !k ? 'you' : ''}>{invite && !k ? you!.avatar : ''}</i>)}
  </span>;
}

/** Game time at ~30 frames a second. Each server update is blended in over about a second instead of snapping,
 *  and small corrections never run the clock backwards, so moving pieces glide instead of jumping. */
export function useClock(view: PublicView, paused: boolean, fps = 30) {
  const [time, setTime] = useState(view.now);
  const base = useRef({ at: performance.now(), now: view.now, rate: view.rate });
  const drift = useRef(0);
  const shown = useRef(view.now);
  useEffect(() => {
    const at = performance.now(), old = base.current;
    const predicted = old.now + (at - old.at) * old.rate / 1000 + drift.current;
    base.current = { at, now: view.now, rate: view.rate };
    drift.current = Math.abs(predicted - view.now) < 2 ? predicted - view.now : 0;
    if (paused) { shown.current = view.now; setTime(view.now); return; }
    let frame = 0, last = 0;
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop);
      if (t - last < 1000 / fps - 1.4) return;
      drift.current *= Math.pow(.25, (t - (last || t)) / 1000);
      last = t;
      const b = base.current, next = b.now + (t - b.at) * b.rate / 1000 + drift.current;
      shown.current = next < shown.current && next > shown.current - 2 ? shown.current : next;
      setTime(shown.current);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [view.now, view.rate, paused, fps]);
  return time;
}
/** How often everything but the map refreshes: often enough for a countdown. */
const PAGE_FPS = 4;
/** The map keeps its own faster clock, so the page around it isn't redrawn with every step a train takes. */
export function LiveMap({ view, snap, fps = 24, ...props }: Omit<React.ComponentProps<typeof SeekMap>, 'now' | 'others' | 'atlas'> & { view: PublicView; snap: Snapshot; fps?: number }) {
  const now = useClock(view, snap.paused, fps);
  const others = useMemo(() => view.others?.map(o => ({ ...o, people: snap.players.filter(p => o.seekers.includes(p.id)) })), [view.others, snap.players]);
  return <SeekMap {...props} atlas={view.atlas} others={others} now={now} />;
}
export const PARTY_NAME = ['Lantern party', 'Compass party'];
export function spy(snap: Snapshot, view: PublicView) {
  return snap.players.find(p => p.id === view.hider)?.name ?? 'The hider';
}
function party(snap: Snapshot, view: PublicView) { return snap.players.filter(p => view.seekers.includes(p.id)); }
function Clock({ view, now }: { view: PublicView; now: number }) {
  const deadline = view.deadline ?? view.cap;
  const label = deadline !== null ? 'Time remaining' : 'Round time';
  return <time className="sk-clock" aria-label={label} title={label}>{timestr(deadline !== null ? deadline - now : now - view.started)}</time>;
}
function ExtraTime({ snap, view }: { snap: Snapshot; view: PublicView }) {
  if (!snap.canHost || snap.paused || view.phase === 'planning' || view.phase === 'reveal' || (view.deadline ?? view.cap) === null) return null;
  return <button className="sk-map-mode sk-extra-time" aria-label="Add 10 seconds" onClick={() => void getNet().host('extend', { seconds: 10 })}>+10s</button>;
}
/** The host screen counts the whole round, head start included, instead of the current phase. */
function RoundClock({ view, now }: { view: PublicView; now: number }) {
  return <time className="sk-clock" aria-label="Round time" title="Round time">{timestr(now - view.started)}</time>;
}
function Scores({ view, snap }: { view: PublicView; snap: Snapshot }) {
  const result = view.result!;
  return <section className="sk-reveal">
    <span>{result.found ? 'Found' : 'Time expired'}</span>
    <h2>{result.spot}</h2>
    <p>{spy(snap, view)} hid in {result.settlement}.</p>
    <dl><div><dt>Head start</dt><dd>{timestr(result.hiding)}</dd></div><div><dt>Regional</dt><dd>{timestr(result.regional)}</dd></div><div><dt>Local</dt><dd>{timestr(result.local)}</dd></div>
      <div><dt>Search total</dt><dd>{timestr(result.total)}</dd></div><div><dt>Score</dt><dd>{result.score}</dd></div></dl>
    {result.finders && <p><b>{PARTY_NAME[result.party ?? 0]}</b> made the find: +{result.finderBonus} each.</p>}
    {!!result.seekerPoints && <p>Seekers score {result.seekerPoints} each.</p>}
    <p>{result.bonus.length ? 'Retained bonuses · ' + result.bonus.map(c => '+' + c.seconds + 's').join(', ') : 'No retained time bonuses.'}</p>
    <ol>{snap.players.filter(p => p.inGame).slice().sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0)).map(p =>
      <li key={p.id}><span>{p.avatar} {p.name}</span><b>{view.scores[p.id] ?? 0}</b></li>)}</ol>
  </section>;
}
function Transit({ route, now, stopping, destination }: { route: Route | null; now: number; stopping?: boolean; destination?: string }) {
  if (!route) return null;
  return <div className="sk-transit">
    <b>{route.name}{destination ? ' → ' + destination : ''}</b>
    <span>{now < route.depart ? 'Departs in ' + timestr(route.depart - now) : 'Underway · arrival in ' + timestr(route.arrive - now)}</span>
    {stopping && <span>Stopping at the next permitted stop</span>}
  </div>;
}
/** Several curses can run at once: one card each. */
function Curse({ view, snap, now, act }: { view: PublicView; snap: Snapshot; now: number; act?: Act }) {
  const places = view.town?.blocks ?? view.atlas.cells;
  const roll = view.transportEffect && view.travel?.mode === 'walk' && view.news.find((note, i) => i < 2 &&
    (note.startsWith('Walking roll ') || note.startsWith('Fresh Cobbles · rolled ')));
  return <>{view.curses.map(curse => <div className="sk-curse" key={curse.name}>
    <header><b>{curse.name}</b><span>{timestr(curse.expires - now)}</span></header>
    <p>{curse.text}</p>
    {!!curse.targets.length && <p>{curse.targets.map(id => (curse.completed.includes(id) ? '✓ ' : '') + places[id].name).join(' · ')}</p>}
    {act && curse.repairMode && <button type="button" className="sk-go" disabled={!curse.canRepair} onClick={() => act('vote', { kind: 'repair', mode: curse.repairMode })}><span>{curse.canRepair ? 'Reopen the service' : 'Go to a marked place to reopen it'}</span>{curse.canRepair && <Pips view={view} snap={snap} />}</button>}
  </div>)}{roll && <div className="sk-pending" role="status">{roll}</div>}</>;
}
/** What the map needs to know about every curse in play: errand targets, a closed bridge, and any fog. */
function mapCurse(view: PublicView): PublicCurse | null {
  if (!view.curses.length) return null;
  return { name: '', text: '', expires: 0, targets: view.curses.flatMap(c => c.targets), completed: view.curses.flatMap(c => c.completed),
    bridge: view.curses.find(c => c.bridge)?.bridge ?? null, fog: view.fog };
}
/** Every vote in the air, always in reach at the bottom of the phone. It fills up until it goes ahead by itself, or everybody's seat is taken. */
function VoteBar({ view, snap, now, act, all = false }: { view: PublicView; snap: Snapshot; now: number; act: Act; all?: boolean }) {
  const me = snap.you?.id ?? '';
  const votes = channels.flatMap(channel => view.proposals[channel].filter(p => p.voters.length).map(p => ({ channel, p })))
    .sort((a, b) => b.p.voters.length - a.p.voters.length || a.p.started - b.p.started);
  if (!votes.length || solo(view) && !votes.some(v => v.p.waiting)) return null;
  return <div className="sk-vote-bar" role="group" aria-label="Active votes">
    {votes.slice(0, all ? 99 : 3).map(({ channel, p }) => {
      const mine = p.voters.includes(me), left = p.passAt === undefined ? null : Math.max(0, p.passAt - now);
      return <button key={p.key} className={'sk-vote' + (mine ? ' mine' : '')} aria-pressed={mine} aria-label={'Vote: ' + p.label} style={{ '--go': left === null ? 0 : 1 - left / UNOPPOSED } as React.CSSProperties}
        onClick={() => mine ? act('withdraw', { channel }) : act('vote', p.decision)}>
        <span>{p.waiting && <small>Next</small>}{p.label}</span>
        <Pips view={view} snap={snap} voters={p.voters} />{left !== null && <em>{Math.ceil(left)}</em>}{mine && <b aria-hidden="true">✕</b>}
      </button>;
    })}
  </div>;
}
/** Thermometer progress: straight-line distance from the start, which a winding route covers more slowly than its steps. */
function surveyProgress(view: PublicView) {
  const p = view.pending!, unit = view.town ? 'blocks' : 'hexes', range = p.question.range ?? 0;
  const town = view.town;
  const origin = town ? town.blocks.find(b => b.name === p.at) : view.atlas.cells.find(c => c.name === p.at);
  const gone = !origin ? null : town ? blockDistance(origin as typeof town.blocks[number], town.blocks[view.position]) : hexDistance(origin as typeof view.atlas.cells[number], view.atlas.cells[view.position]);
  return 'Answered once you are ' + range + ' ' + unit + ' in a straight line from ' + p.at + (gone === null ? '' : ' · now ' + Math.min(gone, range) + ' of ' + range);
}
function QuestionStatus({ view, now, act, snap }: { view: PublicView; now: number; act?: Act; snap?: Snapshot }) {
  const p = view.pending;
  if (!p) return null;
  return <div className="sk-pending" role="status"><b>{p.question.text}</b><span>
    {p.walking ? (p.other ? 'The other party is on a distance survey from ' + p.at : surveyProgress(view)) : 'Hider response window · ' + timestr((p.until ?? now) - now)}
  </span>
    {p.walking && !p.other && act && snap && <button className="sk-go quiet" onClick={() => act('vote', { kind: 'cancel' })}><span>Abandon the survey</span><Pips view={view} snap={snap} /></button>}
  </div>;
}
/** A question going out and its answer coming back, for a phone that is on another panel. Tapping it opens the answers. */
function QuestionToasts({ view, onOpen }: { view: PublicView; onOpen(): void }) {
  const [toast, setToast] = useState<{ head: string; body?: string } | null>(null);
  const seen = useRef<{ pending: string | null; clue: number } | null>(null);
  const pendingKey = view.pending ? view.pending.question.id + '@' + view.pending.at : null;
  const latest = view.clues[0];
  useEffect(() => {
    const prev = seen.current;
    seen.current = { pending: pendingKey, clue: latest?.id ?? -1 };
    if (!prev) return;
    if (latest && latest.id > prev.clue) setToast({ head: latest.question, body: answerText(latest) });
    else if (pendingKey && pendingKey !== prev.pending) setToast({ head: view.pending!.question.text });
  }, [pendingKey, latest?.id]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(timer);
  }, [toast]);
  return toast && <div className="sk-toasts" role="status"><button key={toast.head + toast.body} className="sk-toast" onClick={() => { setToast(null); onOpen(); }}>
    <small>{toast.head}</small>{toast.body ? <b>{toast.body}</b> : <i className="sk-asking" aria-label="Waiting for the answer"><u /><u /><u /></i>}</button></div>;
}
function answerText(clue: PublicView['clues'][number]) {
  return clue.rhymeWords?.join(' · ') ?? clue.text;
}
function answerWithLocation(clue: PublicView['clues'][number]) {
  return answerText(clue) + ' · Asked at ' + clue.at + (clue.reference ? ' · ' + clue.reference : '');
}
function History({ view, limit = 80 }: { view: PublicView; limit?: number }) {
  if (!view.clues.length) return <p className="sk-muted">Answers will appear here as you ask questions.</p>;
  return <div className="sk-clues">
    {view.clues.slice(0, limit).map(clue => <article key={clue.id}>
      <small>Asked at {clue.at}{clue.reference ? ' · ' + clue.reference : ''}</small>
      <p>{clue.question}</p>
      <strong>{answerText(clue)}</strong>
      {clue.sketch && <SketchImage sketch={clue.sketch} />}
      {clue.photo && <PhotoImage photo={clue.photo} />}
    </article>)}
  </div>;
}
/**
 * The seekers' question deck: category chips across the top, then one tile per question with its price
 * (what the hider draws and keeps) and an Ask button. Questions asked from here show their answer instead.
 */
function QuestionCooldown({ view, now }: { view: PublicView; now: number }) {
  if (view.questionLock <= now) return null;
  return <div className="sk-pending"><b>{view.lockReason === 'Rejected' ? 'Wrong town' : 'Question cooldown'}</b>
    <span>Next question in {timestr(view.questionLock - now)}</span></div>;
}

/** What a question costs: the cards the hider gets to look at, and how many of them stay. */
function Price({ draw }: { draw: number }) {
  return <span className="sk-price" aria-label={draw === 1 ? 'Hider draws 1 card' : 'Hider draws ' + draw + ', keeps 1'} title={draw === 1 ? 'Hider draws 1 card' : 'Hider draws ' + draw + ', keeps 1'}>
    Hider {Array.from({ length: draw }, (_, k) => <i key={k} className={k ? '' : 'keep'} />)}</span>;
}
/** How long a tapped question takes to go out when there is nobody to vote with. Tapping it again takes it back. */
const ASK_MS = 1100;
function Questions({ view, snap, now, act }: { view: PublicView; snap: Snapshot; now: number; act?: Act }) {
  const [filter, setCategory] = useState<Category | 'All'>('All'), [going, setGoing] = useState<string | null>(null);
  const cats = QUESTION_CATEGORIES.filter(c => view.pool.some(q => q.category === c));
  const category = filter !== 'All' && cats.includes(filter) ? filter : 'All';
  const open = (c: Category) => view.pool.filter(q => q.category === c && !view.askedHere.includes(q.id)).length;
  // What can be asked right now comes first, what is used up last.
  const rank = (id: string) => view.askedHere.includes(id) ? 2 : view.questionsBlocked.includes(id) && !view.queuedQuestions.includes(id) ? 1 : 0;
  const shown = cats.filter(c => category === 'All' || c === category).flatMap(c => view.pool.filter(q => q.category === c)).sort((a, b) => rank(a.id) - rank(b.id));
  const send = useRef(act); send.current = act;
  useEffect(() => {
    if (!going) return;
    const timer = setTimeout(() => { send.current?.('vote', { kind: 'ask', id: going }); setGoing(null); }, ASK_MS);
    return () => clearTimeout(timer);
  }, [going]);
  const me = snap.you?.id ?? '';
  return <section className="sk-panel sk-question-panel">
    <div className="sk-chips" role="group" aria-label="Question categories">
      <button aria-pressed={category === 'All'} onClick={() => setCategory('All')}>All</button>
      {cats.map(c => <button key={c} aria-pressed={category === c} style={{ '--question': questionColor[c] } as React.CSSProperties} onClick={() => setCategory(c)}>{c} <small>{open(c)}</small></button>)}
    </div>
    <QuestionStatus view={view} now={now} act={act} snap={snap} />
    {view.errand && <div className="sk-pending"><b>{view.errand.back > view.errand.done ? 'Errand walk' : 'Checking in'}</b><span>{view.errand.back === view.errand.done ? 'At ' + view.errand.place + ': done in ' + timestr(view.errand.done - now) : view.errand.done > now ? 'Reaching ' + view.errand.place + ' in ' + timestr(view.errand.done - now) : 'Walking back from ' + view.errand.place + ': at the gate in ' + timestr(view.errand.back - now)}</span></div>}
    <QuestionCooldown view={view} now={now} />
    <div className="sk-question-tiles">{shown.map(q => {
      const askedHere = view.askedHere.includes(q.id);
      const answer = view.clues.find(c => c.questionId === q.id && (!askedHere || q.shared || q.rule === 'name-rhyme' || c.origin === view.position && c.town === (view.town?.hexId ?? null)));
      const later = view.queuedQuestions.includes(q.id), blocked = view.questionsBlocked.includes(q.id) && !later;
      const voters = view.proposals.question.find(p => p.decision.kind === 'ask' && p.decision.id === q.id)?.voters ?? [], mine = voters.includes(me);
      const state = askedHere ? 'asked' : blocked ? 'blocked' : going === q.id || mine ? 'mine' : 'open';
      const tap = () => solo(view) ? setGoing(going === q.id ? null : q.id) : mine ? act!('withdraw', { channel: 'question' }) : act!('vote', { kind: 'ask', id: q.id });
      const body = <>
        <p>{q.text}</p>
        {askedHere ? <strong>{answer ? answerText(answer) : q.shared ? 'Used this round' : 'Asked here'}</strong> :
          <span className="sk-ask-foot">{blocked && act ? <em>{view.blockReasons?.[q.id] ?? 'Not now'}</em> : <Price draw={questionDraw(q)} />}
            {answer && <em>Last time: {answerText(answer)}</em>}{act && !blocked && <Pips view={view} snap={snap} voters={voters} />}</span>}
      </>;
      const props = { 'data-state': state, style: { '--question': questionColor[q.category] } as React.CSSProperties };
      return act && !askedHere ? <button key={q.id} {...props} className={going === q.id ? 'sk-ask going' : 'sk-ask'} disabled={blocked} aria-pressed={mine} aria-label={voteTo(view, later ? 'Queue question' : 'Ask') + ': ' + q.text} onClick={tap}>{body}</button> :
        <article key={q.id} {...props} className="sk-ask">{body}</article>;
    })}</div>
  </section>;
}

export const questionColor: Record<Category, string> = { Position: '#86b6bb', Terrain: '#acbc85', Routes: '#e9c488', Places: '#aa9fbf', Photos: '#c9b27a' };
function QuestionWall({ view, now }: { view: PublicView; now: number }) {
  const current = view.pending?.question.id;
  const clue = view.clues.find(c => c.sketch);
  return <section className="sk-question-wall" aria-label="Round questions">
    <h2>Questions</h2>
    <QuestionCooldown view={view} now={now} />
    <div className="sk-question-grid">
      {QUESTION_CATEGORIES.map(category => {
        const questions = view.pool.filter(q => q.category === category);
        if (!questions.length) return null;
        return <section key={category} className="sk-question-group" data-category={category} style={{ '--question': questionColor[category] } as React.CSSProperties}>
          <h3>{category}</h3>
          <ul>{questions.map(q => {
            const response = view.clues.find(c => c.questionId === q.id);
            const active = q.id === current;
            const votes = view.proposals.question.find(p => p.decision.kind === 'ask' && p.decision.id === q.id)?.voters.length ?? 0;
            return <li key={q.id} data-question={q.id} data-state={active ? 'active' : response ? 'answered' : 'open'}>
              <div><span>{q.text}</span>
                {active ? <small>{view.pending!.walking ? 'Survey underway' : 'Answer in ' + timestr((view.pending!.until ?? now) - now)}</small> :
                  response && response.id !== view.clues[0]?.id ? <small>{answerWithLocation(response)}</small> : null}
              </div>
              {votes > 0 && <b>{votes}/{view.needed}</b>}
            </li>;
          })}</ul>
        </section>;
      })}
    </div>
    {clue?.sketch && <div className="sk-wall-sketch"><SketchImage sketch={clue.sketch} /></div>}
  </section>;
}
function AtlasKey() {
  return <ul className="sk-atlas-key" aria-label="Map routes">
    <li className="sk-key-rail">Railway</li><li className="sk-key-canal">Canal</li><li className="sk-key-river">River</li>
    <li className="sk-key-road" title="Tan roads are coach roads: hire a stagecoach at any stop and it leaves as soon as the horses are harnessed.">Coach road</li><li className="sk-key-ferry">Ferry</li>
    <li className="sk-key-hub">Transfer</li>
  </ul>;
}

function StreetKey() {
  return <ul className="sk-atlas-key" aria-label="Street widths">
    <li className="sk-key-wide">{STREET_WIDTH_LABEL.main}</li><li className="sk-key-lane">{STREET_WIDTH_LABEL.lane}</li>
  </ul>;
}

/** One search party on the TV: where they are, the map around them and what they are voting on. */
function PartyBoard({ view, snap, now }: { view: PublicView; snap: Snapshot; now: number }) {
  const place = view.town?.blocks[view.position]?.name ?? view.atlas.cells[view.position].name;
  const destination = view.travel ? (view.town?.blocks ?? view.atlas.cells)[view.travel.to]?.name : undefined;
  const groupVotes = [...view.proposals.move, ...view.proposals.investigate].filter(p => p.voters.length > 0);
  const [overview, setOverview] = useState(false);
  // The end of a round plays back the hider's journey before it goes into town.
  const replay = view.result?.trail?.length ? (now - view.phaseStarted - .8) / 5.5 : 2, replaying = replay < 1.25;
  const town = replaying ? undefined : view.town, hiding = view.phase === 'hiding' || view.phase === 'planning';
  const spot = town && view.result ? townXY(town.blocks[view.result.spotId]) : null;
  const hider = snap.players.find(p => p.id === view.hider);
  return <section className="sk-board">
        <div className="sk-board-foot">
          <div className="sk-location"><small>{replaying ? 'The secret journey' : view.result ? 'Hiding spot' : view.party !== undefined ? PARTY_NAME[view.party] + ' · ' + party(snap, view).map(p => p.name).join(', ') : view.travel ? 'Party en route' : 'Search party'}</small>
            <b className="sk-public-stop">{replaying ? 'Where did ' + spy(snap, view) + ' go?' : view.result ? view.result.spot + ', ' + view.result.settlement : view.travel ? place + ' → ' + destination : place}{view.party !== undefined && view.town ? ', ' + view.town.name : ''}</b>
            {view.travel && <small>{view.travel.name} · {now < view.travel.depart ? 'Leaves in ' + timestr(view.travel.depart - now) : 'Arrives in ' + timestr(view.travel.arrive - now)}</small>}
          </div>
          {!view.result && <button className="sk-map-mode" onClick={() => setOverview(!overview)}>{overview ? 'Follow party' : 'Map overview'}</button>}
        </div>
        <LiveMap view={view} snap={snap} fps={30} town={town} position={replaying ? view.atlas.start : view.position} route={view.travel} people={replaying ? [] : view.result ? view.result.found ? party(snap, view) : [] : party(snap, view)}
          notes={view.result ? undefined : view.annotations} ruledOut={view.ruledOut} curse={mapCurse(view)} inspected={replaying ? undefined : view.inspected} chosen={town ? view.result?.spotId : undefined} traffic={{ pace: view.townSpeed, schedule: view.schedule }}
          living={{ players: snap.players, sky: now - view.started, asking: !!view.pending && !view.pending.other, hound: !view.party && guestHere() }} look={spot}
          key={town?.hexId ?? 'atlas'} follow={overview || replaying ? 1 : spot ? 2.1 : town ? 1.25 : hiding ? 1.35 : 1.85} layer={town ? 'transport' : 'atlas'}>
          {(chart, xy) => <>
            {view.phase === 'hiding' && <Rumours atlas={view.atlas} now={now} />}
            {replaying && chart && <Trail trail={view.result!.trail} atlas={view.atlas} chart={chart} t={Math.max(0, Math.min(1, replay))} hider={hider} />}
            {spot && hider && <Found p={hider} at={xy(view.result!.spotId)} since={now - view.phaseStarted - 7.6} />}
          </>}
        </LiveMap>
        <Moments view={view} snap={snap} shared={!view.party} />
        {town ? <StreetKey /> : <AtlasKey />}
        {!!groupVotes.length && <ul className="sk-public-votes">{groupVotes.map(p => <li key={p.key}><span>{p.label}</span><b>{p.voters.length}/{view.needed}</b></li>)}</ul>}
      </section>;
}

export function SeektopiaScreen({ snap, view: incoming }: GameViewProps) {
  const first = incoming as PublicView, boards = [first, ...first.split ?? []];
  if (first.tour) return <Tour view={first} snap={snap} />;
  return <Search first={first} boards={boards} snap={snap} />;
}
function Search({ first, boards, snap }: { first: PublicView; boards: PublicView[]; snap: Snapshot }) {
  // The side panel goes with whichever party is searching a town.
  const view = boards.find(v => v.town) ?? first;
  const now = useClock(first, snap.paused, PAGE_FPS);
  const latest = view.clues[0];
  // Nobody can scroll the TV, so the question list is as big as it can be with all of it showing.
  const side = useRef<HTMLElement>(null);
  useEffect(() => {
    const fit = () => {
      const el = side.current, wall = el?.querySelector<HTMLElement>('.sk-question-wall, .sk-end');
      if (!el || !wall) return;
      let size = (wall.matches('.sk-end') ? 1 : 1.25) * biggest();
      wall.style.zoom = String(size);
      while ((el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 1 || wall.scrollWidth > wall.clientWidth + 1) && size > .46) wall.style.zoom = String(size -= .04);
    };
    fit();
    const t = setInterval(fit, 700);
    window.addEventListener('resize', fit);
    const more = new MutationObserver(fit);
    if (side.current) more.observe(side.current, { childList: true, subtree: true });
    return () => { more.disconnect(); clearInterval(t); window.removeEventListener('resize', fit); };
  }, [latest?.id, !!view.pending, view.curses.length, view.phase, boards.length]);
  return <div className={'sk sk-tv' + (boards.length > 1 ? ' sk-two' : '')}>
    <header className="sk-tv-head">
      <div className="sk-title-line">
        <div className="sk-kicker">Round {view.round} of {view.rounds}<span>{phaseTitle[view.phase]}</span></div>
        <h1>{boards.length === 1 && !(view.result && now - view.phaseStarted < 7.7) && view.town?.name || view.atlas.name}</h1>
      </div>
      <div className="sk-time-block">
        <small>{view.phase === 'planning' ? spy(snap, view) + ' is planning' : view.phase === 'hiding' ? spy(snap, view) + ' is hiding' : 'Round time'}</small>
        {beforeSearch(view) ? <Clock view={view} now={now} /> : <RoundClock view={view} now={now} />}
        <ExtraTime snap={snap} view={view} />
      </div>
    </header>
    <div className="sk-tv-layout">
      <div className="sk-boards">{boards.map((v, i) => <PartyBoard key={i} view={v} snap={snap} now={now} />)}</div>
      <aside className="sk-dispatch" ref={side}>
        {view.result ? <><Results view={view} snap={snap} /><button onClick={() => void getNet().host('advance')}>{view.round === view.rounds ? 'Show final standings' : 'Start next round'}</button></> : <>
          {view.pending ? <div className="sk-live-clue" aria-live="polite"><small>Question in play</small><QuestionStatus view={view} now={now} /></div> :
            latest && <article className="sk-live-clue" aria-live="polite"><small>Latest answer</small><p>{latest.question}</p><strong>{answerText(latest)}</strong>
              <span>Asked at {latest.at}{latest.reference ? ' · ' + latest.reference : ''}</span>
              {latest.photo && <PhotoImage photo={latest.photo} />}
            </article>}
          <Curse view={view} snap={snap} now={now} />
          <QuestionWall view={view} now={now} />
        </>}
      </aside>
    </div>
  </div>;
}

type Plan = { key: string; mode: Mode; to: number; arrive: number; title: string; detail: string; button: string; route: Route };
const isTransit = (mode: Mode) => mode !== 'walk' && mode !== 'horse';
/**
 * Every way to reach a clicked place, fastest first, like a maps app: walking, riding from a stable,
 * boarding transit here (getting off at the nearest stop and walking on if it doesn't stop there),
 * or walking to a stop where that transit can be boarded. Partway through a walk, plans start where the current step ends.
 */
function usePlans(view: PublicView, now: number, to: number | null, hidden?: HiderView): Plan[] {
  const travel = hidden ? hidden.secretTravel : view.travel;
  const leg = !hidden && view.stopping ? undefined : walkingLeg(travel, now);
  const futureTrip = !hidden && travel && !leg ? travel : null;
  const position = leg ? leg.to : hidden?.hiddenAt ?? futureTrip?.to ?? view.position;
  const boardable = view.town && !hidden ? ['walk' as Mode] : allModes;
  const modes = leg ? ['walk' as Mode] : boardable;
  const bridge = hidden ? null : view.curses.find(c => c.bridge)?.bridge ?? null;
  const pace = view.townSpeed;
  const regional = to !== null && to !== position && (!!hidden || !view.town);
  const tables = useMemo(() => {
    if (!regional) return null;
    const { cells } = view.atlas;
    const near = (id: number) => hexDistance(cells[id], cells[position]);
    const table = (from: number, mode: Mode) => routeTable(view.atlas, from, mode, regionalModeSpeed(mode, pace), bridge);
    const walk = table(position, 'walk');
    const direct = modes.map(mode => ({ mode, table: table(position, mode) }));
    // For transit not boardable here: the nearest few places where it is, if they are on the way.
    const transfers = boardable.flatMap(mode => {
      const tag = boardingTag(mode);
      if (!tag || (!leg && cells[position].tags.includes(tag))) return [];
      return cells.filter(c => c.tags.includes(tag) && c.id !== to && near(c.id) < near(to!)).sort((a, b) => near(a.id) - near(b.id))
        .slice(0, 6).map(stop => ({ mode, stop: stop.id, table: table(stop.id, mode) }));
    });
    // Transit that passes by without stopping at the destination: get off at a stop nearby and walk the rest.
    const exits = modes.filter(isTransit).flatMap(mode => {
      const stops = [...new Set(view.atlas.corridors.filter(c => c.mode === mode).flatMap(c => c.stops))];
      if (!stops.length) return [];
      return stops.filter(id => id !== to && id !== position && hexDistance(cells[id], cells[to!]) <= 3)
        .sort((a, b) => hexDistance(cells[a], cells[to!]) - hexDistance(cells[b], cells[to!])).slice(0, 4)
        .map(stop => ({ mode, stop, walk: table(stop, 'walk') }));
    });
    return { walk, direct, transfers, exits };
  }, [regional, to, view.atlas, position, pace, bridge, modes.join('/'), boardable.join('/'), !!leg]);
  if (!boardable.length || to === null || to === position && !leg) return [];
  const start = leg?.end ?? futureTrip?.arrive ?? (hidden && view.phase === 'planning' ? view.deadline ?? now : view.errand?.back && !hidden ? Math.max(now, view.errand.back) : now);
  const sites = view.town && !hidden ? view.town.blocks : view.atlas.cells;
  const deadline = hidden ? view.hidingDeadline ?? view.deadline ?? Infinity : Infinity;
  const onward = (route: Route | null) => leg && travel ? continueWalk(travel, now, route) : route;
  if (!tables) {
    if (leg && to === position) { const route = onward(null)!; return [{ key: 'walk', mode: 'walk', to, arrive: route.arrive, title: 'Walk', detail: 'Stop after this block', button: 'Walk there', route }]; }
    const route = onward(townRoute(view.town!, position, to, start, view.townSpeed));
    return route ? [{ key: 'walk', mode: 'walk', to, arrive: route.arrive, title: 'Walk', detail: route.legs.length + ' blocks', button: 'Walk there', route }] : [];
  }
  const plans: Plan[] = [];
  for (const { mode, table } of tables.direct) {
    const route = table(to, start, view.schedule);
    if (!route || route.arrive > deadline) continue;
    const stops = laterStops(view.atlas, route, route.depart).length;
    const passes = footOnlyPasses(route).length;
    const valley = route.legs.filter(leg => leg.valleyRoad).length >= Math.max(2, route.legs.length * .6);
    plans.push({ key: mode, mode, to, arrive: route.arrive, title: isTransit(mode) ? route.name : MODES[mode].name,
      detail: mode === 'horse' ? (valley ? 'Via the valley road' : 'From the stable here') : mode === 'walk' ?
        (passes ? passes + (passes === 1 ? ' foot-only pass' : ' foot-only passes') : '') :
        (route.depart > now ? 'Leaves in ' + timestr(route.depart - now) : 'Leaving now') + ' · ' + (stops ? stops + ' stops on the way' : 'non-stop'),
      button: mode === 'walk' ? 'Walk' : mode === 'horse' ? 'Ride' : 'Board', route: onward(route)! });
  }
  const walking = plans.find(p => p.mode === 'walk')?.arrive ?? Infinity;
  const best = new Map<string, Plan>();
  const offer = (key: string, plan: Plan) => {
    if (plan.arrive <= deadline && plan.arrive < walking - 10 && (best.get(key)?.arrive ?? Infinity) > plan.arrive) best.set(key, plan);
  };
  for (const { mode, stop, walk } of tables.exits) {
    if (plans.some(p => p.mode === mode)) continue;
    const ride = tables.direct.find(d => d.mode === mode)!.table(stop, start, view.schedule);
    const after = ride && walk(to, ride.arrive, view.schedule);
    if (!ride || !after) continue;
    const name = sites[stop].name;
    offer('exit-' + mode, { key: mode + '>' + stop, mode, to: stop, arrive: after.arrive, title: ride.name + ' to ' + name + ', then walk', route: ride,
      detail: (ride.depart > now ? 'Leaves in ' + timestr(ride.depart - now) : 'Leaving now') + ' · walk ' + timestr(after.arrive - ride.arrive) + ' from ' + name, button: 'Board to ' + name });
  }
  for (const { mode, stop, table } of tables.transfers) {
    if (plans.some(p => p.mode === mode)) continue;
    const walk = stop === position && leg ? onward(null) : onward(tables.walk(stop, start, view.schedule));
    const at = walk?.arrive ?? (stop === position ? now : null);
    const ride = at === null ? null : table(to, at, view.schedule);
    if (!ride || !walk) continue;
    const name = sites[stop].name;
    offer('via-' + mode, { key: mode + '-' + stop, mode: 'walk', to: stop, arrive: ride.arrive, title: 'Walk to ' + name + ', then ' + (isTransit(mode) ? ride.name : 'ride'), route: walk,
      detail: 'Walk ' + timestr(at! - now) + (ride.depart > at! ? ' · wait ' + timestr(ride.depart - at!) : ''), button: 'Walk to ' + name });
  }
  return [...plans, ...best.values()].sort((a, b) => a.arrive - b.arrive);
}
/** The place that was tapped, at the bottom of the phone: the ways to get there side by side, and one button that goes. */
function GoTo({ plans, now, name, note, children, onClear, onGo, label, seats, queued, empty }: { plans: Plan[]; now: number; name: string; note?: string; children?: React.ReactNode; onClear(): void; onGo(plan: Plan): void;
  label(plan: Plan): string; seats?: React.ReactNode; /** Tapped before it could start: when it will. */ queued?: number | null; empty: string }) {
  const [way, setWay] = useState<string | null>(null), plan = plans.find(p => p.key === way) ?? plans[0];
  return <div className="sk-site sk-destination">
    <header><div><h3>{name}</h3>{note && <small>{note}</small>}</div><button className="sk-clear-site" aria-label="Clear selection" onClick={onClear}>×</button></header>
    {plans.length > 1 && <div className="sk-ways" role="radiogroup" aria-label="Ways to get there">{plans.slice(0, 5).map(p => <button key={p.key} role="radio" aria-checked={p === plan} aria-label={p.title + ', ' + timestr(p.arrive - now)} onClick={() => setWay(p.key)}>
      <i aria-hidden="true">{p.key.includes('-') ? '🚶' : ''}{modeIcon[p.key.split(/[->]/)[0] as Mode] ?? modeIcon[p.mode]}{p.key.includes('>') ? '🚶' : ''}</i><b>{timestr(p.arrive - now)}</b></button>)}</div>}
    {plan && (plan.title !== 'Walk' || plan.detail) && <small className="sk-way-note">{plan.title}{plan.detail && ' · ' + plan.detail}</small>}
    {children}
    <button className={'sk-go' + (queued != null ? ' queued' : '')} disabled={!plan} onClick={() => plan && onGo(plan)}>
      <span>{plan ? queued != null ? 'Off in' : label(plan) : empty}</span>{queued != null ? <b>{timestr(queued)}</b> : plan && <b>{timestr(plan.arrive - now)}</b>}{plan && seats}</button>
  </div>;
}
/** While moving: transit lists the stops still ahead so you can get off at any of them; walking can just stop. */
function Riding({ atlas, route, now, sites, stopping, local, stop, seats, children }: { /** Goes next to the stop button. */ children?: React.ReactNode;
  atlas: PublicView['atlas']; route: Route; now: number; sites: { name: string }[]; stopping?: boolean; local?: boolean; stop(at?: number): void; seats?: React.ReactNode;
}) {
  const transit = !local && isTransit(route.mode), waiting = now < route.depart, begun = waiting ? now : route.depart;
  const ahead = transit && !waiting ? laterStops(atlas, route, now) : [];
  return <div className="sk-riding">
    <div className="sk-riding-bar" style={{ '--go': waiting ? 0 : (now - begun) / Math.max(1, route.arrive - begun) } as React.CSSProperties}><i aria-hidden="true">{modeIcon[route.mode]}</i>
      <span><small>{waiting ? 'Leaves in ' + timestr(route.depart - now) : stopping ? 'Stopping' : route.name}</small><b>{sites[route.to]?.name}</b></span><em>{timestr(route.arrive - now)}</em></div>
    {!stopping && !!ahead.length && <div className="sk-ways" role="group" aria-label="Get off early at">{ahead.map(i => <button key={i} aria-label={'Get off at ' + sites[route.legs[i].to]?.name} onClick={() => stop(route.legs[i].to)}><i>{sites[route.legs[i].to]?.name}</i><b>{timestr(route.legs[i].end - now)}</b></button>)}</div>}
    <div className="sk-dock-row">{!stopping && (waiting || !transit || !!ahead.length) && <button className="sk-go quiet" onClick={() => stop()}><span>{waiting ? 'Cancel trip' : transit ? 'Get off next' : 'Stop'}</span>{seats}</button>}{children}</div>
  </div>;
}
function Timetable({ view, now }: { view: PublicView; now: number }) {
  const [open, setOpen] = useState(false);
  const routes = useMemo(() => open ? view.atlas.corridors.filter(c => MODES[c.mode].interval > 0).map(c => ({
    ...c, services: [false, true].map(reverse => ({ reverse, legs: serviceLegs(view.atlas, c, regionalModeSpeed(c.mode, view.townSpeed), reverse) })),
  })) : [], [view.atlas, view.townSpeed, open]);
  return <details className="sk-timetable" onToggle={event => setOpen(event.currentTarget.open)}><summary>Timetable</summary>
    {routes.map(route => {
      const interval = MODES[route.mode].interval * view.schedule;
      const stops = route.nodes.filter(id => route.stops.includes(id));
      return <div key={route.id}><b>{route.name} · every {timestr(interval)}</b><small>{stops.map(id => {
        const next = Math.min(...route.services.flatMap(({ legs, reverse }) => {
          const leg = legs.find(l => l.from === id);
          return leg ? [serviceDeparture(now, interval, leg.start + servicePhase(route.id, reverse, interval))] : [];
        }));
        return view.atlas.cells[id].name + ' ' + timestr(next - now);
      }).join(' · ')}</small></div>;
    })}
  </details>;
}

function SeekerBoard({ view, snap, now, act, votes }: { view: PublicView; snap: Snapshot; now: number; act: Act; votes: React.ReactNode }) {
  const [selected, select] = useState<number | null>(null);
  const [tool, setTool] = useState('travel');
  const [layer, setLayer] = useState<'atlas' | 'transport' | 'elevation' | 'landmarks'>(view.town ? 'transport' : 'atlas');
  const [landmark, setLandmark] = useState('');
  const [measureFrom, setMeasureFrom] = useState<number | null>(null);
  const [radius, setRadius] = useState(3);
  const [exclusion, setExclusion] = useState<'suspected' | 'confirmed'>('suspected');
  const waiting = beforeSearch(view);
  const easy = view.ruledOut !== undefined;
  const sites = view.town?.blocks ?? view.atlas.cells;
  // The first place a stroke touches decides whether this stroke paints or erases your shading.
  const erasing = useRef(false);
  const paint = (at: number, first: boolean) => {
    const mine = view.annotations.find(n => n.kind === 'exclude' && n.at === at && n.by === snap.you?.id);
    const same = !!mine && (mine.exclusion ?? 'suspected') === exclusion;
    if (first) erasing.current = same;
    if (same === erasing.current) act('annotate', { kind: 'exclude', at, exclusion, set: !erasing.current });
  };
  const site = selected === null ? null : sites[selected];
  const pickSite = useCallback((id: number) => {
    select(id);
    if ((tool === 'measure' || tool === 'line') && measureFrom === null) setMeasureFrom(id);
  }, [tool, measureFrom]);
  const redirect = !view.stopping && !!walkingLeg(view.travel, now);
  const plans = usePlans(view, now, tool === 'travel' ? selected : null);
  const mineAt = (kind: string, at: number, from?: number) => view.annotations.some(n => n.by === snap.you?.id && n.kind === kind && n.at === (from ?? at) && (kind !== 'line' || n.to === at));
  const distance = measureFrom !== null && selected !== null ? view.town ? blockDistance(view.town.blocks[measureFrom], view.town.blocks[selected]) :
    hexDistance(view.atlas.cells[measureFrom], view.atlas.cells[selected]) : null;
  const preview = plans[0]?.route ?? null;
  const travel = (p: Plan) => { act('vote', { kind: 'travel', mode: p.mode, to: p.to }); select(null); };
  const arriveAt = view.travel?.to ?? view.position;
  const town = view.town ? null : view.atlas.cells[arriveAt], canCross = view.town || town?.eligible;
  // Nothing says to go in where nobody can be hiding, but errands still can.
  const pointless = !!town && (view.rejectedTowns.includes(town.id) || !!view.ruledOut?.includes(town.id) || town.id === view.atlas.start);
  const later = waiting || !!view.townCheck || !!view.travel;
  const queueTravel = (p: Plan) => waiting || !!view.errand || !view.availableModes.includes(p.mode) || !!view.travel && (!redirect || p.mode !== 'walk');
  const travelLabel = (p: Plan) => queueTravel(p) ? 'Next: ' + small(p.button) : p.button;
  const seats = <Pips view={view} snap={snap} />;
  const door = canCross && <button className={'sk-go' + (view.town || pointless ? ' quiet' : '')} aria-label={voteTo(view, view.town ? 'Leave ' + view.town.name : 'Enter ' + town!.name)} onClick={() => act('vote', { kind: view.town ? 'leave' : 'enter' })}>
    <span>{view.town ? later ? 'Next: leave town' : 'Leave town' : later ? 'Next: enter town' : 'Enter town'}</span>{seats}</button>;
  const measuring = tool === 'measure' || tool === 'line';
  const spot = (id: number | null, k: number) => <span className={'sk-socket' + (id === null ? '' : ' full')}>{id === null ? k : sites[id].name}</span>;
  const pickTool = (next: string) => { setTool(tool === next ? 'travel' : next); setMeasureFrom(null); select(null); };
  const services = site && !view.town ? view.atlas.cells[site.id] : null;
  return <section className="sk-panel sk-phone-board">
    <div className="sk-map-tools-row">
      <button className="sk-cross-tool" aria-pressed={tool === 'brush'} onClick={() => pickTool('brush')}><span aria-hidden="true">×</span> {tool === 'brush' ? 'Done' : 'Cross off'}</button>
      <button className="sk-map-mode" aria-pressed={tool === 'measure'} onClick={() => pickTool('measure')}>Measure</button>
      <button className="sk-map-mode" aria-pressed={layer === 'landmarks'} onClick={() => {
        setLayer(layer === 'landmarks' ? view.town ? 'transport' : 'atlas' : 'landmarks');
      }}>Landmarks</button>
      <details className="sk-map-tools">
      <summary aria-label="More map tools">⋯</summary>
      <div className="sk-tool-panel">
      <div className="sk-toolbar">
      {!waiting && <label>Action<select aria-label="Map action" value={tool === 'brush' || tool === 'measure' ? 'travel' : tool} onChange={e => { setTool(e.target.value); setMeasureFrom(null); }}>
        <option value="travel">Travel</option><option value="radius">Radius overlay</option><option value="pin">Pin</option><option value="line">Draw a line</option>
      </select></label>}
      <label>Layer<select aria-label="Map layer" value={layer} onChange={e => setLayer(e.target.value as typeof layer)}>
        <option value="atlas">{view.town ? 'Town map' : 'Atlas'}</option><option value="transport">{view.town ? 'Streets' : 'Routes'}</option><option value="landmarks">Landmarks</option>{!view.town && <option value="elevation">Elevation</option>}
      </select></label>
      </div>
    {layer === 'landmarks' && <label>Landmark filter<select value={landmark} disabled={view.fog === 'landmarks'} onChange={e => setLandmark(e.target.value)}>
      <option value="">All landmarks</option>{[...(view.town ? ['town-center'] : ['rail-interchange', 'canal-intersection']), 'station', 'stable', 'church', 'mill', 'port', 'castle', 'market', 'inn', 'mine', 'factory', 'square', 'green', 'dock', 'monastery', 'university', 'blacksmith'].map(tag => {
        const n = view.town ? view.town.blocks.filter(c => c.tags.includes(tag)).length :
          view.atlas.cells.filter(c => c.tags.includes(tag) || !!c.counts?.[tag]).length;
        const label = { port: 'Coastal ferry port', dock: 'Boat wharf', stable: 'Stables', station: 'Railway station', 'town-center': 'Town center',
          'rail-interchange': 'Railway interchange', 'canal-intersection': 'Canal intersection' }[tag] ?? tag;
        return <option key={tag} value={tag}>{label} · {n} {n === 1 ? 'place' : 'places'}</option>;
      })}
    </select></label>}
    {(layer === 'transport' || layer === 'atlas') && (view.town ? <StreetKey /> : <AtlasKey />)}
    {!view.town && !waiting && <Timetable view={view} now={now} />}
    </div>
    </details>
    </div>
    <div className="sk-seeker-map">
    <LiveMap view={view} snap={snap} near={!view.town} town={view.town} position={view.position} route={view.travel} people={party(snap, view)}
      selected={selected} onSelect={pickSite} notes={view.annotations} ruledOut={view.ruledOut} curse={mapCurse(view)} inspected={view.inspected} layer={layer} landmark={landmark} traffic={{ pace: view.townSpeed, schedule: view.schedule }}
      routePreview={preview} paint={tool === 'brush' ? paint : null}
      measure={(tool === 'measure' || tool === 'line') && measureFrom !== null && selected !== null ? { at: measureFrom, to: selected } : null}
      radius={tool === 'radius' && selected !== null ? { at: selected, count: radius } : null} />
    <div className="sk-here"><i aria-hidden="true">📍</i>{sites[view.position]?.name}</div>
    </div>
    <div className="sk-dock">
      {votes}
      {tool === 'brush' ? !easy && <div className="sk-cross-palette" role="group" aria-label="Type of cross">
        <button data-exclusion="suspected" aria-pressed={exclusion === 'suspected'} onClick={() => setExclusion('suspected')}><i aria-hidden="true">✕</i> Suspected no</button>
        <button data-exclusion="confirmed" aria-pressed={exclusion === 'confirmed'} onClick={() => setExclusion('confirmed')}><i aria-hidden="true">✕</i> Confirmed no</button>
      </div> : measuring ? <div className="sk-measure">{spot(measureFrom, 1)}<i aria-hidden="true">→</i>{spot(selected === measureFrom ? null : selected, 2)}<b>{distance ? distance + (view.town ? ' block' : ' hex') + (distance === 1 ? '' : view.town ? 's' : 'es') : ''}</b>
        {tool === 'line' && !!distance && <button className="sk-go" onClick={() => act('annotate', { kind: 'line', at: measureFrom, to: selected })}><span>{mineAt('line', selected!, measureFrom!) ? 'Remove my line' : 'Draw line'}</span></button>}
        {measureFrom !== null && <button className="sk-clear-site" aria-label="Start over" onClick={() => { setMeasureFrom(null); select(null); }}>×</button>}
      </div> : site && (tool !== 'travel' || site.id !== arriveAt || redirect) ? tool === 'travel' ?
        <GoTo key={site.id} plans={plans} now={now} name={site.name} onClear={() => select(null)} onGo={travel} label={travelLabel} seats={seats} empty="No way there from here"
          note={[view.town && view.inspected.includes(site.id) ? 'Searched already' : view.town?.center === site.id ? 'Town center' : '', view.town ? view.fog !== 'names' && view.town.blocks[site.id].streets.map(street => street.name).join(', ') : BIOME_NAMES[view.atlas.cells[site.id].biome],
            layer === 'elevation' && !view.town && 'Elevation ' + site.elevation].filter(Boolean).join(' · ')}>
          {services && (!!site.services?.length || services.counts) && <details className="sk-place-details"><summary>What’s here</summary>
            {!!site.services?.length && <small>{site.services.map(s => s.name).join(' · ')}</small>}
            {services.counts && <small>{Object.entries(services.counts).filter(([kind]) => kind in LANDMARK_NAMES).map(([kind, n]) => n + ' ' + LANDMARK_NAMES[kind][n === 1 ? 0 : 1]).join(' · ')}</small>}
          </details>}
        </GoTo> : <div className="sk-site sk-destination"><header><h3>{site.name}</h3><button className="sk-clear-site" aria-label="Clear selection" onClick={() => select(null)}>×</button></header>
          {tool === 'pin' ? <button className="sk-go" onClick={() => act('annotate', { kind: 'pin', at: site.id })}><span>{mineAt('pin', site.id) ? 'Remove my pin' : 'Add pin'}</span></button> :
            <div className="sk-radius"><button aria-label="Smaller" disabled={radius <= 1} onClick={() => setRadius(radius - 1)}>−</button><b>{radius} {view.town ? 'blocks' : 'hexes'}</b><button aria-label="Bigger" disabled={radius >= 12} onClick={() => setRadius(radius + 1)}>+</button>
              <button className="sk-go" onClick={() => act('annotate', { kind: 'radius', at: site.id, radius })}><span>{mineAt('radius', site.id) ? 'Remove my circle' : 'Keep this circle'}</span></button></div>}
        </div>
      : tool !== 'travel' ? <button className="sk-go" disabled><span>Tap a place</span></button> : view.travel ?
        <Riding atlas={view.atlas} route={view.travel} now={now} sites={sites} stopping={view.stopping} local={!!view.town} seats={seats} stop={at => act('vote', { kind: 'stop', at })}>{door}</Riding>
        : <div className="sk-dock-row"><button className="sk-go" disabled><span>Where to?</span></button>{door}</div>}
    </div>
  </section>;
}

function SecretMap({ view, snap, hidden, now, act }: { view: PublicView; snap: Snapshot; hidden: HiderView; now: number; act: Act }) {
  const [selected, select] = useState<number | null>(null);
  const planning = view.phase === 'planning';
  const redirect = !!walkingLeg(hidden.secretTravel, now);
  const planAt = planning ? view.deadline ?? now : now;
  // A trip tapped while planning leaves by itself the moment the head start begins.
  const spots = useMemo(() => hidden.town?.blocks.filter(b => b.hiding).map(b => b.id), [hidden.town?.hexId]);
  const [booked, book] = useState<Plan | null>(null);
  const ready = view.phase === 'hiding' && !hidden.secretTravel && !hidden.locked;
  useEffect(() => { if (booked && ready) { act('hideTravel', { mode: booked.mode, to: booked.to }); book(null); select(null); } }, [ready]);
  const plans = usePlans(view, planAt, beforeSearch(view) && (!hidden.secretTravel || redirect) && !hidden.locked ? selected : null, hidden);
  if (!hidden.town) {
    const here = view.atlas.cells[hidden.hiddenAt];
    const place = selected === null ? null : view.atlas.cells[selected];
    const preview = plans[0]?.route ?? null;
    return <section className="sk-panel sk-phone-board">
      <div className="sk-seeker-map">
        <LiveMap view={view} snap={snap} position={hidden.hiddenAt} route={hidden.secretTravel} selected={selected} onSelect={id => { select(id); book(null); }} reachable={hidden.secretTravel ? undefined : hidden.reachable} near={2}
          traffic={{ pace: view.townSpeed, schedule: view.schedule }} routePreview={preview} people={[{ id: 'private', name: 'You', avatar: '◆', color: '#8f5845' }]} />
        <div className="sk-here"><i aria-hidden="true">📍</i>{here.name}</div>
      </div>
      <div className="sk-dock">
        {(!hidden.secretTravel || redirect) && place && (place.id !== here.id || redirect) ?
          <GoTo key={place.id} plans={plans} now={planAt} name={place.name} note={place.eligible ? undefined : 'No hiding here'} onClear={() => { select(null); book(null); }} label={p => p.button} empty="Too far for your head start" queued={booked ? planAt - now : null}
            onGo={p => { if (planning) return book(booked ? null : p); act('hideTravel', { mode: p.mode, to: p.to }); select(null); }} />
        : hidden.secretTravel ? <Riding atlas={view.atlas} route={hidden.secretTravel} now={now} sites={view.atlas.cells} stop={at => act('hideStop', at === undefined ? undefined : { at })} />
        : <div className="sk-dock-row">{!planning && here.eligible && here.id !== view.position ? <button className="sk-go sk-hide-here" onClick={() => act('hideLock')}><span>Hide in {here.name}</span></button>
          : <button className="sk-go" disabled><span>Pick a town to hide in</span></button>}</div>}
      </div>
    </section>;
  }
  const town = hidden.town;
  const scout = !hidden.spotFixed && !hidden.curseWalk;
  const here = town.blocks[hidden.spotFixed ? hidden.chosen! : hidden.exploring];
  const place = selected === null ? null : town.blocks[selected];
  const leg = walkingLeg(hidden.localTravel, now);
  const localRoute = place && scout ? leg ? (leg.to === place.id ? continueWalk(hidden.localTravel!, now, null) :
    (r => r && continueWalk(hidden.localTravel!, now, r))(townRoute(town, leg.to, place.id, leg.end, view.townSpeed * 1.8))) :
    townRoute(town, here.id, place.id, now, view.townSpeed * 1.8) : null;
  return <section className="sk-panel sk-phone-board">
    <div className="sk-seeker-map">
      <LiveMap view={view} snap={snap} town={town} position={here.id} route={hidden.localTravel} selected={selected} onSelect={scout ? select : undefined}
        reachable={scout ? spots : undefined} chosen={hidden.chosen} routePreview={localRoute} layer="transport" people={[{ id: 'private', name: 'You', avatar: '◆', color: '#8f5845' }]} />
      <div className="sk-here"><i aria-hidden="true">{hidden.spotFixed ? '🤫' : '📍'}</i>{here.name}, {town.name}</div>
    </div>
    <div className="sk-dock">
      {localRoute && place ? <div className="sk-site sk-destination"><header><div><h3>{place.name}</h3>{!place.hiding && <small>No hiding here</small>}</div>
        <button className="sk-clear-site" aria-label="Clear selection" onClick={() => select(null)}>×</button></header>
        <button className="sk-go" onClick={() => { act('explore', { to: place.id }); select(null); }}><span>Walk there</span><b>{timestr(localRoute.arrive - now)}</b></button>
      </div> : hidden.localTravel ? <div className="sk-riding"><div className="sk-riding-bar" style={{ '--go': Math.max(0, (now - hidden.localTravel.depart) / Math.max(1, hidden.localTravel.arrive - hidden.localTravel.depart)) } as React.CSSProperties}><i aria-hidden="true">🚶</i>
        <span><b>{town.blocks[hidden.localTravel.to].name}</b></span><em>{timestr(hidden.localTravel.arrive - now)}</em></div></div>
      : scout && <button className="sk-go" disabled><span>Pick a hiding place</span></button>}
      {view.phase === 'hiding' && view.deadline !== null && now < view.deadline && !hidden.localTravel && !place && <div className="sk-dock-row">
        <button className="sk-go quiet" onClick={() => act('hideLeave')}><span>Leave town</span></button>
        <button className="sk-go quiet" aria-label="I’m ready: start the search" onClick={() => act('hideReady')}><span>Stay here, start the search</span></button>
      </div>}
    </div>
  </section>;
}

function toggle(arr: number[], id: number) { return arr.includes(id) ? arr.filter(n => n !== id) : [...arr, id]; }
function CardFace({ card, children, onSelect, selected }: { card: Card; children: React.ReactNode; onSelect?: () => void; selected?: boolean }) {
  const icon = card.kind === 'time' ? '⏱' : card.kind === 'power' ? '★' : '☠';
  const scope = card.kind === 'curse' ? CURSES.find(c => c.id === card.key)?.scope : undefined;
  return <article className={'sk-card sk-card-' + card.kind} data-selected={selected || undefined}>
    <div className="sk-card-top"><small>{card.kind === 'time' ? 'Time bonus' : card.kind === 'power' ? 'Power-up' : 'Curse'}</small><span aria-hidden="true">{icon}</span></div>
    <b>{card.name}</b>{scope && scope !== 'both' && <span className="sk-card-scope">{scope === 'local' ? 'Local search only' : 'Regional search only'}</span>}<p>{card.text}</p><div className="sk-card-foot">{children}</div>
    {onSelect && <button type="button" className="sk-card-trigger" aria-label={'Select ' + card.name} aria-pressed={!!selected} onClick={onSelect} />}
  </article>;
}
function Cards({ hidden, act }: { hidden: HiderView; act: Act }) {
  const [pay, setPay] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const active = hidden.hand.find(c => c.uid === selected);
  const curse = CURSES.find(c => c.id === active?.key);
  const required = active?.key === 'copy' ? 1 : active?.key.startsWith('trade') ? Number(active.key.slice(-1)) : (curse?.cost ?? 0) + (curse?.timeCost ? 1 : 0);
  return <section className="sk-panel">
    <div className="sk-section-label"><b>Private hand</b><span>{hidden.hand.length}/{hidden.handLimit} cards</span></div>
    {hidden.draw && <p className="sk-muted">New cards are waiting for you to choose.</p>}
    {!hidden.hand.length && !hidden.draw && <p className="sk-muted">Empty hand</p>}
    <div className={'sk-card-list' + (hidden.hand.length > 4 ? ' sk-card-compact' : '')}>{hidden.hand.map(c => <Fragment key={c.uid}>
      <CardFace card={c} selected={active?.uid === c.uid}
        onSelect={c.kind !== 'time' && !hidden.playable[c.uid] ? () => { setSelected(c.uid); setPay([]); } : undefined}>
        {c.kind !== 'time' && hidden.playable[c.uid] && <small>{hidden.playable[c.uid]}</small>}
      </CardFace>
    {active?.uid === c.uid && !hidden.playable[c.uid] && <div className="sk-site sk-play-card"><b>{active.name}</b>
      {!!required && <div className="sk-tool-buttons sk-pay">
        {hidden.hand.filter(c => c.uid !== active.uid && (active.key !== 'copy' || (c.key !== 'copy' && c.key !== 'limit')) && (!curse?.timeCost || (c.kind === 'time' && cardFloor(c) >= curse.timeCost))).map(c =>
          <button key={c.uid} aria-pressed={pay.includes(c.uid)} onClick={() => setPay(pay.includes(c.uid) || pay.length < required ? toggle(pay, c.uid) : [...pay.slice(1), c.uid])}>{c.name}</button>)}</div>}
      <button className="sk-primary" disabled={pay.length !== required} onClick={() => act('play', { uid: active.uid, pay })}>{pay.length === required ? 'Play this card' : active.key === 'copy' ? 'Pick a card to copy' : 'Pick ' + (required - pay.length) + (pay.length ? ' more' : '') + ' to pay with'}</button>
    </div>}
    </Fragment>)}</div>
  </section>;
}

/**
 * New cards: with room in the hand, tapping Keep takes the card at once. With a full hand you may keep fewer (or none),
 * and the discards sit on the same screen. Every tap is sent ahead so the last choice stands on timeout.
 */
function DrawPopup({ hidden, now, act }: { hidden: HiderView; now: number; act: Act }) {
  const draw = hidden.draw!;
  const [kept, setKept] = useState<number[]>([]);
  const [discard, setDiscard] = useState<number[]>([]);
  const drawKey = draw.cards[0]?.uid;
  useEffect(() => { setKept([]); setDiscard([]); }, [drawKey]);
  const full = hidden.hand.length + draw.keep > hidden.handLimit;
  const over = Math.max(0, hidden.hand.length + kept.length - hidden.handLimit);
  const update = (keep: number[], drop: number[]) => {
    const extra = Math.max(0, hidden.hand.length + keep.length - hidden.handLimit);
    drop = drop.slice(0, extra);
    setKept(keep); setDiscard(drop);
    act('drawPick', { keep, discard: drop });
    if (!full && keep.length === draw.keep) act('keep', { keep, discard: [] });
  };
  const choose = (uid: number) => update(draw.keep === 1 ? (kept.includes(uid) ? [] : [uid]) : kept.includes(uid) ? kept.filter(n => n !== uid) : kept.length < draw.keep ? [...kept, uid] : kept, discard);
  const drop = (uid: number) => { const next = toggle(discard, uid); if (next.length <= over) update(kept, next); };
  const ready = discard.length === over && kept.length <= draw.keep;
  return <div className="sk-modal" role="dialog" aria-label="Choose cards">
    <div className="sk-modal-box">
      <div className="sk-section-label"><b>{draw.keep === draw.cards.length ? 'New card' + (draw.keep > 1 ? 's' : '') : 'Keep ' + (full ? 'up to ' : '') + draw.keep + ' of ' + draw.cards.length}</b>
        <span>{hidden.batches > 0 && <i className="sk-more-draws">+{hidden.batches} more</i>}{timestr(draw.until - now)}</span></div>
      <div className={'sk-card-list' + (draw.cards.length > 4 ? ' sk-card-compact' : '')}>{draw.cards.map(card => <CardFace card={card} key={card.uid}>
        <button className="sk-primary" aria-pressed={kept.includes(card.uid)} onClick={() => choose(card.uid)}>{kept.includes(card.uid) ? 'Kept ✓' : 'Keep'}</button>
      </CardFace>)}</div>
      {full && <>
        {over > 0 && <><div className="sk-section-label"><b>Hand full · discard {over - discard.length} more</b></div>
          <div className={'sk-card-list sk-card-small' + (hidden.hand.length > 4 ? ' sk-card-compact' : '')}>{hidden.hand.map(card => <CardFace card={card} key={card.uid}>
            <button aria-pressed={discard.includes(card.uid)} onClick={() => drop(card.uid)}>{discard.includes(card.uid) ? 'Discarding' : 'Discard'}</button>
          </CardFace>)}</div></>}
        <div className="sk-tool-buttons">
          <button className="sk-primary" disabled={!ready} onClick={() => act('keep', { keep: kept, discard })}>{kept.length ? 'Done' : 'Keep none'}</button>
          {!!kept.length && <button onClick={() => act('keep', { keep: [], discard: [] })}>Keep none</button>}
        </div>
      </>}
    </div>
  </div>;
}

/** Pops up over every tab while a question waits for the hider's answer. */
function AnswerPopup({ view, hidden, now, act }: { view: PublicView; hidden: HiderView; now: number; act: Act }) {
  const question = view.pending?.question;
  const anchor = view.town ? hidden.chosen : hidden.town?.entrance;
  const sketch = question?.sketch && hidden.town && anchor != null ?
    makeSketch(question, hidden.town, hidden.town.blocks[anchor], hidden.rotation) : null;
  return <div className="sk-modal" role="dialog" aria-label="Answer the question">
    <div className="sk-modal-box">
      <small className="sk-muted">Asked at {view.pending?.at}</small>
      <b className="sk-modal-question">{question?.text}</b>
      <AnswerDesk view={view} hidden={hidden} now={now} act={act} />
      {sketch && <div className="sk-site"><b>Preview the anonymous sketch</b><SketchImage sketch={sketch} />
        <div className="sk-tool-buttons"><button onClick={() => act('frame', { rotation: (hidden.rotation + 1) % 4 })}>Rotate sketch</button></div>
      </div>}
    </div>
  </div>;
}

/** The hider's reply: the true answer (or each true answer on an exact tie), plus any veto or reroll card that can be played now. */
function RhymePicker({ offer, answer, act }: { offer: NonNullable<HiderView['rhyme']>; answer: string; act: Act }) {
  const [picked, setPicked] = useState(offer.picked);
  const limit = RHYME_WORD_COUNT - 1;
  return <>
    <span className="sk-truth">{offer.word}</span>
    <div className="sk-tool-buttons" role="group" aria-label="Rhyme decoys">
      {offer.decoys.map(word => {
        const selected = picked.includes(word);
        return <button key={word} aria-pressed={selected} disabled={!selected && picked.length === limit} onClick={() => {
          const next = selected ? picked.filter(entry => entry !== word) : [...picked, word];
          setPicked(next);
          act('answerPick', { rhyme: next });
        }}>{word}</button>;
      })}
    </div>
    <button className="sk-primary" disabled={picked.length !== limit}
      onClick={() => act('sendAnswer', { choice: answer, rhyme: picked })}>{picked.length === limit ? 'Send rhyme clue' : 'Pick ' + (limit - picked.length) + (picked.length ? ' more ' : ' ') + (limit - picked.length === 1 ? 'decoy' : 'decoys')}</button>
  </>;
}

function AnswerDesk({ view, hidden, now, act }: { view: PublicView; hidden: HiderView; now: number; act: Act }) {
  // The window is short, so a phone in a pocket should say so.
  useEffect(() => { navigator.vibrate?.([90, 60, 90]); }, [view.pending?.question.id]);
  const left = Math.max(0, (view.pending?.until ?? now) - now), full = useRef(Math.max(1, left));
  const cards = hidden.hand.filter(c => (c.key === 'veto' || c.key === 'reroll') && hidden.playable[c.uid] === null);
  const q = view.pending?.question;
  const photo = q?.rule === 'photo' && hidden.answers![0] === 'Photo sent.' && hidden.town ? q.feature! : null;
  return <div className="sk-site sk-answer" role="group" aria-label="Answer the question">
    {(photo || hidden.answers!.length > 1) && <b>{photo ? 'Frame your photo' : 'These answers are tied. Pick one.'}</b>}
    {(photo || hidden.rhyme) && <span className="sk-fuse" style={{ '--go': left / full.current } as React.CSSProperties} aria-hidden="true" />}
    {photo && <PhotoPicker key={q?.id} atlas={view.atlas} town={hidden.town!} kind={photo} anchor={hidden.chosen} onSend={crop => act('sendPhoto', crop)} onChange={crop => act('answerPick', { crop })} />}
    {hidden.rhyme && <RhymePicker key={view.pending?.until} offer={hidden.rhyme} answer={hidden.answers![0]} act={act} />}
    <div className="sk-tool-buttons">
      {!photo && !hidden.rhyme && hidden.answers!.map((a, k) => <button key={a} className={'sk-go' + (k ? ' quiet' : ' sk-burning')} style={{ '--go': left / full.current } as React.CSSProperties} aria-label={'Send: ' + a} onClick={() => act('sendAnswer', { choice: a })}><span>{a}</span>{!k && <b>{timestr(left)}</b>}</button>)}
      {(['veto', 'reroll'] as const).map(key => {
        const card = cards.find(c => c.key === key);
        return card && <button key={key} onClick={() => act('play', { uid: card.uid, pay: [] })}>{key === 'veto' ? 'Veto' : 'Randomize'}</button>;
      })}
    </div>
  </div>;
}

/** Where the search has got to: the other party for a seeker, everyone for the hider. */
function OtherParties({ view, hider }: { view: PublicView; hider: boolean }) {
  if (beforeSearch(view)) return null;
  const mine = { party: view.party, position: view.town?.hexId ?? view.position, travel: view.town ? null : view.travel };
  const rows = [...hider ? [mine] : [], ...view.others ?? []].sort((a, b) => (a.party ?? 0) - (b.party ?? 0));
  return <ul className="sk-parties">{rows.map((r, i) => <li key={i}><b>{r.party === undefined ? 'Seekers' : PARTY_NAME[r.party]}</b>
    <span>{r.travel ? 'Heading to ' + view.atlas.cells[r.travel.to].name : 'At ' + view.atlas.cells[r.position].name}</span></li>)}</ul>;
}

/** A full-screen card at the start of each round so nobody mistakes their role. */
function RoleSplash({ view, snap, hider, now, onClose }: { view: PublicView; snap: Snapshot; hider: boolean; now: number; onClose(): void }) {
  return <div className={'sk-role sk-role-' + (hider ? 'hider' : 'seeker')} role="dialog" aria-modal="true" aria-labelledby="sk-role-title">
    <time className="sk-role-clock" aria-label="Planning time left">Planning {timestr((view.deadline ?? now) - now)}</time>
    <small>Round {view.round} of {view.rounds}</small>
    <h2 id="sk-role-title">{hider ? 'You’re hiding' : 'You’re seeking'}</h2>
    <p>{hider ? 'Preview your routes now. When the head start begins, travel in secret and pick a hiding spot.' :
      spy(snap, view) + ' is hiding this round. Plan your first move and question while you wait.'}</p>
    {!hider && view.party !== undefined && <p><b>{PARTY_NAME[view.party]}</b>: {party(snap, view).map(p => p.id === snap.you?.id ? 'you' : p.name).join(', ')}</p>}
    <button onClick={onClose}>Open map</button>
  </div>;
}

const LANDMARK_NAMES: Record<string, [string, string]> = { church: ['church', 'churches'], inn: ['inn', 'inns'], market: ['market', 'markets'],
  mill: ['mill', 'mills'], factory: ['factory', 'factories'], blacksmith: ['blacksmith', 'blacksmiths'], green: ['green', 'greens'], square: ['square', 'squares'] };
type Tab = 'map' | 'questions' | 'desk' | 'hand';
export function SeektopiaPhone({ snap, view: incoming }: GameViewProps) {
  const view = incoming as SeektopiaView;
  const hidden = view.private;
  if (view.tour) return <TourPhone view={view} />;
  return <Board snap={snap} view={view} hidden={hidden} />;
}
function Board({ snap, view, hidden }: { snap: Snapshot; view: SeektopiaView; hidden?: HiderView }) {
  const now = useClock(view, snap.paused, PAGE_FPS);
  const [tab, setTab] = useState<Tab>('map');
  const [error, setError] = useState('');
  useEffect(() => { setTab('map'); setError(''); }, [view.round, !!hidden]);
  const roleKey = view.round + (hidden ? 'h' : 's');
  const [seenRole, setSeenRole] = useState('');
  // Answers that came in while another panel was open.
  const [read, setRead] = useState(view.clues.length), unread = tab === 'desk' ? 0 : Math.max(0, view.clues.length - read);
  useEffect(() => { if (tab === 'desk' || view.clues.length < read) setRead(view.clues.length); }, [tab, view.clues.length]);
  const chooseTab = (next: Tab) => {
    if (next !== tab) { setTab(next); window.scrollTo({ top: 0 }); }
  };
  const act: Act = (type, data) => {
    setError('');
    void getNet().act(type, data).catch((e: Error) => setError(e.message));
  };
  const votes = hidden ? null : <VoteBar view={view} snap={snap} now={now} act={act} all={tab === 'desk'} />;
  return <div className={'sk sk-phone' + (hidden ? ' sk-is-hider' : '') + (tab === 'map' && !view.result ? ' sk-on-map' : '')}>
    <header className="sk-phone-head">
      <div><h1>{phaseTitle[view.phase]}</h1><div className="sk-kicker">{hidden || view.hider === snap.you?.id ? 'Hider' : view.party !== undefined ? PARTY_NAME[view.party] : 'Seeker'}{view.rounds > 1 && <span>Round {view.round} of {view.rounds}</span>}</div></div>
      <div className="sk-time-block"><ExtraTime snap={snap} view={view} /><Clock view={view} now={now} /></div>
    </header>
    {error && <div className="sk-error" role="alert">{error}</div>}
    {!view.result && !hidden && tab !== 'desk' && <QuestionToasts view={view} onOpen={() => chooseTab('desk')} />}
    {view.phase === 'planning' && now < (view.deadline ?? now) && seenRole !== roleKey && <RoleSplash view={view} snap={snap} hider={!!hidden} now={now} onClose={() => setSeenRole(roleKey)} />}
    {view.result ? <Scores view={view} snap={snap} /> : <>
      <Curse view={view} snap={snap} now={now} act={hidden ? undefined : act} />
      {hidden?.curseWalk && <div className="sk-alert">{hidden.curseWalk.name} · Rolled {hidden.curseWalk.steps}. Your curse walk finishes in {timestr(hidden.curseWalk.done - now)}.</div>}
      {hidden?.answers && <AnswerPopup view={view} hidden={hidden} now={now} act={act} />}
      {hidden?.draw && <div hidden={!!hidden.answers}><DrawPopup hidden={hidden} now={now} act={act} /></div>}
      {(!!view.others?.length || (hidden && !beforeSearch(view))) && <OtherParties view={view} hider={!!hidden} />}
      {hidden && view.pending?.walking && <div className="sk-alert">Thermometer survey underway at {view.pending.at}</div>}
      <nav className="sk-tabs" aria-label="Game panels">
        <button aria-pressed={tab === 'map'} onClick={() => chooseTab('map')}>{hidden ? 'Private map' : 'Map'}</button>
        <button aria-pressed={tab === 'questions'} onClick={() => chooseTab('questions')}>Questions</button>
        {hidden ? <button aria-pressed={tab === 'hand'} onClick={() => chooseTab('hand')}>Hand{hidden.hand.length > 0 && <small>{hidden.hand.length}</small>}</button> :
        <button aria-pressed={tab === 'desk'} onClick={() => chooseTab('desk')}>Answers{unread > 0 && <i aria-label={unread + ' new'}>{unread}</i>}</button>}
      </nav>
      {tab === 'map' && (hidden ? <SecretMap key={hidden.town?.hexId ?? 'region'} view={view} snap={snap} hidden={hidden} now={now} act={act} /> :
        <SeekerBoard key={view.round + '/' + (view.town?.hexId ?? 'atlas')} view={view} snap={snap} now={now} act={act} votes={votes} />)}
      {tab === 'questions' && <Questions view={view} snap={snap} now={now} act={!hidden ? act : undefined} />}
      {tab === 'questions' && hidden && view.clues.length > 0 && <section className="sk-panel"><div className="sk-section-label"><b>Answers given</b></div><History view={view} /></section>}
      {tab === 'desk' && !hidden && (
        <section className="sk-panel sk-desk">
          <QuestionStatus view={view} now={now} act={act} snap={snap} />
          <History view={view} /></section>)}
      {tab === 'hand' && hidden && <Cards hidden={hidden} act={act} />}
      {tab !== 'map' && votes && <div className="sk-dock">{votes}</div>}
    </>}
  </div>;
}
