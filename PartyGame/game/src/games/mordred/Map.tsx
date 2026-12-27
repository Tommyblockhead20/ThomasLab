// Minions of Mordred: the quest map on the TV. The land is painted once a quest (art/terrain.ts). This puts it on the wall and draws what comes
// out of the fog as the party rides, which is all the server ever tells it about: the next stop by name, the one after as shapes, and nowhere
// in particular for whatever is behind them. Then everything that moves: the party on the road, smoke and sails, and what was found out afterwards.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { CAMP, cap, QUESTS, TRIP, type Spot } from '../../../shared/mordred-rules';
import { L, LAMP, P, pool, reeds } from './art/ink';
import { knightUri, treasureUri } from './art/knights';
import { CASTLE_ART, cloudUri, GOAL_ART, PLACE_ART } from './art/places';
import { endOf, GOAL, groundOf, MAP_H, MAP_W, paintMap, patch, pathOf, roadOf, sizeFor, standAt, wetAt, type Point, type Stand } from './art/terrain';

export interface MapView { quest: number; at: number; path: number[]; hits: number[]; options: number[]; step: number; spots: Spot[]; roads: [number, number][]; /** How many places there are at each stop. */ rows: number[]; /** Places the road ends at. */ ends: number[] }
export type Marks = Record<number, ('trap' | 'mask')[]>;

const calm = () => document.documentElement.classList.contains('calm');
const painted = new Map<string, Promise<HTMLCanvasElement | null>>();
/** A painted map, from the drawer if it has been done before. Only the last few are kept. */
function mapFor(quest: number, rows: number[], res: number) {
  const key = `${quest}:${rows}@${res}`;
  let p = painted.get(key);
  if (!p) {
    const canvas = document.createElement('canvas');
    painted.set(key, (p = paintMap(canvas, quest, rows, res).then((ok) => (ok ? canvas : null)).catch((e) => { console.warn('The map would not paint.', e); painted.delete(key); return null; })));
    for (const old of [...painted.keys()].slice(0, -3)) painted.delete(old);
  }
  return p;
}
const resFor = (scale: number) => Math.round(Math.max(0.6, Math.min(1.5, scale * (window.devicePixelRatio || 1))) * 4) / 4;
/** Gets a quest's map ready while nobody is waiting for it. */
export const paintAhead = (quest: number, rows: number[]) => void mapFor(quest, rows, resFor(Math.max(innerWidth / MAP_W, (innerHeight - 56) / MAP_H)));

function Paint({ quest, rows, res }: { quest: number; rows: number[]; res: number }) {
  const ref = useRef<HTMLDivElement>(null), [ready, setReady] = useState(false);
  useEffect(() => {
    let on = true;
    void mapFor(quest, rows, res).then((c) => { if (on && c && ref.current) { ref.current.replaceChildren(c); setReady(true); } });
    return () => { on = false; };
  }, [quest, `${rows}`, res]);
  return <div ref={ref} className={`mm-paint ${ready ? 'ready' : ''}`} />;
}

/** Where each of them stands when they're not riding: two rows, whoever is at the front nearest. */
const standing = (n: number) => { const back = n > 6 ? Math.floor(n / 2) : 0, front = n - back, gap = Math.min(27, 150 / front); return Array.from({ length: n }, (_, i) => (i < front ? [(front - 1) * gap * 0.5 - i * gap, n > 6 ? 62 : 52] : [(back - 1) * gap * 0.5 - (i - front) * gap + gap * 0.25, 43])); };
/** All the knights, riding from where they were to where they are now. Everybody is drawn: nobody may know who has slipped away. */
function Party({ quest, at, knights, road: between, spot }: { quest: number; at: number; knights: number[]; road: (a: number, b: number) => Point[] | null; spot: (n: number) => Point }) {
  const refs = useRef<(SVGGElement | null)[]>([]), was = useRef(at), wasQuest = useRef(quest), [riding, setRiding] = useState(false), n = knights.length;
  useEffect(() => {
    const from = was.current, same = wasQuest.current === quest, road = same && from !== at ? between(from, at) : null, end = spot(at), spots = standing(n), low = at === GOAL ? 34 : 0;
    was.current = at;
    wasQuest.current = quest;
    const put = (i: number, x: number, y: number) => refs.current[i]?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    const settle = () => spots.forEach(([dx, dy], i) => put(i, end.x + dx, end.y + dy + low));
    if (!road || calm()) return settle();
    let raf = 0;
    const lag = 0.045, t0 = performance.now(), ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
    setRiding(true);
    const step = (now: number) => {
      const t = (now - t0) / TRIP;
      spots.forEach(([dx, dy], i) => {
        // Single file on the road, and spread out again at either end.
        const k = ease(Math.max(0, Math.min(1, t * (1 + lag * (n - 1)) - i * lag))), f = k * (road.length - 1), j = Math.min(road.length - 2, Math.floor(f)), p = road[j], q = road[j + 1], loose = Math.abs(2 * k - 1) ** 4;
        put(i, p.x + (q.x - p.x) * (f - j) + dx * loose, p.y + (q.y - p.y) * (f - j) + 8 * (1 - loose) + (dy + low * k) * loose);
      });
      if (t < 1.02) raf = requestAnimationFrame(step);
      else { settle(); setRiding(false); }
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); setRiding(false); };
  }, [quest, at, n]);
  return <g className={`mm-party ${riding ? 'riding' : ''}`}>{knights.map((a, i) => ({ a, i })).reverse().map(({ a, i }) => <g key={a} ref={(el) => void (refs.current[i] = el)}><ellipse cx="2" rx="15" ry="4.500" fill="#2d2013" opacity=".3" /><g className="mm-knightly" style={{ animationDelay: `${i * -0.13}s` }}><image href={knightUri[a]} x="-32" y="-61" width="64" height="63" /></g></g>)}</g>;
}
/** What the far end of each road is called, and how high whatever is kept there floats. */
const ENDS: [name: string, over: number][] = [['Tintagel', 184], ['The Lady of the Lake', 146], ['The Green Chapel', 158], ['The Fisher King’s Hall', 172], ['Camlann', 164]];

function Ribbon({ x, y, text, open, small }: { x: number; y: number; text: string; open: boolean; small?: boolean }) {
  const s = (open ? 25 : 20) - (small ? 3 : 0), w = text.length * s * 0.27 + (open ? 20 : 14), h = s * 0.8;
  return (
    <g transform={`translate(${x} ${y})`} className={`mm-ribbon ${open ? 'open' : ''}`}>
      <path d={`M${-w + 6} ${-h * 0.6}L${-w - 18} ${-h * 0.35}L${-w - 8} ${h * 0.35}L${-w - 18} ${h * 1.05}L${-w + 10} ${h * 0.8}zM${w - 6} ${-h * 0.6}L${w + 18} ${-h * 0.35}L${w + 8} ${h * 0.35}L${w + 18} ${h * 1.05}L${w - 10} ${h * 0.8}z`} className="tail" />
      <path d={`M${-w} ${-h * 0.85}Q0 ${-h * 1.1} ${w} ${-h * 0.85}V${h * 0.7}Q0 ${h * 0.45} ${-w} ${h * 0.7}z`} />
      <text y={h * 0.28} fontSize={s}>{text}</text>
    </g>
  );
}

const html = (__html: string) => ({ __html });
/** The roads anybody has seen: worn earth, and planks where there's water. Ink first and earth over it, so that they run into each other. */
const Roads = memo(function Roads({ quest, lines }: { quest: number; rows: string; lines: { key: string; d: string; planks: string }[] }) {
  const g = groundOf(quest);
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {lines.map((l) => <path key={l.key} className="mm-road" d={l.d} stroke="#3a2516" strokeWidth="15" />)}
      {lines.map((l) => <path key={l.key} className="mm-road" d={l.d} stroke={g.earth} strokeWidth="11.6" />)}
      {lines.map((l) => <path key={l.key} className="mm-road" d={l.d} stroke={g.earthD} strokeWidth="1.8" strokeDasharray="10 9" opacity=".6" transform="translate(1 2)" />)}
      {lines.filter((l) => l.planks).map((l) => <g key={l.key} className="mm-road" strokeLinecap="butt"><path d={l.planks} stroke="#3a2516" strokeWidth="20" /><path d={l.planks} stroke="#a8743c" strokeWidth="15" /><path d={l.planks} stroke="#3a2516" strokeWidth="15" strokeDasharray="1.7 7.500" /></g>)}
    </g>
  );
}, (a, b) => a.quest === b.quest && a.rows === b.rows && a.lines.map((l) => l.key).join() === b.lines.map((l) => l.key).join());
/** Up here a scout can see for miles, and down there they can hardly see at all. */
const MOUND = (top: string, side: string) => P('M-138 40Q-122 24 -108 -2Q-92 -34 -58 -44Q0 -56 60 -44Q94 -34 110 -2Q124 24 140 40Q66 58 0 56Q-70 58 -138 40z', side, 2.6) + P('M-100 -14Q-84 -44 0 -46Q86 -44 102 -14Q60 12 0 12Q-60 12 -100 -14z', top, 0) + L('M-116 30q2 -16 10 -26M-88 40q2 -14 9 -24M-46 46q1 -12 6 -20M44 46q-1 -12 -6 -20M88 40q-2 -14 -9 -24M116 30q-2 -16 -10 -26M-68 26l3 -9M66 26l-3 -9', '#3a2516', 1.8, 'opacity=".55"');
/** How much higher that puts whatever is on top. */
const UP = 24;
const BOG = (water: string) => pool(118, 40, water, 10) + reeds(-96, 16, 0.9) + reeds(98, 12, 1) + reeds(84, 30, 0.8) + reeds(-74, 34, 0.75);
/** One place on the map. Neither it nor the ground under it ever changes, except to come out of the fog or go back into it. */
const Ground = memo(function Ground({ quest, n, x, y, z, kind, place, land }: { quest: number; n: number; x: number; y: number; z: number } & Pick<Spot, 'kind' | 'place' | 'land'>) {
  const g = groundOf(quest), a = place === undefined ? null : PLACE_ART[quest][place], yard = a ? a.yard ?? 74 : 0;
  const under = (land === 'hill' ? `<g transform="scale(.84 1)">${MOUND(g.high, g.low)}</g><g transform="translate(0 ${-UP})">` : land === 'marsh' ? BOG(g.water) : '') + (yard ? P(patch(0, 9, yard + 14, quest * 100 + n), g.earth, 1.8) : '');
  return <g className={`mm-spot ${kind}`} transform={`translate(${x} ${y}) scale(${z})`} dangerouslySetInnerHTML={html(under + (a ? `<ellipse cx="14" cy="8" rx="76" ry="17" fill="#2d2013" opacity=".18"/>${land === 'marsh' ? '' : a.wet ?? ''}${a.still}` : `<image href="${cloudUri[(quest + n * 5) % 3]}" x="-112" y="-76" width="224" height="119"${kind === 'past' ? ' opacity=".75"' : ''}/>`) + (land === 'hill' ? '</g>' : ''))} />;
});
/** Sails, smoke, flags and fires, over the top of the pictures. */
const Lively = memo(function Lively({ x, y, z, move }: { x: number; y: number; z: number; move?: string }) {
  return move ? <g transform={`translate(${x} ${y}) scale(${z})`} dangerouslySetInnerHTML={html(move)} /> : null;
});
/** Down each stop nobody has seen: how far across, how far down, how big. */
const BANK = [[34, 170, 0.62], [-66, 262, 1.08], [84, 352, 0.7], [-20, 452, 0.94], [70, 560, 1.12], [-84, 640, 0.66], [-14, 752, 1.02], [88, 846, 0.72], [-58, 918, 0.8]];
/** Everywhere they haven't seen yet. Always the same clouds, however many places there are under them, and they blow away when the party gets near. */
const Fog = memo(function Fog({ stops, seen }: { stops: number[]; seen: number }) {
  return (
    <div className="mm-fog" aria-hidden>
      {BANK.flatMap(([dx, y, size], i) => stops.map((x, l) => {
        const w = 300 * size * (l % 2 ? 0.94 : 1), left = x + (l % 2 ? -dx : dx) - w / 2, top = y + (l % 2 ? 34 : 0) - w * 0.3;
        return <span key={`${l}${i}`} className={l < seen ? `gone ${i % 2 ? 'up' : ''}` : ''} style={{ left, top, width: w, transitionDelay: `${((i * 3) % 7) * 0.12}s` }}><img src={cloudUri[(i + l) % 3]} alt="" style={{ animationDelay: `${(l * 5 + i) * -3.1}s` }} /></span>;
      }))}
    </div>
  );
}, (a, b) => a.seen === b.seen && a.stops.join() === b.stops.join());
const Sky = memo(function Sky({ quest }: { quest: number }) {
  return (
    <div className={`mm-sky q${quest}`} aria-hidden>
      <i className="cloud c1" /><i className="cloud c2" /><i className="cloud c3" />
      <svg className="mm-birds" viewBox="0 0 120 60">{[[20, 30], [44, 18], [50, 40], [76, 28], [92, 44]].map(([x, y], i) => <path key={i} style={{ animationDelay: `${i * -0.23}s` }} d={`M${x - 9} ${y - 3}Q${x - 4} ${y - 8} ${x} ${y}Q${x + 4} ${y - 8} ${x + 9} ${y - 3}`} />)}</svg>
      {quest === 4 && <i className="snow" />}{quest === 3 && <i className="dust" />}{quest === 1 && <><i className="haze h1" /><i className="haze h2" /></>}
    </div>
  );
});
const TRAP = '<ellipse rx="34" ry="15" fill="#1d130d" stroke="#3a2516" stroke-width="3"/><path d="M-26 4L-20 -9L-14 5zM-9 8L-3 -8L4 9zM10 7L16 -8L22 5z" fill="#c4ccd6" stroke="#3a2516" stroke-width="1.800"/><path d="M-36 2q-8 -10 4 -13M34 4q10 -9 -2 -15" fill="none" stroke="#7c5128" stroke-width="5" stroke-linecap="round"/>';
const MASK = '<path d="M-22 -14Q0 -24 22 -14Q24 10 9 13Q1 10 0 4Q-1 10 -9 13Q-24 10 -22 -14z" fill="#f6ecd2" stroke="#3a2516" stroke-width="3"/><ellipse cx="-10" cy="-3" rx="5.500" ry="4.500" fill="#3a2516"/><ellipse cx="10" cy="-3" rx="5.500" ry="4.500" fill="#3a2516"/>';

/** A road without its ends, so what's drawn along it stops short of the buildings. */
const between = (pts: Point[], from: number, to: number) => pts.filter((p) => Math.hypot(p.x - pts[0].x, p.y - pts[0].y) > from && Math.hypot(p.x - pts.at(-1)!.x, p.y - pts.at(-1)!.y) > to);

/** Clear of the castle, which is a lot taller than its yard is deep. */
const outside = (p: Point, c: Point, wide = 1) => Math.hypot((p.x - c.x) / 104, (p.y - c.y) / (p.y < c.y ? 104 : 40)) > wide;

/** `near`: move in on this place. */
export function QuestMap({ m, marks = {}, home = false, near = null, knights, prize }: { m: MapView; marks?: Marks; home?: boolean; near?: number | null; knights: number[]; /** Which treasure is waiting at the end of the road. Null: gone. */ prize: number | null }) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState({ w: 1920, h: 1024 });
  useEffect(() => {
    const el = box.current!, look = () => setSize({ w: el.clientWidth || 1920, h: el.clientHeight || 1024 }), o = new ResizeObserver(look);
    look(); o.observe(el);
    return () => o.disconnect();
  }, []);
  const quest = QUESTS[m.quest], panel = Math.max(246, Math.min(395, innerWidth * 0.205));
  const fit = Math.min(Math.max(size.w / MAP_W, size.h / MAP_H), size.h / 905, (size.w - panel) / 1492), k = near === null || calm() ? fit : fit * 1.42;
  // Everything about where things are only changes with the map, not with every vote.
  const rowsKey = m.rows.join('-'), known = `${m.quest}:${rowsKey}:${m.spots.map((s) => `${s.n}.${s.layer}.${s.lane}`)}`, last = m.rows.length, z = sizeFor(m.rows);
  const spots = useMemo(() => new Map<number, Stand>([[CAMP, { n: CAMP, layer: 0, lane: 0, ...endOf(m.quest, CAMP) }], [GOAL, { n: GOAL, layer: last + 1, lane: 0, ...endOf(m.quest, GOAL) }], ...m.spots.map((s): [number, Stand] => [s.n, { n: s.n, layer: s.layer, lane: s.lane, ...standAt(m.quest, m.rows, s.layer, s.lane) }])]), [known]);
  const spot = (n: number) => spots.get(n) ?? spots.get(CAMP)!, all: [number, number][] = [...m.roads, ...m.ends.map((n): [number, number] => [n, GOAL])];
  const road = (a: number, b: number) => (all.some(([c, d]) => c === a && d === b) ? roadOf(m.quest, m.rows, spot(a), spot(b)) : null);
  const drawn = useMemo(() => {
    const wet = wetAt(m.quest, m.rows);
    return all.flatMap(([a, b]) => {
      // Camelot and the far end are part of the painting, so the road stops at the door.
      const whole = road(a, b)!.filter((p) => a !== CAMP || outside(p, spot(CAMP))), pts = whole.filter((p) => b !== GOAL || outside(p, spot(GOAL), m.quest === 1 ? 0.62 : 1)), planks: string[] = [];
      let run: Point[] = [];
      for (const p of [...pts, null]) { if (p && wet(p.x, p.y)) run.push(p); else { if (run.length > 1) planks.push(pathOf(run)); run = []; } }
      return [{ key: `${a}>${b}`, d: pathOf(pts), planks: planks.join(''), way: pathOf(between(whole, a === CAMP ? 8 : 74 * z, b === GOAL ? 116 : 80 * z)) }];
    });
  }, [known, all.join('|')]);
  const way = (a: number, b: number) => drawn.find((d) => d.key === `${a}>${b}`)?.way;
  // Never past the edge of the page, unless the page is smaller than the screen.
  const hold = (v: number, room: number, page: number) => (page <= room ? (room - page) / 2 : Math.max(room - page, Math.min(0, v)));
  const eye = near === null || k === fit ? null : spot(near), x = hold(eye ? (size.w - panel) * 0.62 - eye.x * k : 0, size.w, MAP_W * k), y = hold(eye ? size.h * 0.5 - eye.y * k : (size.h - MAP_H * k) * 0.62, size.h, MAP_H * k);
  const end = spot(GOAL), camp = spot(CAMP), here = home ? GOAL : m.at, walked = [CAMP, ...m.path, ...(home ? [GOAL] : [])];
  const seen = Math.max(0, ...m.spots.map((s) => s.layer)), stops = useMemo(() => m.rows.map((_, l) => standAt(m.quest, m.rows, l + 1, 0).x), [m.quest, rowsKey]);
  // Back to front, so the nearer one is in front where two of them overlap.
  const standing = m.spots.map((s) => ({ ...s, ...spot(s.n) })).sort((a, b) => a.y - b.y).map((s) => ({ ...s, top: s.y - (s.land === 'hill' ? UP * z : 0) }));
  return (
    <div className="mm-board" ref={box}>
      <div className="mm-sheet" key={m.quest} style={{ width: MAP_W, height: MAP_H, transform: `translate(${x}px, ${y}px) scale(${k})` }} role="img" aria-label={`Map: ${quest.title}`}>
        <Paint quest={m.quest} rows={m.rows} res={resFor(fit)} />
        <Sky quest={m.quest} />
        <Fog stops={stops} seen={seen} />
        <svg className="mm-over" viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden>
          <Roads quest={m.quest} rows={rowsKey} lines={drawn} />
          {standing.map((s) => <Ground key={`${s.n}${s.kind}`} quest={m.quest} n={s.n} x={s.x} y={s.y} z={z} kind={s.kind} place={s.place} land={s.land} />)}
        </svg>
        <svg className="mm-over" viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden>
          <defs dangerouslySetInnerHTML={html(`${LAMP}<radialGradient id="mm-haze"><stop offset="0" stop-color="#f3efe2" stop-opacity=".95"/><stop offset=".5" stop-color="#f3efe2" stop-opacity=".6"/><stop offset="1" stop-color="#f3efe2" stop-opacity="0"/></radialGradient><radialGradient id="mm-fae"><stop offset="0" stop-color="#c8ffe0" stop-opacity=".8"/><stop offset="1" stop-color="#8fe8b8" stop-opacity="0"/></radialGradient>`)} />
          {walked.slice(1).map((b, i) => <path key={`w${b}`} d={way(walked[i], b)} pathLength="1" className="mm-walked" />)}
          {m.options.map((b) => <g key={`o${b}`}><path d={way(m.at, b)} className="mm-way glow" /><path d={way(m.at, b)} className="mm-way" /></g>)}
          {standing.filter((s) => m.options.includes(s.n)).map((s) => <g key={s.n} transform={`translate(${s.x} ${s.top}) scale(${z})`}><ellipse className="mm-ring" rx="88" ry="33" /><ellipse className="mm-ring two" rx="88" ry="33" /></g>)}
          <Lively {...camp} z={1.05} move={CASTLE_ART.move} />
          <Lively {...end} z={1.12} move={GOAL_ART[m.quest].move} />
          {standing.map((s) => {
            const hit = m.hits.includes(s.n), found = marks[s.n];
            return (
              <g key={s.n}>
                {s.place !== undefined && <Lively x={s.x} y={s.top} z={z} move={PLACE_ART[m.quest][s.place].move} />}
                <g transform={`translate(${s.x} ${s.top}) scale(${z})`}>
                  {hit && <g className="mm-sprung"><g transform="translate(0 20)" dangerouslySetInnerHTML={html(TRAP)} /><g className="mm-smoke dark"><circle r="9" /><circle r="12" /><circle r="9" /></g></g>}
                  {(found ?? []).map((k, i, all) => <g key={k} transform={`translate(${(i - (all.length - 1) / 2) * 70} ${k === 'trap' ? 22 : -112})`}><g className={`mm-found ${k}`} dangerouslySetInnerHTML={html(k === 'trap' ? TRAP : MASK)} /></g>)}
                </g>
                {s.n !== here && s.place !== undefined && <Ribbon x={s.x} y={s.y + 24 + 28 * z} text={cap(quest.places[s.place].name.replace(/^the /, ''))} open={m.options.includes(s.n)} small={z < 0.95} />}
              </g>
            );
          })}
          {here !== CAMP && <Ribbon x={camp.x} y={camp.y + 48} text="Camelot" open={false} />}
          {!home && <Ribbon x={end.x} y={end.y + (m.quest === 0 ? 92 : 68)} text={ENDS[m.quest][0]} open={m.ends.includes(m.at)} />}
          {prize !== null && <g transform={`translate(${end.x} ${end.y - ENDS[m.quest][1]})`}><circle r="64" fill="url(#mm-lamp)" className="mm-glow" /><g className="mm-prize"><image href={treasureUri[prize]} x="-34" y="-44" width="68" height="88" /></g></g>}
          <Party quest={m.quest} at={here} knights={knights} road={road} spot={spot} />
        </svg>
      </div>
      <div className="mm-shade" aria-hidden />
    </div>
  );
}
