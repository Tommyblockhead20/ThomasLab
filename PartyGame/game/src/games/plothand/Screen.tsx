// Plotpourri presentation screen (internal id: plothand).
import { Avatar, Scoreboard, StandingsLine, useNow, usePlayers } from '../../ui/common';
import { useEffect, useState } from 'react';
import { countOne } from '../../../shared/text';
import type { GameViewProps } from '../index';
import { StoryShelf, StoryTime, useShelf, useStorybook, useWritingRoom, WritingRoom } from './Storybook';
import { Tour } from './Tour';
import { TurnClock } from './TurnClock';

const MODE_LABEL: Record<string, string> = { teams: 'Team stories', rotate: 'Pass-along stories', owners: 'Secret owners' };

export function PlotHandScreen({ snap, view }: GameViewProps) {
  const get = usePlayers(snap);
  const v = view ?? {};
  const book = useStorybook(), desks = useWritingRoom(), shelf = useShelf();
  const inGame = snap.players.filter((p) => p.inGame);
  const roundChip = v.round ? (
    <span className="ph-chip">
      Round {v.round} of {v.rounds} · {MODE_LABEL[v.mode]}
    </span>
  ) : null;
  const done = (ids: string[] = [], only?: string[]) => (
    <div className="ph-done">
      {inGame.filter((p) => !only || only.includes(p.id)).map((p) => (
        <Avatar key={p.id} p={p} size="sm" dim={!ids.includes(p.id)} badge={ids.includes(p.id) ? '✓' : undefined} />
      ))}
    </div>
  );

  switch (v.phase) {
    case 'intro':
      return <Tour snap={snap} v={v} />;
    case 'custom':
      return (
        <div className="screen-center">
          {roundChip}
          <h1 className="screen-title ph-prompt">{v.prompt || 'Pick your plot card'}</h1>
          {v.teams ? <Teams teams={v.teams} get={get} done={v.done ?? []} /> : done(v.done)}
        </div>
      );
    case 'write':
      if (v.mode === 'teams')
        return (
          <div className="ph-stage">
            {roundChip}
            <h1 className="ph-prompt">{v.prompt}</h1>
            {desks && <WritingRoom snap={snap} v={v} />}
            <div className={`ph-columns ${desks ? 'bays' : ''}`} style={desks ? { gridTemplateColumns: `repeat(${(v.teams ?? []).length}, minmax(0, 1fr))` } : undefined}>
              {(v.teams ?? []).map((t: any) => (
                <div key={t.id} className="ph-col">
                  {!desks && <div className="ph-members">
                    {t.team.map((id: string) => (
                      <Avatar key={id} p={get(id)} size="sm" dim={id !== t.turn} badge={id === t.turn ? '✍️' : undefined} />
                    ))}
                  </div>}
                  <div className="ph-count">{countOne(`${t.words} words`)}</div>
                  <TurnClock key={t.turnEnds} ends={t.turnEnds} total={t.turnMs} label={get(t.turn)?.name} />
                  <p className="ph-last">{t.last ? `…${t.last}` : 'Just getting started'}</p>
                </div>
              ))}
            </div>
          </div>
        );
      return (
        <div className="screen-center">
          {roundChip}
          {desks && <WritingRoom snap={snap} v={v} />}
          <h1 className="screen-title">
            Turn {v.turn} of {v.turns}
          </h1>
          <div className="ph-mini-stories">
            {(v.stories ?? []).map((s: any) => (
              <div key={s.id} className="ph-mini-story">
                <b>{s.title}</b>
                <span>{countOne(`${s.words} words`)}</span>
              </div>
            ))}
          </div>
          {!desks && done(v.done, v.writers)}
        </div>
      );
    case 'read':
      if (book) return <StoryTime snap={snap} v={v} />;
      return (
        <div className="ph-stage ph-reading">
          <span className="ph-chip">
            Story {v.idx} of {v.total}
          </span>
          <h1 className="ph-prompt">{v.story?.title}</h1>
          {v.reader && <p className="ph-reader">🎤 {v.reader} is reading this one aloud</p>}
          <p className="ph-text">{v.story?.text}</p>
          {v.story?.team && (
            <div className="ph-members">
              {v.story.team.map((id: string) => (
                <Avatar key={id} p={get(id)} size="sm" />
              ))}
            </div>
          )}
        </div>
      );
    case 'score':
      return <Tally key={v.idx} v={v} />;
    case 'vote':
      return (
        <div className="screen-center">
          {roundChip}
          <h1 className="screen-title">{v.kind === 'stars' ? "Rate the other team's story" : 'Vote on your phones'}</h1>
          {shelf ? <StoryShelf v={v} /> : <div className="ph-mini-stories">
            {(v.stories ?? []).map((s: any) => (
              <div key={s.id} className="ph-mini-story">
                <b>{s.title}</b>
                <span>{countOne(`${s.words} words`)}</span>
              </div>
            ))}
          </div>}
          {done(v.done)}
        </div>
      );
    case 'results': {
      const r = v.result ?? {};
      const title = (id: string) => v.stories?.find((s: any) => s.id === id)?.title ?? '';
      return (
        <div className="ph-stage">
          {roundChip}
          {r.empty && <h1 className="screen-title">Nobody wrote anything. Bold.</h1>}
          {r.free && (
            <div className="ph-free">
              <h1 className="screen-title">Tonight's stories</h1>
              {r.stories.map((s: any, i: number) => (
                <div key={s.id} className="ph-free-story" style={{ animationDelay: `${i * 0.25}s` }}>
                  <b>{s.title}</b>
                  <p>{s.text}</p>
                  <small>{s.by.map((id: string) => get(id)?.name).join(', ')}</small>
                </div>
              ))}
            </div>
          )}
          {r.teams && (
            <div className="ph-results">
              {r.teams
                .slice()
                .sort((a: any, b: any) => b.pts - a.pts)
                .map((t: any) => (
                  <div key={t.id} className="ph-result-row">
                    <div className="ph-members">
                      {t.team.map((id: string) => (
                        <Avatar key={id} p={get(id)} size="sm" />
                      ))}
                    </div>
                    <div className="ph-bar" style={{ width: `${Math.max(4, (t.pts / Math.max(1, ...r.teams.map((x: any) => x.pts))) * 100)}%` }} />
                    <b>{t.pts}</b>
                    <TeamCalc t={t} stars={r.kind === 'stars'} />
                  </div>
                ))}
            </div>
          )}
          {r.sentences && (
            <>
              <h2>Funniest lines</h2>
              <ol className="ph-winners">
                {r.sentences.map((s: any, i: number) => (
                  <li key={i}>
                    “{s.text}” <small>{s.votes} votes · {s.by.map((id: string) => get(id)?.name).join(', ')}</small>
                  </li>
                ))}
              </ol>
              {r.favorite && (
                <p className="screen-sub">
                  Favorite story: <b>{r.favorite.title}</b> ({r.favorite.votes} votes)
                </p>
              )}
              {r.owners && (
                <p className="ph-owners">
                  Owners revealed:{' '}
                  {r.owners.map((o: any) => (
                    <span key={o.id}>
                      {get(o.owner)?.name} owned “{title(o.id)}” (+{o.pts}){' '}
                    </span>
                  ))}
                </p>
              )}
            </>
          )}
          {v.rounds > 1 && <StandingsLine snap={snap} round={v.round} rounds={v.rounds} deltas={v.deltas} />}
          <Scoreboard snap={snap} deltas={v.deltas} />
        </div>
      );
    }
    default:
      return null;
  }
}

function Teams({ teams, get, done }: { teams: string[][]; get: ReturnType<typeof usePlayers>; done: string[] }) {
  return (
    <div className="ph-teams">
      {teams.map((t, i) => (
        <div key={i} className="ph-team">
          {t.map((id) => (
            <Avatar key={id} p={get(id)} size="sm" dim={!done.includes(id)} badge={done.includes(id) ? '✓' : undefined} />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Stew pot: after a story is read, its scored words drop one by one into a bubbling pot and the
 * pot's total climbs. Votes then multiply that total (shown on the results screen).
 */
function Tally({ v }: { v: any }) {
  const words: { w: string; by?: string; kind: string; pts: number }[] = (v.tally?.words ?? []).filter((x: any) => x.kind !== 'free');
  const now = useNow(80);
  const [t0] = useState(now);
  const step = Math.min(420, 6500 / Math.max(1, words.length));
  const DROP = 900; // ms for a chip to fall into the pot (counted once it lands)
  const launched = Math.min(words.length, Math.floor((now - t0) / step) + 1);
  const landed = Math.max(0, Math.min(words.length, Math.floor((now - t0 - DROP) / step) + 1));
  const total = words.slice(0, landed).reduce((a, b) => a + b.pts, 0);
  const doneCooking = landed >= words.length && words.length > 0;
  const [bump, setBump] = useState(0);
  useEffect(() => setBump((b) => b + 1), [total]);
  const heat = Math.min(1, landed / Math.max(8, words.length));
  return (
    <div className="ph-stage ph-tally">
      <span className="ph-chip">
        Story {v.idx} of {v.total} · into the pot
      </span>
      <h1 className="ph-prompt">{v.story?.title}</h1>
      <div className="ph-stew">
        {words.slice(Math.max(0, launched - 7), launched).map((x, k) => {
          const i = Math.max(0, launched - 7) + k;
          const dx = ((i * 37) % 9) - 4; // deterministic scatter, -4..4
          return (
            <span key={i} className={`ph-drop ${x.kind}`} style={{ ['--dx' as any]: `${dx * 22}px`, ['--rot' as any]: `${dx * 7}deg` }}>
              {x.w}
              {x.by && <small>{x.by}</small>}
            </span>
          );
        })}
        <svg className={`ph-pot ${doneCooking ? 'done' : ''}`} viewBox="0 0 300 252" aria-hidden>
          <defs>
            <linearGradient id="ph-pot-g" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#5b6470" />
              <stop offset="1" stopColor="#23272e" />
            </linearGradient>
            <radialGradient id="ph-stew-g" cx="0.5" cy="0.4" r="0.7">
              <stop offset="0" stopColor="#f6c35a" />
              <stop offset="1" stopColor="#c0612b" />
            </radialGradient>
          </defs>
          {[0, 1, 2].map((k) => (
            <path key={k} className="ph-steam" style={{ animationDelay: `${k * 0.7}s`, opacity: 0.25 + heat * 0.6 }} d={`M${110 + k * 40} 70 q-14 -22 0 -40 q14 -18 0 -36`} />
          ))}
          {/* back to front: the fire, the feet, the handles, the inside, the stew, then the front of the pot with its lip */}
          <g className="ph-flame">{[[92, 26], [122, 34], [152, 40], [182, 34], [210, 26]].map(([x, h]) => <g key={x}><path d={`M${x - 15} 248 Q${x - 18} ${248 - h * 0.6} ${x} ${244 - h} Q${x + 18} ${248 - h * 0.6} ${x + 15} 248 Z`} fill="#ff7b2e" /><path d={`M${x - 7} 248 Q${x - 9} ${248 - h * 0.35} ${x} ${246 - h * 0.6} Q${x + 9} ${248 - h * 0.35} ${x + 7} 248 Z`} fill="#ffd257" /></g>)}</g>
          <path d="M78 196 L66 236 M222 196 L234 236" stroke="#23272e" strokeWidth="13" strokeLinecap="round" />
          <path d="M20 104 h-10 q-8 0 -8 9 t8 9 h16 M280 104 h10 q8 0 8 9 t-8 9 h-16" fill="none" stroke="#3a4049" strokeWidth="8" strokeLinecap="round" />
          <ellipse cx="150" cy="86" rx="130" ry="27" fill="#1a1e24" />
          <ellipse cx="150" cy="91" rx="119" ry="20" fill="url(#ph-stew-g)" />
          {Array.from({ length: 7 }, (_, k) => (
            <circle key={k} className="ph-bubble" cx={60 + k * 30} cy={91 + ((k * 7) % 9) - 4} r={5 + ((k * 3) % 5)} style={{ animationDelay: `${(k * 0.37) % 1.4}s`, animationDuration: `${1.6 - heat * 0.8}s` }} />
          ))}
          {/* the spoon goes round behind the lip, and every word that lands makes a splash */}
          <g className="ph-spoon" style={{ animationDuration: `${3.4 - heat * 1.7}s` }}><path d="M0 0 L26 -84" stroke="#8a5a2c" strokeWidth="9" strokeLinecap="round" /><path d="M3 -8 L25 -80" stroke="#c98b4d" strokeWidth="3" strokeLinecap="round" /></g>
          {bump > 1 && <g key={bump} className="ph-splash">
            <ellipse cx="150" cy="91" rx="46" ry="8" fill="none" stroke="#ffe39a" strokeWidth="4" />
            {[[-52, -46], [-30, -70], [-8, -84], [16, -76], [36, -62], [56, -40]].map(([x, y], i) => <circle key={x} className="drop" cx="150" cy="88" r={i % 2 ? 6 : 4.5} fill="#f2a93c" style={{ '--x': `${x}px`, '--y': `${y}px` } as React.CSSProperties} />)}
          </g>}
          <path d="M18 86 C18 180 82 216 150 216 S282 180 282 86 A132 28 0 0 1 18 86 Z" fill="url(#ph-pot-g)" />
          <path d="M36 122 C44 160 66 184 92 196" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".14" />
          <ellipse cx="150" cy="86" rx="132" ry="28" fill="none" stroke="#8a939e" strokeWidth="8" />
        </svg>
        <div key={bump} className="ph-tally-total">
          {total}
          <small> word pts</small>
        </div>
      </div>
      <p className={`ph-stew-note ${doneCooking ? 'on' : ''}`}>
        {countOne(`${words.length} words`)} in the stew. The votes will multiply it.
      </p>
    </div>
  );
}

/** Team results line: "N words × share = pts", revealed piece by piece. */
function TeamCalc({ t, stars }: { t: any; stars: boolean }) {
  const share = stars ? `${t.stars}★ / 5` : `${t.votes}/${t.eligible} votes`;
  return (
    <small className="ph-calc">
      <span style={{ animationDelay: '0.2s' }}>🍲 {countOne(`${t.words ?? 0} words`)}</span>
      <span style={{ animationDelay: '0.9s' }}> × {share}</span>
      <span className="eq" style={{ animationDelay: '1.6s' }}> = {t.pts}</span>
    </small>
  );
}
