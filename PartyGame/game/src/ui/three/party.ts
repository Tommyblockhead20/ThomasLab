// A little 3D stage for the players' characters: the lobby they walk into, and the podium at the end of a game.
// ui/PartyStage.tsx puts it on the page and hangs the name labels on it.
import * as T from 'three';
import type { PlayerInfo } from '../../../shared/types';
import type { Mood, Rig } from '../character-models';
import { character } from '../../games/botched/three/people';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (v: number) => { const x = clamp(v, 0, 1); return x * x * (3 - 2 * x); };
const springy = (v: number) => { const x = clamp(v, 0, 1); return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };

/** Metres of height the podium's camera takes in. */
const TALL = 6.1;
let gl: T.WebGLRenderer | null = null;
function renderer() {
  if (gl) return gl;
  gl = new T.WebGLRenderer({ antialias: true, alpha: true });
  gl.setClearColor(0, 0);
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.domElement.className = 'party-gl';
  return gl;
}

export interface Guest { p: PlayerInfo; /** Podium: finishing place (1 is best). */ rank?: number; /** Cast: how they feel. */ mood?: Mood }
interface Actor { feel: Mood | null;  rig: Rig; key: string; root: T.Group; x: number; z: number; y: number; tx: number; tz: number; yaw: number; mood: Mood; until: number; born: number; leaving: boolean; rank: number; off: boolean; seed: number; step: number }
interface Step { mesh: T.Mesh; x: number; tall: number; at: number }

export class Party {
  private scene = new T.Scene();
  private cam = new T.PerspectiveCamera(22, 4, 0.1, 100);
  private actors = new Map<string, Actor>();
  private steps: Step[] = [];
  private floor: T.Mesh;
  private confetti: T.InstancedMesh | null = null;
  private bits: { x: number; y: number; z: number; v: number; s: number; r: number }[] = [];
  private t = 0;
  private w = 0;
  private h = 0;
  private order = '';
  /** Half of what the camera can see across, in metres. */
  private half = 8;

  /** How far out from the middle the podium and its first neighbours reach. */
  private span = 5;
  constructor(private host: HTMLElement, private mode: 'lobby' | 'podium' | 'cast', private accent: string) {
    host.prepend(renderer().domElement);
    const sun = new T.DirectionalLight('#fff1dc', 2.5), rim = new T.DirectionalLight('#9ec5ff', 1.3);
    sun.position.set(-4, 9, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 1024);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 7, bottom: -5, near: 1, far: 30 });
    sun.shadow.normalBias = 0.03;
    rim.position.set(5, 4, -6);
    this.scene.add(sun, rim, new T.HemisphereLight('#ffffff', '#8b7fb0', 1.7));
    this.floor = new T.Mesh(new T.PlaneGeometry(80, 14).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.28 }));
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
    if (mode === 'podium') {
      this.confetti = new T.InstancedMesh(new T.PlaneGeometry(0.11, 0.07), new T.MeshBasicMaterial({ side: T.DoubleSide }), 170);
      const c = new T.Color();
      for (let i = 0; i < 170; i++) {
        this.bits.push({ x: (Math.random() - 0.5) * 20, y: 5 + Math.random() * 9, z: (Math.random() - 0.5) * 5, v: 0.8 + Math.random() * 1.1, s: Math.random() * 6, r: 2 + Math.random() * 5 });
        this.confetti.setColorAt(i, c.set(['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f15bb5', '#ffffff'][i % 6]));
      }
      this.confetti.frustumCulled = false;
      this.scene.add(this.confetti);
    }
  }

  /** Who is here. Newcomers walk in, and anyone gone walks off. */
  set(guests: Guest[]) {
    const here = new Set(guests.map((g) => g.p.id));
    for (const [id, a] of this.actors) if (!here.has(id) && !a.leaving) { a.leaving = true; a.tx = a.x < 0 ? -this.half - 3 : this.half + 3; }
    for (const { p, rank, mood } of guests) {
      const key = `${p.avatar}|${p.color}|${(p.look ?? []).join()}`;
      let a = this.actors.get(p.id);
      if (a && a.key !== key) {
        // A new outfit: same spot, with a little twirl to show it off.
        this.scene.remove(a.root);
        const rig = character(p);
        Object.assign(a, { rig, key, root: new T.Group().add(rig.root), mood: 'dance', until: this.t + 1.6 });
        this.scene.add(a.root);
      }
      if (!a) {
        const rig = character(p), side = this.actors.size % 2 ? 1 : -1;
        a = { feel: null, rig, key, root: new T.Group().add(rig.root), x: side * (this.half + 2.5), z: 0, y: 0, tx: 0, tz: 0, yaw: 0, mood: 'idle', until: 0, born: this.t, leaving: false, rank: 0, off: false, seed: Math.random() * 100, step: 0 };
        this.scene.add(a.root);
        this.actors.set(p.id, a);
      }
      a.leaving = false;
      a.off = !p.connected;
      a.rank = rank ?? 0;
      if (mood && mood !== a.feel) a.until = this.t + Math.random() * 0.5;
      a.feel = mood ?? null;
    }
    this.order = guests.map((g) => g.p.id).join();
    this.place();
    // Newcomers walk in from the side they will stand on.
    for (const a of this.actors.values()) if (a.born === this.t && !a.step && Math.abs(a.x) > this.half) a.x = (a.tx < 0 ? -1 : 1) * (this.half + 1 + Math.random() * 1.5);
  }
  private place() {
    const ids = this.order ? this.order.split(',') : [];
    if (this.mode !== 'podium') {
      const gap = Math.min(this.mode === 'cast' ? 3.6 : 2.7, ((this.half - 0.9) * 2) / Math.max(1, ids.length - 1));
      ids.forEach((id, i) => { const a = this.actors.get(id)!; a.tx = (i - (ids.length - 1) / 2) * gap; a.tz = gap < 1.25 && i % 2 ? -0.75 : 0; });
      return;
    }
    // Podium: first in the middle (or as near as an even number allows), second to its left, third to its right, and so on out; everyone else on the floor beside it.
    const top = ids.filter((id) => { const r = this.actors.get(id)!.rank; return r >= 1 && r <= 3; }).slice(0, 5), rest = ids.filter((id) => !top.includes(id));
    if (!this.steps.length)
      top.forEach((id, i) => {
        const r = this.actors.get(id)!.rank, tall = [0, 2.35, 1.8, 1.3][r], x = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 1.95 + (top.length % 2 ? 0 : 0.975);
        const mesh = new T.Mesh(new T.BoxGeometry(1.85, 1, 1.7).translate(0, 0.5, 0), new T.MeshStandardMaterial({ color: new T.Color(this.accent).lerp(new T.Color(['', '#ffd34d', '#dfe6ee', '#e0975a'][r]), 0.75), roughness: 0.35, metalness: 0.25 }));
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.position.set(x, 0, 0);
        mesh.scale.y = 0.001;
        this.scene.add(mesh);
        this.steps.push({ mesh, x, tall, at: [0, 2.3, 1.2, 0.3][r] });
      });
    top.forEach((id, i) => { const a = this.actors.get(id)!, s = this.steps[i]; if (s) { a.tx = a.x = s.x; a.tz = a.z = 0; a.step = i + 1; } });
    const out = this.steps.reduce((m, s) => Math.max(m, Math.abs(s.x)), 0) + 1.8;
    // Ties make for a longer podium: step back again if this one doesn't fit.
    if (out + 1.3 > this.span) { this.span = out + 1.3; this.w = 0; }
    rest.forEach((id, i) => { const a = this.actors.get(id)!, k = Math.floor(i / 2); a.tx = (i % 2 ? 1 : -1) * (out + k * 2.1); a.tz = 0.5 - (k % 2) * 0.5; });
    // Anyone who would be cut off by the edge of a narrow stage sits this one out.
    for (const id of rest) { const a = this.actors.get(id)!; a.root.visible = Math.abs(a.tx) < this.half - 1; }
  }

  /** Where a player's label goes, in page pixels from the stage's top left: under their feet, or on the front of their step. */
  spot(id: string): { x: number; y: number; on: boolean } | null {
    const a = this.actors.get(id);
    if (!a) return null;
    const v = V.set(a.x, a.step ? Math.max(0.52, a.y - 0.42) : -0.12, a.step ? 0.86 : a.z + 0.3).project(this.cam);
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, on: !a.leaving && a.root.visible && (!a.step || a.y > this.steps[a.step - 1].tall * 0.9) };
  }

  draw(dt: number, calm: boolean) {
    this.t += dt;
    const w = this.host.clientWidth, h = this.host.clientHeight, r = renderer(), t = this.t;
    if (!w || !h) return;
    if (w !== this.w || h !== this.h) {
      this.w = w;
      this.h = h;
      r.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
      r.setSize(w, h, false);
      this.cam.aspect = w / h;
      // The cast's page strip is taller than it looks (styles.css), for hats and whatever floats over them.
      const tall = this.mode === 'podium' ? TALL : this.mode === 'cast' ? 4.7 : 3.6, d = tall / 2 / Math.tan((this.cam.fov * Math.PI) / 360);
      this.half = (tall / 2) * this.cam.aspect;
      // A narrow page: step back until the podium and its neighbours fit.
      const need = this.mode === 'podium' ? this.span : 0, far = Math.max(1, need / this.half);
      this.half *= far;
      this.cam.position.set(0, tall * 0.62 * far, d * far);
      this.cam.lookAt(0, this.mode === 'podium' ? tall * 0.39 : this.mode === 'cast' ? tall / 2 - 1.03 : tall * 0.215, 0);
      this.cam.updateProjectionMatrix();
      this.place();
    }
    if (this.mode === 'podium' && !calm) { this.cam.position.x = Math.sin(t * 0.25) * 1.6; this.cam.lookAt(0, TALL * 0.39, 0); }
    this.cam.updateMatrixWorld();
    for (const s of this.steps) s.mesh.scale.y = Math.max(0.001, (calm ? 1 : springy((t - s.at) / 0.55)) * s.tall);
    for (const [id, a] of this.actors) {
      const dx = a.tx - a.x, dz = a.tz - a.z, far = Math.hypot(dx, dz), go = far > 0.06;
      let mood: Mood = 'idle', yaw = 0;
      if (a.step) {
        const s = this.steps[a.step - 1];
        a.y = s.mesh.scale.y;
        const up = t - s.at;
        // Popping up with the step, a leap of surprise, then the party.
        a.root.visible = up > 0 || calm;
        const hop = up > 0.3 && up < 0.95 && !calm ? Math.sin(((up - 0.3) / 0.65) * Math.PI) * 0.75 : 0;
        a.y += hop;
        mood = up < 0.95 ? 'shock' : a.rank === 1 ? (Math.floor(up / 3.2) % 3 === 2 ? 'cheer' : 'dance') : a.rank === 2 ? (Math.floor(up / 3) % 2 ? 'wave' : 'clap') : Math.floor(up / 3.4) % 2 ? 'clap' : 'wave';
      } else if (go) {
        const v = Math.min(far, dt * (a.leaving ? 4.2 : clamp(far * 1.6, 2.6, 5.5)));
        a.x += (dx / far) * v;
        a.z += (dz / far) * v;
        yaw = Math.atan2(dx, dz);
        mood = 'walk';
        a.until = 0;
        a.born = t;
      } else if (this.mode === 'podium') mood = a.off ? 'sad' : t < 3 ? 'think' : (Math.floor(t / 4 + a.seed) % 4) === 0 ? 'sad' : 'clap';
      else {
        // Just arrived: a wave hello. After that, small things now and then.
        if (a.feel) {
          // Shifts a beat after everyone else does, and claps only for a moment.
          mood = t < a.until ? 'idle' : a.feel === 'clap' && t > a.until + 2.4 ? 'idle' : a.feel;
        } else if (t - a.born < 2.1) mood = 'wave';
        else if (t < a.until) mood = a.mood;
        else if (t > a.until + 3 + ((a.seed * 7 + Math.floor(t / 5)) % 9)) { a.mood = (['dance', 'wave', 'clap', 'cheer', 'think', 'dance'] as Mood[])[Math.floor(a.seed + t) % 6]; a.until = t + 2.2; }
        if (a.off) mood = 'sad';
        yaw = Math.sin(t * 0.4 + a.seed) * 0.35;
      }
      if (a.leaving && !go) { this.scene.remove(a.root); this.actors.delete(id); continue; }
      let turn = yaw - a.yaw;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      a.yaw += turn * Math.min(1, dt * 9);
      a.rig.pose(calm ? 0.6 : t + a.seed, calm && mood !== 'sad' ? 'idle' : mood);
      a.root.position.set(a.x, a.y, a.z);
      a.root.rotation.y = a.yaw;
    }
    if (this.confetti && t > 2.2 && !calm) {
      this.bits.forEach((b, i) => {
        b.y -= b.v * dt;
        if (b.y < -0.2) { b.y = 6 + Math.random() * 2; b.x = (Math.random() - 0.5) * this.half * 2; }
        this.confetti!.setMatrixAt(i, M.compose(V.set(b.x + Math.sin(t * 1.4 + b.s) * 0.3, b.y, b.z), Q.setFromEuler(E.set(t * b.r, b.s, t * b.r * 0.7)), ONE));
      });
      this.confetti.instanceMatrix.needsUpdate = true;
    } else if (this.confetti) this.confetti.count = calm ? 0 : 170;
    if (this.confetti) this.confetti.visible = t > 2.2 && !calm;
    r.render(this.scene, this.cam);
  }
  dispose() {
    this.steps.forEach((s) => { s.mesh.geometry.dispose(); (s.mesh.material as T.Material).dispose(); });
    this.scene.traverse((o) => { const l = o as T.DirectionalLight; if (l.isDirectionalLight) l.shadow.dispose(); });
    renderer().domElement.remove();
  }
}
const V = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), ONE = new T.Vector3(1, 1, 1);
