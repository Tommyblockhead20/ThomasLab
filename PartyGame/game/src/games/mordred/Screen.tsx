// Minions of Mordred presentation screen. Everybody can see who voted for what, though not whose votes were real.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ALIASES, CAMP, cap, ending, HOMECOMING, lineTime, QUESTS, SCOUTS, TRIP, type Split, type Spot } from '../../../shared/mordred-rules';
import type { PlayerInfo } from '../../../shared/types';
import { PlayerRow, plural, usePlayers } from '../../ui/common';
import type { GameViewProps } from '../index';
import { audience, farewell, gloat, Meeting, Portrait, Traitor, Unmasked } from './Locals';
import { helmetUri, knightUri, sealUri, treasureUri } from './art/knights';
import { paintAhead, QuestMap, type Marks } from './Map';
import { MINION } from './art/locals';
import { artUri, PLACE_ART } from './art/places';

const sides = (s: Split) => `${plural(s.good, 'true knight')}, ${plural(s.undercover + s.roamers, 'Minion')} in borrowed armor. Each quest, ${s.roamers} of the Minions slip away.`;
const MARK: Record<string, [sign: string, look: string]> = { x: ['✕', 'trap'], o: ['✓', 'safe'], '?': ['?', 'unknown'], '-': ['·', 'none'] };

function Knight({ a, name, leads }: { a: number; name?: string; leads?: boolean }) {
  return <span className="mm-knight" style={{ '--kc': ALIASES[a]?.color } as CSSProperties}><img src={helmetUri[a]} alt="" /><b>{name}</b>{leads && ' 👑'}</span>;
}

export function MordredScreen({ snap, view }: GameViewProps) {
  const get = usePlayers(snap), v = view ?? {}, inGame = snap.players.filter((p) => p.inGame);
  // The next map is painted while there is something else to look at.
  const next = v.next ? `${v.next.quest}:${v.next.rows}` : '';
  useEffect(() => { if (next) paintAhead(v.next.quest, v.next.rows); }, [next]);
  // When somebody has something to say, they get the screen to themselves first.
  const line: string | undefined = v.phase === 'talk' ? v.local?.line : undefined, [heard, setHeard] = useState('');
  useEffect(() => { if (!line) return; const t = setTimeout(() => setHeard(line), lineTime(v.local.lore) + lineTime(line)); return () => clearTimeout(t); }, [line]);
  // Hearts and votes wait for the party to get there.
  const trip = v.phase === 'arrive' ? `${v.no}-${v.map?.path?.length}` : '', [landed, setLanded] = useState('');
  useEffect(() => { if (!trip) return; const t = setTimeout(() => setLanded(trip), TRIP); return () => clearTimeout(t); }, [trip]);
  const walking = !!trip && landed !== trip;
  // First what they found, and then Arthur with it.
  const won = v.phase === 'questEnd' && v.won ? v.no : 0, [back, setBack] = useState(0);
  useEffect(() => { if (!won) return; const t = setTimeout(() => setBack(won), HOMECOMING); return () => clearTimeout(t); }, [won]);
  const meeting = !!line && heard !== line && !document.documentElement.classList.contains('calm');
  if (v.phase === 'intro')
    return (
      <div className="screen-center mm-title">
        <h1 className="screen-title mm-logo">Minions of Mordred</h1>
        {v.text && <Tour key={v.step} v={v} n={inGame.length} />}
        <div className="mm-steps" aria-hidden>{Array.from({ length: 6 }, (_, i) => <i key={i} className={i === v.step ? 'on' : ''} />)}</div>
      </div>
    );
  if (v.phase === 'roles')
    return (
      <div className="screen-center">
        <h1 className="screen-title">Check your phone in secret</h1>
        <p className="screen-sub">{sides(v.split)}</p>
        <div className="mm-cast">{(v.cast ?? []).map((c: any, i: number) => <figure key={c.id} style={{ animationDelay: `${i * 0.12}s` }}><img src={knightUri[c.alias]} alt="" /><figcaption>{get(c.id)?.name}<small>{ALIASES[c.alias].name}</small></figcaption></figure>)}</div>
        <PlayerRow players={inGame} done={v.done} />
      </div>
    );
  if (v.phase === 'finale')
    return (
      <div className="mm-end">
        <h1 className="screen-title mm-logo">{v.winner === 'good' ? 'Camelot stands' : 'Camelot falls'}</h1>
        {v.winner === 'good' ? audience(ending(v.outcomes, true), v.outcomes, 'wide') : gloat(ending(v.outcomes, false), v.outcomes[2] === false)}
        <div className="mm-unmask">
          {[false, true].map((evil) => (
            <section key={String(evil)} className={evil ? 'evil' : 'good'}>
              <h2>{evil ? 'Minions of Mordred' : 'True knights'}</h2>
              <div>{(v.cast ?? []).filter((c: any) => c.evil === evil).map((c: any, i: number) => <div key={c.id} className="mm-face" style={{ animationDelay: `${0.4 + i * 0.25}s` }}>{evil ? <Traitor alias={c.alias} delay={3 + i * 0.6} /> : <img className="mm-stand" src={knightUri[c.alias]} alt="" />}<b>{get(c.id)?.name}</b><small>{ALIASES[c.alias].name}</small></div>)}</div>
            </section>
          ))}
        </div>
      </div>
    );
  if (!v.map) return <div className="screen-center" />;

  // A big group's votes need the room, so who hasn't answered is a line of text instead of a row of faces.
  const crowd = inGame.length > 7, waiting = <Waiting players={inGame} done={v.done ?? []} brief={crowd} />;
  const quest = QUESTS[v.map.quest], at = (n: number): Spot | undefined => v.map.spots.find((s: Spot) => s.n === n), place = (n: number) => cap(quest.places[at(n)?.place ?? 0].name), who = (n: number) => at(n)?.who ?? '';
  const prize: number = v.prize ?? 0, leads = <p className="mm-leads">👑 <b>{get(v.leader)?.name}</b> leads, and breaks ties.</p>;
  let head: ReactNode = quest.title, side: ReactNode = null, over: ReactNode = null, marks: Marks = {};
  switch (v.phase) {
    case 'brief':
      head = `Quest ${v.no}: ${quest.title}`;
      over = farewell(quest, v.outcomes);
      side = waiting;
      break;
    case 'scout':
      head = 'Everyone, send out your scout';
      side = (
        <>
          {leads}
          <div className="mm-scouts">
            <h3>{v.out >= v.of ? 'Every scout is out' : `${v.out} of ${v.of} scouts are out`}</h3>
            {/* Never who is still busy: the last ones in are mostly roaming. */}
            {(v.record ?? []).map((r: any) => <div key={r.id} className="mm-row"><Knight a={r.alias} name={get(r.id)?.name} /><small>{SCOUTS[r.alias]}</small></div>)}
          </div>
        </>
      );
      break;
    case 'talk':
      head = meeting ? place(v.local.place) : 'Which way? Argue, then vote';
      if (meeting) over = <Meeting key={line} who={who(v.local.place)} lore={v.local.lore} line={line!} />;
      side = (
        <>
          {v.local && <div className="mm-local"><Portrait who={who(v.local.place)} /><p><b>{cap(who(v.local.place))}</b>{v.local.line}{v.local.more && <><br />🍻 {v.local.more.line}</>}</p></div>}
          {v.peeked?.length > 0 && <p className="mm-leads">👀 Somebody looked under {v.peeked.map((id: string) => `${get(id)?.name}’s`).join(' and ')} helmet.</p>}
          {leads}
          {v.says?.length > 0 && <ul className="mm-says">{v.says.map((s: any) => <li key={s.id}><b>{get(s.id)?.name}</b> “{place(s.place)}? {s.clear ? 'Clear.' : 'Trapped.'}”</li>)}</ul>}
          {waiting}
        </>
      );
      break;
    case 'tally':
      head = 'The votes are in';
      side = (
        <div className="mm-tally">
          {v.missing > 0 && <p className="mm-lost">🗳️ {v.missing === 1 ? 'One of these votes' : `${v.missing} of these votes`} went missing.</p>}
          {v.options.map((o: number) => {
            const fans = v.record.filter((r: any) => v.shown?.[r.id] === o);
            return (
              <div key={o} className={`mm-option ${v.chosen === o ? 'won' : ''}`}>
                <h3><img src={artUri(PLACE_ART[v.map.quest][at(o)?.place ?? 0], undefined, v.map.quest)} alt="" />{place(o)}<em>{fans.length}</em></h3>
                <div>{fans.map((r: any) => <Knight key={r.id} a={r.alias} name={get(r.id)?.name} leads={r.id === v.leader} />)}</div>
              </div>
            );
          })}
        </div>
      );
      break;
    case 'arrive':
      head = place(v.map.at);
      over = v.bye && !walking ? <Meeting key={v.bye.line} {...v.bye} /> : <div className={`mm-banner ${v.hit ? 'bad' : 'fine'}`}><h1>{v.hit ? 'It’s a trap!' : 'Safe'}</h1>{v.trapLine && <p>{v.trapLine}</p>}{v.hit && !v.lost && <p><b>One more and the quest is lost.</b></p>}</div>;
      break;
    case 'questEnd':
      head = quest.title;
      over = won && back === won ? audience(quest.thanks, v.outcomes) : v.won ? <div className="mm-won"><img src={treasureUri[prize]} alt="" /><h1>{quest.prize}</h1><p>is going home to Arthur!</p></div> : <div className="mm-won lost"><img src={sealUri} alt="" /><h1>Quest lost</h1></div>;
      for (const n of v.left ?? []) marks[n] = ['trap'];
      for (const c of v.posed ?? []) (marks[c.place] ??= []).push('mask');
      side = (
        <>
          <div className={`mm-result ${v.won ? 'fine' : 'bad'}`}><h2>{v.won ? 'Quest won' : 'Quest lost'}</h2><p>{v.won ? quest.win : quest.lose}</p></div>
          {v.posed?.length > 0 && (
            <div className="mm-masks">
              <h3>Not really locals</h3>
              <div>{[...v.posed].filter((c: any) => who(c.place)).sort((x: any, y: any) => Number(y.met) - Number(x.met)).slice(0, 4).map((c: any, i: number) => <Unmasked key={c.place} who={who(c.place)} delay={1.2 + i * 0.7} />)}</div>
            </div>
          )}
        </>
      );
      break;
  }
  return (
    <div className={`mm at-${v.phase} ${crowd ? 'crowd' : ''} ${meeting ? 'meeting' : ''}`}>
      <QuestMap m={v.map} marks={marks} home={v.phase === 'questEnd' && v.won} near={v.phase === 'arrive' || meeting ? v.map.at : v.phase === 'brief' ? CAMP : null} knights={(v.record ?? []).map((r: any) => r.alias)} prize={v.phase === 'questEnd' ? null : prize} />
      <header className="mm-head"><h1>{head}</h1><Hearts lives={v.map.lives} hits={v.map.hits.length - (walking && v.hit ? 1 : 0)} /><Prizes outcomes={v.outcomes} quests={v.quests} /></header>
      <div className="mm-over-map">{over}</div>
      <aside className={`mm-side ${meeting ? 'away' : ''}`}>{side}{!walking && v.phase !== 'scout' && !(crowd && v.phase === 'tally') && v.record?.some((r: any) => r.marks) && <Votes rows={v.record} name={(id) => get(id)?.name} />}</aside>
    </div>
  );
}

/** The rules, one picture at a time, while the narrator reads them. */
function Tour({ v, n }: { v: any; n: number }) {
  const s: Split = v.split, evil = s.undercover + s.roamers, knights = (k: number, from = 0) => Array.from({ length: k }, (_, i) => <img key={i} src={knightUri[(from + i) % ALIASES.length]} alt="" />);
  const place = (i: number) => artUri(PLACE_ART[0][i], undefined, 0), minion = (k: number) => Array.from({ length: k }, (_, i) => <span key={i} className="loc" dangerouslySetInnerHTML={{ __html: MINION }} />);
  const wrong = v.fog ? Math.round(1 / v.fog) : 0, looks = wrong || 4;
  const art = [
    <>{Array.from({ length: v.quests }, (_, i) => <img key={i} src={treasureUri[i]} alt="" />)}</>,
    <><figure className="good"><div>{knights(s.good)}</div><figcaption>{plural(s.good, 'true knight')}</figcaption></figure><figure className="evil"><div>{knights(evil, s.good)}</div><figcaption>{plural(evil, 'Minion')}</figcaption></figure></>,
    // One place, the same scout, and how often to believe it.
    <><img className="big" src={place(1)} alt="" /><div className="says">{Array.from({ length: looks }, (_, i) => <b key={i} className={wrong && i === looks - 1 ? 'bad' : 'fine'}>{wrong && i === looks - 1 ? '✕ wrong' : '✓ right'}</b>)}</div></>,
    <><span className="spot"><img className="big" src={place(2)} alt="" /><i>🕳️</i></span>{minion(s.roamers)}<span className="spot"><img className="big" src={place(3)} alt="" /><i>🎭</i></span></>,
    <><figure className="good"><div>{knights(n - s.roamers)}</div><figcaption>These votes count</figcaption></figure><figure className="evil"><div className="off">{knights(s.roamers, n - s.roamers)}</div><figcaption>These don’t</figcaption></figure></>,
    <><figure><div className="hearts">❤️❤️</div><figcaption>Quest 1</figcaption></figure><figure><div className="hearts">❤️</div><figcaption>Every quest after</figcaption></figure></>,
  ][v.step];
  return <><div className={`mm-tour t${v.step}`}>{art}</div><p className="mm-told">{v.text}</p></>;
}

function Waiting({ players, done, brief }: { players: PlayerInfo[]; done: string[]; brief: boolean }) {
  if (!brief) return <PlayerRow players={players} done={done} />;
  const left = players.filter((p) => p.connected && !done.includes(p.id));
  return <p className="mm-waiting">{!left.length ? 'Everyone’s in' : left.length <= 3 ? `Waiting for ${left.map((p) => p.name).join(' and ').replace(/ and (?=.* and )/, ', ')}` : `${players.length - left.length} of ${players.length} are in`}</p>;
}

/** How many more traps the party can take. */
function Hearts({ hits, lives }: { hits: number; lives: number }) {
  return <div className="mm-hearts" role="img" aria-label={`${hits} of ${lives} traps`}>{Array.from({ length: lives }, (_, i) => <span key={i} className={i >= lives - hits ? 'gone' : ''}>{i >= lives - hits ? '💔' : '❤️'}</span>)}</div>;
}

/** Every treasure in the game: home, waiting, or marked as Mordred's. */
function Prizes({ outcomes, quests }: { outcomes: boolean[]; quests: number }) {
  const won = outcomes.filter(Boolean).length;
  return (
    <div className="mm-prizes" role="img" aria-label={`${won} treasures home. Mordred has ${outcomes.length - won}.`}>
      {Array.from({ length: quests }, (_, i) => <span key={i} className={i >= outcomes.length ? (i === outcomes.length ? 'next' : '') : outcomes[i] ? 'got' : 'lost'}><img src={treasureUri[i]} alt="" />{outcomes[i] === false && <img className="seal" src={sealUri} alt="" />}</span>)}
    </div>
  );
}

/** How everybody has been voting. The one thing in the game that can't lie, though it doesn't always tell the whole story. */
function Votes({ rows, name }: { rows: { id: string; alias: number; marks: string }[]; name: (id: string) => string | undefined }) {
  return (
    <div className="mm-record">
      <h3>Votes this quest</h3>
      {rows.map((r) => <div key={r.id} className="mm-row"><Knight a={r.alias} name={name(r.id)} /><span>{[...r.marks].map((m, i) => <i key={i} className={MARK[m][1]}>{MARK[m][0]}</i>)}</span></div>)}
      <p><i className="trap">✕</i> trap <i className="safe">✓</i> safe{rows.some((r) => r.marks.includes('?')) && <> <i className="unknown">?</i> another way</>}</p>
    </div>
  );
}
