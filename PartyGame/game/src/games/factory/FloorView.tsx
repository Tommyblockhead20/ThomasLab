import { useEffect, useRef, useState } from 'react';
import type { FactoryView } from '../../../server/games/factory';
import { parts, recipes, price, type Part, type Product } from '../../../shared/factory/sim';

export function Toy({ kind }: { kind: Product }) {
  return (
    <svg
      className="tw-toy"
      viewBox="0 0 80 64"
      aria-hidden="true"
      stroke="#202e40"
      strokeWidth="3.2"
      strokeLinejoin="round"
    >
      {kind === 'rocket' ? (
        <g transform="rotate(32 40 32)">
          <path fill="#ec5836" d="M32 32L20 45V56L40 49L60 56V45L48 32Z" />
          <path fill="#fff3d6" d="M40 2Q23 15 31 49H49Q57 15 40 2Z" />
          <path fill="#ed533e" d="M40 2Q34 6 31 15H49Q46 6 40 2Z" />
          <circle cx="40" cy="27" r="6" fill="#40bfda" />
          <path fill="#ffb428" d="M35 50L40 61L45 50Z" />
        </g>
      ) : kind === 'plane' ? (
        <>
          <path fill="#e74734" d="M9 36V14H17L26 32Z" />
          <path fill="#ffbc30" d="M6 28L63 21V41L8 37Z" />
          <path fill="#30acca" d="M39 28L22 5H36L55 26L55 38L32 58H19L39 37Z" />
          <path strokeWidth="6" d="M68 13V49" />
          <circle fill="#ed4930" cx="68" cy="31" r="6" />
        </>
      ) : kind === 'boat' ? (
        <>
          <path fill="#ef6245" d="M28 26V7h12v19z" />
          <path fill="#ffbb39" d="M15 38V19h38l9 19z" />
          <path strokeWidth="6" d="M23 28h9m7 0h9" />
          <path fill="#43b8d3" d="M5 36h70L60 54H18z" />
          <path d="M16 43h47" stroke="white" />
        </>
      ) : (
        <>
          {kind === 'train' ? (
            <>
              <path fill="#18b79d" d="M9 46V9h30v37z" />
              <path fill="white" d="M17 17h14v15H17z" />
              <path fill="#ee6042" d="M5 6h38v7H5zM53 33V13h11v20z" />
              <rect x="39" y="25" width="32" height="20" rx="6" fill="#ffc33e" />
            </>
          ) : (
            <>
              <path d="M59 35L72 10H78" fill="none" strokeWidth="5" />
              <path fill="#f2573b" d="M6 19h57l-6 26H12z" />
              <rect x="4" y="16" width="61" height="8" rx="3" fill="#ffbe3d" />
            </>
          )}
          <rect x="8" y="40" width={kind === 'cart' ? 53 : 65} height="8" rx="3" fill="#dc563a" />
          {[20, kind === 'cart' ? 49 : 59].map((x) => (
            <g key={x}>
              <circle cx={x} cy="50" r="10" fill="#39465a" />
              <circle cx={x} cy="50" r="5" fill="#ffbf36" />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}
export function PartIcon({ part }: { part: Part }) {
  return (
    <svg
      className="tw-part"
      viewBox="0 0 34 28"
      aria-hidden="true"
      stroke="#242e41"
      strokeWidth="2.3"
      strokeLinejoin="round"
    >
      {part === 'body' ? (
        <rect x="2" y="7" width="30" height="14" rx="7" fill="#ffda8e" />
      ) : part === 'hull' ? (
        <path fill="#48bfda" d="M2 7H32L25 22H9Z" />
      ) : part === 'wing' ? (
        <path fill="#42bdd6" d="M2 18L14 6H20L32 18V23L17 15L2 23Z" />
      ) : part === 'fins' ? (
        <path fill="#ef5833" d="M2 24L14 4V24ZM19 24L31 4V24Z" />
      ) : part === 'prop' ? (
        <>
          <path strokeWidth="6" d="M7 4L27 24M7 24L27 4" />
          <circle fill="#ffbe35" cx="17" cy="14" r="5" />
        </>
      ) : part === 'wheels' ? (
        [10, 24].map((x) => (
          <g key={x}>
            <circle cx={x} cy="14" r="9" fill="#53657a" />
            <circle cx={x} cy="14" r="4.6" fill="#ffd142" />
          </g>
        ))
      ) : part === 'boiler' ? (
        <>
          <rect x="13" y="2" width="9" height="7" fill="#53657a" />
          <rect x="7" y="6" width="21" height="20" rx="5" fill="#f26342" />
          <path stroke="#ffce48" strokeWidth="3" d="M9 12h17M9 20h17" />
        </>
      ) : (
        <>
          <rect x="2" y="7" width="30" height="15" rx="3" fill="#e6994c" />
          <path d="M9 6v17M25 6v17" stroke="#ffdb62" strokeWidth="5" />
        </>
      )}
    </svg>
  );
}
type Props = {
  fallback: React.ReactNode;
  view: FactoryView;
  paused: boolean;
  stamp: number;
  names: Record<string, string>;
  time: string;
};
function Panel({ view: v, names, i }: { view: FactoryView; names: Record<string, string>; i: number }) {
  const f = v.floors[i];
  const last = useRef(f.score);
  const [gain, setGain] = useState(0);
  useEffect(() => {
    const diff = f.score - last.current;
    last.current = f.score;
    if (diff > 0) {
      setGain(diff);
      const t = setTimeout(() => setGain(0), 2700);
      return () => clearTimeout(t);
    }
  }, [f.score]);
  return (
    <section className={'tw-floor tw-team-' + i}>
      <div className="tw-crew">
        <b>{i ? '◆ Copper' : '● Mint'}</b>
        <div className="tw-people">
          {f.ids.map((id, n) => {
            const job = f.trips[id];
            return (
              <div key={id} className="tw-trip">
                <strong>
                  <em className={'tw-color-' + v.seats.indexOf(id)}>{v.seats.indexOf(id) + 1}</em>
                  {names[id]}
                </strong>
                <span>{job?.label ?? f.notes[id] ?? 'Standing by'}</span>
                {job && (
                  <span className="tw-sr">
                    {job.from} to {job.to}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <strong className="tw-score">{f.score}</strong>
      </div>
      <div className="tw-world">
        {['Saw', 'Lathe', 'Rack', 'Press'].map((m) => {
          const running = f.running.find((r) => parts[r.part].machine === m);
          const stock = m === 'Rack' ? f.rack : f.stock.filter((x) => parts[x].machine === m);
          return (
            <div
              key={m}
              className={'tw-sign tw-' + (m === 'Rack' ? 'stock' : m.toLowerCase()) + (running ? ' working' : '')}
            >
              {running ? parts[running.part].label + '…' : m}
              {stock.length > 0 ? ' ×' + stock.length : ''}
            </div>
          );
        })}
        <div className="tw-sign tw-dock">Ship</div>
        {[0, 1].map((n) => (
          <div key={n} className={'tw-sign tw-bench-' + n + (f.driver === n ? ' tw-fast' : '')}>
            {n ? 'B' : 'A'}
            {f.driver === n ? ' ⚡' : ''}
          </div>
        ))}
        {f.ids.map((id, n) => (
          <div key={id} className={'tw-tag tw-tag-' + n + ' tw-color-' + v.seats.indexOf(id)}>
            {v.seats.indexOf(id) + 1}
          </div>
        ))}
        {gain > 0 && <div className="tw-gain">Shipped +{gain}</div>}
      </div>
      <div className="tw-orders">
        {f.bays.map((b, n) => (
          <div
            key={n}
            style={{ order: f.swapped ? 1 - n : n }}
            className={'tw-order' + (b.ready !== null && b.ready <= v.slot ? ' ready' : '')}
          >
            <Toy kind={b.product} />
            <div>
              <b>
                {n ? 'B' : 'A'} · {recipes[b.product].label} <span>+{price(f, b.product)}</span>
              </b>
              {b.ready !== null ? (
                <strong>
                  {Object.values(f.trips).some((j) => j.to === 'Dock' && j.bay === n)
                    ? 'Shipping…'
                    : b.ready <= v.slot
                      ? 'Ready to ship'
                      : 'Assembling…'}
                </strong>
              ) : (
                <div className="tw-needs">
                  {recipes[b.product].needs.map((p) => (
                    <span key={p} className={b.loaded.includes(p) ? 'done' : ''}>
                      <PartIcon part={p} />
                      {b.loaded.includes(p) ? '✓' : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
export function FloorView({ view, paused, stamp, names, time, fallback }: Props) {
  const shell = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const live = useRef({ view, paused, at: performance.now(), stamp });
  if (live.current.stamp !== stamp || live.current.paused !== paused)
    live.current = { view, paused, at: performance.now(), stamp };
  useEffect(() => {
    if (failed) return;
    let gone = false,
      dispose: (() => void) | undefined;
    import('./scene')
      .then(({ startScene }) => {
        if (gone) return;
        dispose = startScene(
          canvas.current!,
          Array.from(shell.current!.querySelectorAll<HTMLElement>('.tw-world')),
          () => live.current,
          () => setFailed(true),
        );
      })
      .catch((e) => {
        console.warn('Workshop renderer unavailable', e);
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      dispose?.();
    };
  }, [failed]);
  if (failed) return fallback;
  return (
    <div ref={shell} className={'tw tw-theatre' + (failed ? ' schematic' : '')}>
      <div className="tw-marquee">
        {view.days ? 'Day' : 'Match'} {view.round} / {view.count} <b>{time}</b>
        <span>
          {view.floors[0].featured ? recipes[view.floors[0].featured].label + ' bonus +1' : 'Make • Fit • Ship'}
        </span>
      </div>
      {!failed && <canvas aria-label="Two toy workshops" ref={canvas} />}
      {view.floors.map((_, i) => (
        <Panel key={i} view={view} names={names} i={i} />
      ))}
    </div>
  );
}
