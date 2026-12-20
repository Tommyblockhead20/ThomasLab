import { useEffect, useRef, useState } from 'react';
import type { GameViewProps } from '..';
import type { FactoryView, Plan } from '../../../server/games/factory';
import {
  parts,
  recipes,
  price,
  featuredToy,
  direction,
  sets,
  type Floor,
  type Part,
} from '../../../shared/factory/sim';
import { getNet } from '../../net';
import './factory.css';
import { FloorView, Toy, PartIcon } from './FloorView';
import './theatre.css';
import './tasks.css';
import { blueprint, checkWork } from '../../../shared/factory/work';
import { Tool, Refit } from './Tasks';

type Props = Omit<GameViewProps, 'view'> & { view: FactoryView };
const icons = {
  sled: '🛷',
  crane: '🏗️',
  heli: '🚁',
  rod: '🎣',
  cart: '🛒',
  train: '🚂',
  boat: '🚢',
  rocket: '🚀',
  plane: '✈️',
};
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
};
function worker(p: Props, id: string) {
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
function Layout(p: Props & { lag: number }) {
  const v = p.view,
    f = v.floors[0];
  const elapsed = useElapsed(String(p.snap.serverNow), p.snap.paused);
  return (
    <section className="tw tw-pad">
      <strong>
        {v.crewIndex ? '◆ Copper' : '● Mint'} · Setup {clock(v.layoutMs - elapsed)}
      </strong>
      <Refit v={v} lag={p.lag} />
      <small>
        {f.set
          ? 'Bender online · bend metal into hooks and runners.'
          : 'Align both outputs with the center shipping belt.'}
      </small>
      <small>This shift · {sets[f.set].toys.map((t) => recipes[t].label).join(' · ')}</small>
    </section>
  );
}
function Summary(p: Props & { lag?: number }) {
  const v = p.view;
  return (
    <section className="tw tw-summary">
      <small>
        {v.days ? 'Day' : 'Match'} {v.round} / {v.count}
      </small>
      <h1>Shift complete</h1>
      {v.floors.map((f) => (
        <div key={f.ids[0]}>
          {f.ids.map((id) => worker(p, id)).join(' + ')} · <b>{f.score} revenue</b>
        </div>
      ))}
      {v.days && v.nextTeams.length > 0 && (
        <>
          <h3>Overnight refit</h3>
          <p>Tomorrow · {recipes[featuredToy(v.round)].label} +1</p>
          {v.floors.map((f) => (
            <div key={f.ids[0]}>
              {worker(p, f.ids[0])} · {f.swapped ? 'B → A' : 'A → B'} · Power driver on {f.driver ? 'B' : 'A'}
            </div>
          ))}
          {p.snap.you && <Refit v={v} lag={p.lag ?? 0} />}
          <small>Revenue, parts and open orders carry over.</small>
        </>
      )}
      {!v.days && (
        <>
          <h3>Series points</h3>
          {p.snap.players.map((t) => (
            <span key={t.id}>
              {t.name} · {v.points[t.id] ?? 0}　
            </span>
          ))}
        </>
      )}
      {!v.days && v.nextTeams.length > 0 && (
        <>
          <h3>Next crews</h3>
          {v.nextTeams.map((ids) => (
            <div key={ids[0]}>{ids.map((id) => worker(p, id)).join(' + ')}</div>
          ))}
        </>
      )}
    </section>
  );
}
function Bays({ f, slot }: { f: Floor; slot: number }) {
  return (
    <div className="tw-bays">
      {f.bays.map((b, i) => (
        <div className="tw-bay" style={{ order: f.swapped ? 1 - i : i }} key={i}>
          <small>
            Bay {i ? 'B' : 'A'} {direction(f, i) > 0 ? '→' : '←'}
            {f.driver === i ? ' ⚡' : ''} · +{price(f, b.product)}
          </small>
          <strong>
            <Toy kind={b.product} /> {recipes[b.product].label}
          </strong>
          {b.ready !== null ? (
            <b>
              {Object.values(f.trips).some((j) => j.to === 'Dock' && j.bay === i)
                ? 'Shipping…'
                : b.ready <= slot
                  ? 'Ready to ship'
                  : 'Assembling…'}
            </b>
          ) : (
            recipes[b.product].needs.map((k) => (
              <span className={b.loaded.includes(k) ? 'fitted' : ''} key={k}>
                <PartIcon part={k} /> {parts[k].label} {b.loaded.includes(k) ? '✓' : ''}
              </span>
            ))
          )}
          <small>
            Next {icons[b.next]} {recipes[b.next].label}
          </small>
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
        <span>{i ? '◆ Copper' : '● Mint'}</span>
        <b>{f.score}</b>
      </header>
      <div className="tw-stations">
        {(f.set ? ['Saw', 'Lathe', 'Bender', 'Press'] : ['Saw', 'Lathe', 'Press']).map((m) => (
          <div key={m}>
            <small>
              {m === 'Saw' ? 'Timber' : m === 'Lathe' ? 'Dowel' : 'Metal'} → {m}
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
  if (v.phase === 'break') return <Summary {...p} />;
  const left = v.remaining - elapsed;
  const time =
    v.phase === 'layout'
      ? 'Arrange · ' + clock(v.layoutMs - elapsed)
      : left > v.limit * 6000
        ? 'Plan · ' + clock(left - v.limit * 6000)
        : clock(left);
  return (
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
  );
}
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
function Controller(p: Props & { lag: number }) {
  const v = p.view,
    id = p.snap.you!.id,
    f = v.floors[0],
    slot = v.slot + 2;
  const revision = useRef(0);
  const [pending, setPending] = useState<Plan>();
  const [err, setError] = useState('');
  const elapsed = useElapsed(v.match + '/' + slot, false);
  const open = slot < v.limit && elapsed < 6000;
  const plan = v.plans.find((a) => a.id === id && a.slot === slot);
  const sending = pending?.slot === slot && pending.revision > (plan?.revision ?? 0);
  const selected = sending ? pending.key : plan?.key;
  const [draft, setDraft] = useState('');
  useEffect(() => setError(''), [slot]);
  const send = async (key: string, work?: string) => {
    setDraft('');
    const n = Math.max(revision.current, plan?.revision ?? 0) + 1;
    revision.current = n;
    const cmd = { match: v.match, slot, revision: n, key, work };
    setPending(cmd);
    setError(checkWork(key, v.round, work) === 'mistake' ? 'Misfit · fix before departure' : '');
    try {
      await wait(p.lag);
      await getNet().act('factory:plan', cmd);
      await wait(p.lag);
    } catch (e) {
      if (n === revision.current) {
        setPending(undefined);
        setError((e as Error).message);
      }
    }
  };
  const other = v.plans.find((a) => a.id !== id && a.slot === slot && a.key);
  const options = v.options.filter((j) => (v.days && v.round < v.count) || slot < v.limit - 1 || j.to === 'Dock');
  const [all, setAll] = useState(false);
  const needed = new Set(v.needed);
  const urgent = options.filter(
    (j) => j.key === selected || j.bay !== undefined || (j.key.startsWith('make:') && j.part && needed.has(j.part)),
  );
  const shown = all || !urgent.length ? options : urgent;
  const job = options.find((j) => j.key === draft);
  useEffect(() => {
    if (!job && draft) {
      setDraft('');
      setError('Parts changed. Pick another job.');
    }
  }, [draft, job]);
  return (
    <div className="tw tw-pad">
      <div className="tw-head">
        <b style={{ color: v.crewIndex ? '#ffab79' : '#74e1bf' }}>
          {v.crewIndex ? '◆ Copper' : '● Mint'}{' '}
          <em className={'tw-color-' + v.seats.indexOf(id)}>{v.seats.indexOf(id) + 1}</em> {worker(p, id)}
        </b>
        <span>Revenue {f.score}</span>
      </div>
      <Bays f={f} slot={v.slot} />
      <div className="tw-status">
        Partner · {worker(p, f.ids.find((t) => t !== id)!)}
        <br />
        Now · {f.trips[id]?.label ?? f.notes[id] ?? 'Standing by'}
        <br />
        Next · {v.plans.find((a) => a.id === id && a.slot === slot - 1)?.label || '—'}
      </div>
      <b>
        {slot >= v.limit
          ? 'Last jobs in progress'
          : open
            ? 'Plan trip ' + (slot + 1) + ' · ' + clock(6000 - elapsed)
            : 'Departure locked'}
      </b>
      <div aria-live="polite">
        {job
          ? 'Keep working if the timer rolls over.'
          : err ||
            (sending
              ? 'Sending…'
              : selected
                ? plan?.mistake
                  ? 'Misfit · fix before departure'
                  : '✓ Queued · tap again to cancel'
                : other
                  ? 'Partner · ' + other.label
                  : 'Pick a job for your worker')}
      </div>
      {job ? (
        <Tool
          key={job.key}
          job={job}
          round={v.round}
          open={open}
          onClose={() => setDraft('')}
          onCommit={(work) => void send(job.key, work)}
        />
      ) : (
        <div className="tw-jobs">
          {shown.map((j) => (
            <button
              key={j.key}
              disabled={!open}
              aria-pressed={selected === j.key}
              onClick={() => {
                if (selected === j.key && !plan?.mistake && !err) void send('');
                else if (blueprint(j.key, v.round)) {
                  setDraft(j.key);
                  setError('');
                } else void send(j.key);
              }}
            >
              {j.part ? <PartIcon part={j.part} /> : '🚚'} {j.label}
              {other?.key === j.key ? ' · partner' : ''}
            </button>
          ))}
        </div>
      )}
      {!job && urgent.length > 0 && urgent.length < options.length && (
        <button className="tw-more" onClick={() => setAll(!all)}>
          {all ? 'Show order jobs' : 'All parts, storage & recycling'}
        </button>
      )}
      {!job && <small>Copy the blueprint to make or fit parts. Fill a bay, then ship.</small>}
    </div>
  );
}
export function FactoryPhone(props: GameViewProps) {
  const [lag, setLag] = useState(() => Number(sessionStorage.getItem('toy-lag')) || 0);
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
        snapshot!.view.phase === 'layout' ? (
          <Layout {...snapshot!} lag={lag} />
        ) : snapshot!.view.phase === 'break' ? (
          <Summary {...snapshot!} lag={lag} />
        ) : (
          <Controller key={props.view.match} {...snapshot!} lag={lag} />
        )
      ) : (
        <p>Receiving workshop…</p>
      )}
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
    </>
  );
}
