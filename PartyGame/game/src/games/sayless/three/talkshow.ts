// Say Less as a late-night talk show, in 3D: the talker at a desk with a microphone, guessers on the sofa, the pot of gold
// between them, and anyone who has got it over on the talker's side. For the finale the Hot Seat rolls into the middle.
// games/sayless/TalkShow.tsx puts it on the page.
import * as T from 'three';
import type { PlayerInfo } from '../../../../shared/types';
import type { Mood } from '../../../ui/character-models';
import { ball, box, cone, mat, PI, ring, tube } from '../../../ui/character-shapes';
import { clamp, Folk, Sign, StageSet, words } from '../../../ui/three/stageset';

export interface ShowState {
  /** Changes with every new step. */
  id: string;
  mode: 'lobby' | 'talk' | 'hot';
  players: PlayerInfo[];
  /** At the desk. */
  talkers: string[];
  /** Got it: standing with the talker, latest last. */
  helpers: string[];
  /** In the Hot Seat. */
  seats: string[];
  /** How full the pot is, 0 to 1. */
  pot: number;
  mood: Record<string, Mood>;
  party: boolean;
}

const PINK = '#ff5d8f', GOLD = '#ffc93c', COINS = 84, FLY = 12, BITS = 140;
const M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), ONE = new T.Vector3(1, 1, 1), C = new T.Color(), RED = new T.Color('#ff5a3c'), WARM = new T.Color('#ffe3ef');
/** Where the talker stands, the jar, and where the sofa starts. */
const DESK = -2.7, JAR = 0.15, SOFA = 2.3, SEAT = 0.4;

export class TalkShow extends StageSet<ShowState> {
  private folk = new Folk(this.scene);
  private show: ShowState | null = null;
  private set3d = new T.Group();
  private desk = new T.Group();
  private jar = new T.Group();
  private coins: T.InstancedMesh;
  private level = 1;
  private flights: { from: T.Vector3; to: string; at: number }[] = [];
  private flying: T.InstancedMesh;
  private sofas: { root: T.Group; key: string }[] = [];
  private throne = new T.Group();
  private flames: T.Object3D[] = [];
  private lamp = new T.PointLight('#ff6a2c', 0, 9, 1.4);
  private windows: T.MeshBasicMaterial;
  private neon = new Sign(3.7, 0.92, 1024, true);
  private confetti: T.InstancedMesh;
  private bits: { x: number; y: number; z: number; v: number; s: number }[] = [];
  private partied = -1;
  private hot = 0;
  private marks = new Map<string, { x: number; y: number; z: number; face: number }>();

  constructor(host: HTMLElement) {
    super(host, { back: '#1d0a24', sky: '#ffe3ef', ground: '#4a2148', sun: '#ffe6c4' }, { sky: 1.25, sun: 1.8 });
    this.view = { tall: 4.3, lift: 1.9, aim: 0.345 };
    this.windows = new T.MeshBasicMaterial({ map: skyline() });
    this.studio();
    const gold = mat(GOLD, { metal: true, glow: 0.2 }), coin = new T.CylinderGeometry(0.105, 0.105, 0.032, 14);
    this.coins = new T.InstancedMesh(coin, gold, COINS);
    for (let i = 0; i < COINS; i++) {
      // Packed in rings, bottom to top, each lying a little differently.
      const layer = Math.floor(i / 7), a = (i % 7) * 0.9 + layer * 0.45, r = i % 7 === 6 ? 0 : 0.26;
      this.coins.setMatrixAt(i, M.compose(V.set(Math.cos(a) * r, 0.1 + layer * 0.087, Math.sin(a) * r), Q.setFromEuler(E.set(Math.sin(i * 5) * 0.35, i, Math.cos(i * 3) * 0.35)), ONE));
    }
    this.jar.add(this.coins);
    this.flying = new T.InstancedMesh(coin, gold, FLY * 6);
    this.flying.frustumCulled = false;
    this.flying.count = 0;
    this.confetti = new T.InstancedMesh(new T.PlaneGeometry(0.12, 0.08), new T.MeshBasicMaterial({ side: T.DoubleSide }), BITS);
    for (let i = 0; i < BITS; i++) {
      this.bits.push({ x: (Math.random() - 0.5) * 16, y: 0, z: Math.random() * 3 - 0.8, v: 1.3 + Math.random() * 1.2, s: Math.random() * 6 });
      this.confetti.setColorAt(i, C.set([PINK, GOLD, '#7ef0a8', '#ffffff', '#b388ff'][i % 5]));
    }
    this.confetti.frustumCulled = false;
    this.confetti.visible = false;
    this.scene.add(this.flying, this.confetti);
  }

  private studio() {
    const g = this.set3d;
    const floor = new T.Mesh(new T.PlaneGeometry(60, 18).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: '#6b2b57', roughness: 0.35, metalness: 0.1 }));
    floor.position.z = 3;
    floor.receiveShadow = true;
    // A round rug under everything that matters.
    const rug = new T.Mesh(new T.CircleGeometry(1, 48).rotateX(-PI / 2).scale(8.6, 1, 2.5), new T.MeshStandardMaterial({ color: '#8f3a70', roughness: 0.95 }));
    rug.position.set(0, 0.006, 0.4);
    rug.receiveShadow = true;
    // The city at night through a wide window.
    const city = new T.Mesh(new T.PlaneGeometry(22, 4.6), this.windows);
    city.position.set(0, 2.9, -4.4);
    box(g, '#3a1739', [0, 0.35, -3.9], [46, 0.9, 0.5]);
    box(g, '#542250', [0, 5.6, -3.9], [46, 1, 0.5]);
    for (let i = -3; i <= 3; i++) box(g, '#542250', [i * 3.6, 3, -4.1], [0.16, 5, 0.2]);
    // Curtains at both ends, in folds.
    for (const s of [-1, 1]) for (let i = 0; i < 22; i++) tube(g, i % 2 ? '#c2386b' : '#a32a58', [s * (8.4 + i * 0.42), 2.9, -3.3 + (i % 2) * 0.12], 0.27, 0.24, 6.4);
    // Potted plants and floor lamps, for a room someone lives in.
    for (const s of [-1, 1]) {
      const x = s * 7.5;
      tube(g, '#f4d9b0', [x, 0.28, -2.6], 0.3, 0.38, 0.56);
      for (let k = 0; k < 7; k++) cone(g, k % 2 ? '#4f9a63' : '#3d8052', [x + Math.sin(k * 0.9) * 0.24, 1.05 + (k % 3) * 0.14, -2.6 + Math.cos(k * 0.9) * 0.18], 0.13, 1.1, [Math.cos(k * 0.9) * 0.4, 0, -Math.sin(k * 0.9) * 0.45], 0.4);
    }
    this.neon.set('sl', (c, w, h) => {
      c.shadowColor = PINK;
      c.shadowBlur = 46;
      c.fillStyle = '#ffd9e6';
      words(c, 'SAY LESS', { x: 40, y: 20, w: w - 80, h: h - 40 }, "italic 900 # 'Arial Black', 'Segoe UI Black', sans-serif", 170);
      c.shadowBlur = 20;
      words(c, 'SAY LESS', { x: 40, y: 20, w: w - 80, h: h - 40 }, "italic 900 # 'Arial Black', 'Segoe UI Black', sans-serif", 170);
    });
    this.neon.mesh.position.set(0, 3.35, -3.7);
    g.traverse((o) => { o.receiveShadow = true; });

    // The talker's desk: low enough to see who is behind it.
    const d = this.desk;
    box(d, '#5b2a1d', [0, 0.36, 0], [1.9, 0.72, 0.6]);
    box(d, '#7d3e2a', [0, 0.75, 0], [2.1, 0.08, 0.76]);
    box(d, mat(PINK, { glow: 0.8 }), [0, 0.1, 0.31], [1.86, 0.04, 0.03]);
    box(d, mat(GOLD, { metal: true }), [0, 0.42, 0.31], [1.2, 0.05, 0.03]);
    // Microphone and mug.
    tube(d, '#22242e', [-0.55, 0.82, 0.12], 0.13, 0.11, 0.05);
    tube(d, '#c9ced8', [-0.55, 1, 0.12], 0.02, 0.02, 0.36);
    ball(d, mat('#aeb4c0', { metal: true }), [-0.55, 1.22, 0.14], [0.1, 0.13, 0.1]);
    tube(d, '#fff4e4', [0.62, 0.89, 0.1], 0.085, 0.095, 0.2);
    ring(d, '#fff4e4', [0.73, 0.89, 0.1], 0.055, 0.018);
    d.position.set(DESK, 0, 0.75);

    // The pot, on a little table.
    const j = this.jar;
    tube(j, '#7d3e2a', [0, -0.05, 0], 0.62, 0.62, 0.07);
    tube(j, '#5b2a1d', [0, -0.4, 0], 0.07, 0.07, 0.66);
    tube(j, '#5b2a1d', [0, -0.71, 0], 0.36, 0.1, 0.06);
    const glass = new T.Mesh(new T.CylinderGeometry(0.44, 0.44, 1.2, 28, 1, true), new T.MeshStandardMaterial({ color: '#dff4ff', transparent: true, opacity: 0.22, roughness: 0.05, side: T.DoubleSide, depthWrite: false }));
    glass.position.y = 0.6;
    glass.renderOrder = 2;
    j.add(glass);
    const rim = ring(j, mat('#eaf8ff', { alpha: 0.6 }), [0, 1.2, 0], 0.44, 0.03, [PI / 2, 0, 0]);
    j.position.set(JAR, 0.76, 0.35);

    // The Hot Seat: a big red chair on a glowing plinth, with fire round the back.
    const h = this.throne, red = '#c8202f', chrome = mat('#d9dee8', { metal: true });
    tube(h, '#2a0f1f', [0, 0.1, 0], 1, 0.94, 0.2);
    ring(h, mat('#ff7a2c', { glow: 1.1 }), [0, 0.2, 0], 0.93, 0.04, [PI / 2, 0, 0]);
    tube(h, chrome, [0, 0.32, 0], 0.12, 0.12, 0.26);
    box(h, red, [0, 0.52, 0.02], [1.12, 0.2, 0.95]);
    box(h, red, [0, 1.35, -0.45], [1.12, 1.6, 0.2]);
    ball(h, red, [0, 2.15, -0.45], [0.56, 0.22, 0.1]);
    for (const s of [-1, 1]) { box(h, chrome, [s * 0.6, 0.86, 0], [0.1, 0.1, 0.9]); box(h, chrome, [s * 0.6, 0.68, 0.4], [0.08, 0.36, 0.08]); }
    for (let i = 0; i < 9; i++) {
      const f = new T.Group(), a = PI + ((i + 0.5) / 9) * PI;
      cone(f, mat('#ff6a1c', { glow: 1.1 }), [0, 0.34, 0], 0.17, 0.76);
      cone(f, mat('#ffd84a', { glow: 1.3 }), [0, 0.22, 0.05], 0.1, 0.42);
      f.position.set(Math.cos(a) * 1.02, 0.12, Math.sin(a) * 0.72);
      this.flames.push(f);
      h.add(f);
    }
    for (const o of [this.desk, this.jar, this.throne]) o.traverse((x) => { x.castShadow = x.receiveShadow = true; });
    // Glass: without this the rim alone draws a stray hoop on the floor.
    glass.castShadow = rim.castShadow = false;
    this.lamp.position.set(0, 1.4, 1.4);
    this.scene.add(floor, rug, city, g, this.neon.mesh, this.desk, this.jar, this.throne, this.lamp);
  }

  set(s: ShowState) {
    const was = this.show;
    // Coins jump out of the pot to whoever just got it.
    if (was && s.mode === 'talk') for (const id of s.helpers) if (!was.helpers.includes(id)) this.flights.push({ from: new T.Vector3(JAR, 1.7, 0.35), to: id, at: this.t });
    if (s.party && !was?.party) { this.partied = this.t; for (const b of this.bits) b.y = 5 + Math.random() * 5; }
    if (!s.party) this.partied = -1;
    this.show = s;
    this.folk.set(s.players, s.mood, this.t);
    this.place();
  }
  protected place() {
    const s = this.show;
    if (!s) return;
    const at = (id: string, x: number, z: number, face = 0, y = 0) => { this.marks.set(id, { x, y, z, face }); this.folk.send(id, x, z, face, y); };
    const rest = s.players.map((p) => p.id).filter((id) => !s.talkers.includes(id) && !s.helpers.includes(id) && !s.seats.includes(id));
    let sofa: { x: number; w: number; z: number; y: number }[] = [];
    if (s.mode === 'hot') {
      s.seats.forEach((id, i) => at(id, (i - (s.seats.length - 1) / 2) * 1.75, 0.1, 0, 0.62));
      // Describers down both sides, facing in.
      const near = 1.3 + s.seats.length * 0.95, side = Math.ceil(rest.length / 2), gap = clamp((this.half * 0.94 - 0.7 - near) / Math.max(1, side - 1), 0.7, 1.8);
      rest.forEach((id, i) => { const left = i < side, k = left ? side - 1 - i : i - side; at(id, (left ? -1 : 1) * (near + k * gap), 0.5 - (gap < 1.15 && k % 2 ? 0.95 : 0), (left ? 1 : -1) * 0.45); });
    } else {
      s.talkers.forEach((id, i) => at(id, DESK + (i - (s.talkers.length - 1) / 2) * 1.05, -0.05, 0.15, 0.32));
      const left = Math.min(1.3, (this.half * 0.94 + DESK - 2.2) / Math.max(1, s.helpers.length));
      s.helpers.forEach((id, i) => at(id, DESK - 1.75 - i * left, i % 2 && left < 1.1 ? -0.8 : 0.35, 0.4));
      // Guessers on the sofa, in two rows if one is too tight.
      const room = this.half * 0.94 - SOFA - 0.6, one = room / Math.max(1, rest.length), rows = one < 1.12 && rest.length > 3 ? 2 : 1, per = Math.ceil(rest.length / rows), gap = clamp(room / Math.max(1, per), 0.8, 1.45);
      rest.forEach((id, i) => { const row = Math.floor(i / per), k = i % per; at(id, SOFA + 0.55 + (k + (row ? 0.5 : 0)) * gap, row ? -1.25 : 0.15, -0.25, SEAT + (row ? 0.55 : 0)); });
      if (rest.length) sofa = Array.from({ length: rows }, (_, row) => ({ x: SOFA + 0.55 + ((per - 1) / 2 + (row ? 0.5 : 0)) * gap, w: per * gap + 0.35, z: row ? -1.25 : 0.15, y: row ? 0.55 : 0 }));
    }
    sofa.forEach((k, i) => {
      const key = k.w.toFixed(1);
      if (this.sofas[i]?.key !== key) {
        if (this.sofas[i]) this.scene.remove(this.sofas[i].root);
        const g = new T.Group(), a = '#e8a13a', b = '#cf8828';
        box(g, b, [0, 0.2, 0], [k.w, 0.4, 0.95]);
        box(g, a, [0, 0.36, 0.05], [k.w - 0.1, 0.14, 0.9]);
        box(g, a, [0, 0.72, -0.5], [k.w, 0.95, 0.24]);
        for (const s2 of [-1, 1]) { box(g, a, [s2 * (k.w / 2 + 0.08), 0.42, 0], [0.24, 0.6, 1]); ball(g, a, [s2 * (k.w / 2 + 0.08), 0.72, 0], [0.13, 0.11, 0.5]); }
        g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
        this.scene.add(g);
        this.sofas[i] = { root: g, key };
      }
      this.sofas[i].root.position.set(k.x, k.y, k.z);
    });
    for (const x of this.sofas.splice(sofa.length)) this.scene.remove(x.root);
  }
  /** `id` is under someone's feet; `up:id` is just above their head. */
  protected mark(id: string) {
    const up = id.startsWith('up:'), a = this.folk.all.get(up ? id.slice(3) : id), m = this.marks.get(up ? id.slice(3) : id);
    if (!a || !m) return null;
    return (up ? [a.x, a.y + 2.12, a.z] : [a.x, -0.05, Math.max(a.z, m.z) + (this.show!.mode !== 'hot' && this.show!.talkers.includes(id) ? 1.2 : 0.75)]) as [number, number, number];
  }
  protected step(dt: number, calm: boolean) {
    const s = this.show!, t = this.t, ease = (from: number, to: number, speed: number) => (calm || !this.started ? to : from + (to - from) * Math.min(1, dt * speed));
    this.folk.step(t, dt, calm);
    this.hot = ease(this.hot, s.mode === 'hot' ? 1 : 0, 3);
    // Desk and jar slide off as the Hot Seat rises, and back again.
    this.desk.position.y = -this.hot * 2.4;
    this.jar.position.y = 0.76 - this.hot * 3;
    this.desk.visible = this.jar.visible = this.hot < 0.98;
    this.throne.visible = this.hot > 0.02;
    this.throne.position.set(0, (this.hot - 1) * 2.6, 0.05);
    this.throne.scale.set(s.seats.length > 1 ? 2.05 : 1, 1, 1);
    this.sky.color.copy(WARM).lerp(RED, this.hot * 0.4);
    this.sky.intensity = 1.25 - this.hot * 0.45;
    this.lamp.intensity = this.hot * (6 + (calm ? 0 : Math.sin(t * 13) * 1.6));
    this.flames.forEach((f, i) => f.scale.set(1 / this.throne.scale.x, calm ? 1 : 0.9 + Math.sin(t * 9 + i * 1.7) * 0.18 + Math.sin(t * 15 + i) * 0.1, 1));
    this.level = ease(this.level, s.pot, 3);
    this.coins.count = Math.round(this.level * COINS);
    this.neon.mesh.scale.setScalar(calm ? 1 : 1 + Math.sin(t * 2) * 0.012);
    (this.neon.mesh.material as T.MeshBasicMaterial).opacity = calm || Math.sin(t * 0.9) < 0.985 ? 1 : 0.55;
    // Coins in the air.
    let n = 0;
    this.flights = calm ? [] : this.flights.filter((f) => t - f.at < 1.5);
    for (const f of this.flights.slice(-6)) {
      const a = this.folk.all.get(f.to);
      if (!a) continue;
      for (let i = 0; i < FLY; i++) {
        const u = clamp((t - f.at - i * 0.045) / 0.85, 0, 1);
        if (u <= 0 || u >= 1) continue;
        V.set(f.from.x + (a.x - f.from.x) * u, f.from.y + (a.y + 1 - f.from.y) * u + Math.sin(u * PI) * (1.1 + (i % 4) * 0.16), f.from.z + (a.z - f.from.z) * u + 0.3);
        this.flying.setMatrixAt(n++, M.compose(V, Q.setFromEuler(E.set(t * 9 + i, i, t * 7)), ONE));
      }
    }
    this.flying.count = n;
    this.flying.visible = n > 0;
    this.flying.instanceMatrix.needsUpdate = true;
    this.confetti.visible = this.partied >= 0 && !calm;
    if (this.confetti.visible) {
      this.bits.forEach((b, i) => {
        if (b.y > 0.03) b.y = Math.max(0.03, b.y - b.v * dt);
        const up = b.y > 0.031;
        this.confetti.setMatrixAt(i, M.compose(V.set(b.x + (up ? Math.sin(t * 1.7 + b.s) * 0.3 : 0), b.y, b.z), Q.setFromEuler(E.set(up ? t * 5 + b.s : PI / 2, b.s, up ? t * 3 : 0)), ONE));
      });
      this.confetti.instanceMatrix.needsUpdate = true;
    }
  }
}

/** A city at night: towers with lit windows under a big moon. */
function skyline() {
  const cv = document.createElement('canvas'), W = (cv.width = 2048), H = (cv.height = 428), c = cv.getContext('2d')!;
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1a1145');
  sky.addColorStop(0.65, '#59276b');
  sky.addColorStop(1, '#c9527c');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + ((i * 7) % 10) / 18})`; c.fillRect((i * 611) % W, (i * 137) % (H * 0.5), 3, 3); }
  c.fillStyle = '#fff1cf';
  c.beginPath();
  c.arc(W * 0.77, 84, 44, 0, PI * 2);
  c.fill();
  for (const [layer, color, lit] of [[0, '#3a1f5c', '#c98fb0'], [1, '#211238', '#ffd98a']] as const)
    for (let x = -20, k = layer * 13; x < W; k++) {
      const w = 60 + ((k * 37) % 5) * 16, h = H * (layer ? 0.24 + ((k * 29) % 7) * 0.055 : 0.42 + ((k * 23) % 6) * 0.06);
      c.fillStyle = color;
      c.fillRect(x, H - h, w, h);
      if (k % 4 === 0) c.fillRect(x + w / 2 - 3, H - h - 26, 6, 26);
      c.fillStyle = lit;
      for (let wx = x + 10; wx < x + w - 12; wx += 17) for (let wy = H - h + 12; wy < H - 8; wy += 21) if ((wx * 31 + wy * 17 + k) % 5 < 2) c.fillRect(wx, wy, 8, 11);
      x += w + (layer ? 5 : -8);
    }
  const m = new T.CanvasTexture(cv);
  m.colorSpace = T.SRGBColorSpace;
  m.anisotropy = 8;
  return m;
}
