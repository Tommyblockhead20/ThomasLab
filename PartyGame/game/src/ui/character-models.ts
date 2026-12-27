// The 3D characters: one toy-like body per avatar emoji, dressed in the player's colour and cosmetics.
// Everything is built from simple shapes, so there are no model files. Loaded on demand (three.js is big): the rest of
// the app goes through ui/character.tsx. Space: y up, facing +z, feet on y = 0, about 1.9 tall.
import * as THREE from 'three';
import { ball, box, cone, keep, mat, PI, put, ring, tube, type Tick, type V } from './character-shapes';
import { WEAR } from './character-wear';
import { COSMETIC_BY_ID } from '../../shared/cosmetics';

export type Mood = 'idle' | 'cheer' | 'sad' | 'walk' | 'wave' | 'clap' | 'dance' | 'think' | 'shock';
export interface Rig { /** Its eyes are up on stalks. */ tall?: boolean; root: THREE.Group; pose: (t: number, mood: Mood) => void }

const STALKED = new Set(['🦀', '🐌']);
interface Parts { head: THREE.Group; body: THREE.Group; tick: Tick[] }
interface Animal {
  skin: string;
  belly?: string;
  muzzle?: string;
  nose?: string;
  /** Eye size; 0 when the animal draws its own (on stalks, say). */
  eye?: number;
  limb?: string;
  /** A head that isn't the usual round one. Hats are made for the round one, so it goes back to that under a hat. */
  head?: Lump;
  extra: (p: Parts) => void;
}
const sides = [-1, 1] as const;
function ears(head: THREE.Object3D, kind: 'point' | 'round', c: string, inner: string, x = 0.36, y = 0.44, r = 0.2) {
  for (const s of sides) {
    if (kind === 'point') {
      cone(head, c, [s * x, y + 0.08, 0], r, r * 2.1, [0, 0, -s * 0.35], 0.55);
      cone(head, inner, [s * x, y + 0.05, 0.07], r * 0.58, r * 1.4, [0, 0, -s * 0.35], 0.45);
    } else {
      ball(head, c, [s * x, y, -0.02], [r, r, r * 0.55]);
      ball(head, inner, [s * x, y, 0.06], [r * 0.6, r * 0.6, r * 0.4]);
    }
  }
}
const beak = (head: THREE.Object3D, c: string, r = 0.13, l = 0.3) => cone(head, c, [0, -0.08, 0.6], r, l, [PI / 2, 0, 0], 0.75);
function tail(body: THREE.Object3D, c: string, tip: string, r = 0.15) {
  ball(body, c, [0.32, 0.4, -0.42], [r, r * 2, r], [-0.5, 0, -0.6]);
  ball(body, tip, [0.5, 0.62, -0.52], [r * 0.75, r * 0.95, r * 0.75], [-0.4, 0, -0.5]);
}
function antennae(p: Parts, c: string, tip: string) {
  for (const s of sides) {
    tube(p.head, c, [s * 0.2, 0.62, 0.05], 0.025, 0.02, 0.3, [0.15, 0, -s * 0.4]);
    ball(p.head, tip, [s * 0.27, 0.78, 0.07], 0.07);
  }
}
/** Eyes on top of stalks (or bumps) of height `h`. */
function stalks(p: Parts, c: string, h: number, x = 0.2) {
  for (const s of sides) {
    tube(p.head, c, [s * x, 0.46 + h / 2, 0.16], 0.055, 0.05, h);
    ball(p.head, '#fff', [s * x, 0.5 + h, 0.18], 0.13);
    ball(p.head, '#1c1c28', [s * x, 0.51 + h, 0.29], 0.06);
  }
}
type Lump = [centre: V, size: V];
const SKULL: Lump = [[0, 0, 0], [0.58, 0.56, 0.56]], MUZZLE: Lump = [[0, -0.17, 0.38], [0.27, 0.2, 0.25]], MANTLE: Lump = [[0, 0.13, -0.01], [0.6, 0.69, 0.575]];
/** A smile drawn on the face: its corners are at height `y`, `w` either side, and it dips `dip` times as far as it is wide.
 *  It follows whichever of the round shapes in `on` is in front there, so it never sinks into a cheek. */
function smile(p: Parts, c: string, y = 0, w = 0.18, on: Lump[] = [], dip = 1) {
  const at = (a: number) => {
    const x = -Math.cos(a) * w, v = y - Math.sin(a) * w * dip;
    const z = [SKULL, ...on].map(([m, r]) => m[2] + r[2] * Math.sqrt(Math.max(0, 1 - ((x - m[0]) / r[0]) ** 2 - ((v - m[1]) / r[1]) ** 2)));
    return new THREE.Vector3(x, v, Math.max(...z));
  };
  const g = keep(`smile:${y}:${w}:${dip}:${JSON.stringify(on)}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at((i / 12) * PI))), 28, 0.021, 8));
  put(p.head, g, c, [0, 0, 0]);
  for (const a of [0, PI]) ball(p.head, c, at(a).toArray() as V, 0.021);
}

const ANIMALS: Record<string, Animal> = {
  '🦊': { skin: '#f07b2e', belly: '#fff2e0', muzzle: '#fff2e0', nose: '#2b1a12', limb: '#5a3018', extra: (p) => { ears(p.head, 'point', '#f07b2e', '#3a2015'); tail(p.body, '#f07b2e', '#fff2e0'); smile(p, '#8a4a2a', -0.19, 0.09, [MUZZLE], 0.7); } },
  '🐸': { skin: '#62b94a', belly: '#dff2b8', eye: 0, extra: (p) => {
    for (const s of sides) {
      ball(p.head, '#62b94a', [s * 0.27, 0.42, 0.14], 0.2);
      ball(p.head, '#fff', [s * 0.27, 0.46, 0.27], 0.12);
      ball(p.head, '#1c1c28', [s * 0.27, 0.47, 0.36], 0.06);
    }
    smile(p, '#2f6b28', -0.02, 0.26);
  } },
  '🐙': { skin: '#e06a8c', belly: '#f7b6c8', limb: '#c94f74', head: MANTLE, extra: (p) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2 + 0.2;
      ball(p.body, '#c94f74', [Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42], [0.15, 0.1, 0.24], [0, PI / 2 - a, 0]);
    }
    smile(p, '#8c2f50', -0.1, 0.13, [MANTLE]);
  } },
  '🦉': { skin: '#8a5f3c', belly: '#e8cfa4', eye: 1.5, extra: (p) => {
    for (const s of sides) {
      ball(p.head, '#e8cfa4', [s * 0.2, 0.06, 0.42], [0.23, 0.24, 0.12]);
      ball(p.body, '#6d4829', [s * 0.36, 0.55, -0.2], [0.14, 0.32, 0.22], [0.2, 0, s * 0.2]);
    }
    beak(p.head, '#f2a93b', 0.09, 0.2);
    ears(p.head, 'point', '#6d4829', '#6d4829', 0.36, 0.44, 0.14);
  } },
  '🐢': { skin: '#86c065', belly: '#f0e0a0', extra: (p) => {
    ball(p.body, '#4d7a3a', [0, 0.6, -0.24], [0.64, 0.6, 0.34]);
    for (const [x, y] of [[0, 0.62], [-0.24, 0.42], [0.24, 0.42], [-0.2, 0.8], [0.2, 0.8]]) ball(p.body, '#7da44f', [x, y, -0.5 + Math.abs(x) * 0.25], [0.12, 0.12, 0.06]);
    smile(p, '#3f6b30', -0.06, 0.15);
  } },
  '🦄': { skin: '#fbf4ff', belly: '#fff', muzzle: '#ffd6ea', eye: 1.1, limb: '#e4d3f5', extra: (p) => {
    cone(p.head, mat('#ffd34d', { metal: true, glow: 0.15 }), [0, 0.68, 0.22], 0.09, 0.44, [0.35, 0, 0]);
    ears(p.head, 'point', '#fbf4ff', '#ffd6ea', 0.32, 0.46, 0.13);
    ['#ff8fc7', '#c79bff', '#8fc9ff', '#ff8fc7', '#c79bff'].forEach((c, i) => ball(p.head, c, [i % 2 ? 0.14 : -0.1, 0.55 - i * 0.22, -0.28 - Math.sin((i + 1) * 0.7) * 0.2], [0.22, 0.17, 0.17]));
    tail(p.body, '#c79bff', '#ff8fc7');
    smile(p, '#c06a96', -0.2, 0.1, [MUZZLE], 0.6);
  } },
  '🐝': { skin: '#ffcf33', belly: '#2b2320', limb: '#2b2320', extra: (p) => {
    for (const y of [0.36, -0.36]) ring(p.head, '#2b2320', [0, y, 0], 0.445, 0.06, [PI / 2, 0, 0]);
    antennae(p, '#2b2320', '#2b2320');
    smile(p, '#2b2320', -0.08, 0.13);
    for (const s of sides) {
      const w = ball(p.body, mat('#dff3ff', { alpha: 0.7 }), [s * 0.5, 0.85, -0.3], [0.34, 0.22, 0.04], [0, 0, s * 0.5]);
      p.tick.push((t) => (w.rotation.y = Math.sin(t * 38) * 0.5 * s));
    }
  } },
  '🦖': { skin: '#5aa85a', belly: '#d6edb0', extra: (p) => {
    ball(p.head, '#5aa85a', [0, -0.14, 0.4], [0.38, 0.24, 0.32]);
    smile(p, '#2c5a2c', -0.18, 0.25, [[[0, -0.14, 0.4], [0.38, 0.24, 0.32]]], 0.35);
    for (const s of sides) {
      ball(p.head, '#2c5a2c', [s * 0.1, -0.03, 0.69], 0.03);
      cone(p.head, '#fff', [s * 0.18, -0.34, 0.6], 0.05, 0.11, [PI, 0, 0]);
    }
    for (let i = 0; i < 4; i++) cone(p.head, '#e8a13c', [0, 0.58 - i * 0.2, -0.2 - i * 0.12], 0.13, 0.24, [-0.5 - i * 0.35, 0, 0], 0.4);
    cone(p.body, '#5aa85a', [0.22, 0.24, -0.55], 0.22, 0.75, [-PI / 2 - 0.2, 0, -0.45]);
  } },
  '🐧': { skin: '#2c3446', belly: '#fff', limb: '#2c3446', extra: (p) => {
    for (const s of sides) ball(p.head, '#fff', [s * 0.17, -0.02, 0.31], [0.28, 0.34, 0.26]);
    beak(p.head, '#f6a12c', 0.12, 0.26);
  } },
  '🐼': { skin: '#fafafa', belly: '#fafafa', limb: '#23232b', nose: '#23232b', extra: (p) => {
    ears(p.head, 'round', '#23232b', '#23232b');
    for (const s of sides) ball(p.head, '#23232b', [s * 0.21, 0.05, 0.43], [0.16, 0.19, 0.12], [0, 0, s * 0.5]);
    smile(p, '#23232b', -0.18, 0.1, [], 0.7);
  } },
  '🦀': { skin: '#e2503b', belly: '#f6a08a', limb: '#c23d2b', eye: 0, extra: (p) => {
    stalks(p, '#e2503b', 0.22);
    for (const s of sides) for (const k of [0, 1]) ball(p.body, '#c23d2b', [s * 0.44, 0.2 + k * 0.13, 0.02], [0.2, 0.05, 0.06], [0, 0, -s * 0.45]);
    smile(p, '#8d2718', 0.02, 0.19);
  } },
  '🐨': { skin: '#9aa5b1', belly: '#e6ebf0', extra: (p) => {
    ears(p.head, 'round', '#9aa5b1', '#f1d5dc', 0.52, 0.26, 0.26);
    ball(p.head, '#2a2d36', [0, -0.07, 0.56], [0.1, 0.16, 0.08]);
    smile(p, '#4d5560', -0.25, 0.1, [], 0.6);
  } },
  '🦔': { skin: '#e9c9a0', belly: '#fbeed8', muzzle: '#fbeed8', nose: '#2b1a12', extra: (p) => {
    smile(p, '#8a6243', -0.19, 0.09, [MUZZLE], 0.7);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 60; i++) {
      const h = 1 - (i / 60) * 1.7, r = Math.sqrt(Math.max(0, 1 - h * h)), a = i * 2.4;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      // The face stays clear.
      if (z > 0.3 && h < 0.75) continue;
      const m = cone(p.head, i % 3 ? '#6d4a30' : '#8a6243', [x * 0.62, h * 0.6, z * 0.6], 0.1, 0.32);
      m.quaternion.setFromUnitVectors(up, new THREE.Vector3(x, h, z).normalize());
    }
  } },
  '🐳': { skin: '#4b93d1', belly: '#e4f3ff', extra: (p) => {
    const jaw: Lump = [[0, -0.23, 0.17], [0.47, 0.3, 0.46]];
    ball(p.head, '#e4f3ff', ...jaw);
    smile(p, '#2b5d8c', -0.12, 0.2, [jaw], 0.6);
    for (const s of sides) {
      ball(p.body, '#4b93d1', [0.36 + s * 0.16, 0.45, -0.5], [0.2, 0.07, 0.13], [0, s * 0.6, 0.4]);
      for (const k of [0, 1]) {
        const d = ball(p.head, '#bfe6ff', [s * (0.06 + k * 0.1), 0.7, -0.05], [0.05, 0.1, 0.05], [0, 0, -s * (0.3 + k * 0.4)]);
        p.tick.push((t) => (d.position.y = 0.66 + k * 0.05 + ((t * 0.7 + k * 0.4) % 1) * 0.15));
      }
    }
  } },
  '🦩': { skin: '#f78fb3', belly: '#ffc4d8', limb: '#e56b96', extra: (p) => {
    cone(p.head, '#fbe3d0', [0, -0.08, 0.6], 0.12, 0.24, [PI / 2, 0, 0]);
    cone(p.head, '#2b2b35', [0, -0.17, 0.72], 0.08, 0.2, [PI / 2 + 0.9, 0, 0]);
    for (const k of [-1, 0, 1]) ball(p.head, '#f06a98', [k * 0.09, 0.62, -0.05], [0.06, 0.16, 0.06], [0, 0, -k * 0.4]);
    tail(p.body, '#f06a98', '#ffc4d8', 0.12);
  } },
  '🐌': { skin: '#e8c08a', belly: '#f7e2bd', eye: 0, extra: (p) => {
    stalks(p, '#e8c08a', 0.3);
    ball(p.body, '#b0673a', [0.12, 0.68, -0.42], [0.26, 0.5, 0.5], [0, 0.9, 0]);
    for (const r of [0.38, 0.23, 0.09]) ring(p.body, '#7c4322', [0.26, 0.68, -0.31], r, 0.04, [0, 0.9 + PI / 2, 0]);
    smile(p, '#a0703a', 0.02, 0.17);
  } },
  '🦥': { skin: '#a98765', belly: '#e9d8bd', extra: (p) => {
    const face: Lump = [[0, -0.02, 0.24], [0.37, 0.32, 0.36]];
    ball(p.head, '#ecdcc2', ...face);
    // Eye stripes sit behind the eyes and trail off to the sides.
    for (const s of sides) ball(p.head, '#6b4e35', [s * 0.27, 0.05, 0.44], [0.2, 0.12, 0.09], [0, s * 0.35, -s * 0.4]);
    ball(p.head, '#3a2a1e', [0, -0.07, 0.6], [0.08, 0.055, 0.05]);
    for (let i = -2; i <= 2; i++) ball(p.head, '#8d6d4d', [i * 0.12, 0.5, 0.12], [0.1, 0.1, 0.16]);
    smile(p, '#6b4e35', -0.17, 0.1, [face], 0.7);
  } },
  '🐯': { skin: '#f59b2d', belly: '#fff3dd', muzzle: '#fff3dd', nose: '#e06a7a', extra: (p) => {
    ears(p.head, 'round', '#f59b2d', '#2b1d12', 0.38, 0.42, 0.18);
    for (const s of [-1, 0, 1]) box(p.head, '#2b1d12', [s * 0.14, 0.4 - Math.abs(s) * 0.02, 0.38 - Math.abs(s) * 0.03], [0.05, 0.2, 0.05], [-0.75, 0, -s * 0.25]);
    for (const s of sides) for (const y of [0.02, -0.12]) box(p.head, '#2b1d12', [s * 0.51, y, 0.24], [0.06, 0.05, 0.2], [0, -s * 0.5, s * 0.2]);
    tail(p.body, '#f59b2d', '#2b1d12', 0.1);
    smile(p, '#8a4f1c', -0.19, 0.09, [MUZZLE], 0.7);
  } },
  '🦝': { skin: '#8d949e', belly: '#d9dee5', muzzle: '#f2f4f7', nose: '#1f1f27', limb: '#3b3f49', extra: (p) => {
    ears(p.head, 'point', '#8d949e', '#3b3f49', 0.38, 0.42, 0.17);
    for (const s of sides) ball(p.head, '#2f323b', [s * 0.23, 0.06, 0.4], [0.22, 0.14, 0.14], [0, 0, -s * 0.25]);
    tail(p.body, '#8d949e', '#3b3f49');
    smile(p, '#4a4f5a', -0.19, 0.09, [MUZZLE], 0.7);
  } },
  '🐞': { skin: '#2b2b33', belly: '#2b2b33', limb: '#2b2b33', extra: (p) => {
    antennae(p, '#2b2b33', '#d8342c');
    ball(p.body, '#d8342c', [0, 0.58, -0.18], [0.54, 0.52, 0.4]);
    for (const s of sides) {
      for (const [x, y, z] of [[0.5, 0.66, -0.1], [0.42, 0.4, -0.3], [0.2, 0.75, -0.5]]) ball(p.body, '#2b2b33', [s * x, y, z], 0.085);
      ball(p.head, '#f3f3f3', [s * 0.36, 0.26, 0.32], [0.11, 0.12, 0.09]);
    }
    smile(p, '#f3f3f3', -0.1, 0.13);
  } },
};
const PLAIN: Animal = { skin: '#f1c27d', extra: (p) => void smile(p, '#8a5a30', -0.08, 0.14) };

/** How a character moves in each mood. Shared by the animals here and the suspects in ui/three/suspects.ts. */
export function poser({ root, body, head, arms, tick }: { root: THREE.Group; body: THREE.Group; head: THREE.Group; /** Left, then right; each hangs from its shoulder. */ arms: THREE.Group[]; tick: Tick[] }): Rig {
  const pose = (t: number, mood: Mood) => {
    const cheer = mood === 'cheer', sad = mood === 'sad';
    const hop = cheer ? Math.abs(Math.sin(t * 5.5)) : 0;
    root.position.y = hop * 0.16;
    body.scale.y = 1 + (cheer ? (hop - 0.5) * 0.08 : Math.sin(t * 2.4) * 0.018);
    head.position.set(0, sad ? 1.24 : 1.32, sad ? 0.08 : 0);
    head.rotation.set(sad ? 0.42 : 0, cheer || sad ? 0 : Math.sin(t * 0.9) * 0.16, cheer ? Math.sin(t * 5.5) * 0.1 : Math.sin(t * 1.2) * 0.04);
    arms.forEach((g, i) => {
      const out = cheer ? 2.25 + Math.sin(t * 11 + i) * 0.28 : sad ? 0.12 : 0.42 + Math.sin(t * 2.4) * 0.07;
      g.rotation.set(sad ? -0.25 : 0, 0, sides[i] * out);
    });
    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
    const [left, right] = arms;
    if (mood === 'walk') {
      const s = Math.sin(t * 9);
      root.position.y = Math.abs(s) * 0.07;
      body.rotation.set(0.07, 0, s * 0.1);
      head.rotation.set(0, 0, -s * 0.06);
      left.rotation.set(s * 0.9, 0, -0.25);
      right.rotation.set(-s * 0.9, 0, 0.25);
    } else if (mood === 'wave') {
      // Out to the side: any higher and the hand is lost behind the head.
      right.rotation.set(0.25, 0, 2.05 + Math.sin(t * 10) * 0.35);
      head.rotation.z = -0.14;
      root.position.y = Math.abs(Math.sin(t * 5)) * 0.05;
    } else if (mood === 'clap') {
      const s = Math.abs(Math.sin(t * 9));
      left.rotation.set(-1.45, 0, 0.35 - s * 0.6);
      right.rotation.set(-1.45, 0, -0.35 + s * 0.6);
      root.position.y = s * 0.04;
    } else if (mood === 'dance') {
      const s = Math.sin(t * 6.5), c = Math.sin(t * 3.25);
      root.position.y = Math.abs(s) * 0.14;
      body.position.x = c * 0.16;
      body.rotation.set(0, c * 0.5, s * 0.14);
      head.rotation.set(0, -c * 0.3, -s * 0.2);
      left.rotation.set(0, 0, -(1.5 + s * 1.05));
      right.rotation.set(0, 0, 1.5 - s * 1.05);
    } else if (mood === 'think') {
      right.rotation.set(-2.1, 0, -0.5);
      head.rotation.set(-0.12, 0.2 + Math.sin(t * 0.8) * 0.12, 0.2);
    } else if (mood === 'shock') {
      const s = Math.sin(t * 28) * 0.02;
      head.position.y = 1.4;
      head.rotation.set(-0.16, s, s);
      // Hands to the cheeks.
      left.rotation.set(0.95, 0, -2.5);
      right.rotation.set(0.95, 0, 2.5);
      body.scale.y = 1.05;
    }
    for (const f of tick) f(t);
  };
  pose(0, 'idle');
  return { root, pose };
}

export function buildCharacter({ avatar, color, look = [] }: { avatar: string; color: string; look?: string[] }): Rig {
  const a = ANIMALS[avatar] ?? PLAIN;
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), aura = new THREE.Group();
  const tick: Tick[] = [];
  root.add(body, aura);
  body.add(head);
  // A shirt in the player's colour, so people can still find themselves by colour.
  ball(body, color, [0, 0.55, 0], [0.42, 0.44, 0.38]);
  ball(body, a.belly ?? a.skin, [0, 0.2, 0], [0.37, 0.2, 0.34]);
  const limb = a.limb ?? a.skin;
  for (const s of sides) ball(body, limb, [s * 0.2, 0.09, 0.1], [0.17, 0.1, 0.23]);
  const arms = sides.map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.36, 0.74, 0.02);
    ball(g, color, [0, -0.1, 0], [0.12, 0.17, 0.12]);
    ball(g, limb, [0, -0.29, 0], [0.1, 0.16, 0.1]);
    if (avatar === '🦀') {
      ball(g, a.skin, [0, -0.42, 0.02], [0.17, 0.15, 0.11]);
      for (const k of sides) cone(g, a.skin, [k * 0.085, -0.57, 0.02], 0.075, 0.2, [PI, 0, -k * 0.12], 0.8);
    }
    body.add(g);
    return g;
  });
  const hatted = look.some((id) => COSMETIC_BY_ID[id]?.slot === 'hat');
  ball(head, a.skin, ...((!hatted && a.head) || SKULL));
  if (a.muzzle) ball(head, a.muzzle, [0, -0.17, 0.38], [0.27, 0.2, 0.25]);
  if (a.nose) ball(head, a.nose, [0, -0.07, a.muzzle ? 0.62 : 0.57], [0.075, 0.055, 0.05]);
  const e = a.eye ?? 1;
  if (e)
    for (const s of sides) {
      ball(head, '#fff', [s * 0.21, 0.08, 0.485], [0.115 * e, 0.135 * e, 0.07]);
      ball(head, '#1c1c28', [s * 0.2, 0.08, 0.545], [0.062 * e, 0.08 * e, 0.035]);
      ball(head, '#fff', [s * 0.2 + 0.025, 0.115, 0.575], 0.02);
    }
  a.extra({ head, body, tick });
  for (const id of look) WEAR[id]?.({ head, body, aura, tick, color });

  return Object.assign(poser({ root, body, head, arms, tick }), { tall: STALKED.has(avatar) });
}

/** One off-screen renderer shared by every character on the page: each is drawn here, then copied to its own 2D canvas. */
export class CharacterStudio {
  private gl = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1.5, 1.5, 1.7, -1.3, 0.1, 20);
  private size = 0;
  constructor() {
    this.gl.setClearColor(0, 0);
    const sun = new THREE.DirectionalLight('#fff4e0', 2.4), rim = new THREE.DirectionalLight('#9ec5ff', 1.2);
    sun.position.set(-2, 4, 5);
    rim.position.set(3, 3, -4);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8b7fb0', 2), sun, rim);
    this.cam.position.set(0, 1.75, 6);
    this.cam.lookAt(0, 1.2, 0);
  }
  /** Draws into a square 2D canvas of `px` pixels. `face`: just the head and shoulders. */
  shoot(rig: Rig, to: CanvasRenderingContext2D, px: number, yaw: number, face = false) {
    // Eyes on stalks are part of the face, so those close-ups step back.
    const up = face && rig.tall ? 0.34 : 0;
    Object.assign(this.cam, face ? { left: -0.88 - up / 2, right: 0.88 + up / 2, top: 0.98 + up, bottom: -0.78 } : { left: -1.5, right: 1.5, top: 1.7, bottom: -1.3 });
    this.cam.updateProjectionMatrix();
    if (px !== this.size) this.gl.setSize((this.size = px), px, false);
    rig.root.rotation.y = yaw;
    this.scene.add(rig.root);
    this.gl.render(this.scene, this.cam);
    this.scene.remove(rig.root);
    to.clearRect(0, 0, px, px);
    to.drawImage(this.gl.domElement, 0, 0);
  }
}
