// Chain of Custody presentation screen.
import { GAME_BY_ID } from '../../../shared/games';
import { Avatar, PlayerRow, Scoreboard, StandingsLine, usePlayers } from '../../ui/common';
import { DrawingView } from '../../ui/drawing';
import { LineupStage, Mugshot, PlayerLineup, useFound, useLineup3D } from '../../ui/LineupStage';
import type { GameViewProps } from '../index';
import { Folders } from './Folders';

const LOOK = { wall: '#43536b', stripe: '#e8d9a0', floor: '#262f3e' };
/** A suspect's details as the 3D models want them. */
const suspectOf = (s: any) => ({ name: s.name, wear: Object.fromEntries(s.attrs.map((a: any) => [a.kind, a.key])) });

const KIND: Record<string, string> = { draw: 'Draw', write: 'Describe' };

export function ChainScreen({ snap, view }: GameViewProps) {
  const get = usePlayers(snap);
  const inGame = snap.players.filter((p) => p.inGame);
  const v = view ?? {}, found = useFound(v.phase === 'accuseReveal'), named = useFound(v.phase === 'huntReveal');
  let body;
  switch (v.phase) {
    case 'intro':
      body = (
        <div className="screen-center">
          <h1 className="screen-title cc-logo">Chain of Custody</h1>
          {v.cases > 1 && <p className="cc-case">Case {v.caseNo} of {v.cases}</p>}
          <p className="cc-crime">{v.crime}</p>
          <ul className="cc-rules">
            {GAME_BY_ID.chain.rules.map((r) => (
              <li key={r}>{r.replace(/murderer/g, v.villain)}</li>
            ))}
            <li>{v.players} players tonight, {v.evilCount} of them on the evil team.</li>
          </ul>
          <ChainStrip kinds={v.kinds} />
        </div>
      );
      break;
    case 'roles':
      body = (
        <div className="screen-center">
          <h1 className="screen-title">Check your phone. Keep it secret.</h1>
          <PlayerRow players={inGame} done={v.done} />
        </div>
      );
      break;
    case 'link':
      body = (
        <div className="screen-center">
          <ChainStrip kinds={v.kinds} at={v.stage} />
          <h1 className="screen-title">
            {v.stage === 0 ? 'Draw your clue' : v.kind === 'draw' ? 'Draw what you were handed' : 'Describe the drawing'}
          </h1>
          <Folders players={inGame} done={v.done ?? []} stage={v.stage} writing={v.kind !== 'draw'} />
          <PlayerRow players={inGame} done={v.done} />
        </div>
      );
      break;
    case 'accuse':
    case 'accuseReveal':
      body = (
        <div className="cc-stage">
          <div className="cc-head">
            <span className="cc-chip">{v.phase === 'accuse' ? 'Silent accusation. No talking!' : !found ? 'The votes are in…' : v.goodWon ? 'Solved!' : 'Not enough good votes'}</span>
          </div>
          <Lineup suspects={v.suspects} culprit={v.phase === 'accuseReveal' ? v.culprit : null} counts={v.counts} />
          <h3 className="cc-sub">The evidence</h3>
          <div className="cc-evidence">
            {v.evidence.map((e: any) => (
              <div key={e.n} className="cc-ev">
                <span className="cc-num">#{e.n}</span>
                <Final link={e.final} />
              </div>
            ))}
          </div>
          {v.phase === 'accuse' && <PlayerRow players={inGame} done={v.done} />}
        </div>
      );
      break;
    case 'review': {
      const ch = v.chain;
      body = (
        <div className="cc-stage">
          <div className="cc-head">
            <span className="cc-chip">
              Chain {v.n} of {v.total}
            </span>
            <span className="hint">
              The {v.villain} was <b>{v.suspect.name}</b>.
            </span>
          </div>
          <div className="cc-chain">
            <div className="cc-link clue">
              <small>Original clue</small>
              <p>“{ch.clue}”</p>
              <Avatar p={get(ch.owner)} size="sm" />
            </div>
            {ch.links.map((l: any, i: number) => (
              <div key={i} className="cc-link" style={{ animationDelay: `${0.4 + i * 2.2}s` }}>
                <small>{KIND[l.kind]}</small>
                {l.missing ? <p className="cc-missing">(nothing)</p> : l.kind === 'draw' ? <DrawingView id={l.pad} replay /> : <p>“{l.text}”</p>}
                <Avatar p={get(l.by)} size="sm" />
              </div>
            ))}
          </div>
          <SuspectCard s={v.suspect} big />
        </div>
      );
      break;
    }
    case 'debate':
    case 'hunt':
      body = (
        <div className="cc-stage">
          <div className="cc-head">
            <span className="cc-chip">{v.phase === 'debate' ? 'Talk it out' : `Pick exactly ${v.evilCount}`}</span>
            <span className="hint">
              {v.phase === 'debate' && `${v.evilCount} evil player${v.evilCount === 1 ? '' : 's'}. `}The {v.villain} was {v.suspect.name}.
            </span>
          </div>
          <div className="cc-mini-chains">
            {v.chains.map((ch: any) => (
              <div key={ch.n} className="cc-mini">
                <span className="cc-num">#{ch.n}</span>
                <Avatar p={get(ch.owner)} size="sm" showName={false} />
                {ch.links.map((l: any, i: number) => (
                  <div key={i} className="cc-mini-link">
                    {l.missing ? <span className="cc-missing">—</span> : l.kind === 'draw' ? <DrawingView id={l.pad} /> : <span>“{l.text}”</span>}
                    <Avatar p={get(l.by)} size="sm" showName={false} />
                  </div>
                ))}
              </div>
            ))}
          </div>
          {v.phase === 'hunt' && <PlayerRow players={inGame} done={v.done} />}
        </div>
      );
      break;
    case 'huntReveal':
    case 'runoff': {
      const ranked = inGame.slice().sort((a, b) => (v.counts[b.id] ?? 0) - (v.counts[a.id] ?? 0));
      const max = Math.max(1, ...Object.values(v.counts as Record<string, number>));
      body = (
        <div className="cc-stage">
          <div className="cc-head">
            <span className="cc-chip">{v.phase === 'runoff' ? `Runoff: pick ${v.slots} of the tied players` : !named ? 'The votes are in…' : v.tied.length ? 'A tie!' : 'The accused'}</span>
          </div>
          <PlayerLineup look={LOOK} height="42vh" players={v.phase === 'runoff' ? inGame.filter((p) => v.tied.includes(p.id)) : inGame} guilty={v.phase === 'huntReveal' ? [...v.accused, ...v.tied] : []}
            label={(p) => <b>{v.phase === 'huntReveal' && !named ? '…' : v.counts[p.id] ? `${v.counts[p.id]} vote${v.counts[p.id] === 1 ? '' : 's'}` : '–'}</b>} flat={<div className="cc-bars">
            {ranked.map((p, i) => (
              <div key={p.id} style={{ '--at': `${(ranked.length - 1 - i) * 0.18}s` } as React.CSSProperties} className={`cc-bar ${v.accused.includes(p.id) ? 'accused' : ''} ${v.tied.includes(p.id) ? 'tied' : ''}`}>
                <Avatar p={p} size="sm" />
                <div className="bar">
                  <div className="bar-fill" style={{ width: `${((v.counts[p.id] ?? 0) / max) * 100}%` }}>
                    {v.counts[p.id] ?? 0}
                  </div>
                </div>
              </div>
            ))}
          </div>} />
          {v.phase === 'runoff' && <PlayerRow players={inGame} done={v.done} />}
        </div>
      );
      break;
    }
    case 'verdict':
      body = (
        <div className="screen-center">
          <h1 className={`screen-title cc-verdict ${v.winner}`}>{v.winner === 'good' ? 'Case closed!' : 'The evil team escapes!'}</h1>
          <p className="screen-sub">{v.how}</p>
          {v.cases > 1 && <p className="cc-case">{v.caseNo < v.cases ? `Case ${v.caseNo} of ${v.cases} done. New roles next!` : `Final case (${v.caseNo} of ${v.cases})`}</p>}
          <PlayerLineup look={{ ...LOOK, cage: true }} height="30vh" players={inGame} guilty={v.winner === 'good' ? v.evil : []} moodOf={(p) => (v.evil.includes(p.id) ? 'dance' : 'sad')}
            label={(p) => <><small className={v.evil.includes(p.id) ? 'evil' : ''}>{p.id === v.murderer ? `🔪 The ${v.villain}` : v.evil.includes(p.id) ? '🦹 Accomplice' : 'Good'}</small>{v.deltas?.[p.id] ? <b>{v.deltas[p.id] > 0 ? '+' : ''}{v.deltas[p.id]}</b> : null}</>}
            flat={<div className="cc-teams">
            {inGame.map((p) => (
              <div key={p.id} className={`cc-team-member ${v.evil.includes(p.id) ? 'evil' : 'good'}`}>
                <Avatar p={p} badge={p.id === v.murderer ? '🔪' : v.evil.includes(p.id) ? '🦹' : '🕵️'} />
                <small>{p.id === v.murderer ? `The ${v.villain}` : v.evil.includes(p.id) ? 'Accomplice' : 'Good'}</small>
                {v.deltas?.[p.id] ? <b>{v.deltas[p.id] > 0 ? "+" : ""}{v.deltas[p.id]}</b> : null}
              </div>
            ))}
          </div>} />
          {v.cases > 1 && <StandingsLine snap={snap} round={v.caseNo} rounds={v.cases} deltas={v.deltas} unit="case" />}
          <Scoreboard snap={snap} deltas={v.deltas} />
        </div>
      );
      break;
    default:
      body = <div className="screen-center" />;
  }
  return <div className="game cc">{body}</div>;
}

function ChainStrip({ kinds = [], at = -1 }: { kinds?: string[]; at?: number }) {
  return (
    <div className="cc-strip">
      {kinds.map((k, i) => (
        <span key={i} className={`cc-strip-step ${i === at ? 'on' : i < at ? 'past' : ''}`}>
          {KIND[k]}
        </span>
      ))}
    </div>
  );
}

function Final({ link }: { link: any }) {
  if (!link) return <p className="cc-missing">(the chain went cold)</p>;
  return link.kind === 'draw' ? <DrawingView id={link.pad} /> : <p className="cc-final-text">“{link.text}”</p>;
}

export function SuspectCard({ s, big = false, mark }: { s: any; big?: boolean; mark?: string }) {
  return (
    <div className={`cc-suspect ${big ? 'big' : ''} ${mark ?? ''}`}>
      {big && <Mugshot suspect={suspectOf(s)} size={130} flat={null} />}
      <b>{s.name}</b>
      <ul>
        {s.attrs.map((a: any) => (
          <li key={a.cat} title={a.cat}>
            <span className="cc-emoji">{a.emoji}</span> {a.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Lineup({ suspects, culprit, counts }: { suspects: any[]; culprit: number | null; counts?: number[] }) {
  const solid = useLineup3D(), known = useFound(culprit !== null);
  return (<>
    <LineupStage look={LOOK} height="33vh" row={suspects.map((s) => ({ id: String(s.i), suspect: suspectOf(s), state: culprit === s.i ? 'guilty' : 'in' }))} />
    <div className={`cc-lineup ${solid ? 'solid' : ''}`} style={solid ? { gridTemplateColumns: `repeat(${suspects.length}, minmax(0, 1fr))` } : undefined}>
      {suspects.map((s) => (
        <div key={s.i} className="cc-lineup-item">
          <SuspectCard s={s} mark={!known ? '' : culprit === s.i ? 'guilty' : 'cleared'} />
          {counts && <span className="cc-votes">{known ? `${counts[s.i]} ${counts[s.i] === 1 ? 'vote' : 'votes'}` : '…'}</span>}
        </div>
      ))}
    </div>
  </>);
}
