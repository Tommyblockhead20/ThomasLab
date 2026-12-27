// Botched presentation screen: build status, robot gallery, event playback and results.
import { useEffect, useRef } from 'react';
import { GAME_BY_ID } from '../../../shared/games';
import { COURSE, EVENT_BY_ID, JUMP, PARTS, PART_BY_ID, POND, ST, hillAngle, partsOf, type EventDef, type Robot } from '../../../shared/botched-rules';
import type { PlayerInfo } from '../../../shared/types';
import { Avatar, Scoreboard, StandingsLine, usePlayers } from '../../ui/common';
import { PartyStage } from '../../ui/PartyStage';
import type { GameViewProps } from '../index';
import { Shed } from './Shed';
import { RobotPic, RobotSide, lerpFrame, usePlayback } from './Robot';
import { Robot3D, Stadium, loadStadium3D, type Fan } from './Stadium';
import { CourseArt, PartArt } from './WorkshopArt';

type Get = ReturnType<typeof usePlayers>;
const STAGE_NAME = { heat1: 'Heat 1', heat2: 'Heat 2', final: 'Final' } as const;

export function BotchedScreen({ snap, view }: GameViewProps) {
  const v = view ?? {};
  useEffect(loadStadium3D, []);
  const getOne = usePlayers(snap);
  // Shared robots are keyed by the team lead; show them as "A & B" everywhere (gallery, stadium, results).
  const teams: Record<string, string[]> = v.teams ?? {};
  const get: Get = (id) => {
    const p = getOne(id);
    const m = id ? teams[id] : undefined;
    return p && m ? { ...p, name: m.map((x) => getOne(x)?.name ?? '?').join(' & ') } : p;
  };
  const ids: string[] = snap.players.filter((p) => p.inGame).map((p) => p.id);
  /** Everyone playing, for the stands; each cheers for their own robot when it is in this run. */
  const crowdFor = (runIds: string[]): Fan[] =>
    snap.players.filter((p) => p.inGame).map((p) => ({ p, at: runIds.findIndex((id) => id === p.id || teams[id]?.includes(p.id)) }));
  const live = v.phase === 'run' || (v.phase === 'fight' && v.sim) ? EVENT_BY_ID[v.sim.event as 'drag'] : v.phase === 'live' ? EVENT_BY_ID.manual : undefined;
  const completed: string[] = (v.done ?? []).filter((event: string) => event !== live?.id);
  /** One strip along the top: which competition, what is going on, and what has been run. */
  const top = (title?: React.ReactNode) => (
    <header className="bt-top">
      <div className="bt-round">
        <b>Competition {Math.max(1, v.round)} / {v.total}</b>
        {v.worth && <small>{v.worth} pts per place</small>}
      </div>
      {live && <h2 className="bt-sub bt-event-title">
        <CourseArt event={live.id} size={69} /> {live.name}
        {(v.sim ?? v.live)?.stage && <span className={`bt-stage-tag ${(v.sim ?? v.live).stage}`}>{STAGE_NAME[(v.sim ?? v.live).stage as 'final']}</span>}
      </h2>}
      {title && <h2 className="bt-sub bt-title">{title}</h2>}
      {!!completed.length && <div className="bt-event-history">{completed.map(e => (
        <span key={e} className="bt-chip dim">
          {EVENT_BY_ID[e as 'drag'].name}
        </span>
      ))}</div>}
    </header>
  );
  switch (v.phase) {
    case 'intro':
      return (
        <div className="screen-center bt-intro">
          <h1 className="screen-title bt-logo">Botched</h1>
          <ul className="bt-rules">
            {GAME_BY_ID.botched.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <PartsLegend />
        </div>
      );
    case 'build':
    case 'modify':
      return (
        <div className="bt-stage bt-pit-stage">
          {top(v.phase === 'build' ? 'Robots under construction' : v.crown ? 'One robot, all three courses' : 'Last-minute tinkering')}
          {v.phase === 'modify' && <Candidates list={v.candidates} />}
            <div className="bt-ready" aria-label="Builder status" data-many={ids.length > (v.phase === 'modify' ? 5 : 8) || undefined} style={{ '--cols': ids.length <= 5 ? ids.length : Math.ceil(ids.length / (ids.length > 10 ? 3 : 2)) } as React.CSSProperties}>
            {ids.map((id, i) => (
              <div className="bt-pit-player" data-ready={v.ready?.includes(id) ?? false} key={id}>
                <Avatar p={getOne(id)} size="sm" showName={false} />
                <b>{getOne(id)?.name ?? 'Builder'}</b>
                <small>{v.ready?.includes(id) ? 'Ready' : 'Building'}</small>
                <Shed ready={!!v.ready?.includes(id)} color={getOne(id)?.color ?? '#888'} n={i} />
              </div>
            ))}
          </div>
        </div>
      );
    case 'lobby':
    case 'vote':
      return (
        <div className="bt-stage">
          {top(v.crown ? 'Triple Crown: vote for two. The top three all run!' : v.phase === 'lobby' ? 'Negotiate! Which event should it be?' : 'Vote on your phone')}
          <Candidates list={v.candidates} />
          <Gallery robots={v.robots} get={get} ready={v.phase === 'vote' ? v.ready : undefined} changed={v.changed} />
        </div>
      );
    case 'run':
      return (
        <div className="bt-stage bt-run" data-event={v.sim.event}>
          {top()}
          <Playback sim={v.sim} robots={v.robots} get={get} crowd={crowdFor(v.sim.ids)} />
          {!!Object.keys(v.tally ?? {}).length && <small className="bt-tally">Votes · {Object.entries(v.tally as Record<string, number>).map(([e, n]) => `${EVENT_BY_ID[e as 'drag'].name} ${n}`).join(' · ')}</small>}
        </div>
      );
    case 'fight':
      return (
        <div className="bt-stage bt-run" data-event={v.sim?.event}>
          {top()}
          {v.sim && <FightLive key={`${v.round}-${v.sim.event}-${v.sim.stage ?? ''}`} sim={v.sim} robots={v.robots} get={get} crowd={crowdFor(v.sim.ids)} />}
          {v.sim && <small className="bt-tally">Driving by phone · {v.sim.drivers.map((id: string) => get(id)?.name).join(' · ')}</small>}
        </div>
      );
    case 'live':
      return (
        <div className="bt-stage bt-run" data-event="manual">
          {top()}
          {v.live && <ManualLive live={v.live} get={get} />}
        </div>
      );
    case 'heat':
      return (
        <div className="bt-stage">
          {top(<>{EVENT_BY_ID[v.event as 'drag'].name} <span className={`bt-stage-tag ${v.stage}`}>{STAGE_NAME[v.stage as 'final']}</span></>)}
          <ol className="bt-places bt-heat">
            {v.rows.map((r: any, k: number) => (
              <li key={r.id} className={r.through ? 'through' : 'out'} style={{ animationDelay: `${0.15 + k * 0.12}s` }}>
                <b>{r.place}.</b> <Avatar p={get(r.id)} size="sm" showName={false} /> <span>{get(r.id)?.name}</span>
                <Robot3D robot={v.robots[r.id]} color={get(r.id)?.color ?? '#888'} size={v.rows.length > 6 ? 70 : 100} />
                <small>{r.label}</small>
                {r.through && <span className="bt-through">Into the final</span>}
              </li>
            ))}
          </ol>
          <p className="hint">{v.next === 'heat2' ? 'Heat 2 is next.' : 'Next up: the final.'}</p>
        </div>
      );
    case 'results':
      return (
        <div className="bt-stage">
          {top(`${EVENT_BY_ID[v.event as 'drag'].name} results`)}
          <div className={`bt-results${v.results.length > 6 ? ' many' : ''}`}>
            <ol className="bt-places">
              {v.results.map((r: any) => (
                <li key={r.id}>
                  <b>{r.place}.</b> <Avatar p={get(r.id)} size="sm" showName={false} /> <span>{get(r.id)?.name}</span>
                  <Robot3D robot={v.robots[r.id]} color={get(r.id)?.color ?? '#888'} size={v.results.length > 8 ? 54 : v.results.length > 6 ? 66 : 110} />
                  <small>{r.label}</small>
                  <span className="bt-pts">+{Math.round(r.points)}{!!r.sponsor && <small>sponsor +{r.sponsor}</small>}</span>
                </li>
              ))}
            </ol>
            <div>
              {/* With this many, the list says it all, and it has to be read from the sofa. */}
              {v.results.length <= 8 && <PartyStage mode="podium" className="bt-podium" flat={null} guests={v.results.flatMap((r: any) => { const p = get(r.id); return p ? [{ p, rank: r.place }] : []; })}
                label={(p) => <div className="avatar-name" style={{ ['--pc' as any]: p.color }}>{p.name}</div>} />}
              {v.notes.slice(0, v.results.length > 8 ? 1 : v.results.length > 6 ? 2 : 4).map((n: string) => (
                <p key={n} className="bt-note">
                  {n}
                </p>
              ))}
              <StandingsLine snap={snap} round={Math.max(1, v.round)} rounds={v.total} unit="event" />
              <Scoreboard snap={snap} />
            </div>
          </div>
        </div>
      );
    default:
      return null;
  }
}

function PartsLegend() {
  return (
    <div className="bt-legend">
      {(['common', 'uncommon', 'rare'] as const).map((r) => (
        <div key={r} className={`bt-legend-row ${r}`}>
          <small>{r}</small>
          {PARTS.filter((p) => p.rarity === r).map((p) => (
            <span key={p.id} title={p.note}>
              <PartArt part={p.id} size={32} /> {p.name}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function Candidates({ list = [] }: { list: EventDef[] }) {
  return (
    <div className="bt-cands">
      {list.map((c) => (
        <div key={c.id} className="bt-cand" data-event={c.id}>
          <CourseArt event={c.id} size={150} />
          <b>{c.name}</b>
          <small>{c.blurb}</small>
        </div>
      ))}
    </div>
  );
}

function Gallery({ robots, get, ready, changed = {} }: { robots: Record<string, Robot>; get: Get; ready?: string[]; changed?: Record<string, string> }) {
  const ids = Object.keys(robots);
  const size = ids.length > 10 ? 100 : ids.length > 8 ? 120 : ids.length > 4 ? 160 : 235;
  return (
    <div className="bt-gallery" style={ids.length > 5 ? { gridTemplateColumns: `repeat(${Math.ceil(ids.length / 2)}, minmax(0, 1fr))` } : undefined}>
      {ids.map((id) => (
        <div key={id} className={`bt-card ${ready && !ready.includes(id) ? 'dim' : ''}`} style={{ borderTopColor: get(id)?.color }}>
          <div className="bt-robot-display"><Robot3D robot={robots[id]} color={get(id)?.color ?? '#888'} size={size} /></div>
          <div className="bt-card-name">
            <Avatar p={get(id)} size="sm" showName={false} badge={ready?.includes(id) ? '✓' : undefined} /> {get(id)?.name}
            {changed[id] && <small className="bt-changed">{changed[id]}</small>}
          </div>
          <small className="bt-card-parts">{partsOf(robots[id]).map((p) => PART_BY_ID[p].name).join(' · ') || 'Stock robot'}</small>
        </div>
      ))}
    </div>
  );
}

// ---------- playback ----------
function Playback({ sim, robots, get, crowd }: { sim: any; robots: Record<string, Robot>; get: Get; crowd: Fan[] }) {
  const k = usePlayback(sim.frames.length, sim.dt, sim.speed);
  const players = sim.ids.map((id: string) => get(id));
  const common = { sim, k, players, robots: sim.ids.map((id: string) => robots[id]) };
  // one shared 3D track, ring or tug field for every event; key on the sim so a new event restarts the countdown
  return <Stadium key={sim.event + sim.frames.length} sim={sim} robots={common.robots} players={players} crowd={crowd} />;
}
/** A fight driven from the phones: each update brings only the newest frames, so they are stitched together here. */
function FightLive({ sim, robots, get, crowd }: { sim: any; robots: Record<string, Robot>; get: Get; crowd: Fan[] }) {
  const all = useRef<number[][][]>([]);
  sim.frames.forEach((f: number[][], i: number) => { all.current[sim.from + i] = f; });
  // Joined late or missed a stretch: fill the hole with the next frame we do have.
  for (let i = sim.from - 1; i >= 0 && !all.current[i]; i--) all.current[i] = all.current[i + 1];
  return <Stadium sim={{ ...sim, frames: all.current }} robots={sim.ids.map((id: string) => robots[id])} players={sim.ids.map((id: string) => get(id))} crowd={crowd} />;
}
interface SceneProps {
  sim: any;
  k: number;
  players: (PlayerInfo | undefined)[];
  robots: Robot[];
}
const W = 1000;

function Lanes({ sim, k, players, robots }: SceneProps) {
  const n = robots.length;
  const lane = Math.min(90, 560 / n);
  const L = sim.extra.length;
  const x0 = 110,
    sx = (W - x0 - 30) / L;
  const scale = lane * 0.32;
  const yScale = lane * 0.09;
  return (
    <svg viewBox={`0 0 ${W} ${lane * n + 10}`} className="bt-scene">
      {robots.map((r, i) => {
        const [x, y, , st] = lerpFrame(sim.frames, k, i);
        const base = lane * (i + 1) - 6;
        const p = players[i];
        return (
          <g key={i}>
            <rect x={x0} y={base - lane + 8} width={W - x0 - 30} height={lane - 8} className={`bt-lane ${i % 2 ? 'odd' : ''}`} />
            {sim.event === 'obstacle' &&
              COURSE.map((s) => (
                <rect key={s.from} x={x0 + s.from * sx} width={(s.to - s.from) * sx} y={s.kind === 'log' ? base - (s.p ?? 0) * scale : base - 4} height={s.kind === 'log' ? (s.p ?? 0) * scale : 4} className={`bt-seg ${s.kind}`} />
              ))}
            {sim.event === 'water' && <rect x={x0 + POND.dock * sx} width={(POND.far - POND.dock) * sx} y={base - lane * 0.45} height={lane * 0.45} className="bt-water" />}
            <line x1={x0 + L * sx} x2={x0 + L * sx} y1={base - lane + 8} y2={base} className="bt-finish" />
            <text x={8} y={base - lane / 2 + 6} className="bt-lane-name" fill={p?.color}>
              {p?.name}
            </text>
            <g transform={`translate(${x0 + x * sx} ${base - y * yScale}) scale(${scale}) ${st === ST.flipped || st === ST.out ? 'rotate(180) translate(0 0.9)' : ''}`} opacity={st === ST.sunk ? 0.35 : 1}>
              <RobotSide robot={r} color={p?.color ?? '#888'} boost={st === ST.boost} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

function SideView({ sim, k, players, robots }: SceneProps) {
  const H = 560;
  const L = sim.extra.length;
  let maxY = 6;
  for (const f of sim.frames) for (const r of f) maxY = Math.max(maxY, r[1] + 3);
  const s = Math.min((W - 60) / L, (H - 60) / maxY);
  const X = (x: number) => 30 + x * s,
    Y = (y: number) => H - 30 - y * s;
  let ground = '';
  if (sim.event === 'hill') {
    let y = 0;
    const pts = [`${X(0)},${Y(0)}`];
    for (let x = 0; x <= L; x += 0.5) {
      y += Math.sin(hillAngle(x)) * 0.5;
      pts.push(`${X(x)},${Y(y)}`);
    }
    ground = `M${pts.join(' L')} L${X(L)},${H} L${X(0)},${H} Z`;
  } else {
    const rs = JUMP.runway - JUMP.rampLen;
    ground = `M${X(0)},${Y(0)} L${X(rs)},${Y(0)} L${X(JUMP.runway)},${Y(JUMP.rampLen * Math.tan(JUMP.angle))} L${X(JUMP.runway)},${Y(0)} L${X(L)},${Y(0)} L${X(L)},${H} L${X(0)},${H} Z`;
  }
  const size = Math.max(14, Math.min(40, s * 1.2));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bt-scene">
      <path d={ground} className="bt-ground" />
      {sim.event === 'jump' &&
        [10, 20, 30, 40, 50, 60].map((m) => (
          <text key={m} x={X(JUMP.runway + m)} y={H - 8} className="bt-mark">
            {m} m
          </text>
        ))}
      {robots.map((r, i) => {
        const [x, y, rot, st] = lerpFrame(sim.frames, k, i);
        const p = players[i];
        return (
          <g key={i} transform={`translate(${X(x)} ${Y(y)})`}>
            <g transform={`rotate(${(-rot * 180) / Math.PI}) scale(${size})`}>
              <RobotSide robot={r} color={p?.color ?? '#888'} boost={st === ST.boost} />
            </g>
            <text y={-size * 2.2 - (i % 3) * 14} className="bt-tag" fill={p?.color}>
              {p?.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Arena({ sim, k, players, robots }: SceneProps) {
  const H = 560;
  const R = sim.extra.radius;
  const s = (H / 2 - 20) / R;
  const cx = W / 2,
    cy = H / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bt-scene">
      <circle cx={cx} cy={cy} r={R * s} className={`bt-ring ${sim.event}`} />
      {robots.map((r, i) => {
        const [x, y, h, st, hp] = lerpFrame(sim.frames, k, i);
        const p = players[i];
        const out = st === ST.out,
          flipped = st === ST.flipped;
        const max = sim.extra.hp?.[i] ?? 100;
        return (
          <g key={i} transform={`translate(${cx + x * s} ${cy + y * s})`} opacity={out ? 0.25 : 1}>
            <g transform={`rotate(${(h * 180) / Math.PI})`}>
              <rect x={-0.9 * s} y={-0.7 * s} width={1.8 * s} height={1.4 * s} rx={0.3 * s} fill={flipped ? '#555' : p?.color} stroke="#111" strokeWidth={2} />
              {(r.front === 'wedge' || r.chin === 'wedge') && <polygon points={`${0.9 * s},${-0.7 * s} ${1.4 * s},0 ${0.9 * s},${0.7 * s}`} fill="#ccc" />}
              {(r.front === 'armor' || r.chin === 'armor') && <rect x={0.8 * s} y={-0.75 * s} width={0.25 * s} height={1.5 * s} fill="#999" />}
              <circle cx={0.55 * s} cy={0} r={0.15 * s} fill="#fff" />
            </g>
            <text y={4} textAnchor="middle" fontSize={0.8 * s}>
              {flipped ? 'FLIP' : partsOf(r).includes('hammer') ? 'HMR' : ''}
            </text>
            {sim.event === 'battle' && !out && <rect x={-0.9 * s} y={-1.2 * s} width={Math.max(0, (hp / max) * 1.8 * s)} height={5} fill={hp / max > 0.4 ? '#06d6a0' : '#ef476f'} />}
            <text y={-1.4 * s} className="bt-tag" textAnchor="middle" fill={p?.color}>
              {p?.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Tug({ sim, k, players, robots }: SceneProps) {
  const fi = Math.floor(k);
  const rd = sim.extra.roundAt[fi] ?? 0;
  const round = sim.extra.rounds[rd];
  const f = sim.frames[fi];
  const rowH = Math.min(110, 520 / Math.max(1, round.pairs.length));
  return (
    <div>
      <h3 className="bt-sub">
        Round {rd + 1} of 3{round.bye != null && <small> · {players[round.bye]?.name} has a bye</small>}
      </h3>
      <svg viewBox={`0 0 ${W} ${rowH * round.pairs.length + 10}`} className="bt-scene">
        {round.pairs.map(([a, b]: [number, number], m: number) => {
          const p = f[a][0];
          const off = (p / 4) * 180;
          const y = rowH * (m + 1) - 10;
          const sc = rowH * 0.3;
          return (
            <g key={m}>
              <line x1={W / 2} x2={W / 2} y1={y - rowH + 15} y2={y} className="bt-center" />
              <line x1={W / 2 - 300 - off} x2={W / 2 + 300 - off} y1={y - sc * 0.6} y2={y - sc * 0.6} className="bt-rope" />
              <circle cx={W / 2 - off} cy={y - sc * 0.6} r={6} fill="#ef476f" />
              <g transform={`translate(${W / 2 - 320 - off} ${y}) scale(${-sc} ${sc})`}>
                <RobotSide robot={robots[a]} color={players[a]?.color ?? '#888'} />
              </g>
              <g transform={`translate(${W / 2 + 320 - off} ${y}) scale(${sc})`}>
                <RobotSide robot={robots[b]} color={players[b]?.color ?? '#888'} />
              </g>
              <text x={60} y={y - rowH / 3} className="bt-lane-name" fill={players[a]?.color}>
                {players[a]?.name}
              </text>
              <text x={W - 60} y={y - rowH / 3} className="bt-lane-name" textAnchor="end" fill={players[b]?.color}>
                {players[b]?.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Manual Mode on the TV: one side-scrolling lane per robot, each following its own robot so its next obstacles are in view. */
function ManualLive({ live, get }: { live: any; get: Get }) {
  const ids: string[] = live.ids;
  const frame: number[][] = live.frame;
  const W = 1000, laneH = Math.min(90, 520 / Math.max(1, ids.length)), H = laneH * ids.length;
  const ahead = 26, behind = 6, sx = W / (ahead + behind);
  const left = Math.max(0, live.time - live.t);
  return (
    <div className="bt-manual">
      <div className="bt-manual-head">
        {!live.started ? <b>Get ready… jump the logs, duck the bars!</b> : <b>{left.toFixed(0)} s left</b>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="bt-manual-lanes">
        {ids.map((id, i) => {
          const [x, y, duck, st, hits] = frame[i] ?? [0, 0, 0, 0, 0];
          const p = get(id);
          const top = i * laneH, gy = top + laneH * 0.78, u = laneH / 4.2;
          const X = (wx: number) => (wx - x + behind) * sx;
          return (
            <g key={id}>
              <rect x={0} y={top} width={W} height={laneH} fill={i % 2 ? '#1d2b3a' : '#223447'} />
              <line x1={0} x2={W} y1={gy} y2={gy} stroke="#8aa1b4" strokeWidth={2} />
              {Array.from({ length: 12 }, (_, k) => {
                const mx = Math.floor(x / 5) * 5 + (k - 2) * 5;
                return <line key={k} x1={X(mx)} x2={X(mx) + 6} y1={gy + 6} y2={gy + 6} stroke="#40566a" strokeWidth={2} />;
              })}
              {X(live.length) < W && <rect x={X(live.length)} y={top + 4} width={8} height={laneH - 8} fill="#f0e8d6" />}
              {live.obs.filter((o: any) => X(o.x) > -40 && X(o.x) < W + 40).map((o: any, k: number) =>
                o.kind === 'log'
                  ? <rect key={k} x={X(o.x) - u * 0.6} y={gy - u * 0.9} width={u * 1.2} height={u * 0.9} rx={u * 0.3} fill="#8a5a3c" stroke="#3b2516" />
                  : <g key={k}><line x1={X(o.x)} x2={X(o.x)} y1={top + 4} y2={gy - u * 1.15} stroke="#9aa" strokeWidth={2} /><rect x={X(o.x) - u * 0.8} y={gy - u * 1.75} width={u * 1.6} height={u * 0.5} fill="#e76f51" stroke="#5a2014" /></g>)}
              <g transform={`translate(${X(x)} ${gy - y * u * 1.4})`} opacity={st === 2 ? 0.6 : 1}>
                <rect x={-u * 0.75} y={duck ? -u * 0.7 : -u * 1.4} width={u * 1.5} height={duck ? u * 0.7 : u * 1.4} rx={u * 0.25} fill={p?.color ?? '#888'} stroke="#111" strokeWidth={2} />
                <circle cx={-u * 0.45} cy={0} r={u * 0.22} fill="#111" />
                <circle cx={u * 0.45} cy={0} r={u * 0.22} fill="#111" />
                {st === 2 && <text x={0} y={-u * 1.7} textAnchor="middle" fontSize={u * 0.8}>💥</text>}
              </g>
              <text x={10} y={top + laneH * 0.3} fill="#fff" fontSize={Math.min(20, laneH * 0.28)} fontWeight={700}>{p?.name ?? '?'}{st === 5 ? ' · FINISH' : ''}</text>
              <text x={W - 10} y={top + laneH * 0.3} fill="#f9c884" fontSize={Math.min(16, laneH * 0.22)} textAnchor="end">{Math.round(x)} / {live.length} m{hits ? ` · ${hits} hit${hits > 1 ? 's' : ''}` : ''}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
