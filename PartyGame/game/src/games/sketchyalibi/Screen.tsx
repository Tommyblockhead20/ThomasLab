// Sketchy Alibi presentation screen.
import { GAME_BY_ID } from '../../../shared/games';
import type { PlayerInfo } from '../../../shared/types';
import { Avatar, PlayerRow, Scoreboard, StandingsLine, usePlayers } from '../../ui/common';
import { DrawingView } from '../../ui/drawing';
import type { GameViewProps } from '../index';

interface CastEntry {
  id: string;
  name: string;
  emoji: string;
  tags: { key: string; label: string; emoji: string }[];
}

export function SketchyAlibiScreen({ snap, view }: GameViewProps) {
  const get = usePlayers(snap);
  const inGame = snap.players.filter((p) => p.inGame);
  const v = view ?? {};
  const cast: CastEntry[] = v.cast ?? [];
  const caseLabel = v.cases > 1 ? `Mystery ${v.caseNo} of ${v.cases}` : 'The mystery';
  let body;
  switch (v.phase) {
    case 'intro':
      body = (
        <div className="screen-center">
          <h1 className="screen-title sa-logo">Sketchy Alibi</h1>
          <ul className="sa-rules">
            {GAME_BY_ID.sketchyalibi.rules.map((r) => (
              <li key={r}>{r.replace(/murderer/g, v.villain)}</li>
            ))}
          </ul>
          <p className="screen-sub">{v.cases} {v.cases === 1 ? 'mystery' : 'mysteries'} tonight.</p>
        </div>
      );
      break;
    case 'briefing':
    case 'draw1':
      body = (
        <div className="screen-center">
          <span className="sa-chip">{caseLabel}</span>
          <h1 className="screen-title">{v.phase === 'briefing' ? 'Who you are tonight' : 'Draw your alibi'}</h1>
          <p className="screen-sub">
            {v.phase === 'briefing'
              ? `Your phone says where you all were. One of you only got a hint.`
              : 'What were you doing when the lights went out?'}
          </p>
          <CastGrid cast={cast} get={get} done={v.done} />
        </div>
      );
      break;
    case 'reveal':
      body = (
        <div className="screen-center">
          <span className="sa-chip">{caseLabel}</span>
          <h1 className="screen-title sa-event">{v.event?.name}</h1>
          <p className="sa-scene">{v.event?.scene}</p>
          <p className="sa-crime">{v.crime}</p>
          <div className="sa-thumbs">
            {cast.map((c) => (
              <div key={c.id} className="sa-thumb">
                <DrawingView id={v.pads1?.[c.id]} />
                <Avatar p={get(c.id)} size="sm" />
              </div>
            ))}
          </div>
        </div>
      );
      break;
    case 'defense': {
      const c = cast.find((x) => x.id === v.speaker);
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
                const ch = cast.find((x) => x.id === s.id);
                return (
                  <div key={s.id} className={`sa-batch-one ${s.done ? 'done' : ''}`} style={{ animationDelay: `${i * 180}ms` }}>
                    <DrawingView id={s.pad} replay />
                    <div className="sa-batch-who">
                      <Avatar p={get(s.id)} size="md" />
                      {ch && <CharacterCard c={ch} />}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="screen-sub">Explain your drawings, one after the other.</p>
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
              <Avatar p={get(v.speaker)} size="lg" />
              {c && <CharacterCard c={c} />}
              <p className="screen-sub">Explain your drawing!</p>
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
    case 'evidence1':
    case 'evidence2':
    case 'lab':
      body = (
        <div className="screen-center">
          <span className="sa-chip">{v.labbing ? 'The lab is working…' : 'Verified evidence'}</span>
          {v.labbing ? (
            <>
              <h1 className="screen-title">Testing one more clue</h1>
              <p className="screen-sub">This clue might be fake. Vote on your phone.</p>
            </>
          ) : (
            <EvidenceList evidence={v.evidence} big />
          )}
          <CastGrid cast={cast} get={get} matching={v.labbing ? undefined : v.matching} />
        </div>
      );
      break;
    case 'draw2':
      body = (
        <div className="screen-center">
          <EventBar v={v} />
          <h1 className="screen-title">{v.prompt}</h1>
          <p className="screen-sub">Now everyone knows where we were. Does your story still hold up?</p>
          <EvidenceList evidence={v.evidence} />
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
            <EvidenceList evidence={v.evidence} />
          </div>
          <div className="sa-gallery">
            {cast.map((c) => (
              <div key={c.id} className={`sa-card ${v.matching && !v.matching.includes(c.id) ? 'cleared' : ''}`}>
                <div className="sa-card-head">
                  <Avatar p={get(c.id)} size="sm" />
                  <span className="sa-char">
                    {c.emoji} {c.name}
                  </span>
                  {v.done?.includes(c.id) && <span className="sa-voted">✓</span>}
                </div>
                <div className="sa-pair">
                  <DrawingView id={v.pads1?.[c.id]} />
                  <DrawingView id={v.pads2?.[c.id]} />
                </div>
              </div>
            ))}
          </div>
          <p className="hint sa-legend">Left: what you were doing. Right: {v.prompt?.replace(/^Draw /, '').replace(/\.$/, '')}.</p>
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
            <span className="sa-chip">{v.phase === 'runoff' ? 'Runoff vote' : v.tied?.length ? 'A tie!' : v.accused ? 'The accused' : 'No votes'}</span>
            {v.phase === 'runoff' && <span className="hint">Pick one of the tied players. Still tied = nobody is arrested.</span>}
          </div>
          <div className="sa-bars">
            {ranked.map((p) => (
              <div key={p.id} className={`sa-bar ${v.accused === p.id ? 'accused' : ''} ${v.tied?.includes(p.id) ? 'tied' : ''}`}>
                <Avatar p={p} size="sm" />
                <div className="bar">
                  <div className="bar-fill" style={{ width: `${((counts[p.id] ?? 0) / max) * 100}%` }}>
                    {counts[p.id] ?? 0}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {v.phase === 'runoff' && <PlayerRow players={inGame} done={v.done} />}
        </div>
      );
      break;
    }
    case 'caseVerdict': {
      const c = cast.find((x) => x.id === v.murderer);
      body = (
        <div className="screen-center">
          <h1 className={`screen-title sa-verdict ${v.caught ? 'caught' : 'escaped'}`}>{v.caught ? 'Caught!' : `The ${v.villain} escapes!`}</h1>
          <p className="screen-sub">
            {v.caught ? (
              <>
                It was <b>{get(v.murderer)?.name}</b>
                {c ? `, ${c.name}` : ''}, all along.
              </>
            ) : (
              <>
                {v.how} It was really <b>{get(v.murderer)?.name}</b>
                {c ? `, ${c.name}` : ''}.
              </>
            )}
          </p>
          <div className="sa-reveal">
            <Avatar p={get(v.murderer)} size="lg" badge="🔪" />
            <div className="sa-pair big">
              <DrawingView id={v.pad1} />
              <DrawingView id={v.pad2} />
            </div>
          </div>
          {v.tampered && (
            <p className="sa-tampered">
              ⚠️ Clue #2 was a fake! The real one: <i>{v.realEvidence}</i>
            </p>
          )}
          {v.cases > 1 && <StandingsLine snap={snap} round={v.caseNo} rounds={v.cases} deltas={v.deltas} unit="case" />}
          <Scoreboard snap={snap} deltas={v.deltas} limit={3} />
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

function CharacterCard({ c }: { c: CastEntry }) {
  return (
    <div className="sa-character">
      <span className="sa-char-emoji">{c.emoji}</span>
      <b>{c.name}</b>
      <span className="sa-tags">
        {c.tags.map((t) => (
          <span key={t.key} className="sa-tag">
            {t.emoji} {t.label}
          </span>
        ))}
      </span>
    </div>
  );
}

function CastGrid({ cast, get, done, matching }: { cast: CastEntry[]; get: (id: string) => PlayerInfo | undefined; done?: string[]; matching?: string[] }) {
  return (
    <div className="sa-cast">
      {cast.map((c) => (
        <div key={c.id} className={`sa-cast-item ${matching && !matching.includes(c.id) ? 'cleared' : ''} ${done?.includes(c.id) ? 'done' : ''}`}>
          <Avatar p={get(c.id)} size="sm" badge={done?.includes(c.id) ? '✓' : undefined} />
          <CharacterCard c={c} />
        </div>
      ))}
    </div>
  );
}

function EvidenceList({ evidence = [], big = false }: { evidence?: any[]; big?: boolean }) {
  if (!evidence.length) return null;
  return (
    <div className={`sa-evidence ${big ? 'big' : ''}`}>
      {evidence.map((e, i) => (
        <div key={i} className={`sa-clue ${e.suspect ? 'suspect' : ''}`}>
          <span className="sa-clue-tag">
            {e.emoji} {e.label}
          </span>
          {big ? <span>{e.text}</span> : null}
          {e.suspect && <small>may be tampered</small>}
        </div>
      ))}
    </div>
  );
}
