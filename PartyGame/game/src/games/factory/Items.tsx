// Small pictures for the phone: anything a worker can carry, upgrade cards, and what each machine looks like at work.
import { parts, recipes, type Item, type Machine, type Part, type Product } from '../../../shared/factory/sim';
import { MachineIcon, PartIcon, Toy } from './FloorView';

/** A raw material as it comes off the shelf. */
function RawIcon({ raw }: { raw: string }) {
  return (
    <svg className="tw-raw" viewBox="0 0 34 28" aria-hidden="true" stroke="#242e41" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {raw === 'Timber' ? (
        <>
          <path d="M3 9L10 4H32L25 9Z" fill="#e2a868" />
          <path d="M3 9H25V22H3Z" fill="#c98645" />
          <path d="M25 9L32 4V17L25 22Z" fill="#a8672f" />
          <path d="M6 13H20M8 17H22" stroke="#9a5c28" />
        </>
      ) : raw === 'Dowel' ? (
        <>
          <path d="M6 23L24 5" stroke="#242e41" strokeWidth="10" />
          <path d="M6 23L24 5" stroke="#dfa565" strokeWidth="6.5" />
          <circle cx="26" cy="4.5" r="3.6" fill="#f3cd97" />
        </>
      ) : raw === 'Metal' ? (
        <>
          <path d="M8 6H28L32 13H4Z" fill="#dbe7ee" />
          <path d="M4 13H32V22H4Z" fill="#9fb4c2" />
          <path d="M8 17H18" stroke="#eef6ff" />
        </>
      ) : raw === 'Plastic' ? (
        <>
          <circle cx="10" cy="18" r="6" fill="#4cc9f0" />
          <circle cx="23" cy="19" r="6" fill="#ef6f8f" />
          <circle cx="17" cy="9" r="6" fill="#ffd166" />
        </>
      ) : (
        <>
          <rect x="3" y="7" width="22" height="15" rx="7" fill="#f07f8b" />
          <path d="M22 8H31V24L27 21L22 24Z" fill="#f7aab2" />
          <circle cx="9" cy="14.5" r="3" fill="#fff3dd" />
        </>
      )}
    </svg>
  );
}
export function ItemIcon({ item }: { item: Item }) {
  if (item in parts) return <PartIcon part={item as Part} />;
  if (item in recipes) return <Toy kind={item as Product} />;
  return <RawIcon raw={item} />;
}

/** Picture for an overnight upgrade card (keys are explained by perkInfo). */
export function PerkIcon({ perk }: { perk: string }) {
  const [kind, arg] = perk.split(':');
  if (kind === 'line') return <Toy kind={arg as Product} />;
  if (kind === 'turbo') return <MachineIcon machine={arg as Machine} />;
  return (
    <svg className="tw-raw" viewBox="0 0 34 28" aria-hidden="true" stroke="#242e41" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {kind === 'shoes' ? (
        <>
          <path d="M8 6H16L20 14L30 17V22H8Z" fill="#ef6245" />
          <path d="M8 22H30V25H8Z" fill="#fff6da" />
          <path d="M1 10H5M2 15H5" stroke="#ffd05a" />
        </>
      ) : kind === 'patience' ? (
        <>
          <circle cx="17" cy="15" r="11" fill="#fff6da" />
          <path d="M17 8V15L22 18" stroke="#ef6245" fill="none" strokeWidth="3" />
        </>
      ) : kind === 'wrap' ? (
        <>
          <path d="M5 11H29V25H5Z" fill="#74e1bf" />
          <path d="M3 7H31V12H3Z" fill="#a4f1da" />
          <path d="M17 7V25" stroke="#ef6245" strokeWidth="4" />
          <path d="M17 7Q9 -1 9 5Q10 7 17 7Q25 -1 25 5Q24 7 17 7" fill="#ef6245" />
        </>
      ) : (
        <>
          <path d="M2 5H32V12H2ZM2 17H32V24H2Z" fill="#31475e" />
          <path d="M8 8.5H20M17 5.5L21 8.5L17 11.5M8 20.5H20M17 17.5L21 20.5L17 23.5" stroke="#ffca52" fill="none" />
        </>
      )}
    </svg>
  );
}

/** A little machine doing its job, for the wait while a part is being made. `place` is a machine, or anything else for a belt. */
export function AtWork({ place, item }: { place: string; item: Item }) {
  return (
    <div className="tw-atwork" role="status">
      <svg viewBox="0 0 120 64" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
        <path d="M6 54H114V60H6Z" fill="#3a566c" />
        {place === 'Saw' ? (
          <>
            <path className="aw-feed" d="M20 40H100V54H20Z" fill="#d69a57" stroke="#7a4a20" strokeWidth="2" />
            <g className="aw-spin" style={{ transformOrigin: '60px 34px' }}>
              <path d="M60 14L64 19L71 17L72 24L79 26L77 33L82 38L76 42L76 49L69 49L65 55L60 50L55 55L51 49L44 49L44 42L38 38L43 33L41 26L48 24L49 17L56 19Z" fill="#dfe9ef" stroke="#4b6273" strokeWidth="2" />
              <circle cx="60" cy="34" r="5" fill="#ffc44a" />
            </g>
            <path d="M40 50H80V54H40Z" fill="#3a566c" />
          </>
        ) : place === 'Lathe' ? (
          <>
            <path d="M12 20H26V54H12ZM94 20H108V54H94Z" fill="#7f99ab" />
            <path d="M26 28H44Q52 38 60 28H94V44H60Q52 34 44 44H26Z" fill="#dfa565" stroke="#7a4a20" strokeWidth="2" />
            <path className="aw-stripes" d="M30 32H92M30 40H92" stroke="#9a5c28" strokeWidth="2" strokeDasharray="6 8" />
            <path className="aw-tool" d="M60 48V58" stroke="#ffc44a" strokeWidth="6" />
          </>
        ) : place === 'Bender' ? (
          <>
            <path d="M14 44H60" stroke="#a7bdce" strokeWidth="8" />
            <g className="aw-bend" style={{ transformOrigin: '60px 44px' }}><path d="M60 44H104" stroke="#ffc44a" strokeWidth="8" /></g>
            <circle cx="60" cy="44" r="9" fill="#d9f3ff" stroke="#4b6273" strokeWidth="2" />
          </>
        ) : place === 'Press' || place === 'Molder' ? (
          <>
            <path d="M26 6H94V14H26Z" fill="#7f99ab" />
            <path d="M44 46H76V54H44Z" fill={place === 'Press' ? '#c5d4de' : '#4cc9f0'} />
            <g className="aw-stamp">
              <path d="M54 8H66V28H54Z" fill="#a7bdce" />
              <path d="M40 24H80V36H40Z" fill="#ef6245" stroke="#8a2f1c" strokeWidth="2" />
            </g>
          </>
        ) : place === 'Sewing' ? (
          <>
            <path className="aw-feed" d="M20 46H100V54H20Z" fill="#f07f8b" />
            <path d="M30 14H86V26H46V54H30Z" fill="#74e1bf" stroke="#2c6d5b" strokeWidth="2" />
            <path className="aw-needle" d="M78 24V46" stroke="#eef6ff" strokeWidth="3" />
          </>
        ) : (
          <>
            <path d="M8 46H112V54H8Z" fill="#102234" stroke="#ffbe40" strokeWidth="2" />
            <path className="aw-stripes" d="M12 50H108" stroke="#ffca52" strokeWidth="3" strokeDasharray="6 8" />
            <path className="aw-arm" d="M36 8V32M36 32L28 40M36 32L44 40" stroke="#a7bdce" strokeWidth="5" fill="none" />
            <path className="aw-arm late" d="M84 8V32M84 32L76 40M84 32L92 40" stroke="#a7bdce" strokeWidth="5" fill="none" />
          </>
        )}
        {[0, 1, 2, 3].map((n) => (
          <circle key={n} className="aw-spark" style={{ animationDelay: `${n * -0.22}s`, '--dx': `${(n - 1.5) * 16}px` } as React.CSSProperties} cx="60" cy="44" r="2.6" fill="#ffe066" />
        ))}
      </svg>
      <span>
        <b>Working…</b>
        <small>
          <ItemIcon item={item} /> {parts[item as Part]?.label ?? recipes[item as Product]?.label}
        </small>
      </span>
    </div>
  );
}
