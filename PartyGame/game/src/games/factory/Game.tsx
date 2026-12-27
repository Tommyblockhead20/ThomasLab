import { crewLabel } from '../../../shared/factory/crews';
import { useEffect, useRef, useState } from 'react';
import type { GameViewProps } from '..';
import type { FactoryView } from '../../../server/games/factory';
import {
  alone,
  parts,
  itemLabel,
  machinesFor,
  recipes,
  payout,
  patience,
  name,
  type Floor,
  type Part,
} from '../../../shared/factory/sim';
import { station, type Point } from '../../../shared/factory/travel';
import { getNet } from '../../net';
import { FloorView, Toy, PartIcon, MachineIcon } from './FloorView';
import { blueprint } from '../../../shared/factory/work';
import { Tool } from './Tasks';
import { WorkshopSetup, SkipVote } from './Layout';
import { BreakScreen, DayCard, Closing } from './Break';
import { AtWork, ItemIcon } from './Items';
import { easyTools, perkInfo, stationInfo, machines, rawStock, type Item, type Job } from '../../../shared/factory/sim';

type Props = Omit<GameViewProps, 'view'> & { view: FactoryView };
const glyph = {
  rails: '⛷',
  hook: '⚓',
  chassis: '▰',
  wheels: '⚙',
  boiler: '◉',
  hull: '⏝',
  body: '⬭',
  wing: '✈',
  prop: '✣',
  fins: '◢',
  tower: '▮',
  rotor: '✚',
  skids: '═',
  blank: '╱',
  hub: '✥',
  canopy: '◒',
  shell: '◉',
  sail: '◩',
  banner: '⚑',
};
function worker(p: Props, id: string) {
  if (id === 'factory-relief') return 'Relief bot';
  return p.snap.players.find((t) => t.id === id)?.name ?? 'Worker';
}
function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function useElapsed(key: string, paused: boolean) {
  const [time, set] = useState(Date.now);
  const at = useRef({ key, t: Date.now() });
  if (at.current.key !== key) at.current = { key, t: Date.now() };
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => set(Date.now()), 150);
    return () => clearInterval(timer);
  }, [paused]);
  return Math.max(0, time - at.current.t);
}
function Layout(p: Props & { lag?: number }) {
  const elapsed = useElapsed(String(p.snap.serverNow), p.snap.paused);
  return (
    <WorkshopSetup
      key={p.view.match + p.view.phase}
      v={p.view}
      lag={p.lag}
      time={clock(p.view.layoutMs - elapsed)}
      names={Object.fromEntries(p.snap.players.map((t) => [t.id, t.name]))}
    />
  );
}
/** The opening tour on a phone: the step the TV is acting out. */
function TourPhone({ v }: { v: Props['view'] }) {
  return v.tour ? <section className="tw tw-tour" key={v.tour.step}><i className="tw-dots">{Array.from({ length: v.tour.steps }, (_, n) => <i key={n} className={n <= v.tour!.step ? 'on' : ''} />)}</i><h1>{v.tour.title}</h1><p>{v.tour.say}</p></section> : null;
}
/** The phone between shifts, when there is nothing to plan: your own crew's result. */
function Summary(p: Props & { lag: number }) {
  const v = p.view;
  const f = v.floors[0];
  const shift = v.shift[0];
  return (
    <section className="tw tw-summary">
      <small>
        {v.days ? 'Day' : 'Match'} {v.round} / {v.count}
      </small>
      <h1>{shift?.gained ?? f.score} revenue</h1>
      <p>
        {f.shipped.length} shipped · {shift?.missed ? `${shift.missed} late` : 'none late'}
      </p>
      <div className="tw-sold">{f.shipped.map((s, i) => <Toy key={i} kind={s.product} />)}</div>
      {!v.days && <p>Series points: {v.points[p.snap.you!.id] ?? 0}</p>}
      <SkipVote v={v} lag={p.lag} />
    </section>
  );
}
function Bays({ f, slot }: { f: Floor; slot: number }) {
  return (
    <div className="tw-bays">
      {f.orders.map((t, i) => (
        <div className={'tw-bay' + (!i ? ' tw-first' : '')} key={t.ticket}>
          <strong>
            <Toy kind={t.product} />
            {recipes[t.product].label} +{payout(f, i, slot)}
          </strong>
          <div>
            {recipes[t.product].needs.map((k) => (
              <span key={k} title={parts[k].label + ' · ' + parts[k].machine}>
                <PartIcon part={k} />
                <MachineIcon machine={parts[k].machine} />
              </span>
            ))}
          </div>
          <meter
            aria-label="Customer patience"
            min={0}
            max={1}
            low={0.28}
            high={0.55}
            optimum={1}
            value={patience(t, slot)}
          />
        </div>
      ))}
    </div>
  );
}
function inventory(list: Part[]) {
  return list.map((x) => glyph[x] + ' ' + parts[x].label).join(' · ') || '—';
}
function Workshop({ p, f, i }: { p: Props; f: Floor; i: number }) {
  const elapsed = useElapsed(String(p.snap.serverNow), p.snap.paused);
  const progress = 1 - ((p.view.remaining - elapsed) % 6000) / 6000;
  return (
    <article className={'tw-floor crew' + i}>
      <header>
        <span>{crewLabel(i)}</span>
        <b>{f.score}</b>
      </header>
      <div className="tw-stations">
        {machinesFor(f.set).map((m) => (
          <div key={m}>
            <small>
              {Object.values(parts).find((part) => part.machine === m)?.source} → {m}
            </small>
            <strong>{inventory(f.stock.filter((x) => parts[x].machine === m))}</strong>
            {f.running.some((x) => parts[x.part].machine === m) && <em>Working…</em>}
          </div>
        ))}
      </div>
      <div className="tw-rack">Rack　{inventory(f.rack)}</div>
      {f.ids.map((id) => {
        const j = f.trips[id];
        return (
          <div className="tw-trip" key={id}>
            <b>{worker(p, id)}</b>
            {j ? (
              <>
                <span>{j.from}</span>
                <div className="tw-track">
                  <i style={{ left: Math.min(95, Math.max(0, progress * 100)) + '%' }}>👷</i>
                </div>
                <span>{j.to}</span>
              </>
            ) : (
              <span>{f.notes[id] || 'Standing by'}</span>
            )}
          </div>
        );
      })}
      <Bays f={f} slot={p.view.slot} />
    </article>
  );
}
export function FactoryScreen(props: GameViewProps) {
  const p: Props = props,
    v = p.view;
  const elapsed = useElapsed(String(p.snap.serverNow), p.snap.paused);
  if (v.phase === 'vote') return <Layout {...p} />;
  const night = v.phase === 'break' && v.days && v.round < v.count;
  if (v.phase === 'break' && !night) return <BreakScreen v={v} players={p.snap.players} />;
  const left = v.remaining - elapsed;
  const time = night ? clock(v.layoutMs - elapsed) : v.phase === 'layout' ? 'Arrange · ' + clock(v.layoutMs - elapsed) : clock(left);
  return (
    <>
    {v.days && v.round > 1 && v.phase === 'shift' && v.slot < 1 && <DayCard key={'day' + v.match} v={v} />}
    {night && v.layoutMs - elapsed > 41000 && <Closing key={'close' + v.match} v={v} players={p.snap.players} />}
    <FloorView
      key={v.match}
      view={v}
      paused={p.snap.paused}
      stamp={p.snap.serverNow}
      names={Object.fromEntries(p.snap.players.map((t) => [t.id, t.name]))}
      time={time}
      fallback={
        <div className="tw tw-tv">
          <div className="tw-head">
            {v.days ? 'Day' : 'Match'} {v.round} / {v.count}
            <strong>{time}</strong>
          </div>
          <div className="tw-floors">
            {v.floors.map((f, i) => (
              <Workshop p={p} f={f} i={i} key={i} />
            ))}
          </div>
        </div>
      }
    />
    </>
  );
}
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** Belts have two stops: parts go in at the entry, finished toys come off at the exit. */
export function placeName(place: string, solo = false) {
  return !solo && place.endsWith(' belt') ? place + ' in' : place;
}
function padLabel(place: string, solo: boolean) {
  if (solo && place.endsWith(' belt')) return 'Belt';
  if (place.endsWith('belt out')) return 'Belt out';
  if (place.endsWith(' belt')) return 'Belt in';
  if (place.endsWith(' counter')) return 'Counter';
  return place;
}
/** Destination buttons in three rows (back wall, middle, front) ordered left to right like the room. */
function padRows(f: Floor, places: string[]) {
  const at = (place: string): Point => station(f, place);
  const rows: string[][] = [[], [], []];
  // The 6-row floor runs from z -5 (back wall) to z 5 (front): two grid rows per button row.
  for (const place of places) {
    const z = at(place)[1];
    rows[z < -2 ? 0 : z < 2 ? 1 : 2].push(place);
  }
  return rows.map((row) => row.sort((a, b) => at(a)[0] - at(b)[0]));
}
const kindOf = (place: string) =>
  /belt/.test(place) ? 'belt' : /counter/.test(place) ? 'counter' : (machines as readonly string[]).includes(place) ? 'machine' : (rawStock as readonly string[]).includes(place) ? 'supply' : place === 'Dock' ? 'dock' : 'recycle';
/** What a station button moves or makes, for its picture. */
const pictured = (j: Job, held?: Item): Item | undefined => (j.op === 'place' || j.op === 'deliver' || j.op === 'trash' ? held : (j.part ?? j.cargo));
function Square({ item, state, label }: { item?: Item; state?: string; label?: string }) {
  return (
    <span className="tw-square" data-state={item ? (state ?? 'held') : 'empty'} role="img" aria-label={`${label ? label + ': ' : ''}${item ? itemLabel(item) + (state === 'working' ? ', being made' : state === 'ready' ? ', ready' : '') : 'empty'}`}>
      {item && <ItemIcon item={item} />}
    </span>
  );
}
function Controller(p: Props & { lag: number }) {
  const v = p.view;
  const id = p.snap.you!.id;
  const f = v.floors[0];
  const walk = f.trips[id], solo = alone(f);
  const [pending, setPending] = useState<{ type: 'walk' | 'interact'; key: string }>();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const busy = useRef(false);
  const options = v.options;
  const tool = options.find((j) => j.key === draft);
  const info = !walk && v.location ? stationInfo(f, id, v.location, v.slot) : undefined;
  useEffect(() => {
    if (draft && !tool) setDraft('');
  }, [draft, tool]);
  /** Opening a tool tells the crew this job is taken; closing it hands the job back. */
  function open(key: string) {
    setDraft(key);
    setError('');
    void getNet()
      .act('factory:use', { match: v.match, key })
      .catch((e) => {
        if (!key) return;
        setDraft('');
        setError((e as Error).message);
      });
  }
  async function send(type: 'walk' | 'interact', key: string, work?: string) {
    // Walking can be redirected at any time; station actions wait until you arrive.
    if (busy.current || (walk && type === 'interact')) return;
    busy.current = true;
    setPending({ type, key });
    setDraft('');
    setError('');
    try {
      await wait(p.lag);
      await getNet().act('factory:' + type, { match: v.match, key, work });
      await wait(p.lag);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busy.current = false;
      setPending(undefined);
    }
  }
  const waiting = Boolean(pending || walk);
  return (
    <div className="tw tw-pad tw-console">
      <section className="tw-local" aria-label="Station controls">
        <div className="tw-head">
          <b>
            {pending?.type === 'walk'
              ? 'Walking to ' + placeName(pending.key, solo)
              : walk
                ? 'Walking to ' + placeName(walk.to, solo)
                : v.location
                  ? placeName(v.location, solo)
                  : 'Choose a destination'}
          </b>
          <span className={'tw-color-' + v.seats.indexOf(id)}>Worker {v.seats.indexOf(id) + 1}</span>
        </div>
        {!(tool && !waiting) && (
          <div className="tw-holding">
            <div>
              <Square item={v.held} label="Your hands" />
              <small>{v.held ? itemLabel(v.held) : 'Hands'}</small>
            </div>
            {!waiting && info && info.spots.length > 0 && (
              <div className="tw-here">
                <span>
                  {info.spots.map((s, i) => <Square key={i} item={s?.item} state={s?.state} label={`Spot ${i + 1}`} />)}
                </span>
                <small>{info.full && info.spots.length > 1 ? `${placeName(v.location!, solo)}: full` : placeName(v.location!, solo)}</small>
              </div>
            )}
          </div>
        )}
        {v.days && v.round > 1 && v.slot < 1 && v.perkChosen[0].length > 0 && <p className="tw-note">New today: {v.perkChosen[0].map((k) => perkInfo(k).title).join(', ')}</p>}
        {pending?.type === 'interact' && <p role="status">Sending action…</p>}
        {(error || (!waiting && f.feedback[id])) && <p role="status">{error || f.feedback[id]}</p>}
        {!waiting && tool ? (
          <Tool
            key={tool.key}
            job={tool}
            round={v.round}
            starter={easyTools(f)}
            open
            onClose={() => open('')}
            onCommit={(work) => void send('interact', tool.key, work)}
          />
        ) : !waiting && v.location ? (
          <>
            {info?.making && <AtWork place={v.location} item={info.making} />}
            {info?.user && <p className="tw-note">{worker(p, info.user)} is working here.</p>}
            {info?.text && !info.user && <p className="tw-note" data-full={info.full || undefined}>{info.text}</p>}
            <div className="tw-jobs">
              {options.map((j) => {
                const item = pictured(j, v.held);
                return (
                  <button
                    key={j.key}
                    data-op={j.op ?? 'build'}
                    onClick={() => {
                      if (blueprint(j.key, v.round, easyTools(f))) open(j.key);
                      else void send('interact', j.key);
                    }}
                  >
                    {item && <ItemIcon item={item} />}
                    <span>{j.label}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}
      </section>
      <nav className="tw-destinations" aria-label="Walk to">
        {padRows(f, v.destinations).map((row, r) => (
          <div className="tw-pad-row" key={r}>
            {row.map((place) => {
              const heading = (pending?.type === 'walk' ? pending.key : walk?.to) === place;
              return (
                <button
                  key={place}
                  aria-label={placeName(place, solo)}
                  disabled={Boolean(pending) || heading || (!walk && v.location === place)}
                  aria-current={!walk && v.location === place ? 'location' : undefined}
                  data-walking={heading || undefined}
                  data-kind={kindOf(place)}
                  onClick={() => void send('walk', place)}
                >
                  {padLabel(place, solo)}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
}
export function FactoryPhone(props: GameViewProps) {
  const debug = sessionStorage.getItem('factory-debug') === '1';
  const [lag, setLag] = useState(() => (debug ? Number(sessionStorage.getItem('toy-lag')) || 0 : 0));
  const [snapshot, set] = useState<Props | null>(null);
  useEffect(() => {
    const queue = new Set<number>();
    const deliver = () => {
      const snap = getNet().state.snap;
      if (snap?.stage !== 'playing' || !snap.view || snap.paused) return;
      const timer = window.setTimeout(() => {
        queue.delete(timer);
        set({ snap, view: snap.view });
      }, lag);
      queue.add(timer);
    };
    deliver();
    const off = getNet().subscribe(deliver);
    return () => {
      off();
      queue.forEach((t) => clearTimeout(t));
    };
  }, [lag]);
  return (
    <>
      {snapshot?.view.match === props.view.match ? (
        snapshot!.view.phase === 'intro' ? (
          <TourPhone v={snapshot!.view} />
        ) : snapshot!.view.phase === 'layout' ||
        snapshot!.view.phase === 'vote' ||
        (snapshot!.view.phase === 'break' && snapshot!.view.days && snapshot!.view.round < snapshot!.view.count) ? (
          <Layout {...snapshot!} lag={lag} />
        ) : snapshot!.view.phase === 'break' ? (
          <Summary {...snapshot!} lag={lag} />
        ) : (
          <Controller key={props.view.match} {...snapshot!} lag={lag} />
        )
      ) : (
        <p>Receiving workshop…</p>
      )}
      {debug && (
        <label className="tw-lag">
          Test delay each way{' '}
          <select
            value={lag}
            onChange={(e) => {
              sessionStorage.setItem('toy-lag', e.target.value);
              setLag(Number(e.target.value));
            }}
          >
            {[0, 500, 1000, 2000].map((ms) => (
              <option value={ms} key={ms}>
                {ms} ms
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
