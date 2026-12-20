import { useId, useRef, useState } from 'react';
import type { FactoryView } from '../../../server/games/factory';
import { direction, layoutKey, readLayout, type Layout } from '../../../shared/factory/sim';
import { getNet } from '../../net';
import './layout.css';

type Props = { v: FactoryView; names: Record<string, string>; time: string; lag?: number };
function MapView({ plan, expanded, copper }: { plan: Layout; expanded: boolean; copper: boolean }) {
  const grid = useId();
  const tint = copper ? '#ff9461' : '#57e4c5';
  const stations = [
    'Timber',
    'Saw',
    plan.rackLeft ? 'Rack' : 'Dowel',
    'Lathe',
    plan.rackLeft ? 'Dowel' : 'Rack',
    'Press',
    'Metal',
  ];
  const order = plan.swapped ? [1, 0] : [0, 1];
  return (
    <svg
      className="tw-map"
      viewBox="0 0 364 202"
      role="img"
      aria-label={`Rack by ${plan.rackLeft ? 'saw' : 'press'}, ${order.map((i, pos) => (pos ? 'Right' : 'Left') + (direction(plan, i) > 0 ? ' right' : ' left')).join(', ')}`}
    >
      <defs>
        <pattern id={grid} width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M0 26V0H26" fill="none" stroke="#486075" />
        </pattern>
      </defs>
      <rect x="2" y="2" width="360" height="198" rx="13" fill="#233c52" stroke={tint} strokeWidth="4" />
      <rect x="5" y="6" width="354" height="188" fill={'url(#' + grid + ')'} />
      {stations.map((s, n) => (
        <g key={s} transform={`translate(${29 + n * 51} 12)`}>
          <rect x="-23" width="46" height="52" rx="6" fill={s === 'Rack' ? tint : '#122739'} />
          {s === 'Saw' ? (
            <>
              <circle cy="17" r="11" fill="#adc6dc" stroke="#fffcde" strokeDasharray="3 3" strokeWidth="4" />
              <circle cy="17" r="4" fill="#ffc14b" />
            </>
          ) : s === 'Press' ? (
            <path d="M-15 6H15V12H4V19H11V24H-11V19H-4V12H-15ZM-15 27H15V31H-15Z" fill="#ffac50" />
          ) : s === 'Lathe' ? (
            <path d="M-16 7H-10V13H10V7H16V28H10V22H-10V28H-16Z" fill="#efb26c" />
          ) : s === 'Rack' ? (
            <path d="M-14 6V29M14 6V29M-13 13H13M-13 24H13" stroke="#183348" strokeWidth="4" />
          ) : (
            [0, 1, 2].map((j) => (
              <rect
                key={j}
                x="-14"
                y={6 + j * 8}
                width="28"
                height="6"
                rx={s === 'Dowel' ? 3 : 1}
                fill={s === 'Metal' ? '#b0c8de' : '#efa955'}
              />
            ))
          )}
          <text y="45" fill={s === 'Rack' ? '#122739' : '#fff6da'} fontSize="12">
            {s}
          </text>
        </g>
      ))}
      {expanded && (
        <g>
          <rect x="8" y="73" width="57" height="29" rx="6" fill="#122739" />
          <text x="36" y="92" fontSize="13" fill="#ffbe72">
            Bender
          </text>
        </g>
      )}
      {[2, 3].map((i) => (
        <g key={i} transform={`translate(${182 + (i === 2 ? -1 : 1) * (52 + plan.counterPos[i - 2] * 15)} 87)`}>
          <rect x="-32" y="-15" width="64" height="30" rx="5" fill="#ffca7e" />
          <text y="5" fill="#182f44" fontSize="13">
            Counter
          </text>
        </g>
      ))}
      <rect x="315" y="73" width="39" height="29" rx="6" fill="#122739" />
      <text x="334" y="94" fill="#c1ec70" fontSize="20">
        ♻
      </text>
      {order.map((i, pos) => (
        <g key={i} transform={`translate(${pos ? 281 : 83} 140)`}>
          <rect x="-73" y="-21" width="146" height="42" rx="6" fill="#102234" stroke="#ffbe40" strokeWidth="3" />
          {[-49, 49].map((x) => (
            <path
              key={x}
              transform={`translate(${x} 0) scale(${direction(plan, i)} 1)`}
              d="M-14 0H13M3 -10L14 0L3 10"
              stroke="#ffca52"
              strokeWidth="5"
              fill="none"
              strokeLinejoin="round"
            />
          ))}
          <rect x="-25" y="-27" width="50" height="54" rx="8" fill={tint} />
          <text y="9" fontSize="26" fill="#102234">
            {direction(plan, i) > 0 ? '→' : '←'}
          </text>
          {plan.driver === i && (
            <text x="21" y="-15" fontSize="20">
              ⚡
            </text>
          )}
          <text y="46" fill="#fff9e1" fontSize="15">
            {pos ? 'Right belt' : 'Left belt'}
          </text>
        </g>
      ))}
      <rect x="162" y="114" width="40" height="79" rx="5" fill="#112537" />
      <text x="182" y="137" fontSize="14" fill="#ffe8ae">
        Ship
      </text>
      <path d="M182 146V178M171 168L182 179L193 168" fill="none" stroke="#fff4cd" strokeWidth="5" />
    </svg>
  );
}

export function WorkshopSetup({ v, names, time, lag }: Props) {
  const voting = v.phase === 'vote',
    host = lag === undefined;
  const saved = voting ? v.vote : v.draft;
  const [pending, setPending] = useState<typeof saved>();
  const [error, setError] = useState('');
  const revision = useRef(0);
  const sending = pending && (saved?.revision ?? 0) < pending.revision;
  const key = (sending ? pending : saved)?.key;
  async function send(key: string) {
    const n = (revision.current = Math.max(revision.current, saved?.revision ?? 0) + 1);
    setPending({ revision: n, key });
    setError('');
    try {
      if (lag) await new Promise((done) => setTimeout(done, lag));
      await getNet().act(voting ? 'factory:vote' : 'factory:refit', { match: v.match, key, revision: n });
    } catch (e) {
      if (n === revision.current) {
        setPending(undefined);
        setError((e as Error).message);
      }
    }
  }
  return (
    <section className={'tw tw-design' + (host ? ' is-tv' : '')}>
      <header>
        <strong>{voting ? 'Choose a layout' : v.phase === 'break' ? 'Overnight refit' : 'Your workshop'}</strong>
        <b>{time}</b>
      </header>
      <div className="tw-design-crews">
        {v.floors.map((f, n) => {
          const copper = (v.crewIndex ?? n) === 1;
          const plan = readLayout(key ?? layoutKey(f));
          const expanded = f.set > 0 || v.phase === 'break' || (voting && v.days && f.driver !== null);
          const map = (p: Layout) => <MapView plan={p} expanded={expanded} copper={copper} />;
          const change = (patch: Partial<Layout>) => send(layoutKey({ ...plan, ...patch }));
          const options = v.ballots[n];
          return (
            <div key={f.ids[0]}>
              <strong style={{ color: copper ? '#ffab79' : '#74e1bf' }}>
                {copper ? '◆ Copper' : '● Mint'}
                {v.phase === 'break' ? ' · ' + f.score + ' revenue' : ''}
              </strong>
              {voting ? (
                <div className="tw-ballots">
                  {options.map((o) => (
                    <button
                      key={o.key}
                      disabled={host || options.length < 2}
                      aria-pressed={key === o.key}
                      onClick={() => send(o.key)}
                    >
                      <b>
                        {options.length < 2 ? 'Layout locked' : names[o.owner]} {key === o.key ? '✓' : ''}
                      </b>
                      {map(readLayout(o.key))}
                    </button>
                  ))}
                  {!options.length && map(f)}
                  {options.length < 2 && <small>Waiting for the other crew</small>}
                </div>
              ) : (
                <>
                  {map(plan)}
                  <div className="tw-edit">
                    <button onClick={() => change({ reversed: [!plan.reversed[0], !plan.reversed[1]] })}>
                      ⇄ Flip both
                    </button>
                    {[0, 1].map((i) => (
                      <button
                        key={'counter' + i}
                        onClick={() => {
                          const counterPos: [number, number] = [...plan.counterPos];
                          counterPos[i] = (counterPos[i] + 1) % 3;
                          change({ counterPos });
                        }}
                      >
                        ↔ {i ? 'Right' : 'Left'} counter
                      </button>
                    ))}
                    <button onClick={() => change({ rackLeft: !plan.rackLeft })}>⇄ Move rack</button>
                    {(plan.swapped ? [1, 0] : [0, 1]).map((i) => (
                      <button
                        key={i}
                        onClick={() => {
                          const reversed: [boolean, boolean] = [...plan.reversed];
                          reversed[i] = !reversed[i];
                          change({ reversed });
                        }}
                      >
                        ↻ Rotate {(i === 0) !== plan.swapped ? 'left' : 'right'}
                      </button>
                    ))}
                    {plan.driver !== null && (
                      <button onClick={() => change({ driver: 1 - plan.driver! })}>⚡ Move driver</button>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
      {!host && (
        <small role="status">
          {error ||
            (sending
              ? 'Saving…'
              : voting
                ? v.ballots[0].length > 1
                  ? key
                    ? 'Vote saved · tap to change'
                    : 'Tap your pick · ties are drawn at random'
                  : ''
                : 'Your crew votes if layouts differ.')}
        </small>
      )}
    </section>
  );
}
