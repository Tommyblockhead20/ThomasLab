// Silent Witness presentation screen.
import { GAME_BY_ID } from '../../../shared/games';
import type { PlayerInfo } from '../../../shared/types';
import { Avatar, Star, PlayerRow, Scoreboard, StandingsLine, usePlayers } from '../../ui/common';
import { DrawingView } from '../../ui/drawing';
import type { GameViewProps } from '../index';
import { LineupStage, PlayerLineup, useFound, useLineup3D } from '../../ui/LineupStage';
import { SuspectPortrait, traitPerson, type Traits } from './Portrait';

const LOOK = { wall: '#35595f', stripe: '#cfd7c7', floor: '#172c32' };

interface Suspect {
  id: string;
  traits: Traits;
}
type Get = (id: string) => PlayerInfo | undefined;

export function SilentWitnessScreen({ snap, view }: GameViewProps) {
  const get = usePlayers(snap);
  const inGame = snap.players.filter((p) => p.inGame);
  const v = view ?? {}, found = useFound(v.phase === 'accuseReveal');
  const suspects: Suspect[] = v.suspects ?? [];
  const roundChip = v.round ? `Round ${v.round} of ${v.rounds}` : '';
  let body;
  switch (v.phase) {
    case 'intro':
      body = (
        <div className="screen-center">
          <h1 className="screen-title sw-logo">Silent Witness</h1>
          <p className="sw-crime">{v.crime}</p>
          <ul className="sw-rules">
            {GAME_BY_ID.silentwitness.rules.map((r) => (
              <li key={r}>{r.replace(/murderer/g, v.villain)}</li>
            ))}
          </ul>
        </div>
      );
      break;
    case 'briefing':
      body = (
        <div className="sw-stage">
          <Header chip="The suspects" title="Everyone is a suspect" sub="Check your phone. Don’t show anyone." />
          <Lineup suspects={suspects} get={get} done={v.done} />
        </div>
      );
      break;
    case 'catVote':
      body = (
        <div className="sw-stage">
          <Header chip={roundChip} title="What should the witnesses sketch?" sub="Vote on your phone, in secret." />
          <div className="sw-cats">
            {v.cats?.map((c: any) => (
              <div key={c.key} className={`sw-cat ${c.used ? 'used' : ''}`}>
                <span>{c.emoji}</span>
                {c.label}
              </div>
            ))}
          </div>
          <Board v={v} suspects={suspects} get={get} done={v.done} />
        </div>
      );
      break;
    case 'sketch':
      body = (
        <div className="screen-center">
          <span className="sw-chip">{roundChip}</span>
          <h1 className="screen-title">
            Everybody sketch: the {v.villain}'s {String(v.catLabel).toLowerCase()}
          </h1>
          <p className="screen-sub">The witnesses draw what they saw. Everyone else draws a guess. No words!</p>
          <PlayerRow players={inGame} done={v.done} />
        </div>
      );
      break;
    case 'showcase': {
      const last = v.sketches?.at(-1);
      body = (
        <div className="sw-stage">
          <Header chip={roundChip} title={`The ${v.villain}'s ${String(v.catLabel).toLowerCase()}`} />
          <div className="sw-showcase-drawings">
            <div className="sw-duel">
              {(['A', 'B'] as const).map((l) => (
                <div key={l} className="sw-witness">
                  <h2>Witness {l}</h2>
                  {last?.[l] ? <DrawingView id={last[l]} replay /> : <div className="sw-blank">(nothing)</div>}
                </div>
              ))}
            </div>
            {v.predictions?.length > 0 && (
              <div className="sw-preds">
                <span className="hint">Everyone else's guesses:</span>
                {v.predictions.map((p: string) => <DrawingView key={p} id={p} />)}
              </div>
            )}
          </div>
        </div>
      );
      break;
    }
    case 'evidence':
      body = (
        <div className="sw-stage">
          <Header chip="Verified evidence" />
          {v.latest ? <p className="sw-clue-big">{v.latest.text}</p> : <p className="sw-clue-big">The lab found nothing new this round.</p>}
          <Lineup suspects={suspects} get={get} cleared={v.cleared} />
        </div>
      );
      break;
    case 'discuss':
    case 'trust':
      body = (
        <div className="sw-stage">
          <Header chip={roundChip} title={v.phase === 'trust' ? 'Public vote: Witness A or Witness B?' : 'Who do you believe?'} sub={v.phase === 'trust' ? 'Everyone will see your vote.' : 'Talk it over.'} />
          {v.phase === 'discuss' && v.pairs?.length > 0 && (
            <div className="sw-pairs">
              {v.pairs.map(([a, b]: [string, string], i: number) => (
                <span key={a + b} className="sw-pair" style={{ animationDelay: `${i * 0.25}s` }}>
                  {get(a)?.name ?? '?'} <b>asks</b> {get(b)?.name ?? '?'}
                </span>
              ))}
            </div>
          )}
          <Board v={v} suspects={suspects} get={get} done={v.phase === 'trust' ? v.done : undefined} />
        </div>
      );
      break;
    case 'trustReveal': {
      const t = v.trust?.at(-1) ?? { A: [], B: [] };
      body = (
        <div className="sw-stage">
          <Header chip={roundChip} title="Who trusts whom" />
          <div className="sw-trust">
            {(['A', 'B'] as const).map((l) => (
              <div key={l} className="sw-trust-col">
                <h2>
                  Witness {l} <span>{t[l].length}</span>
                </h2>
                <div className="sw-trust-people">
                  {t[l].map((id: string) => (
                    <Avatar key={id} p={get(id)} size="sm" />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Board v={v} suspects={suspects} get={get} />
        </div>
      );
      break;
    }
    case 'accuse':
      body = (
        <div className="sw-stage">
          <Header chip="Final accusation" title={`Who is the ${v.villain}?`} sub="Secret vote. A tie means nobody is arrested." />
          <Board v={v} suspects={suspects} get={get} done={v.done} />
        </div>
      );
      break;
    case 'accuseReveal': {
      const counts: Record<string, number> = v.counts ?? {};
      const ranked = inGame.filter((p) => (counts[p.id] ?? 0) > 0).sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0));
      const max = Math.max(1, ...Object.values(counts));
      body = (
        <div className="sw-stage">
          <Header chip="The accusation" title={!found ? 'The votes are in…' : v.accused ? `The room accuses ${get(v.accused)?.name}` : ranked.length ? "It's a tie. Nobody is arrested." : 'Nobody voted.'} />
          <PlayerLineup look={LOOK} height="44vh" players={inGame} guilty={v.accused ? [v.accused] : []} label={(p) => <b>{!found ? '…' : counts[p.id] ? `${counts[p.id]} vote${counts[p.id] === 1 ? '' : 's'}` : '–'}</b>} flat={
          <div className="sw-bars">
            {ranked.map((p) => (
              <div key={p.id} className={`sw-bar ${found && v.accused === p.id ? 'accused' : ''}`}>
                <Avatar p={p} size="sm" />
                <div className="bar">
                  <div className="bar-fill" style={{ width: `${((counts[p.id] ?? 0) / max) * 100}%` }}>
                    {counts[p.id]}
                  </div>
                </div>
              </div>
            ))}
          </div>} />
        </div>
      );
      break;
    }
    case 'lastChance':
      body = (
        <div className="screen-center">
          <h1 className="screen-title sw-caught">Caught!</h1>
          <p className="screen-sub">
            <b>{get(v.accused)?.name}</b> is the {v.villain}. But they get one last chance: name the true witness, and the {v.villain}'s side still wins.
          </p>
          {get(v.accused) && <PlayerLineup look={{ ...LOOK, cage: true }} height="38vh" players={[get(v.accused)!]} guilty={[v.accused]} flat={<Avatar p={get(v.accused)} size="lg" badge="🔒" />} />}
          <p className="hint">Backed the true witness too loudly? You may have given them away.</p>
          <TrustHistory v={v} get={get} />
        </div>
      );
      break;
    case 'verdict': {
      const r = v.reveal ?? {};
      const falseLabel = r.trueLabel === 'A' ? 'B' : 'A';
      body = (
        <div className="screen-center sw-verdict-wrap">
          <h1 className={`screen-title sw-verdict ${v.outcome}`}>
            {v.outcome === 'solved' ? 'Case closed!' : v.outcome === 'found' ? `Caught, but found the witness` : `The ${v.villain} got away`}
          </h1>
          <div className="sw-reveal">
            <RevealCard title={`The ${v.villain}`} id={r.murderer} get={get} suspects={suspects} badge="🔪" />
            <RevealCard title={`Witness ${r.trueLabel}: true`} id={r.trueWitness} get={get} suspects={suspects} badge="👁️" />
            <RevealCard title={`Witness ${falseLabel}: false`} id={r.falseWitness} get={get} suspects={suspects} badge="🤥" />
            <RevealCard title="Framed" id={r.decoy} get={get} suspects={suspects} badge="🎯" />
          </div>
          {v.outcome !== 'escaped' && r.guess && (
            <p className="screen-sub">
              Last-chance guess: <b>{get(r.guess)?.name}</b> {r.guess === r.trueWitness ? '(correct!)' : '(wrong)'}
            </p>
          )}
          {v.outcome !== 'escaped' && !r.guess && <p className="screen-sub">No last-chance guess was made.</p>}
          {v.rounds > 1 && <StandingsLine snap={snap} round={v.round} rounds={v.rounds} deltas={v.deltas} unit="case" />}
          <Scoreboard snap={snap} deltas={v.deltas} />
        </div>
      );
      break;
    }
    default:
      body = <div className="screen-center" />;
  }
  return <div className="game sw">{body}</div>;
}

function Header({ chip, title, sub }: { chip?: string; title?: string; sub?: string }) {
  return (
    <div className="sw-header">
      {chip && <span className="sw-chip">{chip}</span>}
      {title && <h1 className="sw-title">{title}</h1>}
      {sub && <span className="hint">{sub}</span>}
    </div>
  );
}

function Lineup({ suspects, get, done, cleared, small }: { suspects: Suspect[]; get: Get; done?: string[]; cleared?: string[]; small?: boolean }) {
  const solid = useLineup3D() && !small;
  return (<>
    {solid && <LineupStage look={LOOK} height="40vh" row={suspects.map((s) => ({ id: s.id, suspect: traitPerson(s.traits), state: cleared?.includes(s.id) ? 'out' : 'in' }))} />}
    <div className={`sw-lineup ${small ? 'small' : ''} ${solid ? 'solid' : ''}`} style={solid ? { gridTemplateColumns: `repeat(${suspects.length}, minmax(0, 1fr))` } : undefined}>
      {suspects.map((s) => (
        <div key={s.id} className={`sw-suspect ${cleared?.includes(s.id) ? 'cleared' : ''} ${done?.includes(s.id) ? 'done' : ''}`}>
          {!solid && <SuspectPortrait traits={s.traits} size={small ? 64 : 90} />}
          <Avatar p={get(s.id)} size="sm" badge={done?.includes(s.id) ? '✓' : undefined} />
        </div>
      ))}
    </div>
  </>);
}

/** The case board: suspects (cleared ones dimmed), both witnesses' sketches so far, and the evidence. */
function Board({ v, suspects, get, done }: { v: any; suspects: Suspect[]; get: Get; done?: string[] }) {
  return (
    <div className="sw-board">
      <Lineup suspects={suspects} get={get} cleared={v.cleared} done={done} small />
      <div className="sw-side">
        {v.evidence?.length > 0 && (
          <ul className="sw-evidence">
            {v.evidence.map((e: any, i: number) => (
              <li key={i}>✔ {e.text.split('. ').slice(-1)[0]}</li>
            ))}
          </ul>
        )}
        {v.sketches?.length > 0 && (
          <table className="sw-sketches">
            <thead>
              <tr>
                <th />
                <th>Witness A</th>
                <th>Witness B</th>
              </tr>
            </thead>
            <tbody>
              {v.sketches.map((s: any) => (
                <tr key={s.n}>
                  <th>{s.catLabel}</th>
                  <td>{s.A ? <DrawingView id={s.A} /> : '—'}</td>
                  <td>{s.B ? <DrawingView id={s.B} /> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function TrustHistory({ v, get }: { v: any; get: Get }) {
  if (!v.trust?.length) return null;
  return (
    <div className="sw-history">
      {v.trust.map((t: any) => (
        <div key={t.n} className="sw-history-row">
          <b>R{t.n}</b>
          {(['A', 'B'] as const).map((l) => (
            <span key={l}>
              {l}: {t[l].map((id: string) => get(id)?.name).join(', ') || '—'}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function RevealCard({ title, id, get, suspects, badge }: { title: string; id: string; get: Get; suspects: Suspect[]; badge: string }) {
  const s = suspects.find((x) => x.id === id);
  return (
    <div className="sw-reveal-card">
      <span className="sw-chip">{title}</span>
      {s && <SuspectPortrait traits={s.traits} size={80} />}
      <span className="sw-star"><Star p={get(id)} size={150} mood={badge === '🔪' ? 'shock' : badge === '👁️' ? 'cheer' : badge === '🤥' ? 'wave' : 'sad'} /><em className="avatar-badge">{badge}</em></span>
    </div>
  );
}
