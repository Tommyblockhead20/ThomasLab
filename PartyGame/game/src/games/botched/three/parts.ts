// A 3D model for every Botched part, and how it moves.
import * as T from 'three';
import { ST, type PartId, type Slot } from '../../../../shared/botched-rules';
import { Build, PI, sign, type Look, type V } from './build';

/** What a robot is doing this frame. Speeds in metres a second. */
export interface Doing {
  dt: number;
  t: number;
  /** Along its own nose. */
  speed: number;
  accel: number;
  st: number;
  air: boolean;
  wet: boolean;
  /** 0 to 1. */
  health: number;
  /** Seconds since its hammer last fell, its spike shooter fired, its mini-bot zapped, and it was last hit. */
  swing: number;
  shot: number;
  zap: number;
  hit: number;
  /** How much wind a sail is catching, 0 to 1. */
  wind: number;
  /** Which way it is turning, in radians a second. */
  turn: number;
  /** Straining against a rope or a hill, 0 to 1. */
  strain: number;
}
export type Anim = (d: Doing) => void;
export interface PartKit {
  b: Build;
  g: T.Group;
  mats: Record<Look, T.Material>;
  anim: Anim[];
  color: string;
  slot: Slot;
  top: boolean;
  /** A moving piece of the part: its own group, filled by `f`. */
  piece: (at: V, f: (b: Build) => void) => T.Group;
}
export type WheelPart = 'bigWheels' | 'grippy' | 'treads' | 'pontoons';

export const DARK = '#2b323a', STEEL = '#a9b4bd', GOLD = '#ffc83d';
const BONE = '#eef2f5';

/** A rocket: casing, nozzle and a flame that lights up when boosting. Points along +x. */
function rocket(k: PartKit, casing: string, trim: string, flame: string, size: number) {
  const { b } = k;
  b.cyl(casing, [0.16, 0.02, 0], 0.15 * size, 0.17 * size, 0.42, 'x', 'metal');
  for (const x of [0.02, 0.24]) b.ring(trim, [x, 0.02, 0], 0.165 * size, 0.022, [0, PI / 2, 0], 'metal');
  b.cyl('#4a5058', [0.42, 0.02, 0], 0.09 * size, 0.18 * size, 0.14, 'x', 'metal');
  b.cyl('#15181b', [0.492, 0.02, 0], 0.15 * size, 0.15 * size, 0.004, 'x');
  for (const s of [-1, 1]) b.plate(trim, [0.1, 0.02, s * 0.16 * size], [[-0.14, 0], [0.12, 0], [0.18, 0.16], [0.04, 0.12]], 0.03, [(s * PI) / 2, 0, 0], 'paint', 0.005);
  const fire = k.piece([0.5, 0.02, 0], (f) => f.cone(flame, [0.46, 0, 0], 0.15 * size, 0.95, [0, 0, -PI / 2], 'glow').cone('#fff7d6', [0.3, 0, 0], 0.09 * size, 0.62, [0, 0, -PI / 2], 'glow'));
  k.anim.push((d) => {
    fire.visible = d.st === ST.boost;
    fire.scale.set(1.2 + Math.sin(d.t * 57) * 0.2 + Math.sin(d.t * 91) * 0.12, 0.95 + Math.sin(d.t * 73) * 0.14, 0.95 + Math.cos(d.t * 67) * 0.14);
  });
}
function blades(b: Build, count: number, r: number, c: string, width: number) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * PI * 2;
    b.box(c, [0, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55], [0.02, r * 0.86, width], 0.008, [a, 0.5, 0]);
  }
}
const goldFace = new T.MeshStandardMaterial({ color: '#d9a92e', roughness: 0.4, metalness: 0.5 });
let ad: T.Material | null = null, crate: T.Material | null = null;
const adArt = () => (ad ??= new T.MeshStandardMaterial({ map: sign('BUY BOLTS!', { w: 256, h: 112, ink: '#0b6e54', paper: '#ffd166', font: '900 44px system-ui, sans-serif' }), roughness: 0.6 }));
const crateArt = () => (crate ??= new T.MeshStandardMaterial({ map: sign('?', { w: 128, h: 128, ink: '#ffe066', paper: '#8e6fc4', font: '900 110px system-ui, sans-serif' }), roughness: 0.5 }));

/**
 * Built around the mount. Front and rear: +x points away from the robot. Top: +y is up, and +x towards the back for things that
 * push. Underneath: +y is still up, so parts hang into negative y.
 */
export const PARTS3D: Record<Exclude<PartId, WheelPart>, (k: PartKit) => void> = {
  motor(k) {
    const y = k.slot === 'under' ? -0.09 : k.top ? 0.17 : 0;
    k.b.box('#5b6673', [0.12, y, 0], [0.38, 0.26, 0.44], 0.05, undefined, 'metal');
    for (let i = 0; i < 4; i++) k.b.box('#3e4750', [-0.02 + i * 0.085, y + 0.145, 0], [0.035, 0.05, 0.38], 0.01, undefined, 'metal');
    for (const s of [-1, 1]) k.b.rod('#c9783a', [0.12, y + 0.05, s * 0.26], 0.035, 0.045, 0.36, [0, 0, -1.2], 'metal');
    const fan = k.piece([0.33, y, 0], (f) => { f.cyl('#e63946', [0, 0, 0], 0.12, 0.12, 0.03, 'x'); blades(f, 5, 0.13, '#ffd0d3', 0.05); f.ball('#ffffff', [0.02, 0, 0], 0.03); });
    k.anim.push((d) => { fan.rotation.x += d.dt * (6 + Math.abs(d.speed) * 5); k.g.rotation.z = Math.sin(d.t * 60) * 0.008 * (1 + d.strain); });
  },
  battery(k) {
    const y = k.slot === 'under' ? -0.09 : k.top ? 0.15 : 0;
    k.b.box('#20303a', [0.12, y, 0], [0.34, 0.26, 0.5], 0.04);
    for (const z of [-0.15, 0, 0.15]) k.b.cyl('#2a9d8f', [0.12, y + 0.06, z], 0.065, 0.065, 0.24, 'y', 'metal').cyl(GOLD, [0.12, y + 0.2, z], 0.03, 0.03, 0.05, 'y', 'metal');
    const bar = k.piece([0.296, y - 0.05, -0.18], (f) => f.box('#7dff9a', [0, 0, 0.18], [0.02, 0.06, 0.36], 0.004, undefined, 'glow'));
    k.anim.push((d) => (bar.scale.z = 0.75 + Math.sin(d.t * 3) * 0.25));
  },
  armor(k) {
    const c = '#b7c2cc';
    if (!k.top && k.slot !== 'under') {
      k.b.box(c, [0.1, 0, 0], [0.13, 0.5, 1.2], 0.05, [0, 0, 0.1], 'metal').box('#8b98a4', [0.17, 0, 0], [0.05, 0.16, 1.02], 0.02, [0, 0, 0.1], 'metal');
      for (const z of [-0.5, 0.5]) for (const y of [-0.17, 0.17]) k.b.ball(BONE, [0.175, y, z], 0.035, 'metal');
    } else {
      const y = k.top ? 0.08 : -0.08;
      k.b.box(c, [0, y, 0], [0.74, 0.11, 1.12], 0.04, undefined, 'metal');
      for (const z of [-0.46, 0.46]) for (const x of [-0.28, 0.28]) k.b.ball(BONE, [x, y + (k.top ? 0.06 : -0.05), z], 0.035, 'metal');
    }
  },
  counterweight(k) {
    const y = k.slot === 'under' ? -0.1 : 0;
    k.b.box('#2f3640', [0.14, y, 0], [0.34, 0.32, 0.74], 0.03, undefined, 'metal').ring(STEEL, [0.14, y + 0.2, 0], 0.07, 0.018, undefined, 'metal');
    for (let i = 0; i < 4; i++) k.b.box(GOLD, [0.316, y, -0.26 + i * 0.175], [0.012, 0.34, 0.06], 0.004, [0.5, 0, 0]);
  },
  hammer(k) {
    const y = k.top ? 0.1 : 0.12;
    k.b.cyl('#3f4a55', [0, y - 0.04, 0], 0.17, 0.14, 0.14, 'y', 'metal');
    const arm = k.piece([0, y + 0.03, 0], (f) => {
      f.cyl('#8a5a36', [0, 0.3, 0], 0.045, 0.04, 0.58).cyl('#596573', [0.02, 0.6, 0], 0.13, 0.13, 0.44, 'x', 'metal');
      for (const x of [-0.21, 0.25]) f.cyl('#dfe5ea', [x, 0.6, 0], 0.145, 0.145, 0.05, 'x', 'metal');
    });
    // Winds up, slams down over the nose, and swings back.
    k.anim.push((d) => {
      const s = d.swing;
      arm.rotation.z = -(s < 0.12 ? -0.5 + (s / 0.12) * 2 : s < 0.5 ? 1.5 - ((s - 0.12) / 0.38) * 1.5 : -0.12 + Math.sin(d.t * 2) * 0.05);
    });
  },
  wedge(k) {
    k.b.plate(k.slot === 'front' ? '#c9d3db' : '#b4bfc8', [-0.02, -0.4, 0], [[0, 0.03], [0.66, 0], [0.66, 0.03], [0, 0.44]], 1.16, undefined, 'metal', 0.015);
    for (const z of [-0.4, -0.13, 0.13, 0.4]) k.b.box(GOLD, [0.34, -0.165, z], [0.34, 0.02, 0.09], 0.004, [0, 0, -0.56]);
  },
  suspension(k) {
    const springs: T.Group[] = [];
    for (const x of [-0.45, 0.45]) for (const z of [-0.42, 0.42]) springs.push(k.piece([x, -0.2, z], (f) => f.coil('#ffb703', [0, 0, 0], 0.075, 0.26, 4, 0.02).cyl('#dfe5ea', [0, 0.13, 0], 0.03, 0.03, 0.28, 'y', 'metal')));
    k.b.box(DARK, [0, -0.03, 0], [1.1, 0.05, 0.12], 0.02, undefined, 'metal').box(DARK, [0, -0.03, 0], [0.12, 0.05, 0.96], 0.02, undefined, 'metal');
    k.anim.push((d) => springs.forEach((s, i) => (s.scale.y = 1 + Math.sin(d.t * 13 + i * 1.7) * Math.min(0.3, Math.abs(d.speed) * 0.025) + (d.air ? 0.25 : 0))));
  },
  wings(k) {
    k.b.cyl(DARK, [0, 0.12, 0], 0.05, 0.04, 0.24, 'y', 'metal');
    const sides = [-1, 1].map((s) => k.piece([0, 0.24, s * 0.04], (f) => f
      .plate('#f4f7fb', [0, 0, s * 0.02], [[-0.26, 0], [0.24, 0], [0.1, 1.25], [-0.3, 1.18]], 0.04, [(s * PI) / 2, 0, 0], 'paint', 0.012)
      .plate(k.color, [0, 0, s * 0.9], [[-0.275, 0], [0.135, 0], [0.1, 0.35], [-0.3, 0.28]], 0.055, [(s * PI) / 2, 0, 0], 'paint', 0.01)));
    let open = 0;
    k.anim.push((d) => {
      open += ((d.air ? 1 : 0) - open) * Math.min(1, d.dt * 9);
      sides.forEach((g, i) => (g.rotation.x = (i ? -1 : 1) * ((1 - open) * 1.05 + 0.08 + Math.sin(d.t * (d.air ? 14 : 3)) * (d.air ? 0.16 : 0.03))));
    });
  },
  floats(k) {
    const tube = (x: number, y: number, z: number, r: number, l: number, axis: 'x' | 'z') => {
      k.b.cyl('#ffd60a', [x, y, z], r, r, l, axis);
      for (const s of [-0.5, 0.5]) k.b.ball('#ff8c42', axis === 'x' ? [x + s * l, y, z] : [x, y, z + s * l], r);
    };
    if (k.top) for (const z of [-0.3, 0.3]) tube(0, 0.16, z, 0.15, 0.66, 'x');
    else if (k.slot === 'under') for (const z of [-0.84, 0.84]) { tube(0, 0.02, z, 0.18, 1.5, 'x'); k.b.box(DARK, [0, 0.08, z / 2], [0.5, 0.05, 0.8], 0.02); }
    else tube(0.2, -0.05, 0, 0.17, 1.1, 'z');
  },
  spikes(k) {
    if (k.top) {
      k.b.box('#4a5a3c', [0, 0.04, 0], [0.5, 0.08, 0.7], 0.03, undefined, 'metal');
      for (const z of [-0.24, 0, 0.24]) for (const x of [-0.13, 0.13]) k.b.cone('#dfe8d2', [x, 0.24, z], 0.075, 0.34, undefined, 'metal', 10);
    } else {
      const y0 = k.slot === 'under' ? -0.1 : 0;
      k.b.box('#4a5a3c', [0.05, y0, 0], [0.1, 0.34, 1.04], 0.03, undefined, 'metal');
      for (const z of [-0.4, -0.13, 0.13, 0.4]) for (const y of [-0.08, 0.1]) k.b.cone('#dfe8d2', [0.27, y0 + y, z], 0.07, 0.38, [0, 0, -PI / 2], 'metal', 10);
    }
  },
  riserBlocks(k) {
    for (const x of [-0.62, 0.62]) for (const z of [-0.42, 0.42]) k.b.box('#bc6c25', [x, -0.02, z], [0.2, 0.2, 0.16], 0.03).box('#dda15e', [x, 0.05, z], [0.21, 0.03, 0.17], 0.01);
    k.b.box('#7f4a1a', [0, 0.02, 0], [1.2, 0.05, 0.1], 0.02);
  },
  plow(k) {
    k.b.plate('#f4a261', [0.04, 0, 0], [[0.02, 0.3], [0.1, 0.3], [0.05, 0.05], [0.16, -0.2], [0.42, -0.36], [0.34, -0.38], [0.08, -0.26], [-0.02, 0.02]], 1.4, undefined, 'paint', 0.012);
    for (const z of [-0.6, -0.2, 0.2, 0.6]) k.b.box('#33383d', [0.4, -0.355, z], [0.12, 0.03, 0.2], 0.01, undefined, 'metal');
    for (const z of [-0.3, 0.3]) k.b.box(DARK, [0, 0, z], [0.2, 0.1, 0.08], 0.02, undefined, 'metal');
  },
  springLegs(k) {
    const legs = [-0.5, 0.5].flatMap((x) => [-0.3, 0.3].map((z) => k.piece([x, -0.26, z], (f) => f.coil('#c77dff', [0, 0.03, 0], 0.09, 0.26, 3, 0.026).cyl('#5a3a78', [0, 0.015, 0], 0.12, 0.12, 0.035))));
    k.anim.push((d) => legs.forEach((g) => { const l = d.air ? 1.5 : 1 + Math.abs(Math.sin(d.t * 9)) * Math.min(0.25, Math.abs(d.speed) * 0.02); g.scale.y = l; g.position.y = -0.26 - (l - 1) * 0.26; }));
  },
  bumper(k) {
    for (const y of [-0.16, 0.02, 0.2]) k.b.cyl('#e76f51', [0.26, y, 0], 0.04, 0.04, 1.24, 'z');
    for (const z of [-0.6, -0.2, 0.2, 0.6]) k.b.cyl('#ff9f7d', [0.26, 0.02, z], 0.035, 0.035, 0.46);
    for (const z of [-0.42, 0.42]) k.b.cyl(STEEL, [0.12, 0.02, z], 0.03, 0.03, 0.28, 'x', 'metal');
    k.anim.push((d) => (k.g.scale.x = d.hit < 0.25 ? 0.7 + d.hit * 1.2 : 1));
  },
  booster(k) { rocket(k, '#d8dee5', '#e63946', '#ff9f1c', 1); },
  nitro(k) { rocket(k, '#7b2cbf', '#e0aaff', '#7ee7ff', 1.15); },
  waterJet(k) {
    k.b.box('#0077b6', [0.12, 0, 0], [0.28, 0.26, 0.5], 0.05);
    const spray = [-0.14, 0.14].map((z) => { k.b.cyl(STEEL, [0.32, -0.02, z], 0.08, 0.11, 0.18, 'x', 'metal'); return k.piece([0.4, -0.02, z], (f) => f.cyl('#d9f6ff', [0.4, 0, 0], 0.07, 0.2, 0.8, 'x', 'glass')); });
    k.anim.push((d) => spray.forEach((s, i) => { s.visible = d.wet && d.st !== ST.stuck && d.st !== ST.sunk; s.scale.x = 0.9 + Math.sin(d.t * 40 + i * 2) * 0.2; }));
  },
  fan(k) {
    const y = k.top ? 0.3 : 0.05;
    k.b.ring('#0b7285', [0.18, y, 0], 0.27, 0.035, [0, PI / 2, 0], 'metal').box('#3c4a52', [0.08, y - 0.24, 0], [0.2, 0.12, 0.2], 0.03).cyl(DARK, [0.1, y, 0], 0.07, 0.07, 0.14, 'x', 'metal');
    for (let i = 0; i < 4; i++) k.b.rod('#6fb9c6', [0.24, y, 0], 0.01, 0.01, 0.54, [(i * PI) / 4, 0, 0], 'metal');
    const f = k.piece([0.18, y, 0], (p) => { blades(p, 6, 0.24, '#90e0ef', 0.11); p.ball('#ffffff', [0, 0, 0], 0.05); });
    k.anim.push((d) => (f.rotation.x += d.dt * (10 + Math.abs(d.speed) * 4)));
  },
  magnet(k) {
    k.b.ring('#e63946', [0, -0.12, 0], 0.17, 0.062, undefined, 'paint', PI);
    for (const s of [-1, 1]) k.b.box('#e63946', [s * 0.17, -0.15, 0], [0.12, 0.08, 0.13], 0.02).box(BONE, [s * 0.17, -0.215, 0], [0.13, 0.07, 0.14], 0.02, undefined, 'metal');
  },
  rotor(k) {
    k.b.cyl('#6c757d', [0, 0.16, 0], 0.06, 0.04, 0.32, 'y', 'metal');
    const r = k.piece([0, 0.34, 0], (f) => { for (const a of [0, PI / 2]) f.box('#dfe5ea', [0, 0, 0], [1.7, 0.022, 0.12], 0.008, [0.08, a, 0]); f.ball('#ef476f', [0, 0.02, 0], 0.07); });
    let v = 3;
    k.anim.push((d) => { v += ((d.st === ST.out ? 0 : d.air || d.wet ? 34 : 9) - v) * Math.min(1, d.dt * 4); r.rotation.y += v * d.dt; });
  },
  solar(k) {
    k.b.cyl(DARK, [0, 0.1, 0], 0.04, 0.04, 0.2, 'y', 'metal');
    const p = k.piece([0, 0.24, 0], (f) => {
      f.box('#dfe5ea', [0, 0, 0], [0.66, 0.035, 0.98], 0.012, undefined, 'metal');
      for (let x = 0; x < 3; x++) for (let z = 0; z < 4; z++) f.box((x + z) % 2 ? '#1d4e9e' : '#2463c4', [-0.2 + x * 0.2, 0.022, -0.345 + z * 0.23], [0.18, 0.02, 0.21], 0.003, undefined, 'metal');
    });
    p.rotation.z = -0.28;
    k.anim.push((d) => (p.rotation.x = 0.16 + Math.sin(d.t * 0.8) * 0.06));
  },
  grappler(k) {
    k.b.box('#6b4f43', [0.1, 0.02, 0], [0.22, 0.26, 0.4], 0.04).cyl(STEEL, [0.12, 0.05, 0], 0.13, 0.13, 0.3, 'z', 'metal');
    const h = k.piece([0.24, 0.05, 0], (f) => {
      f.cyl('#c9b28f', [0.1, 0, 0], 0.018, 0.018, 0.22, 'x');
      for (const a of [0, (PI * 2) / 3, (PI * 4) / 3]) f.ring(BONE, [0.26, Math.cos(a) * 0.075, Math.sin(a) * 0.075], 0.085, 0.022, [a, 0, 0], 'metal', PI * 1.1);
    });
    k.anim.push((d) => (h.rotation.x = Math.sin(d.t * 1.6) * 0.3));
  },
  decoy(k) {
    const s = k.piece([k.top ? 0 : 0.12, k.top ? 0.05 : -0.05, 0], (f) => {
      f.cyl('#8d6e63', [0, 0.14, 0], 0.022, 0.022, 0.3).box('#ffafcc', [0, 0.4, 0], [0.05, 0.36, 0.46], 0.04);
      for (const q of [-1, 1]) { for (const e of [-0.11, 0.11]) f.ball('#2b2130', [q * 0.03, 0.45, e], [0.012, 0.045, 0.035]); f.ring('#2b2130', [q * 0.03, 0.34, 0], 0.08, 0.012, [0, PI / 2, PI], 'paint', PI); }
    });
    k.anim.push((d) => (s.rotation.x = Math.sin(d.t * 5) * 0.14));
  },
  ballast(k) {
    k.b.cyl('#3f474f', [0, -0.12, 0], 0.14, 0.14, 0.9, 'x', 'metal');
    for (const x of [-0.45, 0.45]) k.b.ball('#59636d', [x, -0.12, 0], 0.14, 'metal');
    for (const x of [-0.2, 0.2]) k.b.ring(GOLD, [x, -0.12, 0], 0.143, 0.012, [0, PI / 2, 0], 'metal');
  },
  overclock(k) {
    const flat = k.top || k.slot === 'under', y = k.slot === 'under' ? -0.06 : k.top ? 0.06 : 0;
    k.b.box('#0b6e54', flat ? [0, y, 0] : [0.05, 0, 0], flat ? [0.44, 0.06, 0.44] : [0.06, 0.32, 0.44], 0.015);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.b.box(GOLD, flat ? [-0.16 + i * 0.08, y, s * 0.24] : [0.05, s * 0.18, -0.16 + i * 0.08], flat ? [0.03, 0.03, 0.06] : [0.03, 0.06, 0.03], 0.004, undefined, 'metal');
    const core = k.piece(flat ? [0, y + 0.045, 0] : [0.09, 0, 0], (f) => f.box('#5dffd0', [0, 0, 0], flat ? [0.2, 0.03, 0.2] : [0.03, 0.18, 0.2], 0.01, undefined, 'glow'));
    k.anim.push((d) => core.scale.setScalar(0.85 + Math.abs(Math.sin(d.t * 6)) * 0.3));
  },
  minibot(k) {
    const y = k.top ? 0.05 : 0.1;
    k.b.cyl(DARK, [0.1, y, 0], 0.16, 0.18, 0.06, 'y', 'metal');
    const drone = k.piece([0.1, y + 0.75, 0], (f) => {
      f.ball('#ef476f', [0, 0, 0], [0.17, 0.13, 0.17]).cyl(GOLD, [0, 0.16, 0], 0.012, 0.012, 0.1).ball('#ffe066', [0, 0.23, 0], 0.035, 'glow');
      for (const z of [-0.06, 0.06]) f.ball('#eafcff', [-0.15, 0.02, z], 0.035, 'glow');
      for (const s of [-1, 1]) f.box('#ffffff', [0, 0.02, s * 0.23], [0.08, 0.02, 0.2], 0.008);
    });
    k.anim.push((d) => { drone.position.set(0.1 + Math.cos(d.t * 1.7) * 0.22, y + 0.72 + Math.sin(d.t * 3.1) * 0.08, Math.sin(d.t * 1.7) * 0.4); drone.scale.setScalar(d.zap < 0.2 ? 1.35 : 1); drone.visible = d.st !== ST.out; });
  },
  remote(k) {
    k.b.box('#6d55a3', [0, 0.1, 0], [0.34, 0.2, 0.36], 0.05).cyl(STEEL, [0, 0.32, 0], 0.018, 0.012, 0.3, 'y', 'metal');
    const dish = k.piece([0, 0.46, 0], (f) => f.dome('#e9e2ff', [0, 0, 0], [0.2, 0.09, 0.2]).ball('#ffe066', [0, -0.05, 0], 0.03, 'glow'));
    dish.rotation.z = PI * 0.62;
    k.anim.push((d) => (dish.rotation.y += d.dt * 1.6));
  },
  gyro(k) {
    const flat = k.top || k.slot === 'under', at: V = [flat ? 0 : 0.18, k.slot === 'under' ? -0.1 : k.top ? 0.2 : 0, 0];
    k.b.ball('#e0fbff', at, 0.07, 'metal');
    const rings = [0.2, 0.155, 0.115].map((r, i) => k.piece(at, (f) => f.ring(['#4cc9f0', '#ffd166', '#f1faee'][i], [0, 0, 0], r, 0.018, undefined, 'metal')));
    k.anim.push((d) => rings.forEach((g, i) => { g.rotation.x += d.dt * (5 - i * 1.2); g.rotation.y += d.dt * (2 + i * 2.1); }));
  },
  forcefield(k) {
    k.b.cyl('#2f5d57', [0, 0.05, 0], 0.18, 0.14, 0.1, 'y', 'metal').ball('#80ffdb', [0, 0.16, 0], 0.09, 'glow');
    const m = new T.MeshBasicMaterial({ color: '#80ffdb', transparent: true, opacity: 0.12, depthWrite: false, blending: T.AdditiveBlending });
    const bubble = new T.Mesh(new T.IcosahedronGeometry(1, 3), m);
    bubble.position.set(k.slot === 'topFront' ? -0.45 : 0.45, -0.35, 0);
    bubble.scale.set(1.75, 1.15, 1.2);
    k.g.add(bubble);
    k.anim.push((d) => { m.opacity = d.st === ST.out ? 0 : d.hit < 0.3 ? 0.6 - d.hit * 1.6 : 0.1 + Math.sin(d.t * 2.4) * 0.03; bubble.rotation.y += d.dt * 0.3; });
  },
  flywheel(k) {
    k.b.cyl(DARK, [0, -0.02, 0], 0.08, 0.08, 0.08, 'y', 'metal');
    const w = k.piece([0, -0.1, 0], (f) => { f.cyl('#dee2e6', [0, 0, 0], 0.42, 0.42, 0.08, 'y', 'metal', 28); for (let i = 0; i < 6; i++) f.cyl('#7c8790', [Math.cos((i * PI) / 3) * 0.27, 0, Math.sin((i * PI) / 3) * 0.27], 0.07, 0.07, 0.086, 'y', 'metal'); });
    k.anim.push((d) => (w.rotation.y += d.dt * (4 + Math.abs(d.speed) * 2.4)));
  },
  oil(k) {
    k.b.cyl('#343a40', [0.2, 0.04, 0], 0.19, 0.19, 0.62, 'z', 'metal').cyl('#6b7680', [0.24, -0.2, 0], 0.05, 0.09, 0.14, 'y', 'metal').ball('#0e0a14', [0.24, -0.29, 0], [0.05, 0.06, 0.05]);
    for (const z of [-0.2, 0.2]) k.b.ring(GOLD, [0.2, 0.04, z], 0.193, 0.016, undefined, 'metal');
  },
  spikeGun(k) {
    const gun = k.piece([0.05, 0.04, 0], (f) => {
      f.box('#db6567', [0.12, 0, 0], [0.3, 0.26, 0.46], 0.05).box('#7d2f3b', [0.08, 0.15, 0], [0.16, 0.08, 0.2], 0.02);
      for (const z of [-0.14, 0, 0.14]) f.cyl('#454d55', [0.36, 0, z], 0.055, 0.05, 0.24, 'x', 'metal').cone('#eef4f7', [0.52, 0, z], 0.022, 0.16, [0, 0, -PI / 2], 'metal', 8);
    });
    k.anim.push((d) => (gun.position.x = 0.05 - (d.shot < 0.25 ? 0.16 * (1 - d.shot / 0.25) : 0)));
  },
  balloon(k) {
    const b = k.piece([0, 0.02, 0], (f) => f.cyl('#f1f5f7', [0, 0.35, 0], 0.01, 0.01, 0.7).ball('#ff5d73', [0, 1.02, 0], [0.36, 0.42, 0.36]).cone('#e14a60', [0, 0.6, 0], 0.07, 0.08).ball('#ffd0d8', [-0.14, 1.17, 0.24], [0.07, 0.1, 0.05]));
    k.anim.push((d) => { b.rotation.z += (Math.max(0, Math.min(0.6, d.speed * 0.035)) + Math.sin(d.t * 1.9) * 0.07 - b.rotation.z) * Math.min(1, d.dt * 4); b.rotation.x = Math.sin(d.t * 1.4) * 0.08; });
  },
  sail(k) {
    k.b.cyl('#8b5e3c', [0, 0.58, 0], 0.035, 0.025, 1.16).box(DARK, [0, 0.04, 0], [0.26, 0.08, 0.26], 0.03).cyl('#8b5e3c', [0, 0.2, 0], 0.02, 0.02, 1.02, 'z').cyl('#8b5e3c', [0, 1.06, 0], 0.018, 0.018, 0.78, 'z');
    // A curved sheet, bellied out by the wind.
    const g = new T.PlaneGeometry(1, 0.86, 10, 6), p = g.attributes.position as T.BufferAttribute, flat = (p.array as Float32Array).slice();
    const ink = new Float32Array(p.count * 3), c = new T.Color();
    for (let i = 0; i < p.count; i++) c.set(Math.abs(flat[i * 3 + 1]) < 0.15 ? '#e07a5f' : '#fbf8ea').toArray(ink, i * 3);
    g.setAttribute('color', new T.BufferAttribute(ink, 3));
    const sheet = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.8 }));
    sheet.rotation.y = PI / 2;
    sheet.position.y = 0.63;
    sheet.castShadow = true;
    k.g.add(sheet);
    let full = 0.2;
    k.anim.push((d) => {
      full += (0.12 + d.wind * 0.42 + Math.sin(d.t * 5) * 0.02 - full) * Math.min(1, d.dt * 5);
      for (let i = 0; i < p.count; i++) {
        const x = flat[i * 3], y = flat[i * 3 + 1];
        p.setXYZ(i, x * (0.98 - (y + 0.43) * 0.22), y, (1 - 4 * x * x) * (1 - (y / 0.55) ** 2 * 0.6) * full + Math.sin(x * 9 + d.t * 12) * 0.012 * (0.3 + d.wind));
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    });
  },
  repair(k) {
    const y = k.top ? 0.12 : k.slot === 'under' ? -0.1 : 0.02;
    k.b.box('#42a99b', [0.1, y, 0], [0.32, 0.26, 0.44], 0.05).box('#ffffff', [0.265, y, 0], [0.02, 0.16, 0.05], 0.004).box('#ffffff', [0.265, y, 0], [0.02, 0.05, 0.16], 0.004);
    const arm = k.piece([0.05, y + 0.13, 0.12], (f) => f.cyl(STEEL, [0, 0.13, 0], 0.028, 0.024, 0.26, 'y', 'metal').ball(GOLD, [0, 0.27, 0], 0.045).rod(STEEL, [-0.09, 0.36, 0], 0.022, 0.018, 0.26, [0, 0, 0.8], 'metal').ring(BONE, [-0.2, 0.47, 0], 0.05, 0.018, [0, 0, 2.2], 'metal', PI * 1.4));
    k.anim.push((d) => {
      const busy = d.health < 0.95 || d.st === ST.stuck || d.st === ST.flipped || d.st === ST.spin;
      arm.rotation.z = Math.sin(d.t * (busy ? 14 : 2)) * (busy ? 0.5 : 0.12);
      arm.rotation.y = Math.sin(d.t * (busy ? 5 : 1)) * 0.8;
    });
  },
  sponsor(k) {
    const flat = k.top || k.slot === 'under';
    k.b.box(DARK, flat ? [0, 0.05, 0] : [0.05, 0, 0], flat ? [0.1, 0.1, 0.5] : [0.05, 0.3, 0.6], 0.02);
    const board = new T.Mesh(new T.BoxGeometry(0.045, 0.4, 0.92), [adArt(), adArt(), goldFace, goldFace, goldFace, goldFace]);
    board.position.set(flat ? 0 : 0.11, k.top ? 0.32 : k.slot === 'under' ? -0.06 : 0.05, 0);
    if (k.slot === 'under') board.rotation.z = PI / 2;
    board.castShadow = true;
    // Turned a little to the side, where the camera is.
    if (k.top) board.rotation.y = -0.9;
    k.g.add(board);
  },
  mystery(k) {
    const flat = k.top || k.slot === 'under', y = k.top ? 0.22 : k.slot === 'under' ? -0.12 : 0;
    const c = new T.Mesh(new T.BoxGeometry(0.4, 0.4, 0.4), crateArt());
    c.position.set(flat ? 0 : 0.2, y, 0);
    c.castShadow = true;
    k.g.add(c);
    k.anim.push((d) => { c.rotation.y = Math.sin(d.t * 2) * 0.25; c.position.y = y + Math.abs(Math.sin(d.t * 3)) * 0.04; });
  },
};
