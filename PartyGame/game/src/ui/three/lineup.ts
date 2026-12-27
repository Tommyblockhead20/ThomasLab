// A police lineup in 3D: people in a row against a height chart, one column each. For a reveal the lights go down, a spotlight
// hunts along the row and stops on the culprit, and (with `cage`) the bars come down. ui/LineupStage.tsx puts it on the page.
import * as T from 'three';
import { mat } from '../character-shapes';
import type { Mood, Rig } from '../character-models';
import { weld } from '../../games/botched/three/people';

export interface Standing {
  id: string;
  /** Rebuilt when this changes. */
  key: string;
  build: () => Rig;
  /** `out`: ruled out, so they walk off. `guilty`: the one the spotlight finds. */
  state?: 'in' | 'out' | 'guilty';
  mood?: Mood;
}
export interface LineupLook { wall: string; stripe: string; floor: string; /** Bars drop round the guilty one. */ cage?: boolean; /** Metres of height shown. */ tall?: number }
interface Actor { rig: Rig; key: string; root: T.Group; x: number; z: number; mood: Mood; state: Standing['state']; seed: number; back: number; /** Ruled-out people stand a moment before they go. */ wait: number; cage?: T.Group }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Seconds the spotlight hunts before it settles. */
const HUNT = 1.9;
let gl: T.WebGLRenderer | null = null;
function renderer() {
  if (gl) return gl;
  gl = new T.WebGLRenderer({ antialias: true, alpha: true });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.domElement.className = 'party-gl';
  return gl;
}

export class Lineup {
  private scene = new T.Scene();
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  private actors = new Map<string, Actor>();
  private order: string[] = [];
  private room = new T.Group();
  private sky = new T.HemisphereLight('#ffffff', '#5d6478', 1.5);
  private sun = new T.DirectionalLight('#fff3dc', 2);
  private spot = new T.SpotLight('#fff4d0', 0, 30, 0.2, 0.45, 0);
  /** For everyone after the first, when several are picked out. */
  private more = Array.from({ length: 5 }, () => new T.SpotLight('#fff4d0', 0, 30, 0.13, 0.5, 0));
  private t = 0;
  private w = 0;
  private h = 0;
  private half = 5;
  /** When the hunt began; null while nobody is guilty. */
  private hunt: number | null = null;
  private dark = 0;

  constructor(private host: HTMLElement, private look: LineupLook) {
    host.prepend(renderer().domElement);
    this.sun.position.set(-3, 9, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 1024);
    this.sun.shadow.normalBias = 0.03;
    this.spot.position.set(0, 7, 9);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(1024, 1024);
    this.spot.shadow.normalBias = 0.03;
    this.scene.add(this.room, this.sky, this.sun, this.spot, this.spot.target, ...this.more, ...this.more.map((m) => m.target));
  }
  set(people: Standing[]) {
    const here = new Set(people.map((p) => p.id));
    for (const [id, a] of this.actors) if (!here.has(id)) { this.scene.remove(a.root); this.actors.delete(id); }
    for (const p of people) {
      let a = this.actors.get(p.id);
      if (!a || a.key !== p.key) {
        if (a) this.scene.remove(a.root);
        const rig = weld(p.build()), root = new T.Group();
        root.add(rig.root);
        this.scene.add(root);
        a = { rig, key: p.key, root, x: a?.x ?? NaN, z: 0, mood: 'idle', state: 'in', seed: this.actors.size * 1.37, back: 0, wait: 0 };
        this.actors.set(p.id, a);
      }
      a.state = p.state ?? 'in';
      a.mood = p.mood ?? 'idle';
    }
    this.order = people.map((p) => p.id);
    // Some are about to be sent off, so everyone is already in place.
    if (people.some((p) => p.state === 'out')) people.forEach((p, i) => { const a = this.actors.get(p.id)!; if (Number.isNaN(a.x)) { a.x = this.column(i); a.wait = this.t + 1.5 + Math.random() * 0.5; } });
    const guilty = people.some((p) => p.state === 'guilty');
    if (guilty && this.hunt === null) this.hunt = this.t;
    if (!guilty) this.hunt = null;
  }
  private column(i: number) { return ((i + 0.5) / Math.max(1, this.order.length) - 0.5) * this.half * 2; }
  private build() {
    const { look, half } = this, tall = look.tall ?? 2.75;
    this.room.clear();
    const flat = (c: string, w: number, h: number, at: [number, number, number], lie = false) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ color: c, roughness: 0.95 }));
      m.position.set(...at);
      if (lie) m.rotation.x = -Math.PI / 2;
      m.receiveShadow = true;
      this.room.add(m);
    };
    flat(look.wall, half * 2 + 2, tall + 3, [0, (tall + 3) / 2, -1.5]);
    flat(look.floor, half * 2 + 2, 8, [0, 0, 2.4], true);
    // The height chart: a line every half metre, bold on the whole ones.
    for (let y = 0.5; y < tall + 0.4; y += 0.25) flat(look.stripe, half * 2 + 2, y % 1 === 0 ? 0.045 : y % 0.5 === 0 ? 0.03 : 0.012, [0, y, -1.49]);
  }

  draw(dt: number, calm: boolean) {
    this.t += dt;
    const w = this.host.clientWidth, h = this.host.clientHeight, r = renderer(), t = this.t, tall = this.look.tall ?? 2.75;
    if (!w || !h) return;
    if (w !== this.w || h !== this.h) {
      this.w = w;
      this.h = h;
      r.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
      r.setSize(w, h, false);
      this.half = ((tall / 2) * w) / h;
      Object.assign(this.cam, { left: -this.half, right: this.half, top: tall / 2, bottom: -tall / 2 });
      this.cam.position.set(0, tall / 2 + 1.9, 10);
      this.cam.lookAt(0, tall / 2 - 0.12, 0);
      this.cam.updateProjectionMatrix();
      Object.assign(this.sun.shadow.camera, { left: -this.half - 1, right: this.half + 1, top: 4, bottom: -4, near: 1, far: 24 });
      this.sun.shadow.camera.updateProjectionMatrix();
      this.build();
    }
    const since = this.hunt === null ? -1 : t - this.hunt, found = since > (calm ? 0 : HUNT);
    const who = this.order.findIndex((id) => this.actors.get(id)!.state === 'guilty');
    // Lights down for the hunt; half up again once it is over.
    const want = since < 0 ? 0 : found && since > HUNT + 2.6 ? 0.55 : 1;
    this.dark += (want - this.dark) * Math.min(1, dt * 5);
    this.sky.intensity = 1.5 - this.dark * 1.28;
    this.sun.intensity = 2 - this.dark * 1.85;
    this.spot.intensity = this.dark * 11;
    if (who >= 0) {
      const home = this.column(who), u = clamp(since / HUNT, 0, 1);
      // Swings along the row, narrowing in on the one it wants.
      const x = found ? home : home + Math.sin(u * 13) * (1 - u) ** 1.1 * this.half * 1.25;
      this.spot.target.position.x = clamp(x, -this.half, this.half);
      this.spot.target.position.y = 0.95;
      this.spot.position.x = this.spot.target.position.x * 0.8;
    }
    const others = this.order.map((id, i) => ({ id, i })).filter((x) => x.i !== who && this.actors.get(x.id)!.state === 'guilty');
    this.more.forEach((m, k) => {
      const o = others[k], on = o && since > (calm ? 0 : HUNT + 0.35 * (k + 1));
      m.intensity += ((on ? this.dark * 11 : 0) - m.intensity) * Math.min(1, dt * 14);
      m.visible = !!o;
      if (!o) return;
      m.target.position.set(this.column(o.i), 0.95, 0);
      m.position.set(m.target.position.x * 0.8, 7, 9);
    });
    // A long row stands a little smaller, so hats and dancing keep off the neighbours and the edges.
    const crowd = clamp((this.half * 2) / Math.max(1, this.order.length) / 1.75, 0.75, 1);
    this.order.forEach((id, i) => {
      const a = this.actors.get(id)!, home = this.column(i), gone = a.state === 'out', guilty = a.state === 'guilty';
      if (Number.isNaN(a.x)) a.x = calm ? home : home - this.half * 2 - 1;
      if (gone && t < a.wait) a.x = home;
      const to = gone && t >= a.wait ? this.half + 3 : home, d = to - a.x, go = Math.abs(d) > 0.04;
      if (go) a.x += Math.sign(d) * Math.min(Math.abs(d), dt * (gone ? 3.4 : clamp(Math.abs(d) * 1.5, 3.2, 9)));
      a.root.visible = !(gone && !go);
      a.root.scale.setScalar(crowd);
      // The innocent shuffle back out of the light.
      a.back += ((found && !guilty ? 1 : 0) - a.back) * Math.min(1, dt * 3);
      a.root.position.set(a.x, 0, (gone && go ? 0.9 : 0) - a.back * 0.45);
      a.root.rotation.y = go ? (Math.sign(d) * Math.PI) / 2 : Math.sin(t * 0.5 + a.seed) * 0.12;
      const mood: Mood = go ? 'walk' : guilty && found ? (since > HUNT + 2.2 ? 'sad' : 'shock') : since >= 0 && !found ? 'idle' : found ? (Math.floor(t * 0.4 + a.seed) % 3 ? 'idle' : 'clap') : a.mood;
      a.rig.pose(calm ? 0.6 : t + a.seed, calm ? 'idle' : mood);
      if (this.look.cage && guilty) {
        if (!a.cage) this.scene.add((a.cage = bars()));
        const fall = clamp((since - HUNT - 0.7) / 0.32, 0, 1), rest = since - HUNT - 1.02;
        a.cage.visible = since > HUNT + 0.7 || calm;
        a.cage.position.set(home, (calm ? 0 : (1 - fall * fall) * 4) + (rest > 0 && rest < 0.3 ? Math.sin(rest * 35) * 0.05 * (1 - rest / 0.3) : 0), 0);
      } else if (a.cage) { this.scene.remove(a.cage); a.cage = undefined; }
    });
    r.render(this.scene, this.cam);
  }
  /** Seconds since the spotlight found its mark, or negative while it hasn't. */
  get settled() { return this.hunt === null ? -1 : this.t - this.hunt - HUNT; }
  dispose() {
    this.sun.shadow.dispose();
    this.spot.shadow.dispose();
    renderer().domElement.remove();
  }
}
function bars() {
  const g = new T.Group(), steel = mat('#aeb8c4', { metal: true }), rod = new T.CylinderGeometry(0.035, 0.035, 2.35, 10), n = 16;
  const add = (geo: T.BufferGeometry, x: number, y: number, z: number, flat = false) => { const m = new T.Mesh(geo, steel); m.position.set(x, y, z); if (flat) m.rotation.x = Math.PI / 2; m.castShadow = true; g.add(m); };
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; add(rod, Math.cos(a) * 0.86, 1.18, Math.sin(a) * 0.7); }
  for (const y of [0.05, 2.35]) { const ring = new T.TorusGeometry(0.86, 0.055, 8, 32); add(ring, 0, y, 0, true); g.children.at(-1)!.scale.y = 0.7 / 0.86; }
  return g;
}

// ---------- still pictures of one suspect ----------
let studio: { scene: T.Scene; cam: T.OrthographicCamera } | null = null;
const shots = new Map<string, string>();
/** Head and shoulders, as an image address. */
export function mugshot(key: string, build: () => Rig): string {
  const hit = shots.get(key);
  if (hit) return hit;
  if (!studio) {
    const scene = new T.Scene(), cam = new T.OrthographicCamera(-1.05, 1.05, 1.28, -0.82, 0.1, 30), sun = new T.DirectionalLight('#fff4e0', 2.4), rim = new T.DirectionalLight('#9ec5ff', 1.1);
    sun.position.set(-2, 4, 5);
    rim.position.set(3, 3, -4);
    scene.add(new T.HemisphereLight('#ffffff', '#8b7fb0', 2), sun, rim);
    cam.position.set(0, 1.75, 8);
    cam.lookAt(0, 1.38, 0);
    studio = { scene, cam };
  }
  const r = renderer(), rig = build(), old = r.getSize(new T.Vector2()), ratio = r.getPixelRatio();
  rig.pose(0.6, 'idle');
  rig.root.rotation.y = -0.2;
  studio.scene.add(rig.root);
  r.setPixelRatio(1);
  r.setSize(256, 256, false);
  r.render(studio.scene, studio.cam);
  const url = r.domElement.toDataURL();
  studio.scene.remove(rig.root);
  r.setPixelRatio(ratio);
  if (old.x) r.setSize(old.x, old.y, false);
  shots.set(key, url);
  return url;
}
