// Botched event playback in 3D: a 3/4 (oblique) view drawn on a canvas.
// Every racer shares one track (lanes side by side), the camera follows the pack and zooms to fit it,
// and the scene adds a crowd, dust, boost flames, splashes, a live order board and commentary.
// The simulation is untouched: this only draws the frames the server sent.
import { useEffect, useRef } from 'react';
import { ARENA_EVENTS, BRAWL_EVENTS, COURSE, JUMP, POND, ST, TUG_TIE, hillAngle, legAt, legHeight, type EventId, type Leg, type PartId, type Robot, type Slot } from '../../../shared/botched-rules';
import type { PlayerInfo } from '../../../shared/types';
import { lerpFrame } from './Robot';

/** Seconds of "3, 2, 1, GO" before the frames start. Matches COUNTDOWN in server/games/botched.ts. */
export const COUNTDOWN = 3;

type V3 = [number, number, number];
interface Cam { x: number; y: number; z: number; s: number; cx: number; cy: number }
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
const P = (c: Cam, X: number, Y: number, Z: number): [number, number] => [c.cx + (X - c.x + (Y - c.y) * KX) * c.s, c.cy - (Z - c.z + (Y - c.y) * KY) * c.s];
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
  fan: '#90e0ef', spikes: '#6a994e', scoop: '#e9c46a', magnet: '#e63946', treads: '#2b2b2b', spring: '#f4a261',
  nitro: '#7b2cbf', gyro: '#4cc9f0', forcefield: '#80ffdb',
  riserBlocks: '#bc6c25', waterJet: '#0077b6', flywheel: '#dee2e6',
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
  const z0 = 0.28 + lift, top = (base === 'lowrider' ? 0.62 : base === 'tower' ? 1.15 : base === 'dome' ? 0.85 : base === 'skiff' ? 0.72 : 0.8) + lift;
  const hw = base === 'lowrider' ? 0.65 : base === 'tower' ? 0.45 : 0.55, hl = base === 'lowrider' ? 1.12 : base === 'tower' ? 0.8 : base === 'skiff' ? 1.2 : 1;
  const polys: Poly[] = [];
  if (treads) for (const y of [-0.64, 0.64]) polys.push(box(-0.62 - wr, 0.62 + wr, y - 0.13, y + 0.13, 0, wr * 2, '#2b2b2b'));
  else for (const x of [-0.62, 0.62]) for (const y of [-0.64, 0.64]) polys.push(wheel(x, y, wr, grippy ? 0.3 : 0.2, grippy ? '#3a2e1f' : '#1d1d1f'));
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
  const slotBox: Record<Exclude<Slot, 'wheels'>, [number, number, number, number]> = {
    front: [hl - .04, hl + .36, z0 + .03, visorTop + .04],
    topFront: [.25, .75, top, top + .32],
    topRear: [-.75, -.25, top, top + .32],
    rear: [-hl - .36, -hl + .04, z0 + .05, visorTop + .04],
    under: [-0.35, 0.35, z0 - 0.14, z0],
  };
  for (const slot of ['front', 'topFront', 'topRear', 'rear', 'under'] as const) {
    const part = r[slot];
    if (!part) continue;
    const [x0, x1, za, zb] = slotBox[slot];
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
      polys.push(box(x0 + 0.1, x1 - 0.1, -0.06, 0.06, slot === 'under' ? za : top, slot === 'under' ? zb : top + 0.3, '#666'));
      const zw = slot === 'under' ? z0 - 0.05 : top + 0.3;
      for (const side of [-1, 1]) {
        const [inner, outer] = side < 0 ? [-1.35, -.02] : [.02, 1.35];
        polys.push(box(x0 - .1, x1 + .1, inner, outer, zw, zw + .06, c, { wing: true }));
        polys.push(box(x0 - .11, x0 - .04, inner, outer, zw + .006, zw + .068, shade(c, .72), { wing: true }));
      }
    } else if (part === 'floats') {
      if (slot.startsWith('top')) for (const y of [-.34, .34]) polys.push(tube(x0 - .11, x1 + .11, y, za + .15, .14, c));
      else for (const y of [-.76, .76]) {
        polys.push(box(-.53, .53, Math.min(0, y), Math.max(0, y), z0, z0 + .08, cap));
        polys.push(tube(-.92, .92, y, z0 + .06, .18, c));
      }
    } else if (part === 'wedge' || part === 'scoop') {
      const dir = slot === 'front' ? 1 : -1;
      const root = dir * (hl - .05), lip = root + dir * .61;
      const floor = .075 + lift;
      polys.push(plate(part === 'scoop' ? [[root, za + .27], [lip - dir * .18, floor + .03], [lip, floor + .07], [lip, floor], [root, za + .17]] :
        [[root, floor], [lip, floor], [root, za + .29]], -.55, .55, c));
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
  if (r.wheels === 'suspension' || r.under === 'suspension') for (const x of [-0.62, 0.62]) polys.push(box(x - 0.05, x + 0.05, -0.5, -0.4, wr, z0, '#ffb703'));
  const b = { polys, top: top + 0.1, booster, waterJet };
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
function surface(kind: Kind, x: number, legs?: Leg[]): string {
  if (legs) { const g = legAt(legs, Math.max(0, x)); return g.kind === 'kicker' ? 'ramp' : g.kind === 'ramp' && kind === 'pass' ? 'snow' : x < 0 ? 'flat' : g.kind; }
  if (kind === 'water') return x < POND.dock ? 'dock' : x < POND.far ? 'water' : 'grass';
  if (kind === 'obstacle') { const s = COURSE.find((g) => x >= g.from && x < g.to); return s ? s.kind : 'flat'; }
  if (kind === 'jump') return x > JUMP.runway ? 'sand' : 'flat';
  if (kind === 'hill') return 'dirt';
  if (kind === 'ice') return 'ice';
  if (kind === 'mud') return 'mud';
  return 'flat';
}
const SURF: Record<string, [string, string]> = {
  flat: ['#4a4e69', '#555a78'], rough: ['#7f6a55', '#8c7660'], log: ['#7f6a55', '#8c7660'], ramp: ['#9a8c98', '#a99ba6'], gravel: ['#a8a29e', '#b5afab'],
  water: ['#2a9df4', '#3aa9f8'], dock: ['#a47148', '#b07d52'], grass: ['#6a994e', '#73a456'], sand: ['#e9c46a', '#efcc78'], dirt: ['#9c6644', '#a86f4b'],
  ice: ['#cfe8f5', '#e2f2fa'], mud: ['#5a3d24', '#654429'], snow: ['#eef4f8', '#f8fbfd'],
};

interface Msg { text: string; at: number; color?: string }

// ---------- the component ----------
export function Stadium({ sim, robots, players }: { sim: any; robots: Robot[]; players: (PlayerInfo | undefined)[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ sim, robots, players });
  live.current = { sim, robots, players };
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const t0 = performance.now();
    let raf = 0, last = t0;
    const kind = live.current.sim.event as Kind;
    const n = live.current.robots.length;
    const arena = ARENA_EVENTS.includes(kind);
    const brawl = BRAWL_EVENTS.includes(kind);
    const legs: Leg[] | undefined = live.current.sim.extra.legs;
    const spans = waterSpans(kind, legs);
    const wet = (x: number) => spans.some(([a, b]) => x >= a && x < b);
    const icy = (x: number) => kind === 'ice' || kind === 'icesumo' || (!!legs && legAt(legs, Math.max(0, x)).kind === 'ice');
    /** When each robot started spinning out on the ice (for the spin animation). */
    const spinAt: number[] = [];
    const wingOpen: number[] = [];
    const tug = kind === 'tug';
    let tugRound = -1, tugBanner = 0;
    const tugDone = new Set<string>();
    const LANE = n > 10 ? 2 : n > 8 ? 2.3 : 2.7;
    const TW = n * LANE + 1.4;
    const laneY = (i: number) => 1.4 + i * LANE;
    const len: number = live.current.sim.extra.length ?? 100;
    const ground = groundFn(kind, len, legs);
    const cam: Cam = { x: 0, y: arena ? 0 : TW / 2, z: 0, s: 22, cx: VW / 2, cy: VH * 0.56 };
    const parts: Part[] = [];
    const msgs: Msg[] = [];
    const prev: { st: number; x: number; y: number; z: number; hp: number }[] = [];
    const flags = new Set<string>();
    let leader = -1, leaderSince = 0, finishers = 0;
    const say = (text: string, el: number, color?: string) => { msgs.push({ text, at: el, color }); if (msgs.length > 4) msgs.shift(); };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = cv.clientWidth || VW;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(((w * VH) / VW) * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    const tick = (now: number) => {
      const { sim: S, robots: R, players: PL } = live.current;
      const dtR = Math.min(0.1, (now - last) / 1000);
      last = now;
      const el = (now - t0) / 1000;
      const simT = Math.max(0, el - COUNTDOWN) * S.speed;
      const k = Math.min(S.frames.length - 1, simT / S.dt);
      const ended = k >= S.frames.length - 1;
      const name = (i: number) => PL[i]?.name ?? 'Robot';
      const col = (i: number) => PL[i]?.color ?? '#888';
      const fr = R.map((_, i) => lerpFrame(S.frames, k, i));

      ctx.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0);

      // poses
      const fi = Math.floor(k);
      const rd: number = tug ? S.extra.roundAt[fi] ?? 0 : 0;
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
          const dist = Math.hypot(x, y), Rr = S.extra.radius;
          const fall = st === ST.out && dist > Rr ? -Math.min(6, (dist - Rr) * 3) : st === ST.stuck && dist > Rr ? -0.45 : 0;
          return { pose: { x, y, z: fall, yaw: rot, pitch: 0, flip: st === ST.flipped, sc: 1.25 }, st, alpha: st === ST.out ? 0.35 : 1, hp };
        }
        const z = kind === 'drag' ? 0 : y;
        const flip = st === ST.flipped || (kind === 'drag' && st === ST.out);
        const pitch = kind === 'hill' || kind === 'jump' || legs ? (flip ? 0 : rot) : kind === 'obstacle' && x >= 31 && x < 46 ? 0.35 : 0;
        // Spinning out on ice: two and a half turns that slow down as the robot stops.
        let yaw = 0;
        if (st === ST.stuck && icy(x) && spinAt[i] != null) {
          const p = clamp((el - spinAt[i]) / (1.5 / S.speed), 0, 1);
          yaw = Math.PI * 5 * (1 - (1 - p) * (1 - p));
        }
        return { pose: { x, y: laneY(i), z, yaw, pitch, flip, sc: 1.35 }, st, alpha: st === ST.sunk ? 0.3 : 1, hp };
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
            if (st === ST.stuck) {
              const here = legs ? legAt(legs, Math.max(0, x)).kind : kind;
              if (icy(x) && !arena) {
                spinAt[i] = el;
                emit(parts, 24, [x, py, pz + 0.2], { colors: ['#ffffff', '#dff1fb', '#bfe3f5'], spread: 4, up: 2, life: 0.9, size: 0.2, g: 3 });
              }
              say(kind === 'moat' ? `${name(i)} is in the moat!` : kind === 'hill' ? `${name(i)} has run out of puff.` : icy(x) ? `${name(i)} spins out!` : here === 'mud' ? `${name(i)} is stuck in the mud!` : wet(x) ? `${name(i)} belly-flops!` : `${name(i)} is stuck on a log!`, el, col(i));
            }
            if (st === ST.sunk) { say(`${name(i)} has sunk!`, el, col(i)); }
            if (st === ST.out) { say(arena ? `${name(i)} is out!` : `${name(i)} has come to a stop.`, el, col(i)); emit(parts, 30, [x, py, pz + 0.5], { colors: ['#ffd166', '#ef476f', '#fff'], spread: 3, up: 4, life: 0.8, size: 0.18 }); }
            if (st === ST.air && !flags.has(`a${i}`)) { flags.add(`a${i}`); say(`${name(i)} takes off!`, el, col(i)); }
            if (st === ST.done) {
              finishers++;
              if (kind === 'jump') say(`${name(i)} lands at ${Math.max(0, x - JUMP.runway).toFixed(1)} m!`, el, col(i));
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
      if (!arena && !tug && kind !== 'jump' && el > COUNTDOWN + 1.5 && !ended) {
        let best = -1;
        fr.forEach((f, i) => { if (f[3] !== ST.sunk && (best < 0 || f[0] > fr[best][0] + 0.3)) best = i; });
        if (best >= 0 && best !== leader && fr[best][0] > 5) {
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
          const over = ended || (S.extra.roundAt[fi + 3] ?? rd + 1) !== rd;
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
        const afloat = poses.filter((p) => p.st !== ST.sunk);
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
      for (const p of parts) {
        p.life += dtR;
        p.vz -= p.g * dtR;
        p.x += p.vx * dtR; p.y += p.vy * dtR; p.z += p.vz * dtR;
      }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life > parts[i].max) parts.splice(i, 1);

      // ---- draw ----
      drawBackdrop(ctx, cam, kind);
      if (tug) drawTugField(ctx, cam, S.extra.rounds, rd, el, fr);
      else if (arena) drawArena(ctx, cam, S, el);
      else drawTrack(ctx, cam, kind, len, ground, TW, el, n, laneY, legs, spans);

      // shadows, then robots far to near
      const order = poses.map((p, i) => i).sort((a, b) => poses[b].pose.y - poses[a].pose.y || poses[a].pose.x - poses[b].pose.x);
      for (const i of order) {
        const { pose, st } = poses[i];
        if (st === ST.sunk) continue;
        const gz = arena ? (pose.z < 0 ? -99 : 0) : wet(pose.x) ? ground(pose.x) - 0.15 : kind === 'jump' ? (pose.x > JUMP.runway - JUMP.rampLen && pose.x < JUMP.runway ? (pose.x - (JUMP.runway - JUMP.rampLen)) * Math.tan(JUMP.angle) : 0) : ground(pose.x);
        if (gz > -50) shadow(ctx, cam, pose.x, pose.y, gz, pose.sc, clamp(0.35 - (pose.z - gz) * 0.03, 0.08, 0.35));
      }
      if (tug && round) round.pairs.forEach(([a, b]: [number, number]) => drawRope(ctx, cam, poses[a].pose, poses[b].pose, el));
      const tags: { i: number; x: number; y: number }[] = [];
      for (const i of order) {
        const { pose, st, alpha, hp } = poses[i];
        const inPond = wet(pose.x) && st !== ST.air;
        const deployed = st === ST.air ? 1 : .25;
        wingOpen[i] = (wingOpen[i] ?? .25) + (deployed - (wingOpen[i] ?? .25)) * Math.min(1, dtR * 14);
        if (inPond) {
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
      // particles
      for (const p of parts) {
        const [x, y] = P(cam, p.x, p.y, p.z);
        const a = 1 - p.life / p.max;
        ctx.globalAlpha = clamp(a, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, p.size * cam.s * (p.g < 0 ? 1 + p.life : 1)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!arena && !tug) drawNearProps(ctx, cam, kind, len, TW, ground, wet);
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
        const va = fr[a][3] === ST.sunk ? -1e3 + fr[a][0] : fr[a][0], vb = fr[b][3] === ST.sunk ? -1e3 + fr[b][0] : fr[b][0];
        return vb - va;
      });
      const rowH = n > 10 ? 17 : n > 8 ? 19 : 23;
      const bw = 196, bx = VW - bw - 10, by = 10;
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
        ctx.fillText(name(i).slice(0, 14), bx + 46, y, bw - 100);
        const marker = tug ? (tugWins[i] ? `${tugWins[i]} WIN${tugWins[i] > 1 ? 'S' : ''}` : '') :
          st === ST.done ? 'FINISH' : st === ST.sunk ? 'SUNK' : st === ST.out ? 'OUT' : st === ST.flipped ? 'FLIPPED' :
          st === ST.boost ? 'BOOST' : st === ST.stuck ? 'STUCK' : st === ST.air ? 'AIR' : '';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f9c884';
        ctx.font = '700 9px system-ui, sans-serif';
        ctx.fillText(marker, bx + bw - 8, y);
      });
      // progress strip
      if (!arena && !tug && kind !== 'jump') {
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
          ctx.arc(px0 + clamp(f[0] / L, 0, 1) * (px1 - px0), py + ((i % 3) - 1) * 3, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.stroke();
        });
      }
      // commentary
      const shown = msgs.filter((m) => el - m.at < 4.5).slice(-3);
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
        const txt = `Round ${rd + 1} of ${S.extra.rounds.length}`;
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
      if (ended && el > COUNTDOWN + 1) {
        ctx.font = '900 44px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#1b1b2f';
        const t = tug ? 'Final pull!' : arena ? 'Final whistle!' : kind === 'jump' ? 'All landed!' : 'Finished!';
        ctx.strokeText(t, VW / 2 - 100, 60);
        ctx.fillStyle = '#ffd166';
        ctx.fillText(t, VW / 2 - 100, 60);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} className="bt-canvas" role="img" aria-label="Event playback" />;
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
      for (let x = Math.floor(x0 / 0.9) * 0.9; x < x1; x += 0.9) {
        const h = hash(Math.round(x / 0.9) * 13 + row * 7);
        if (h < 0.18) continue;
        const bob = Math.abs(Math.sin(el * (5 + h * 4) + h * 30)) * 0.35 * (0.4 + h);
        const [px, py] = P(cam, x + h * 0.4, y - 0.8, z + 1.1 + 0.55 + bob);
        const r = Math.max(1.5, 0.32 * cam.s);
        ctx.fillStyle = CROWD[Math.floor(h * 97) % CROWD.length];
        ctx.fillRect(px - r * 0.8, py, r * 1.6, r * 1.6);
        ctx.fillStyle = '#f1c27d';
        ctx.beginPath(); ctx.arc(px, py - r * 0.3, r * 0.65, 0, Math.PI * 2); ctx.fill();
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
    quad(ctx, cam, [[xa, 0, za], [xb, 0, zb], [xb, TW, zb], [xa, TW, za]], c);
    // near face: shows height (ramps, plateau, hill)
    quad(ctx, cam, [[xa, 0, za], [xb, 0, zb], [xb, 0, Math.min(zb, 0) - 0.8], [xa, 0, Math.min(za, 0) - 0.8]], kind === 'water' && kindHere === 'dock' ? '#6f4518' : '#5c4033');
    if (kindHere === 'rough') for (let j = 0; j < 6; j++) {
      const rx = xa + hash(x * 7 + j) * step, ry = hash(x * 11 + j) * TW, rs = 0.15 + hash(x + j * 3) * 0.3;
      quad(ctx, cam, [[rx, ry, za + 0.01], [rx + rs, ry, za + 0.01], [rx + rs, ry, za + rs], [rx, ry, za + rs]], '#6b5a4a');
      quad(ctx, cam, [[rx, ry, za + rs], [rx + rs, ry, za + rs], [rx + rs, ry + rs, za + rs], [rx, ry + rs, za + rs]], '#9c8672');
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
  {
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
    const z = ground(x) + 0.02;
    for (let j = 0; j < Math.ceil(TW / 0.7); j++) for (let r = 0; r < 2; r++)
      quad(ctx, cam, [[x + r * 0.7, j * 0.7, z], [x + (r + 1) * 0.7, j * 0.7, z], [x + (r + 1) * 0.7, Math.min(TW, (j + 1) * 0.7), z], [x + r * 0.7, Math.min(TW, (j + 1) * 0.7), z]], (j + r) % 2 ? '#111' : '#fff');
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
  // obstacle props
  if (kind === 'obstacle') for (const s of COURSE) if (s.kind === 'log' && s.from > x0 && s.from < x1) {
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

function drawArena(ctx: CanvasRenderingContext2D, cam: Cam, S: any, el: number) {
  const R = S.extra.radius;
  const m = 48;
  const ring = (r: number, z: number): V3[] => [...Array(m).keys()].map((i) => [Math.cos((i / m) * Math.PI * 2) * r, Math.sin((i / m) * Math.PI * 2) * r, z]);
  // The audience sits in stepped stands behind the arena.
  for (let row = 3; row >= 0; row--) {
    const r = R + 4 + row * 1.6, z = row * 1.2 + .15;
    const front = ring(r - .85, z), back = ring(r + .93, z), riser = ring(r - .85, z - 1.2);
    for (let i = 0; i < m / 2; i++) {
      quad(ctx, cam, [back[i], back[i + 1], front[i + 1], front[i]], row % 2 ? '#5a7279' : '#688187');
      quad(ctx, cam, [front[i], front[i + 1], riser[i + 1], riser[i]], '#354f58');
    }
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      if (Math.sin(a) < 0) continue;
      const h = hash(i * 7 + row);
      if (h < 0.15) continue;
      const bob = Math.abs(Math.sin(el * (5 + h * 4) + h * 30)) * .13;
      const [px, py] = P(cam, Math.cos(a) * r, Math.sin(a) * r, z + 0.6 + bob);
      const s = Math.max(1.5, 0.3 * cam.s);
      ctx.fillStyle = CROWD[Math.floor(h * 97) % CROWD.length];
      ctx.fillRect(px - s * 0.8, py, s * 1.6, s * 1.8);
      ctx.fillStyle = '#f1c27d';
      ctx.beginPath(); ctx.arc(px, py - s * 0.3, s * 0.65, 0, Math.PI * 2); ctx.fill();
    }
  }
  const ev: Kind = S.event;
  // moat: water all around the platform
  if (ev === 'moat') {
    const outer = ring(R + 3.6, -0.5), edge = ring(R, -0.5);
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; quad(ctx, cam, [outer[i], outer[j], edge[j], edge[i]], i % 2 ? '#2a9df4' : '#2f95e6'); }
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2;
    for (let j = 0; j < 24; j++) {
      const a = hash(j) * Math.PI * 2 + el * 0.15, r = R + 0.6 + hash(j + 9) * 2.6;
      const [px, py] = P(cam, Math.cos(a) * r, Math.sin(a) * r, -0.5);
      ctx.beginPath(); ctx.arc(px, py, Math.max(2, cam.s * 0.25), Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
  }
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
    quad(ctx, cam, [top[i], top[j], inner[j], inner[i]], i % 2 ? '#ffd166' : '#1b1b2f');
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
    cv.width = w * dpr;
    cv.height = h * dpr;
    const t0 = performance.now() + Math.random() * 4000;
    let raf = 0;
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cam: Cam = { x: 0, y: 0, z: 0.69, s: w / 4.45, cx: w / 2, cy: h * 0.62 };
      shadow(ctx, cam, 0, 0, 0, 1.25, 0.3);
      drawRobot(ctx, cam, live.current.robot, live.current.color, { x: 0, y: 0, z: 0, yaw: -0.5 + Math.sin(t * 0.8) * 0.6, pitch: 0, flip: false, sc: 1 }, 1, false, t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [size]);
  return <canvas ref={ref} style={{ width: size, height: Math.round(size * 0.72) }} className="bt-pic3d" />;
}
