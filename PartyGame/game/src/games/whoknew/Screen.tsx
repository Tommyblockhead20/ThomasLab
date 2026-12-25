// Who Knew? presentation screen.
import { useEffect } from 'react';
import { GAME_BY_ID } from '../../../shared/games';
import { Avatar, PlayerRow, Scoreboard, usePlayers, useScoresTitle } from '../../ui/common';
import { callout } from '../../ui/fx';
import type { GameViewProps } from '../index';
import { BetTable } from './Bets';
import { GameShowStage, useStudio } from './GameShow';
import { MapView } from './MapView';
import { SpecialScreen, wholePage } from './Specials';

const CATEGORY: Record<string, string> = {
  head2head: 'Head to head',
  group: 'Who in the room?',
  ranking: 'Ranking',
  estimate: 'Estimate',
  math: 'Room math',
  match: 'Matching',
  opinion: 'Group opinion',
  predict: 'Head count',
  oddone: 'Odd one out',
  majority: 'Room majority',
  select: 'Select everyone',
  shared: 'Twins',
  fibs: 'Two fibs and a fact',
  overunder: 'Closest call',
  facts: 'Spot the real answers',
  gengap: 'Generation gap',
};

export function WhoKnewScreen({ snap, view }: GameViewProps) {
  const get = usePlayers(snap);
  const inGame = snap.players.filter((p) => p.inGame);
  const v = view ?? {}, studio = useStudio();

  let body;
  if (v.special) body = <SpecialScreen snap={snap} v={v} get={get} studio={studio} />;
  else switch (v.phase) {
    case 'intro':
      body = (
        <div className="screen-center">
          {!studio && <h1 className="screen-title wk-logo">Who Knew?</h1>}
          <ul className="wk-rules">
            {GAME_BY_ID.whoknew.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      );
      break;
    case 'ask':
      body = (
        <div className="screen-center">
          <h1 className="screen-title">{v.opening ? 'First: all about you' : `Before round ${v.round + 1}: a few more`}</h1>
          <p className="screen-sub">Answer on your phone.</p>
          {!studio && <PlayerRow players={inGame} done={v.done} />}
        </div>
      );
      break;
    case 'question':
      body = <Question v={v} get={get} footer={!studio && <PlayerRow players={inGame} done={v.done} />} />;
      break;
    case 'reveal':
      body = <Reveal v={v} get={get} studio={studio} />;
      break;
    case 'scores':
      body = (
        <div className="screen-center">
          {v.team ? (
            <h1 className="screen-title">
              Team total after round {v.round} of {v.rounds}
            </h1>
          ) : (
            <ScoresTitle snap={snap} round={v.round} rounds={v.rounds} />
          )}
          {v.team ? <TeamMeter total={v.team.total} max={v.team.max} /> : <Scoreboard snap={snap} />}
        </div>
      );
      break;
    case 'betGuess':
    case 'betPlace':
    case 'betReveal':
      body = <BetTable v={v} get={get} studio={studio} />;
      break;
    default:
      body = <div className="screen-center" />;
  }
  return (
    <div className={`game wk ${studio ? 'studio' : ''}`}>
      {studio && v.phase && !wholePage(v) && <GameShowStage snap={snap} v={v} category={CATEGORY} />}
      {body}
    </div>
  );
}

type Get = ReturnType<typeof usePlayers>;

function QHeader({ q }: { q: any }) {
  return (
    <div className="wk-qhead">
      <span className="wk-chip">{CATEGORY[q.category] ?? q.category}</span>
      <span className="wk-count">
        Round {q.round} · Question {q.n} of {q.total}{q.mult > 1 ? ` · ${q.mult}× points` : ''}
      </span>
    </div>
  );
}

function Question({ v, get, footer }: { v: any; get: Get; footer: React.ReactNode }) {
  const q = v.q;
  if (!q) return null;
  return (
    <div className="wk-question">
      <QHeader q={q} />
      <Spot q={q} get={get} />
      {q.sub && <p className="wk-sub">You were asked: “{q.sub}”</p>}
      <h1 className="wk-qtext">{q.text}</h1>
      {(q.input === 'pick' || q.input === 'multi') && (
        <div className={`wk-opts ${q.options.length <= 2 ? 'duo' : ''} ${q.category === 'fibs' || q.category === 'facts' ? 'stack' : ''}`}>
          {q.options.map((o: any) => (
            <div key={o.value} className="wk-opt">
              {o.player ? <Avatar p={get(o.player)} size={q.options.length <= 2 ? 'lg' : 'md'} /> : <b>{o.label}</b>}
            </div>
          ))}
        </div>
      )}
      {q.input === 'rank' && (
        <div className="wk-opts">
          {q.options.map((o: any) => (
            <div key={o.value} className="wk-opt">
              <Avatar p={get(o.player)} />
            </div>
          ))}
        </div>
      )}
      {q.input === 'match' && (
        <div className="wk-match">
          <div>
            {q.left.map((l: any) => (
              <Avatar key={l.value} p={get(l.player)} size="sm" />
            ))}
          </div>
          <div className="wk-match-right">
            {q.right.map((r: any) => (
              <div key={r.value} className="bubble">
                {r.label}
              </div>
            ))}
          </div>
        </div>
      )}
      {q.input === 'multi' && <p className="screen-sub">{q.pickCount ? `Pick ${q.pickCount} on your phone.` : 'Pick everyone who fits. Wrong picks and misses both cost you.'}</p>}
      {q.input === 'number' && <p className="screen-sub">Type a number{q.unit ? ` (${q.unit})` : ''} on your phone. Closest guess gets a bonus.</p>}
      {footer}
    </div>
  );
}

/** Banner for small-group and spotlight questions. */
function Spot({ q, get }: { q: any; get: Get }) {
  if (q.brake)
    return (
      <div className="wk-spot brake">
        <Avatar p={get(q.brake)} size="sm" />
        <span>
          <b>Spotlight!</b> {get(q.brake)?.name ?? 'They'} can't score on this one. They're guessing how many of you get it right.
        </span>
      </div>
    );
  if (q.subset)
    return (
      <div className="wk-spot">
        <span>Just about</span>
        {(q.about as string[]).map((id) => (
          <Avatar key={id} p={get(id)} size="sm" />
        ))}
      </div>
    );
  return null;
}

function BrakeResult({ b, get }: { b: any; get: Get }) {
  if (!b) return null;
  const name = get(b.id)?.name ?? 'They';
  return (
    <div className={`wk-spot brake result ${b.bonus ? 'win' : ''}`}>
      <Avatar p={get(b.id)} size="sm" />
      <span>
        {name} guessed <b>{b.guess ?? '—'}</b>. Actually <b>{b.hits}</b> got it. {b.bonus ? `+${b.bonus} for ${name}!` : 'No bonus.'}
      </span>
    </div>
  );
}

function Reveal({ v, get, studio }: { v: any; get: Get; /** The points are on the desks above. */ studio: boolean }) {
  const q = v.q;
  if (!q) return null;
  const answers: Record<string, any> = v.answers ?? {};
  const points: Record<string, number> = v.points ?? {};
  const colorOf = (id?: string) => get(id)?.color ?? '#fff';
  const correct = q.correct;
  const who = Object.keys(answers);
  const hit = who.filter((id) => (points[id] ?? 0) > 0).length;
  useEffect(() => {
    if (who.length < 3) return;
    const t = setTimeout(() => {
      if (hit === who.length) callout('CLEAN SWEEP', { sub: 'Everyone got it', tone: 'gold', burst: 'confetti' });
      else if (hit === 0) callout('WHIFF', { sub: 'Nobody got that one', tone: 'cool' });
      else if (hit === 1) callout('SOLO SHOT', { sub: `Only ${get(who.find((id) => (points[id] ?? 0) > 0))?.name ?? 'one'}`, tone: 'hot', burst: 'sparkle' });
    }, 1400);
    return () => clearTimeout(t);
  }, [v.seq]);

  let main = null;
  if (q.input === 'pick' || q.input === 'multi') {
    const right: string[] = correct ?? [];
    main = (
      <div className={`wk-opts ${q.options.length <= 2 ? 'duo' : ''} ${q.category === 'fibs' || q.category === 'facts' ? 'stack' : ''}`}>
        {q.options.map((o: any) => {
          const voters = Object.keys(answers).filter((id) => (q.input === 'multi' ? answers[id]?.includes(o.value) : answers[id] === o.value));
          return (
            <div key={o.value} className={`wk-opt ${right.includes(o.value) ? 'right' : 'dim'}`}>
              {o.player ? <Avatar p={get(o.player)} size={q.options.length <= 2 ? 'lg' : 'md'} /> : <b>{o.label}</b>}
              <div className="wk-voters">
                {voters.map((id) => (
                  <Avatar key={id} p={get(id)} size="sm" showName={false} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  } else if (q.input === 'rank') {
    main = (
      <ol className="wk-order">
        {(correct as string[]).map((id) => (
          <li key={id}>
            <Avatar p={get(id)} size="sm" />
          </li>
        ))}
      </ol>
    );
  } else if (q.input === 'match') {
    main = (
      <div className="wk-pairs">
        {q.left.map((l: any) => {
          const r = q.right.find((x: any) => x.value === correct[l.value]);
          const hits = Object.keys(answers).filter((id) => answers[id]?.[l.value] === correct[l.value]).length;
          return (
            <div key={l.value} className="wk-pair">
              <Avatar p={get(l.player)} size="sm" />
              <span className="wk-arrow">→</span>
              <b>{r?.label}</b>
              <small>
                {hits}/{Object.keys(answers).length} got it
              </small>
            </div>
          );
        })}
      </div>
    );
  } else {
    const guesses = Object.entries(answers)
      .map(([id, val]) => ({ id, val: val as number }))
      .sort((a, b) => Math.abs(a.val - correct) - Math.abs(b.val - correct));
    main = (
      <div className="wk-number">
        <div className="wk-answer">
          {Number(correct).toLocaleString('en-US')} <small>{q.unit}</small>
        </div>
        <div className="bubble-row">
          {guesses.map((g) => (
            <div key={g.id} className={`bubble ${v.closest?.includes(g.id) ? 'good' : ''}`}>
              <Avatar p={get(g.id)} size="sm" showName={false} /> {get(g.id)?.name}: {g.val.toLocaleString('en-US')}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const max = q.chart ? Math.max(1, ...q.chart.map((c: any) => Math.abs(c.value))) : 1;
  return (
    <div className="wk-question reveal">
      <QHeader q={q} />
      <h2 className="wk-qtext small">{q.text}</h2>
      {q.sub && <p className="wk-sub">“{q.sub}”</p>}
      <BrakeResult b={v.brake} get={get} />
      <div className="wk-reveal-body">
        <div className="wk-reveal-main">
          {main}
          {q.fact && <p className="wk-fact">{q.fact}</p>}
        </div>
        {(q.map || q.chart) && (
          <div className="wk-reveal-side">
            {q.map ? (
              <MapView points={q.map.points} lines={q.map.lines} colorOf={colorOf} />
            ) : (
              <div className="bar-chart">
                {q.chart.map((c: any) => (
                  <div key={c.label} className={`bar ${c.hit ? 'correct' : ''}`}>
                    <span className="bar-label">{c.label}</span>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.max(8, (Math.abs(c.value) / max) * 100)}%` }}>
                        {c.display}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {v.team && <TeamMeter total={v.team.total} max={v.team.max} gain={v.team.gain} both={v.team.both} />}
      <div className="wk-points">
        {!v.team && !studio && Object.keys(answers).map((id) => (
          <Avatar key={id} p={get(id)} size="sm" badge={points[id] ? `+${points[id]}` : '0'} />
        ))}
      </div>
    </div>
  );
}

/** 2-player co-op: one shared score, shown against the best you could have done so far. */
function TeamMeter({ total, max, gain, both }: { total: number; max: number; gain?: number; both?: boolean }) {
  const pct = max > 0 ? Math.round((100 * total) / max) : 0;
  return (
    <div className="wk-team">
      <div className="wk-team-head">
        <span>Team score</span>
        <b>
          {total} <small>/ {max}</small>
        </b>
        {gain != null && (
          <span key={total} className={`wk-team-gain${both ? ' both' : ''}${gain ? '' : ' none'}`}>
            {gain ? `+${gain}${both ? ' · both!' : ''}` : '+0'}
          </span>
        )}
      </div>
      <div className="wk-team-bar">
        <div className="wk-team-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="wk-team-pct">{pct}% of the best possible</div>
    </div>
  );
}

function ScoresTitle({ snap, round, rounds, deltas }: { snap: GameViewProps['snap']; round: number; rounds: number; deltas?: Record<string, number> }) {
  return <h1 className="screen-title">{useScoresTitle(snap, round, rounds, deltas)}</h1>;
}
