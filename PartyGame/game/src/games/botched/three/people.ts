// The stands: hundreds of simple spectators drawn in one go, and the players' own characters by the barrier.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildCharacter, type Mood, type Rig } from '../../../ui/character-models';
import { PI } from './build';

export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const SHIRT = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b', '#9b5de5', '#f15bb5', '#00bbf9', '#ffffff'].map((c) => new T.Color(c));
const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'].map((c) => new T.Color(c));
const HAIR = ['#3b2417', '#5b3a29', '#1f1a17', '#a9743a', '#d9b36c', '#7a2e1d'].map((c) => new T.Color(c));

/** One spectator's spot. `face`: the way they look (radians about y). `h` (0 to 1) picks how they look and move. */
export interface Seat { x: number; y: number; z: number; face: number; h: number }

/** About 1.35 m tall, big-headed and stubby like the players' characters. */
export class Crowd {
  readonly group = new T.Group();
  private body: T.InstancedMesh;
  private head: T.InstancedMesh;
  private hair: T.InstancedMesh;
  private arm: T.InstancedMesh;
  constructor(private max: number) {
    const m = () => new T.MeshLambertMaterial({ vertexColors: true });
    const coloured = (g: T.BufferGeometry, c: string) => {
      const q = g.index ? g.toNonIndexed() : g, k = new T.Color(c), a = new Float32Array(q.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) k.toArray(a, i);
      q.deleteAttribute('uv');
      q.setAttribute('color', new T.BufferAttribute(a, 3));
      return q;
    };
    const make = (g: T.BufferGeometry, n: number) => {
      const q = new T.InstancedMesh(g, m(), n);
      q.frustumCulled = false;
      q.count = 0;
      this.group.add(q);
      return q;
    };
    const eye = (s: number) => new T.SphereGeometry(0.032, 6, 5).translate(s * 0.1, 0.02, 0.26);
    this.body = make(coloured(new T.CapsuleGeometry(0.25, 0.28, 3, 9).scale(1, 1, 0.85).translate(0, 0.36, 0), '#fff'), max);
    this.head = make(mergeGeometries([coloured(new T.SphereGeometry(0.28, 11, 8), '#fff'), coloured(eye(-1), '#1a1418'), coloured(eye(1), '#1a1418')])!, max);
    this.hair = make(coloured(new T.SphereGeometry(0.3, 11, 6, 0, PI * 2, 0, PI * 0.52).rotateX(-0.45), '#fff'), max);
    this.arm = make(coloured(new T.CapsuleGeometry(0.075, 0.26, 2, 6).translate(0, -0.16, 0), '#fff'), max * 2);
  }
  /** `joy` (0 to 1): how worked up they all are. */
  draw(seats: Seat[], t: number, joy: number, still: boolean) {
    const n = Math.min(this.max, seats.length), base = new T.Matrix4(), part = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), one = new T.Vector3(1, 1, 1), s = new T.Vector3();
    for (let i = 0; i < n; i++) {
      const { x, y, z, face, h } = seats[i];
      const wave = still ? 0 : Math.sin(t * (4 + h * 5) + h * 40), up = !still && (h * 7) % 1 < 0.18 + joy * 0.75;
      const hop = still ? 0 : Math.abs(wave) * (0.05 + joy * 0.26 * (0.4 + h));
      base.compose(p.set(x, y + hop, z), q.setFromEuler(e.set(0, face + Math.sin(t * 0.7 + h * 20) * 0.15, wave * 0.05)), s.setScalar(0.92 + ((h * 13) % 1) * 0.16));
      this.body.setMatrixAt(i, base);
      this.head.setMatrixAt(i, part.compose(p.set(0, 1.0, 0.02), q.setFromEuler(e.set(0, 0, wave * 0.08)), one).premultiply(base));
      this.hair.setMatrixAt(i, part);
      for (const k of [0, 1]) {
        const side = k ? 1 : -1;
        this.arm.setMatrixAt(i * 2 + k, part.compose(p.set(side * 0.24, 0.62, 0), q.setFromEuler(e.set(0, 0, side * (up ? 2.7 + wave * 0.3 : 0.25 + wave * 0.06))), one).premultiply(base));
        this.arm.setColorAt(i * 2 + k, SHIRT[Math.floor(h * 97) % SHIRT.length]);
      }
      this.body.setColorAt(i, SHIRT[Math.floor(h * 97) % SHIRT.length]);
      this.head.setColorAt(i, SKIN[Math.floor(h * 53) % SKIN.length]);
      this.hair.setColorAt(i, HAIR[Math.floor(h * 71) % HAIR.length]);
    }
    for (const m of [this.body, this.head, this.hair, this.arm]) {
      m.count = m === this.arm ? n * 2 : n;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  dispose() {
    for (const m of [this.body, this.head, this.hair, this.arm]) { m.geometry.dispose(); (m.material as T.Material).dispose(); m.dispose(); }
    this.group.removeFromParent();
  }
}

const same = (a: T.Matrix4, b: T.Matrix4) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) < 1e-5);
const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: T.DoubleSide });
/**
 * A player's character is fifty little meshes, too many for a dozen of them in a busy scene. This welds together everything that
 * never moves on its own, which leaves about ten.
 */
export function weld(rig: Rig): Rig {
  const all: T.Object3D[] = [];
  rig.root.traverse((o) => void all.push(o));
  const moods: Mood[] = ['idle', 'cheer', 'sad'], moves = new Set<T.Object3D>([rig.root]);
  rig.pose(0, 'idle');
  all.forEach((o) => o.updateMatrix());
  const first = new Map(all.map((o) => [o, o.matrix.clone()]));
  for (const mood of moods) for (const t of [0.13, 0.71, 1.9, 3.37]) {
    rig.pose(t, mood);
    for (const o of all) { o.updateMatrix(); if (!same(o.matrix, first.get(o)!)) moves.add(o); }
  }
  rig.pose(0, 'idle');
  rig.root.position.set(0, 0, 0);
  rig.root.updateMatrixWorld(true);
  const inverse = new T.Matrix4(), at = new T.Matrix4();
  for (const top of moves) {
    const piles = new Map<T.Material, { geo: T.BufferGeometry[]; gone: T.Mesh[] }>();
    inverse.copy(top.matrixWorld).invert();
    const walk = (o: T.Object3D) => {
      for (const c of [...o.children]) {
        if (moves.has(c)) continue;
        const m = c as T.Mesh;
        if (m.isMesh && !Array.isArray(m.material)) {
          const mat = m.material as T.MeshStandardMaterial, plain = !mat.transparent && !mat.metalness && !mat.map && !mat.emissiveIntensity;
          const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(mat.map && k === 'uv')) g.deleteAttribute(k);
          g.applyMatrix4(at.multiplyMatrices(inverse, m.matrixWorld));
          if (plain) { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) mat.color.toArray(a, i); g.setAttribute('color', new T.BufferAttribute(a, 3)); }
          const key = plain ? solid : mat, pile = piles.get(key) ?? { geo: [], gone: [] };
          pile.geo.push(g);
          pile.gone.push(m);
          piles.set(key, pile);
        }
        walk(c);
      }
    };
    walk(top);
    // If this node is itself a mesh it stays; only what hangs off it is welded.
    for (const [mat, { geo, gone }] of piles) {
      const g = mergeGeometries(geo);
      if (!g) continue;
      gone.forEach((m) => (m.children.length ? (m.geometry = new T.BufferGeometry()) : m.removeFromParent()));
      const w = new T.Mesh(g, mat);
      w.castShadow = true;
      w.receiveShadow = true;
      top.add(w);
    }
  }
  return rig;
}
export const character = (p: { avatar: string; color: string; look?: string[] }) => weld(buildCharacter(p));
