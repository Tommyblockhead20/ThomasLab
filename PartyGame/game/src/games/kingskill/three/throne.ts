// The King of the Skill throne room in 3D. Whoever rules sits on a dais that gains a step with every right answer, the gold
// piles up beside them, and everyone else is the mob, pitchforks and all. games/kingskill/ThroneRoom.tsx puts it on the page.
import * as T from 'three';
import type { PlayerInfo } from '../../../../shared/types';
import { COSMETIC_BY_ID } from '../../../../shared/cosmetics';
import { buildCharacter, type Mood, type Rig } from '../../../ui/character-models';
import { ball, box, cone, mat, PI, ring, tube } from '../../../ui/character-shapes';
import { weld } from '../../botched/three/people';

export interface Court {
  /** On the throne; nobody during the rules, or when the last one fell with no one to follow. */
  king?: string;
  players: PlayerInfo[];
  mood: Record<string, Mood>;
  /** Steps earned: 0 to 5. */
  streak: number;
  /** Walk up and be crowned, rather than already sitting there. */
  coronation: boolean;
  /** Double or nothing: the room turns red and there is a second heap of gold. */
  risky: boolean;
  /** Coins rain down. */
  payday: boolean;
  /** They answered and are still up there: 1, or 2 when somebody else nearly had them. */
  held: 0 | 1 | 2;
}
interface Actor { p: PlayerInfo; key: string; rig: Rig; root: T.Group; crown: T.Group; tool: T.Group; x: number; y: number; z: number; tx: number; tz: number; yaw: number; crowned: number; seed: number; mood: Mood; since: number }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const STEP = 0.17, SEAT = 0.42, GOLD = '#ffc93c', COINS = 130, RAIN = 150, PUFFS = 18, TOSS = 46;

let gl: T.WebGLRenderer | null = null;
function renderer() {
  if (gl) return gl;
  gl = new T.WebGLRenderer({ antialias: true });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.domElement.className = 'party-gl';
  return gl;
}
function crownModel() {
  const g = new T.Group(), gold = mat(GOLD, { metal: true, glow: 0.12 });
  tube(g, gold, [0, 0.1, 0], 0.36, 0.42, 0.2);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2 + PI / 2, x = Math.cos(a), z = Math.sin(a);
    cone(g, gold, [x * 0.39, 0.29, z * 0.39], 0.12, 0.26);
    ball(g, i % 2 ? '#4cc9f0' : '#ef476f', [x * 0.4, 0.12, z * 0.4], 0.05);
    ball(g, gold, [x * 0.39, 0.43, z * 0.39], 0.045);
  }
  return g;
}
/** What each of the mob brought along. */
function toolModel(kind: number) {
  const g = new T.Group(), wood = '#8a5a34', iron = mat('#aab3bd', { metal: true });
  tube(g, wood, [0, 0.85, 0], 0.035, 0.035, 1.7);
  if (kind === 0) { box(g, iron, [0, 1.7, 0], [0.34, 0.05, 0.05]); for (const x of [-0.15, 0, 0.15]) cone(g, iron, [x, 1.88, 0], 0.035, 0.34); }
  else if (kind === 1) { tube(g, '#4a3426', [0, 1.72, 0], 0.07, 0.1, 0.2); cone(g, mat('#ff8a1f', { glow: 1 }), [0, 1.98, 0], 0.11, 0.36); cone(g, mat('#ffe27a', { glow: 1.2 }), [0, 1.93, 0.05], 0.06, 0.2); }
  else { box(g, iron, [0, 1.72, 0], [0.42, 0.05, 0.06]); for (let i = 0; i < 5; i++) box(g, iron, [-0.18 + i * 0.09, 1.65, 0.03], [0.025, 0.12, 0.03]); }
  return g;
}
function floorMap() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d')!;
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) {
    c.fillStyle = (x + y) % 2 ? '#6d5a8c' : '#4c3d69';
    c.fillRect(x * 128, y * 128, 128, 128);
    c.strokeStyle = '#2f2546';
    c.lineWidth = 3;
    c.strokeRect(x * 128, y * 128, 128, 128);
  }
  const t = new T.CanvasTexture(cv);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(24, 8);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class ThroneRoom {
  private scene = new T.Scene();
  private cam = new T.PerspectiveCamera(18, 4, 1, 80);
  private actors = new Map<string, Actor>();
  private order: string[] = [];
  private slabs: T.Group[] = [];
  private throne = new T.Group();
  private spare = crownModel();
  private heaps: { g: T.Group; size: number }[] = [];
  private flames: { m: T.Object3D; l?: T.PointLight; s: number }[] = [];
  private sky = new T.HemisphereLight('#e9ddff', '#4b3a63', 1.25);
  private sun = new T.DirectionalLight('#ffe6bd', 1.9);
  private beam = new T.SpotLight('#ffe9b0', 9, 30, 0.24, 0.7, 0);
  private rain: T.InstancedMesh;
  private drops: { x: number; y: number; z: number; v: number; s: number }[] = [];
  private court: Court = { players: [], mood: {}, streak: 0, coronation: false, risky: false, payday: false, held: 0 };
  private top = 0.2;
  /** The dais height the camera was last set for. */
  private framed = 0;
  private red = 0;
  private payday = -1;
  private t = 0;
  private w = 0;
  private h = 0;
  private half = 9;
  /** When the ruler last survived a question, and what flies about then: dust from under the dais, and coins off the heap. */
  private heldAt = -99;
  private eye = 4;
  private dust = new T.InstancedMesh(new T.IcosahedronGeometry(0.3, 1), new T.MeshStandardMaterial({ color: '#cbb8dc', transparent: true, opacity: 0.5, roughness: 1, depthWrite: false }), PUFFS);
  private puffs = Array.from({ length: PUFFS }, () => ({ x: 0, z: 0 }));
  private flung = new T.InstancedMesh(new T.CylinderGeometry(0.1, 0.1, 0.03, 12), mat(GOLD, { metal: true, glow: 0.3 }), TOSS);
  private toss = Array.from({ length: TOSS }, () => ({ vx: 0, vy: 0, vz: 0 }));
  private started = false;

  constructor(private host: HTMLElement) {
    host.prepend(renderer().domElement);
    for (const m of [this.dust, this.flung]) { m.frustumCulled = false; m.visible = false; this.scene.add(m); }
    this.scene.background = new T.Color('#241a38');
    this.sun.position.set(-5, 10, 9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 1024);
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -14, right: 14, top: 7, bottom: -6, near: 1, far: 30 });
    this.beam.position.set(0, 11, 8);
    this.beam.target.position.set(0, 1.4, -0.4);
    this.scene.add(this.sky, this.sun, this.beam, this.beam.target);
    this.hall();
    this.dais();
    const coin = new T.CylinderGeometry(0.085, 0.085, 0.025, 12);
    this.rain = new T.InstancedMesh(coin, mat(GOLD, { metal: true, glow: 0.25 }), RAIN);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    for (let i = 0; i < RAIN; i++) this.drops.push({ x: (Math.random() - 0.5) * 9, y: 5 + Math.random() * 6, z: Math.random() * 3 - 1, v: 3.4 + Math.random() * 2, s: Math.random() * 6 });
    this.scene.add(this.rain);
  }

  private hall() {
    const g = new T.Group(), stone = '#5a4a78', dark = '#46395f', trim = '#8571ab', gold = mat(GOLD, { metal: true });
    const floor = new T.Mesh(new T.PlaneGeometry(60, 20).rotateX(-PI / 2), new T.MeshStandardMaterial({ map: floorMap(), roughness: 0.45 }));
    floor.position.z = 4;
    floor.receiveShadow = true;
    box(g, dark, [0, 4, -4.1], [60, 9, 0.4]);
    box(g, trim, [0, 0.2, -3.85], [60, 0.4, 0.2]);
    // The runner, up to the foot of the dais.
    box(g, '#a4243b', [0, 0.012, 5], [2.3, 0.02, 9]);
    for (const x of [-1.08, 1.08]) box(g, gold, [x, 0.016, 5], [0.08, 0.026, 9]);
    for (let i = -5; i <= 5; i++) {
      const x = i * 4 + (i === 0 ? 99 : 0);
      if (i) {
        tube(g, stone, [x, 3, -3.3], 0.42, 0.38, 6);
        tube(g, trim, [x, 0.22, -3.3], 0.6, 0.52, 0.44);
        ring(g, trim, [x, 3.7, -3.3], 0.42, 0.07, [PI / 2, 0, 0]);
        // A torch on every column.
        tube(g, '#3a2a1c', [x, 2.3, -2.8], 0.05, 0.11, 0.42, [0.3, 0, 0]);
        const f = new T.Group();
        f.position.set(x, 2.6, -2.72);
        cone(f, mat('#ff7a1a', { glow: 1.1 }), [0, 0.15, 0], 0.13, 0.42);
        cone(f, mat('#ffe07a', { glow: 1.4 }), [0, 0.1, 0.06], 0.075, 0.26);
        this.scene.add(f);
        let l: T.PointLight | undefined;
        if (Math.abs(i) === 1) { l = new T.PointLight('#ff9a45', 9, 9, 1.6); l.position.set(x, 2.8, -2.1); this.scene.add(l); }
        this.flames.push({ m: f, l, s: i * 1.7 });
      }
      // Between columns, a banner or a tall window by turns.
      const m = i * 4 + 2;
      if (Math.abs(m) > 21) continue;
      if (Math.floor(Math.abs(m) / 4) % 2 === 0) {
        box(g, '#a4243b', [m, 2.5, -3.82], [1.3, 2.7, 0.05]);
        cone(g, '#a4243b', [m, 0.95, -3.82], 0.65, 0.5, [PI, 0, 0], 0.05);
        box(g, gold, [m, 3.88, -3.78], [1.6, 0.1, 0.1]);
        box(g, gold, [m, 2.38, -3.77], [0.72, 0.16, 0.04]);
        for (const s of [-1, 0, 1]) cone(g, gold, [m + s * 0.25, 2.62, -3.77], 0.14, 0.42, [0, 0, 0], 0.15);
      } else {
        const glass = mat('#8ec5ff', { glow: 0.55 });
        box(g, trim, [m, 2.2, -3.84], [1.36, 2.6, 0.06]);
        ball(g, trim, [m, 3.5, -3.84], [0.68, 0.68, 0.04]);
        box(g, glass, [m, 2.2, -3.8], [1.12, 2.4, 0.05]);
        ball(g, glass, [m, 3.42, -3.8], [0.56, 0.56, 0.04]);
        box(g, trim, [m, 2.5, -3.76], [0.07, 3, 0.05]);
        for (const y of [1.6, 2.5, 3.3]) box(g, trim, [m, y, -3.76], [1.12, 0.06, 0.05]);
      }
    }
    g.traverse((o) => { o.receiveShadow = true; });
    // Hundreds of still pieces: welded into a handful.
    const hall = weld({ root: g, pose: () => {} }).root;
    hall.traverse((o) => { o.castShadow = false; });
    this.scene.add(floor, hall);
  }
  private dais() {
    const gold = mat(GOLD, { metal: true });
    for (let i = 0; i < 6; i++) {
      const s = new T.Group(), r = 2.25 - i * 0.17;
      tube(s, i % 2 ? '#8f7cba' : '#7a68a3', [0, STEP / 2, 0], r, r, STEP);
      ring(s, gold, [0, STEP - 0.01, 0], r, 0.03, [PI / 2, 0, 0]);
      s.children.forEach((o) => { o.receiveShadow = true; o.castShadow = true; });
      s.position.z = -1;
      s.scale.z = 0.75;
      this.slabs.push(s);
      this.scene.add(s);
    }
    const g = new T.Group(), red = '#a4243b';
    box(g, gold, [0, 0.21, 0], [1.5, 0.42, 1.05]);
    box(g, red, [0, 0.4, 0.06], [1.14, 0.1, 0.98]);
    box(g, gold, [0, 1.35, -0.5], [1.5, 2.1, 0.16]);
    box(g, red, [0, 1.35, -0.43], [1.2, 1.9, 0.1]);
    ball(g, gold, [0, 2.4, -0.5], [0.75, 0.5, 0.08]);
    ball(g, red, [0, 2.32, -0.44], [0.6, 0.42, 0.08]);
    ball(g, '#4cc9f0', [0, 2.72, -0.42], [0.13, 0.13, 0.08]);
    for (const s of [-1, 1]) {
      box(g, gold, [s * 0.68, 0.72, 0.02], [0.16, 0.12, 0.95]);
      box(g, gold, [s * 0.68, 0.5, 0.42], [0.13, 0.45, 0.13]);
      ball(g, '#ef476f', [s * 0.68, 0.82, 0.45], 0.1);
      cone(g, gold, [s * 0.72, 2.65, -0.5], 0.12, 0.5);
      ball(g, gold, [s * 0.72, 2.92, -0.5], 0.09);
    }
    this.throne.add(weld({ root: g, pose: () => {} }).root);
    this.throne.position.z = -1;
    this.spare.position.set(0, SEAT + 0.17, 0.12);
    this.throne.add(this.spare);
    this.scene.add(this.throne);
    for (const side of [1, -1]) {
      const heap = new T.Group(), coins = new T.InstancedMesh(new T.CylinderGeometry(0.1, 0.1, 0.03, 12), mat(GOLD, { metal: true, glow: 0.18 }), COINS);
      ball(heap, mat('#e0a020', { metal: true }), [0, 0, 0], [0.86, 0.62, 0.62]);
      for (let i = 0; i < COINS; i++) {
        const a = i * 2.4, u = (i + 0.5) / COINS, r = Math.sqrt(u), y = Math.sqrt(Math.max(0, 1 - u));
        M.compose(V.set(Math.cos(a) * r * 0.9, y * 0.64 + 0.02, Math.sin(a) * r * 0.66), Q.setFromEuler(E.set(Math.sin(i * 7) * 0.7, i, Math.cos(i * 5) * 0.7)), ONE);
        coins.setMatrixAt(i, M);
      }
      coins.castShadow = true;
      heap.add(coins);
      heap.position.set(side * 2.95, 0, -0.2);
      heap.scale.setScalar(0.001);
      this.heaps.push({ g: heap, size: 0 });
      this.scene.add(heap);
    }
  }

  set(c: Court) {
    if (c.payday && !this.court.payday) this.payday = this.t;
    if (!c.payday) this.payday = -1;
    if (c.held && !this.court.held) { this.heldAt = this.t; this.puffs.forEach((p, i) => { const a = (i / PUFFS) * PI * 2; p.x = Math.cos(a) * 2.1; p.z = Math.sin(a) * 1.35 - 0.7; }); this.toss.forEach((q) => { q.vx = (Math.random() - 0.5) * 3.4; q.vy = 3.6 + Math.random() * 2.8; q.vz = Math.random() * 1.6; }); }
    this.court = c;
    const here = new Set(c.players.map((p) => p.id));
    for (const [id, a] of this.actors) if (!here.has(id)) { this.scene.remove(a.root); this.actors.delete(id); }
    c.players.forEach((p, i) => {
      const key = `${p.avatar}|${p.color}|${(p.look ?? []).join()}`;
      let a = this.actors.get(p.id);
      if (!a || a.key !== key) {
        if (a) this.scene.remove(a.root);
        // Hats off in the throne room: the crown goes there.
        const raw = buildCharacter({ ...p, look: p.look?.filter((id) => COSMETIC_BY_ID[id]?.slot !== 'hat') });
        const head = raw.root.children[0].children[0], rig = weld(raw), crown = crownModel(), tool = toolModel(i % 3), root = new T.Group();
        crown.position.y = 0.42;
        crown.visible = false;
        head.add(crown);
        tool.position.set(0.56, 0, 0.12);
        tool.traverse((o) => { o.castShadow = true; });
        root.add(rig.root, tool);
        this.scene.add(root);
        a = { p, key, rig, root, crown, tool, x: a?.x ?? NaN, y: a?.y ?? 0, z: a?.z ?? 0, tx: 0, tz: 0, yaw: 0, crowned: a?.crowned ?? 0, seed: i * 1.7, mood: 'idle', since: 0 };
        this.actors.set(p.id, a);
      }
      const mood = c.mood[p.id] ?? 'idle';
      if (mood !== a.mood) { a.mood = mood; a.since = this.t + Math.random() * 0.4; }
    });
    this.order = c.players.map((p) => p.id);
    this.place();
  }
  /** The mob in two halves, either side of the throne, in two loose rows. */
  private place() {
    const mob = this.order.filter((id) => id !== this.court.king), side = Math.ceil(mob.length / 2), near = 4.2;
    const gap = clamp((this.half - 0.75 - near) / Math.max(1, side - 1), 0.4, 1.75);
    mob.forEach((id, i) => {
      const a = this.actors.get(id)!, k = Math.floor(i / 2);
      a.tx = (i % 2 ? 1 : -1) * (near + k * gap);
      a.tz = gap < 1.3 && k % 2 ? -1.15 : 0.15;
    });
    const king = this.court.king ? this.actors.get(this.court.king) : undefined;
    if (king) { king.tx = 0; king.tz = -0.8; }
    for (const [id, a] of this.actors) {
      if (!Number.isNaN(a.x)) continue;
      a.x = a.tx;
      a.z = a.tz;
      if (id !== this.court.king) continue;
      // The very first king comes up the carpet.
      if (this.court.coronation) { a.x = -this.half * 0.55; a.z = 1.6; } else a.crowned = 1;
    }
  }
  /** Where a name goes: under their feet, or on the front of the dais. */
  spot(id: string): { x: number; y: number; on: boolean } | null {
    const a = this.actors.get(id);
    if (!a) return null;
    const ruling = id === this.court.king && a.x === a.tx;
    const v = V.set(a.x, ruling ? 0.02 : -0.08, ruling ? 0.75 : a.z + 0.35).project(this.cam);
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, on: Math.abs(v.x) < 1 };
  }

  draw(dt: number, calm: boolean) {
    this.t += dt;
    const w = this.host.clientWidth, h = this.host.clientHeight, r = renderer(), t = this.t, c = this.court;
    if (!w || !h) return;
    const steps = clamp(c.streak, 0, 5), ease = (from: number, to: number, speed: number) => (calm || !this.started ? to : from + (to - from) * Math.min(1, dt * speed));
    this.top = ease(this.top, STEP * (1 + steps), 3.2);
    if (w !== this.w || h !== this.h || Math.abs(this.top - this.framed) > 0.004) {
      this.framed = this.top;
      this.w = w;
      this.h = h;
      r.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
      if (r.domElement.width !== Math.floor(w * r.getPixelRatio()) || r.domElement.height !== Math.floor(h * r.getPixelRatio())) r.setSize(w, h, false);
      this.cam.aspect = w / h;
      // A thin strip moves in on the people and lets the ceiling go, but never the crown.
      const tall = Math.max(clamp(3.6 + (h / window.innerHeight - 0.2) * 9, 3.6, 5), 3.4 + this.top), d = tall / 2 / Math.tan((this.cam.fov * PI) / 360);
      this.half = (tall / 2) * this.cam.aspect;
      this.eye = tall * 0.4 + 2.2;
      this.cam.position.set(0, this.eye, d);
      this.cam.lookAt(0, tall * 0.4 - 0.16, 0);
      this.cam.updateProjectionMatrix();
      this.place();
    }
    // The floor shakes as the next step comes up.
    const held = t - this.heldAt, jolt = calm || held > 1.1 ? 0 : (1 - held / 1.1) ** 2;
    this.cam.position.x = jolt * Math.sin(t * 61) * 0.09;
    this.cam.position.y = this.eye + jolt * Math.sin(t * 73) * 0.07;
    this.dust.visible = !calm && held < 1.5;
    if (this.dust.visible) {
      const u = held / 1.5;
      (this.dust.material as T.MeshStandardMaterial).opacity = 0.55 * (1 - u);
      this.puffs.forEach((p, i) => this.dust.setMatrixAt(i, M.compose(V.set(p.x * (1 + u * 0.7), 0.12 + u * 0.55, p.z * (1 + u * 0.5) + 0.2), Q.identity(), P.setScalar(0.35 + u * (1.3 + (i % 3) * 0.3)))));
      this.dust.instanceMatrix.needsUpdate = true;
    }
    this.flung.visible = !calm && held < 1.9;
    if (this.flung.visible) {
      this.toss.forEach((q, i) => {
        const y = 0.7 + q.vy * held - 4.9 * held * held;
        this.flung.setMatrixAt(i, M.compose(V.set((i % 2 && c.risky ? -1 : 1) * this.heaps[0].g.position.x + q.vx * held, Math.max(0.03, y), 0.2 + q.vz * held), Q.setFromEuler(E.set(y > 0.03 ? t * 9 + i : 0, i, 0)), ONE));
      });
      this.flung.instanceMatrix.needsUpdate = true;
    }
    this.cam.updateMatrixWorld();
    this.slabs.forEach((s, i) => { s.position.y = Math.min(STEP * i, this.top - STEP) - (i > steps && this.top <= STEP * i + 0.001 ? 0.02 : 0); s.visible = this.top > STEP * i + 0.02; });
    this.throne.position.y = this.top;
    this.heaps.forEach((p, i) => {
      p.size = ease(p.size, i && !c.risky ? 0 : steps ? 0.4 + steps * 0.17 : 0, 4);
      p.g.scale.setScalar(Math.max(0.001, p.size));
      p.g.visible = p.size > 0.03;
    });
    this.red = ease(this.red, c.risky ? 1 : 0, 2);
    this.sky.color.set('#e9ddff').lerp(RED, this.red * 0.75);
    this.beam.color.set('#ffe9b0').lerp(RED, this.red * 0.5);
    for (const f of this.flames) {
      const k = calm ? 1 : 1 + Math.sin(t * 11 + f.s) * 0.12 + Math.sin(t * 17.3 + f.s * 2) * 0.09;
      f.m.scale.set(1, k, 1);
      if (f.l) f.l.intensity = 9 * k;
    }
    for (const [id, a] of this.actors) {
      const king = id === c.king, dx = a.tx - a.x, dz = a.tz - a.z, far = Math.hypot(dx, dz), go = far > 0.05 && !calm;
      let yaw = king ? 0 : (a.x < 0 ? 1 : -1) * 0.5 + Math.sin(t * 0.5 + a.seed) * 0.1;
      if (go) {
        const v = Math.min(far, dt * clamp(far * 1.5, 2.2, 5));
        a.x += (dx / far) * v;
        a.z += (dz / far) * v;
        yaw = Math.atan2(dx, dz);
      } else { a.x = a.tx; a.z = a.tz; }
      // Up onto the seat over the last stretch, and down the same way.
      const rise = clamp(1.45 - Math.hypot(a.x, (a.z + 0.8) * 0.8), 0, 1);
      a.y = (this.top + SEAT) * rise * rise * (3 - 2 * rise);
      a.yaw += (yaw - a.yaw) * (calm ? 1 : Math.min(1, dt * 8));
      a.crowned = king && !go ? (calm ? 1 : Math.min(1, a.crowned + dt / 0.9)) : king ? 0 : Math.max(0, a.crowned - dt * 3);
      const late = t < a.since;
      let mood: Mood = go ? 'walk' : late ? 'idle' : a.mood === 'clap' && t > a.since + 2.4 ? 'idle' : a.mood;
      if (king && !go && a.crowned < 1) mood = 'idle';
      if (king && c.held === 2 && held < 1.4) mood = 'shock';
      a.rig.pose(calm ? 0.6 : t + a.seed, calm && mood !== 'sad' ? 'idle' : mood);
      a.root.position.set(a.x, a.y, a.z);
      a.root.rotation.y = a.yaw;
      // The crown comes down from the rafters.
      a.crown.visible = king ? a.crowned > 0 : false;
      const drop = 1 - a.crowned;
      a.crown.position.y = 0.42 + drop * drop * 3;
      a.crown.rotation.y = drop * 5;
      // A close one: it nearly comes off.
      const wobble = king && c.held === 2 && !calm && held < 3 ? Math.exp(-held * 1.3) : 0;
      a.crown.rotation.z = Math.sin(held * 12) * 0.62 * wobble;
      a.crown.position.x = Math.sin(held * 12) * 0.16 * wobble;
      a.crown.position.y += wobble * 0.12 * Math.abs(Math.sin(held * 12));
      a.tool.visible = !king && a.crowned === 0;
      const shake = mood === 'cheer' && !calm ? 1 : 0;
      a.tool.position.y = shake * (0.22 + Math.sin(t * 11 + a.seed) * 0.16);
      a.tool.rotation.z = mood === 'sad' ? -0.5 : -0.08 + shake * Math.sin(t * 8) * 0.1;
    }
    // With no one to wear it, the crown waits on the seat.
    this.spare.visible = !c.king;
    this.spare.rotation.y = calm ? 0 : t * 0.5;
    this.rain.visible = this.payday >= 0 && !calm;
    if (this.rain.visible) {
      const age = t - this.payday;
      this.drops.forEach((d, i) => {
        if (d.y < 0.03 && age < 5) d.y = 5.5 + Math.random() * 3;
        d.y = Math.max(0.02, d.y - d.v * dt);
        const flying = d.y > 0.03;
        this.rain.setMatrixAt(i, M.compose(V.set(d.x, d.y, d.z + 0.6), Q.setFromEuler(E.set(flying ? t * 7 + d.s : 0, d.s, flying ? t * 4 : 0)), ONE));
      });
      this.rain.instanceMatrix.needsUpdate = true;
    }
    this.started = true;
    r.render(this.scene, this.cam);
  }
  dispose() {
    this.sun.shadow.dispose();
    this.scene.traverse((o) => { if ((o as T.InstancedMesh).isInstancedMesh) (o as T.InstancedMesh).dispose(); });
    renderer().domElement.remove();
  }
}
const V = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), ONE = new T.Vector3(1, 1, 1), RED = new T.Color('#ff5a4a'), P = new T.Vector3();
