// The night shop: one crew's gears and shelves. The TV shows it under the crew's dark workshop; phones buy from it.
import { useState } from 'react';
import type { FactoryView } from '../../../server/games/factory';
import { perkInfo, ownedPerks, hasPerk, type Floor } from '../../../shared/factory/sim';
import { SHELVES, type Shelf } from '../../../shared/factory/upgrades';
import { getNet } from '../../net';
import { PerkIcon } from './Items';

export function Gear() {
  return (
    <svg className="tw-gear" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 1h4l.6 3 2.3 1 2.6-1.7 2.8 2.8-1.7 2.6 1 2.3 3 .6v4l-3 .6-1 2.3 1.7 2.6-2.8 2.8-2.6-1.7-2.3 1-.6 3h-4l-.6-3-2.3-1-2.6 1.7-2.8-2.8 1.7-2.6-1-2.3-3-.6v-4l3-.6 1-2.3L1.7 5.9l2.8-2.8 2.6 1.7 2.3-1z" transform="scale(.92) translate(1 1)" fill="#ffc93c" stroke="#8a5a08" strokeWidth="1.3" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3.6" fill="#8a5a08" />
    </svg>
  );
}

export function Shop({ v, f, n, host, lag }: { v: FactoryView; f: Floor; n: number; host: boolean; lag?: number }) {
  const shop = v.shops[n], players = getNet().state.snap?.players;
  const [error, setError] = useState(''), [busy, setBusy] = useState('');
  if (!shop) return null;
  const had = ownedPerks(f).filter((k) => !shop.bought.some((b) => b.key === k));
  async function tap(key: string, on: boolean) {
    setError('');
    setBusy(key);
    try {
      if (lag) await new Promise((done) => setTimeout(done, lag));
      await getNet().act('factory:perk', { match: v.match, key, on });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }
  return (
    <div className="tw-shop">
      <div className="tw-purse">
        <b key={f.gears}><Gear />{f.gears}</b>
        {shop.wages.map((w) => <small key={w.why}>{w.why} +{w.gears}</small>)}
        {had.length > 0 && <span className="tw-had" title="Already yours">{had.map((k) => <PerkIcon key={k} perk={k} />)}</span>}
      </div>
      <div className="tw-shelves">
        {(Object.keys(SHELVES) as Shelf[]).map((shelf) => (
          <section key={shelf} className={`tw-shelf shelf-${shelf}`}>
            <h4>{SHELVES[shelf]}</h4>
            {shop.cards.filter((k) => perkInfo(k).shelf === shelf).map((key) => {
              const info = perkInfo(key), got = shop.bought.find((b) => b.key === key), buyer = got && players?.find((p) => p.id === got.by);
              const short = !got && info.cost > f.gears;
              return (
                <button key={key} disabled={host || short || busy === key} aria-pressed={!!got} className={short ? 'short' : ''} onClick={() => void tap(key, !got)}>
                  <PerkIcon perk={key} />
                  <b>{!got && f.line && key.startsWith('line:') ? 'Swap to ' + info.title : info.title}</b>
                  <span>{info.text}</span>
                  <i className="tw-cost">{info.cost}<Gear /></i>
                  {got && <em style={{ '--by': buyer?.color ?? '#ffd05a' } as React.CSSProperties}>{host ? 'Sold' : 'Tap to return'}</em>}
                </button>
              );
            })}
          </section>
        ))}
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
/** Small pictures of everything a crew owns, for the corner of its panel while it works. */
export const Owned = ({ f }: { f: Floor }) => (ownedPerks(f).length ? <div className="tw-owned">{ownedPerks(f).map((k) => <PerkIcon key={k} perk={k} />)}</div> : null);
export const lateText = (f: Floor, missed: number, fee: number) => (hasPerk(f, 'cover') ? 'Late, but covered' : 'Too late −' + missed * fee);
