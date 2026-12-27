import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { BIOME_NAMES, blockDistance, footOnlyPasses, hexDistance, isLand, type Atlas, type Hex, type Route, type Town } from '../../../shared/seektopia-atlas';
import { isLocalPhoto, PHOTO_NAMES, photoShapes, photoCrops, validCrop, type Crop, type Photo, type Sketch } from '../../../shared/seektopia-clues';
import type { Annotation, Exclusion, PublicCurse } from '../../../shared/seektopia-view';

import type { PlayerInfo } from '../../../shared/types';
import { Counter, Rings, Sky } from './Living';
import { Hound } from '../../ui/Zion';
import { AtlasTerrain, Harbour, lineCount, PassMark, SettlementMark, Traffic } from './AtlasArt';
import { curvePath, curvePosition, hexCorners, makeCartography, regionalXY, routeCurve, tileRadius, tileWidth, townGrid, townXY, type Cartography, type Point } from './atlas-geometry';
import { TownBuildings, TownLandscape, TownRoads } from './TownArt';
import { trailingPose, Vehicle } from './TransitArt';

const landmarkSymbols: Record<string, string> = { station: '▣', stable: '♘', 'rail-interchange': '⧉', 'canal-intersection': '✣', port: '⚓', dock: '⌑', gate: '∩', 'town-center': '◎', church: '✚', castle: '♜', mill: '✥', mine: '◆', factory: '▥', market: '◇', inn: '♨', green: '♣', square: '◈', blacksmith: '♟', monastery: '✚', university: '✦', house: '⌂', field: '≋' };
const hexPoints = hexCorners.map(p => p.x + ',' + p.y).join(' ');
const emptyNotes: Annotation[] = [];
const emptyIds: number[] = [];
/** Settlement names that fit without overlapping. Labels shrink a little as you zoom in (scale), so more of them fit. */
function atlasLabels(atlas: Atlas, priority: number[], scale = 1) {
  const rank = (c: Hex) => priority.includes(c.id) ? 5 : c.settlement === 'city' ? 4 : lineCount(c) > 1 ? 3 :
    c.tags.some(t => ['station', 'port', 'coach'].includes(t)) ? 2 : c.settlement === 'large town' ? 1 : 0;
  const labels: { x: number; y: number; width: number; id: number }[] = [];
  const places = atlas.cells.filter(c => c.settlement).sort((a, b) => rank(b) - rank(a));
  for (const c of places) {
    const p = regionalXY(c);
    const width = (c.name.length * (c.settlement === 'city' ? 7.15 : 5.65) + 15) * scale;
    if (labels.some(l => Math.abs(l.y - p.y) < 13 * scale && Math.abs(l.x - p.x) < (l.width + width) / 2)) continue;
    labels.push({ ...p, width, id: c.id });
  }
  return new Set(labels.map(l => l.id));
}
/** Elevation tint: sea-level greens through tan and brown to snowy grey-white, so steps are easy to tell apart. */
const ELEVATION_RAMP = ['#5f9e6e', '#8cbf72', '#c7d97f', '#ecd98a', '#e3b46c', '#c98b52', '#a3683f', '#866451', '#a59a91', '#dcd8d2'];
function elevationColor(elevation: number, lo: number, hi: number) {
  const t = (elevation - lo) / Math.max(1, hi - lo);
  return ELEVATION_RAMP[Math.max(0, Math.min(ELEVATION_RAMP.length - 1, Math.floor(t * ELEVATION_RAMP.length)))];
}
export interface MapPerson { id: string; name: string; avatar: string; color: string }
interface Props {
  atlas: Atlas; town?: Town; position: number; route?: Route | null; now: number;
  people?: MapPerson[];
  /** Other search parties on the same map. */
  others?: { party: number; position: number; travel: Route | null; people: MapPerson[] }[];
  selected?: number | null; onSelect?(id: number): void;
  notes?: Annotation[]; curse?: PublicCurse | null; inspected?: number[];
  /** Easy mode: places marked confirmed by the public clues. */
  ruledOut?: number[];
  chosen?: number | null; reachable?: number[]; measure?: { at: number; to: number } | null;
  radius?: { at: number; count: number } | null; routePreview?: Route | null;
  /** Paintbrush: while set, dragging calls this with each place under the pointer instead of panning. */
  paint?: ((id: number, first: boolean) => void) | null;
  /** Open zoomed in on the position instead of on the whole map. */
  near?: boolean | number;
  /** Host screen: follow the search party at this zoom on the regional map until someone zooms by hand. */
  follow?: number;
  layer?: 'atlas' | 'transport' | 'elevation' | 'landmarks'; landmark?: string;
  traffic?: { pace: number; schedule: number };
  /** The TV: players as characters, weather and the time of day (seconds into the round). */
  living?: { players: PlayerInfo[]; sky?: number; asking?: boolean; /** Zion the beagle goes with this party. */ hound?: boolean };
  /** Where a followed map looks, when that isn't at the party. */
  look?: Point | null;
  /** Extra drawing on top of the map, in map coordinates. */
  children?: ReactNode | ((chart: Cartography | undefined, xy: (id: number) => Point) => ReactNode);
}

interface View { k: number; cx: number; cy: number }
const MAX_ZOOM = 6;
/** Wheel, pinch, drag and button zoom for a map of the given size. A drag that moves more than a few pixels pans and swallows the click. */
function usePanZoom(width: number, height: number, enabled: boolean, /** Stays in sight when the map gets less room. */ focus: Point | null) {
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>({ k: 1, cx: width / 2, cy: height / 2 });
  useEffect(() => setView({ k: 1, cx: width / 2, cy: height / 2 }), [width, height]);
  const clamp = (v: View): View => {
    const k = Math.max(1, Math.min(MAX_ZOOM, v.k)), w = width / k / 2, h = height / k / 2;
    return { k, cx: Math.max(w, Math.min(width - w, v.cx)), cy: Math.max(h, Math.min(height - h, v.cy)) };
  };
  /** Map units per screen pixel, and the map point under a screen point. */
  const measure = (v: View, clientX: number, clientY: number) => {
    const box = svg.current!.getBoundingClientRect();
    const w = width / v.k, h = height / v.k;
    const unit = Math.max(w / box.width, h / box.height);
    return { unit, x: v.cx + (clientX - box.left - box.width / 2) * unit, y: v.cy + (clientY - box.top - box.height / 2) * unit };
  };
  const zoomAt = (v: View, k: number, clientX: number, clientY: number) => {
    const at = measure(v, clientX, clientY);
    const ratio = v.k / Math.max(1, Math.min(MAX_ZOOM, k));
    return clamp({ k, cx: at.x + (v.cx - at.x) * ratio, cy: at.y + (v.cy - at.y) * ratio });
  };
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    const el = svg.current;
    if (!el || !enabled) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      setView(zoomAt(viewRef.current, viewRef.current.k * Math.exp(-e.deltaY * .0016), e.clientX, e.clientY));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });
  // A map given more or less room keeps its scale, so nothing jumps when a panel opens under it, and what was tapped stays in sight.
  const target = useRef(focus);
  target.current = focus;
  useEffect(() => {
    const el = svg.current;
    if (!el || !enabled) return;
    let old = 0;
    const watch = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      if (!w || !h) return;
      const scale = Math.max(width / w, height / h), was = old;
      old = scale;
      if (!was) return;
      setView(v => {
        const next = clamp({ ...v, k: v.k * scale / was }), at = target.current;
        if (!at || Math.abs(scale / was - 1) < .02) return next;
        const unit = scale / next.k, x = w * unit * .32, y = h * unit * .2;
        return clamp({ k: next.k, cx: Math.max(at.x - x, Math.min(at.x + x, next.cx)), cy: Math.max(at.y - y, Math.min(at.y + y, next.cy)) });
      });
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [width, height, enabled]);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ view: View; x: number; y: number; spread: number; moved: boolean } | null>(null);
  const swallow = useRef(false);
  const begin = () => {
    const pts = [...pointers.current.values()];
    const x = pts.reduce((s, p) => s + p.x, 0) / pts.length, y = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const spread = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    gesture.current = { view: viewRef.current, x, y, spread, moved: gesture.current?.moved ?? false };
  };
  const handlers = {
    onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 1) gesture.current = null;
      begin();
    },
    onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
      if (!pointers.current.has(e.pointerId) || !gesture.current) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = gesture.current, pts = [...pointers.current.values()];
      const x = pts.reduce((s, p) => s + p.x, 0) / pts.length, y = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      if (!g.moved && Math.hypot(x - g.x, y - g.y) < 7 && pts.length < 2) return;
      if (!g.moved) { g.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
      let v = g.view;
      if (pts.length > 1 && g.spread > 0) v = zoomAt(v, v.k * Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) / g.spread, g.x, g.y);
      const { unit } = measure(v, x, y);
      setView(clamp({ ...v, cx: v.cx - (x - g.x) * unit, cy: v.cy - (y - g.y) * unit }));
    },
    onPointerUp(e: React.PointerEvent<SVGSVGElement>) {
      if (!pointers.current.delete(e.pointerId)) return;
      if (gesture.current?.moved) swallow.current = true;
      if (pointers.current.size) begin(); else window.setTimeout(() => { swallow.current = false; gesture.current = null; }, 0);
    },
    onPointerCancel(e: React.PointerEvent<SVGSVGElement>) { pointers.current.delete(e.pointerId); if (!pointers.current.size) gesture.current = null; },
    onClickCapture(e: React.MouseEvent) { if (swallow.current) { e.stopPropagation(); swallow.current = false; } },
  };
  const step = (factor: number) => setView(clamp({ ...view, k: view.k * factor }));
  const pointAt = (clientX: number, clientY: number) => measure(viewRef.current, clientX, clientY);
  const box = (v: View) => { const c = clamp(v), w = width / c.k, h = height / c.k; return (c.cx - w / 2) + ' ' + (c.cy - h / 2) + ' ' + w + ' ' + h; };
  return { svg, handlers, pointAt, k: view.k, viewBox: box(view), fit: () => setView({ k: 1, cx: width / 2, cy: height / 2 }),
    zoomIn: () => step(1.5), zoomOut: () => step(1 / 1.5), centre: (cx: number, cy: number, k = 2.5) => setView(clamp({ k: Math.max(view.k, k), cx, cy })) };
}

function positionOn(route: Route | null | undefined, now: number, current: number, xy: (id: number) => Point, chart: Cartography | undefined) {
  if (!route || now < route.depart) return { ...xy(current), angle: 0 };
  const leg = route.legs.find(leg => now < leg.end);
  if (!leg) return { ...xy(route.to), angle: 0 };
  const progress = Math.max(0, Math.min(1, (now - leg.start) / (leg.end - leg.start)));
  return curvePosition(routeCurve(chart, route.mode, leg, xy), progress);
}
export function SeekMap({ atlas, town, position, route, now, people, others, selected, onSelect, notes = emptyNotes, curse, ruledOut = emptyIds,
  inspected = emptyIds, chosen, reachable, measure, radius, routePreview, layer = 'atlas', landmark, traffic, paint, follow, near, living, look, children }: Props) {
  const id = useId();
  const chart = useMemo(() => town ? undefined : makeCartography(atlas), [atlas, town]);
  const [zoomStep, setZoomStep] = useState(1);
  const labelScale = 1 / Math.pow(zoomStep, .55);
  const names = useMemo(() => atlasLabels(atlas, [position, selected ?? -1, route?.to ?? -1], labelScale), [atlas, position, selected, route?.to, labelScale]);
  const sites = town?.blocks ?? atlas.cells;
  const xy = (i: number) => town ? townXY(town.blocks[i]) : regionalXY(atlas.cells[i]);
  const local = !!town;
  const width = local ? townGrid.left + town.width * townGrid.column + 14 : atlas.width * tileWidth + 46;
  const height = local ? townGrid.top + town.height * townGrid.row + (town.water ? 27 : 12) : atlas.height * 42 + 30;
  const tracking = follow !== undefined;
  const pan = usePanZoom(width, height, !tracking, selected === null || selected === undefined ? null : xy(selected));
  const zoom = pan.k;
  const step = tracking ? follow : zoom;
  useEffect(() => setZoomStep(Math.round(step * 2) / 2), [step]);
  const [aspect, setAspect] = useState(1.45);
  useEffect(() => {
    const svg = pan.svg.current;
    if (!tracking || !svg) return;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setAspect(width / height);
    });
    resize.observe(svg);
    return () => resize.disconnect();
  }, [tracking, pan.svg]);
  const point = positionOn(route, now, position, xy, chart);
  useEffect(() => { if (near) pan.centre(point.x, point.y, near === true ? undefined : near); }, []);
  // The TV's camera glides: out to take in a whole trip while the party waits to leave, in again once it is moving.
  const camera = useRef<{ x: number; y: number; w: number; at: number } | null>(null);
  const trip = tracking && !look && route && !local && now < route.depart + 1.5 ? xy(route.to) : null;
  const zoomed = tracking ? Math.min(width / follow, height * aspect) : width;
  const wide = trip ? Math.min(width, height * aspect, Math.max(zoomed, Math.abs(trip.x - point.x) * 1.5, Math.abs(trip.y - point.y) * 1.6 * aspect)) : zoomed;
  const aim = look ?? (trip ? { x: (trip.x + point.x) / 2, y: (trip.y + point.y) / 2 } : point);
  const place = (x: number, y: number, w: number) => ({ x: Math.max(w / 2, Math.min(width - w / 2, x)), y: w / aspect >= height ? height / 2 : Math.max(w / aspect / 2, Math.min(height - w / aspect / 2, y)), w });
  const goal = place(aim.x, aim.y, wide), clock = performance.now();
  if (!camera.current || document.documentElement.classList.contains('calm')) camera.current = { ...goal, at: clock };
  else {
    const c = camera.current, k = 1 - Math.exp(-(clock - c.at) / 650);
    // Settling exactly on the spot lets the still layer of the map stop redrawing.
    const near = Math.abs(goal.x - c.x) + Math.abs(goal.y - c.y) + Math.abs(goal.w - c.w) < .6;
    Object.assign(c, near ? { ...goal, at: clock } : { x: c.x + (goal.x - c.x) * k, y: c.y + (goal.y - c.y) * k, w: c.w + (goal.w - c.w) * k, at: clock });
  }
  const cam = place(camera.current.x, camera.current.y, camera.current.w);
  const trackedView = [cam.x - cam.w / 2, cam.y - cam.w / aspect / 2, cam.w, cam.w / aspect].join(' ');
  const rideMode = route && !local && now >= route.depart && route.mode !== 'walk' ? route.mode : null;
  const rideIndex = rideMode && route ? route.legs.findIndex(l => l.end > now) : -1;
  const rideLeg = rideIndex >= 0 ? route!.legs[rideIndex] : undefined;
  const rideProgress = rideLeg ? Math.max(0, (now - rideLeg.start) / (rideLeg.end - rideLeg.start)) : 0;
  const line = (a: number, b: number) => { const p = xy(a), q = xy(b); return { x1: p.x, y1: p.y, x2: q.x, y2: q.y }; };
  // Each note is drawn in the colour of the player who made it.
  const colorOf = (by: string) => people?.find(p => p.id === by)?.color ?? '#436c89';
  const excluded = new Map<number, Exclusion>();
  for (const note of notes) if (note.kind === 'exclude' && excluded.get(note.at) !== 'confirmed') {
    excluded.set(note.at, note.exclusion ?? 'suspected');
  }
  const noteRadii = notes.filter(n => n.kind === 'radius');
  const distance = (a: number, b: number) => local ? blockDistance(town.blocks[a], town.blocks[b]) : hexDistance(atlas.cells[a], atlas.cells[b]);
  const shadeColor = (at: number) => radius && distance(radius.at, at) <= radius.count ? local ? '#a8b5c3' : '#b4d8d3' :
    noteRadii.find(n => distance(n.at, at) <= n.radius!)?.by;
  const shaded = (at: number) => { const c = shadeColor(at); return c && c.startsWith('#') ? c : c ? colorOf(c) : null; };
  const target = (at: number) => curse?.targets.includes(at) && !curse.completed.includes(at);
  const showNames = curse?.fog !== 'names';
  const showLandmarks = curse?.fog !== 'landmarks';
  const districts = useMemo(() => {
    const groups = new Map<string, Point[]>();
    for (const c of atlas.cells) if (isLand(c) && c.region) groups.set(c.region, [...groups.get(c.region) ?? [], regionalXY(c)]);
    return [...groups].map(([name, pts]) => ({ name, x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length }));
  }, [atlas]);
  // District borders: the shared edge between neighbouring land hexes of different districts.
  const borders = useMemo(() => {
    const at = new Map(atlas.cells.map(c => [c.x + ',' + c.y, c]));
    const corners = (c: Hex) => { const p = regionalXY(c); return hexCorners.map(k => ({ x: p.x + k.x, y: p.y + k.y })); };
    const segs: string[] = [];
    for (const a of atlas.cells) {
      if (!isLand(a) || !a.region) continue;
      for (const [dx, dy] of [[1, 0], [-1, 1], [0, 1], [1, 1]]) {
        const b = at.get((a.x + dx) + ',' + (a.y + dy));
        if (!b || !isLand(b) || !b.region || b.region === a.region) continue;
        const bc = corners(b);
        const shared = corners(a).filter(p => bc.some(q => Math.abs(p.x - q.x) < 1 && Math.abs(p.y - q.y) < 1));
        if (shared.length === 2) segs.push('M' + shared[0].x.toFixed(1) + ' ' + shared[0].y.toFixed(1) + 'L' + shared[1].x.toFixed(1) + ' ' + shared[1].y.toFixed(1));
      }
    }
    return segs.join('');
  }, [atlas]);
  // The hider's map goes dark except for the towns there is time to get to.
  const lit = useMemo(() => reachable && new Set(reachable), [reachable?.join()]);
  const ruled = useMemo(() => new Set(ruledOut), [ruledOut]);
  const walked = new Set(inspected);
  const markAt = (at: number) => ruled.has(at) || walked.has(at) ? 'confirmed' : excluded.get(at);
  const heights = useMemo(() => {
    const all = sites.filter(c => local || isLand(c as Hex)).map(c => c.elevation);
    return { lo: Math.min(...all), hi: Math.max(...all) };
  }, [sites, local]);
  const wards = useMemo(() => {
    if (!town) return null;
    const labels = new Map<string, { x: number; y: number }>();
    const borders: string[] = [];
    for (const block of town.blocks) {
      const x = townGrid.left + block.x * townGrid.column, y = townGrid.top + block.y * townGrid.row;
      if (!labels.has(block.region)) labels.set(block.region, { x: x + 4, y: y + 10 });
      if (block.x && town.blocks[block.id - 1].region !== block.region) borders.push(`M${x} ${y}v${townGrid.row}`);
      if (block.y && town.blocks[block.id - town.width].region !== block.region) borders.push(`M${x} ${y}h${townGrid.column}`);
    }
    return { labels: [...labels], borders: borders.join(' ') };
  }, [town]);
  const drawing = useMemo(() => town ? <>
        <TownLandscape town={town} width={width} height={height} paper={id + '-paper'} />
        <TownRoads town={town} xy={xy} names={layer === 'transport' && showNames} />
        {town.blocks.map(b => {
          const p = xy(b.id), isSelected = selected === b.id, isChosen = chosen === b.id, mark = markAt(b.id);
          return <g key={b.id} data-site={b.id} data-crossed={mark} className={onSelect ? 'sk-map-hit' : undefined} onClick={onSelect ? () => onSelect(b.id) : undefined} transform={'translate(' + p.x + ' ' + p.y + ')'}>
            <rect x="-39" y="-34" width="78" height="67" rx="8" fill={shaded(b.id) ?? (isSelected ? '#fbf4dd' : 'transparent')} fillOpacity={isSelected || shaded(b.id) ? .64 : 1}
              stroke={isSelected ? '#19666a' : target(b.id) ? '#9a4265' : isChosen ? '#b14a39' : 'transparent'} strokeWidth="3" />
            <TownBuildings block={b} />
            {lit && (lit.has(b.id) ? <rect x="-39" y="-34" width="78" height="67" rx="8" fill="none" stroke="#d69a3a" strokeWidth="2" /> : selected !== b.id && <rect x="-41" y="-36" width="82" height="71" rx="4" fill="#10272d" fillOpacity=".42" />)}
            {showLandmarks && layer === 'landmarks' && (!landmark || b.tags.includes(landmark)) && <text className="sk-map-glyph" y="-13">{landmarkSymbols[landmark || b.kind] ?? '⌂'}</text>}
            {b.hiding && <circle cx="28" cy="-24" r="2.8" fill="#604532" />}
            {mark && <path d="M-15-16 15 12m0-28-30 28" className={'sk-cross-mark sk-cross-' + mark} />}
            {showNames && <text className={'sk-town-label' + (b.id === town.center || Object.values(town.arrivals).includes(b.id) ? ' sk-civic-label' : '')} y="30" style={b.name.length > 13 ? { fontSize: Math.max(7.6, 139 / b.name.length) } : undefined}>{b.name}</text>}
            <title>{b.name + ' · ' + b.region}</title>
          </g>;
        })}
        <g pointerEvents="none">
          <path className="sk-ward-border" d={wards?.borders} />
          {showNames && wards?.labels.map(([label, point]) => <text key={label} className="sk-ward-label" x={point.x} y={point.y}>{label}</text>)}
        </g>
      </> : <>
        <AtlasTerrain atlas={atlas} chart={chart!} id={id} width={width} height={height} />
        {atlas.cells.map(c => {
          const p = xy(c.id);
          const water = !isLand(c);
          const outlines = selected === c.id || chosen === c.id || target(c.id);
          if (water && !shaded(c.id)) return null;
          const dark = !!lit && !lit.has(c.id) && c.id !== position, glow = !!lit?.has(c.id);
          return <g key={c.id} data-site={c.id} data-crossed={markAt(c.id)} transform={'translate(' + p.x + ' ' + p.y + ')'} onClick={onSelect && !water ? () => onSelect(c.id) : undefined} className={onSelect && !water ? 'sk-map-hit' : undefined}>
            <polygon points={hexPoints} fill={shaded(c.id) ?? (layer === 'elevation' && !water ? elevationColor(c.elevation, heights.lo, heights.hi) : selected === c.id ? '#fcf5dc' : dark ? '#10272d' : 'transparent')}
              fillOpacity={shaded(c.id) ? .6 : dark && selected !== c.id ? .4 : .68} stroke={outlines ? selected === c.id ? '#19666a' : '#97596a' : glow ? '#ffd98a' : '#514e3f'}
              strokeOpacity={outlines || glow ? 1 : onSelect ? .12 : .045} strokeWidth={outlines ? 3 : glow ? 2.2 : .8} />
            <title>{c.name + ' · ' + BIOME_NAMES[c.biome] + ' · ' + c.region}</title>
          </g>;
        })}
        {layer !== 'transport' && <g pointerEvents="none"><path className="sk-district-border-halo" d={borders} /><path className="sk-district-border" d={borders} /></g>}
        {layer !== 'transport' && <g pointerEvents="none">{districts.map(d => <text key={d.name} className="sk-district" x={d.x} y={d.y}>{d.name}</text>)}</g>}
        <g pointerEvents="none">
          {atlas.links.filter(l => l.bridge && (layer === 'transport' || l.modes.includes('train') || l.modes.includes('coach') || l.a === curse?.bridge?.a && l.b === curse?.bridge?.b)).map(l => {
            const a = xy(l.a), b = xy(l.b);
            const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
            return <g key={l.a + '/' + l.b} transform={'translate(' + (a.x + b.x) / 2 + ' ' + (a.y + b.y) / 2 + ') rotate(' + angle + ')'}>
              <path d="M-13-4h26l-4 3v6H5q0-4-5-4t-5 4h-4V-1Z" stroke="#514f45" strokeWidth="1.15"
                fill={l.a === curse?.bridge?.a && l.b === curse?.bridge?.b ? '#a44c3f' : '#d8bf92'} />
              <path d="M-10-2h20M-8 1h4m8 0h4m-16 2h2m12 0h2" stroke="#8e7960" strokeWidth=".85" />
            </g>;
          })}
          {atlas.cells.map(c => {
            const p = xy(c.id);
            return <g transform={'translate(' + p.x + ' ' + p.y + ')'} key={c.id}>
              {c.settlement && <><Harbour atlas={atlas} cell={c} /><SettlementMark cell={c} reachable={reachable?.includes(c.id)} />
              </>}
              {markAt(c.id) && <path d="M-8-10 8 6m0-16-16 16" className={'sk-cross-mark sk-cross-' + markAt(c.id)} />}
              {showLandmarks && layer === 'landmarks' && (landmark ? c.tags.includes(landmark) || !!c.counts?.[landmark] : c.tags.some(tag => tag in landmarkSymbols)) &&
                <text className="sk-map-glyph" y="-10">{landmarkSymbols[landmark ?? c.tags.find(tag => tag in landmarkSymbols)!]}{landmark && (c.counts?.[landmark] ?? 0) > 1 ? c.counts![landmark] : ''}</text>}
              {layer === 'elevation' && c.biome !== 'sea' && <text className="sk-map-elev" y="-11">{c.elevation}</text>}
            </g>;
          })}
        </g>
      </>, [atlas, town, chart, id, width, height, selected, chosen, reachable, layer, landmark, labelScale, names, notes, radius, inspected, curse, onSelect, borders, ruled, lit]);
  /** Town names go over the passing trains, or a busy junction hides which town it is. */
  const labels = useMemo(() => !town && showNames && <g pointerEvents="none">
    {atlas.cells.map(c => { const p = xy(c.id); return c.settlement && names.has(c.id) && <text key={c.id} transform={'translate(' + p.x + ' ' + p.y + ')' + (labelScale === 1 ? '' : ' scale(' + labelScale + ')')} y={18 * labelScale}
      className={'sk-hex-label ' + (c.settlement === 'city' ? 'sk-city-label' : '')}>{c.name}</text>; })}
  </g>, [atlas, town, showNames, names, labelScale]);
  const painting = useRef<{ pointer: number; x: number; y: number; marks: Set<number> } | null>(null);
  const touchPlace = (x: number, y: number) => {
    const stroke = painting.current!;
    const at = pan.pointAt(x, y);
    let best = -1, gap = Infinity;
    for (const site of sites) {
      const q = xy(site.id), d = Math.hypot(q.x - at.x, q.y - at.y);
      if (d < gap) { gap = d; best = site.id; }
    }
    if (best < 0 || gap > (local ? 56 : tileRadius + 2) || !local && !isLand(atlas.cells[best]) || stroke.marks.has(best)) return;
    paint!(best, stroke.marks.size === 0);
    stroke.marks.add(best);
  };
  const brush = {
    onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
      if (painting.current || !e.isPrimary || e.button !== 0) return;
      painting.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, marks: new Set() };
      e.currentTarget.setPointerCapture(e.pointerId);
      touchPlace(e.clientX, e.clientY);
    },
    onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
      const stroke = painting.current;
      if (!stroke || stroke.pointer !== e.pointerId) return;
      const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - stroke.x, e.clientY - stroke.y) / 8));
      for (let i = 1; i <= steps; i++) touchPlace(stroke.x + (e.clientX - stroke.x) * i / steps, stroke.y + (e.clientY - stroke.y) * i / steps);
      stroke.x = e.clientX; stroke.y = e.clientY;
    },
    onLostPointerCapture() { painting.current = null; },
    onClickCapture(e: React.MouseEvent) { e.stopPropagation(); },
  };
  const itineraries = useMemo(() => [routePreview, route].map(journey => journey && ({
    path: curvePath(journey.legs.map(leg => routeCurve(chart, journey.mode, leg, xy))),
    passes: footOnlyPasses(journey).map(leg => curvePosition(routeCurve(chart, journey.mode, leg, xy), .5)),
  })), [routePreview, route, chart, atlas, town]);
  return <div className={'sk-map-frame ' + (onSelect ? 'sk-map-controls' : '') + ' ' + (local ? 'sk-town-frame' : '') + (paint ? ' sk-map-crossing' : '')}>
    {!tracking && <div className="sk-zoom" role="group" aria-label="Map zoom">
      <button className="sk-zoom-fit" onClick={() => pan.centre(point.x, point.y)} aria-label="Zoom to your position">Center</button>
      <button onClick={pan.zoomIn} disabled={zoom >= MAX_ZOOM} aria-label="Zoom in">+</button>
      <button onClick={pan.zoomOut} disabled={zoom <= 1} aria-label="Zoom out">−</button>
      {zoom > 1 && <button className="sk-zoom-fit" onClick={pan.fit}>Fit map</button>}
    </div>}
    {/* On the TV the land is a layer of its own, so trains crossing it don't make all of it redraw. */}
    {tracking && <svg className="sk-map sk-map-land" aria-hidden="true" viewBox={trackedView}><defs><pattern id={id + '-paper'} x="0" y="0" width="13" height="13" patternUnits="userSpaceOnUse"><path d="M1 5h1m6 6h1m4 -7h1" stroke="#4f593b" opacity=".13" /></pattern></defs>{drawing}</svg>}
    <svg ref={pan.svg} className="sk-map" role="img" aria-label={town ? town.name + ' street map' : atlas.name + ' regional atlas'}
      viewBox={tracking ? trackedView : pan.viewBox} {...(tracking ? {} : paint ? brush : pan.handlers)}>
      {!tracking && <defs>
        <pattern id={id + '-paper'} x="0" y="0" width="13" height="13" patternUnits="userSpaceOnUse"><path d="M1 5h1m6 6h1m4 -7h1" stroke="#4f593b" opacity=".13" /></pattern>
      </defs>}
      {!tracking && drawing}
      {traffic && chart && <Traffic atlas={atlas} chart={chart} now={now} pace={traffic.pace} schedule={traffic.schedule} />}
      {!tracking && labels}
      {living?.sky !== undefined && !local && <Sky atlas={atlas} now={living.sky} width={width} height={height} id={id} />}
      {living?.asking && <Rings at={point} now={now} />}
      <g pointerEvents="none">
        {[routePreview, route].map((journey, i) => journey && <g key={i}>
          <path d={itineraries[i]?.path} fill="none" stroke="#fff3d1" strokeWidth={i ? 8 : 6} strokeLinecap="round" opacity=".83" />
          <path d={itineraries[i]?.path} fill="none"
            stroke={i ? '#a45431' : '#236668'} strokeWidth={i ? 5 : 3.4} strokeLinecap="round" strokeDasharray={i ? undefined : '6 5'} />
          {itineraries[i]?.passes.map(pose => <PassMark key={pose.x + '/' + pose.y} {...pose} selected />)}
          {i > 0 && <circle cx={xy(journey.to).x} cy={xy(journey.to).y} r="8" fill="#f5dfad" stroke="#a45431" strokeWidth="2.2" />}
        </g>)}
        {notes.filter(n => n.kind === 'line' && n.to !== undefined).map(n => <line key={n.id} {...line(n.at, n.to!)} stroke={colorOf(n.by)} strokeWidth="2.6" strokeDasharray="5 4" />)}
        {noteRadii.map(n => { const p = xy(n.at); return <circle key={n.id} cx={p.x} cy={p.y} r={(n.radius! + .5) * (local ? 96 : tileWidth)} fill="none" stroke={colorOf(n.by)} strokeWidth="2" strokeDasharray="7 5" />; })}
        {measure && <line {...line(measure.at, measure.to)} stroke="#293e63" strokeWidth="3" strokeDasharray="5 4" />}
        {notes.filter(n => n.kind === 'pin').map(n => { const p = xy(n.at); return <text className="sk-map-glyph" x={p.x + 11} y={p.y - 8} key={n.id} style={{ fill: colorOf(n.by) }}>⚑</text>; })}
        {chosen !== null && chosen !== undefined && <circle cx={xy(chosen).x} cy={xy(chosen).y} r={local ? 33 : 13} fill="none" stroke="#a33d2c" strokeWidth="3" strokeDasharray="4 3" />}
        {rideMode && rideLeg && <Vehicle mode={rideMode} pose={point}
          behind={rideMode === 'train' ? distance => trailingPose(chart, rideMode, route!.legs, rideIndex, rideProgress, distance, xy) : undefined}
          spin={(rideIndex + rideProgress) * 780} moving={now >= rideLeg.start} active />}
        {!local && others?.map(o => {
          const at = positionOn(o.travel, now, o.position, xy, chart);
          return <g key={'party' + o.party} opacity=".85">
            {o.travel && <path d={curvePath(o.travel.legs.map(leg => routeCurve(chart, o.travel!.mode, leg, xy)))} fill="none" stroke="#5a7fa8" strokeWidth="3.4" strokeLinecap="round" strokeDasharray="2 7" />}
            {o.people.map((p, i, all) => <g key={p.id} className="sk-moving" style={{ transform: 'translate(' + (at.x + (i - (all.length - 1) / 2) * 12) + 'px,' + (at.y + 14 + (i % 2) * 6) + 'px)' }}>
              <circle r="7.4" fill={p.color} stroke="#5a7fa8" strokeWidth="2" /><text className="sk-map-avatar" y="4" style={{ fontSize: 9 }}>{p.avatar}</text><title>{p.name}</title></g>)}
          </g>;
        })}
        {(people ? people : [{ id: 'group', name: 'Search party', color: '#a85138', avatar: '●' }]).map((p, i, all) => {
          const x = point.x + (i - (all.length - 1) / 2) * 16, y = point.y - (rideMode ? 24 : 10) - (i % 2) * 8;
          const who = living?.players.find(q => q.id === p.id);
          if (who) return <Counter key={p.id} p={who} x={point.x + (i - (all.length - 1) / 2) * 19} y={y - 2} hop={route && now >= route.depart && !rideMode ? Math.sin(now * 9 + i * 1.3) : 0} size={local ? 15 : 12} />;
          return <g key={p.id} className="sk-moving" style={{ transform: 'translate(' + x + 'px,' + y + 'px)' }}><circle cy="2" r="10.5" fill="#263c35" opacity=".48" /><circle r="9.3" fill={p.color} stroke="#fff1ce" strokeWidth="1.5" />
            <text className="sk-map-avatar" y="5">{p.avatar}</text><title>{p.name}</title></g>;
        })}
        {living?.hound && !!people?.length && <Hound x={point.x + people.length * 9.5 + (local ? 20 : 16)} y={point.y - (rideMode ? 22 : 7)} t={now} trot={!!route && now >= route.depart && !rideMode} left={!!route && xy(route.to).x < point.x} size={local ? 1.25 : 1} />}
      </g>
      {typeof children === 'function' ? children(chart, xy) : children}
      {!tracking && <g transform={`translate(${width - 32} ${local ? 54 : 38})`} pointerEvents="none">
        <circle r="16" fill="#efe5c5" stroke="#54726a" strokeWidth=".85" /><circle r="12.5" fill="none" stroke="#9e9779" strokeWidth=".6" />
        <path d="M0-13 4 0 0 12-4 0Z M-12 0-3-2 3-2 12 0 3 2-3 2Z" fill="#527568" opacity=".45" />
        <path d="M0-13 4 0 0-1-4 0Z" fill="#234844" /><text className="sk-map-elev" y="-20">N</text>
      </g>}
    </svg>
    {tracking && labels && <svg className="sk-map sk-map-land sk-map-names" aria-hidden="true" viewBox={trackedView}>{labels}</svg>}
  </div>;
}

export function SketchImage({ sketch }: { sketch: Sketch }) {
  const scale = (n: number) => 90 + n * 45;
  return <svg className="sk-sketch" viewBox="0 0 180 180" role="img" aria-label={sketch.caption}>
    <rect width="180" height="180" rx="10" fill="#eedfc0" />
    {sketch.water.map(([x, y], i) => <circle key={i} cx={scale(x)} cy={scale(y)} r="28" fill="#a3bfc0" opacity=".73" />)}
    {sketch.streets.map(([x, y, ex, ey], i) => <line key={i} x1={scale(x)} y1={scale(y)} x2={scale(ex)} y2={scale(ey)} stroke="#9b835e" strokeWidth="5" opacity=".65" />)}
    {sketch.marks.map((m, i) => <g key={i} transform={'translate(' + scale(m.x) + ' ' + scale(m.y) + ')'}>
      {m.kind === 'green' ? <circle r="10" fill="#8d9e73" /> : <path d={m.kind === 'spire' ? 'M-8 10V-5L0-16l8 11v15Z' : 'M-10 8v-12L0-10l10 6V8Z'} fill="#a07052" stroke="#614b3c" />}
    </g>)}
  </svg>;
}

/** A photo clue: a north-up crop of a few blocks, drawn in the same style as the town map (landmarks marked) so seekers can find the scene. */
export function PhotoImage({ photo }: { photo: Photo }) {
  const id = useId();
  const cw = 96, ch = 87, width = photo.width * cw, height = photo.height * ch;
  const at = (x: number, y: number) => ({ x: (x + .5) * cw, y: (y + .5) * ch });
  return <svg className="sk-photo" viewBox={'-10 -10 ' + (width + 20) + ' ' + (height + 34)} role="img" aria-label={PHOTO_NAMES[photo.kind] ? 'Town photo featuring ' + PHOTO_NAMES[photo.kind] : 'Town photo clue'}
    style={{ maxWidth: photo.width * 5.5 + 'rem' }}>
    <defs><pattern id={id + '-paper'} width="13" height="13" patternUnits="userSpaceOnUse"><path d="M1 5h1m6 6h1m4 -7h1" stroke="#4f593b" opacity=".13" /></pattern></defs>
    <rect x="-10" y="-10" width={width + 20} height={height + 34} rx="4" fill="#f4ecd8" stroke="#a49373" />
    <rect width={width} height={height} fill="#caba95" />
    <rect width={width} height={height} fill={'url(#' + id + '-paper)'} />
    {photo.cells.filter(c => c.water).map((c, i) => <rect key={'w' + i} x={c.x * cw} y={(c.y + .62) * ch} width={cw} height={ch * .38} fill="#5b9299" />)}
    {photo.streets.map(([ax, ay, bx, by], i) => { const a = at(ax, ay), b = at(bx, by); return <g key={'s' + i}>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#927956" strokeWidth="17" /><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#f5e6bf" strokeWidth="13" /></g>; })}
    {photo.kind !== 'trace' && photo.cells.map((c, i) => { const p = at(c.x, c.y); return <g key={i} transform={'translate(' + p.x + ' ' + p.y + ')'}>
      <TownBuildings block={{ kind: c.kind }} />
      {c.kind !== 'house' && c.kind !== 'field' && <text className="sk-map-glyph" y="-13">{landmarkSymbols[c.kind] ?? ''}</text>}
    </g>; })}
    <rect width={width} height={height} fill="none" stroke="#6d5b45" strokeWidth="1.5" />
  </svg>;
}

/** The hider's photo: their own town map with a frame on it. Pick a frame shape, tap a block to move the frame there, then send. */
export function PhotoPicker({ atlas, town, kind, anchor, onSend, onChange }: { atlas: Atlas; town: Town; kind: string; anchor: number | null; onSend(crop: Crop): void; onChange?(crop: Crop): void }) {
  const legal = useMemo(() => photoCrops(town, kind, anchor), [town, kind, anchor]);
  const [crop, setCrop] = useState<Crop>(() => legal[0] ?? { x: 0, y: 0, width: 2, height: 2 });
  const choose = (next: Crop) => {
    setCrop(next);
    if (validCrop(town, kind, next, anchor)) onChange?.(next);
  };
  const place = (x: number, y: number, width = crop.width, height = crop.height) => {
    choose({ width, height, x: Math.max(0, Math.min(town.width - width, x)), y: Math.max(0, Math.min(town.height - height, y)) });
  };
  const ok = validCrop(town, kind, crop, anchor);
  // The frame on screen counts as the choice if time runs out, even before it is moved.
  useEffect(() => { if (ok) onChange?.(crop); }, []);
  const name = PHOTO_NAMES[kind];
  const instruction = kind === 'tallest' ? 'Frame a tallest structure.' : kind === 'trace' ? 'Frame two connected street turns.' :
    name ? 'Include the ' + name + '.' : 'Choose a frame inside the town.';
  const local = isLocalPhoto(kind);
  return <div className="sk-photo-picker">
    <small>{local ? 'Choose one of the eligible views.' : instruction}</small>
    <div className="sk-tool-buttons">{local ? legal.map((frame, i) => <button key={i} aria-pressed={frame === crop} onClick={() => choose(frame)}>View {i + 1}</button>) :
      photoShapes(kind).map(([w, h]) => <button key={w + '/' + h} aria-pressed={crop.width === w && crop.height === h}
        onClick={() => place(crop.x, crop.y, w, h)}>{w} × {h}</button>)}</div>
    <SeekMap atlas={atlas} town={town} position={local && anchor !== null ? anchor : town.entrance} chosen={local ? anchor : null} now={0} layer="landmarks" landmark={name ? kind : undefined} people={[]}
      onSelect={local ? undefined : id => { const b = town.blocks[id]; place(b.x - Math.floor(crop.width / 2), b.y - Math.floor(crop.height / 2)); }}>
      <rect x={townGrid.left + crop.x * townGrid.column} y={townGrid.top + crop.y * townGrid.row} width={crop.width * townGrid.column} height={crop.height * townGrid.row} rx="6" pointerEvents="none"
        fill={ok ? 'rgba(255,245,215,.18)' : 'rgba(177,74,57,.12)'} stroke={ok ? '#1f4f5c' : '#b14a39'} strokeWidth="5" strokeDasharray={ok ? undefined : '12 8'} />
    </SeekMap>
    <button className="sk-primary" disabled={!ok} onClick={() => onSend(crop)}>{ok ? 'Send photo' : 'Choose a valid frame'}</button>
  </div>;
}
