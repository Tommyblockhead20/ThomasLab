// Merges many small coloured shapes into a few meshes, so a robot or a grandstand costs a handful of draw calls.
// Space everywhere in this folder: x forward (along the track), y up, z towards the viewer (the simulation's -y).
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type V = [number, number, number];
export type Look = 'paint' | 'metal' | 'glow' | 'glass';
export type Ink = T.ColorRepresentation;
export const PI = Math.PI;

const shapes = new Map<string, T.BufferGeometry>();
/** Shared shapes, stripped to what merging needs. */
export function shape(key: string, make: () => T.BufferGeometry): T.BufferGeometry {
  let g = shapes.get(key);
  if (!g) {
    g = make();
    if (g.index) g = g.toNonIndexed();
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    shapes.set(key, g);
  }
  return g;
}
const n = (v: number) => v.toFixed(3);
const tint = new T.Color(), m4 = new T.Matrix4(), quat = new T.Quaternion(), eul = new T.Euler(), pos = new T.Vector3(), siz = new T.Vector3();

export class Build {
  private lists: Record<Look, T.BufferGeometry[]> = { paint: [], metal: [], glow: [], glass: [] };
  add(g: T.BufferGeometry, color: Ink, at: V, rot: V = [0, 0, 0], scale: V | number = 1, look: Look = 'paint') {
    const c = g.clone();
    m4.compose(pos.set(...at), quat.setFromEuler(eul.set(...rot)), typeof scale === 'number' ? siz.setScalar(scale) : siz.set(...scale));
    c.applyMatrix4(m4);
    tint.set(color);
    const count = c.attributes.position.count, a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) tint.toArray(a, i * 3);
    c.setAttribute('color', new T.BufferAttribute(a, 3));
    this.lists[look].push(c);
    return this;
  }
  /** A box `w` long (x), `h` tall (y) and `d` deep (z), with softened edges of radius `r`. */
  box(c: Ink, at: V, [w, h, d]: V, r = 0.04, rot?: V, look?: Look) {
    const k = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    return k < 0.008
      ? this.add(shape('cube', () => new T.BoxGeometry(1, 1, 1)), c, at, rot, [w, h, d], look)
      : this.add(shape(`rb${n(w)},${n(h)},${n(d)},${n(k)}`, () => new RoundedBoxGeometry(w, h, d, 2, k)), c, at, rot, 1, look);
  }
  /** A cylinder or cone along `axis`: radius `r0` at the low end, `r1` at the high end. */
  cyl(c: Ink, at: V, r0: number, r1: number, h: number, axis: 'x' | 'y' | 'z' = 'y', look?: Look, seg = 16) {
    return this.rod(c, at, r0, r1, h, axis === 'x' ? [0, 0, -PI / 2] : axis === 'z' ? [PI / 2, 0, 0] : [0, 0, 0], look, seg);
  }
  /** The same with any rotation. */
  rod(c: Ink, at: V, r0: number, r1: number, h: number, rot: V, look?: Look, seg = 12) {
    return this.add(shape(`cy${n(r0)},${n(r1)},${seg}`, () => new T.CylinderGeometry(r1, r0, 1, seg)), c, at, rot, [1, h, 1], look);
  }
  ball(c: Ink, at: V, size: V | number, look?: Look, rot?: V) {
    return this.add(shape('ball', () => new T.SphereGeometry(1, 18, 12)), c, at, rot, size, look);
  }
  dome(c: Ink, at: V, size: V, look?: Look) {
    return this.add(shape('dome', () => new T.SphereGeometry(1, 24, 10, 0, PI * 2, 0, PI / 2)), c, at, undefined, size, look);
  }
  cone(c: Ink, at: V, r: number, h: number, rot?: V, look?: Look, seg = 14) {
    return this.add(shape(`cn${seg}`, () => new T.ConeGeometry(1, 1, seg)), c, at, rot, [r, h, r], look);
  }
  ring(c: Ink, at: V, r: number, thick: number, rot?: V, look?: Look, arc = PI * 2) {
    return this.add(shape(`ri${n(r)},${n(thick)},${n(arc)}`, () => new T.TorusGeometry(r, thick, 8, 24, arc)), c, at, rot, 1, look);
  }
  /** A flat outline (x, y) pulled out to a depth of `d`, centred on z = 0. */
  plate(c: Ink, at: V, outline: [number, number][], d: number, rot?: V, look?: Look, bevel = 0.03) {
    return this.add(shape(`pl${JSON.stringify(outline)}${n(d)}${n(bevel)}`, () => {
      const s = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)));
      const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, d - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 });
      g.translate(0, 0, -(d - bevel * 2) / 2);
      return g;
    }), c, at, rot, 1, look);
  }
  /** A coil spring standing on y = 0. */
  coil(c: Ink, at: V, r: number, h: number, turns: number, thick: number, look: Look = 'metal') {
    return this.add(shape(`co${n(r)},${n(h)},${turns},${n(thick)}`, () => {
      const pts = Array.from({ length: turns * 10 + 1 }, (_, i) => { const t = i / (turns * 10), a = t * turns * PI * 2; return new T.Vector3(Math.cos(a) * r, t * h, Math.sin(a) * r); });
      return new T.TubeGeometry(new T.CatmullRomCurve3(pts), turns * 10, thick, 5);
    }), c, at, undefined, 1, look);
  }
  /** Puts the merged meshes into `to`. */
  into(to: T.Object3D, mats: Record<Look, T.Material>, shadows = true): T.Mesh[] {
    const out: T.Mesh[] = [];
    for (const look of Object.keys(this.lists) as Look[]) {
      const list = this.lists[look];
      if (!list.length) continue;
      const g = mergeGeometries(list)!;
      list.forEach((x) => x.dispose());
      this.lists[look] = [];
      const mesh = new T.Mesh(g, mats[look]), solid = look === 'paint' || look === 'metal';
      mesh.castShadow = mesh.receiveShadow = shadows && solid;
      to.add(mesh);
      out.push(mesh);
    }
    return out;
  }
}
/** The four finishes. `paint` and `metal` are per robot, so damage can darken them. */
export function finishes(): Record<Look, T.Material> {
  return {
    paint: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05 }),
    metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.75 }),
    glow: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    glass: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, transparent: true, opacity: 0.45, depthWrite: false }),
  };
}
/** Frees everything below `o` that isn't shared. */
export function scrap(o: T.Object3D) {
  o.traverse((x) => {
    const m = x as T.Mesh;
    if (m.isMesh && !m.userData.shared) m.geometry.dispose();
  });
  o.removeFromParent();
}
/** Words on a flat board, as a texture. */
export function sign(text: string, o: { w?: number; h?: number; ink?: string; paper?: string; font?: string } = {}): T.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = o.w ?? 256;
  cv.height = o.h ?? 64;
  const c = cv.getContext('2d')!;
  if (o.paper) { c.fillStyle = o.paper; c.fillRect(0, 0, cv.width, cv.height); }
  c.fillStyle = o.ink ?? '#fff';
  c.font = o.font ?? `900 ${Math.round(cv.height * 0.7)}px system-ui, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, cv.width / 2, cv.height * 0.54, cv.width * 0.94);
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
