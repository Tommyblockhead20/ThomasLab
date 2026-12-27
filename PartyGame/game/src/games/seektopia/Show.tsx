// The TV's showmanship: the opening tour, banners for the moments that matter, and the end of a round.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Snapshot } from '../../../shared/types';
import { hexDistance } from '../../../shared/seektopia-atlas';
import type { PublicView } from '../../../shared/seektopia-view';
import { Character } from '../../ui/character';
import { CountUp, burst, flash } from '../../ui/fx';
import { LiveMap, PARTY_NAME, questionColor, spy, timestr, useClock } from './Game';
import { guestHere } from '../../audio';
import { Found, Rings, Rumours } from './Living';

const Dots = ({ view }: { view: PublicView }) => <i className="sk-dots">{Array.from({ length: view.tour!.steps }, (_, n) => <i key={n} className={n <= view.tour!.step ? 'on' : ''} />)}</i>;
const CARDS = [['⏱', '+2 min', 'time'], ['☠', 'Curse', 'curse'], ['★', 'Veto', 'power']] as const;

const SOMEBODY = [{ id: 'somebody', name: 'Somebody', avatar: '?', color: '#f1c278' }];
export function Tour({ view, snap }: { view: PublicView; snap: Snapshot }) {
  const tour = view.tour!, now = useClock(view, snap.paused, 24), since = now - view.phaseStarted;
  const hider = snap.players.find(p => p.id === view.hider), seekers = snap.players.filter(p => view.seekers.includes(p.id));
  const start = view.atlas.cells[view.atlas.start], hiding = tour.at === 'hide', town = tour.at === 'town' ? tour.town : undefined;
  const swept = tour.at === 'ask' && since > 3.4;
  // The map redraws itself whenever these change, so they only do when the answer comes in.
  const { out, circle } = useMemo(() => swept ? { circle: { at: view.atlas.start, count: tour.radius }, out: view.atlas.cells.filter(c => c.settlement && hexDistance(c, start) <= tour.radius).map(c => c.id) } : { circle: null, out: undefined }, [swept]);
  const arrived = !!tour.route && now >= tour.route.arrive;
  return <div className="sk sk-tv sk-tour">
    <header><Dots view={view} /><h1 key={tour.step}>{tour.title}</h1></header>
    <section className="sk-board">
      <LiveMap view={view} snap={snap} fps={30} key={town ? 'town' : 'atlas'} town={town} position={town ? town.entrance : view.atlas.start}
        route={arrived ? null : tour.route} people={hiding && !arrived ? SOMEBODY : tour.at === 'map' || hiding || (town && arrived) ? [] : seekers} chosen={town ? tour.block : undefined}
        ruledOut={out} radius={circle} living={{ players: snap.players, sky: tour.at === 'map' ? 0 : undefined, asking: tour.at === 'ask' && !swept, hound: !hiding && guestHere() }}
        traffic={{ pace: view.townSpeed, schedule: view.schedule }} follow={tour.at === 'map' ? 1 : tour.at === 'ask' ? 1.5 : town ? 1.2 : tour.at === 'score' || tour.at === 'cards' ? 1.15 : 1.4} layer={town ? 'transport' : 'atlas'}>
        {(_, xy) => <>
          {(tour.at === 'map' && since > 3 || tour.at === 'score' || hiding && arrived) && <Rumours atlas={view.atlas} now={now} count={hiding ? 5 : 8} />}
          {town && arrived && hider && <Found p={hider} at={xy(tour.block!)} since={now - tour.route!.arrive} />}
          {town && !arrived && tour.block !== undefined && <Rings at={xy(tour.block)} now={now} color="#ffffff" />}
        </>}
      </LiveMap>
      {tour.at === 'ask' && <div className="sk-banner is-tour" key={String(swept)} style={{ '--tone': questionColor.Position } as React.CSSProperties}><small>{swept ? 'Answer' : 'Question'}</small><b>{swept ? 'No' : `Are you within ${tour.radius} hexes of us?`}</b></div>}
      {tour.at === 'cards' && <div className="sk-fan">{CARDS.map(([icon, name, kind], i) => <article key={name} className={'sk-card sk-card-' + kind} style={{ '--i': i - 1 } as React.CSSProperties}><span>{icon}</span><b>{name}</b></article>)}</div>}
      {tour.at === 'score' && <div className="sk-banner is-tour" style={{ '--tone': '#edbd75' } as React.CSSProperties}><small>{hider?.name} hides first</small><b>{timestr(since * 97)}</b></div>}
    </section>
  </div>;
}
export function TourPhone({ view }: { view: PublicView }) {
  return <div className="sk sk-phone sk-tour-phone" key={view.tour!.step}><Dots view={view} /><h1>{view.tour!.title}</h1><p>{view.tour!.say}</p></div>;
}

interface Moment { key: string; kind: 'ask' | 'answer' | 'curse' | 'place'; head: string; body: string; tone: string }
/** One big banner at a time over the map: a question going out, its answer coming back, a curse landing, a town being entered. */
/** `shared`: with two parties, answers belong to both, so only the first map shows them. */
export function Moments({ view, snap, shared }: { view: PublicView; snap: Snapshot; shared: boolean }) {
  const [shown, setShown] = useState<Moment | null>(null), seen = useRef<{ ask: string; clue: number; curses: string[]; town?: number; phase: string } | null>(null);
  const ask = view.pending && !view.pending.other ? view.pending.question.id + '@' + view.pending.at : '', clue = view.clues[0], curses = view.curses.map(c => c.name);
  useEffect(() => {
    const was = seen.current;
    seen.current = { ask, clue: clue?.id ?? -1, curses, town: view.town?.hexId, phase: view.phase };
    if (!was || view.result) return void setShown(null);
    const cursed = view.curses.find(c => !was.curses.includes(c.name));
    let next: Moment | null = null;
    if (cursed) { next = { key: 'curse' + cursed.name, kind: 'curse', head: cursed.name, body: cursed.text, tone: '#c58ae0' }; flash('#6a2f8f', 700); }
    else if (shared && clue && clue.id > was.clue) next = { key: 'clue' + clue.id, kind: 'answer', head: clue.question, body: clue.rhymeWords?.join(' · ') ?? clue.text, tone: clue.rejected ? '#e07a5f' : '#8fd18a' };
    else if (ask && ask !== was.ask) next = { key: ask, kind: 'ask', head: 'Question', body: view.pending!.question.text, tone: questionColor[view.pending!.question.category] };
    else if (view.town && view.town.hexId !== was.town) next = { key: 'town' + view.town.hexId, kind: 'place', head: 'Entering', body: view.town.name, tone: '#edbd75' };
    else if (was.phase !== view.phase && view.phase === 'hiding') next = { key: 'hide', kind: 'place', head: 'Head start', body: spy(snap, view) + ' is off!', tone: '#edbd75' };
    else if (was.phase === 'hiding' && view.phase === 'regional') next = { key: 'seek', kind: 'place', head: 'Ready or not', body: 'The search is on!', tone: '#edbd75' };
    if (next) setShown(next);
  }, [ask, clue?.id, curses.join(), view.town?.hexId, view.phase]);
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(null), shown.kind === 'place' ? 3000 : 5200);
    return () => clearTimeout(t);
  }, [shown]);
  return shown && <div className={'sk-banner is-' + shown.kind} key={shown.key} role="status" style={{ '--tone': shown.tone } as React.CSSProperties}><small>{shown.head}</small><b>{shown.body}</b></div>;
}

/** The end of a round, told in order: how it ended, the time adding up, then everybody's score. */
export function Results({ view, snap }: { view: PublicView; snap: Snapshot }) {
  const r = view.result!, hider = snap.players.find(p => p.id === r.hider), wait = r.trail?.length ? 8 : 1;
  const [told, setTold] = useState(0);
  useEffect(() => {
    const begun = (view.now - view.phaseStarted) / view.rate, at = (s: number, f: () => void) => setTimeout(f, Math.max(0, s - begun) * 1000);
    const timers = [at(wait, () => { setTold(1); burst(r.found ? 'confetti' : 'smoke'); }), at(wait + 1.6, () => setTold(2)), at(wait + 4, () => setTold(3))];
    return () => timers.forEach(clearTimeout);
  }, []);
  const parts = [['Head start', r.hiding], ['On the map', r.regional], ['In town', r.local], ...r.bonus.map(c => [c.name, c.seconds ?? 0])] as [string, number][];
  const board = snap.players.filter(p => p.inGame).sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0)), best = Math.max(1, ...board.map(p => view.scores[p.id] ?? 0));
  return <section className="sk-end">
    <div className="sk-end-hider"><Character p={hider} size={130} mood={told < 1 ? 'walk' : r.found ? 'sad' : 'dance'} />
      <div>{told < 1 ? <><small>Where was</small><h2>{hider?.name}?</h2></> : <><small>{r.found ? 'Found!' : 'Never found!'}</small><h2>{r.spot}</h2><span>{r.settlement}</span></>}</div></div>
    {told > 1 && <ul className="sk-end-time">{parts.filter(([, s]) => s > 0).map(([name, s], i) => <li key={name + i} style={{ animationDelay: i * .3 + 's' }}><span>{name}</span><b>{timestr(s)}</b></li>)}
      <li className="sum" style={{ animationDelay: parts.length * .3 + 's' }}><span>Score</span><b><CountUp value={r.score} from={0} wait={parts.length * 300} /></b></li></ul>}
    {told > 2 && <>
      {r.finders && <p><b>{PARTY_NAME[r.party ?? 0]}</b> made the find: +{r.finderBonus} each</p>}
      {!!r.seekerPoints && <p>Seekers score {r.seekerPoints} each</p>}
      <ol className="sk-end-board">{board.map((p, i) => <li key={p.id} style={{ '--pc': p.color, '--w': (view.scores[p.id] ?? 0) / best, animationDelay: i * .08 + 's' } as React.CSSProperties}><span>{p.name}</span><b>{view.scores[p.id] ?? 0}</b></li>)}</ol>
    </>}
  </section>;
}
