// Small building blocks for the 3D characters: shared shapes, shared materials and one-line helpers that place them.
import * as THREE from 'three';

export type V = [number, number, number];
export type Tick = (t: number) => void;
export const PI = Math.PI;

const geo = new Map<string, THREE.BufferGeometry>();
export function keep(key: string, make: () => THREE.BufferGeometry) {
  let g = geo.get(key);
  if (!g) geo.set(key, (g = make()));
  return g;
}
const mats = new Map<string, THREE.Material>();
export function mat(color: string, o: { glow?: number; metal?: boolean; alpha?: number } = {}) {
  const key = color + JSON.stringify(o);
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.metal ? 0.28 : 0.72,
      metalness: o.metal ? 0.55 : 0,
      side: THREE.DoubleSide,
      emissive: o.glow ? color : '#000',
      emissiveIntensity: o.glow ?? 0,
      transparent: o.alpha != null,
      opacity: o.alpha ?? 1,
      depthWrite: o.alpha == null,
    });
    mats.set(key, m);
  }
  return m;
}
export type Paint = string | THREE.Material;
type To = THREE.Object3D;
export function put(to: To, g: THREE.BufferGeometry, p: Paint, at: V, scale: V | number = 1, rot: V = [0, 0, 0]) {
  const m = new THREE.Mesh(g, typeof p === 'string' ? mat(p) : p);
  m.position.set(...at);
  if (typeof scale === 'number') m.scale.setScalar(scale);
  else m.scale.set(...scale);
  m.rotation.set(...rot);
  to.add(m);
  return m;
}
export const ball = (to: To, p: Paint, at: V, size: V | number, rot?: V) => put(to, keep('ball', () => new THREE.SphereGeometry(1, 24, 18)), p, at, size, rot);
export const box = (to: To, p: Paint, at: V, size: V, rot?: V) => put(to, keep('box', () => new THREE.BoxGeometry(1, 1, 1)), p, at, size, rot);
export const cone = (to: To, p: Paint, at: V, r: number, h: number, rot?: V, flatness = 1) =>
  put(to, keep('cone', () => new THREE.ConeGeometry(1, 1, 20)), p, at, [r, h, r * flatness], rot);
/** Upper half of a ball: caps, helmets, lamps. */
export const dome = (to: To, p: Paint, at: V, size: V) => put(to, keep('dome', () => new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, 0, PI / 2)), p, at, size);
/** A cylinder, `r0` wide at the bottom and `r1` at the top. */
export const tube = (to: To, p: Paint, at: V, r0: number, r1: number, h: number, rot?: V) =>
  put(to, keep(`tube${(r1 / r0).toFixed(3)}`, () => new THREE.CylinderGeometry(r1 / r0, 1, 1, 24)), p, at, [r0, h, r0], rot);
const UP = new THREE.Vector3(0, 1, 0);
/** A thin bar from one point to another. */
export function rod(to: To, p: Paint, a: V, b: V, r: number) {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), h = way.length();
  const m = tube(to, p, [0, 0, 0], r, r, h);
  m.position.copy(from).addScaledVector(way, 0.5);
  m.quaternion.setFromUnitVectors(UP, way.normalize());
  return m;
}
export const ring = (to: To, p: Paint, at: V, r: number, thick: number, rot?: V, arc = PI * 2) =>
  put(to, keep(`ring${(thick / r).toFixed(3)}:${arc.toFixed(2)}`, () => new THREE.TorusGeometry(1, thick / r, 10, 32, arc)), p, at, r, rot);

type Outline = (s: THREE.Shape) => void;
const outlines = {
  star: (s) => {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.45 : 1,
        a = PI / 2 + (i * PI) / 5;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  },
  heart: (s) => {
    s.moveTo(0, -0.9);
    s.bezierCurveTo(-1.5, 0.1, -0.8, 1.2, 0, 0.45);
    s.bezierCurveTo(0.8, 1.2, 1.5, 0.1, 0, -0.9);
  },
  bolt: (s) => {
    s.moveTo(0.15, 1);
    s.lineTo(-0.5, -0.1);
    s.lineTo(-0.05, -0.1);
    s.lineTo(-0.2, -1);
    s.lineTo(0.5, 0.2);
    s.lineTo(0.05, 0.2);
    s.lineTo(0.45, 1);
  },
  /** An axe head: the blade is the wide curved end. */
  axe: (s) => {
    s.moveTo(-0.3, 0.3);
    s.quadraticCurveTo(0.3, 0.35, 0.75, 1);
    s.quadraticCurveTo(1.2, 0, 0.75, -1);
    s.quadraticCurveTo(0.3, -0.35, -0.3, -0.3);
  },
  bat: (s) => {
    s.moveTo(0, 0);
    s.lineTo(0.45, 0.75);
    s.lineTo(1.35, 0.7);
    s.quadraticCurveTo(1.05, 0.4, 1.15, -0.05);
    s.quadraticCurveTo(0.8, 0.2, 0.65, -0.3);
    s.quadraticCurveTo(0.4, 0.02, 0, -0.35);
  },
} satisfies Record<string, Outline>;
/** A flat cut-out facing forward, `depth` thick (before scaling). */
export function cutout(to: To, kind: keyof typeof outlines, p: Paint, at: V, scale: number, rot?: V, depth = 0.25) {
  const g = keep(`${kind}:${depth}`, () => {
    const s = new THREE.Shape();
    outlines[kind](s);
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -depth / 2);
  });
  return put(to, g, p, at, scale, rot);
}
