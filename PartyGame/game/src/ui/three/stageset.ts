// What the 3D stage sets have in common: one shared renderer, a camera that fits the strip of page it is given, lights, players
// who walk to their marks, and signs with words on. ui/StageSet.tsx puts a set on the page.
import * as T from 'three';
import type { PlayerInfo } from '../../../shared/types';
import type { Mood, Rig } from '../character-models';
import { character } from '../../games/botched/three/people';

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const smooth = (v: number) => { const x = clamp(v, 0, 1); return x * x * (3 - 2 * x); };
/** 0 to 1 with an overshoot, for things that pop up. */
export const springy = (v: number) => { const x = clamp(v, 0, 1); return 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2; };

let gl: T.WebGLRenderer | null = null;
function renderer() {
  if (gl) return gl;
  gl = new T.WebGLRenderer({ antialias: true });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.domElement.className = 'party-gl';
  return gl;
}

export abstract class StageSet<S> {
  protected scene = new T.Scene();
  protected cam = new T.PerspectiveCamera(20, 4, 1, 90);
  protected sky: T.HemisphereLight;
  protected sun: T.DirectionalLight;
  protected t = 0;
  protected w = 0;
  protected h = 0;
  /** Half of what the camera sees across, in metres, where the people stand. */
  protected half = 9;
  /** The first frame has been drawn: from here on things move rather than appear in place. */
  protected started = false;
  /** Metres of height to show, how far the camera looks down, and where it aims (as a share of the height). */
  protected view = { tall: 4.5, lift: 2.4, aim: 0.42 };

  constructor(private host: HTMLElement, colors: { back: string; sky: string; ground: string; sun: string }, power = { sky: 1.4, sun: 2 }) {
    host.prepend(renderer().domElement);
    this.scene.background = new T.Color(colors.back);
    this.sky = new T.HemisphereLight(colors.sky, colors.ground, power.sky);
    this.sun = new T.DirectionalLight(colors.sun, power.sun);
    this.sun.position.set(-5, 10, 9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 1024);
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -14, right: 14, top: 7, bottom: -6, near: 1, far: 32 });
    this.scene.add(this.sky, this.sun);
  }
  abstract set(state: S): void;
  /** The strip changed shape: `half` is up to date. */
  protected abstract place(): void;
  protected abstract step(dt: number, calm: boolean): void;
  /** Where something's label goes, in metres; null if it is not here. */
  protected abstract mark(id: string): [number, number, number] | null;

  spot(id: string): { x: number; y: number; on: boolean } | null {
    const at = this.mark(id);
    if (!at) return null;
    const v = V.set(...at).project(this.cam);
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, on: Math.abs(v.x) < 1 };
  }
  draw(dt: number, calm: boolean) {
    this.t += dt;
    const w = this.host.clientWidth, h = this.host.clientHeight, r = renderer();
    if (!w || !h) return;
    if (w !== this.w || h !== this.h) {
      this.w = w;
      this.h = h;
      r.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
      r.setSize(w, h, false);
      const { tall, lift, aim } = this.view, d = tall / 2 / Math.tan((this.cam.fov * Math.PI) / 360);
      this.cam.aspect = w / h;
      this.half = (tall / 2) * this.cam.aspect;
      this.cam.position.set(0, tall * aim + lift, d);
      this.cam.lookAt(0, tall * aim, 0);
      this.cam.updateProjectionMatrix();
      this.place();
    }
    this.cam.updateMatrixWorld();
    this.step(dt, calm);
    this.started = true;
    r.render(this.scene, this.cam);
  }
  dispose() {
    this.sun.shadow.dispose();
    this.scene.traverse((o) => { if ((o as T.InstancedMesh).isInstancedMesh) (o as T.InstancedMesh).dispose(); });
    renderer().domElement.remove();
  }
}
const V = new T.Vector3();

export interface Actor { p: PlayerInfo; rig: Rig; root: T.Group; x: number; y: number; z: number; tx: number; ty: number; tz: number; face: number; yaw: number; mood: Mood; since: number; seed: number; going: boolean }
/** The players, each on the way to (or standing on) a mark. */
export class Folk {
  readonly all = new Map<string, Actor & { key: string }>();
  constructor(private scene: T.Scene) {}
  set(players: PlayerInfo[], mood: Record<string, Mood>, now: number) {
    const here = new Set(players.map((p) => p.id));
    for (const [id, a] of this.all) if (!here.has(id)) { this.scene.remove(a.root); this.all.delete(id); }
    players.forEach((p, i) => {
      const key = `${p.avatar}|${p.color}|${(p.look ?? []).join()}`;
      let a = this.all.get(p.id);
      if (!a || a.key !== key) {
        if (a) this.scene.remove(a.root);
        const rig = character(p), root = new T.Group().add(rig.root);
        this.scene.add(root);
        a = { p, key, rig, root, x: a?.x ?? NaN, y: a?.y ?? 0, z: a?.z ?? 0, tx: 0, ty: 0, tz: 0, face: 0, yaw: 0, mood: 'idle', since: 0, seed: i * 1.7, going: false };
        this.all.set(p.id, a);
      }
      const m = mood[p.id] ?? 'idle';
      if (m !== a.mood) { a.mood = m; a.since = now + Math.random() * 0.4; }
    });
  }
  /** `ty`: how high the mark is. Newcomers simply appear there. */
  send(id: string, tx: number, tz: number, face = 0, ty = 0) {
    const a = this.all.get(id);
    if (!a) return;
    Object.assign(a, { tx, tz, face, ty });
    if (Number.isNaN(a.x)) Object.assign(a, { x: tx, y: ty, z: tz, yaw: face });
  }
  step(t: number, dt: number, calm: boolean) {
    for (const a of this.all.values()) {
      const dx = a.tx - a.x, dz = a.tz - a.z, far = Math.hypot(dx, dz), go = far > 0.05 && !calm;
      if (go) { const v = Math.min(far, dt * clamp(far * 1.6, 2.4, 6)); a.x += (dx / far) * v; a.z += (dz / far) * v; } else { a.x = a.tx; a.z = a.tz; }
      a.y = calm ? a.ty : a.y + (a.ty - a.y) * Math.min(1, dt * 5);
      const turn = go && far > 0.3 ? Math.atan2(dx, dz) : a.face + (calm ? 0 : Math.sin(t * 0.5 + a.seed) * 0.12);
      a.yaw += (turn - a.yaw) * (calm ? 1 : Math.min(1, dt * 8));
      a.going = go;
      // Claps die away; other moods last.
      const mood: Mood = go ? 'walk' : t < a.since || (a.mood === 'clap' && t > a.since + 2.4) ? 'idle' : a.mood;
      a.rig.pose(calm ? 0.6 : t + a.seed, calm && mood !== 'sad' ? 'idle' : mood);
      a.root.position.set(a.x, a.y, a.z);
      a.root.rotation.y = a.yaw;
    }
  }
}

/** A flat panel with words on it, redrawn only when they change. */
export class Sign {
  readonly mesh: T.Mesh;
  private c: CanvasRenderingContext2D;
  private map: T.CanvasTexture;
  private last = '';
  constructor(w: number, h: number, private px: number, glow = false) {
    const cv = document.createElement('canvas');
    cv.width = px;
    cv.height = Math.round((px * h) / w);
    this.c = cv.getContext('2d')!;
    this.map = new T.CanvasTexture(cv);
    this.map.colorSpace = T.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.mesh = new T.Mesh(new T.PlaneGeometry(w, h), glow ? new T.MeshBasicMaterial({ map: this.map, transparent: true, toneMapped: false }) : new T.MeshStandardMaterial({ map: this.map, transparent: true, roughness: 0.8 }));
  }
  /** `key`: whatever the picture depends on. */
  set(key: string, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
    if (key === this.last) return;
    this.last = key;
    const { width: w, height: h } = this.c.canvas;
    this.c.clearRect(0, 0, w, h);
    this.c.save();
    paint(this.c, w, h);
    this.c.restore();
    this.map.needsUpdate = true;
  }
  dispose() { this.map.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as T.Material).dispose(); }
}
/** Centred words, wrapped and shrunk until they fit the box. */
export function words(c: CanvasRenderingContext2D, text: string, box: { x: number; y: number; w: number; h: number }, font: string, max: number) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let size = max; size >= 12; size -= 4) {
    c.font = font.replace('#', `${size}px`);
    const lines: string[] = [];
    for (const word of text.split(/\s+/)) {
      const next = lines.length ? `${lines.at(-1)} ${word}` : word;
      if (lines.length && c.measureText(next).width <= box.w) lines[lines.length - 1] = next;
      else lines.push(word);
    }
    const step = size * 1.14;
    if (size > 15 && (lines.length * step > box.h || lines.some((l) => c.measureText(l).width > box.w))) continue;
    lines.forEach((l, i) => c.fillText(l, box.x + box.w / 2, box.y + box.h / 2 + (i - (lines.length - 1) / 2) * step));
    return;
  }
}
