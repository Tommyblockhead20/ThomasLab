// King of the Skill TV screen.
import { useEffect, useState } from 'react';
import { GAME_BY_ID } from '../../../shared/games';
import { CATEGORY_ICONS, CATEGORY_NAMES } from '../../../shared/kingskill-names';
import { Avatar, Star, usePlayers } from '../../ui/common';
import { playSfx } from '../../audio';
import { callout } from '../../ui/fx';
import type { GameViewProps } from '../index';
import { Dethrone } from './Dethrone';
import { ThroneRoom, useThrone } from './ThroneRoom';
import { GeoMap } from '../../ui/GeoMap';

/** Points won or lost. */
export const points = (n?: number) => (n ? (n > 0 ? `+${n}` : `−${-n}`) : '');

const LEVEL = ['Easy', 'Easy', 'Medium', 'Medium', 'Hard'];

/** What kind of answer a question wants. */
export function answerStyle(q: { type: string; kind?: string }): { cls: string; text: string } {
  if (q.type === 'choice') return { cls: 'choice', text: 'Multiple choice' };
  if (q.type === 'typed') return { cls: 'typed', text: 'Type it' };
  if (q.kind === 'location') return { cls: 'closest', text: 'Closest pin' };
  if (q.kind === 'hilo') return { cls: 'hilo', text: 'Higher or lower' };
  if (q.kind === 'order') return { cls: 'closest', text: 'Put in order' };
  return { cls: 'closest', text: 'Closest number' };
}
export function AnswerStyle({ q }: { q: { type: string; kind?: string } }) {
  const s = answerStyle(q);
  return <p className={`ks-style ks-style-${s.cls}`}>{s.text}</p>;
}

export function KingScreen({ snap, view }: GameViewProps) {
  const v = view ?? {}, throne = useThrone(), body = <KingBody snap={snap} view={v} throne={throne} />;
  // The dethroning fills the screen by itself.
  if (!throne || v.phase === 'dethrone' || !v.phase) return body;
  return (
    <div className="ks-hall">
      <ThroneRoom snap={snap} v={v} short={!!v.answerPt || v.phase === 'intro'} />
      {body}
    </div>
  );
}

/** Everything but the throne room. With it above (`throne`), the ruler and who has answered are already on show. */
function KingBody({ snap, view: v, throne }: { snap: GameViewProps['snap']; view: any; throne: boolean }) {
  const get = usePlayers(snap);
  const nm = (id?: string) => (id ? (get(id)?.name ?? '?') : '?');
  if (v.phase === 'intro')
    return (
      <div className="screen-center ks-intro">
        {!throne && <h1 className="screen-title ks-logo">King of the Skill</h1>}
        <ul className="zo-rules ks-introrules">
          {GAME_BY_ID.kingskill.rules.slice(0, 3).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <IntroCards />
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
  const chip = v.cat && <span className="ks-chip">{CATEGORY_ICONS[v.cat]} {v.catName}</span>;
  const king = throne ? null : v.solo && (
    <div className="ks-king">
      <span className="ks-crown">👑</span>
      <Star p={get(v.solo)} size={150} mood={v.phase === 'question' ? 'think' : undefined} />
      {chip}
    </div>
  );
  switch (v.phase) {
    case 'handoff':
      return (
        <div className="screen-center">
          <p className="ks-chip">
            Round {v.round}/{v.rounds}
          </p>
          {!throne && (
            <div className="ks-king">
              <span className="ks-crown">👑</span>
              <Star p={get(v.solo)} size={300} mood="cheer" />
            </div>
          )}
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
          <div className="ks-tags">{throne && chip}<AnswerStyle q={v.question} />{v.question.graceMs ? <p className="ks-style ks-style-mob">Mob +{v.question.graceMs / 1000} s</p> : null}</div>
          <h1 className="ks-q">{v.question.q}</h1>
          {v.question.options && (
            <ol className="ks-options">
              {v.question.options.map((o: string, k: number) => (
                <li key={k} className="ks-opt-in" style={{ animationDelay: `${200 + k * 120}ms` }}>{o}</li>
              ))}
            </ol>
          )}
          {v.question.run && <RunCards q={v.question} />}
          {v.question.items && <p className="ks-order">{v.question.items.map((x: any) => x.label).join(' · ')}</p>}
          {!v.question.graceMs && v.question.type !== 'closest' && <MobLock readMs={v.question.readMs} seq={v.question.seq} />}
          <Frost wrong={v.wrong ?? []} ms={v.freezeMs} cost={v.cost} name={nm} />
          {!throne && <div className="zo-done">
            {Object.keys(v.scores).map((id) => (
              <Avatar key={id} p={get(id)} size="sm" dim={!v.answered.includes(id)} badge={v.answered.includes(id) ? '✓' : undefined} />
            ))}
          </div>}
        </div>
      );
    case 'dethrone':
      return (
        <Dethrone
          key={v.outcome?.text}
          anim={v.outcome?.anim ?? 'crown'}
          king={get(v.solo)}
          taker={get(v.outcome?.by)}
          title={v.outcome?.kind === 'don-lose' ? 'BUSTED!' : 'DETHRONED!'}
          text={v.outcome?.text ?? ''}
        />
      );
    case 'measure':
    case 'reveal':
    case 'retired': {
      const o = v.outcome;
      // Pins and their rows land together, furthest first; the rows run closest first, so they fill in from the bottom.
      const drops: number[] | undefined = v.drops, rowAt = (i: number, r: any) => (drops ? (v.pins.some((p: any) => p.id === r.id) ? drops[drops.length - 1 - i] * 1000 : 0) : 1100 + i * 90);
      const bad = o?.kind === 'dethroned' || o?.kind === 'don-lose';
      return (
        <div className="screen-center ks-stage">
          {throne ? null : bad ? (
            <div className="ks-king">
              <Avatar p={get(v.solo)} dim />
            </div>
          ) : (
            king
          )}
          {(o?.kind === 'retired' || o?.kind === 'don-win') && <div className="ks-confetti">Retired on top</div>}
          <KsCallout v={v} name={get(v.solo)?.name} />
          <h1 className="ks-q small">{v.question?.q}</h1>
          {v.question?.run ? <RunCards q={v.question} open /> : <h2 className="ks-answer ks-answer-in">✔ {v.answer}</h2>}
          <h2 className={bad ? 'ks-bad' : 'ks-good'}>{o?.text ?? '\u00a0'}</h2>
          {o?.note && <p className="ks-froze">❄️ {o.note}</p>}
          {/* Map and results sit side by side so the whole reveal fits on one screen. */}
          <div className={v.answerPt ? 'ks-revealgrid' : undefined}>
          {v.answerPt && <GeoMap closest={24} pins={[...v.pins.map((p: any, i: number) => ({ at: drops?.[i], lat: p.lat, lon: p.lng, color: get(p.id)?.color, label: get(p.id)?.name })), { lat: v.answerPt.lat, lon: v.answerPt.lng, label: String(v.answer).length < 30 ? v.answer : undefined, star: true, at: drops && 0.6 }]} lines={v.pins.map((_: any, i: number) => [i, v.pins.length])} />}
          <table className="ks-results">
            <tbody>
              {v.results.map((r: any) => (
                <tr key={r.id} className={`ks-row ${r.id === v.solo ? 'solo' : ''}`} style={{ animationDelay: `${rowAt(v.results.indexOf(r), r)}ms` }}>
                  <td>
                    <Avatar p={get(r.id)} size="sm" />
                  </td>
                  {r.marks ? <td className="ks-run-marks">{v.question.run.slice(1).map((_: any, k: number) => <span key={k} className={`ks-mark ${r.marks[k] === true ? 'yes' : r.marks[k] === false ? 'no' : 'void'}`}>{r.marks[k] === true ? '✓' : r.marks[k] === false ? '✗' : '–'}</span>)}</td> : <td><span className={`ks-mark ${r.correct === true ? 'yes' : r.correct === false ? 'no' : ''}`}>{r.correct === true ? '✓' : r.correct === false ? '✗' : ''}</span> {/* A pin is on the map already. */ r.text === '📍' ? '' : r.text}</td>}
                  <td>
                    {r.miss}
                    {r.miss && r.ms != null ? ' · ' : ''}
                    {r.ms != null && <RaceTime ms={r.ms} penaltyMs={r.penaltyMs} delay={1600 + v.results.indexOf(r) * 90} />}
                  </td>
                  <td className={r.points < 0 ? 'ks-minus' : undefined}>{points(r.points)} {r.tag && <b>{r.tag}</b>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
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

/** The three ways to win a question, under the same labels the questions carry, and whether the mob should risk a guess. */
function IntroCards() {
  const cards = [
    { on: [answerStyle({ type: 'choice' })], win: '⚡ Fastest right answer', guess: '❄️ Don’t guess!', why: '−50, and the mob freezes', bad: true },
    { on: [answerStyle({ type: 'typed' })], win: '⚡ Fastest right answer', guess: '👍 Guess away', why: 'Wrong costs nothing' },
    { on: [{ cls: 'closest', text: 'Closest' }, answerStyle({ type: 'closest', kind: 'hilo' })], win: '🎯 Best answer', guess: '👍 Take your time', why: 'Speed only breaks ties' },
  ];
  return (
    <div className="ks-introcards">
      {cards.map((c, k) => (
        <div key={k} className={`ks-introcard ${c.bad ? 'bad' : ''}`} style={{ animationDelay: `${600 + k * 350}ms` }}>
          <div className="ks-tags">{c.on.map((t) => <p key={t.cls} className={`ks-style ks-style-${t.cls}`}>{t.text}</p>)}</div>
          <b>{c.win}</b>
          <div className="ks-introguess"><strong>{c.guess}</strong><span>{c.why}</span></div>
        </div>
      ))}
    </div>
  );
}

/** A higher-or-lower run, left to right: only the first number until the reveal, then the rest turn over in order. */
function RunCards({ q, open }: { q: any; open?: boolean }) {
  return (
    <div className={`ks-run ${open ? 'open' : ''}`}>
      {q.run.map((x: any, k: number) => (
        <div key={k} className={`ks-run-card ${k ? '' : 'first'}`} data-link={k && !open ? (q.up === 'After' ? '◀ ▶' : '▲▼') : undefined} style={{ animationDelay: `${150 + k * 130}ms` }}>
          <span className="ks-run-name">{x.name}</span>
          {open && k > 0 ? (
            <b className="ks-run-val" style={{ animationDelay: `${300 + k * 350}ms` }}><small>{x.higher ? q.up : q.down}</small>{x.text}</b>
          ) : <b>{x.text ?? '?'}</b>}
        </div>
      ))}
    </div>
  );
}

/** A reveal time. With a penalty it plays out: the real time, "+3 s" pops in, then the official time. */
function RaceTime({ ms, penaltyMs, delay }: { ms: number; penaltyMs?: number; delay: number }) {
  const s = (x: number) => `${(x / 1000).toFixed(2)}s`;
  if (!penaltyMs) return <>{s(ms)}</>;
  return (
    <span className="ks-race">
      <span className="ks-race-raw" style={{ animationDelay: `${delay + 700}ms` }}>{s(ms)}</span>
      <span className="ks-race-pen" style={{ animationDelay: `${delay}ms` }}>+{penaltyMs / 1000}s</span>
      <b className="ks-race-new" style={{ animationDelay: `${delay + 700}ms` }}>{s(ms + penaltyMs)}</b>
    </span>
  );
}

/** The gate the mob waits behind: it fills while the question is read, then swings open. */
function MobLock({ readMs, seq }: { readMs: number; seq: number }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
    const t = setTimeout(() => { setOpen(true); playSfx('whoosh'); }, readMs);
    return () => clearTimeout(t);
  }, [readMs, seq]);
  return <div key={seq} className={`ks-gate ${open ? 'open' : ''}`} role="status" aria-label={open ? 'The mob can answer' : 'The mob is waiting'}><i style={{ animationDuration: `${readMs}ms` }} /><span aria-hidden>{open ? '🔓' : '🔒'}</span></div>;
}

/** A wrong guess from the mob: ice creeps in from the edges, with the guilty name on it. */
function Frost({ wrong, ms, cost, name }: { wrong: string[]; ms: number; cost: number; name: (id?: string) => string }) {
  const [on, setOn] = useState(false), n = wrong.length;
  useEffect(() => {
    if (!n) return setOn(false);
    setOn(true);
    callout('FROZEN', { sub: `${name(wrong[n - 1])} ${points(cost)}`, tone: 'cool', burst: 'sparkle' });
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [n]);
  return on ? <div key={n} className="ks-frost" aria-hidden /> : null;
}

/** Situational callouts for a King of the Skill reveal. Renders nothing itself. */
function KsCallout({ v, name }: { v: any; name?: string }) {
  const k = v.outcome?.kind;
  useEffect(() => {
    const t = setTimeout(() => {
      if (k === 'dethroned' || k === 'don-lose') return; // had its own scene
      if (k === 'retired' || k === 'don-win') callout('RETIRED A CHAMPION', { sub: name, tone: 'gold', burst: 'confetti' });
      else if (v.streak >= 3) callout(v.streak >= 5 ? 'UNSTOPPABLE' : 'ON FIRE', { sub: `${v.streak} in a row`, tone: 'hot', burst: 'sparks' });
    }, 900);
    return () => clearTimeout(t);
  }, [v.question?.q, k]);
  return null;
}
