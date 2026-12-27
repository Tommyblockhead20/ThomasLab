// Botched event playback in 3D: a 3/4 (oblique) view drawn on a canvas.
// Every racer shares one track (lanes side by side), the camera follows the pack and zooms to fit it,
// and the scene adds a crowd, dust, boost flames, splashes, a live order board and commentary.
// The simulation is untouched: this only draws the frames the server sent.
import { useEffect, useRef, useState } from 'react';
import type { Bot, Frame, World } from './three/world';
import { ARENA_EVENTS, BRAWL_EVENTS, COURSE, DECOY, JUMP, kindOf, partsOf, slotsOf, OIL, SAIL, POND, POTATO, RUMBLE, SLOTS, ST, TUG_TIE, hillAngle, hotHeight, hotLegs, legAt, legHeight, ringAt, rumbleLine, rumbleWidth, type EventId, type GadgetLog, type HotRun, type Leg, type PartId, type Robot, type Slot } from '../../../shared/botched-rules';
import type { PlayerInfo } from '../../../shared/types';
import { lerpFrame } from './Robot';
import { playSfx } from '../../audio';
import { characterPic } from '../../ui/character';
import { graphics } from '../../ui/graphics';
import { getNet, report } from '../../net';
import { runLoop } from '../../ui/health';

/** Seconds of "3, 2, 1, GO" before the frames start. Matches COUNTDOWN in server/games/botched.ts. */
export const COUNTDOWN = 3;
/** Replays run at this share of real speed, and start this long after the finish. */
const SLOW = 0.4, REPLAY_AT = 1.4, REPLAY = 6;
/** The moment worth seeing again: a tight finish, the last robot out, the winning jump, or else the biggest upset. `t` in simulation seconds. */
function highlight(S: any, kind: EventId): { t: number; who: number } | null {
  const F: number[][][] = S.frames, hits: { t: number; who: number; st: number }[] = [];
  for (let k = 1; k < F.length; k++) F[k].forEach((f, i) => { if (f[3] !== F[k - 1][i]?.[3]) hits.push({ t: k * S.dt, who: i, st: f[3] }); });
  const of = (...st: number[]) => hits.filter((h) => st.includes(h.st));
  if (ARENA_EVENTS.includes(kind) || kind === 'potato') return of(ST.out).at(-1) ?? of(ST.flipped).at(-1) ?? null;
  const best = (S.value as number[] | undefined)?.indexOf(Math.max(...(S.value ?? [0]))) ?? -1, home = of(ST.done);
  if (kind === 'jump') return home.find((h) => h.who === best) ?? home[0] ?? null;
  const close = home.length > 1 && home[1].t - home[0].t < 1.2 * S.speed;
  return (close ? home[0] : (of(ST.out).at(-1) ?? of(ST.flipped)[0] ?? home[0] ?? of(ST.sunk).at(-1))) ?? null;
}

type V3 = [number, number, number];
interface Cam { x: number; y: number; z: number; s: number; cx: number; cy: number; /** The 3D camera, when there is one: where a spot lands on this canvas. */ view?: (x: number, y: number, z: number) => [number, number] }

// ---------- 3D ----------
type World3D = typeof import('./three/world');
let world3D: World3D | null = null, fetching: Promise<unknown> | null = null;
/** This computer can't keep up with the 3D stadium, so the rest of its races are drawn flat. */
let tooSlow = false;
/** Fetches the 3D stadium (big, so only when Botched is on). Without it, or without WebGL, everything is drawn flat as before. */
export function loadStadium3D() {
  fetching ??= import('./three/world').then((m) => (world3D = m)).catch((e) => console.warn('The 3D stadium is unavailable; drawing it flat.', e));
}
interface Poly { v: V3[]; f: number[][]; color: string; glow?: boolean; wing?: true }
interface Pose { x: number; y: number; z: number; yaw: number; pitch: number; flip: boolean; sc: number }

// Depth axis is drawn up and to the right. D is the direction "into" the screen.
const KX = 0.42, KY = 0.5;
const D: V3 = [-KX, 1, -KY];
const LIGHT = norm([-0.35, -0.6, 1]);
const VW = 1000, VH = 560;

function norm(a: V3): V3 { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const P = (c: Cam, X: number, Y: number, Z: number): [number, number] => c.view ? c.view(X, Y, Z) : [c.cx + (X - c.x + (Y - c.y) * KX) * c.s, c.cy - (Z - c.z + (Y - c.y) * KY) * c.s];
/** Small deterministic hash in [0, 1). */
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function rgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [136, 136, 136];
}
function shade(hex: string, f: number, a = 1) {
  const [r, g, b] = rgb(hex);
  const m = (v: number) => Math.round(clamp(f > 1 ? v + (255 - v) * (f - 1) : v * f, 0, 255));
  return a < 1 ? `rgba(${m(r)},${m(g)},${m(b)},${a})` : `rgb(${m(r)},${m(g)},${m(b)})`;
}

// ---------- robot geometry (robot units: x forward, y left/right, z up; ground at z = 0) ----------
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, extra: Partial<Poly> = {}): Poly {
  const v: V3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  return { v, f: [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], color, ...extra };
}
function wheel(cx: number, cy: number, r: number, w: number, color: string): Poly {
  const n = 12, v: V3[] = [];
  for (const y of [cy - w / 2, cy + w / 2]) for (let i = 0; i < n; i++) v.push([cx + Math.cos((i / n) * Math.PI * 2) * r, y, r + Math.sin((i / n) * Math.PI * 2) * r]);
  const f = [[...Array(n).keys()], [...Array(n).keys()].map((i) => i + n)];
  for (let i = 0; i < n; i++) f.push([i, (i + 1) % n, ((i + 1) % n) + n, i + n]);
  return { v, f, color };
}
function extrude(rings: V3[][], color: string): Poly {
  const indices = rings[0].map((_, i) => i);
  const n = indices.length;
  return { v: rings.flat(), f: [indices, indices.map(i => i + n), ...indices.map(i => [i, (i + 1) % n, (i + 1) % n + n, i + n])], color };
}
function tube(x0: number, x1: number, y: number, z: number, radius: number, color: string): Poly {
  return extrude([x0, x1].map(x => Array.from({ length: 10 }, (_, i): V3 => {
    const angle = i * Math.PI / 5;
    return [x, y + Math.cos(angle) * radius, z + Math.sin(angle) * radius];
  })), color);
}
function plate(profile: [number, number][], y0: number, y1: number, color: string): Poly {
  return extrude([y0, y1].map(y => profile.map(([x, z]): V3 => [x, y, z])), color);
}

const PART_COLOR: Record<PartId, string> = {
  booster: '#8d99ae', motor: '#6c757d', bigWheels: '#222', grippy: '#222', armor: '#adb5bd', counterweight: '#343a40',
  hammer: '#b08968', wedge: '#ced4da', battery: '#2a9d8f', suspension: '#ffb703', wings: '#f1f3f5', floats: '#ffd60a',
  fan: '#90e0ef', spikes: '#6a994e', magnet: '#e63946', treads: '#2b2b2b',
  nitro: '#7b2cbf', gyro: '#4cc9f0', forcefield: '#80ffdb',
  riserBlocks: '#bc6c25', waterJet: '#0077b6', flywheel: '#dee2e6',
  pontoons: '#ffd166', plow: '#f4a261', springLegs: '#c77dff', rotor: '#adb5bd', bumper: '#e76f51', solar: '#1d3557',
  grappler: '#8d6e63', decoy: '#ffafcc', ballast: '#495057', overclock: '#06d6a0', minibot: '#ef476f', remote: '#a084ca',
  oil: '#343a40', spikeGun: '#db6567', balloon: '#ff5d73', sail: '#f4f1de', repair: '#42a99b', sponsor: '#ffd166', mystery: '#a084ca',
};

interface Built { polys: Poly[]; top: number; booster: { at: V3; dir: V3 } | null; waterJet: V3 | null }
const built = new Map<string, Built>();
function buildRobot(r: Robot, color: string): Built {
  const key = JSON.stringify(r) + color;
  const hit = built.get(key);
  if (hit) return hit;
  const big = r.wheels === 'bigWheels', grippy = r.wheels === 'grippy', treads = r.wheels === 'treads';
  const wr = big ? 0.38 : treads ? 0.23 : 0.27;
  const lift = wr - 0.27;
  const base = r.base ?? 'box';
  const z0 = 0.28 + lift, top = (base === 'lowrider' ? 0.62 : base === 'tower' ? 1.15 : base === 'dome' ? 0.85 : base === 'skiff' ? 0.72 : base === 'hauler' ? 0.9 : 0.8) + lift;
  const hw = base === 'lowrider' ? 0.65 : base === 'tower' ? 0.45 : base === 'hauler' ? 0.64 : 0.55, hl = base === 'lowrider' ? 1.12 : base === 'tower' ? 0.8 : base === 'skiff' ? 1.2 : base === 'hauler' ? 1.06 : 1;
  const polys: Poly[] = [];
  const wy = base === 'hauler' ? 0.74 : 0.64;
  if (treads) for (const y of [-wy, wy]) polys.push(box(-0.62 - wr, 0.62 + wr, y - 0.13, y + 0.13, 0, wr * 2, '#2b2b2b'));
  else for (const x of [-0.62, 0.62]) for (const y of [-wy, wy]) polys.push(wheel(x, y, wr, grippy ? 0.3 : 0.2, grippy ? '#3a2e1f' : '#1d1d1f'));
  if (base === 'dome') {
    polys.push(box(-1, 1, -0.55, 0.55, z0, z0 + 0.25, color));
    polys.push(box(-0.8, 0.8, -0.45, 0.45, z0 + 0.25, top - 0.15, shade(color, 1.1)));
    polys.push(box(-0.5, 0.5, -0.3, 0.3, top - 0.15, top, shade(color, 1.2)));
  } else if (base === 'skiff') {
    // boat hull: a body, a narrower raised prow and a white waterline stripe
    polys.push(box(-1.02, 0.85, -0.58, 0.58, z0, top, color));
    polys.push(box(0.85, 1.2, -0.36, 0.36, z0 + 0.18, top, shade(color, 1.1)));
    polys.push(box(-1.03, 1.21, -0.6, 0.6, z0 + 0.12, z0 + 0.19, '#f4f4f4'));
  } else {
    polys.push(box(-hl, hl, -hw, hw, z0, top, color));
    polys.push(box(-hl + 0.08, hl * 0.6, -hw + 0.13, hw - 0.13, top, top + 0.06, shade(color, 0.8)));
  }
  if (base === 'hauler') polys.push(box(.5, 1.04, -hw + .04, hw - .04, top, top + .2, shade(color, 1.08)));
  // face: a dark visor with two glowing eyes on the front
  const visorTop = base === 'dome' ? z0 + .23 : z0 + (top - z0) * .75;
  polys.push(box(hl - .02, hl + .04, -.38, .38, z0 + .08, visorTop, '#1b1b2f'));
  polys.push(box(hl + .035, hl + .055, -.26, -.1, z0 + .115, visorTop - .03, '#7fe7ff', { glow: true }));
  polys.push(box(hl + .035, hl + .055, .1, .26, z0 + .115, visorTop - .03, '#7fe7ff', { glow: true }));
  // antenna
  polys.push(box(-0.66, -0.6, -0.03, 0.03, top, top + 0.45, '#444'));
  polys.push(box(-0.7, -0.56, -0.07, 0.07, top + 0.45, top + 0.58, '#ff5d5d', { glow: true }));
  let booster: Built['booster'] = null;
  let waterJet: V3 | null = null;
  const low = base === 'lowrider', dome = base === 'dome', skiff = base === 'skiff';
  const slotBox: Record<Exclude<Slot, 'wheels'>, [number, number, number, number]> = {
    front: dome ? [hl - .04, hl + .36, z0 + .26, z0 + .52] : [hl - .04, hl + .36, z0 + .03, visorTop + .04],
    chin: [hl - .04, hl + .36, z0 - .04, z0 + .22],
    topFront: low ? [.42, .88, top, top + .32] : [.25, .75, top, top + .32],
    roofMid: base === 'hauler' ? [-.4, .1, top, top + .34] : [-.23, .23, top, top + .32],
    mast: [-.22, .22, top + .45, top + .77],
    topRear: low ? [-.88, -.42, top, top + .32] : skiff ? [-.45, .05, top, top + .32] : [-.75, -.25, top, top + .32],
    rear: [-hl - .36, -hl + .04, z0 + .05, visorTop + .04],
    under: skiff ? [0.1, 0.7, z0 - 0.14, z0] : [-0.35, 0.35, z0 - 0.14, z0],
    keel: [-0.85, -0.25, z0 - 0.26, z0 - 0.12],
  };
  // The mast stands on a post; the keel hangs on a fin.
  if (base === 'tower') polys.push(box(-.04, .04, -.04, .04, top, top + .45, '#5a6670'));
  if (base === 'skiff') polys.push(box(-.6, -.5, -.03, .03, z0 - .12, z0, '#5a6670'));
  for (const spot of slotsOf(r)) {
    if (spot === 'wheels') continue;
    const part = r[spot], slot = kindOf(spot);
    if (!part) continue;
    const [x0, x1, za, zb] = slotBox[spot];
    const c = PART_COLOR[part];
    const x = (x0 + x1) / 2, z = (za + zb) / 2;
    const cap = '#404b52';
    if (slot.startsWith('top') || slot === 'under') {
      const contact = slot === 'under' ? zb : za;
      polys.push(box(x0 - .055, x1 + .055, -.33, .33, contact - .045, contact + .026, '#293640'));
      for (const rail of [-.29, .21]) polys.push(box(x0 - .035, x1 + .035, rail, rail + .08, contact, contact + .06, '#657988'));
    } else {
      const plane = slot === 'front' ? hl : -hl;
      polys.push(box(plane - .06, plane + .06, -.37, .37, za, zb, cap));
      for (const inset of [-.36, .29]) polys.push(box(plane - .09, plane + .09, inset, inset + .07, za + .02, zb - .02, '#74888a'));
    }
    if (part === 'wings') {
      polys.push(box(x0 + 0.1, x1 - 0.1, -0.06, 0.06, za, slot === 'under' ? zb : za + 0.3, '#666'));
      const zw = slot === 'under' ? z0 - 0.05 : za + 0.3;
      for (const side of [-1, 1]) {
        const [inner, outer] = side < 0 ? [-1.35, -.02] : [.02, 1.35];
        polys.push(box(x0 - .1, x1 + .1, inner, outer, zw, zw + .06, c, { wing: true }));
        polys.push(box(x0 - .11, x0 - .04, inner, outer, zw + .006, zw + .068, shade(c, .72), { wing: true }));
      }
    } else if (part === 'balloon') {
      polys.push(box(x - .02, x + .02, -.02, .02, za, za + .55, '#d8e7ec'));
      for (const [r0, r1, h0, h1] of [[.1, .26, .5, .62], [.26, .34, .62, .78], [.34, .34, .78, .98], [.34, .24, .98, 1.14], [.24, .08, 1.14, 1.22]])
        polys.push(extrude([[r0, h0], [r1, h1]].map(([rad, h]) => Array.from({ length: 10 }, (_, i): V3 => [x + Math.cos(i * Math.PI / 5) * rad, Math.sin(i * Math.PI / 5) * rad, za + h])), c));
    } else if (part === 'sail') {
      polys.push(box(x - .03, x + .03, -.03, .03, za, za + 1.05, '#8b5e3c'));
      // Bellied forward: the wind comes from the robots ahead, swirling in behind them.
      const belly = [[-.5, 0], [-.25, .16], [0, .22], [.25, .16], [.5, 0]];
      polys.push(extrude([[za + .22, 1], [za + .98, .8]].map(([h, w]) => [...belly.map(([y, b]): V3 => [x + .04 + b, y * w, h]), ...belly.slice().reverse().map(([y, b]): V3 => [x + .01 + b, y * w, h])]), c));
      polys.push(extrude([[za + .5, .95], [za + .68, .88]].map(([h, w]) => [...belly.map(([y, b]): V3 => [x + .055 + b, y * w, h]), ...belly.slice().reverse().map(([y, b]): V3 => [x + b, y * w, h])]), '#e07a5f'));
    } else if (part === 'spikeGun') {
      polys.push(box(x0, x1 - .08, -.24, .24, za, zb, c));
      for (const y of [-.15, 0, .15]) { polys.push(tube(x1 - .1, x1 + .12, y, z, .05, '#495057')); polys.push(tube(x1 + .12, x1 + .26, y, z, .018, '#e2edf0')); }
    } else if (part === 'sponsor') {
      polys.push(box(slot === 'rear' ? x1 - .06 : x0, slot === 'front' ? x0 + .06 : x1, -.3, .3, za, slot === 'front' || slot === 'rear' ? zb : za + .06, c));
    } else if (part === 'floats') {
      if (slot.startsWith('top')) for (const y of [-.34, .34]) polys.push(tube(x0 - .11, x1 + .11, y, za + .15, .14, c));
      else for (const y of [-.76, .76]) {
        polys.push(box(-.53, .53, Math.min(0, y), Math.max(0, y), z0, z0 + .08, cap));
        polys.push(tube(-.92, .92, y, z0 + .06, .18, c));
      }
    } else if (part === 'wedge') {
      const dir = slot === 'front' ? 1 : -1;
      const root = dir * (hl - .05), lip = root + dir * .61;
      const floor = .075 + lift;
      polys.push(plate([[root, floor], [lip, floor], [root, za + .29]], -.55, .55, c));
    } else if (part === 'armor') {
      if (slot === 'front') polys.push(box(hl - .03, hl + .14, -.62, .62, za - .06, zb + .08, c));
      else if (slot === 'rear') polys.push(box(-hl - .14, -hl + .03, -.62, .62, za - .06, zb + .08, c));
      else polys.push(box(x0 - 0.15, x1 + 0.15, -0.6, 0.6, za, za + 0.12, c));
    } else if (part === 'booster' || part === 'nitro' || part === 'waterJet' || part === 'fan') {
      const outlets = part === 'waterJet' ? [-.15, .15] : [0];
      const radius = part === 'fan' ? .22 : part === 'waterJet' ? .105 : .13;
      polys.push(box(x - .1, x1 + .05, -.23, .23, za, z + .045, cap));
      for (const y of outlets) {
        polys.push(tube(x0, x1, y, z, radius, c));
        polys.push(tube(x0 - .06, x0 + .015, y, z, radius * 1.04, '#b4b5ad'));
        polys.push(tube(x0 - .071, x0 - .058, y, z, radius * .69, part === 'waterJet' ? '#67c6d2' : '#333b42'));
      }
      if (part === 'booster' || part === 'nitro') {
        booster = slot === 'under' ? { at: [0, 0, za], dir: [0, 0, -1] } : { at: [x0 - .10, 0, z], dir: [-1, 0, 0] };
      }
      if (part === 'waterJet') waterJet = [x0 - .12, 0, z];
    } else if (part === 'hammer') {
      polys.push(box(x - .06, x + .06, -.06, .06, za, za + .38, '#7f5539'));
      polys.push(box(x - .17, x + .26, -.18, .18, za + .33, za + .53, '#495057'));
    } else if (part === 'spikes') {
      const side = slot === 'front' || slot === 'rear';
      const dir = slot === 'front' ? 1 : -1;
      const nose = dir * hl;
      for (const y of [-.28, 0, .28]) polys.push(plate(side ?
        [[nose, za], [nose, zb], [nose + dir * .39, z]] : [[x - .12, za], [x + .12, za], [x + .05, zb + .10]], y - .05, y + .05, '#9dabac'));
    } else {
      const band = Math.max(.035, (zb - za) * .24);
      polys.push(box(x0, x1, -.26, .26, za, zb, c));
      for (const y of [-.24, .17]) polys.push(box(x0 - .012, x1 + .012, y, y + .07, za + band, zb + .032, part === 'forcefield' ? '#9cebe0' : cap));
    }
  }
  if (partsOf(r).includes('suspension')) for (const x of [-0.62, 0.62]) polys.push(box(x - 0.05, x + 0.05, -0.5, -0.4, wr, z0, '#ffb703'));
  const b = { polys, top: (r.mast ? top + 0.77 : top) + 0.1, booster, waterJet };
  built.set(key, b);
  return b;
}

function xform(p: Pose, top: number) {
  const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch), cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
  return ([a, b, c]: V3): V3 => {
    if (p.flip) { b = -b; c = top - c; }
    const ax = a * cp - c * sp, az = a * sp + c * cp;
    return [p.x + (ax * cy - b * sy) * p.sc, p.y + (ax * sy + b * cy) * p.sc, p.z + az * p.sc];
  };
}

function drawPolyWorld(ctx: CanvasRenderingContext2D, cam: Cam, v: V3[], faces: number[][], color: string, alpha = 1, glow = false) {
  const cen: V3 = [0, 0, 0];
  for (const p of v) { cen[0] += p[0] / v.length; cen[1] += p[1] / v.length; cen[2] += p[2] / v.length; }
  for (const f of faces) {
    const a = v[f[0]], b = v[f[1]], c = v[f[2]];
    let n = norm(cross(sub(b, a), sub(c, a)));
    const fc: V3 = [0, 0, 0];
    for (const i of f) { fc[0] += v[i][0] / f.length; fc[1] += v[i][1] / f.length; fc[2] += v[i][2] / f.length; }
    if (dot(n, sub(fc, cen)) < 0) n = [-n[0], -n[1], -n[2]];
    if (dot(n, D) >= -1e-6) continue;
    const light = glow ? 1.15 : 0.55 + 0.55 * Math.max(0, dot(n, LIGHT));
    ctx.beginPath();
    f.forEach((i, k) => { const [x, y] = P(cam, v[i][0], v[i][1], v[i][2]); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.closePath();
    ctx.fillStyle = shade(color, light, alpha);
    ctx.fill();
    ctx.strokeStyle = `rgba(0,0,0,${0.35 * alpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawRobot(ctx: CanvasRenderingContext2D, cam: Cam, robot: Robot, color: string, pose: Pose, alpha = 1, boost = false, t = 0, wingOpen = .25) {
  const b = buildRobot(robot, color);
  const X = xform(pose, b.top);
  const items = b.polys.map((p) => {
    const fold = 1 - wingOpen;
    const v = !p.wing ? p.v.map(X) : p.v.map(([x, y, z]) =>
      X([x - Math.abs(y) * .34 * fold, y * (1 - .43 * fold), z + Math.abs(y) * .32 * fold]));
    const c = v.reduce((s, q) => [s[0] + q[0] / v.length, s[1] + q[1] / v.length, s[2] + q[2] / v.length] as V3, [0, 0, 0] as V3);
    return { p, v, depth: dot(c, D) };
  });
  items.sort((a, b2) => b2.depth - a.depth);
  for (const it of items) drawPolyWorld(ctx, cam, it.v, it.p.f, it.p.color, alpha, it.p.glow);
  if (boost && b.booster) {
    const at = X(b.booster.at);
    const tip = X([b.booster.at[0] + b.booster.dir[0] * (0.9 + 0.3 * Math.sin(t * 40)), 0, b.booster.at[2] + b.booster.dir[2] * (0.9 + 0.3 * Math.sin(t * 40))]);
    const [ax, ay] = P(cam, ...at), [tx, ty] = P(cam, ...tip);
    const w = 0.22 * pose.sc * cam.s;
    const g = ctx.createLinearGradient(ax, ay, tx, ty);
    g.addColorStop(0, 'rgba(255,255,200,0.95)');
    g.addColorStop(0.4, 'rgba(255,170,40,0.9)');
    g.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = g;
    const nx = -(ty - ay), ny = tx - ax, l = Math.hypot(nx, ny) || 1;
    ctx.beginPath();
    ctx.moveTo(ax + (nx / l) * w, ay + (ny / l) * w);
    ctx.lineTo(tx, ty);
    ctx.lineTo(ax - (nx / l) * w, ay - (ny / l) * w);
    ctx.closePath();
    ctx.fill();
  }
  return { X, top: b.top };
}

function drawJetWake(ctx: CanvasRenderingContext2D, cam: Cam, robot: Robot, color: string, pose: Pose, t: number) {
  const body = buildRobot(robot, color);
  if (!body.waterJet || pose.flip) return;
  const [x, , z] = body.waterJet;
  const X = xform(pose, body.top);
  for (const side of [-1, 1]) {
    const [from, bend, end] = [[x, side * .13, z - .1], [x - 1, side * .18, z - .34],
      [x - 2.35 - Math.sin(t * 22) * .16, side * .48, z - .38]].map(p => P(cam, ...X(p as V3)));
    const wake = ctx.createLinearGradient(...from, ...end);
    wake.addColorStop(0, '#e5fcff'); wake.addColorStop(.55, '#87deedc0'); wake.addColorStop(1, '#87deed00');
    ctx.strokeStyle = wake;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(...from); ctx.quadraticCurveTo(...bend, ...end); ctx.stroke();
  }
}

function shadow(ctx: CanvasRenderingContext2D, cam: Cam, x: number, y: number, z: number, size: number, alpha: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    pts.push(P(cam, x + Math.cos(a) * 1.25 * size, y + Math.sin(a) * 0.8 * size, z + 0.01));
  }
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.fill();
}

function quad(ctx: CanvasRenderingContext2D, cam: Cam, pts: V3[], fill: string, stroke?: string) {
  ctx.beginPath();
  pts.forEach((p, i) => { const [x, y] = P(cam, p[0], p[1], p[2]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

// ---------- particles ----------
interface Part { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; color: string; g: number }
function emit(list: Part[], n: number, at: V3, o: { spread?: number; up?: number; vx?: number; size?: number; life?: number; colors: string[]; g?: number }) {
  for (let i = 0; i < n && list.length < 900; i++) {
    const sp = o.spread ?? 1;
    list.push({
      x: at[0], y: at[1], z: at[2],
      vx: (o.vx ?? 0) + (Math.random() - 0.5) * sp * 2, vy: (Math.random() - 0.5) * sp * 2, vz: (o.up ?? 1) * (0.5 + Math.random()),
      life: 0, max: (o.life ?? 0.8) * (0.6 + Math.random() * 0.8), size: (o.size ?? 0.2) * (0.6 + Math.random() * 0.8),
      color: o.colors[Math.floor(Math.random() * o.colors.length)], g: o.g ?? 3,
    });
  }
}

// ---------- the crowd ----------
/** How tall people are, in metres: the players' characters by the barrier, and spectators in the front row, shrinking a little with every row back. */
const FAN_TALL = 2.25, SEATED = 1.35, ROW_SHRINK = 0.93;
const HAIR = ['#3b2417', '#5b3a29', '#1f1a17', '#a9743a', '#d9b36c', '#7a2e1d'];
const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
/** One spectator standing at (x, y) in pixels, `u` pixels tall. Big head and stubby body, like the players' characters. `h` (0 to 1) picks the looks. */
function drawSpectator(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, h: number, el: number) {
  const shirt = CROWD[Math.floor(h * 97) % CROWD.length], skin = SKIN[Math.floor(h * 53) % SKIN.length], hair = HAIR[Math.floor(h * 71) % HAIR.length];
  const wave = Math.sin(el * (5 + h * 4) + h * 30), up = h > 0.72 && wave > -0.2;
  const headY = y - u * 0.7, r = u * 0.25;
  ctx.lineCap = 'round';
  ctx.strokeStyle = shirt;
  ctx.lineWidth = u * 0.13;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * u * 0.17, y - u * 0.38);
    if (up) ctx.lineTo(x + side * u * (0.33 + wave * 0.04), y - u * 0.74);
    else ctx.lineTo(x + side * u * 0.26, y - u * 0.16);
    ctx.stroke();
  }
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(x - u * 0.21, y - u * 0.5, u * 0.42, u * 0.5, [u * 0.16, u * 0.16, u * 0.06, u * 0.06]);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.arc(x, headY - u * 0.03, r * 1.08, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.ellipse(x, headY + u * 0.035, r * 0.92, r * 0.86, 0, 0, Math.PI * 2); ctx.fill();
  if (u < 16) return; // too small to have a face
  ctx.fillStyle = '#23191a';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(x + side * u * 0.085, headY + u * 0.03, u * 0.027, 0, Math.PI * 2); ctx.fill(); }
}
type Mood = 'idle' | 'cheer' | 'sad';
export interface Fan { p: PlayerInfo; at: number }
/** Metres of stand per seat along a track; the row of players repeats, so a few are always somewhere in the shot. */
const SEAT = 4.2;
/** Angle round the arena where player i of n stands. */
const arenaSpot = (i: number, n: number) => Math.PI * (0.14 + (0.72 * (i + 0.5)) / n);
function drawFans(ctx: CanvasRenderingContext2D, cam: Cam, fans: Fan[], mood: (f: Fan) => Mood, el: number, where: 'track' | 'arena' | 'tug', size: number, ground: (x: number) => number, lanes: number, spans: [number, number][]) {
  if (!fans.length) return;
  const draw = (f: Fan, i: number, x: number, y: number, z: number, h = FAN_TALL) => {
    const m = mood(f);
    const beat = el * 3.4 + i * 0.37;
    const pic = characterPic(f.p, m, Math.floor(beat) % 2);
    if (!pic) return;
    const [px, py] = P(cam, x, y, z + (m === 'cheer' ? Math.abs(Math.sin(beat * Math.PI)) * 0.35 : 0));
    const w = h * 1.5 * cam.s;
    ctx.drawImage(pic, px - w / 2, py - w * 0.96, w, w);
  };
  if (where === 'arena') {
    // Spread along the front row of the stands behind the ring.
    const r = size + 3.4;
    fans.forEach((f, i) => {
      const a = arenaSpot(i, fans.length);
      draw(f, i, Math.cos(a) * r, Math.sin(a) * r, 0.1);
    });
  } else if (where === 'tug') {
    const y = (lanes - 1) * TUG_LANE + 4.2;
    fans.forEach((f, i) => draw(f, i, -13 + (26 * (i + 0.5)) / fans.length, y, 0));
  } else {
    const [x0, x1] = viewRange(cam, size);
    for (let k = Math.floor(x0 / SEAT); k * SEAT <= x1; k++) {
      // Everyone in turn, starting one further along each time round.
      const n = fans.length, block = Math.floor(k / n), seat = (((k - block * n + block) % n) + n) % n;
      const x = k * SEAT + hash(k) * 2.4;
      if (spans.some(([a, b]) => x > a - 1 && x < b + 1)) continue;
      draw(fans[seat], seat, x, size + 2.6, ground(x));
    }
  }
}

// ---------- event layouts ----------
type Kind = EventId;
/** Events set on ice or snow: colder sky, snowfall, snowbanks. */
const ICY: Kind[] = ['ice', 'pass', 'icesumo'];
const horizonColors = {
  day: { sky: ['#436e80', '#c3d6cb'], ridges: ['#869e95', '#5b8278'], glow: '#fff0c0' },
  basin: { sky: ['#366378', '#bbdedd'], ridges: ['#75a8ab', '#4b8287'], glow: '#d1f2e7' },
  hill: { sky: ['#786d79', '#f2c5a2'], ridges: ['#a6a193', '#748b75'], glow: '#ffedbb' },
  night: { sky: ['#172638', '#536278'], ridges: ['#536278', '#354a53'], glow: '#d8ead6' },
  ice: { sky: ['#8fb3c9', '#eef6fb'], ridges: ['#dfeaf1', '#b9cfdc'], glow: '#ffffff' },
};

function drawBackdrop(ctx: CanvasRenderingContext2D, cam: Cam, kind: Kind) {
  const colors = ICY.includes(kind) ? horizonColors.ice : ARENA_EVENTS.includes(kind) ? horizonColors.night : kind === 'water' || kind === 'splash' || kind === 'river' ? horizonColors.basin :
    kind === 'hill' || kind === 'mud' || kind === 'jump' ? horizonColors.hill : horizonColors.day;
  const sky = ctx.createLinearGradient(0, 0, 0, VH * .65);
  sky.addColorStop(0, colors.sky[0]); sky.addColorStop(1, colors.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VW, VH);
  const sunX = VW * .16 - cam.x * .4, sunY = VH * .18;
  const light = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 105);
  light.addColorStop(0, colors.glow + 'bb'); light.addColorStop(1, colors.glow + '00');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, VW, VH * .55);
  // Receding ridges move more slowly than the track and keep the horizon legible as the camera follows the pack.
  colors.ridges.forEach((color, i) => {
    const base = VH * (.36 + i * .055);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, VH);
    for (let x = 0; x <= VW; x += 20) {
      const wx = x / 40 + cam.x * (.055 + i * .08);
      const ridge = (Math.sin(wx * .9) * .5 + Math.sin(wx * .37 + 1) * .5 + 1) * (44 - i * 11);
      ctx.lineTo(x, base - cam.z * cam.s * .15 - ridge);
    }
    ctx.lineTo(VW, VH);
    ctx.fill();
  });
  if (ICY.includes(kind)) {
    // drifting snow in front of the hills
    const t = performance.now() / 1000;
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let j = 0; j < 70; j++) {
      const h = hash(j * 17 + 3), h2 = hash(j * 29 + 11);
      const x = ((h * VW + Math.sin(t * .7 + j) * 18 - cam.x * 2) % VW + VW) % VW;
      const y = ((h2 * VH + t * (18 + h * 26)) % VH);
      ctx.beginPath(); ctx.arc(x, y, 1 + h2 * 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }
}
/** Tug of war: each match gets its own pulling lane; rope offset p maps to this many metres of travel. */
const TUG_LANE = 6.5, TUG_GAP = 5, TUG_K = 1.5, MUD = 1.6;
const PLATEAU = 15 * Math.tan(0.35);
const HILL_STEP = 0.5;
function makeHill(len: number) {
  const zs = [0];
  for (let x = 0; x <= len + 40; x += HILL_STEP) zs.push(zs[zs.length - 1] + Math.sin(hillAngle(x)) * HILL_STEP);
  return (x: number) => { const i = clamp(x / HILL_STEP, 0, zs.length - 2); const k = Math.floor(i); return zs[k] + (zs[k + 1] - zs[k]) * (i - k); };
}
function groundFn(kind: Kind, len: number, legs?: Leg[]): (x: number) => number {
  if (legs) return (x) => (x < 0 ? 0 : legHeight(legs, x));
  if (kind === 'obstacle') return (x) => (x < 31 ? 0 : x < 46 ? (x - 31) * Math.tan(0.35) : PLATEAU);
  if (kind === 'hill') { const h = makeHill(len); return (x) => (x < 0 ? 0 : h(x)); }
  return () => 0;
}
/** Stretches of open water along the track (pond, river legs). */
function waterSpans(kind: Kind, legs?: Leg[]): [number, number][] {
  if (legs) return legs.filter((g) => g.kind === 'water').map((g) => [g.from, g.to]);
  return kind === 'water' ? [[POND.dock, POND.far]] : [];
}
/** Rumble Run: how far apart the shared lane is drawn, per metre sideways in the simulation. */
const RUMBLE_LANE = 1.6;
function surface(kind: Kind, x: number, legs?: Leg[]): string {
  if (legs) { const g = legAt(legs, Math.max(0, x)); return g.kind === 'kicker' ? 'ramp' : g.kind === 'ramp' && kind === 'pass' ? 'snow' : x < 0 ? 'flat' : g.kind; }
  if (kind === 'water') return x < POND.dock ? 'dock' : x < POND.far ? 'water' : 'grass';
  if (kind === 'obstacle') { const s = COURSE.find((g) => x >= g.from && x < g.to); return s ? s.kind : 'flat'; }
  if (kind === 'jump') return x > JUMP.runway ? 'sand' : 'flat';
  if (kind === 'hill') return 'dirt';
  if (kind === 'rumble') return x >= RUMBLE.rough[0] && x < RUMBLE.rough[1] ? 'rough' : 'flat';
  if (kind === 'ice') return 'ice';
  if (kind === 'mud') return 'mud';
  return 'flat';
}
const SURF: Record<string, [string, string]> = {
  flat: ['#4a4e69', '#555a78'], rough: ['#7f6a55', '#8c7660'], log: ['#7f6a55', '#8c7660'], ramp: ['#9a8c98', '#a99ba6'], gravel: ['#a8a29e', '#b5afab'],
  water: ['#2a9df4', '#3aa9f8'], dock: ['#a47148', '#b07d52'], grass: ['#6a994e', '#73a456'], sand: ['#e9c46a', '#efcc78'], dirt: ['#9c6644', '#a86f4b'],
  ice: ['#cfe8f5', '#e2f2fa'], mud: ['#5a3d24', '#654429'], snow: ['#eef4f8', '#f8fbfd'],
  shallow: ['#5fb6d9', '#6cc0e0'], belt: ['#2f3e46', '#3a4a52'], sidebelt: ['#3d3a4b', '#474457'], magnet: ['#7d4f5b', '#8a5966'],
  lava: ['#c1440e', '#e0611a'],
};

interface Msg { text: string; at: number; color?: string }

// ---------- the component ----------
export function Stadium({ sim, robots, players, crowd = [] }: { sim: any; robots: Robot[]; players: (PlayerInfo | undefined)[]; /** Everyone in the game, to hide in the stands. `at`: whose robot they cheer for (its index here), or -1. */ crowd?: Fan[] }) {
  const ref = useRef<HTMLCanvasElement>(null), hostRef = useRef<HTMLDivElement>(null);
  const live = useRef({ sim, robots, players, crowd });
  live.current = { sim, robots, players, crowd };
  const [dead, setDead] = useState<{ e: unknown } | null>(null);
  if (dead) throw dead.e;
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const t0 = performance.now();
    let last = t0;
    const kind = live.current.sim.event as Kind;
    const n = live.current.robots.length;
    const arena = ARENA_EVENTS.includes(kind);
    const brawl = BRAWL_EVENTS.includes(kind);
    // Hot Potato: the ground under the whole track changes with time, so its one leg is refreshed every frame.
    let hot: HotRun | undefined = live.current.sim.extra.hot;
    let legs: Leg[] | undefined = live.current.sim.extra.legs;
    let holderWas = -1, passedAt = -9, surfaceWas = 0;
    let spans = waterSpans(kind, legs);
    const wet = (x: number) => spans.some(([a, b]) => x >= a && x < b);
    const icy = (x: number) => kind === 'ice' || kind === 'icesumo' || (!!legs && legAt(legs, Math.max(0, x)).kind === 'ice');
    const here0 = (x: number) => (legs ? legAt(legs, Math.max(0, x)).kind : kind);
    /** When each robot started spinning out on the ice (for the spin animation). */
    const spinAt: number[] = [];
    const wingOpen: number[] = [];
    /** Each robot's decoy's health last frame. */
    const decoyLeft: number[] = [];
    /** How many of the gadget events so far have been announced. */
    const told = { slicks: 0, hits: 0, shots: 0, pops: 0 };
    const tug = kind === 'tug';
    let tugRound = -1, tugBanner = 0;
    const tugDone = new Set<string>();
    // Relay: one lane per team. Rumble Run: everyone shares one wide lane.
    const relay: { teams: number[][]; ends: number[] } | undefined = live.current.sim.extra.relay;
    const shared = !!live.current.sim.extra.shared;
    const teamOf = (i: number) => (relay ? relay.teams.findIndex((t) => t.includes(i)) : i);
    const lanes = relay ? relay.teams.length : n;
    const LANE = shared ? RUMBLE_LANE : lanes > 10 ? 2 : lanes > 8 ? 2.3 : 2.7;
    const TW = shared ? 2 * (rumbleLine(n) * LANE + 0.9) : lanes * LANE + 1.4;
    const laneY = (i: number) => 1.4 + teamOf(i) * LANE;
    /** Live fights: the play head trails the newest frame a little, so it stays smooth when an update is late. */
    let head = 0;
    const len: number = live.current.sim.extra.length ?? 100;
    let ground = groundFn(kind, len, legs);
    const cam: Cam = { x: 0, y: arena ? 0 : TW / 2, z: 0, s: 22, cx: VW / 2, cy: VH * 0.56 };
    const parts: Part[] = [];
    const msgs: Msg[] = [];
    const prev: { st: number; x: number; y: number; z: number; hp: number }[] = [];
    const flags = new Set<string>();
    let leader = -1, leaderSince = 0, finishers = 0;
    /** How excited the crowd is; every bit of commentary stirs it up. */
    let buzz = 0;
    /** Set while a replay is running; `done` once it has been shown. */
    let replay: { t: number; who: number; at: number } | null = null, replayed = false, endedAt = 0, now3 = 0;
    let world: World | null = null, flat = tooSlow;
    // A computer that stalls (building the stadium on a weak graphics chip can take seconds) would miss the race, so the clock waits for it.
    let held = 0, told3 = 0, drawn = 0, crawl = 0, failed = 0;
    loadStadium3D();
    const say = (text: string, el: number, color?: string) => { buzz = 1; if (replay) return; msgs.push({ text, at: el, color }); if (msgs.length > 4) msgs.shift(); };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = cv.clientWidth || VW;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(((w * VH) / VW) * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    /** From here on it is drawn flat. */
    const dropWorld = () => {
      try { world?.dispose(); } catch { /* it was already broken */ }
      world = null;
      flat = true;
      cam.view = undefined;
      Object.assign(cam, { x: 0, y: arena ? 0 : TW / 2, z: 0, s: 22, cx: VW / 2, cy: VH * 0.56 });
    };

    const frame = (now: number) => {
      const { sim: S, robots: built, players: PL } = live.current;
      // In a fight the decoy drives itself, so it isn't on its robot.
      const R = arena || shared ? built.map((r) => { const s = SLOTS.find((x) => r[x] === 'decoy'); return s ? { ...r, [s]: undefined } : r; }) : built.slice();
      // The first frame can be stamped a moment before the race was set up, so time never runs backwards.
      const gap = Math.max(0, (now - last) / 1000), dtR = Math.min(0.1, gap);
      last = Math.max(last, now);
      if (!S.live && gap > 0.25) held += gap - 0.1;
      if (held - told3 > 0.5) { told3 = held; void getNet().request('screen:late', { seconds: held }).catch(() => {}); }
      if (world && ++drawn > 5 && document.visibilityState === 'visible') {
        crawl = gap > 0.12 ? crawl + 1 : Math.max(0, crawl - 1);
        if (crawl > 12) { report('3D stadium too slow', `${Math.round(gap * 1000)} ms a frame`); tooSlow = true; dropWorld(); }
      }
      const el = Math.max(0, (now - t0) / 1000 - held);
      const end = S.frames.length - 1;
      if (S.live) {
        head = Math.min(end, head + dtR / S.dt);
        if (end - head > 4) head = end - 1.5;
      }
      let k = S.live ? head : Math.min(end, (Math.max(0, el - COUNTDOWN) * S.speed) / S.dt);
      let simT = S.live ? head * S.dt : Math.max(0, el - COUNTDOWN) * S.speed;
      const ended = k >= end && (!S.live || S.over);
      if (ended && !endedAt) endedAt = el;
      if (ended && S.replay && !replayed && el > endedAt + REPLAY_AT) {
        replayed = true;
        const h = highlight(S, kind);
        if (h && end > 10) { replay = { ...h, at: el }; prev.length = 0; parts.length = 0; world?.rewind(); playSfx('whoosh'); }
      }
      if (replay) {
        // It ends a moment after the big moment.
        const long = (REPLAY - 1.6) * SLOW * S.speed, from = Math.max(0, replay.t - long * 0.72), at = from + (el - replay.at) * SLOW * S.speed;
        if (at > Math.min(end * S.dt, from + long)) { replay = null; prev.length = 0; world?.rewind(); }
        else { simT = at; k = Math.min(end, at / S.dt); }
      }
      now3 = replay ? replay.at + (el - replay.at) * SLOW : el;
      for (const [t, i] of (S.extra.gadgets as GadgetLog | undefined)?.pops ?? []) {
        const at = t <= simT && SLOTS.find((x) => R[i][x] === 'balloon');
        if (at) R[i] = { ...R[i], [at]: undefined };
      }
      const name = (i: number) => PL[i]?.name ?? 'Robot';
      const col = (i: number) => PL[i]?.color ?? '#888';
      const fr = R.map((_, i) => lerpFrame(S.frames, k, i));

      ctx.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0);

      if (hot) {
        hot = S.extra.hot as HotRun; // live runs add blasts and gates as they happen
        legs = hotLegs(hot, simT);
        spans = waterSpans(kind, legs);
        const run = hot;
        ground = (x) => (x < 0 ? 0 : hotHeight(run, simT, x));
        const now = hot.surfaces.filter((g) => g.at <= simT).length - 1;
        if (now !== surfaceWas) { surfaceWas = now; playSfx('whoosh'); }
      }

      // poses
      const fi = Math.floor(k);
      const rd: number = tug ? S.frames[fi]?.[0]?.[4] ?? 0 : 0;
      const round = tug ? S.extra.rounds[rd] : null;
      const poses: { pose: Pose; st: number; alpha: number; hp: number }[] = fr.map((f, i) => {
        const [x, y, rot, st, hp] = f;
        if (tug) {
          const raw = S.frames[fi][i];
          const m: number = raw[1];
          const v = S.frames[fi + 1]?.[i]?.[1] === m ? f[0] : raw[0];
          if (m < 0) return { pose: { x: -3 + (i % 3) * 3, y: -4.5, z: 0, yaw: -Math.PI / 2, pitch: 0, flip: false, sc: 1.1 }, st: ST.ok, alpha: 0.85, hp: 0 };
          const side = round.pairs[m][0] === i ? -1 : 1;
          const strain = el > COUNTDOWN && !ended ? Math.sin(el * 37 + i) * 0.04 : 0;
          return { pose: { x: side * (TUG_GAP + TUG_K * v) + strain, y: 1.5 + m * TUG_LANE, z: 0, yaw: side < 0 ? 0 : Math.PI, pitch: el > COUNTDOWN && !ended ? 0.12 : 0, flip: false, sc: 1.35 }, st, alpha: 1, hp: v };
        }
        if (arena) {
          const dist = Math.hypot(x, y), Rr = ringAt(kind as EventId, S.extra.radius, simT);
          const fall = st === ST.out && dist > Rr ? -Math.min(6, (dist - Rr) * 3) : st === ST.stuck && dist > Rr ? -0.45 : 0;
          return { pose: { x, y, z: fall, yaw: rot, pitch: 0, flip: st === ST.flipped, sc: 1.25 }, st, alpha: st === ST.out ? 0.35 : 1, hp };
        }
        const z = kind === 'drag' ? 0 : y;
        const flip = st === ST.flipped || (kind === 'drag' && st === ST.out);
        const pitch = kind === 'hill' || kind === 'jump' || legs ? (flip ? 0 : rot) : kind === 'obstacle' && x >= 31 && x < 46 ? 0.35 : 0;
        // Spinning out on ice: two and a half turns that slow down as the robot stops.
        let yaw = 0;
        if ((st === ST.spin || (st === ST.stuck && icy(x))) && spinAt[i] != null) {
          const p = clamp((now3 - spinAt[i]) / ((st === ST.spin ? OIL.spin : 1.5) / S.speed), 0, 1);
          yaw = Math.PI * 5 * (1 - (1 - p) * (1 - p));
        }
        const ly = shared ? TW / 2 + (f[5] ?? 0) * LANE : laneY(i);
        return { pose: { x, y: ly, z, yaw, pitch, flip, sc: shared ? 1.2 : 1.35 }, st, alpha: st === ST.sunk ? 0.3 : st === ST.out && shared ? 0.45 : 1, hp };
      });

      // commentary and bursts from state changes
      fr.forEach((f, i) => {
        const [x, y, , st, hp] = f;
        const p = prev[i];
        const pz = poses[i].pose.z, py = poses[i].pose.y;
        if (p && el > COUNTDOWN) {
          if (st !== p.st) {
            if (st === ST.boost && !flags.has(`b${i}`)) { flags.add(`b${i}`); say(`${name(i)} fires the booster!`, el, col(i)); }
            if (st === ST.flipped) { say(`${name(i)} is upside down!`, el, col(i)); emit(parts, 26, [x, py, pz + 0.8], { colors: ['#ffd166', '#fff', '#ff9f1c'], spread: 3, up: 4, life: 0.7, size: 0.15 }); }
            if (st === ST.spin) { spinAt[i] = now3; say(`${name(i)} hits the oil!`, el, col(i)); emit(parts, 18, [x, py, pz + 0.2], { colors: ['#120e1a', '#3b3050', '#8f7ac0'], spread: 3, up: 2, life: 0.8, size: 0.2 }); }
            if (st === ST.stuck) {
              const here = legs ? legAt(legs, Math.max(0, x)).kind : kind;
              if (icy(x) && !arena) {
                spinAt[i] = now3;
                emit(parts, 24, [x, py, pz + 0.2], { colors: ['#ffffff', '#dff1fb', '#bfe3f5'], spread: 4, up: 2, life: 0.9, size: 0.2, g: 3 });
              }
              say(kind === 'moat' ? `${name(i)} is in the moat!` : kind === 'hill' ? `${name(i)} has run out of puff.` : icy(x) ? `${name(i)} spins out!` :
                here === 'magnet' ? `${name(i)} is stuck to the magnet!` : here === 'sidebelt' ? `${name(i)} tips over on the side belt!` : here === 'lava' ? `${name(i)} overheats!` : here === 'kicker' ? `${name(i)} botches the landing!` :
                shared ? `${name(i)} got hammered!` : here === 'mud' ? `${name(i)} is stuck in the mud!` : wet(x) ? `${name(i)} belly-flops!` : `${name(i)} is stuck on a log!`, el, col(i));
            }
            if (st === ST.sunk) { say(`${name(i)} has sunk!`, el, col(i)); }
            if (st === ST.out) { say(hot ? `BOOM! ${name(i)} is out!` : arena ? `${name(i)} is out!` : shared ? `${name(i)} is wrecked!` : here0(x) === 'lava' ? `${name(i)} cooked its battery on the lava.` : `${name(i)} has come to a stop.`, el, col(i)); emit(parts, 30, [x, py, pz + 0.5], { colors: ['#ffd166', '#ef476f', '#fff'], spread: 3, up: 4, life: 0.8, size: 0.18 });
              if (hot) {
                emit(parts, 70, [x, py, pz + 0.9], { colors: ['#ff7b2e', '#ffd166', '#fff3c4', '#ef476f'], spread: 9, up: 9, life: 0.9, size: 0.38 });
                emit(parts, 26, [x, py, pz + 0.9], { colors: ['#444', '#666', '#888'], spread: 4, up: 3, life: 1.8, size: 0.7, g: -0.5 });
                emit(parts, 24, [x, py, pz + 0.9], { colors: ['#e9c46a', '#f3e3b0'], spread: 7, up: 10, life: 1.4, size: 0.24, g: 9 });
                playSfx('crash');
              } }
            if (st === ST.air && !flags.has(`a${i}`)) { flags.add(`a${i}`); say(`${name(i)} takes off!`, el, col(i)); }
            const team = relay?.teams[teamOf(i)];
            if (st === ST.done && team && team[team.length - 1] !== i) {
              const nx = team[team.indexOf(i) + 1];
              say(`${name(i)} hands off to ${name(nx)}!`, el, col(i));
              emit(parts, 16, [x, py, pz + 1], { colors: ['#ffd166', '#fff'], spread: 2, up: 3, life: 0.6, size: 0.14 });
            } else if (st === ST.done) {
              finishers++;
              if (kind === 'jump') say(`${name(i)} lands at ${Math.max(0, x - JUMP.runway).toFixed(1)} m!`, el, col(i));
              else if (hot) say(`${name(i)} never got caught!`, el, col(i));
              else say(finishers === 1 ? `${name(i)} wins it!` : `${name(i)} crosses the line.`, el, col(i));
              emit(parts, 50, [x, py, pz + 1.5], { colors: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f15bb5', '#fff'], spread: 4, up: 6, life: 1.6, size: 0.22, g: 4 });
            }
          }
          if (brawl && hp < p.hp - 0.5) emit(parts, 6, [x, py, 0.9], { colors: ['#ffd166', '#fff'], spread: 3, up: 3, life: 0.35, size: 0.12 });
          // trail effects, based on speed this frame
          const v = Math.hypot(x - p.x, (arena ? y - p.y : 0)) / Math.max(1e-3, dtR);
          const onLand = !wet(x) && st !== ST.air && st !== ST.sunk;
          if (v > 2 && onLand && Math.random() < 0.5) emit(parts, 1, [x - (arena ? 0 : 1.2), py + (Math.random() - 0.5), pz + 0.1], { colors: kind === 'mud' || kind === 'mudbrawl' || (legs && legAt(legs, Math.max(0, x)).kind === 'mud') ? ['#6b4a2b', '#4e3420'] : icy(x) ? ['#ffffff', '#dff1fb'] : kind === 'hill' || kind === 'obstacle' ? ['#c2a27a', '#a98a64'] : ['#d6d6d6', '#bfbfbf'], spread: 0.5, up: 0.8, vx: arena ? 0 : -1, life: 0.8, size: 0.35, g: -0.2 });
          if (!arena && v > 1 && onLand && R[i].wheels === 'treads' && Math.random() < .27 &&
            (kind === 'hill' || kind === 'mud' || legs?.some(leg => x >= leg.from && x < leg.to && (leg.kind === 'ramp' || leg.kind === 'mud')))) {
            for (const edge of [-.62, .62]) emit(parts, 1, [x - .94, py + edge, pz + .07], { colors: ['#bea07e', '#765841'], vx: -2, spread: .22, up: .9, life: .42, size: .13 });
          }
          if (wet(x) && st !== ST.sunk && st !== ST.air && v > 0.5 && Math.random() < 0.6) emit(parts, 2, [x + 1.2, py, pz + 0.2], { colors: ['#e0f4ff', '#ffffff', '#a8dcff'], spread: 1, up: 2.5, life: 0.6, size: 0.18 });
          if (st === ST.sunk && Math.random() < 0.2) emit(parts, 1, [x, py, -0.1], { colors: ['#e0f4ff'], spread: 0.3, up: 1, life: 0.5, size: 0.12, g: 0 });
          if (st === ST.boost && Math.random() < 0.7) emit(parts, 1, [x - 1.9, py, pz + 0.7], { colors: ['#666', '#888', '#999'], spread: 0.4, up: 0.6, vx: -2, life: 1, size: 0.4, g: -0.4 });
        }
        prev[i] = { st, x, y, z: pz, hp };
      });

      // leader changes in races
      const prog = (i: number) => (relay ? fr[i][4] : fr[i][0]);
      if (!arena && !tug && kind !== 'jump' && el > COUNTDOWN + 1.5 && !ended) {
        let best = -1;
        fr.forEach((f, i) => { if (f[3] !== ST.sunk && f[3] !== ST.out && (best < 0 || prog(i) > prog(best) + 0.3)) best = i; });
        if (relay && best >= 0) best = relay.teams[teamOf(best)].find((m) => fr[m][3] !== ST.done) ?? best;
        if (best >= 0 && best !== leader && prog(best) > 5) {
          if (leader >= 0 && el - leaderSince > 1.5) say(`${name(best)} takes the lead!`, el, col(best));
          leader = best;
          leaderSince = el;
        }
      }

      if (tug && round) {
        if (rd !== tugRound) {
          tugRound = rd; tugBanner = el;
          if (round.bye != null) say(`${name(round.bye)} sits this round out.`, el);
        }
        round.pairs.forEach(([a, b]: [number, number], m: number) => {
          const v = fr[a][0];
          const key = `${rd}-${m}`;
          // Round over (the pause frames before the next round): a rope near the middle is a tie.
          const over = ended || (S.live ? !!round.over : (S.frames[fi + 3]?.[0]?.[4] ?? rd + 1) !== rd);
          if (over && Math.abs(v) < TUG_TIE && !tugDone.has(key)) {
            tugDone.add(key);
            say(`${name(a)} and ${name(b)} tie! Half a win each.`, el);
          }
          if (Math.abs(v) >= 3.95 && !tugDone.has(key)) {
            tugDone.add(key);
            const w = v > 0 ? a : b, l = v > 0 ? b : a;
            say(`${name(w)} drags ${name(l)} into the mud!`, el, col(w));
            emit(parts, 40, [0, 1.5 + m * TUG_LANE, 0.3], { colors: ['#5b3a1e', '#7a5230', '#3e2714'], spread: 3, up: 5, life: 1, size: 0.25, g: 6 });
            emit(parts, 30, [poses[w].pose.x, poses[w].pose.y, 2], { colors: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#fff'], spread: 3, up: 5, life: 1.3, size: 0.2, g: 4 });
          }
        });
      }

      // camera
      if (tug) {
        const lanes = Math.max(1, ...S.extra.rounds.map((q: any) => q.pairs.length));
        const depth = (lanes - 1) * TUG_LANE + 3 + 6;
        const s = Math.min((VW - 60) / (2 * (TUG_GAP + TUG_K * 4 + 3) + depth * KX), (VH - 70) / (depth * KY + 4));
        Object.assign(cam, { x: depth * KX * -0.5 + 0.5, y: 0, z: 0, s, cx: VW / 2 - 110, cy: VH * 0.5 + (depth * KY * s) / 2 - 10 });
      } else if (arena) {
        const Rr = S.extra.radius;
        const s = Math.min((VW * 0.8) / (2 * Rr * (1 + KX)), (VH * 0.8) / (2 * Rr * KY + 3));
        Object.assign(cam, { x: 0, y: 0, z: 0, s, cx: VW / 2 - 40, cy: VH * 0.58 });
      } else {
        // Follow the robots still going (sunk ones drop out of the shot); if every robot has sunk, frame where they went down.
        const afloat = poses.filter((p) => p.st !== ST.sunk && !((hot || shared) && p.st === ST.out));
        const shot = afloat.length ? afloat : poses;
        const xs = shot.map((p) => p.pose.x);
        const zs = shot.map((p) => p.pose.z);
        const minX = Math.min(...xs), maxX = Math.max(...xs);
        const lo = el < COUNTDOWN ? -6 : minX, hi = el < COUNTDOWN ? 10 : maxX;
        const span = hi - lo + 12 + TW * KX;
        const vert = Math.max(...zs) - Math.min(...zs) + TW * KY + 7;
        let s = clamp(Math.min((VW - 110) / span, (VH - 80) / vert), 8, 40);
        let tx = (lo + hi) / 2 + 2;
        if ((hi - lo + 16) * s > VW - 110) tx = hi + 8 - (VW - 110) / s / 2 - TW * KX * 0.5;
        const tz = (Math.max(...zs) + Math.min(...zs)) / 2;
        const ease = Math.min(1, dtR * 2.5);
        if (el < 0.05) Object.assign(cam, { x: tx, z: tz, s });
        cam.x += (tx - cam.x) * ease;
        cam.z += (tz - cam.z) * ease;
        cam.s += (s - cam.s) * ease;
        s = cam.s;
      }

      // particles update
      const dtP = replay ? dtR * SLOW : dtR;
      for (const p of parts) {
        p.life += dtP;
        p.vz -= p.g * dtP;
        p.x += p.vx * dtP; p.y += p.vy * dtP; p.z += p.vz * dtP;
      }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life > parts[i].max) parts.splice(i, 1);

      // ---- draw ----
      // the players themselves, dotted about the front row
      const fans = live.current.crowd;
      const heroAt = ended && !replay && el > endedAt + (S.replay && replayed ? REPLAY_AT + 1 : 1.2) && !hot && !tug && S.value ? (S.value as number[]).indexOf(Math.max(...(S.value as number[]))) : -1;
      const lead = !tug && el > COUNTDOWN ? fr.reduce((b, f, i) => (f[3] === ST.out || f[3] === ST.sunk ? b : b < 0 || (arena ? f[4] > fr[b][4] : f[0] > fr[b][0]) ? i : b), -1) : -1;
      const moodOf = (f: Fan): Mood => {
        const st = f.at >= 0 ? fr[f.at]?.[3] : undefined;
        if (st === ST.out || st === ST.sunk || st === ST.flipped) return 'sad';
        return st === ST.done || st === ST.boost || (f.at >= 0 && f.at === lead) || (ended && f.at < 0) ? 'cheer' : 'idle';
      };
      const toys: GadgetLog | undefined = S.extra.gadgets;
      if (world && graphics.classic) { world.dispose(); world = null; cam.view = undefined; Object.assign(cam, { x: 0, y: arena ? 0 : TW / 2, z: 0, s: 22, cx: VW / 2, cy: VH * 0.56 }); }
      if (!world && !flat && !graphics.classic && world3D) {
        try {
          world = new world3D.World({
            kind, arena, tug, hot: !!hot, width: TW, length: len, lanes: Array.from({ length: lanes }, (_, i) => 1.4 + i * LANE), radius: S.extra.radius ?? 0,
            ropes: tug ? Math.max(1, ...S.extra.rounds.map((q: any) => q.pairs.length)) : 0, inset: (x) => (kind === 'rumble' ? (rumbleLine(n) - rumbleWidth(Math.max(0, x), n)) * RUMBLE_LANE : 0), fans: fans.map((f) => f.p),
          }, hostRef.current!);
        } catch (e) {
          console.warn('The 3D stadium could not start; drawing it flat.', e);
          report('3D stadium could not start', e);
          flat = true;
        }
      }
      if (world && !world3D!.healthy()) { report('3D graphics stopped', 'context lost'); dropWorld(); }
      buzz = Math.max(0, buzz - dtR * 0.6);
      if (world) {
        const ago = (list: [number, number, ...number[]][] | undefined, i: number) => (list ?? []).reduce((a, q) => (q[1] === i && q[0] <= simT ? Math.min(a, (simT - q[0]) / S.speed) : a), 9);
        const age = hot ? simT - (hot.surfaces.filter((g) => g.at <= simT).at(-1)?.at ?? 0) : 0;
        const gateUp = hot?.gates.find((q) => simT >= q.t && simT < q.t + POTATO.gate + 0.7);
        const frame: Frame = {
          dt: replay ? dtR * SLOW : dtR, el, countdown: COUNTDOWN, t: now3, ended, replay: replay?.who ?? null, hero: heroAt >= 0 && poses[heroAt].st !== ST.sunk ? heroAt : null, calm: document.documentElement.classList.contains('calm'),
          bots: poses.map(({ pose, st, hp }, i): Bot => ({
            r: R[i], color: col(i), x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, pitch: pose.pitch, sc: pose.sc, st, health: brawl ? clamp(hp / (S.extra.hp?.[i] || 100), 0, 1) : 1,
            wind: arena || tug ? 0 : poses.filter((q, j) => j !== i && q.pose.x > pose.x + 0.3 && q.pose.x < pose.x + SAIL.reach && q.st !== ST.out && q.st !== ST.sunk).length / SAIL.most,
            shot: ago(toys?.shots, i), zap: ago(S.extra.zaps, i), strain: tug && el > COUNTDOWN && !ended ? 1 : kind === 'hill' ? 0.6 : 0,
            wrecked: st === ST.out && (!!hot || (brawl && hp <= 0)), wet: arena ? st === ST.stuck && pose.z < -0.1 : wet(pose.x) && st !== ST.air,
          })),
          watch: poses.flatMap((p, i) => (p.st === ST.sunk || ((hot || shared) && p.st === ST.out) ? [] : [i])),
          decoys: poses.flatMap((p, i) => {
            const at = shared ? 6 : 5, f = fr[i];
            if (!(arena || shared) || f.length < at + 3 || f[3] === ST.out || Math.round(S.frames[fi][i][at + 2]) <= 0) return [];
            const x = f[at], y = shared ? TW / 2 + f[at + 1] * LANE : f[at + 1];
            return [{ key: i, color: col(i), base: R[i].base, x, y, z: 0, yaw: shared ? 0 : Math.atan2(y - p.pose.y, x - p.pose.x) }];
          }),
          ring: arena ? ringAt(kind, S.extra.radius, simT) : 0, closing: arena && ringAt(kind, S.extra.radius, simT + 0.1) < ringAt(kind, S.extra.radius, simT),
          legs, spans, ground, groundKey: hot ? JSON.stringify(legs) + (age < POTATO.gate && ['ramp', 'kicker'].includes(hot.surfaces.filter((g) => g.at <= simT).at(-2)?.kind ?? '') ? Math.floor(age * 6) : '') : 'still',
          surface: (x) => { const q = surface(kind, x, legs); return q === 'belt' && legs && (legAt(legs, Math.max(0, x)).p ?? 0) < 0 ? 'beltback' : q; },
          slicks: (toys?.slicks ?? []).filter((q) => q.t <= simT && !(q.on && simT > q.on[1] + 0.3)).map((q) => { const g = clamp((simT - q.t) / 0.4, 0, 1); return arena ? { x: q.x, y: q.y, size: 1.15 * g, long: 1.15 * g } : { x: q.x, y: TW / 2, size: 0.8 * g, long: (TW / 2 - 0.15) * g }; }),
          motes: parts, moods: fans.map(moodOf),
          gate: gateUp ? { x: gateUp.x, angle: (1 - clamp((simT - gateUp.t) / 0.2, 0, 1) + clamp((simT - gateUp.t - POTATO.gate) / 0.5, 0, 1)) * 1.35 } : null,
          cords: tug && round ? round.pairs.map(([a, b]: [number, number]) => (poses[a].pose.x < poses[b].pose.x ? { a, b } : { a: b, b: a })) : [],
          joy: clamp(0.1 + buzz * 0.55 + (ended ? 0.45 : 0) + (el < COUNTDOWN ? 0.25 : 0), 0, 1),
        };
        world.draw(frame);
        const here = world;
        cam.view = (x, y, z) => here.project(x, y, z);
        cam.s = world.scale;
        ctx.clearRect(0, 0, VW, VH);
      } else {
        drawBackdrop(ctx, cam, kind);
        if (tug) drawTugField(ctx, cam, S.extra.rounds, rd, el, fr);
        else if (arena) drawArena(ctx, cam, S, el, simT, fans.length);
        else drawTrack(ctx, cam, kind, len, ground, TW, el, n, laneY, legs, spans);
      }
      // Oil slicks lie across the whole track, so whoever comes next drives into them.
      if (!world) for (const q of toys?.slicks ?? []) {
        if (q.t > simT || (q.on && simT > q.on[1] + 0.3)) continue;
        const grow = clamp((simT - q.t) / 0.4, 0, 1);
        ctx.beginPath();
        for (let j = 0; j < 24; j++) {
          const a = (j / 24) * Math.PI * 2, w = 1 + 0.16 * Math.sin(j * 2.3 + q.x);
          const x = q.x + Math.cos(a) * (arena ? 1.1 : 0.75) * w * grow, y = arena ? q.y + Math.sin(a) * 1.1 * w * grow : TW / 2 + Math.sin(a) * (TW / 2 - 0.2) * (0.94 + 0.06 * w) * grow;
          const [px, py] = P(cam, x, y, arena ? 0.02 : ground(x) + 0.02);
          j ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#120e1aee';
        ctx.fill();
        ctx.strokeStyle = '#8f7ac0';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (!world) drawFans(ctx, cam, fans, moodOf, el, tug ? 'tug' : arena ? 'arena' : 'track', arena ? S.extra.radius : TW, ground, tug ? Math.max(1, ...S.extra.rounds.map((q: any) => q.pairs.length)) : 0, spans);

      // shadows, then robots far to near
      const order = poses.map((p, i) => i).sort((a, b) => poses[b].pose.y - poses[a].pose.y || poses[a].pose.x - poses[b].pose.x);
      if (!world) for (const i of order) {
        const { pose, st } = poses[i];
        if (st === ST.sunk) continue;
        const gz = arena ? (pose.z < 0 ? -99 : 0) : wet(pose.x) ? ground(pose.x) - 0.15 : kind === 'jump' ? (pose.x > JUMP.runway - JUMP.rampLen && pose.x < JUMP.runway ? (pose.x - (JUMP.runway - JUMP.rampLen)) * Math.tan(JUMP.angle) : 0) : ground(pose.x);
        if (gz > -50) shadow(ctx, cam, pose.x, pose.y, gz, pose.sc, clamp(0.35 - (pose.z - gz) * 0.03, 0.08, 0.35));
      }
      if (tug && round && !world) round.pairs.forEach(([a, b]: [number, number]) => drawRope(ctx, cam, poses[a].pose, poses[b].pose, el));
      const tags: { i: number; x: number; y: number }[] = [];
      // Decoys: little look-alikes of their robot. In frames as [x, y (sideways in the lane), health] after the usual numbers.
      const decoyBars: [number, number, number][] = [];
      const little = (i: number) => {
        const at = shared ? 6 : 5, f = fr[i];
        if (!(arena || shared) || f.length < at + 3 || f[3] === ST.out) return;
        const left = Math.round(S.frames[fi][i][at + 2]);
        const x = f[at], y = shared ? TW / 2 + f[at + 1] * LANE : f[at + 1], z = shared ? ground(x) : 0;
        if (left < (decoyLeft[i] ?? left)) {
          emit(parts, left ? 12 : 34, [x, y, z + 0.5], { colors: ['#ffafcc', '#fff', col(i)], spread: 3, up: 4, life: 0.7, size: 0.16 });
          if (!left) say(`${name(i)}’s decoy is scrap!`, el, col(i));
          else if (!flags.has(`d${i}`)) { flags.add(`d${i}`); say(`${name(i)}’s decoy takes the hit!`, el, col(i)); }
        }
        decoyLeft[i] = left;
        if (!left) return;
        const me = poses[i].pose, yaw = shared ? 0 : Math.atan2(y - me.y, x - me.x);
        const pose: Pose = { x, y, z: z + Math.abs(Math.sin(el * 9 + i)) * 0.08, yaw, pitch: 0, flip: false, sc: 0.75 };
        if (!world) {
          shadow(ctx, cam, x, y, z, 0.75, 0.3);
          drawRobot(ctx, cam, { base: R[i].base, topRear: 'decoy' }, col(i), pose, 1, false, el);
        }
        const [hx, hy] = P(cam, x, y, z + 1.5);
        decoyBars.push([hx, hy, left / DECOY.hp]);
      };
      for (const i of order) {
        little(i);
        const { pose, st, alpha, hp } = poses[i];
        const inPond = wet(pose.x) && st !== ST.air;
        const deployed = st === ST.air ? 1 : .25;
        wingOpen[i] = (wingOpen[i] ?? .25) + (deployed - (wingOpen[i] ?? .25)) * Math.min(1, dtR * 14);
        if (world) { /* already there */ }
        else if (inPond) {
          if (el >= COUNTDOWN && st !== ST.stuck && st !== ST.sunk && st !== ST.done) drawJetWake(ctx, cam, R[i], col(i), pose, el);
          // draw faintly under the surface, then clip to above the waterline
          drawRobot(ctx, cam, R[i], col(i), pose, 0.3, false, el, wingOpen[i]);
          const [, wy] = P(cam, pose.x, pose.y - 0.9 * pose.sc, -0.15);
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, VW, wy);
          ctx.clip();
          if (st !== ST.sunk) drawRobot(ctx, cam, R[i], col(i), pose, alpha, false, el, wingOpen[i]);
          ctx.restore();
        } else drawRobot(ctx, cam, R[i], col(i), pose, alpha, st === ST.boost, el, wingOpen[i]);
        // name tags are placed after every robot is drawn, so they can dodge each other
        const [tx, ty] = P(cam, pose.x, pose.y, pose.z + (pose.flip ? 1.4 : 2.1) * pose.sc);
        tags.push({ i, x: tx, y: ty });
      }
      if (toys && el > COUNTDOWN) {
        // The wind a sail is catching: streaks from each robot just ahead.
        R.forEach((r, i) => {
          if (arena || !SLOTS.some((s) => r[s] === 'sail') || [ST.done, ST.out, ST.sunk, ST.stuck, ST.flipped, ST.spin].includes(fr[i][3] as 6)) return;
          const me = poses[i].pose;
          poses.map((q, j) => ({ q: q.pose, j })).filter(({ q, j }) => j !== i && ![ST.out, ST.sunk, ST.done].includes(fr[j][3] as 6) && (!relay || (teamOf(j) !== teamOf(i) && !S.extra.waiting?.[j])) && q.x > me.x + 0.3 && q.x < me.x + SAIL.reach)
            .sort((a, b) => a.q.x - b.q.x).slice(0, SAIL.most).forEach(({ q, j }) => {
              for (let k = 0; k < 3; k++) {
                const u = (el * 1.3 + k / 3 + j * 0.17) % 1, u2 = Math.min(1, u + 0.16), at = (f: number) => P(cam, q.x - 1 + (me.x + 0.6 - q.x + 1) * f, q.y + (me.y - q.y) * f + Math.sin(f * 7 + k * 2) * 0.25, q.z + 1 + (me.z + 0.6 - q.z) * f + k * 0.15);
                ctx.strokeStyle = `rgba(230,250,255,${0.75 * Math.sin(Math.PI * u)})`;
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(...at(u)); ctx.lineTo(...at(u2)); ctx.stroke();
              }
            });
        });
        // Spikes in the air.
        for (const [st, a, b] of toys.shots) {
          const u = (simT - st) / (0.22 * Math.max(1, S.speed));
          if (u < 0 || u > 1) continue;
          const pa = poses[a].pose, pb = poses[b].pose, at = (f: number) => P(cam, pa.x + 1.2 * Math.cos(pa.yaw) + (pb.x - pa.x - 1.2 * Math.cos(pa.yaw)) * f, pa.y + (pb.y - pa.y) * f, pa.z + 0.5 + (pb.z - pa.z) * f + Math.sin(Math.PI * f) * 0.6);
          ctx.strokeStyle = '#f1f5f7';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(...at(Math.max(0, u - 0.15))); ctx.lineTo(...at(u)); ctx.stroke();
        }
        for (; toys.slicks[told.slicks] && toys.slicks[told.slicks].t <= simT; told.slicks++) { const q = toys.slicks[told.slicks]; if (!flags.has(`o${q.by}`)) { flags.add(`o${q.by}`); say(`${name(q.by)} spills some oil!`, el, col(q.by)); } }
        for (; toys.shots[told.shots] && toys.shots[told.shots][0] <= simT; told.shots++) { const [, a, b] = toys.shots[told.shots]; if (!flags.has(`g${a}`)) { flags.add(`g${a}`); say(`${name(a)} fires spikes at ${name(b)}!`, el, col(a)); } }
        for (; toys.pops[told.pops] && toys.pops[told.pops][0] <= simT; told.pops++) {
          const k2 = toys.pops[told.pops][1], q = poses[k2].pose;
          say(`POP! ${name(k2)} loses the balloon!`, el, col(k2));
          playSfx('pop');
          emit(parts, 26, [q.x, q.y, q.z + 2], { colors: ['#ff5d73', '#ffd0d8', '#fff'], spread: 4, up: 3, life: 0.7, size: 0.16 });
        }
      }
      // mini-bot zaps
      for (const [zt, a, b] of (S.extra.zaps ?? []) as [number, number, number][]) {
        const age = simT - zt;
        if (age < 0 || age > 0.35 * Math.max(1, S.speed)) continue;
        const pa = poses[a].pose, pb = poses[b].pose;
        const [ax, ay] = P(cam, pa.x, pa.y, pa.z + 1.1), [bx, by] = P(cam, pb.x, pb.y, pb.z + 0.8);
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        for (let s = 1; s < 5; s++) ctx.lineTo(ax + ((bx - ax) * s) / 5 + (Math.random() - 0.5) * 10, ay + ((by - ay) * s) / 5 + (Math.random() - 0.5) * 10);
        ctx.lineTo(bx, by);
        ctx.stroke();
        if (age < 0.05 * S.speed) {
          emit(parts, 8, [pb.x, pb.y, pb.z + 0.8], { colors: ['#ffe066', '#fff'], spread: 2, up: 2, life: 0.3, size: 0.1 });
          if (!flags.has(`z${a}`)) { flags.add(`z${a}`); say(`${name(a)}’s mini-bot zaps ${name(b)}!`, el, col(a)); }
        }
      }
      if (hot) {
        const h = S.frames[fi].findIndex((f: number[]) => f[4] === 1);
        if (h !== holderWas) {
          if (holderWas >= 0 && h >= 0 && S.frames[fi][holderWas][3] !== ST.out) { say(`${name(holderWas)} passes the potato to ${name(h)}!`, el, col(h)); playSfx('pop'); }
          holderWas = h;
          passedAt = el;
        }
        if (h >= 0) drawPotato(ctx, cam, poses[h].pose, el, clamp((el - passedAt) / 0.35, 0, 1), fuseLeft(hot, simT, n) / hot.fuse);
      }
      if (hot && !world) drawGate(ctx, cam, hot, simT, TW);
      // particles
      if (!world) for (const p of parts) {
        const [x, y] = P(cam, p.x, p.y, p.z);
        const a = 1 - p.life / p.max;
        ctx.globalAlpha = clamp(a, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, p.size * cam.s * (p.g < 0 ? 1 + p.life : 1)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!arena && !tug && !world) drawNearProps(ctx, cam, kind, len, TW, ground, wet);
      if (brawl) for (const [hx, hy, part] of decoyBars) {
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(hx - 14, hy, 28, 4);
        ctx.fillStyle = part > 0.4 ? '#ffafcc' : '#ef476f'; ctx.fillRect(hx - 14, hy, 28 * clamp(part, 0, 1), 4);
      }
      drawTags(ctx, tags, poses, name, col, brawl ? (i) => [poses[i].hp, S.extra.hp?.[i] ?? 100] : null, arena, cam);

      // HUD: order board
      const tugWins = R.map(() => 0), tugPlayed = R.map(() => 0);
      if (tug) S.extra.rounds.forEach((q: any, r2: number) => {
        if (r2 < rd || (r2 === rd && ended)) q.pairs.forEach(([a, b]: [number, number]) => { tugPlayed[a]++; tugPlayed[b]++; });
        if (r2 < rd || (r2 === rd && ended)) { q.winners.forEach((w: number) => tugWins[w]++); q.pairs.forEach(([a, b]: [number, number]) => { if (!q.winners.includes(a) && !q.winners.includes(b)) { tugWins[a] += 0.5; tugWins[b] += 0.5; } }); }
        else if (r2 === rd) q.pairs.forEach(([a, b]: [number, number]) => { const v = fr[a][0]; if (Math.abs(v) >= 3.95) tugWins[v > 0 ? a : b]++; });
      });
      const rank = R.map((_, i) => i).sort((a, b) => {
        if (tug) return tugWins[b] / Math.max(1, tugPlayed[b]) - tugWins[a] / Math.max(1, tugPlayed[a]) || tugWins[b] - tugWins[a];
        if (arena) return (fr[b][3] === ST.out ? 0 : 1) - (fr[a][3] === ST.out ? 0 : 1) || fr[b][4] - fr[a][4];
        if (relay) return fr[b][4] - fr[a][4] || a - b;
        // Hot Potato: robots already blown up sit at the bottom, latest blast first.
        if (hot && (fr[a][3] === ST.out || fr[b][3] === ST.out)) return blownAt(hot, b) - blownAt(hot, a);
        const va = fr[a][3] === ST.sunk || fr[a][3] === ST.out ? -1e3 + fr[a][0] : fr[a][0], vb = fr[b][3] === ST.sunk || fr[b][3] === ST.out ? -1e3 + fr[b][0] : fr[b][0];
        return vb - va;
      });
      /** Metres a second over the last half second. */
      const speedAt = (i: number) => {
        const back = Math.max(0, k - 0.5 / S.dt), span = (k - back) * S.dt;
        return span > 0.05 ? Math.max(0, (fr[i][0] - lerpFrame(S.frames, back, i)[0]) / span) : 0;
      };
      const rowH = n > 10 ? 17 : n > 8 ? 19 : 23;
      ctx.globalAlpha = replay ? 0 : 1;
      const bw = 226, bx = VW - bw - 10, by = 10;
      ctx.fillStyle = 'rgba(10,10,25,.72)';
      roundRect(ctx, bx, by, bw, 12 + rowH * n, 10);
      ctx.fill();
      rank.forEach((i, r) => {
        const y = by + 8 + r * rowH + rowH / 2;
        const st = fr[i][3];
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${rowH - 8}px system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${r + 1}`, bx + 10, y);
        ctx.fillStyle = col(i);
        ctx.beginPath();
        ctx.arc(bx + 34, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `${rowH - 9}px system-ui, sans-serif`;
        let label = name(i);
        while (label.length > 4 && ctx.measureText(label).width > bw - 116) label = label.replace(/…$/, '').slice(0, -1).trimEnd() + '…';
        ctx.fillText(label, bx + 46, y);
        const marker = tug ? (tugWins[i] ? `${tugWins[i]} WIN${tugWins[i] > 1 ? 'S' : ''}` : '') :
          st === ST.done ? (hot ? 'SURVIVED' : 'FINISH') : hot && holderWas === i ? 'POTATO' : st === ST.sunk ? 'SUNK' : st === ST.out ? (hot ? 'BOOM' : 'OUT') : st === ST.flipped ? 'FLIPPED' :
          st === ST.boost ? 'BOOST' : st === ST.spin ? 'SPIN' : st === ST.stuck ? 'STUCK' : st === ST.air ? 'AIR' : '';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f9c884';
        ctx.font = '700 9px system-ui, sans-serif';
        // The camera rides along with the pack, which hides how much each ground slows a robot down, so Hot Potato shows speeds.
        const v = hot && (st === ST.ok || st === ST.boost) && el >= COUNTDOWN ? speedAt(i) : null;
        if (v !== null) {
          ctx.fillStyle = `hsl(${clamp(v / 14, 0, 1) * 130} 85% 62%)`;
          ctx.font = `800 ${rowH - 10}px system-ui, sans-serif`;
          ctx.fillText(`${marker === 'POTATO' ? '🥔 ' : ''}${Math.round(v * 3.6)} km/h`, bx + bw - 8, y);
        } else ctx.fillText(marker, bx + bw - 8, y);
      });
      // progress strip
      if (hot) drawPotatoHud(ctx, hot, simT, n, holderWas >= 0 ? name(holderWas) : '', holderWas >= 0 ? col(holderWas) : '#fff');
      else if (!arena && !tug && kind !== 'jump') {
        const px0 = 30, px1 = VW - 250, py = VH - 22;
        const L = kind === 'hill' ? Math.max(len, ...fr.map((f) => f[0])) : len;
        ctx.fillStyle = 'rgba(10,10,25,.6)';
        roundRect(ctx, px0 - 10, py - 12, px1 - px0 + 20, 24, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.5)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(px0, py); ctx.lineTo(px1, py); ctx.stroke();
        if (kind !== 'hill') {
          for (let col = 0; col < 4; col++) for (let row = 0; row < 3; row++) {
            ctx.fillStyle = (col + row) % 2 ? '#253b4d' : '#f0e8d6';
            ctx.fillRect(px1 - 10 + col * 4, py - 7 + row * 4, 4, 4);
          }
        }
        fr.forEach((f, i) => {
          ctx.fillStyle = col(i);
          ctx.beginPath();
          ctx.arc(px0 + clamp((relay ? f[4] : f[0]) / L, 0, 1) * (px1 - px0), py + ((i % 3) - 1) * 3, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.stroke();
        });
      }
      ctx.globalAlpha = 1;
      // commentary
      const shown = replay ? [] : msgs.filter((m) => el - m.at < 4.5).slice(-3);
      shown.forEach((m, j) => {
        const y = VH - (arena || tug || kind === 'jump' ? 24 : 56) - (shown.length - 1 - j) * 32;
        const a = clamp(Math.min((el - m.at) * 5, (4.5 - (el - m.at)) * 2), 0, 1);
        ctx.globalAlpha = a;
        ctx.font = 'bold 17px system-ui, sans-serif';
        const w = ctx.measureText(m.text).width + 28;
        ctx.fillStyle = 'rgba(10,10,25,.82)';
        roundRect(ctx, 20, y - 15, w, 28, 14);
        ctx.fill();
        ctx.fillStyle = m.color ?? '#fff';
        ctx.fillRect(20, y - 15, 5, 28);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(m.text, 34, y);
        ctx.globalAlpha = 1;
      });
      if (tug && round) {
        const txt = `Round ${rd + 1} of 3`;
        ctx.font = '900 26px system-ui, sans-serif';
        const w = ctx.measureText(txt).width + 36;
        ctx.fillStyle = 'rgba(10,10,25,.75)';
        roundRect(ctx, 20, 14, w, 40, 20);
        ctx.fill();
        ctx.fillStyle = '#ffd166'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(txt, 38, 35);
        if (rd > 0 && el - tugBanner < 2) {
          ctx.globalAlpha = clamp(2 - (el - tugBanner), 0, 1);
          ctx.font = '900 72px system-ui, sans-serif'; ctx.textAlign = 'center';
          ctx.lineWidth = 10; ctx.strokeStyle = '#1b1b2f';
          ctx.strokeText(`ROUND ${rd + 1}`, VW / 2 - 100, VH / 2 - 20);
          ctx.fillStyle = '#ffd166'; ctx.fillText(`ROUND ${rd + 1}`, VW / 2 - 100, VH / 2 - 20);
          ctx.globalAlpha = 1;
        }
      }
      // countdown
      if (el < COUNTDOWN + 0.8) {
        const left = COUNTDOWN - el;
        const txt = left > 0 ? String(Math.ceil(left)) : 'GO!';
        const f = left > 0 ? left - Math.floor(left) : 1 - (el - COUNTDOWN) / 0.8;
        ctx.globalAlpha = clamp(left > 0 ? 0.3 + f : f, 0, 1);
        ctx.font = `900 ${110 + (1 - f) * 40}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#1b1b2f';
        ctx.strokeText(txt, VW / 2 - 100, VH / 2 - 20);
        ctx.fillStyle = left > 0 ? '#ffd166' : '#06d6a0';
        ctx.fillText(txt, VW / 2 - 100, VH / 2 - 20);
        ctx.globalAlpha = 1;
      }
      if (replay) {
        // Black bars and a blinking light, like the telly.
        const u = clamp((el - replay.at) * 4, 0, 1) * 34;
        ctx.fillStyle = '#05060c';
        ctx.fillRect(0, 0, VW, u);
        ctx.fillRect(0, VH - u, VW, u);
        ctx.font = '900 22px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        if (Math.floor(el * 2) % 2) { ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(34, u / 2, 8, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#fff';
        ctx.fillText('REPLAY', 52, u / 2 + 1);
        ctx.fillStyle = col(replay.who);
        ctx.textAlign = 'right';
        ctx.fillText(name(replay.who), VW - 26, VH - u / 2 + 1);
      }
      if (ended && !replay && el > COUNTDOWN + 1) {
        ctx.font = '900 44px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#1b1b2f';
        const t = hot ? 'Last one rolling!' : tug ? 'Final pull!' : arena ? 'Final whistle!' : kind === 'jump' ? 'All landed!' : 'Finished!';
        ctx.strokeText(t, VW / 2 - 100, 60);
        ctx.fillStyle = '#ffd166';
        ctx.fillText(t, VW / 2 - 100, 60);
      }
    };
    /** One bad frame must never leave the race blank: it goes flat if 3D was to blame, and always carries on. */
    const tick = (now: number) => {
      try { frame(now); } catch (e) {
        if (!failed++) { console.error('A race frame failed.', e); report('race frame failed', e); }
        ctx.globalAlpha = 1;
        // Flat already: three of these in a row and the screen is built again from nothing.
        if (world) dropWorld(); else throw e;
      }
    };
    const stop = runLoop('race', tick, (e) => setDead({ e }), true);
    return () => { stop(); ro.disconnect(); world?.dispose(); };
  }, []);
  return (
    <div ref={hostRef} className="bt-canvas">
      <canvas ref={ref} role="img" aria-label="Event playback" />
    </div>
  );
}

/** Name tags: nearest robots claim their spot first; later tags step upward until they overlap nothing. */
function drawTags(
  ctx: CanvasRenderingContext2D,
  tags: { i: number; x: number; y: number }[],
  poses: { pose: Pose; st: number }[],
  name: (i: number) => string,
  col: (i: number) => string,
  hpOf: ((i: number) => [number, number]) | null,
  arena: boolean,
  cam: Cam,
) {
  ctx.font = 'bold 12px system-ui, sans-serif';
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  // robots' bodies are obstacles too, so a tag never covers somebody else's robot
  const bodies = poses.map((p) => {
    const [x, y] = P(cam, p.pose.x, p.pose.y, p.pose.z + 0.7 * p.pose.sc);
    const r = 1.1 * p.pose.sc * cam.s;
    return { x0: x - r, x1: x + r, y0: y - r * 0.8, y1: y + r * 0.6 };
  });
  const hit = (a: { x0: number; x1: number; y0: number; y1: number }, b: typeof a) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const sorted = [...tags].sort((a, b) => b.y - a.y);
  for (const t of sorted) {
    const label = name(t.i);
    const w = ctx.measureText(label).width + 12, h = 17;
    let y = t.y;
    let box = { x0: t.x - w / 2, x1: t.x + w / 2, y0: y - h, y1: y };
    for (let step = 0; step < 8; step++) {
      const clash = placed.some((b) => hit(box, b)) || bodies.some((b, j) => j !== t.i && hit(box, b));
      if (!clash) break;
      y -= h + 2;
      box = { x0: t.x - w / 2, x1: t.x + w / 2, y0: y - h, y1: y };
    }
    placed.push(box);
    const st = poses[t.i].st;
    const faded = st === ST.sunk || (arena && st === ST.out);
    if (y < t.y - 2) {
      ctx.strokeStyle = col(t.i); ctx.lineWidth = 1.5; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(t.x, y); ctx.lineTo(t.x, t.y); ctx.stroke();
    }
    ctx.globalAlpha = faded ? 0.45 : 0.93;
    ctx.fillStyle = col(t.i);
    roundRect(ctx, box.x0, box.y0, w, h, 8);
    ctx.fill();
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, t.x, y - h / 2);
    if (hpOf && !faded) {
      const [hp, max] = hpOf(t.i);
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(t.x - 22, y + 2, 44, 5);
      ctx.fillStyle = hp / max > 0.4 ? '#06d6a0' : '#ef476f'; ctx.fillRect(t.x - 22, y + 2, 44 * clamp(hp / max, 0, 1), 5);
    }
    ctx.globalAlpha = 1;
  }
}

function drawTugField(ctx: CanvasRenderingContext2D, cam: Cam, rounds: any[], rd: number, el: number, fr: number[][]) {
  const lanes = Math.max(1, ...rounds.map((q) => q.pairs.length));
  const X0 = -17, X1 = 17, Y0 = -7, Y1 = (lanes - 1) * TUG_LANE + 5;
  // grass field with mown stripes
  for (let x = X0; x < X1; x += 2) quad(ctx, cam, [[x, Y0, 0], [x + 2, Y0, 0], [x + 2, Y1, 0], [x, Y1, 0]], (x / 2) % 2 ? '#6a994e' : '#73a456');
  // edge of the field
  quad(ctx, cam, [[X0, Y0, 0], [X1, Y0, 0], [X1, Y0, -0.8], [X0, Y0, -0.8]], '#4f7a39');
  // bench for byes
  quad(ctx, cam, [[-5, -5.4, 0.5], [5, -5.4, 0.5], [5, -3.6, 0.5], [-5, -3.6, 0.5]], '#a47148');
  for (let m = 0; m < lanes; m++) {
    const y = 1.5 + m * TUG_LANE, live = m < (rounds[rd]?.pairs.length ?? 0);
    // pulling strip
    quad(ctx, cam, [[-15, y - 1.6, 0.01], [15, y - 1.6, 0.01], [15, y + 1.6, 0.01], [-15, y + 1.6, 0.01]], live ? '#c9a66b' : '#b8a27c');
    // mud pit, bubbling
    quad(ctx, cam, [[-MUD, y - 1.9, 0.02], [MUD, y - 1.9, 0.02], [MUD, y + 1.9, 0.02], [-MUD, y + 1.9, 0.02]], '#5b3a1e');
    for (let b = 0; b < 4; b++) {
      const ph = (el * 0.7 + b * 0.37 + m * 0.21) % 1;
      const [bx, by] = P(cam, -MUD + 0.4 + ((b * 0.83 + m * 0.4) % 1) * (2 * MUD - 0.8), y - 1.4 + ((b * 0.57) % 1) * 2.8, 0.03);
      ctx.fillStyle = `rgba(140,100,60,${0.7 * (1 - ph)})`;
      ctx.beginPath(); ctx.arc(bx, by, 2 + ph * 0.25 * cam.s, 0, Math.PI * 2); ctx.fill();
    }
    // win lines
    for (const sx of [-1, 1]) {
      const lx = sx * (TUG_GAP + TUG_K * 4 - TUG_GAP + MUD);
      quad(ctx, cam, [[lx - 0.1, y - 1.6, 0.03], [lx + 0.1, y - 1.6, 0.03], [lx + 0.1, y + 1.6, 0.03], [lx - 0.1, y + 1.6, 0.03]], 'rgba(255,255,255,.7)');
    }
  }
  // centre flag pole at the far end
  const [px, py] = P(cam, 0, Y1, 0), [tx, ty] = P(cam, 0, Y1, 4.5);
  ctx.strokeStyle = '#ddd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + 1.6 * cam.s, ty + 0.4 * cam.s + Math.sin(el * 4) * 3); ctx.lineTo(tx, ty + 0.9 * cam.s); ctx.fill();
  void fr;
}

function drawRope(ctx: CanvasRenderingContext2D, cam: Cam, a: Pose, b: Pose, el: number) {
  const z = 0.75 * a.sc;
  const xa = a.x + 1.0 * a.sc, xb = b.x - 1.0 * b.sc;
  const mid = (xa + xb) / 2;
  const sag = 0.08 + 0.04 * Math.sin(el * 9);
  const pts: [number, number][] = [];
  for (let t = 0; t <= 1.001; t += 0.1) pts.push(P(cam, xa + (xb - xa) * t, a.y, z - sag * 4 * t * (1 - t)));
  ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = Math.max(2, 0.14 * cam.s); ctx.lineCap = 'round';
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  ctx.strokeStyle = '#d7b98e'; ctx.lineWidth = Math.max(1, 0.05 * cam.s); ctx.setLineDash([4, 5]);
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.setLineDash([]);
  // the red marker in the middle of the rope
  const [fx, fy] = P(cam, mid, a.y, z - sag);
  ctx.fillStyle = '#ef476f';
  ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx - 0.35 * cam.s, fy + 0.9 * cam.s); ctx.lineTo(fx + 0.35 * cam.s, fy + 0.9 * cam.s); ctx.closePath(); ctx.fill();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const CROWD = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#f15bb5', '#fee440', '#00bbf9', '#f3722c', '#ffffff'];
function viewRange(cam: Cam, TW: number): [number, number] {
  return [cam.x - VW / 2 / cam.s - TW * KX - 10, cam.x + VW / 2 / cam.s + 10];
}

function drawTrack(ctx: CanvasRenderingContext2D, cam: Cam, kind: Kind, len: number, ground: (x: number) => number, TW: number, el: number, n: number, laneY: (i: number) => number, legs?: Leg[], spans: [number, number][] = []) {
  const wet = (x: number) => spans.some(([a, b]) => x >= a && x < b);
  const [x0, x1] = viewRange(cam, TW);
  const step = kind === 'hill' ? 1 : 2;
  // Rumble Run: the wide start line squeezes into one lane.
  const inset = (x: number) => (kind === 'rumble' ? (rumbleLine(n) - rumbleWidth(Math.max(0, x), n)) * RUMBLE_LANE : 0);
  const FAR = TW + 16;
  const startX = Math.floor(x0 / step) * step;
  // terrain behind and in front of the track
  ctx.fillStyle = ICY.includes(kind) ? '#e8f0f5' : kind === 'water' || kind === 'river' || kind === 'splash' ? '#6a994e' : kind === 'hill' || kind === 'pass' ? '#588157' : '#7cb069';
  ctx.beginPath();
  for (let x = startX; x <= x1; x += step) { const [px, py] = P(cam, x, FAR, ground(x)); x === startX ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
  ctx.lineTo(VW + 400, VH + 400);
  ctx.lineTo(-400, VH + 400);
  ctx.closePath();
  ctx.fill();
  // grandstand along the far side (flat events) or trees (hill)
  if (kind !== 'hill' && kind !== 'pass') {
    for (let row = 4; row >= 0; row--) {
      const y = TW + 4 + row * 1.6, z = row * 1.1;
      quad(ctx, cam, [[x0, y, z + 1.1], [x1, y, z + 1.1], [x1, y - 1.6, z + 1.1], [x0, y - 1.6, z + 1.1]], row % 2 ? '#b3c1b8' : '#a1b2ab');
      quad(ctx, cam, [[x0, y - 1.6, z], [x1, y - 1.6, z], [x1, y - 1.6, z + 1.1], [x0, y - 1.6, z + 1.1]], '#607477');
      for (let k = Math.floor(x0 / 1.15); k * 1.15 < x1; k++) {
        const h = hash(k * 13 + row * 7);
        if (h < 0.18) continue;
        const bob = Math.abs(Math.sin(el * (5 + h * 4) + h * 30)) * 0.22 * (0.4 + h);
        const [px, py] = P(cam, (k + (row % 2) * 0.5) * 1.15 + (h - 0.5) * 0.3, y - 0.8, z + 1.1 + bob);
        drawSpectator(ctx, px, py, SEATED * ROW_SHRINK ** row * cam.s, (h - 0.18) / 0.82, el);
      }
    }
    // Aim the stands toward the course with painted fascia and lit posts above the crowd.
    quad(ctx, cam, [[x0, TW + 2.1, .16], [x1, TW + 2.1, .16], [x1, TW + 2.1, 1.15], [x0, TW + 2.1, 1.15]], '#273f45');
    for (let x = Math.floor(x0 / 24) * 24; x <= x1; x += 24) {
      const [bx, by] = P(cam, x, TW + 2, .46);
      ctx.font = `bold ${Math.max(9, cam.s * .48)}px system-ui, sans-serif`;
      ctx.fillStyle = '#f4ce87';
      ctx.textAlign = 'center';
      ctx.fillText('BOTCHED', bx, by);
      const [px, py] = P(cam, x, TW + 11, 3.4), [lx, ly] = P(cam, x, TW + 11, 9.2);
      ctx.strokeStyle = '#526c70'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(lx, ly); ctx.stroke();
      ctx.fillStyle = '#e5e4c1'; ctx.fillRect(lx - 8, ly - 3, 16, 5);
    }
  } else {
    for (let x = Math.floor(x0 / 6) * 6; x < x1; x += 6) for (const side of [0, 1]) {
      const h = hash(x * 3 + side);
      if (h < 0.4) continue;
      const y = side ? TW + 3 + h * 6 : -3 - h * 4;
      const z = ground(x);
      const [bx, by] = P(cam, x, y, z), [tx, ty] = P(cam, x, y, z + 4 + h * 2);
      ctx.fillStyle = '#6f4e37';
      ctx.fillRect(bx - 0.15 * cam.s, (by + ty) / 2, 0.3 * cam.s, by - (by + ty) / 2);
      ctx.fillStyle = kind === 'pass' ? (side ? '#e9f1f6' : '#d6e4ec') : side ? '#2d6a4f' : '#40916c';
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx + 1.2 * cam.s, by - 0.8 * cam.s); ctx.lineTo(bx - 1.2 * cam.s, by - 0.8 * cam.s); ctx.closePath(); ctx.fill();
    }
  }
  // water spreads past the track edges (pond, river stretches, splash pool)
  for (const [a0, a1] of spans) {
    const wx0 = Math.max(x0, a0), wx1 = Math.min(x1, a1);
    if (wx1 > wx0) {
      quad(ctx, cam, [[wx0, -8, -0.15], [wx1, -8, -0.15], [wx1, TW + 3, -0.15], [wx0, TW + 3, -0.15]], '#2a9df4');
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 2;
      for (let j = 0; j < 40; j++) {
        const wx = a0 + ((hash(j) * (a1 - a0) + el * (kind === 'river' ? 4 : 1.5)) % (a1 - a0));
        const wy = -6 + hash(j + 50) * (TW + 8);
        if (wx < wx0 || wx > wx1) continue;
        const [a, b] = P(cam, wx, wy, -0.15), [c, d] = P(cam, wx + 1.2, wy, -0.15);
        ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo((a + c) / 2, b - 3, c, d); ctx.stroke();
      }
    }
  }
  // track surface, strip by strip
  for (let x = startX; x < x1; x += step) {
    const xa = Math.max(x, -12), xb = x + step;
    if (xb <= -12) continue;
    const kindHere = surface(kind, (xa + xb) / 2, legs);
    if (kindHere === 'water' || wet((xa + xb) / 2)) continue;
    const za = ground(xa), zb = ground(xb);
    const [c1, c2] = SURF[kindHere] ?? SURF.flat;
    const c = Math.floor(x / step) % 2 ? c1 : c2;
    const ia = inset(xa), ib = inset(xb);
    quad(ctx, cam, [[xa, ia, za], [xb, ib, zb], [xb, TW - ib, zb], [xa, TW - ia, za]], c);
    // near face: shows height (ramps, plateau, hill)
    quad(ctx, cam, [[xa, ia, za], [xb, ib, zb], [xb, ib, Math.min(zb, 0) - 0.8], [xa, ia, Math.min(za, 0) - 0.8]], kind === 'water' && kindHere === 'dock' ? '#6f4518' : '#5c4033');
    if (kindHere === 'rough') for (let j = 0; j < 6; j++) {
      const rx = xa + hash(x * 7 + j) * step, ry = ia + hash(x * 11 + j) * (TW - 2 * ia - 0.4), rs = 0.15 + hash(x + j * 3) * 0.3;
      quad(ctx, cam, [[rx, ry, za + 0.01], [rx + rs, ry, za + 0.01], [rx + rs, ry, za + rs], [rx, ry, za + rs]], '#6b5a4a');
      quad(ctx, cam, [[rx, ry, za + rs], [rx + rs, ry, za + rs], [rx + rs, ry + rs, za + rs], [rx, ry + rs, za + rs]], '#9c8672');
    }
    if (kindHere === 'belt' || kindHere === 'sidebelt') {
      // conveyor slats, moving with the belt
      const g = legs && legAt(legs, Math.max(0, (xa + xb) / 2));
      const dir = kindHere === 'sidebelt' ? 0 : Math.sign(g?.p ?? 1);
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      ctx.lineWidth = 1.5;
      for (let s = 0; s < 2; s++) {
        const sx = xa + ((s * step) / 2 + ((dir * el * 1.5) % (step / 2)) + step) % step;
        if (kindHere === 'sidebelt') {
          const [a, b] = P(cam, xa, ((el * 1.5 + s * TW / 2) % TW), za), [c, d] = P(cam, xb, ((el * 1.5 + s * TW / 2) % TW), zb);
          ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
        } else {
          const [a, b] = P(cam, sx, 0, za), [c, d] = P(cam, sx, TW, za);
          ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
        }
      }
    }
    if (kindHere === 'lava' && Math.random() < 0.02) {
      const [lx, ly] = P(cam, xa + Math.random() * step, Math.random() * TW, za);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(lx, ly, 2, 0, Math.PI * 2); ctx.fill();
    }
    if (kindHere === 'gravel') for (let j = 0; j < 14; j++) {
      const [gx, gy] = P(cam, xa + hash(x * 5 + j) * step, hash(x * 9 + j) * TW, za);
      ctx.fillStyle = j % 2 ? '#d6d3d1' : '#78716c';
      ctx.fillRect(gx, gy, 2, 2);
    }
    if (kindHere === 'ramp' && Math.floor(x) % 4 === 0) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      for (let i = 0; i < n; i++) {
        const y = laneY(i);
        const [a, b] = P(cam, xa, y - 0.6, za), [c, d] = P(cam, xa + 0.8, y, ground(xa + 0.8)), [e, f] = P(cam, xa, y + 0.6, za);
        ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineTo(e, f); ctx.stroke();
      }
    }
    if (kindHere === 'dock') {
      ctx.strokeStyle = 'rgba(60,30,10,.5)';
      ctx.lineWidth = 1;
      const [a, b] = P(cam, xa, 0, za), [c, d] = P(cam, xa, TW, za);
      ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
    }
  }
  // lane lines
  if (kind !== 'rumble') {
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([10, 10]);
    for (let i = 1; i < n; i++) {
      const y = laneY(i) - (laneY(1) - laneY(0)) / 2;
      ctx.beginPath();
      for (let x = Math.max(x0, -12); x <= x1; x += step) {
        if (wet(x)) break;
        const [px, py] = P(cam, x, y, ground(x) + 0.01);
        x === Math.max(x0, -12) ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  // start line and finish line
  const checker = (x: number) => {
    const z = ground(x) + 0.02, y0 = inset(x), y1 = TW - y0;
    for (let y = y0, j = 0; y < y1 - 0.01; y += 0.7, j++) for (let r = 0; r < 2; r++)
      quad(ctx, cam, [[x + r * 0.7, y, z], [x + (r + 1) * 0.7, y, z], [x + (r + 1) * 0.7, Math.min(y1, y + 0.7), z], [x + r * 0.7, Math.min(y1, y + 0.7), z]], (j + r) % 2 ? '#111' : '#fff');
  };
  if (x0 < 2 && x1 > -2) checker(-1.4);
  if (kind !== 'hill' && kind !== 'jump') {
    if (x0 < len + 2 && x1 > len - 2) checker(len);
    // finish gantry: far post now; banner and near post are drawn after the robots
    drawPost(ctx, cam, len + 0.7, TW + 0.6, ground(len));
  }
  // distance boards on the far side
  ctx.font = `bold ${Math.max(9, cam.s * 0.7)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  for (let m = 25; m < (kind === 'hill' ? 400 : len); m += 25) {
    if (m < x0 || m > x1) continue;
    const [px, py] = P(cam, m, TW + 1, ground(m) + 1.4);
    ctx.fillStyle = '#fff';
    ctx.fillRect(px - 1.1 * cam.s, py - 0.6 * cam.s, 2.2 * cam.s, 1.0 * cam.s);
    ctx.fillStyle = '#1b1b2f';
    ctx.fillText(`${m} m`, px, py + 0.1 * cam.s);
  }
  // logs
  for (const s of legs ?? (kind === 'obstacle' ? COURSE : [])) if (s.kind === 'log' && s.from > x0 && s.from < x1) {
    const r = (s.p ?? 0.7) / 2, z = ground(s.from);
    const v: V3[] = [], m = 10;
    for (const y of [0.2, TW - 0.2]) for (let i = 0; i < m; i++) v.push([s.from + 0.5 + Math.cos((i / m) * Math.PI * 2) * r, y, z + r + Math.sin((i / m) * Math.PI * 2) * r]);
    const f = [[...Array(m).keys()], [...Array(m).keys()].map((i) => i + m)];
    for (let i = 0; i < m; i++) f.push([i, (i + 1) % m, ((i + 1) % m) + m, i + m]);
    drawPolyWorld(ctx, cam, v, f, '#8b5a2b');
  }
  if (kind === 'jump') {
    const rs = JUMP.runway - JUMP.rampLen, h = JUMP.rampLen * Math.tan(JUMP.angle);
    const v: V3[] = [[rs, 0.2, 0], [JUMP.runway, 0.2, 0], [JUMP.runway, 0.2, h], [rs, TW - 0.2, 0], [JUMP.runway, TW - 0.2, 0], [JUMP.runway, TW - 0.2, h]];
    drawPolyWorld(ctx, cam, v, [[0, 1, 2], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [0, 2, 5, 3]], '#f4a261');
    ctx.font = `bold ${Math.max(9, cam.s * 0.8)}px system-ui, sans-serif`;
    for (let m = 5; m <= 80; m += 5) {
      if (JUMP.runway + m < x0 || JUMP.runway + m > x1) continue;
      const [a, b] = P(cam, JUMP.runway + m, 0, 0.01), [c, d] = P(cam, JUMP.runway + m, TW, 0.01);
      ctx.strokeStyle = m % 10 ? 'rgba(255,255,255,.4)' : 'rgba(255,255,255,.85)';
      ctx.lineWidth = m % 10 ? 1 : 2;
      ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
      if (m % 10 === 0) { ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(`${m} m`, a, b + 14); }
    }
  }
}

function drawPost(ctx: CanvasRenderingContext2D, cam: Cam, x: number, y: number, z: number) {
  drawPolyWorld(ctx, cam, box(x - 0.2, x + 0.2, y - 0.2, y + 0.2, z, z + 5.5, '').v, box(0, 0, 0, 0, 0, 0, '').f, '#e9ecef');
}

function drawNearProps(ctx: CanvasRenderingContext2D, cam: Cam, kind: Kind, len: number, TW: number, ground: (x: number) => number, wet: (x: number) => boolean) {
  const [x0, x1] = viewRange(cam, TW);
  if (kind !== 'hill' && kind !== 'jump' && len > x0 - 5 && len < x1 + 5) {
    const z = ground(len);
    drawPost(ctx, cam, len + 0.7, -0.6, z);
    const b = box(len + 0.4, len + 1.0, -0.6, TW + 0.6, z + 4.4, z + 5.5, '#ef476f');
    drawPolyWorld(ctx, cam, b.v, b.f, '#ef476f');
    const [px, py] = P(cam, len + 0.7, TW / 2 - 1.5, z + 4.95);
    ctx.font = `900 ${Math.max(10, cam.s * 0.9)}px system-ui, sans-serif`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', px, py);
  }
  // cones along the near edge
  for (let x = Math.floor(x0 / 10) * 10; x < x1; x += 10) {
    if (wet(x)) continue;
    if (x < -10) continue;
    const z = ground(x);
    const [bx, by] = P(cam, x, -0.6, z), [tx, ty] = P(cam, x, -0.6, z + 0.8);
    ctx.fillStyle = '#ff7b00';
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx + 0.3 * cam.s, by); ctx.lineTo(bx - 0.3 * cam.s, by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(bx - 0.17 * cam.s, (by + ty) / 2, 0.34 * cam.s, 0.12 * cam.s);
  }
}

function drawArena(ctx: CanvasRenderingContext2D, cam: Cam, S: any, el: number, t: number, fans: number) {
  const R0 = S.extra.radius, R = ringAt(S.event, R0, t);
  const closing = R < R0 && ringAt(S.event, R0, t + 0.1) < R;
  const m = 48;
  const ring = (r: number, z: number): V3[] => [...Array(m).keys()].map((i) => [Math.cos((i / m) * Math.PI * 2) * r, Math.sin((i / m) * Math.PI * 2) * r, z]);
  // The audience sits in stepped stands behind the arena.
  for (let row = 3; row >= 0; row--) {
    const r = R0 + 4 + row * 1.6, z = row * 1.2 + .15;
    const front = ring(r - .85, z), back = ring(r + .93, z), riser = ring(r - .85, z - 1.2);
    for (let i = 0; i < m / 2; i++) {
      quad(ctx, cam, [back[i], back[i + 1], front[i + 1], front[i]], row % 2 ? '#5a7279' : '#688187');
      quad(ctx, cam, [front[i], front[i + 1], riser[i + 1], riser[i]], '#354f58');
    }
    const seats = Math.floor((Math.PI * r) / 1.15);
    for (let i = 0; i <= seats; i++) {
      const h = hash(i * 7 + row);
      if (h < 0.15) continue;
      const a = Math.PI * ((i + (row % 2) * 0.5) / seats);
      if (a > Math.PI) continue;
      // The two rows behind a player stay clear, so the players stand out.
      if (row < 2 && Array.from({ length: fans }, (_, k) => arenaSpot(k, fans)).some((b) => Math.abs(a - b) * r < 0.95)) continue;
      const bob = Math.abs(Math.sin(el * (5 + h * 4) + h * 30)) * .13;
      const [px, py] = P(cam, Math.cos(a) * r, Math.sin(a) * r, z + bob);
      drawSpectator(ctx, px, py, SEATED * ROW_SHRINK ** row * cam.s, (h - 0.15) / 0.85, el);
    }
  }
  const ev: Kind = S.event;
  // moat: water all around the platform
  if (ev === 'moat') {
    const outer = ring(R0 + 3.6, -0.5), edge = ring(R, -0.5);
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; quad(ctx, cam, [outer[i], outer[j], edge[j], edge[i]], i % 2 ? '#2a9df4' : '#2f95e6'); }
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2;
    for (let j = 0; j < 24; j++) {
      const a = hash(j) * Math.PI * 2 + el * 0.15, r = R + 0.6 + hash(j + 9) * (R0 - R + 2.6);
      const [px, py] = P(cam, Math.cos(a) * r, Math.sin(a) * r, -0.5);
      ctx.beginPath(); ctx.arc(px, py, Math.max(2, cam.s * 0.25), Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
  }
  // Where the ring used to be: the pit floor it has pulled back from.
  else if (R < R0) quad(ctx, cam, ring(R0, -1.4), '#1f2233');
  // platform side
  const top = ring(R, 0), bottom = ring(R, -1.4);
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    if (Math.sin(((i + 0.5) / m) * Math.PI * 2) > 0.05) continue;
    quad(ctx, cam, [top[i], top[j], bottom[j], bottom[i]], i % 4 < 2 ? '#3d405b' : '#2f3149');
  }
  quad(ctx, cam, top, ev === 'icesumo' ? '#dceff8' : ev === 'mudbrawl' ? '#5a3d24' : ev === 'moat' ? '#8d99ae' : ev === 'battle' ? '#495057' : '#e9d8a6');
  if (ev === 'icesumo') {
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5;
    for (let j = 0; j < 14; j++) {
      const a = hash(j * 3) * Math.PI * 2, r = hash(j * 5) * R * 0.85;
      const [ax, ay] = P(cam, Math.cos(a) * r, Math.sin(a) * r, 0.01), [bx, by] = P(cam, Math.cos(a + 0.4) * (r + 1.5), Math.sin(a + 0.4) * (r + 1.5), 0.01);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, ay - 6, bx, by); ctx.stroke();
    }
  }
  // hazard edge stripes
  const inner = ring(R - 0.6, 0.01);
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    quad(ctx, cam, [top[i], top[j], inner[j], inner[i]], i % 2 ? (closing && Math.sin(el * 8) > 0 ? '#ff6b6b' : '#ffd166') : '#1b1b2f');
  }
  ctx.strokeStyle = BRAWL_EVENTS.includes(ev) ? 'rgba(255,255,255,.25)' : 'rgba(155,34,38,.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ring(R * 0.45, 0.01).forEach((p, i) => { const [x, y] = P(cam, p[0], p[1], p[2]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.closePath();
  ctx.stroke();
}

/** One robot on a small turntable, for galleries and results. */
export function Robot3D({ robot, color, size = 160 }: { robot: Robot; color: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ robot, color });
  live.current = { robot, color };
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = size, h = Math.round(size * 0.72);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const t0 = performance.now() - Math.random() * 4000;
    let raf = 0, last = 0, model: { key: string; at: InstanceType<World3D['Turntable']> } | null = null, flat = false;
    loadStadium3D();
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      if (world3D?.healthy() && !flat && !tooSlow && !graphics.classic) {
        raf = requestAnimationFrame(tick);
        // 30 a second is plenty for a dozen little turntables.
        if (now - last < 30) return;
        const dt = Math.min(0.1, (now - last) / 1000), { robot: r, color: c } = live.current, key = JSON.stringify(r) + c;
        last = now;
        try {
          if (model?.key !== key) { model?.at.dispose(); model = { key, at: new world3D.Turntable(r, c) }; }
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          model.at.draw(ctx, cv.width, cv.height, t, dt);
        } catch (e) { console.warn('Drawing robots flat.', e); flat = true; }
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cam: Cam = { x: 0, y: 0, z: 0.69, s: w / 4.45, cx: w / 2, cy: h * 0.62 };
      shadow(ctx, cam, 0, 0, 0, 1.25, 0.3);
      drawRobot(ctx, cam, live.current.robot, live.current.color, { x: 0, y: 0, z: 0, yaw: -0.5 + Math.sin(t * 0.8) * 0.6, pitch: 0, flip: false, sc: 1 }, 1, false, t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); model?.at.dispose(); };
  }, [size]);
  return <canvas ref={ref} style={{ width: size, height: Math.round(size * 0.72) }} className="bt-pic3d" />;
}

// ---------- Hot Potato ----------
/** When this robot went up, or never. */
const blownAt = (hot: HotRun, i: number) => hot.blasts.find((b) => b.i === i)?.t ?? 1e4;
/** Seconds until the next blast (0 once only the winner is left). */
const fuseLeft = (hot: HotRun, t: number, robots: number) => {
  const next = Math.floor(t / hot.fuse) + 1;
  return next < robots ? next * hot.fuse - t : 0;
};
/** What gets a robot across each ground fastest, shown while it is up. */
const SUITS: Partial<Record<Leg['kind'], string>> = {
  flat: 'Top speed and boosters', mud: 'Big wheels, suspension, treads, plow', ice: 'Grip and balance. Boosting spins you out', belt: 'Grip: speed just spins the wheels',
  sidebelt: 'Heavy, steady robots stay upright', magnet: 'Grip, and as little steel as you can', lava: 'Fan, force field, treads. No rubber',
  water: 'Floats, pontoons, water jet, boosters', ramp: 'Motors and light robots', log: 'High robots: big wheels, riser blocks, spring legs', kicker: 'Power up, then a soft landing',
};
const GROUND: Record<string, string> = { flat: 'TARMAC', mud: 'MUD', ice: 'ICE', belt: 'CONVEYOR', sidebelt: 'SIDE BELTS', magnet: 'MAGNETS', lava: 'LAVA', water: 'WATER', ramp: 'HILL', log: 'LOGS', kicker: 'JUMPS' };
/** The striped gate the pack queues behind while the ground changes. It drops, waits, then swings up out of the way. */
function drawGate(ctx: CanvasRenderingContext2D, cam: Cam, hot: HotRun, t: number, TW: number) {
  const g = hot.gates.find((q) => t >= q.t && t < q.t + POTATO.gate + 0.7);
  if (!g) return;
  const age = t - g.t, up = clamp((age - POTATO.gate) / 0.5, 0, 1), down = clamp(age / 0.2, 0, 1);
  const angle = (1 - down + up) * 1.35;
  drawPost(ctx, cam, g.x, TW + 0.5, 0);
  const L = TW + 1, n = 8;
  for (let i = 0; i < n; i++) {
    const at = (d: number, z: number): V3 => [g.x, TW + 0.5 - d * Math.cos(angle), 1.3 + d * Math.sin(angle) + z];
    const a = (i / n) * L, b = ((i + 1) / n) * L;
    quad(ctx, cam, [at(a, -0.28), at(b, -0.28), at(b, 0.28), at(a, 0.28)], i % 2 ? '#fff' : '#e63946', '#1b1b2f');
  }
}
/** The potato bobbing over its holder, redder and shakier as the fuse burns down. `land`: 0 just thrown, 1 arrived. */
function drawPotato(ctx: CanvasRenderingContext2D, cam: Cam, at: Pose, el: number, land: number, fuse: number) {
  const hotness = 1 - fuse;
  const [x, y0] = P(cam, at.x, at.y, at.z + 4.3 + Math.sin(el * 5) * 0.12 + (1 - land) * 3);
  const r = Math.max(13, 0.62 * cam.s) * (1 + hotness * 0.25 + Math.sin(el * (6 + hotness * 26)) * 0.07 * hotness);
  const shake = hotness > 0.6 ? Math.sin(el * 60) * 3 * hotness : 0;
  ctx.save();
  ctx.translate(x + shake, y0);
  ctx.rotate(Math.sin(el * 4) * 0.15 - 0.35);
  const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.4);
  glow.addColorStop(0, `rgba(255,110,40,${0.2 + hotness * 0.65})`);
  glow.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgb(${Math.round(185 + hotness * 55)},${Math.round(129 - hotness * 50)},${Math.round(70 - hotness * 25)})`;
  ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * 0.9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6b4322';
  for (const [a, b] of [[-0.55, -0.2], [0.15, 0.4], [0.6, -0.25], [-0.2, 0.15]]) { ctx.beginPath(); ctx.ellipse(a * r, b * r, r * 0.12, r * 0.08, 0.4, 0, Math.PI * 2); ctx.fill(); }
  // fuse: shorter as time runs out, with a spark at the tip
  const f = 0.35 + fuse * 0.9;
  ctx.strokeStyle = '#f0e8d6'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(r * 0.7, -r * 0.7); ctx.quadraticCurveTo(r, -r * (0.8 + f * 0.6), r * (0.8 + f * 0.5), -r * (0.7 + f)); ctx.stroke();
  for (let j = 0; j < 5; j++) {
    ctx.fillStyle = j % 2 ? '#fff3c4' : '#ff9f1c';
    ctx.beginPath(); ctx.arc(r * (0.8 + f * 0.5) + (Math.random() - 0.5) * r * 0.6, -r * (0.7 + f) + (Math.random() - 0.5) * r * 0.6, r * 0.13, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
/** Fuse clock with the holder's name, and the current ground with a bar that drains until it changes. */
function drawPotatoHud(ctx: CanvasRenderingContext2D, hot: HotRun, t: number, robots: number, holder: string, color: string) {
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  if (holder) {
    const left = fuseLeft(hot, t, robots), close = left < 3;
    ctx.fillStyle = close && Math.floor(t * 6) % 2 ? 'rgba(190,30,30,.92)' : 'rgba(10,10,25,.82)';
    roundRect(ctx, 20, 14, 330, 58, 14); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText(left.toFixed(1), 34, 44);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(134, 33, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(holder.slice(0, 16), 148, 33, 190);
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('has the potato', 126, 55);
  }
  const k = hot.surfaces.filter((g) => g.at <= t).length - 1;
  const g = hot.surfaces[k], end = hot.surfaces[k + 1]?.at ?? hot.fuse * (robots - 1);
  const word = (GROUND[g.kind] ?? g.kind);
  ctx.fillStyle = 'rgba(10,10,25,.82)';
  roundRect(ctx, 20, 80, 290, 54, 10); ctx.fill();
  ctx.fillStyle = SURF[g.kind]?.[1] ?? '#fff';
  ctx.fillRect(30, 124, 270 * clamp((end - t) / Math.max(0.1, end - g.at), 0, 1), 4);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(word, 30, 94);
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(SUITS[g.kind] ?? '', 30, 113, 270);
  // big announcement as the ground changes
  const age = t - g.at;
  if (k > 0 && age < 1.2) {
    ctx.globalAlpha = clamp((1.2 - age) * 2, 0, 1);
    ctx.textAlign = 'center';
    ctx.font = `900 ${64 + (1 - clamp(age * 5, 0, 1)) * 40}px system-ui, sans-serif`;
    ctx.lineWidth = 10; ctx.strokeStyle = '#1b1b2f'; ctx.lineJoin = 'round';
    ctx.strokeText(word + '!', VW / 2 - 60, VH * 0.3);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(word + '!', VW / 2 - 60, VH * 0.3);
    ctx.globalAlpha = 1;
  }
}
