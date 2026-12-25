// Barely Drawn presentation screen.
import { GAME_BY_ID } from '../../../shared/games';
import { useEffect, useState } from 'react';
import { playSfx } from '../../audio';
import { Avatar, PlayerRow, Scoreboard, usePlayers, useScoresTitle } from '../../ui/common';
import { DrawingView } from '../../ui/drawing';
import type { GameViewProps } from '../index';

const MODE_NAME: Record<string, string> = { classic: 'Classic', match: 'Line-up', live: 'Live' };
const TIER_NAME: Record<number, string> = { 100: 'Easy', 150: 'Medium', 200: 'Hard' };

export function BarelyDrawnScreen({ snap, view }: GameViewProps) {
  const get = usePlayers(snap);
  const inGame = snap.players.filter((p) => p.inGame);
  const v = view ?? {};
  let body;
  switch (v.phase) {
    case 'intro':
      body = (
        <div className="screen-center">
          <h1 className="screen-title bd-logo">
            Barely Dra<span className="bd-fade">wn</span>
          </h1>
          <div className="bd-chip">{MODE_NAME[v.mode]} mode · {v.inkMax} ink</div>
          <ul className="bd-rules">
            {GAME_BY_ID.barelydrawn.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
            <li>Your score = prompt value × share who got it × (40% + 60% × ink left).</li>
          </ul>
        </div>
      );
      break;
    case 'pick':
      body = (
        <div className="screen-center">
          <Round v={v} />
          <h1 className="screen-title">Pick a prompt</h1>
          <div className="bd-tiers">
            {[100, 150, 200].map((t) => (
              <div key={t} className={`bd-tier t${t}`}>
                <b>{TIER_NAME[t]}</b>
                <span>{t} pts</span>
              </div>
            ))}
          </div>
          <PlayerRow players={inGame} done={v.done} />
        </div>
      );
      break;
    case 'draw':
      body = (
        <div className="screen-center">
          <Round v={v} />
          <h1 className="screen-title">Draw! Save your ink.</h1>
          <div className="bd-tanks">
            {inGame.map((p) => (
              <div key={p.id} className={`bd-tank ${v.done?.includes(p.id) ? 'done' : ''}`}>
                <div className="bd-tank-glass">
                  <div className="bd-tank-fill" style={{ height: `${v.ink?.[p.id] ?? 100}%` }} />
                </div>
                <Avatar p={p} size="sm" />
              </div>
            ))}
          </div>
        </div>
      );
      break;
    case 'guess':
    case 'liveDraw':
    case 'liveGuess': {
      const e = v.entry;
      const live = v.phase === 'liveDraw';
      if (v.mode === 'live' && v.entries?.length > 1) {
        body = (
          <div className="bd-stage">
            <div className="bd-head">
              <span className="bd-chip">Turn {v.n} of {v.total} · two artists at once</span>
              <h2 className="bd-duo-title">{v.phase === 'liveGuess' ? 'Pencils down. Last guesses!' : 'Guess either one on your phone!'}</h2>
            </div>
            <div className="bd-duo-screen">
              {v.entries.map((x: any, i: number) => (
                <div key={x.pad} className={`bd-duo-card ${x.done ? 'done' : ''}`} style={{ animationDelay: `${i * 0.15}s` }}>
                  <div className="bd-head">
                    <span className="bd-letter">{x.label ?? 'AB'[i]}</span>
                    <span className={`bd-value t${x.value}`}>{TIER_NAME[x.value]} · {x.value}</span>
                  </div>
                  <div className="bd-art">
                    <DrawingView id={x.pad} live={live} />
                    <div className="bd-by">
                      by <Avatar p={get(x.artist)} size="sm" />
                      {x.done && live && <small className="bd-approved">pencil down</small>}
                    </div>
                    <InkBar pct={x.ink} />
                  </div>
                  <div className="bd-got">
                    {x.correct.length === 0 && <span className="hint">Nobody yet…</span>}
                    {x.correct.map((id: string) => (
                      <div key={id} className="bd-got-one">
                        <Avatar p={get(id)} size="sm" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
        break;
      }
      body = (
        <div className="bd-stage">
          <div className="bd-head">
            <span className="bd-chip">
              {v.mode === 'live' ? `Turn ${v.n} of ${v.total}` : `Drawing ${v.n} of ${v.total}`}
            </span>
            <span className={`bd-value t${e.value}`}>{TIER_NAME[e.value]} · {e.value}</span>
          </div>
          <div className="bd-main">
            <div className="bd-art">
              <DrawingView id={e.pad} live={live} />
              <div className="bd-by">
                by <Avatar p={get(e.artist)} size="sm" />
              </div>
              {v.mode === 'live' && <InkBar pct={v.inkLeft} />}
            </div>
            <div className="bd-side">
              <h2>{v.phase === 'liveGuess' ? 'Pencils down. Last guesses!' : 'What is it?'}</h2>
              <p className="hint">Type your guess on your phone{v.mode === 'live' ? '. Faster is worth more.' : '. Guess as often as you like.'}</p>
              <h3>Got it</h3>
              <div className="bd-got">
                {e.correct.length === 0 && <span className="hint">Nobody yet…</span>}
                {e.correct.map((id: string) => (
                  <div key={id} className="bd-got-one">
                    <Avatar p={get(id)} size="sm" />
                    {e.approved.includes(id) && <small className="bd-approved">approved by artist</small>}
                  </div>
                ))}
              </div>
              {v.wrong?.length > 0 && (
                <>
                  <h3>Guesses</h3>
                  <div className="bubble-row bd-live-guesses">
                    {v.wrong.map((g: { player: string; text: string }, i: number) => (
                      <span key={i} className="bd-wrong-one">
                        “{g.text}” <small>{get(g.player)?.name}</small>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      );
      break;
    }
    case 'reveal': {
      if (v.entries?.length > 1) {
        body = (
          <div className="bd-stage">
            <div className="bd-head">
              <span className="bd-chip">They were…</span>
            </div>
            <div className="bd-duo-screen">
              {v.entries.map((x: any, i: number) => (
                <div key={x.pad} className="bd-duo-card revealed" style={{ animationDelay: `${i * 0.6}s` }}>
                  <div className="bd-art">
                    <DrawingView id={x.pad} replay />
                    <div className="bd-by">
                      by <Avatar p={get(x.artist)} size="sm" />
                    </div>
                  </div>
                  <h1 className="bd-answer" style={{ animationDelay: `${0.4 + i * 0.6}s` }}>{x.prompt}</h1>
                  <p className="bd-duo-math">
                    {x.value} × {x.correct.length}/{x.eligible} × {(0.4 + 0.6 * (x.inkLeft / 100)).toFixed(2)} = <b>{x.artistPts}</b>
                  </p>
                  <div className="bd-got">
                    {x.correct.map((id: string) => (
                      <div key={id} className="bd-got-one">
                        <Avatar p={get(id)} size="sm" badge={`+${x.points[id]}`} />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
        break;
      }
      const e = v.entry;
      const frac = e.eligible ? e.correct.length / e.eligible : 0;
      body = (
        <div className="bd-stage">
          <div className="bd-head">
            <span className="bd-chip">It was…</span>
          </div>
          <div className="bd-main">
            <div className="bd-art">
              <DrawingView id={e.pad} replay />
              <div className="bd-by">
                by <Avatar p={get(e.artist)} size="sm" />
              </div>
            </div>
            <div className="bd-side">
              <h1 className="bd-answer">{e.prompt}</h1>
              <div className="bd-math steps">
                <div>
                  <b>{e.value}</b>
                  <small>{TIER_NAME[e.value]}</small>
                </div>
                <span>×</span>
                <div>
                  <b>{Math.round(frac * 100)}%</b>
                  <small>
                    {e.correct.length}/{e.eligible} got it
                  </small>
                </div>
                <span>×</span>
                <div>
                  <b>{(0.4 + 0.6 * (e.inkLeft / 100)).toFixed(2)}</b>
                  <small>{e.inkLeft}% ink left</small>
                </div>
                <span>=</span>
                <div className="bd-total">
                  <b><Tally to={e.artistPts} wait={2900} /></b>
                  <small>for the artist</small>
                </div>
              </div>
              <div className="bd-got">
                {e.correct.map((id: string, i: number) => (
                  <div key={id} className="bd-got-one" style={{ animationDelay: `${1300 + i * 130}ms` }}>
                    <Avatar p={get(id)} size="sm" badge={`+${e.points[id]}`} />
                    {e.approved.includes(id) && <small className="bd-approved">accepted “{e.guesses?.[id]?.at(-1)}”</small>}
                  </div>
                ))}
              </div>
              <WrongGuesses guesses={e.guesses} approved={e.approved} get={get} />
            </div>
          </div>
        </div>
      );
      break;
    }
    case 'lineup':
      body = (
        <div className="bd-stage">
          <div className="bd-head">
            <Round v={v} />
            <span className="bd-chip">
              Drawing {v.n} of {v.total}: pick its prompt
            </span>
          </div>
          <div className="bd-lineup">
            <div className="bd-lineup-item bd-lineup-one" key={v.drawing.label}>
              <span className="bd-letter">{v.drawing.label}</span>
              <DrawingView id={v.drawing.pad} />
            </div>
            <div className="bd-options">
              <h3>Prompts</h3>
              {v.options.map((o: string) => (
                <div key={o} className="bd-option">
                  {o}
                </div>
              ))}
            </div>
          </div>
          <PlayerRow players={inGame.filter((p: any) => p.id !== v.drawing.artist)} done={v.done} />
        </div>
      );
      break;
    case 'board':
      body = (
        <div className="bd-stage">
          <div className="bd-head">
            <Round v={v} />
            <span className="bd-chip">Match every drawing to its prompt on your phone</span>
          </div>
          <div className="bd-board">
            <div className="drawing-grid" style={{ gridTemplateColumns: `repeat(${cols(v.drawings.length)}, 1fr)` }}>
              {v.drawings.map((d: any, i: number) => (
                <div key={d.label} className="bd-lineup-item bd-board-card" style={{ animationDelay: `${i * 0.08}s` }}>
                  <span className="bd-letter">{d.label}</span>
                  <DrawingView id={d.pad} />
                </div>
              ))}
            </div>
            <div className="bd-options">
              <h3>Prompts</h3>
              {v.options.map((o: string, i: number) => (
                <div key={o} className="bd-option" style={{ animationDelay: `${0.3 + i * 0.05}s` }}>
                  {o}
                </div>
              ))}
              <p className="hint">{v.decoys > 0 ? `${v.decoys} of these were never drawn.` : 'No decoys: every prompt was drawn.'}</p>
            </div>
          </div>
          <PlayerRow players={inGame} done={v.done} />
        </div>
      );
      break;
    case 'lineupReveal':
      body = <LineupReveal v={v} get={get} />;
      break;
    case 'livePick':
      body = (
        <div className="screen-center">
          <Round v={v} />
          <div className="bd-pickers">
            {(v.artists ?? [v.artist]).map((a: string, i: number) => (
              <div key={a} className={`bd-picker ${v.picked?.includes(a) ? 'picked' : ''}`} style={{ animationDelay: `${i * 0.15}s` }}>
                <Avatar p={get(a)} size="lg" />
                <small>{v.picked?.includes(a) ? 'Ready!' : 'Choosing…'}</small>
              </div>
            ))}
          </div>
          <h1 className="screen-title">
            {(v.artists ?? [v.artist]).map((a: string) => get(a)?.name).join(' & ')} {(v.artists?.length ?? 1) > 1 ? 'are picking prompts…' : 'is picking a prompt…'}
          </h1>
        </div>
      );
      break;
    case 'scores':
      body = (
        <div className="screen-center">
          <ScoresTitle snap={snap} round={v.round} rounds={v.rounds} deltas={v.deltas} />
          <Scoreboard snap={snap} deltas={v.deltas} />
        </div>
      );
      break;
    default:
      body = <div className="screen-center" />;
  }
  return <div className="game bd">{body}</div>;
}

/** A number that waits its turn, then runs up. */
function Tally({ to, wait }: { to: number; wait: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const calm = document.documentElement.classList.contains('calm');
    let step: number | undefined;
    const start = window.setTimeout(() => {
      if (calm || !to) return setN(to);
      playSfx('coin');
      let k = 0;
      step = window.setInterval(() => { k++; setN(Math.round((to * k) / 18)); if (k >= 18) clearInterval(step); }, 35);
    }, calm ? 0 : wait);
    return () => { clearTimeout(start); clearInterval(step); };
  }, [to, wait]);
  return <>{n}</>;
}

/** Milliseconds each drawing has to itself before they all go up together. The server leaves 2.5 s a drawing, plus 6. */
const EACH = 2500;
/** The answers one at a time: each drawing is redrawn, then stamped with what it was and who knew. */
function LineupReveal({ v, get }: { v: any; get: ReturnType<typeof usePlayers> }) {
  const [at, setAt] = useState(0), n = v.drawings.length, calm = document.documentElement.classList.contains('calm');
  useEffect(() => {
    if (calm) return setAt(n);
    const t = window.setInterval(() => setAt((k) => k + 1), EACH);
    return () => clearInterval(t);
  }, [n]);
  const d = v.drawings[at];
  useEffect(() => {
    if (!d) return;
    const t = setTimeout(() => playSfx(d.correct.length ? 'correct' : 'buzz'), 1100);
    return () => clearTimeout(t);
  }, [at]);
  if (d)
    return (
      <div className="bd-stage">
        <div className="bd-head"><span className="bd-chip">Drawing {at + 1} of {n}</span></div>
        <div className="bd-main bd-one" key={d.label}>
          <div className="bd-art">
            <DrawingView id={d.pad} replay />
            <div className="bd-by">by <Avatar p={get(d.artist)} size="sm" /></div>
          </div>
          <div className="bd-side">
            <h1 className="bd-answer late">{d.prompt}</h1>
            <h3 className="bd-who">{d.correct.length ? `${d.correct.length} of ${d.eligible} got it` : 'Nobody got it'}</h3>
            <div className="bd-got">
              {d.correct.map((id: string, i: number) => <div key={id} className="bd-got-one" style={{ animationDelay: `${1300 + i * 90}ms` }}><Avatar p={get(id)} size="sm" /></div>)}
            </div>
            <div className="bd-math"><div><b>{d.inkLeft}%</b><small>ink left</small></div><span>→</span><div className="bd-total"><b><Tally to={d.artistPts} wait={1500} /></b><small>for the artist</small></div></div>
          </div>
        </div>
      </div>
    );
  return (
    <div className="bd-stage">
      <div className="bd-head">
        <span className="bd-chip">All together</span>
        {v.decoys?.length > 0 && <span className="hint">Never drawn: {v.decoys.join(', ')}</span>}
      </div>
      <div className="drawing-grid bd-fit" style={{ gridTemplateColumns: `repeat(${cols(n)}, 1fr)`, '--rows': Math.ceil(n / cols(n)) } as React.CSSProperties}>
        {v.drawings.map((x: any, i: number) => (
          <div key={x.label} className="bd-lineup-item revealed" style={{ animationDelay: `${i * 0.07}s` }}>
            <span className="bd-letter">{x.label}</span>
            <DrawingView id={x.pad} />
            <div className="bd-card-foot">
              <b>{x.prompt}</b>
              <span>{x.correct.length}/{x.eligible} · {x.inkLeft}% ink · <Avatar p={get(x.artist)} size="sm" showName={false} /> +{x.artistPts}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function cols(n: number) {
  return n <= 2 ? n : n <= 4 ? 2 : n <= 6 ? 3 : 4;
}

function Round({ v }: { v: any }) {
  return v.rounds > 1 ? (
    <span className="bd-chip">
      Round {v.round} of {v.rounds}
    </span>
  ) : null;
}

function InkBar({ pct }: { pct: number }) {
  return (
    <div className="ink bd-inkbar">
      <div className="ink-fill" style={{ width: `${pct}%`, background: pct > 35 ? '#2a9d8f' : pct > 15 ? '#f4a261' : '#e63946' }} />
      <span>{pct}% ink left</span>
    </div>
  );
}

function WrongGuesses({ guesses, approved = [], get }: { guesses: Record<string, string[]>; approved?: string[]; get: ReturnType<typeof usePlayers> }) {
  // An approved player's last guess is the accepted one: it is shown with their points, not here.
  const all = Object.entries(guesses ?? {}).flatMap(([id, list]) => (approved.includes(id) ? list.slice(0, -1) : list).map((t) => ({ id, t })));
  if (!all.length) return null;
  return (
    <div className="bd-wrong">
      <h3>Nice tries</h3>
      <div className="bubble-row">
        {all.slice(0, 12).map((g, i) => (
          <span key={i} className="bd-wrong-one">
            “{g.t}” <small>{get(g.id)?.name}</small>
          </span>
        ))}
      </div>
    </div>
  );
}

function ScoresTitle({ snap, round, rounds, deltas }: { snap: GameViewProps['snap']; round: number; rounds: number; deltas?: Record<string, number> }) {
  return <h1 className="screen-title">{useScoresTitle(snap, round, rounds, deltas)}</h1>;
}
