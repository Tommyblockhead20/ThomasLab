// Minions of Mordred phone controller. Heroes and Minions get the same screens, except that somebody roaming has more to do with a
// scout. The TV never says who is still busy with that, and everybody else can keep changing their mind meanwhile.
import { useState, type ReactNode } from 'react';
import type { Snapshot } from '../../../shared/types';
import { ALIASES, CAMP, cap, CARDS, FOLK, NOT_ROAMING, QUESTS, SCOUTS, trust, type CardId, type Spot } from '../../../shared/mordred-rules';
import { ChoiceList, ErrorText, LookAtTV, usePlayers, useSend, Waiting } from '../../ui/common';
import type { GameViewProps } from '../index';
import { artUri, CASTLE_ART, cloudUri, PLACE_ART } from './art/places';
import { Portrait } from './Locals';
import { knightUri } from './art/knights';

interface Bit { v: any; act: (type: string, data?: unknown) => Promise<boolean>; busy: boolean; error: string | null; snap: Snapshot }

const spotAt = (v: any, n: number): Spot | undefined => v.map.spots.find((s: Spot) => s.n === n);
/** What to call a place in a sentence. Somebody roaming gets a rough idea of the ones still in the fog. */
const nameAt = (v: any, n: number) => { const s = spotAt(v, n); return s?.place === undefined ? s?.called ?? 'the fog' : QUESTS[v.map.quest].places[s.place].name; };
const whoAt = (v: any, n: number) => spotAt(v, n)?.who ?? '';
const pictureOf = (v: any, n: number) => { const s = spotAt(v, n); return s?.place === undefined ? cloudUri[(v.map.quest + n * 5) % 3] : artUri(PLACE_ART[v.map.quest][s.place], undefined, v.map.quest); };
/** Hills and marshes, where scouts see better or worse. */
const LAND = { hill: '⛰️ ', marsh: '🌫️ ', none: '' };

export function MordredPhone({ snap, view }: GameViewProps) {
  const v = view ?? {}, { send, busy, error } = useSend();
  if (v.alias === undefined) return <LookAtTV />;
  const peek = <Peek v={v} snap={snap} />;
  switch (v.phase) {
    case 'roles':
      return (
        <div className="phone-task">
          <Role v={v} snap={snap} />
          {v.ready ? <p className="hint">Ready!</p> : <button className="btn" onClick={() => send('ready')} disabled={busy}>Got it</button>}
          <ErrorText error={error} />
        </div>
      );
    case 'brief':
      return (
        <div className="phone-task">
          <div className="secret mm-secret">
            <h3>{v.roaming ? '🦉 You’re roaming free' : v.evil ? '🎭 You’re undercover' : '🛡️ You’re riding out'}</h3>
            <Jobs v={v} />
            {v.evil && <Team v={v} snap={snap} />}
            {v.newCard && <p>A new secret card: <b>{CARDS[v.card as CardId].icon} {CARDS[v.card as CardId].name}</b>. {CARDS[v.card as CardId].what}</p>}
          </div>
          {v.ready ? <p className="hint">Ready!</p> : <button className="btn" onClick={() => send('ready')} disabled={busy}>Ride out</button>}
          <ErrorText error={error} />
        </div>
      );
    case 'scout':
      return <Scout key={`${v.no}-${v.map.step}`} v={v} act={send} busy={busy} error={error} snap={snap} />;
    case 'talk':
      return <Vote key={`${v.no}-${v.map.step}`} v={v} act={send} busy={busy} error={error} snap={snap} />;
    case 'arrive':
      return <LookAtTV sub={peek} />;
    case 'questEnd':
      return <LookAtTV text={v.won ? 'Quest won.' : 'Quest lost.'} sub={peek} />;
    case 'finale':
      return <LookAtTV text={(v.winner === 'evil') === v.evil ? 'Your side wins!' : 'Your side lost.'} />;
    default:
      return <LookAtTV sub={peek} />;
  }
}

/** What to do on this quest, a line a job. */
function Jobs({ v }: { v: any }) {
  const left: number = v.plot?.left ?? 0;
  const jobs: [string, string, string][] = v.roaming ? [
    ['🕳️', left === 1 ? 'Lay your trap' : `Lay ${left} traps`, `Walk up to two roads ahead of the party.${v.map.snares ? ` There ${v.map.snares === 1 ? 'is an old one' : `are ${v.map.snares} old ones`} on your map already.` : ''}`],
    ['🎭', 'Pose as a local', 'If the party stops there, you give the directions.'],
    ['🗣️', 'Drop hints', 'The Minions in the party can’t see your traps.'],
    ['🗳️', 'Vote for show', 'It’s on the TV, but it doesn’t count.'],
  ] : v.evil ? [
    ['🗳️', 'Vote for traps', 'Your vote counts.'],
    ['👂', 'Listen for hints', 'Only the ones roaming know where the traps are.'],
    ['🎭', 'Look noble', 'Say your scout saw whatever suits you.'],
  ] : [
    ['🔭', 'Send your scout', `${scoutOf(v)} looks at one way at every stop.`],
    ['🗳️', 'Vote for a safe way', 'Your vote counts.'],
    ['🤨', 'Watch the others', 'Who keeps voting for traps?'],
  ];
  return <ul className="mm-jobs">{jobs.map(([icon, what, how]) => <li key={what}><i>{icon}</i><span><b>{what}</b>{how}</span></li>)}</ul>;
}

/** Whatever they called theirs, or the one it came with. Nobody else ever sees it. */
const scoutOf = (v: any): string => v.scoutName || SCOUTS[v.alias];
/** Everybody has this one: a name for their own scout, good for one use. */
function NameScout({ v }: { v: any }) {
  const { send, busy, error } = useSend(), [open, setOpen] = useState(false), [name, setName] = useState('');
  if (!open) return <button className="mm-card" onClick={() => setOpen(true)}><b>🏷️ Name Your Scout</b><small>One use. Only you ever see it.</small></button>;
  return (
    <form className="mm-card on" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void send('scoutName', { name }); }}>
      <b>🏷️ {SCOUTS[v.alias]}’s new name</b>
      <input className="mm-scout-name" autoFocus value={name} maxLength={24} onChange={(e) => setName(e.target.value)} autoComplete="off" spellCheck={false} aria-label="Your scout’s new name" />
      <span className="mm-name-row"><button type="button" className="btn ghost small" onClick={() => setOpen(false)}>Not yet</button><button className="btn small" disabled={busy || !name.trim()}>Play it</button></span>
      <ErrorText error={error} />
    </form>
  );
}

function Role({ v, snap }: { v: any; snap: Snapshot }) {
  const card = v.card && !v.cardUsed ? CARDS[v.card as CardId] : null, k = ALIASES[v.alias];
  return (
    <div className="secret mm-secret">
      <h3>{v.evil ? '🐍 You’re a Minion of Mordred' : '🛡️ You’re a true knight'}</h3>
      <p>{v.evil ? 'The armor’s borrowed. Lead the party into traps, and look noble doing it.' : 'Bring Arthur’s treasures home. You don’t know who else is a true knight.'}</p>
      {v.evil && <Team v={v} snap={snap} />}
      <div className="mm-me"><img src={knightUri[v.alias]} alt="" /><p>You ride as <b>{k.name}</b>. Your scout is <b>{scoutOf(v)}</b>.</p></div>
      <Seen v={v} snap={snap} />
      {card && <p>Your secret card, good for one use: <b>{card.icon} {card.name}</b>. {card.what}</p>}
    </div>
  );
}
function Team({ v, snap }: { v: any; snap: Snapshot }) {
  const get = usePlayers(snap);
  return <ul className="mm-team">{v.team.map((t: any) => <li key={t.id}><b>{get(t.id)?.name}</b> is one of you{t.roaming ? ', roaming' : ''}</li>)}</ul>;
}
/** What a Loose Helmet has shown. */
function Seen({ v, snap }: { v: any; snap: Snapshot }) {
  const get = usePlayers(snap);
  return <>{(v.seen ?? []).map((s: any) => <p key={s.id}>👀 {get(s.id)?.name} is <b>{s.minion ? 'a Minion of Mordred' : 'a true knight'}</b>.</p>)}</>;
}
/** Everything secret, folded away so nobody reads it over a shoulder. */
function Peek({ v, snap }: { v: any; snap: Snapshot }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button className="btn ghost small" onClick={() => setOpen(true)}>Peek at my role</button>;
  return <span className="mm-peek" onClick={() => setOpen(false)}><Role v={v} snap={snap} /><small className="hint">Tap to hide</small></span>;
}

function Scout({ v, act, busy, error, snap }: Bit) {
  // Everybody gets the map. Most people tap one of the ways on and that's that; a roamer goes on to lay a trap, dress up as somebody, or both.
  const [place, setPlace] = useState<number | null>(null), [first, setFirst] = useState<string | null>(null), [who, setWho] = useState<number | null>(null), [about, setAbout] = useState<number | null>(null), [card, setCard] = useState(false);
  const sent: number | null = v.sent, sharp = v.card === 'sharp' && !v.cardUsed && !v.roaming, tale: number[] = v.costumes.find((c: any) => c.place === who)?.about ?? [];
  const send = (data: object) => void act('scout', data).then((ok) => { if (ok) { setPlace(null); setFirst(null); setWho(null); setAbout(null); setCard(false); } });
  /** Costumes still in reach after whatever they do first. */
  const near: number[] = place === null ? [] : v.costumes.map((c: any) => c.place).filter((n: number) => (v.onward[place] ?? [place]).includes(n));
  const back = (undo: () => void) => <button className="btn ghost small" onClick={undo}>Back</button>;
  if (place === null)
    return (
      <div className="phone-task">
        <p className="phone-label">{sent !== null ? `${v.roaming ? 'You’re off to' : `${scoutOf(v)} is off to look at`} ${spotAt(v, sent)?.place === undefined ? 'somewhere ' : ''}${nameAt(v, sent)}` : v.behind ? 'The party went another way. Where to?' : v.roaming ? 'Where are you going?' : `Where should ${scoutOf(v)} look?`}</p>
        {sent !== null && !v.roaming && <p className="hint">{v.sure ? '🔍 They can’t be wrong this time.' : 'Tap another way to change your mind.'}</p>}
        <PhoneMap v={v} open={v.roaming && sent !== null ? [] : v.reach} busy={busy} onPick={(n) => (!v.roaming ? send({ place: n, deed: 'search', ...(card && { card: true }) }) : v.behind ? send({ place: n, deed: 'search' }) : setPlace(n))} />
        {sharp && <button className={`mm-card ${card ? 'on' : ''}`} onClick={() => (sent !== null ? send({ place: sent, deed: 'search', card: true }) : setCard(!card))} aria-pressed={card} disabled={busy}><b>{CARDS.sharp.icon} {CARDS.sharp.name}</b><small>{card ? 'Goes with your scout. Tap to take it back.' : CARDS.sharp.what}</small></button>}
        {v.canName && <NameScout v={v} />}
        {sent !== null && (!v.roaming || !v.map.options.includes(sent)) && whoAt(v, sent) && <div className={`mm-scene talk q${v.map.quest}`}><Portrait who={whoAt(v, sent)} talking /><p>{FOLK[whoAt(v, sent)].hi}</p></div>}
        <ErrorText error={error} />
        <Peek v={v} snap={snap} />
      </div>
    );
  if (who !== null && about !== null) {
    const pick = (o: string) => {
      const pose = { place: who, deed: 'pose', about, clear: o === 'c' };
      send(first ? { place, deed: first, also: pose } : pose);
    };
    return (
      <div className="phone-task">
        <div className={`mm-scene talk q${v.map.quest}`}><Portrait who={whoAt(v, who)} talking /><p>And I’ll tell them that way is…</p></div>
        <ChoiceList options={[{ value: 'c', label: 'Clear' }, { value: 't', label: 'Trapped' }]} onPick={pick} disabled={busy} />
        {back(() => setAbout(null))}
        <ErrorText error={error} />
      </div>
    );
  }
  if (who !== null)
    return (
      <div className="phone-task">
        <div className={`mm-scene talk q${v.map.quest}`}><Portrait who={whoAt(v, who)} talking /><p>If the party comes by, I’m {whoAt(v, who)}. Which way do I bring up?</p></div>
        <PhoneMap v={v} open={tale} from={who} busy={busy} onPick={setAbout} />
        {back(() => setWho(null))}
      </div>
    );
  if (first !== null)
    return (
      <div className="phone-task">
        <p className="phone-label">And who do you dress up as?</p>
        <div className="mm-folk">{near.map((n) => <button key={n} disabled={busy} onClick={() => setWho(n)}><Portrait who={whoAt(v, n)} /><b>{cap(whoAt(v, n).replace(/^the /, ''))}</b><small>{cap(nameAt(v, n).replace(/^the /, ''))}</small></button>)}</div>
        <button className="btn ghost" disabled={busy} onClick={() => send({ place, deed: first })}>Nobody today</button>
        {back(() => setFirst(null))}
        <ErrorText error={error} />
      </div>
    );
  const options: { value: string; label: ReactNode; sub?: ReactNode }[] = [], land = spotAt(v, place)?.land;
  if (v.trappable.includes(place)) options.push({ value: 'trap', label: 'Lay a trap', sub: v.plot.left === 1 ? 'Your last one this quest' : `You have ${v.plot.left}` });
  options.push({ value: 'search', label: 'Just look around' });
  if (!v.pairs && v.costumes.some((c: any) => c.place === place)) options.push({ value: 'pose', label: `Pose as ${whoAt(v, place)}` });
  const pick = (o: string) => (o === 'pose' ? setWho(place) : v.pairs && near.length ? setFirst(o) : send({ place, deed: o }));
  return (
    <div className="phone-task">
      <p className="phone-label">{land && LAND[land]}{cap(nameAt(v, place))}</p>
      <div className={`mm-scene q${v.map.quest}`}><img src={pictureOf(v, place)} alt="" /></div>
      <ChoiceList options={options} onPick={pick} disabled={busy} />
      {back(() => setPlace(null))}
      <ErrorText error={error} />
    </div>
  );
}

/** The same map as the TV, standing up: camp at the bottom, and only `open` can be tapped. Somebody roaming gets all of it, side paths too. */
function PhoneMap({ v, open, from, onPick, busy }: { v: any; open: number[]; /** Show the ways on from here instead of from the party. */ from?: number; onPick: (n: number) => void; busy: boolean }) {
  const m = v.map, rows: number[] = m.rows, wide = Math.max(...rows), tall = rows.length, gap = 100 / wide;
  const px = (s: Spot | undefined) => 50 + (s ? s.lane * gap : 0), py = (s: Spot | undefined) => (s ? 91 - (s.layer * 82) / tall : 95);
  const line = ([a, b]: number[], kind: string) => {
    const p = spotAt(v, a), q = spotAt(v, b), far = (q?.layer ?? 0) - (p?.layer ?? 0) > 1, out = far ? ((p?.lane ?? 0) + (q?.lane ?? 0) > 0 ? 104 : -4) : null;
    return <path key={`${kind}${a}-${b}`} className={kind} d={`M${px(p)} ${py(p)}${out === null ? 'L' : `Q${out} ${(py(p) + py(q)) / 2} `}${px(q)} ${py(q)}`} />;
  };
  const hot = (a: number, b: number) => a === (from ?? m.at) && (from === undefined ? m.options : open).includes(b);
  return (
    <div className={`mm-pmap q${m.quest} wide${wide}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>{(m.side ?? []).map((r: number[]) => line(r, 'side'))}{m.roads.map((r: number[]) => line(r, hot(r[0], r[1]) ? 'hot' : 'road'))}</svg>
      <img className="mm-pcamp" style={{ left: '50%', top: '95%' }} src={artUri(CASTLE_ART, undefined, m.quest)} alt="" />
      {m.spots.map((s: Spot) => {
        const here = m.at === s.n, mine = v.roaming ? `${v.plot.traps.includes(s.n) ? '🕳️' : ''}${v.plot.posers.some((q: any) => q.place === s.n) ? '🎭' : ''}${v.pos === s.n && !here ? '🦉' : ''}` : v.sent === s.n ? '👀' : '';
        return (
          <button key={s.n} className={`mm-pplace ${here ? 'here' : ''} ${v.sent === s.n ? 'scout' : ''} ${s.kind}`} style={{ left: `${px(s)}%`, top: `${py(s)}%`, width: `${Math.min(31, gap * 1.02)}%` }} disabled={busy || !open.includes(s.n)} onClick={() => onPick(s.n)} aria-label={cap(nameAt(v, s.n))}>
            <img src={pictureOf(v, s.n)} alt="" />{(s.place !== undefined || s.land) && <b>{here && '🚩 '}{s.land && LAND[s.land]}{s.place !== undefined && ` ${cap(QUESTS[m.quest].places[s.place].name.replace(/^the /, ''))}`}</b>}{mine && <em>{mine}</em>}
          </button>
        );
      })}
    </div>
  );
}

function Vote({ v, act, busy, error, snap }: Bit) {
  const [open, setOpen] = useState(false), [play, setPlay] = useState(false), [first, setFirst] = useState<number | null>(null);
  const name = (n: number) => nameAt(v, n), state = (clear: boolean) => <b>{clear ? 'clear' : 'trapped'}</b>;
  const card = v.card && !v.cardUsed && CARDS[v.card as CardId].when !== 'scout' && !(v.card === 'round' && !v.round) && !(v.card === 'both' && v.map.options.length < 3) && !(v.roaming && NOT_ROAMING.includes(v.card)) ? CARDS[v.card as CardId] : null;
  const get = usePlayers(snap);
  if (v.voted !== null) return <div className="phone-task"><Waiting text={`You voted for ${name(v.voted)}.`} /><Peek v={v} snap={snap} /></div>;
  const options: number[] = v.map.options, second = first !== null, trapped = options.filter((n) => v.roaming && v.plot.traps.includes(n)), now = card?.when === 'talk';
  if (open && card) {
    const use = (data: object) => void act('card', data).then((ok) => ok && setOpen(false));
    return (
      <div className="phone-task">
        <p className="phone-label">{card.icon} {card.name}</p>
        <p className="hint">{card.what}</p>
        {card.id === 'raven' ? <ChoiceList options={options.map((n) => ({ value: String(n), label: cap(name(n)) }))} onPick={(o) => use({ place: Number(o) })} disabled={busy} />
          : card.id === 'round' ? <button className="btn" disabled={busy} onClick={() => use({})}>Buy {whoAt(v, v.map.at)} a drink</button>
          : <div className="mm-names">{v.names.map((x: any) => <button key={x.id} disabled={busy} onClick={() => use({ id: x.id })}><img src={knightUri[x.alias]} alt="" />{get(x.id)?.name}</button>)}</div>}
        <button className="btn ghost small" onClick={() => setOpen(false)}>Back</button>
        <ErrorText error={error} />
      </div>
    );
  }
  const pick = (to: number) => {
    if (play && card?.id === 'both' && !second) return setFirst(to);
    void act('vote', second ? { to: first, card: true, also: to } : play ? { to, card: true } : { to });
  };
  return (
    <div className="phone-task mm-vote">
      <div className="mm-news">
        {v.roaming ? (
          <>
            <p>{trapped.length ? <>{cap(trapped.map(name).join(' and '))}: <b>trapped</b>.{trapped.length > 1 && <> All hint at <b>{name(v.tip.push)}</b>.</>}</> : 'No traps on this stretch.'}</p>
            <p className="mm-tip">Try: “I had a look at {name(v.tip.place)}. {v.tip.clear ? 'All clear.' : 'It’s trapped.'}”</p>
          </>
        ) : v.reports.length ? (
          v.reports.map((r: any, i: number) => (
            r.deed === 'raven' ? <p key={i} className="heard"><Portrait who="the raven" /><span>{cap(name(r.place))} is {state(r.clear)}. The raven’s sure.</span></p> : <p key={i}>{scoutOf(v)} says {name(r.place)} is {state(r.clear)}.{!v.evil || !v.roaming ? <small className="mm-odds">{r.sure ? '🔍 Can’t be wrong this time' : `${LAND[spotAt(v, r.place)?.land ?? 'none']}${cap(trust(r.fog))}`}</small> : null}</p>
          ))
        ) : <p>{scoutOf(v)} has nothing to report.</p>}
        {v.evil && !v.roaming && v.tip && <p className="mm-tip">Try: “I had a look at {name(v.tip.place)}. {v.tip.clear ? 'All clear.' : 'It’s trapped.'}”</p>}
        <Seen v={v} snap={snap} />
      </div>
      <p className="phone-label">{second ? 'And the one the TV won’t show?' : play && card?.id === 'both' ? 'Which way should the TV show?' : 'Which way?'}</p>
      <ChoiceList options={options.filter((o) => o !== first).map((o) => ({ value: String(o), label: <><img src={pictureOf(v, o)} alt="" />{cap(name(o))}{spotAt(v, o)?.land && ` ${LAND[spotAt(v, o)!.land!].trim()}`}</> }))} onPick={(o) => pick(Number(o))} disabled={busy} />
      {second && <button className="btn ghost small" onClick={() => setFirst(null)}>Back</button>}
      {card && !second && <button className={`mm-card ${play ? 'on' : ''}`} onClick={() => (now ? setOpen(true) : setPlay(!play))} aria-pressed={play} disabled={v.locked}><b>{card.icon} {card.name}</b><small>{play ? 'Goes with your vote. Tap to take it back.' : card.what}</small></button>}
      {v.leading && <p className="hint">👑 You’re leading. If it’s a tie, your pick wins.</p>}
      {v.roaming && <p className="hint">You’re roaming, so this vote is only for show.</p>}
      <ErrorText error={error} />
      <Peek v={v} snap={snap} />
    </div>
  );
}
