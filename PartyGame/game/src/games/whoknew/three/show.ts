// The Who Knew? studio in 3D: a lit stage with a big screen, a contestant's desk for every player, and a round platform in the
// middle where the people a question is about come and stand. games/whoknew/GameShow.tsx puts it on the page.
import * as T from 'three';
import type { PlayerInfo } from '../../../../shared/types';
import type { Mood } from '../../../ui/character-models';
import { ball, box, mat, PI, ring, tube } from '../../../ui/character-shapes';
import { clamp, Folk, Sign, springy, StageSet, words } from '../../../ui/three/stageset';

export interface Show {
  /** Changes with every new step, so the board flips and the lights react. */
  id: string;
  players: PlayerInfo[];
  /** The big screen: a small line over a big one. */
  board: { top: string; main: string; tone: 'ask' | 'good' | 'plain' };
  /** Who stands in the middle, left to right. */
  middle: string[];
  /** Picked out by a spotlight: the right answer. */
  winners: string[];
  /** On the front of each desk. */
  desk: Record<string, { text: string; tone: 'off' | 'on' | 'good' | 'bad' }>;
  mood: Record<string, Mood>;
  /** Desks rise with the score, 0 to 1. */
  rise?: Record<string, number>;
  /** Confetti. */
  party: boolean;
}
interface Desk { root: T.Group; sign: Sign; trim: T.MeshStandardMaterial; tone: string; x: number; z: number; yaw: number; up: number; lift: T.Mesh }

const TONES = { off: '#5b4a8f', on: '#ffd166', good: '#06d6a0', bad: '#ef476f' }, GOLD = '#ffc93c', BULBS = 72, BITS = 160;
const FONT = "900 # 'Arial Black', 'Segoe UI Black', 'Helvetica Neue', sans-serif";
const V = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), ONE = new T.Vector3(1, 1, 1), LIT = new T.Color('#fff0b8'), DIM = new T.Color('#8a5a1c'), C = new T.Color();

export class GameShow extends StageSet<Show> {
  private folk = new Folk(this.scene);
  private desks = new Map<string, Desk>();
  private board = new Sign(6.2, 2.05, 1024, true);
  private frame = new T.Group();
  private bulbs: T.InstancedMesh;
  private bulbAt: [number, number][] = [];
  private beams: { m: T.Mesh; seed: number }[] = [];
  private spots: { light: T.SpotLight; cone: T.Mesh }[] = [];
  private mark3d = new T.Group();
  private confetti: T.InstancedMesh;
  private bits: { x: number; y: number; z: number; v: number; s: number }[] = [];
  private rings: T.MeshStandardMaterial[] = [];
  private show: Show | null = null;
  private since = 0;
  private partied = -1;

  constructor(host: HTMLElement) {
    super(host, { back: '#170833', sky: '#d9c8ff', ground: '#3a2170', sun: '#fff0dc' }, { sky: 1.15, sun: 1.7 });
    this.view = { tall: 4.9, lift: 2.1, aim: 0.365 };
    this.studio();
    this.bulbs = new T.InstancedMesh(new T.SphereGeometry(0.075, 10, 8), new T.MeshBasicMaterial({ toneMapped: false }), BULBS);
    const w = 6.6, h = 2.45, round = 2 * (w + h);
    for (let i = 0; i < BULBS; i++) {
      // Evenly round the edge of the screen.
      let d = (i / BULBS) * round, x = -w / 2, y = -h / 2;
      if (d < w) x += d; else if ((d -= w) < h) { x += w; y += d; } else if ((d -= h) < w) { x += w - d; y += h; } else y += h - (d - w);
      this.bulbAt.push([x, y]);
      this.bulbs.setMatrixAt(i, M.makeTranslation(x, y, 0.1));
      this.bulbs.setColorAt(i, LIT);
    }
    this.frame.add(this.bulbs);
    this.confetti = new T.InstancedMesh(new T.PlaneGeometry(0.12, 0.08), new T.MeshBasicMaterial({ side: T.DoubleSide }), BITS);
    for (let i = 0; i < BITS; i++) {
      this.bits.push({ x: (Math.random() - 0.5) * 16, y: 0, z: Math.random() * 3 - 0.8, v: 1.3 + Math.random() * 1.2, s: Math.random() * 6 });
      this.confetti.setColorAt(i, C.set(['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#ffffff'][i % 5]));
    }
    this.confetti.frustumCulled = false;
    this.confetti.visible = false;
    this.scene.add(this.confetti);
  }

  private studio() {
    const floor = new T.Mesh(new T.PlaneGeometry(60, 18).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: '#3a1d78', roughness: 0.22, metalness: 0.25 }));
    floor.position.z = 3;
    floor.receiveShadow = true;
    const g = new T.Group();
    box(g, '#21104a', [0, 4, -4.2], [60, 10, 0.3]);
    // Panels of light up the back wall, warm and cool by turns.
    for (let i = -8; i <= 8; i++) {
      if (Math.abs(i) < 2) continue;
      const x = i * 2.05, warm = i % 2 === 0;
      box(g, '#33186e', [x, 2.6, -3.95], [1.5, 5.4, 0.18]);
      for (const s of [-1, 1]) box(g, mat(warm ? '#ff5d8f' : '#5ab8ff', { glow: 0.95 }), [x + s * 0.68, 2.6, -3.84], [0.055, 5, 0.05]);
      for (let k = 0; k < 4; k++) box(g, mat(warm ? '#ffb347' : '#9d6bff', { glow: 0.5 }), [x, 0.95 + k * 1.15, -3.84], [0.75, 0.08, 0.04]);
    }
    // The platform in the middle, ringed with light.
    tube(g, '#4a2596', [0, 0.1, 0.35], 2.5, 2.4, 0.2);
    tube(g, '#6a3bc4', [0, 0.21, 0.35], 2.2, 2.2, 0.03);
    for (const [r, y] of [[2.46, 0.18], [1.5, 0.235]]) {
      const m = new T.MeshStandardMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 0.9 });
      this.rings.push(m);
      ring(g, m, [0, y, 0.35], r, 0.035, [PI / 2, 0, 0]);
    }
    g.traverse((o) => { o.receiveShadow = true; });
    this.scene.add(floor, g);
    // The screen hangs from two poles.
    this.frame.position.set(0, 2.92, -2.6);
    this.frame.scale.setScalar(0.88);
    box(this.frame, '#12062b', [0, 0, -0.06], [6.9, 2.75, 0.2]);
    box(this.frame, mat(GOLD, { metal: true }), [0, 0, -0.1], [7.1, 2.95, 0.16]);
    for (const s of [-1, 1]) tube(this.frame, '#2b1658', [s * 2.6, 3, -0.1], 0.07, 0.07, 4);
    this.board.mesh.position.z = 0.06;
    this.frame.add(this.board.mesh);
    this.scene.add(this.frame);
    // Sweeping beams from the rafters.
    const beam = (color: string, wide: number, alpha: number) => {
      const m = new T.Mesh(new T.CylinderGeometry(0.06, wide, 9, 24, 1, true).translate(0, -4.5, 0), new T.MeshBasicMaterial({ color, transparent: true, opacity: alpha, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      this.scene.add(m);
      return m;
    };
    [-9, -5, 5, 9].forEach((x, i) => {
      const m = beam(['#ff5d8f', '#5ab8ff', '#ffb347', '#9d6bff'][i], 1, 0.13);
      m.position.set(x, 6.4, -2.9);
      this.beams.push({ m, seed: i * 1.9 });
    });
    for (let i = 0; i < 2; i++) {
      const light = new T.SpotLight('#fff3c9', 0, 30, 0.16, 0.5, 0), cone = beam('#fff3c9', 1.05, 0);
      cone.position.set(0, 6.8, 1.2);
      light.position.set(0, 7.5, 5);
      this.scene.add(light, light.target);
      this.spots.push({ light, cone });
    }
    // A big gold question mark, for questions about nobody in particular.
    const q = this.mark3d, gold = mat(GOLD, { metal: true, glow: 0.2 });
    ring(q, gold, [0, 1.02, 0], 0.4, 0.13, [0, 0, -PI / 2], PI * 1.45);
    tube(q, gold, [0, 0.53, 0], 0.13, 0.13, 0.3);
    ball(q, gold, [0, 0.13, 0], 0.16);
    q.traverse((o) => { o.castShadow = true; });
    q.position.set(0, 0.32, 0.35);
    this.scene.add(q);
  }
  private desk(p: PlayerInfo) {
    const root = new T.Group(), trim = new T.MeshStandardMaterial({ color: TONES.off, emissive: TONES.off, emissiveIntensity: 0.6 }), sign = new Sign(0.86, 0.46, 256, true);
    const lift = tube(root, '#2b1658', [0, -0.5, -0.35], 0.62, 0.6, 1);
    box(root, p.color, [0, 0.4, 0.3], [0.98, 0.8, 0.3]);
    box(root, '#2b1658', [0, 0.83, 0.28], [1.14, 0.08, 0.46]);
    box(root, trim, [0, 0.78, 0.5], [1.14, 0.035, 0.03]);
    box(root, trim, [0, 0.03, 0.46], [1.02, 0.05, 0.04]);
    box(root, '#12062b', [0, 0.42, 0.455], [0.92, 0.52, 0.03]);
    sign.mesh.position.set(0, 0.42, 0.476);
    // A buzzer.
    tube(root, '#eee', [0.36, 0.89, 0.3], 0.1, 0.09, 0.05);
    ball(root, '#ef476f', [0.36, 0.92, 0.3], [0.075, 0.05, 0.075]);
    root.add(sign.mesh);
    root.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    this.scene.add(root);
    return { root, sign, trim, tone: '', x: 0, z: 0, yaw: 0, up: 0, lift } satisfies Desk;
  }

  set(s: Show) {
    if (s.id !== this.show?.id) this.since = this.t;
    if (s.party && !this.show?.party) { this.partied = this.t; for (const b of this.bits) b.y = 5 + Math.random() * 5; }
    if (!s.party) this.partied = -1;
    this.show = s;
    this.folk.set(s.players, s.mood, this.t);
    const here = new Set(s.players.map((p) => p.id));
    for (const [id, d] of this.desks) if (!here.has(id)) { this.scene.remove(d.root); d.sign.dispose(); this.desks.delete(id); }
    for (const p of s.players) {
      let d = this.desks.get(p.id);
      if (!d) this.desks.set(p.id, (d = this.desk(p)));
      const { text, tone } = s.desk[p.id] ?? { text: '', tone: 'off' as const };
      if (tone !== d.tone) { d.tone = tone; d.trim.color.set(TONES[tone]); d.trim.emissive.set(TONES[tone]); }
      d.sign.set(`${text}|${tone}`, (c, w, h) => {
        c.fillStyle = tone === 'good' ? '#043d33' : tone === 'bad' ? '#3d0a1c' : '#1b0b40';
        c.fillRect(0, 0, w, h);
        c.fillStyle = tone === 'off' ? '#8f7fc4' : TONES[tone];
        words(c, text, { x: 8, y: 8, w: w - 16, h: h - 8 }, FONT, 92);
      });
    }
    const { top, main, tone } = s.board;
    this.board.set(`${top}|${main}|${tone}`, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, tone === 'good' ? '#0b7d63' : '#5a2bb5');
      g.addColorStop(1, tone === 'good' ? '#04382d' : '#1c0a4a');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffffff10';
      for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 3);
      c.fillStyle = tone === 'good' ? '#b6ffe6' : '#ffb7d0';
      if (top) words(c, top, { x: 40, y: 18, w: w - 80, h: 62 }, FONT, 46);
      c.fillStyle = tone === 'good' ? '#ffffff' : '#ffe08a';
      c.shadowColor = '#000a';
      c.shadowOffsetY = 6;
      words(c, main, { x: 40, y: top ? 78 : 20, w: w - 80, h: h - (top ? 96 : 40) }, FONT, 150);
    });
    this.place();
  }
  /** Desks in two gentle arcs either side of the platform. */
  protected place() {
    const s = this.show;
    if (!s) return;
    const n = s.players.length, side = Math.ceil(n / 2), near = side > 5 && this.half < 11 ? 3.2 : 4, gap = clamp((this.half * 0.94 - 0.95 - near) / Math.max(1, side - 1), 0.4, 1.75);
    s.players.forEach((p, i) => {
      // Left half first, so the order on stage is the order of the list.
      const left = i < side, k = left ? side - 1 - i : i - side, d = this.desks.get(p.id)!, sx = left ? -1 : 1;
      d.x = sx * (near + k * gap);
      d.z = k * 0.12 - (gap < 1.15 && k % 2 ? 0.95 : 0);
      d.yaw = -sx * 0.22;
      const up = 0.05 + (s.rise?.[p.id] ?? 0) * 0.95, at = s.middle.indexOf(p.id);
      if (at >= 0) {
        const m = s.middle.length, apart = Math.min(1.7, (m > 4 ? 5 : 3.9) / Math.max(1, m - 1));
        this.folk.send(p.id, (at - (m - 1) / 2) * apart, 0.45, m === 2 ? (at ? -0.3 : 0.3) : 0, 0.225);
      } else this.folk.send(p.id, d.x - Math.sin(d.yaw) * 0.42, d.z - 0.4, d.yaw, up);
      if (!this.started) d.up = up;
    });
  }
  protected mark(id: string) {
    const d = this.desks.get(id), a = this.folk.all.get(id);
    if (!d || !a) return null;
    return (this.show!.middle.includes(id) && !a.going ? [a.x, 0.1, 1.45] : [d.x, -0.03, d.z + 0.75]) as [number, number, number];
  }
  protected step(dt: number, calm: boolean) {
    const s = this.show!, t = this.t, u = t - this.since;
    for (const p of s.players) {
      const d = this.desks.get(p.id)!, up = 0.05 + (s.rise?.[p.id] ?? 0) * 0.95;
      d.up += (up - d.up) * (calm ? 1 : Math.min(1, dt * 2.2));
      d.root.position.set(d.x, d.up, d.z);
      d.root.rotation.y = d.yaw;
      d.lift.visible = d.up > 0.08;
      d.trim.emissiveIntensity = d.tone === 'on' || d.tone === 'good' ? 1 + (calm ? 0 : Math.sin(t * 6) * 0.3) : 0.55;
      const a = this.folk.all.get(p.id)!;
      if (!s.middle.includes(p.id)) a.ty = d.up;
    }
    this.folk.step(t, dt, calm);
    // The board turns over for every new step.
    // One person alone in the middle stands right in front of the screen, so it draws back.
    const alone = s.middle.length === 1, size0 = this.frame.scale.x + ((alone ? 0.68 : 0.88) - this.frame.scale.x) * (calm || !this.started ? 1 : Math.min(1, dt * 5));
    this.frame.scale.setScalar(size0);
    this.frame.position.y = 2.92 + (0.88 - size0) * 1.6;
    this.frame.rotation.x = calm ? 0 : (1 - springy(u / 0.6)) * 1.3;
    if (!calm) for (let i = 0; i < BULBS; i++) this.bulbs.setColorAt(i, C.copy(DIM).lerp(LIT, s.party ? (Math.sin(t * 14 + (i % 2) * PI) + 1) / 2 : (Math.floor(i - t * 9) % 4 + 4) % 4 === 0 ? 0.15 : 1));
    this.bulbs.instanceColor!.needsUpdate = true;
    for (const m of this.rings) m.emissiveIntensity = calm ? 0.9 : 0.8 + Math.sin(t * 2.6) * 0.35;
    for (const b of this.beams) b.m.rotation.z = calm ? 0.15 : Math.sin(t * 0.55 + b.seed) * 0.45;
    // One spotlight each for up to two winners, or one on the platform.
    const lit = s.winners.map((id) => this.folk.all.get(id)).filter((a) => !!a);
    this.spots.forEach(({ light, cone }, i) => {
      const a = lit.length <= 2 ? lit[i] : undefined, on = a ? 1 : 0;
      light.intensity += (on * 7 - light.intensity) * (calm ? 1 : Math.min(1, dt * 6));
      const mt = cone.material as T.MeshBasicMaterial;
      mt.opacity = light.intensity * 0.026;
      cone.visible = mt.opacity > 0.004;
      if (!a) return;
      light.target.position.set(a.x, a.y + 0.9, a.z);
      light.position.x = a.x * 0.7;
      cone.position.set(a.x * 0.86, 7.4, a.z - 0.1);
      cone.rotation.z = Math.atan2(a.x - cone.position.x, 7.4);
    });
    const dim = lit.length && lit.length <= 2 ? 0.62 : 1;
    this.sky.intensity += (1.15 * dim - this.sky.intensity) * Math.min(1, dt * 4);
    this.sun.intensity += (1.7 * dim - this.sun.intensity) * Math.min(1, dt * 4);
    const q = this.mark3d, want = s.middle.length || s.board.tone !== 'ask' ? 0 : 1, size = q.scale.x + (want - q.scale.x) * (calm || !this.started ? 1 : Math.min(1, dt * 7));
    q.visible = size > 0.03;
    q.scale.setScalar(Math.max(0.001, size));
    q.rotation.y = calm ? 0 : Math.sin(t * 1.1) * 0.7;
    q.position.y = 0.32 + (calm ? 0 : Math.abs(Math.sin(t * 2.2)) * 0.1);
    this.confetti.visible = this.partied >= 0 && !calm;
    if (this.confetti.visible) {
      this.bits.forEach((b, i) => {
        if (b.y > 0.03) b.y = Math.max(0.03, b.y - b.v * dt);
        const flying = b.y > 0.031;
        this.confetti.setMatrixAt(i, M.compose(V.set(b.x + (flying ? Math.sin(t * 1.7 + b.s) * 0.3 : 0), b.y, b.z), Q.setFromEuler(E.set(flying ? t * 5 + b.s : PI / 2, b.s, flying ? t * 3 : 0)), ONE));
      });
      this.confetti.instanceMatrix.needsUpdate = true;
    }
  }
}
