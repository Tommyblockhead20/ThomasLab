import { useEffect, useRef, useState } from 'react';
import type { FactoryView } from '../../../server/games/factory';
import { crewLabel } from '../../../shared/factory/crews';
import { Owned, Shop, lateText } from './Shop';
import {
  alone,
  parts,
  recipes,
  payout,
  patience,
  sets,
  machinesFor,
  name,
  itemLabel,
  lateFee,
  type Machine,
  type Part,
  type Product,
} from '../../../shared/factory/sim';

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
      {kind === 'sled' ? (
        <>
          <path d="M8 23H62V32H8Z" fill="#ee5836" />
          <path d="M18 33V45M53 33V45M5 46H61Q75 46 72 32" strokeWidth="6" fill="none" />
        </>
      ) : kind === 'crane' ? (
        <>
          <path d="M5 44H64V32H32V21H11Z" fill="#ffc242" />
          <path d="M23 30L62 6" strokeWidth="9" />
          <path d="M62 6V25Q72 35 75 24" fill="none" />
          {[17, 52].map((x) => (
            <g key={x}>
              <circle cx={x} cy="49" r="9" fill="#39465a" />
              <circle cx={x} cy="49" r="4" fill="#ffbf36" />
            </g>
          ))}
        </>
      ) : kind === 'heli' ? (
        <>
          <path d="M14 9H70M44 10V21M25 52H68M37 43V52M56 43V52" strokeWidth="5" />
          <path d="M5 16L15 25H32Q62 10 71 37Q71 47 35 43L8 32Z" fill="#ef5538" />
          <path d="M7 11V29" strokeWidth="4" strokeLinecap="round" />
          <path d="M49 22V35H69Q65 23 49 22" fill="#7de4f9" />
        </>
      ) : kind === 'rod' ? (
        <>
          <path d="M8 56L55 7" stroke="#a86431" strokeWidth="8" />
          <circle cx="26" cy="45" r="9" fill="#fcba2e" />
          <path d="M55 6V42Q68 57 72 40L67 44" fill="none" strokeWidth="4" />
        </>
      ) : kind === 'rocket' ? (
        <g transform="rotate(32 40 32)">
          <path fill="#ec5836" d="M32 32L20 45V56L40 49L60 56V45L48 32Z" />
          <path fill="#fff3d6" d="M40 2Q23 15 31 49H49Q57 15 40 2Z" />
          <path fill="#ed533e" d="M40 2Q34 6 31 15H49Q46 6 40 2Z" />
          <circle cx="40" cy="27" r="6" fill="#40bfda" />
          <path fill="#ffb428" d="M35 50L40 61L45 50Z" />
        </g>
      ) : kind === 'plane' ? (
        <>
          <path fill="#42bdd6" d="M33 29L17 12H29L47 27Z" />
          <path fill="#ffbc30" d="M7 36Q30 23 56 25Q67 27 67 34Q67 42 53 43H22Z" />
          <path fill="#e74734" d="M7 36L3 15H14L23 31Z" />
          <path fill="#7de4f9" d="M39 26Q47 15 56 25Z" />
          <path fill="#30acca" d="M33 37L18 58H33L53 37Z" />
          <path strokeWidth="5" strokeLinecap="round" d="M71 17V51" />
          <circle fill="#ed4930" cx="70" cy="34" r="5" />
        </>
      ) : kind === 'boat' ? (
        <>
          <path fill="#ef6245" d="M28 26V7h12v19z" />
          <path fill="#ffbb39" d="M15 38V19h38l9 19z" />
          <path strokeWidth="6" d="M23 28h9m7 0h9" />
          <path fill="#43b8d3" d="M5 36h70L60 54H18z" />
          <path d="M16 43h47" stroke="white" />
        </>
      ) : kind === 'racer' ? (
        <>
          <path fill="#e74734" d="M4 45V32L22 28L30 17H46L52 29L76 36V45Z" />
          <path fill="#7de4f9" d="M29 28L35 20H44L48 28Z" />
          <path fill="#ffbc30" d="M2 20H16V26H2ZM8 26H12V32H8Z" />
          {[20, 60].map((x) => (
            <g key={x}>
              <circle cx={x} cy="47" r="10" fill="#39465a" />
              <circle cx={x} cy="47" r="4.5" fill="#ffbf36" />
            </g>
          ))}
        </>
      ) : kind === 'turtle' ? (
        <>
          <path fill="#8fcf6a" d="M58 34Q60 20 71 22Q79 25 75 35Q70 42 58 42Z" />
          <circle cx="70" cy="29" r="1.6" fill="#202e40" />
          <path fill="#3f9b63" d="M8 42Q10 12 36 12Q62 12 62 42Z" />
          <path d="M24 20L18 38M36 14V40M48 20L54 38" stroke="#a6e07c" />
          {[20, 50].map((x) => (
            <g key={x}>
              <circle cx={x} cy="48" r="9" fill="#39465a" />
              <circle cx={x} cy="48" r="4" fill="#ffbf36" />
            </g>
          ))}
        </>
      ) : kind === 'glider' ? (
        <>
          <path fill="#42bdd6" d="M34 34L2 14H16L52 28Z" />
          <path fill="#fff3d6" d="M6 40Q30 24 62 28Q76 31 76 37Q74 44 56 44H20Z" />
          <path fill="#7de4f9" d="M50 29Q60 20 69 31Z" />
          <path fill="#30acca" d="M36 40L22 60H36L56 40Z" />
          <path fill="#ed533e" d="M6 40L2 24H12L20 34Z" />
        </>
      ) : kind === 'sailboat' ? (
        <>
          <path d="M38 5V44" strokeWidth="5" />
          <path fill="#f07f8b" d="M43 6L70 38H43Z" />
          <path fill="#fff3d6" d="M33 14V38H12Z" />
          <path fill="#43b8d3" d="M6 43H75L62 59H19Z" />
        </>
      ) : kind === 'parade' ? (
        <>
          <path fill="#f07f8b" d="M10 6H70V24L60 19L50 24L40 19L30 24L20 19L10 24Z" />
          <path d="M14 6V38M66 6V38" strokeWidth="4" />
          <path fill="#ffc33e" d="M5 34H75V47H5Z" />
          <path d="M12 40H68" stroke="#e74734" strokeDasharray="5 5" />
          {[20, 60].map((x) => (
            <g key={x}>
              <circle cx={x} cy="51" r="9" fill="#39465a" />
              <circle cx={x} cy="51" r="4" fill="#ffbf36" />
            </g>
          ))}
        </>
      ) : kind === 'windmill' ? (
        <>
          <path fill="#dea15e" d="M28 60L33 26H47L52 60Z" />
          <path fill="#e74734" d="M31 28Q40 14 49 28Z" />
          <path fill="#fff3d6" d="M40 26L34 2H46ZM40 26L64 20V32ZM40 26L46 50H34ZM40 26L16 32V20Z" />
          <circle cx="40" cy="26" r="5" fill="#ffbf36" />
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
      {part === 'skids' ? (
        <>
          <path d="M4 10H24L29 6M4 22H24L29 18" strokeWidth="7.4" strokeLinecap="round" fill="none" />
          <path d="M4 10H24L29 6M4 22H24L29 18" stroke="#c97b3c" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </>
      ) : part === 'tower' ? (
        <path d="M9 24L13 5H21L25 24Z" fill="#dea15e" />
      ) : part === 'blank' ? (
        <>
          <path d="M5 22L28 6" strokeWidth="8" strokeLinecap="round" />
          <path d="M5 22L28 6" stroke="#d19a50" strokeWidth="3.8" strokeLinecap="round" />
        </>
      ) : part === 'hub' ? (
        <path d="M14 2H20V11H31V17H20V26H14V17H3V11H14Z" fill="#ffcd5a" />
      ) : part === 'rotor' ? (
        <>
          <path d="M3 11H14V3H20V11H31V17H20V25H14V17H3Z" fill="#66c6d9" />
          <circle cx="17" cy="14" r="2" fill="#242e41" stroke="none" />
        </>
      ) : part === 'sail' || part === 'banner' ? (
        <path d={part === 'sail' ? 'M7 3L29 23H7Z' : 'M5 5H29V21L17 16L5 21Z'} fill="#f07f8b" />
      ) : part === 'canopy' || part === 'shell' ? (
        <>
          <path d="M4 22Q4 5 17 5Q30 5 30 22Z" fill={part === 'canopy' ? '#76dcff' : '#3f9b63'} />
          <path d={part === 'canopy' ? 'M9 17Q10 11 15 10' : 'M12 9L9 19M17 8V19M22 9L25 19'} fill="none" stroke={part === 'canopy' ? '#e6fbff' : '#a6e07c'} strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : part === 'rails' ? (
        <>
          <path strokeWidth="6" fill="none" strokeLinecap="round" d="M4 11H23Q29 11 29 5M4 24H23Q29 24 29 18" />
          <path strokeWidth="1.8" fill="none" strokeLinecap="round" stroke="#b9cbd6" d="M4 11H23Q29 11 29 5M4 24H23Q29 24 29 18" />
        </>
      ) : part === 'hook' ? (
        <>
          <path fill="none" strokeWidth="5.6" strokeLinecap="round" d="M11 4V17Q11 24 18 24Q25 24 25 16V12L21 15" />
          <path fill="none" strokeWidth="1.8" strokeLinecap="round" stroke="#b9cbd6" d="M11 4V17Q11 24 18 24Q25 24 25 16V12" />
        </>
      ) : part === 'body' ? (
        <rect x="2" y="7" width="30" height="14" rx="7" fill="#fff3d6" />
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
/** Small sign for the machine that makes a part, so an order card says where to go. */
export function MachineIcon({ machine }: { machine: Machine }) {
  return (
    <svg className="tw-machine-icon" viewBox="0 0 24 24" role="img" aria-label={machine} stroke="#eef6ff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <title>{machine}</title>
      {machine === 'Saw' ? (
        <>
          <path strokeWidth="1.6" d="M12 2L14.6 5.2L18.6 4.2L18.9 8.3L22.6 10.2L20.4 13.7L22.1 17.4L18.1 18.3L16.7 22.1L13 20.4L9.5 22.4L7.8 18.7L3.7 18.2L4.7 14.2L1.6 11.5L5 9.1L4.6 5L8.7 5.4Z" />
          <circle cx="12.2" cy="12.4" r="2.6" fill="#eef6ff" stroke="none" />
        </>
      ) : machine === 'Lathe' ? (
        <>
          <path d="M2.5 6v13M21.5 6v13" strokeWidth="2.6" />
          <path d="M5.5 8.5H8Q9.6 11.5 12 9H15Q16.6 11.5 18.5 8.5V15.5Q16.6 12.5 15 15H12Q9.6 12.5 8 15.5H5.5Z" fill="#eef6ff" strokeWidth="1" />
          <path d="M10 21L13.5 17.5" />
        </>
      ) : machine === 'Press' ? (
        <>
          <path d="M4 21h16M6 21V3h12v18" />
          <path d="M9 7h6v5H9zM12 12v3" />
          <path d="M8 18h8" strokeWidth="3" />
        </>
      ) : machine === 'Bender' ? (
        <>
          <path d="M4 20V11a7 7 0 0 1 14 0" strokeWidth="3" />
          <circle cx="11" cy="11" r="2.4" />
          <path d="M18 11l2-3M18 11l-3-1" />
        </>
      ) : machine === 'Molder' ? (
        <>
          <path d="M5 9h14l-2 11H7z" />
          <path d="M9 4h6v5H9z" />
          <path d="M12 13c-2 2-2 4 0 4s2-2 0-4z" fill="#eef6ff" />
        </>
      ) : (
        <>
          <path d="M3 20.5H21" />
          <path d="M4 20V8.5Q4 6 6.5 6H19.5V12H15.5V10.5H9.5V20Z" fill="#eef6ff" strokeWidth="1" />
          <path d="M17.5 12.5V18.5" strokeWidth="1.5" />
          <path d="M10.5 5V2.5H14V5" strokeWidth="1.6" />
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

  const last = useRef({ score: f.score, missed: f.missed, match: v.match });
  const [gain, setGain] = useState('');
  useEffect(() => {
    const previous = last.current;
    last.current = { score: f.score, missed: f.missed, match: v.match };
    const missed = f.missed - previous.missed;
    const diff = f.score - previous.score;
    if (previous.match !== v.match) {
      setGain('');
      return;
    }
    if (missed > 0 || diff > 0) {
      setGain(missed > 0 ? lateText(f, missed, lateFee) : 'Shipped +' + diff);
      const t = setTimeout(() => setGain(''), 2700);
      return () => clearTimeout(t);
    }
  }, [f.score, f.missed, v.match]);
  return (
    <section className={'tw-floor tw-team-' + i + (v.phase === 'break' ? ' tw-closed' : v.phase === 'layout' ? ' tw-arranging' : '')}>
      <div className="tw-crew">
        <b>{crewLabel(i)}</b>
        <div className="tw-people">
          {f.ids.map((id, n) => {
            const job = f.trips[id];
            return (
              <div key={id} className="tw-trip">
                <strong>
                  <em className={'tw-color-' + v.seats.indexOf(id)}>{v.seats.indexOf(id) + 1}</em>
                  {names[id] ?? 'Relief bot'}
                </strong>
                <span>
                  {v.phase === 'layout'
                    ? 'Design on phone'
                    : v.slot < 0 && v.decisions[i]?.winner === id
                      ? v.decisions[i]?.tie
                        ? 'Won tie-break'
                        : 'Layout chosen'
                      : (f.feedback[id] ?? job?.label ?? f.notes[id] ?? f.locations[id] ?? 'Standing by')}
                </span>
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
        {machinesFor(f.set).map((m) => {
          const running = f.running.find((r) => parts[r.part].machine === m);
          const stock = f.stock.filter((x) => parts[x].machine === m);
          return (
            <div key={m} className={'tw-sign tw-' + m.toLowerCase() + (running ? ' working' : '')}>
              {m}
              {running ? <PartIcon part={running.part} /> : stock.length ? <> ✓<PartIcon part={stock[0]} /></> : null}
            </div>
          );
        })}
        {[
          'Timber',
          'Metal',
          ...(machinesFor(f.set).includes('Lathe') ? ['Dowel'] : []),
          ...(machinesFor(f.set).includes('Molder') ? ['Plastic'] : []),
          ...(machinesFor(f.set).includes('Sewing') ? ['Fabric'] : []),
          'Dock',
          'Recycle',
        ].map((place) => (
          <div key={place} className={'tw-sign tw-sign-location tw-' + place.toLowerCase()}>
            {place}
          </div>
        ))}
        {f.bays.map((b, n) => (
          <div key={n} className={'tw-sign tw-sign-location tw-bench-' + n + (f.driver === n ? ' tw-fast' : '') + (b.ready !== null && b.ready > v.slot ? ' working' : '')}>
            {name(f, n)}
            {b.ready !== null && b.ready <= v.slot ? ' ✓' : null}
          </div>
        ))}
        {!alone(f) && [0, 1].map((n) =>
          (['in', 'out'] as const).map((end) => (
            <div key={end + n} className={'tw-sign tw-sign-location tw-belt-end tw-belt-' + end + '-' + n}>
              {end === 'in' ? 'In' : 'Out'}
            </div>
          )),
        )}
        {f.ids.map((id, n) => (
          <div key={id} className={'tw-tag tw-tag-' + n + ' tw-color-' + v.seats.indexOf(id)}>
            {v.seats.indexOf(id) + 1}
          </div>
        ))}
        {gain && <div className={'tw-gain' + (gain.startsWith('S') ? '' : ' bad')} key={gain + f.score}>{gain}</div>}
        {v.phase === 'shift' && <Owned f={f} />}
      </div>
      {v.phase === 'break' ? <Shop v={v} f={f} n={i} host /> : <div className="tw-orders">
        {!f.orders.length && <span>Waiting for orders</span>}
        {f.orders.map((t, i) => (
          <div key={t.ticket} className={'tw-order' + (!i ? ' tw-first' : '')}>
            <Toy kind={t.product} />
            <div>
              <b>
                {recipes[t.product].label}
                <span>
                  {!i ? '★ ' : ''}+{payout(f, i, v.slot)}
                </span>
              </b>
              <div className="tw-needs">
                {recipes[t.product].needs.map((p) => (
                  <span key={p}>
                    <PartIcon part={p} />
                    <span>{itemLabel(p)}</span>
                    <MachineIcon machine={parts[p].machine} />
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
                value={patience(t, v.slot)}
              />
            </div>
          </div>
        ))}
      </div>}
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
    <div ref={shell} className={'tw tw-theatre tw-n' + view.floors.length + ' phase-' + view.phase + (view.tour ? ' tour-' + view.tour.at : '')} style={{ '--sun': view.phase === 'shift' ? Math.max(0, Math.min(1, view.slot / view.limit)) : view.phase === 'break' ? 1 : 0.1 } as React.CSSProperties}>
      <div className="tw-marquee">
        <em>{view.tour ? 'How to play' : <>{view.days ? 'Day' : 'Match'} {view.round} / {view.count}</>}</em> <b>{view.tour ? view.tour.title : time}</b>
        <span>
          {view.tour
            ? <i className="tw-dots">{Array.from({ length: view.tour.steps }, (_, n) => <i key={n} className={n <= view.tour!.step ? 'on' : ''} />)}</i>
            : view.phase === 'break'
            ? 'Night shop'
            : view.phase === 'layout'
            ? sets[view.floors[0].set].name
            : view.floors[0].featured
              ? recipes[view.floors[0].featured].label + ' bonus +1'
              : '★ Oldest first +1'}
        </span>
      </div>
      {!failed && <canvas aria-label="The toy workshops" ref={canvas} />}
      {view.floors.map((_, i) => (
        <Panel key={i} view={view} names={names} i={i} />
      ))}
    </div>
  );
}
