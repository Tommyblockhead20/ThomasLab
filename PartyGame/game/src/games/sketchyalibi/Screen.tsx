// Sketchy Alibi presentation screen.
import { GAME_BY_ID } from '../../../shared/games';
import { Avatar, Star, PlayerRow, Scoreboard, StandingsLine, usePlayers } from '../../ui/common';
import { DrawingView } from '../../ui/drawing';
import { PlayerLineup, useFound } from '../../ui/LineupStage';
import type { GameViewProps } from '../index';
import { BallotBox, Easels, Flashlight, GuessHunt } from './Dark';

/** How long the guess has the screen before the verdict. The server waits as long to announce it (GUESS_BEAT_MS). */
const GUESS_BEAT = 3700;
const LOOK = { wall: '#6b2c3e', stripe: '#e3b768', floor: '#331420' };

/** How many side by side, so the last row isn't one on its own. */
const evenly = (n: number) => (n <= 5 ? n : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : 6);

export function SketchyAlibiScreen({ snap, view }: GameViewProps) {
  const get = usePlayers(snap);
  const inGame = snap.players.filter((p) => p.inGame);
  const v = view ?? {}, found = useFound(v.phase === 'voteReveal'), judged = useFound(v.phase === 'caseVerdict', GUESS_BEAT);
  const cast: string[] = v.cast ?? [];
  const caseLabel = v.cases > 1 ? `Mystery ${v.caseNo} of ${v.cases}` : 'The mystery';
  let body;
  const cols = cast.length <= 4 ? 2 : cast.length <= 6 ? 3 : 4;
  switch (v.phase) {
    case 'intro':
      body = (
        <div className="screen-center">
          <h1 className="screen-title sa-logo">Sketchy Alibi</h1>
          <ul className="sa-rules">
            {GAME_BY_ID.sketchyalibi.rules.map((r) => (
              <li key={r}>{r.replace(/murderer/g, v.villain)}</li>
            ))}
            <li>{v.cases} {v.cases === 1 ? 'mystery' : 'mysteries'} tonight.</li>
          </ul>
        </div>
      );
      break;
    case 'briefing':
    case 'draw1':
      body = (
        <div className="screen-center">
          <span className="sa-chip">{caseLabel}</span>
          <h1 className="screen-title">{v.phase === 'briefing' ? 'Check your phone in secret' : 'Draw your alibi'}</h1>
          {v.phase === 'draw1' && <p className="screen-sub">What were you doing when the lights went out?</p>}
          {v.phase === 'draw1' && <Easels players={inGame} done={v.done ?? []} />}
          <PlayerRow players={inGame} done={v.done} />
        </div>
      );
      break;
    case 'reveal':
      body = (
        <div className="screen-center">
          <span className="sa-chip">{caseLabel}</span>
          <h1 className="screen-title sa-event">Where were we?</h1>
          <Flashlight><div className="sa-thumbs" style={{ maxWidth: `${evenly(cast.length) * 250}px` }}>
            {cast.map((id) => (
              <div key={id} className="sa-thumb" data-lit>
                <DrawingView id={v.pads1?.[id]} />
                <Avatar p={get(id)} size="sm" />
              </div>
            ))}
          </div></Flashlight>
        </div>
      );
      break;
    case 'defense': {
      const many: any[] = v.speakers ?? [];
      if (many.length > 1) {
        body = (
          <div className="sa-stage">
            <EventBar v={v} />
            <span className="sa-chip">
              Alibis {v.n}–{v.n + many.length - 1} of {v.total}
            </span>
            <div className="sa-defense-batch">
              {many.map((s, i) => {
                return (
                  <div key={s.id} className={`sa-batch-one ${s.done ? 'done' : ''}`} style={{ animationDelay: `${i * 180}ms` }}>
                    <DrawingView id={s.pad} replay />
                    <div className="sa-batch-who">
                      <Avatar p={get(s.id)} size="md" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
        break;
      }
      body = (
        <div className="sa-stage">
          <EventBar v={v} />
          <div className="sa-defense">
            <div className="sa-defense-drawing">
              <DrawingView id={v.pad} replay />
            </div>
            <div className="sa-defense-side">
              <span className="sa-chip">
                Alibi {v.n} of {v.total}
              </span>
              <Star p={get(v.speaker)} size={280} mood="wave" />
              {v.asker && (
                <p className="sa-asker">
                  Then <b>{get(v.asker)?.name}</b> asks one question.
                </p>
              )}
            </div>
          </div>
        </div>
      );
      break;
    }
    case 'draw2':
      body = (
        <div className="screen-center">
          <EventBar v={v} />
          <h1 className="screen-title">{v.prompt}</h1>
          <p className="screen-sub">Now everyone knows where we were. Does your story still hold up?</p>
          <Easels players={inGame} done={v.done ?? []} />
          <PlayerRow players={inGame} done={v.done} />
        </div>
      );
      break;
    case 'gallery':
    case 'vote':
      body = (
        <div className="sa-stage">
          <EventBar v={v} />
          <div className="sa-head">
            <span className="sa-chip">{v.phase === 'vote' ? `Secret vote: who is the ${v.villain}?` : 'Talk it over'}</span>
          </div>
          <div className="sa-gallery" style={{ '--cols': cols, '--rows': Math.ceil(cast.length / cols) } as React.CSSProperties}>
            {cast.map((id) => (
              <div key={id} className="sa-card" data-voter={id}>
                <div className="sa-card-head">
                  <Avatar p={get(id)} size="sm" />
                  {v.done?.includes(id) && <span className="sa-voted">✓</span>}
                </div>
                <div className="sa-pair">
                  <DrawingView id={v.pads1?.[id]} />
                  <DrawingView id={v.pads2?.[id]} />
                </div>
              </div>
            ))}
          </div>
          <div className="sa-foot"><p className="hint sa-legend">Left: what you were doing. Right: {v.prompt?.replace(/^Draw /, '').replace(/\.$/, '')}.</p>{v.phase === 'vote' && <BallotBox done={v.done ?? []} />}</div>
        </div>
      );
      break;
    case 'voteReveal':
    case 'runoff': {
      const counts: Record<string, number> = v.counts ?? {};
      // Only players who drew votes (or are in the runoff), so the bars fit on screen.
      const ranked = inGame
        .filter((p) => (counts[p.id] ?? 0) > 0 || v.tied?.includes(p.id))
        .sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0));
      const max = Math.max(1, ...Object.values(counts));
      body = (
        <div className="sa-stage">
          <div className="sa-head">
            <span className="sa-chip">{v.phase === 'runoff' ? 'Runoff vote' : !found ? 'The votes are in…' : v.tied?.length ? 'A tie!' : v.accused ? 'The accused' : 'No votes'}</span>
          </div>
          <PlayerLineup look={LOOK} height="44vh" players={v.phase === 'runoff' ? ranked : inGame} guilty={v.phase !== 'runoff' && v.accused ? [v.accused] : []} label={(p) => <b>{v.phase === 'voteReveal' && !found ? '…' : counts[p.id] ? `${counts[p.id]} vote${counts[p.id] === 1 ? '' : 's'}` : '–'}</b>} flat={
          <div className="sa-bars">
            {ranked.map((p) => (
              <div key={p.id} className={`sa-bar ${found && v.accused === p.id ? 'accused' : ''} ${v.tied?.includes(p.id) ? 'tied' : ''}`}>
                <Avatar p={p} size="sm" />
                <div className="bar">
                  <div className="bar-fill" style={{ width: `${((counts[p.id] ?? 0) / max) * 100}%` }}>
                    {counts[p.id] ?? 0}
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
    case 'guess':
      body = (
        <div className="screen-center">
          <GuessHunt places={v.options ?? []} title={<><span className="sa-chip">{caseLabel}</span><h1 className="screen-title">The {v.villain} is guessing…</h1></>} />
        </div>
      );
      break;
    case 'caseVerdict': {
      // First where the light stops, and whether that's right. Then who it was.
      if (!judged && v.options) {
        body = <div className="screen-center"><GuessHunt places={v.options} guess={v.guessKey ?? null} truth={v.truth} title={<><span className="sa-chip">{caseLabel}</span><h1 className="screen-title">The {v.villain} said…</h1></>} /></div>;
        break;
      }
      body = (
        <div className="screen-center">
          <h1 className={`screen-title sa-verdict ${v.caught ? 'caught' : 'escaped'}`}>{v.caught ? 'Caught!' : `The ${v.villain} escapes!`}</h1>
          <p className="screen-sub">
            {v.caught ? (
              <>
                It was <b>{get(v.murderer)?.name}</b> all along.
              </>
            ) : (
              <>
                {v.how} It was really <b>{get(v.murderer)?.name}</b>.
              </>
            )}
          </p>
          <p className="sa-scene">
            We were at <b>{v.event?.name}</b>. {v.guess ? <>Their guess: {v.guess} {v.guessedRight ? '(right!)' : '(wrong)'}</> : 'They never guessed.'}
          </p>
          <div className="sa-reveal">
            {get(v.murderer) && <div className="sa-cell"><PlayerLineup look={{ ...LOOK, cage: true }} height="30vh" players={[get(v.murderer)!]} guilty={v.caught ? [v.murderer] : []} moodOf={() => 'dance'} flat={<Avatar p={get(v.murderer)} size="lg" badge="🔪" />} /></div>}
            <div className="sa-pair big">
              <DrawingView id={v.pad1} />
              <DrawingView id={v.pad2} />
            </div>
          </div>
          {v.cases > 1 && <StandingsLine snap={snap} round={v.caseNo} rounds={v.cases} deltas={v.deltas} unit="case" />}
          <Scoreboard snap={snap} deltas={v.deltas} />
        </div>
      );
      break;
    }
    default:
      body = <div className="screen-center" />;
  }
  return <div className="game sa">{body}</div>;
}

function EventBar({ v }: { v: any }) {
  if (!v.event) return null;
  return (
    <div className="sa-eventbar">
      <b>{v.event.name}</b> <span>{v.crime}</span>
    </div>
  );
}

