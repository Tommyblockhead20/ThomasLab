// King of the Skill TV screen.
import { useEffect, useState } from 'react';
import { GAME_BY_ID } from '../../../shared/games';
import { CATEGORY_ICONS, CATEGORY_NAMES } from '../../../shared/kingskill-rules';
import { Avatar, usePlayers } from '../../ui/common';
import { callout } from '../../ui/fx';
import type { GameViewProps } from '../index';
import { WorldMap } from './WorldMap';

const ANIM_ICON: Record<string, string> = { crown: '👑💥', pushed: '🫸⛰️', guillotine: '🪓', trapdoor: '🕳️', catapult: '🪨', thief: '🦝👑' };
const ANIM_TEXT: Record<string, string> = { crown: 'Crown knocked clean off!', pushed: 'Shoved off the hill!', guillotine: 'Off with their crown!', trapdoor: 'Trapdoor!', catapult: 'Catapulted into the moat!', thief: 'Crown stolen!' };
const LEVEL = ['Easy', 'Easy', 'Medium', 'Medium', 'Hard'];

export function KingScreen({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const nm = (id?: string) => (id ? (get(id)?.name ?? '?') : '?');
  if (v.phase === 'intro')
    return (
      <div className="screen-center">
        <h1 className="screen-title ks-logo">King of the Skill</h1>
        <ul className="zo-rules">
          {GAME_BY_ID.kingskill.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
    );
  const ladder = (
    <div className="ks-ladder">
      {LEVEL.map((l, k) => (
        <span key={k} className={`ks-rung ${k < v.streak ? 'done' : k === v.streak ? 'now' : ''}`}>
          {l}
        </span>
      ))}
    </div>
  );
  const king = v.solo && (
    <div className="ks-king">
      <span className="ks-crown">👑</span>
      <Avatar p={get(v.solo)} />
      {v.cat && (
        <span className="ks-chip">
          {CATEGORY_ICONS[v.cat]} {v.catName}
        </span>
      )}
    </div>
  );
  switch (v.phase) {
    case 'handoff':
      return (
        <div className="screen-center">
          <p className="ks-chip">
            Round {v.round}/{v.rounds}
          </p>
          <div className="ks-king big">
            <span className="ks-crown">👑</span>
            <Avatar p={get(v.solo)} />
          </div>
          <h2>{v.why}</h2>
        </div>
      );
    case 'pick':
      return (
        <div className="screen-center">
          {king}
          <h2>{nm(v.solo)} is choosing a category</h2>
          <div className="ks-catgrid">
            {v.offered.map((c: string) => (
              <span key={c} className="ks-chip ks-chip-in" style={{ animationDelay: `${v.offered.indexOf(c) * 110}ms` }}>
                {CATEGORY_ICONS[c]} {CATEGORY_NAMES[c]}
              </span>
            ))}
          </div>
        </div>
      );
    case 'question':
      return (
        <div className="screen-center ks-stage">
          {king}
          {v.question.don ? <h3 className="ks-don">Double or nothing</h3> : ladder}
          <h1 className="ks-q">{v.question.q}</h1>
          {v.question.options && (
            <ol className="ks-options">
              {v.question.options.map((o: string, k: number) => (
                <li key={k} className="ks-opt-in" style={{ animationDelay: `${200 + k * 120}ms` }}>{o}</li>
              ))}
            </ol>
          )}
          {v.question.items && <p className="ks-order">{v.question.items.map((x: any) => x.label).join(' · ')}</p>}
          {v.question.type !== 'closest' && <MobLock readMs={v.question.readMs} seq={v.question.seq} />}
          <div className="zo-done">
            {Object.keys(v.scores).map((id) => (
              <Avatar key={id} p={get(id)} size="sm" dim={!v.answered.includes(id)} badge={v.answered.includes(id) ? '✓' : undefined} />
            ))}
          </div>
        </div>
      );
    case 'reveal':
    case 'retired': {
      const o = v.outcome;
      const bad = o?.kind === 'dethroned' || o?.kind === 'don-lose';
      return (
        <div className="screen-center ks-stage">
          {bad ? (
            <div className={`ks-anim ks-anim-${o.anim}`}>
              <span className="ks-anim-icon">{ANIM_ICON[o.anim] ?? '💥'}</span>
              <Avatar p={get(v.solo)} />
              <b>{ANIM_TEXT[o.anim]}</b>
            </div>
          ) : (
            king
          )}
          {(o?.kind === 'retired' || o?.kind === 'don-win') && <div className="ks-confetti">Retired on top</div>}
          <KsCallout v={v} name={get(v.solo)?.name} />
          <h1 className="ks-q small">{v.question?.q}</h1>
          <h2 className="ks-answer ks-answer-in">✔ {v.answer}</h2>
          {v.answerPt && <WorldMap answer={v.answerPt} pins={v.pins} colorOf={(id) => get(id)?.color ?? '#ccc'} />}
          <h2 className={bad ? 'ks-bad' : 'ks-good'}>{o?.text}</h2>
          <table className="ks-results">
            <tbody>
              {v.results.map((r: any) => (
                <tr key={r.id} className={`ks-row ${r.id === v.solo ? 'solo' : ''}`} style={{ animationDelay: `${1100 + v.results.indexOf(r) * 90}ms` }}>
                  <td>
                    <Avatar p={get(r.id)} size="sm" />
                  </td>
                  <td><span className={`ks-mark ${r.void ? 'void' : r.correct === true ? 'yes' : r.correct === false ? 'no' : ''}`}>{r.void ? '–' : r.correct === true ? '✓' : r.correct === false ? '✗' : ''}</span> {r.text}</td>
                  <td>{r.ms != null ? `${(r.ms / 1000).toFixed(2)}s` : r.miss}</td>
                  <td>{r.points ? `+${r.points}` : ''} {r.tag && <b>{r.tag}</b>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'jackpot':
      return (
        <div className="screen-center">
          {king}
          <h1>Five in a row!</h1>
          <h2>
            Bank {v.streakPts}, or double or nothing for {v.streakPts * 2}?
          </h2>
        </div>
      );
    default:
      return null;
  }
}

function MobLock({ readMs, seq }: { readMs: number; seq: number }) {
  const [t0] = useState(() => performance.now());
  const [left, setLeft] = useState(readMs);
  useEffect(() => {
    const h = setInterval(() => setLeft(Math.max(0, readMs - (performance.now() - t0))), 100);
    return () => clearInterval(h);
  }, [readMs, seq, t0]);
  return <p className="ks-lock">{left > 0 ? `Mob unlocks in ${(left / 1000).toFixed(1)}` : 'Mob can buzz!'}</p>;
}

/** Situational callouts for a King of the Skill reveal. Renders nothing itself. */
function KsCallout({ v, name }: { v: any; name?: string }) {
  const k = v.outcome?.kind;
  useEffect(() => {
    const t = setTimeout(() => {
      if (k === 'dethroned') callout('DETHRONED', { sub: name, tone: 'hot', burst: 'smoke' });
      else if (k === 'don-lose') callout('BUSTED', { sub: 'Double or nothing. Nothing.', tone: 'hot' });
      else if (k === 'retired' || k === 'don-win') callout('RETIRED A CHAMPION', { sub: name, tone: 'gold', burst: 'confetti' });
      else if (v.streak >= 3) callout(v.streak >= 5 ? 'UNSTOPPABLE' : 'ON FIRE', { sub: `${v.streak} in a row`, tone: 'hot', burst: 'sparks' });
    }, 900);
    return () => clearTimeout(t);
  }, [v.question?.q, k]);
  return null;
}
