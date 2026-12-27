// Between shifts on the TV: how each crew did, then either the series or the overnight upgrade.
import type { FactoryView } from '../../../server/games/factory';
import { featuredToy, lateCost, machinesFor, perkInfo, recipes, sets, type Floor, type Product } from '../../../shared/factory/sim';
import { crewLabel } from '../../../shared/factory/crews';
import type { PlayerInfo } from '../../../shared/types';
import { Character } from '../../ui/character';
import { useEffect, useState } from 'react';
import { CountUp } from '../../ui/fx';
import { MachineIcon, Toy } from './FloorView';
import { PerkIcon } from './Items';

/** Counts up from zero as the card lands. */
function Rise({ to }: { to: number }) {
  const [n, set] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => set(to), 450);
    return () => clearTimeout(t);
  }, [to]);
  return <CountUp value={n} ms={1400} />;
}
export const crewName = crewLabel;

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

export function CrewCard({ v, f, n, who, name, best }: { v: FactoryView; f: Floor; n: number; who: (id: string) => PlayerInfo | undefined; name: (id: string) => string; best: boolean }) {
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
            {who(id) ? <Character p={who(id)} size={v.days && v.tomorrow !== undefined ? 92 : 118} mood={best ? 'cheer' : 'idle'} /> : <span className="tb-relief">🤖</span>}
            <small>{name(id)}</small>
          </div>
        ))}
      </div>
      <div className="tb-money">
        <strong><Rise to={shift?.gained ?? f.score} /></strong>
        {/* one coin for every few it made */}
        <span className="tb-coins" aria-hidden>{Array.from({ length: Math.min(14, Math.ceil((shift?.gained ?? f.score) / 4)) }, (_, i) => <i key={i} style={{ '--x': `${((i * 53) % 17) - 8}`, animationDelay: `${0.45 + i * 0.1}s` } as React.CSSProperties} />)}</span>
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
        <span className={late ? 'bad' : 'good'}>{late ? `${late} late${lateCost(f) ? `, −${late * lateCost(f)}` : ''}` : 'None late'}</span>
        {by[0]?.n > 0 && <span>Most deliveries: {name(by[0].id)}{by[1]?.n === by[0].n ? ' (tied)' : ''}</span>}
      </footer>
    </article>
  );
}

export function BreakScreen({ v, players }: { v: FactoryView; players: PlayerInfo[] }) {
  const who = (id: string) => players.find((p) => p.id === id);
  const name = (id: string) => who(id)?.name ?? 'Relief bot';
  const gained = v.floors.map((f, n) => v.shift[n]?.gained ?? f.score);
  const top = Math.max(...gained);
  const tie = gained.filter((g) => g === top).length > 1;
  const series = v.floors.flatMap((f) => f.ids).filter(who).sort((a, b) => (v.points[b] ?? 0) - (v.points[a] ?? 0));
  const most = Math.max(1, ...series.map((id) => v.points[id] ?? 0));
  return (
    <section className={'tw tb tb-n' + v.floors.length}>
      <div className="tb-head">
        <small>{v.days ? 'Day' : 'Match'} {v.round} of {v.count}</small>
        <h1>Shift complete!</h1>
      </div>
      <div className="tb-crews">
        {v.floors.map((f, n) => (
          <div key={f.ids[0]}>
            <CrewCard v={v} f={f} n={n} who={who} name={name} best={!tie && gained[n] === top} />
          </div>
        ))}
      </div>
      {!v.days && (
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
      )}
    </section>
  );
}

/** The first seconds of the night: how the day went, over the darkened workshops. */
export function Closing({ v, players }: { v: FactoryView; players: PlayerInfo[] }) {
  const who = (id: string) => players.find((p) => p.id === id), name = (id: string) => who(id)?.name ?? 'Relief bot';
  const gained = v.floors.map((f, n) => v.shift[n]?.gained ?? f.score), top = Math.max(...gained), tie = gained.filter((g) => g === top).length > 1;
  return (
    <section className={'tw tb tb-closing tb-n' + v.floors.length}>
      <div className="tb-head"><small>Day {v.round} of {v.count}</small><h1>Closing time!</h1></div>
      <div className="tb-crews">{v.floors.map((f, n) => <div key={f.ids[0]}><CrewCard v={v} f={f} n={n} who={who} name={name} best={!tie && gained[n] === top} /></div>)}</div>
    </section>
  );
}
/** The opening seconds of a new day: what each crew bought. */
export function DayCard({ v }: { v: FactoryView }) {
  return (
    <div className={'tb-day tb-n' + v.floors.length} role="status">
      <span className="tb-sun" aria-hidden />
      <h1>Day {v.round}</h1>
      {v.round === v.count && <h2>The last one!</h2>}
      <div>
        {v.floors.map((f, n) => (
          <section key={f.ids[0]} className={`crew${n}`}>
            <small>{crewName(n)}</small>
            {v.perkChosen[n].map((key, i) => <p key={key} style={{ animationDelay: `${0.5 + i * 0.2}s` }}><PerkIcon perk={key} /><b>{perkInfo(key).title}</b></p>)}
            {!v.perkChosen[n].length && <p><b>Saving up: {f.gears} gears</b></p>}
          </section>
        ))}
      </div>
    </div>
  );
}
