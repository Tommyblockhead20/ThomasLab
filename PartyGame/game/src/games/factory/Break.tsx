// Between shifts on the TV: how each crew did, then either the series or the overnight upgrade.
import type { FactoryView } from '../../../server/games/factory';
import { featuredToy, lateFee, machinesFor, perkInfo, recipes, sets, type Floor, type Product } from '../../../shared/factory/sim';
import type { PlayerInfo } from '../../../shared/types';
import { Character } from '../../ui/character';
import { useEffect, useState } from 'react';
import { CountUp } from '../../ui/fx';
import { MachineIcon, Toy } from './FloorView';
import { PerkIcon } from './Items';
import { PerkCards } from './Layout';
import './break.css';

/** Counts up from zero as the card lands. */
function Rise({ to }: { to: number }) {
  const [n, set] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => set(to), 450);
    return () => clearTimeout(t);
  }, [to]);
  return <CountUp value={n} ms={1400} />;
}
export const crewName = (n: number) => (n ? '◆ Copper' : '● Mint');

/** What tomorrow adds to the workshop. */
export function Tomorrow({ v, compact }: { v: FactoryView; compact?: boolean }) {
  if (v.tomorrow === undefined) return null;
  const now = v.floors[0].set;
  const toys = sets[v.tomorrow].toys.filter((t) => !sets[now].toys.includes(t));
  const tools = machinesFor(v.tomorrow).filter((m) => !(machinesFor(now) as string[]).includes(m));
  const star = featuredToy(v.tomorrow);
  return (
    <div className={`tb-tomorrow${compact ? ' compact' : ''}`}>
      <b>Tomorrow: {sets[v.tomorrow].name}</b>
      {tools.map((m) => (
        <span key={m}><MachineIcon machine={m} /> New: {m}</span>
      ))}
      {toys.length > 0 && <span className="tb-new">{toys.map((t) => <Toy key={t} kind={t} />)} {toys.length} new {toys.length === 1 ? 'toy' : 'toys'}</span>}
      <span><Toy kind={star} /> {recipes[star].label} pays +1</span>
    </div>
  );
}

function CrewCard({ v, f, n, who, name, best }: { v: FactoryView; f: Floor; n: number; who: (id: string) => PlayerInfo | undefined; name: (id: string) => string; best: boolean }) {
  const shift = v.shift[n];
  const sold = new Map<Product, number>();
  for (const s of f.shipped) sold.set(s.product, (sold.get(s.product) ?? 0) + 1);
  const by = f.ids.map((id) => ({ id, n: f.shipped.filter((s) => s.by === id).length })).sort((a, b) => b.n - a.n);
  const late = shift?.missed ?? 0;
  return (
    <article className={`tb-crew crew${n}${best ? ' best' : ''}`}>
      <header>
        <b>{crewName(n)}</b>
        {best && <em>Best shift</em>}
      </header>
      <div className="tb-people">
        {f.ids.map((id) => (
          <div key={id}>
            {who(id) ? <Character p={who(id)} size={v.days && v.tomorrow !== undefined ? 74 : 118} mood={best ? 'cheer' : 'idle'} /> : <span className="tb-relief">🤖</span>}
            <small>{name(id)}</small>
          </div>
        ))}
      </div>
      <div className="tb-money">
        <strong><Rise to={shift?.gained ?? f.score} /></strong>
        <small>revenue this shift{v.days && v.round > 1 ? ` · ${f.score} in total` : ''}</small>
      </div>
      <div className="tb-sold">
        {[...sold].map(([toy, k], i) => (
          <span key={toy} style={{ animationDelay: `${0.5 + i * 0.12}s` }}><Toy kind={toy} />{k > 1 && <b>×{k}</b>}</span>
        ))}
        {!sold.size && <small>Nothing shipped this time</small>}
      </div>
      <footer>
        <span>{f.shipped.length} shipped</span>
        <span className={late ? 'bad' : 'good'}>{late ? `${late} late, −${late * lateFee}` : 'None late'}</span>
        {by[0]?.n > 0 && <span>Most deliveries: {name(by[0].id)}{by[1]?.n === by[0].n ? ' (tied)' : ''}</span>}
      </footer>
    </article>
  );
}

export function BreakScreen({ v, players, time }: { v: FactoryView; players: PlayerInfo[]; time: string }) {
  const who = (id: string) => players.find((p) => p.id === id);
  const name = (id: string) => who(id)?.name ?? 'Relief bot';
  const gained = v.floors.map((f, n) => v.shift[n]?.gained ?? f.score);
  const top = Math.max(...gained);
  const tie = gained.filter((g) => g === top).length > 1;
  const more = v.round < v.count;
  const series = v.floors.flatMap((f) => f.ids).filter(who).sort((a, b) => (v.points[b] ?? 0) - (v.points[a] ?? 0));
  const most = Math.max(1, ...series.map((id) => v.points[id] ?? 0));
  return (
    <section className={`tw tb${v.tomorrow !== undefined && v.days ? ' tb-night' : ''}`}>
      <div className="tb-head">
        <small>{v.days ? 'Day' : 'Match'} {v.round} of {v.count}</small>
        <h1>{v.days && more ? 'Closing time!' : 'Shift complete!'}</h1>
        {v.days && more && <span className="tb-clock">{time}</span>}
      </div>
      <div className="tb-crews">
        {v.floors.map((f, n) => (
          <div key={f.ids[0]}>
            <CrewCard v={v} f={f} n={n} who={who} name={name} best={!tie && gained[n] === top} />
            {v.days && more && <PerkCards v={v} f={f} n={n} host />}
          </div>
        ))}
      </div>
      {v.days && more ? (
        <>
          <Tomorrow v={v} />
          <p className="tb-note">Vote for an upgrade and rearrange your workshop on your phone.{v.ready.length > 0 && ` ${v.ready.length} of ${v.readyNeed} ready.`}</p>
        </>
      ) : (
        !v.days && (
          <div className="tb-series">
            <h3>Series points</h3>
            {series.map((id, i) => (
              <div key={id} style={{ animationDelay: `${0.8 + i * 0.08}s` }}>
                <span>{name(id)}</span>
                <i><b style={{ width: `${((v.points[id] ?? 0) / most) * 100}%`, background: who(id)?.color }} /></i>
                <strong>{v.points[id] ?? 0}</strong>
              </div>
            ))}
            {v.nextTeams.length > 0 && <p className="tb-note">Next: {v.nextTeams.map((ids) => ids.map(name).join(' + ')).join('  vs  ')}</p>}
          </div>
        )
      )}
    </section>
  );
}

/** The opening seconds of a new day: what each crew voted in. */
export function DayCard({ v }: { v: FactoryView }) {
  return (
    <div className="tb-day" role="status">
      <h1>Day {v.round}</h1>
      <div>
        {v.floors.map((f, n) => {
          const got = v.perkChosen[n];
          return got ? (
            <p key={n} className={`crew${n}`}>
              <small>{crewName(n)}</small>
              <PerkIcon perk={got.key} />
              <b>{perkInfo(got.key).title}</b>
              <span>{perkInfo(got.key).text}</span>
              {got.tie && <small>Won a tie-break</small>}
            </p>
          ) : null;
        })}
      </div>
    </div>
  );
}
