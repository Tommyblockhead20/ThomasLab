import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Snapshot } from '../../../shared/types';
import { BIOME_NAMES, blockDistance, boardingTag, continueWalk, footOnlyPasses, walkingLeg, hexDistance, laterStops, MODES, regionalModeSpeed, routeTable, serviceDeparture, serviceLegs, servicePhase, STREET_WIDTH_LABEL, townRoute, type Mode, type Route } from '../../../shared/seektopia-atlas';
import { makeSketch, QUESTION_CATEGORIES, questionDraw, RHYME_WORD_COUNT, type Category } from '../../../shared/seektopia-clues';
import { cardFloor, CURSES, type Card } from '../../../shared/seektopia-cards';
import type { Channel, Decision, HiderView, PublicCurse, PublicView, SeektopiaView } from '../../../shared/seektopia-view';
import type { GameViewProps } from '..';
import { getNet } from '../../net';
import { PhotoImage, PhotoPicker, SeekMap, SketchImage } from './Map';
import { Found, Rumours, Trail } from './Living';
import { townXY } from './atlas-geometry';
import { Moments, Results, Tour, TourPhone } from './Show';

export const timestr = (seconds: number) => {
  const n = Math.max(0, Math.ceil(seconds));
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
};
export const phaseTitle = { intro: 'How to play', planning: 'Planning', hiding: 'Head start', regional: 'Regional search', local: 'Local search', reveal: 'Reveal' };
const beforeSearch = (view: PublicView) => view.phase === 'intro' || view.phase === 'planning' || view.phase === 'hiding';
const channelTitle = { move: 'Travel', question: 'Questions', investigate: 'Objectives' };
const allModes = Object.keys(MODES) as Mode[];
type Act = (type: string, data?: unknown) => void;
/** With one seeker every action happens at once, so buttons say what they do instead of asking for a vote. */
const solo = (view: PublicView) => view.seekers.length <= 1;
const voteTo = (view: PublicView, text: string) => solo(view) ? text : 'Vote to ' + text[0].toLowerCase() + text.slice(1);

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
function Curse({ view, now, act }: { view: PublicView; now: number; act?: Act }) {
  const places = view.town?.blocks ?? view.atlas.cells;
  const roll = view.transportEffect && view.travel?.mode === 'walk' && view.news.find((note, i) => i < 2 &&
    (note.startsWith('Walking roll ') || note.startsWith('Fresh Cobbles · rolled ')));
  return <>{view.curses.map(curse => <div className="sk-curse" key={curse.name}>
    <header><b>{curse.name}</b><span>{timestr(curse.expires - now)}</span></header>
    <p>{curse.text}</p>
    {!!curse.targets.length && <p>{curse.targets.map(id => (curse.completed.includes(id) ? '✓ ' : '') + places[id].name).join(' · ')}</p>}
    {curse.repairMode && <p>Stop at a marked location and vote to reopen the service.</p>}
    {act && curse.canRepair && <button type="button" onClick={() => act('vote', { kind: 'repair', mode: curse.repairMode })}>{voteTo(view, 'Reopen service')}</button>}
  </div>)}{roll && <div className="sk-pending" role="status">{roll}</div>}</>;
}
/** What the map needs to know about every curse in play: errand targets, a closed bridge, and any fog. */
function mapCurse(view: PublicView): PublicCurse | null {
  if (!view.curses.length) return null;
  return { name: '', text: '', expires: 0, targets: view.curses.flatMap(c => c.targets), completed: view.curses.flatMap(c => c.completed),
    bridge: view.curses.find(c => c.bridge)?.bridge ?? null, fog: view.fog };
}
function Votes({ view, snap, now, act, compact = false }: { view: PublicView; snap: Snapshot; now: number; act?: Act; compact?: boolean }) {
  const vote = (decision: Decision) => act?.('vote', decision);
  const channels = Object.keys(channelTitle) as Channel[];
  if (solo(view) && !channels.some(channel => view.proposals[channel].length)) return null;
  return <section className="sk-votes">
    <div className="sk-section-label"><b>Votes</b><span>{view.needed} to pass</span></div>
    {channels.map(channel => {
      const proposals = view.proposals[channel];
      if (compact && !proposals.length) return null;
      const myVote = proposals.find(p => p.voters.includes(snap.you?.id ?? ''));
      return <div key={channel}>
        {!!proposals.length && <small>{channelTitle[channel]}</small>}
        {proposals.map(p => <div className="sk-proposal" key={p.key}>
          <div><b>{p.label}</b><small>{p.waiting ? 'Queued · ' : p.passAt !== undefined ? 'Goes ahead in ' + timestr(p.passAt - now) + ' · ' : ''}{p.voters.map(id => snap.players.find(player => player.id === id)?.name ?? 'Seeker').join(', ') || 'No votes'}</small></div>
          {act ? <button aria-pressed={myVote?.key === p.key} onClick={() => vote(p.decision)}>{p.voters.length}/{view.needed}{myVote?.key === p.key ? ' ✓' : ' · Vote'}</button> :
            <strong>{p.voters.length}<span>/{view.needed}</span></strong>}
        </div>)}
        {myVote && act && <button className="sk-link" onClick={() => act('withdraw', { channel })}>Withdraw {channelTitle[channel].toLowerCase()} vote</button>}
      </div>;
    })}
    {view.lastDecision && <p className="sk-last-vote">Passed · {view.lastDecision}</p>}
  </section>;
}
function QuickVotes({ view, snap, now, act }: { view: PublicView; snap: Snapshot; now: number; act: Act }) {
  const options = (Object.keys(channelTitle) as Channel[]).flatMap(channel => {
    const leading = view.proposals[channel].filter(p => p.voters.length).sort((a, b) => b.voters.length - a.voters.length || b.started - a.started)[0];
    return leading ? [{ channel, proposal: leading }] : [];
  });
  if (!options.length) return null;
  return <div className="sk-quick-votes" role="group" aria-label="Active votes">
    {options.map(({ channel, proposal }) => <button key={channel} onClick={() => act('vote', proposal.decision)}
      aria-pressed={proposal.voters.includes(snap.you?.id ?? '')} aria-label={'Vote: ' + proposal.label}>
      <span>{proposal.waiting ? 'Queued · ' : ''}{proposal.label}{proposal.passAt !== undefined && <small> · goes ahead in {timestr(proposal.passAt - now)}</small>}</span><b>{proposal.voters.length}/{view.needed}</b>
    </button>)}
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
function QuestionStatus({ view, now, act }: { view: PublicView; now: number; act?: Act }) {
  const p = view.pending;
  if (!p) return null;
  return <div className="sk-pending" role="status"><b>{p.question.text}</b><span>
    {p.walking ? (p.other ? 'The other party is on a distance survey from ' + p.at : surveyProgress(view)) : 'Hider response window · ' + timestr((p.until ?? now) - now)}
  </span>
    {p.walking && !p.other && act && <button onClick={() => act('vote', { kind: 'cancel' })}>{voteTo(view, 'Abandon the survey')}</button>}
  </div>;
}
/** Briefly surface the latest question or answer while a phone is on another panel. */
function QuestionToasts({ view, skipAsked = false }: { view: PublicView; skipAsked?: boolean }) {
  const [toast, setToast] = useState<{ head: string; body: string } | null>(null);
  const seen = useRef<{ pending: string | null; clue: number } | null>(null);
  const pendingKey = view.pending ? view.pending.question.id + '@' + view.pending.at : null;
  const latest = view.clues[0];
  useEffect(() => {
    const prev = seen.current;
    seen.current = { pending: pendingKey, clue: latest?.id ?? -1 };
    if (!prev) return;
    if (latest && latest.id > prev.clue) setToast({ head: 'Answered', body: latest.question + ' → ' + answerWithLocation(latest) });
    else if (pendingKey && pendingKey !== prev.pending && !skipAsked) setToast({ head: 'Question asked', body: view.pending!.question.text + ' · at ' + view.pending!.at });
  }, [pendingKey, latest?.id]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(timer);
  }, [toast]);
  return toast && <div className="sk-toasts" role="status"><div className="sk-toast"><small>{toast.head}</small><span>{toast.body}</span></div></div>;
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

function Questions({ view, now, act }: { view: PublicView; now: number; act?: Act }) {
  const [filter, setCategory] = useState<Category | 'All'>('All');
  const cats = QUESTION_CATEGORIES.filter(c => view.pool.some(q => q.category === c));
  const category = filter !== 'All' && cats.includes(filter) ? filter : 'All';
  const open = (c: Category) => view.pool.filter(q => q.category === c && !view.askedHere.includes(q.id)).length;
  const shown = cats.filter(c => category === 'All' || c === category).flatMap(c => view.pool.filter(q => q.category === c))
    .sort((a, b) => +view.askedHere.includes(a.id) - +view.askedHere.includes(b.id));
  return <section className="sk-panel sk-question-panel">
    <div className="sk-chips" role="group" aria-label="Question categories">
      <button aria-pressed={category === 'All'} onClick={() => setCategory('All')}>All</button>
      {cats.map(c => <button key={c} aria-pressed={category === c} style={{ '--question': questionColor[c] } as React.CSSProperties} onClick={() => setCategory(c)}>{c} <small>{open(c)}</small></button>)}
    </div>
    <QuestionStatus view={view} now={now} />
    {view.errand && <div className="sk-pending"><b>{view.errand.back > view.errand.done ? 'Errand walk' : 'Checking in'}</b><span>{view.errand.back === view.errand.done ? 'At ' + view.errand.place + ': done in ' + timestr(view.errand.done - now) : view.errand.done > now ? 'Reaching ' + view.errand.place + ' in ' + timestr(view.errand.done - now) : 'Walking back from ' + view.errand.place + ': at the gate in ' + timestr(view.errand.back - now)}</span></div>}
    <QuestionCooldown view={view} now={now} />
    <div className="sk-question-tiles">{shown.map(q => {
      const draw = questionDraw(q);
      const askedHere = view.askedHere.includes(q.id);
      const answer = view.clues.find(c => c.questionId === q.id && (!askedHere || q.shared || q.rule === 'name-rhyme' || c.origin === view.position && c.town === (view.town?.hexId ?? null)));
      const blocked = view.questionsBlocked.includes(q.id);
      const canQueue = view.queuedQuestions.includes(q.id);
      const votes = view.proposals.question.find(p => p.decision.kind === 'ask' && p.decision.id === q.id)?.voters.length ?? 0;
      return <article key={q.id} data-state={askedHere ? 'asked' : blocked ? 'blocked' : 'open'} style={{ '--question': questionColor[q.category] } as React.CSSProperties}>
        {category === 'All' && <small>{q.category}</small>}
        <p>{q.text}</p>
        {askedHere ? <strong>{answer ? answerWithLocation(answer) : q.shared ? 'Used this round' : 'Asked here'}</strong> :
          <span className="sk-price">{draw === 1 ? 'Hider draws 1 card' : 'Hider draws ' + draw + ', keeps 1'}{answer ? ' · Last time ' + answerWithLocation(answer) : ''}</span>}
        {act && !askedHere && <button aria-label={voteTo(view, canQueue ? 'Queue question' : 'Ask') + ': ' + q.text} disabled={blocked && !canQueue}
          title={view.blockReasons?.[q.id]} onClick={() => act('vote', { kind: 'ask', id: q.id })}>{blocked && !canQueue ? view.blockReasons?.[q.id] ?? 'Not now' :
            voteTo(view, canQueue ? 'Queue question' : 'Ask') + (votes ? ' · ' + votes + '/' + view.needed : '')}</button>}
      </article>;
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
          living={{ players: snap.players, sky: now - view.started, asking: !!view.pending && !view.pending.other }} look={spot}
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
  // Nobody can scroll the TV, so the question list shrinks until all of it shows.
  const side = useRef<HTMLElement>(null);
  useEffect(() => {
    const fit = () => {
      const el = side.current, wall = el?.querySelector<HTMLElement>('.sk-question-wall, .sk-end');
      if (!el || !wall) return;
      let size = 1;
      wall.style.zoom = '1';
      while (el.scrollHeight > el.clientHeight + 2 && size > .46) wall.style.zoom = String(size -= .04);
    };
    fit();
    const t = setInterval(fit, 1500);
    window.addEventListener('resize', fit);
    return () => { clearInterval(t); window.removeEventListener('resize', fit); };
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
          <Curse view={view} now={now} />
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
function TravelOptions({ plans, now, act, label, bestButton = true, empty = 'No way to get there from here.' }: { plans: Plan[]; now: number; act?: (plan: Plan) => void; label(plan: Plan): string; bestButton?: boolean; empty?: string }) {
  if (!plans.length) return <p className="sk-muted">{empty}</p>;
  const row = (p: Plan, primary = false) => <li key={p.key} data-best={primary || undefined}>
    <div><b>{p.title}</b><small>{timestr(p.arrive - now)}{p.detail && ' · ' + p.detail}</small></div>
    {act && (!primary || bestButton) && <button className={primary ? 'sk-primary' : undefined} onClick={() => act(p)}>{label(p)}</button>}
  </li>;
  return <div className="sk-travel-options">
    <ol className="sk-plans">{row(plans[0], true)}</ol>
    {plans.length > 1 && <details className="sk-more-routes"><summary>More routes <span>{plans.length - 1}</span></summary>
      <ol className="sk-plans">{plans.slice(1).map(p => row(p))}</ol>
    </details>}
  </div>;
}
/** While moving: transit lists the stops still ahead so you can get off at any of them; walking can just stop. */
function Riding({ atlas, route, now, sites, stopping, local, stop, cancelLabel, quickStop = false }: {
  atlas: PublicView['atlas']; route: Route; now: number; sites: { name: string }[]; stopping?: boolean; local?: boolean; stop(at?: number): void; cancelLabel: string;
  quickStop?: boolean;
}) {
  const atlasStops = !local && isTransit(route.mode);
  const ahead = atlasStops ? laterStops(atlas, route, now) : [];
  return <div className="sk-transit">
    <b>{route.name} → {sites[route.to]?.name}</b>
    <small>{now < route.depart ? 'Leaves in ' + timestr(route.depart - now) : 'Arrives in ' + timestr(route.arrive - now)}{stopping ? ' · stopping at the next stop' : ''}</small>
    {!stopping && (now < route.depart ? !quickStop && <button onClick={() => stop()}>{cancelLabel}</button> : atlasStops ?
      !!ahead.length && <div className="sk-tool-buttons"><small>Get off early at</small>{ahead.map(i => <button key={i} onClick={() => stop(route.legs[i].to)}>
        {sites[route.legs[i].to]?.name} · {timestr(route.legs[i].end - now)}</button>)}</div> :
      !quickStop && <button onClick={() => stop()}>Stop {local ? 'at the next block' : 'at the next place'}</button>)}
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

function SeekerBoard({ view, snap, now, act }: { view: PublicView; snap: Snapshot; now: number; act: Act }) {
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
  const best = plans[0];
  const travel = (p: Plan) => { act('vote', { kind: 'travel', mode: p.mode, to: p.to }); select(null); };
  const arriveAt = view.travel?.to ?? view.position;
  const enterLeave = tool === 'travel' && (view.town || view.atlas.cells[arriveAt]?.eligible);
  const townVote = view.town ? 'Leave ' + view.town.name : 'Enter ' + view.atlas.cells[arriveAt].name;
  const queueTravel = (p: Plan) => waiting || !!view.errand || !view.availableModes.includes(p.mode) || !!view.travel && (!redirect || p.mode !== 'walk');
  const travelLabel = (p: Plan) => queueTravel(p) ? voteTo(view, 'Queue') + ' · ' + p.button : voteTo(view, p.button);
  const stopLabel = view.travel && !view.stopping && (now < view.travel.depart ? 'Cancel trip' : view.town ? 'Stop at next block' :
    isTransit(view.travel.mode) ? 'Get off at next stop' : 'Stop at next hex');
  return <section className="sk-panel sk-phone-board">
    <div className="sk-map-context"><small>Search party</small><h2>{sites[view.position]?.name}</h2></div>
    <div className="sk-map-tools-row">
      <button className="sk-cross-tool" aria-pressed={tool === 'brush'} onClick={() => {
        setTool(tool === 'brush' ? 'travel' : 'brush'); setMeasureFrom(null); select(null);
      }}><span aria-hidden="true">×</span> {tool === 'brush' ? 'Done crossing off' : 'Cross off'}</button>
      {!waiting && <button className="sk-map-mode" aria-pressed={tool === 'measure'} onClick={() => {
        setTool(tool === 'measure' ? 'travel' : 'measure'); setMeasureFrom(null); select(null);
      }}>Measure</button>}
      <button className="sk-map-mode" aria-pressed={layer === 'landmarks'} onClick={() => {
        setLayer(layer === 'landmarks' ? view.town ? 'transport' : 'atlas' : 'landmarks');
      }}>Landmarks</button>
      <details className="sk-map-tools">
      <summary aria-label="More map tools">More</summary>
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
    </div>
    </details>
    {tool !== 'travel' && tool !== 'brush' && <button className="sk-map-mode" onClick={() => { setTool('travel'); setMeasureFrom(null); }}>Back to travel</button>}
    </div>
    {tool === 'brush' && <div className="sk-cross-palette">
      {!easy && <div className="sk-tool-buttons" role="group" aria-label="Type of cross">
        <button className="sk-map-mode" data-exclusion="suspected" aria-pressed={exclusion === 'suspected'} onClick={() => setExclusion('suspected')}>Suspected no</button>
        <button className="sk-map-mode" data-exclusion="confirmed" aria-pressed={exclusion === 'confirmed'} onClick={() => setExclusion('confirmed')}>Confirmed no</button>
      </div>}
      <p className="sk-cross-hint">Tap or drag to cross off places. Start on one of your matching marks to erase it.</p>
    </div>}
    <div className="sk-seeker-map">
    <LiveMap view={view} snap={snap} near={!view.town} town={view.town} position={view.position} route={view.travel} people={party(snap, view)}
      selected={selected} onSelect={pickSite} notes={view.annotations} ruledOut={view.ruledOut} curse={mapCurse(view)} inspected={view.inspected} layer={layer} landmark={landmark} traffic={{ pace: view.townSpeed, schedule: view.schedule }}
      routePreview={preview} paint={tool === 'brush' ? paint : null}
      measure={(tool === 'measure' || tool === 'line') && measureFrom !== null && selected !== null ? { at: measureFrom, to: selected } : null}
      radius={tool === 'radius' && selected !== null ? { at: selected, count: radius } : null} />
    {tool === 'travel' && (best || enterLeave || stopLabel) && <div className="sk-map-action">
      {best ? <button className="sk-primary" aria-label={travelLabel(best)} onClick={() => travel(best)}>
        {travelLabel(best)} <span>{timestr(best.arrive - now)}</span>
      </button> : stopLabel ? <button className="sk-map-mode" onClick={() => act('vote', { kind: 'stop' })}>{voteTo(view, stopLabel)}</button> :
        enterLeave && <button className="sk-primary" aria-label={voteTo(view, townVote)} onClick={() => act('vote', { kind: view.town ? 'leave' : 'enter' })}>
          {voteTo(view, waiting || view.townCheck || view.travel ? view.town ? 'Queue leaving town' : 'Queue entering town' : view.town ? 'Leave town' : 'Enter town')}
        </button>}
    </div>}
    </div>
    {!waiting && !view.travel && !site && tool === 'travel' && (view.town || view.townCheck) && <p className="sk-map-hint">Tap a destination to see how to get there.</p>}
    {(tool === 'measure' || tool === 'line') && (measureFrom === null || measureFrom === selected) && <p className="sk-map-hint">{measureFrom === null ? 'Tap a starting point.' : 'Tap a second point.'}</p>}
    {view.travel && <Riding atlas={view.atlas} route={view.travel} now={now} sites={sites} stopping={view.stopping} local={!!view.town}
      quickStop={tool === 'travel'} cancelLabel={voteTo(view, 'Cancel the trip')} stop={at => act('vote', { kind: 'stop', at })} />}
    {site && <div className="sk-site sk-destination">
      <header><div><h3>{site.name}</h3><small>{site.region}{!view.town ? ' · ' + BIOME_NAMES[view.atlas.cells[site.id].biome] : ''}{!view.town && layer === 'elevation' ? ' · Elevation ' + site.elevation : ''}</small></div>
        <button className="sk-clear-site" aria-label="Clear selection" onClick={() => select(null)}>×</button></header>
      {view.town?.center === site.id && <small>Town center</small>}
      {view.town && view.fog !== 'names' && <small>{view.town.blocks[site.id].streets.map(street => street.name).join(' · ')}</small>}
      {tool === 'travel' && view.town && view.inspected.includes(site.id) && <span className="sk-muted">Searched this visit</span>}
      {tool === 'travel' && (site.id !== arriveAt || redirect) && <TravelOptions plans={plans} now={now} label={travelLabel}
        act={travel} bestButton={false} />}
      {tool === 'travel' && view.transportEffect && plans.some(p => p.mode === 'walk') && <small>Walking times are estimates while dice can change the trip.</small>}
      {(tool === 'measure' || tool === 'line') && <div className="sk-tool-buttons">
        {measureFrom !== site.id && <button onClick={() => setMeasureFrom(site.id)}>Use as starting point</button>}
        {distance !== null && distance > 0 && <b>{distance} {view.town ? 'blocks' : 'hexes'}</b>}
        {tool === 'line' && measureFrom !== null && measureFrom !== site.id && <button onClick={() => act('annotate', { kind: 'line', at: measureFrom, to: site.id })}>{mineAt('line', site.id, measureFrom) ? 'Remove my line' : 'Draw line'}</button>}
      </div>}
      {tool === 'pin' && <button onClick={() => act('annotate', { kind: 'pin', at: site.id })}>{mineAt('pin', site.id) ? 'Remove my pin' : 'Add pin'}</button>}
      {tool === 'radius' && <div className="sk-tool-buttons"><select aria-label="Overlay radius" value={radius} onChange={e => setRadius(Number(e.target.value))}>
        {[1, 2, 3, 4, 5, 6, 8, 10].map(n => <option key={n} value={n}>{n} {view.town ? 'blocks' : 'hexes'}</option>)}</select>
        <button onClick={() => act('annotate', { kind: 'radius', at: site.id, radius })}>{mineAt('radius', site.id) ? 'Remove my circle' : 'Keep this circle'}</button></div>}
      {!view.town && (!!site.services?.length || view.atlas.cells[site.id].counts) && <details className="sk-place-details"><summary>Place details</summary>
        {!!site.services?.length && <small>{site.services.map(s => s.name).join(' · ')}</small>}
        {view.atlas.cells[site.id].counts && <small>{Object.entries(view.atlas.cells[site.id].counts!).filter(([kind]) => kind in LANDMARK_NAMES)
          .map(([kind, n]) => n + ' ' + LANDMARK_NAMES[kind][n === 1 ? 0 : 1]).join(' · ')}</small>}
      </details>}
    </div>}
    {view.town && view.rejectedTowns.includes(view.town.hexId) && <p className="sk-map-hint">Wrong town</p>}
    {!view.town && !waiting && <Timetable view={view} now={now} />}
  </section>;
}

function SecretMap({ view, snap, hidden, now, act }: { view: PublicView; snap: Snapshot; hidden: HiderView; now: number; act: Act }) {
  const [selected, select] = useState<number | null>(null);
  const planning = view.phase === 'planning';
  const redirect = !!walkingLeg(hidden.secretTravel, now);
  const planAt = planning ? view.deadline ?? now : now;
  const plans = usePlans(view, planAt, beforeSearch(view) && (!hidden.secretTravel || redirect) && !hidden.locked ? selected : null, hidden);
  if (!hidden.town) {
    const here = view.atlas.cells[hidden.hiddenAt];
    const place = selected === null ? null : view.atlas.cells[selected];
    const preview = plans[0]?.route ?? null;
    return <section className="sk-panel sk-phone-board">
      <div className="sk-map-context"><small>Your location</small><h2>{here.name}</h2></div>
      <LiveMap view={view} snap={snap} position={hidden.hiddenAt} route={hidden.secretTravel} selected={selected} onSelect={select} reachable={hidden.reachable}
        traffic={{ pace: view.townSpeed, schedule: view.schedule }} routePreview={preview} people={[{ id: 'private', name: 'You', avatar: '◆', color: '#8f5845' }]} />
      {planning ? <p className="sk-map-hint">Tap an outlined town to preview routes.</p> :
        !hidden.secretTravel && !place && <p className="sk-map-hint">Pick an outlined town you can reach before the search begins.</p>}
      {hidden.secretTravel && <Riding atlas={view.atlas} route={hidden.secretTravel} now={now} sites={view.atlas.cells} cancelLabel="Cancel the trip"
        stop={at => act('hideStop', at === undefined ? undefined : { at })} />}
      {!planning && !hidden.secretTravel && here.eligible && here.id !== view.position && <button className="sk-primary sk-hide-here" onClick={() => act('hideLock')}>Hide in {here.name}</button>}
      {(!hidden.secretTravel || redirect) && place && (place.id !== here.id || redirect) && <div className="sk-site sk-destination"><header><div><h3>{place.name}</h3><small>{place.eligible ? 'Hiding town' : 'Travel waypoint'}</small></div>
        <button className="sk-clear-site" aria-label="Clear selection" onClick={() => select(null)}>×</button></header>
        <TravelOptions plans={plans} now={planAt} label={p => p.button} empty="You can’t get there before your head start ends."
          act={planning ? undefined : p => { act('hideTravel', { mode: p.mode, to: p.to }); select(null); }} /></div>}
      <Timetable view={view} now={now} />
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
    <div className="sk-map-context"><small>{town.name} · {hidden.spotFixed ? 'Your hiding spot' : 'Your location'}</small><h2>{here.name}</h2></div>
    {view.phase === 'hiding' && view.deadline !== null && now < view.deadline && <div className="sk-tool-buttons">
      <button className="sk-map-mode" onClick={() => act('hideLeave')}>Leave {town.name}</button>
      <button className="sk-map-mode" onClick={() => act('hideReady')}>I’m ready: start the search</button>
    </div>}
    <LiveMap view={view} snap={snap} town={town} position={here.id} route={hidden.localTravel} selected={selected} onSelect={scout ? select : undefined}
      chosen={hidden.chosen} routePreview={localRoute} layer="transport" people={[{ id: 'private', name: 'You', avatar: '◆', color: '#8f5845' }]} />
    <Transit route={hidden.localTravel} now={now} />
    {localRoute && place && <div className="sk-site sk-destination"><header><div><h3>{place.name}</h3><small>{place.hiding ? 'Hiding spot' : 'Walking waypoint'}</small></div>
      <button className="sk-clear-site" aria-label="Clear selection" onClick={() => select(null)}>×</button></header>
      <button className="sk-primary" onClick={() => { act('explore', { to: place.id }); select(null); }}>Walk there · {timestr(localRoute.arrive - now)}</button>
    </div>}
    {scout && !hidden.localTravel && !localRoute && <p className="sk-map-hint">Pick a block to scout. Your spot is set when the seekers arrive.</p>}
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
      {!!required && <div className="sk-tool-buttons"><small>{active.key === 'copy' ? 'Select a card to copy.' : 'Select ' + required + ' card(s) to pay.'}</small>
        {hidden.hand.filter(c => c.uid !== active.uid && (active.key !== 'copy' || (c.key !== 'copy' && c.key !== 'limit')) && (!curse?.timeCost || (c.kind === 'time' && cardFloor(c) >= curse.timeCost))).map(c =>
          <button key={c.uid} aria-pressed={pay.includes(c.uid)} onClick={() => setPay(toggle(pay, c.uid))}>{c.name}</button>)}</div>}
      <button className="sk-primary" disabled={pay.length !== required} onClick={() => act('play', { uid: active.uid, pay })}>Play this card</button>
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
        <span>{timestr(draw.until - now)}</span></div>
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
      <small className="sk-muted">{hidden.batches > 0 ? hidden.batches + ' more ' + (hidden.batches === 1 ? 'draw' : 'draws') + ' after this. ' : ''}If time runs out, your current choice stands{kept.length ? '' : ' (with nothing chosen, the best card is kept' + (full ? ' and your smallest time bonus goes' : '') + ')'}.</small>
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
    <small>True rhyme · {offer.word}</small>
    <small>Choose {limit} decoys · {picked.length} of {limit} chosen</small>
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
      onClick={() => act('sendAnswer', { choice: answer, rhyme: picked })}>Send rhyme clue</button>
  </>;
}

function AnswerDesk({ view, hidden, now, act }: { view: PublicView; hidden: HiderView; now: number; act: Act }) {
  // The window is short, so a phone in a pocket should say so.
  useEffect(() => { navigator.vibrate?.([90, 60, 90]); }, [view.pending?.question.id]);
  const left = Math.max(0, (view.pending?.until ?? now) - now);
  const cards = hidden.hand.filter(c => (c.key === 'veto' || c.key === 'reroll') && hidden.playable[c.uid] === null);
  const q = view.pending?.question;
  const photo = q?.rule === 'photo' && hidden.answers![0] === 'Photo sent.' && hidden.town ? q.feature! : null;
  return <div className="sk-site sk-answer" role="group" aria-label="Answer the question">
    <b>{photo ? 'Frame your photo' : hidden.answers!.length > 1 ? 'These answers are tied. Pick one.' : 'Your answer'} · sent automatically in {timestr(left)}</b>
    {photo && <PhotoPicker key={q?.id} atlas={view.atlas} town={hidden.town!} kind={photo} anchor={hidden.chosen} onSend={crop => act('sendPhoto', crop)} onChange={crop => act('answerPick', { crop })} />}
    {hidden.rhyme && <RhymePicker key={view.pending?.until} offer={hidden.rhyme} answer={hidden.answers![0]} act={act} />}
    <div className="sk-tool-buttons">
      {!photo && !hidden.rhyme && hidden.answers!.map(a => <button key={a} className="sk-primary" onClick={() => act('sendAnswer', { choice: a })}>Send: {a}</button>)}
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
  const hasVotes = Object.values(view.proposals).some(list => list.length > 0);
  const chooseTab = (next: Tab) => {
    if (next !== tab) { setTab(next); window.scrollTo({ top: 0 }); }
  };
  const act: Act = (type, data) => {
    setError('');
    void getNet().act(type, data).catch((e: Error) => setError(e.message));
  };
  return <div className="sk sk-phone">
    <header className="sk-phone-head">
      <div><div className="sk-kicker">Round {view.round} of {view.rounds}<span>{hidden ? 'Hider' : view.party !== undefined ? PARTY_NAME[view.party] : 'Seeker'}</span></div><h1>{phaseTitle[view.phase]}</h1></div>
      <div className="sk-time-block"><small>{view.deadline !== null || view.cap !== null ? 'Time left' : 'Round time'}</small><Clock view={view} now={now} /><ExtraTime snap={snap} view={view} /></div>
    </header>
    {error && <div className="sk-error" role="alert">{error}</div>}
    {!view.result && <QuestionToasts view={view} skipAsked={!!hidden} />}
    {view.phase === 'planning' && now < (view.deadline ?? now) && seenRole !== roleKey && <RoleSplash view={view} snap={snap} hider={!!hidden} now={now} onClose={() => setSeenRole(roleKey)} />}
    {view.result ? <Scores view={view} snap={snap} /> : <>
      <Curse view={view} now={now} act={hidden ? undefined : act} />
      {hidden?.curseWalk && <div className="sk-alert">{hidden.curseWalk.name} · Rolled {hidden.curseWalk.steps}. Your curse walk finishes in {timestr(hidden.curseWalk.done - now)}.</div>}
      {hidden?.answers && <AnswerPopup view={view} hidden={hidden} now={now} act={act} />}
      {hidden?.draw && <div hidden={!!hidden.answers}><DrawPopup hidden={hidden} now={now} act={act} /></div>}
      {(!!view.others?.length || (hidden && !beforeSearch(view))) && <OtherParties view={view} hider={!!hidden} />}
      {hidden && view.pending?.walking && <div className="sk-alert">Thermometer survey underway at {view.pending.at}</div>}
      <nav className="sk-tabs" aria-label="Game panels">
        <button aria-pressed={tab === 'map'} onClick={() => chooseTab('map')}>{hidden ? 'Private map' : 'Map'}</button>
        <button aria-pressed={tab === 'questions'} onClick={() => chooseTab('questions')}>Questions</button>
        {hidden ? <button aria-pressed={tab === 'hand'} onClick={() => chooseTab('hand')}>Hand{hidden.hand.length > 0 && <small>{hidden.hand.length}</small>}</button> :
        <button aria-pressed={tab === 'desk'} onClick={() => chooseTab('desk')}>{solo(view) && !hasVotes ? 'Answers' : 'Clues & votes'}{hasVotes && <i aria-label="Active votes" />}</button>}
      </nav>
      {!hidden && tab !== 'desk' && <QuickVotes view={view} snap={snap} now={now} act={act} />}
      {tab === 'map' && (hidden ? <SecretMap key={hidden.town?.hexId ?? 'region'} view={view} snap={snap} hidden={hidden} now={now} act={act} /> :
        <SeekerBoard key={view.round + '/' + (view.town?.hexId ?? 'atlas')} view={view} snap={snap} now={now} act={act} />)}
      {tab === 'questions' && <Questions view={view} now={now} act={!hidden ? act : undefined} />}
      {tab === 'questions' && hidden && view.clues.length > 0 && <section className="sk-panel"><div className="sk-section-label"><b>Answers given</b></div><History view={view} /></section>}
      {tab === 'desk' && !hidden && (
        <section className="sk-panel sk-desk">{hasVotes && <Votes view={view} snap={snap} now={now} act={act} compact />}
          <QuestionStatus view={view} now={now} act={act} />
          <h2>Answers</h2><History view={view} /></section>)}
      {tab === 'hand' && hidden && <Cards hidden={hidden} act={act} />}
    </>}
  </div>;
}
