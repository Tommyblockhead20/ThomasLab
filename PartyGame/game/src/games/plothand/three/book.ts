// Plotpourri's 3D sets. `PopUpBook`: a story being read, its things standing up out of the pages as they come along, with the
// players listening. `Desks`: everyone writing, books hopping from desk to desk. `Shelf`: the finished stories, for the vote.
import * as T from 'three';
import type { PlayerInfo } from '../../../../shared/types';
import type { Mood } from '../../../ui/character-models';
import { ball, box, PI, tube } from '../../../ui/character-shapes';
import { clamp, Folk, Sign, smooth, springy, StageSet, words } from '../../../ui/three/stageset';
import type { Place } from '../pictures';

const FONT = "italic 700 # 'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif", PAPER = '#fbf1dd', EDGE = '#fffaf0';
const EMOJI = "'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
const COLORS = { back: '#3a1d35', sky: '#fff1e6', ground: '#6b4460', sun: '#ffe9c9' };
const paper = (color: string) => new T.MeshStandardMaterial({ color, roughness: 0.92, side: T.DoubleSide });
const solid = (g: T.Object3D) => { g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); return g; };
function painted(cv: HTMLCanvasElement) {
  const map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** A library at night: bookcases along the back wall, lit from the middle. */
function room(scene: T.Scene, table: boolean) {
  const cv = document.createElement('canvas'), W = (cv.width = 2048), H = (cv.height = 512), c = cv.getContext('2d')!;
  c.fillStyle = '#4a2a2b';
  c.fillRect(0, 0, W, H);
  const row = H / 4, hues = ['#8a3f52', '#b0693f', '#5b6d8f', '#5f7f5a', '#7d5a8c', '#b98a45', '#94473c', '#4f7a7d'];
  for (let y = 0; y < 4; y++) {
    c.fillStyle = '#2b1620';
    c.fillRect(0, y * row, W, row - 12);
    for (let x = 0, k = y * 31; x < W; k++) {
      const w = 13 + ((k * 7) % 5) * 4, h = row * (0.6 + ((k * 13) % 7) * 0.035), gap = (k * 11) % 17 === 0 ? 34 : 2;
      c.fillStyle = hues[(k * 5 + y) % hues.length];
      c.fillRect(x, (y + 1) * row - 12 - h, w, h);
      c.fillStyle = '#ffffff30';
      c.fillRect(x + 2, (y + 1) * row - 12 - h * 0.8, w - 4, 4);
      x += w + gap;
    }
  }
  c.fillStyle = '#6b3d35';
  for (let x = 0; x <= W; x += W / 6) c.fillRect(x - 10, 0, 20, H);
  const g = c.createRadialGradient(W / 2, H * 0.7, 60, W / 2, H * 0.7, W * 0.55);
  g.addColorStop(0, '#3a1d3566');
  g.addColorStop(1, '#2a1228ee');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const wall = new T.Mesh(new T.PlaneGeometry(36, 9), new T.MeshBasicMaterial({ map: painted(cv) }));
  wall.position.set(0, 4.3, -5);
  const floor = new T.Mesh(new T.PlaneGeometry(60, 16).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: table ? '#7a4a34' : '#6a3f55', roughness: 0.6 }));
  floor.position.z = 2;
  floor.receiveShadow = true;
  scene.add(wall, floor);
  if (!table) return;
  for (let i = -6; i < 8; i++) {
    const line = new T.Mesh(new T.PlaneGeometry(60, 0.03).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#5d3626' }));
    line.position.set(0, 0.004, i * 0.9 - 0.4);
    scene.add(line);
  }
}

// ---------- paper cut-outs ----------
const cuts = new Map<string, T.Material>();
/** An emoji cut out of paper, with a white edge all round. */
function cutout(emoji: string) {
  let m = cuts.get(emoji);
  if (!m) {
    const S = 256, cv = document.createElement('canvas'), ink = document.createElement('canvas');
    cv.width = cv.height = ink.width = ink.height = S;
    const i = ink.getContext('2d')!, c = cv.getContext('2d')!;
    i.font = `${S * 0.66}px ${EMOJI}`;
    i.textAlign = 'center';
    i.textBaseline = 'middle';
    i.fillText(emoji, S / 2, S * 0.53);
    for (let k = 0; k < 28; k++) { const a = (k / 28) * PI * 2; c.drawImage(ink, Math.cos(a) * 11, Math.sin(a) * 11); }
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = EDGE;
    c.fillRect(0, 0, S, S);
    c.globalCompositeOperation = 'source-over';
    c.drawImage(ink, 0, 0);
    m = new T.MeshStandardMaterial({ map: painted(cv), alphaTest: 0.5, roughness: 0.95, side: T.DoubleSide });
    cuts.set(emoji, m);
  }
  return m;
}
const card = new T.PlaneGeometry(1, 1).translate(0, 0.42, 0);

/** The scenery: three paper layers, back to front, each with its own colour and outline. */
type Outline = (c: CanvasRenderingContext2D, w: number, h: number) => void;
const wavy = (y: number, a: number, n: number, off = 0): Outline => (c, w, h) => {
  c.moveTo(0, h);
  for (let i = 0; i <= 80; i++) c.lineTo((i / 80) * w, h * (y + Math.sin((i / 80) * n * PI * 2 + off) * a));
  c.lineTo(w, h);
};
const scallops = (y: number, n: number): Outline => (c, w, h) => {
  c.moveTo(0, h);
  c.lineTo(0, h * y);
  for (let i = 0; i < n; i++) c.quadraticCurveTo(((i + 0.5) / n) * w, h * (y - 0.16), ((i + 1) / n) * w, h * y);
  c.lineTo(w, h);
};
const blocks = (tops: number[]): Outline => (c, w, h) => {
  c.moveTo(0, h);
  tops.forEach((t, i) => { c.lineTo((i / tops.length) * w, h * t); c.lineTo(((i + 1) / tops.length) * w, h * t); });
  c.lineTo(w, h);
};
const pines = (y: number, n: number, off = 0): Outline => (c, w, h) => {
  c.moveTo(0, h);
  c.lineTo(0, h * 0.9);
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * w, r = w / n / 1.7, foot = h * 0.88, top = h * (y + Math.abs(Math.sin(i * 2.3 + off)) * 0.2), mid = (foot + top) / 2;
    for (const [dx, yy] of [[-1, foot], [-0.45, mid], [-0.7, mid], [0, top], [0.7, mid], [0.45, mid], [1, foot]]) c.lineTo(x + dx * r, yy);
  }
  c.lineTo(w, h * 0.9);
  c.lineTo(w, h);
};
const towers: Outline = (c, w, h) => {
  c.moveTo(0, h);
  c.lineTo(0, h * 0.7);
  for (const [x, r, top] of [[0.2, 0.05, 0.3], [0.36, 0.04, 0.42], [0.5, 0.075, 0.12], [0.64, 0.04, 0.42], [0.8, 0.05, 0.3]])
    for (const [dx, yy] of [[-1, 0.62], [-1, top + 0.18], [-1.35, top + 0.18], [0, top], [1.35, top + 0.18], [1, top + 0.18], [1, 0.62]]) c.lineTo((x + dx * r) * w, h * yy);
  c.lineTo(w, h * 0.7);
  c.lineTo(w, h);
};
const frame: Outline = (c, w, h) => c.rect(0, h * 0.06, w, h * 0.94);
interface Look { page: string; /** `dots`: lit windows or stars. */ layers: [color: string, outline: Outline, dots?: string][]; sky: string[] }
const LIT = '#ffe9a8';
const LOOK: Record<Place, Look> = {
  hills: { page: '#cfe3b4', sky: ['☁️', '☀️', '☁️'], layers: [['#a8d5e8', wavy(0.35, 0.07, 1.4)], ['#9cc67f', wavy(0.52, 0.08, 1.8, 2)], ['#7dae68', wavy(0.6, 0.08, 2.4, 4)]] },
  sea: { page: '#8fcfe0', sky: ['☁️', '⛵', '☁️'], layers: [['#a9dcec', scallops(0.36, 7)], ['#6bbcd6', scallops(0.55, 9)], ['#4a9fc4', scallops(0.6, 11)]] },
  space: { page: '#6a5f98', sky: ['⭐', '🌍', '⭐'], layers: [['#3b3468', frame, '#fff6c9'], ['#6d619e', wavy(0.62, 0.05, 1.3, 1)], ['#8a7fb8', wavy(0.6, 0.06, 2.3, 3)]] },
  town: { page: '#d8cdb8', sky: ['☁️', '🎈', '☁️'], layers: [['#b5c6dd', blocks([0.4, 0.25, 0.45, 0.2, 0.35, 0.5, 0.22, 0.38, 0.28, 0.45])], ['#e0a27e', blocks([0.5, 0.36, 0.56, 0.4, 0.52, 0.6, 0.4, 0.54]), LIT], ['#9cb884', wavy(0.68, 0.03, 3)]] },
  forest: { page: '#a9c78a', sky: ['☁️', '🐦', '☁️'], layers: [['#9bc4b4', wavy(0.35, 0.08, 1.2)], ['#5f9a72', pines(0.2, 9)], ['#417a55', pines(0.2, 13, 1)]] },
  castle: { page: '#c5d3a0', sky: ['☁️', '🌙', '⭐'], layers: [['#8d7cb5', towers, LIT], ['#a99bcb', wavy(0.62, 0.06, 1.3)], ['#7ba36b', wavy(0.6, 0.06, 2, 2)]] },
  desert: { page: '#ecd29b', sky: ['☀️', '☁️', '🐦'], layers: [['#f3b98a', wavy(0.42, 0.1, 1.1)], ['#e39f63', wavy(0.5, 0.09, 1.7, 2)], ['#d3b265', wavy(0.6, 0.06, 2.6, 1)]] },
  room: { page: '#e3cda9', sky: ['🖼️', '🕰️', '🖼️'], layers: [['#e9b7a8', frame, '#f7d8cd'], ['#c98f79', blocks([0.66, 0.66])], ['#a9705c', blocks([0.72, 0.72])]] },
};
const HEIGHTS = [2.6, 1.7, 0.85], DEPTHS = [-1.45, -1.1, -0.72], WIDE = 6.4;
function layer(i: number, [color, outline, dots]: Look['layers'][number]) {
  const cv = document.createElement('canvas'), W = (cv.width = 1024), H = (cv.height = Math.round((1024 * HEIGHTS[i]) / WIDE)), c = cv.getContext('2d')!;
  c.beginPath();
  outline(c, W, H);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (dots) {
    c.save();
    c.clip();
    c.fillStyle = dots;
    const [a, b] = dots === LIT ? [12, 17] : [5, 5];
    for (let k = 0; k < 60; k++) c.fillRect(((k * 0.618) % 1) * W, ((k * 0.377) % 1) * H * 0.9, a, b);
    c.restore();
  }
  c.strokeStyle = EDGE;
  c.lineWidth = 12;
  c.lineJoin = 'round';
  c.stroke();
  const m = new T.Mesh(new T.PlaneGeometry(WIDE, HEIGHTS[i]).translate(0, HEIGHTS[i] / 2, 0), new T.MeshStandardMaterial({ map: painted(cv), alphaTest: 0.5, roughness: 0.95, side: T.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  return m;
}
function scrap(m: T.Mesh) {
  const mt = m.material as T.MeshStandardMaterial;
  m.geometry.dispose();
  mt.map?.dispose();
  mt.dispose();
}

export interface Reading {
  /** Changes when the next story opens. */
  id: string;
  place: Place;
  cover: string;
  /** Every pop-up so far, oldest first. */
  pics: string[];
  players: PlayerInfo[];
}
interface Pop { mesh: T.Mesh; slot: number; born: number; /** When its turn was over; null while it stands. */ gone: number | null; size: number; seed: number }
const SPOTS: [number, number][] = [[-1.1, 0.4], [1.15, 0.35], [-2.45, 0.05], [2.5, 0.1], [0.05, -0.25], [-1.95, 1.15], [1.95, 1.1]], TOP = 0.24;

export class PopUpBook extends StageSet<Reading> {
  private folk = new Folk(this.scene);
  private book = new T.Group();
  private left = new T.Group();
  private leaf = paper(PAPER);
  private cover = paper('#8a2f5c');
  private layers: T.Mesh[] = [];
  private decor: T.Mesh[] = [];
  private pops: Pop[] = [];
  private shown = 0;
  private id = '';
  private opened = 0;
  private listeners: PlayerInfo[] = [];
  constructor(host: HTMLElement) {
    super(host, COLORS);
    this.view = { tall: 4.3, lift: 3, aim: 0.36 };
    room(this.scene, true);
    // Two halves, hinged at the spine: the left one swings over as the book opens.
    for (const side of [1, -1]) {
      const g = side < 0 ? this.left : new T.Group();
      const back = new T.Mesh(new T.BoxGeometry(3.55, 0.07, 3.75), this.cover), pages = new T.Mesh(new T.BoxGeometry(3.38, 0.16, 3.5), paper(PAPER)), top = new T.Mesh(new T.PlaneGeometry(3.3, 3.42).rotateX(-PI / 2), this.leaf);
      back.position.set(side * 1.78, 0.035, 0);
      pages.position.set(side * 1.69, 0.15, 0);
      top.position.set(side * 1.67, TOP - 0.004, 0);
      g.add(back, pages, top);
      solid(g);
      this.book.add(g);
    }
    this.book.position.z = 0.1;
    this.scene.add(this.book);
  }
  set(r: Reading) {
    if (r.id !== this.id) {
      const first = !this.id;
      this.id = r.id;
      this.opened = this.t;
      for (const m of this.layers) { this.book.remove(m); scrap(m); }
      for (const m of [...this.decor, ...this.pops.map((p) => p.mesh)]) this.book.remove(m);
      this.pops = [];
      const look = LOOK[r.place];
      this.leaf.color.set(look.page);
      this.cover.color.set(r.cover);
      this.layers = look.layers.map((l, i) => { const m = layer(i, l); m.position.set(0, TOP, DEPTHS[i]); this.book.add(m); return m; });
      this.decor = look.sky.map((e, i) => { const m = new T.Mesh(card, cutout(e)); m.position.set((i - 1) * 2.1, 0, -1.36); this.book.add(m); return m; });
      // Joined halfway through a story: only what would still be standing.
      this.shown = first ? Math.max(0, r.pics.length - SPOTS.length) : 0;
    }
    for (; this.shown < r.pics.length; this.shown++) {
      const slot = this.shown % SPOTS.length, old = this.pops.find((p) => p.slot === slot && p.gone === null), mesh = new T.Mesh(card, cutout(r.pics[this.shown]));
      if (old) old.gone = this.t;
      mesh.castShadow = true;
      mesh.visible = false;
      mesh.position.set(SPOTS[slot][0], TOP, SPOTS[slot][1]);
      this.book.add(mesh);
      this.pops.push({ mesh, slot, born: Math.max(this.t + (old ? 0.25 : 0), this.opened + 1.9), gone: null, size: 1.4 - slot * 0.03, seed: this.shown * 1.3 });
    }
    this.listeners = r.players;
    this.folk.set(r.players, {}, this.t);
    this.place();
  }
  protected place() {
    const ps = this.listeners, side = Math.ceil(ps.length / 2), near = side > 4 ? 4.2 : 4.75, gap = clamp((this.half - 0.9 - near) / Math.max(1, side - 1), 0.25, 1.7);
    // The more there are, the more rows they stand in.
    const rows = gap < 0.62 ? 3 : gap < 1.25 ? 2 : 1;
    ps.forEach((p, i) => { const k = Math.floor(i / 2), s = i % 2 ? 1 : -1; this.folk.send(p.id, s * (near + k * gap), 0.3 - (k % rows) * 1.15, -s * 0.7); });
  }
  protected mark(id: string) {
    const a = this.folk.all.get(id);
    return a ? ([a.x, -0.06, a.z + 0.4] as [number, number, number]) : null;
  }
  protected step(dt: number, calm: boolean) {
    const t = this.t, u = calm ? 99 : t - this.opened, open = smooth(u / 0.95);
    this.left.rotation.z = -(1 - open) * PI * 0.985;
    this.left.position.y = Math.sin(open * PI) * 0.15 + (1 - open) * 0.47;
    // Closed, the left half lies on top of the right one, so the book slides back to the middle as it opens.
    this.book.position.x = -(1 - open) * 1.7;
    this.layers.forEach((m, i) => { const k = u - 0.8 - i * 0.18; m.visible = k > 0; m.rotation.x = (1 - springy(k / 0.55)) * -1.5; });
    this.decor.forEach((m, i) => {
      const up = springy((u - 1.35 - i * 0.12) / 0.5);
      m.visible = u > 1.35 + i * 0.12;
      m.scale.setScalar(Math.max(0.001, up * 0.66));
      m.rotation.z = calm ? 0 : Math.sin(t * 0.9 + i * 2) * 0.1;
      m.position.y = 1.95 + (i === 1 ? 0.4 : 0) + (calm ? 0 : Math.sin(t * 0.7 + i) * 0.05);
    });
    let fresh = -9;
    this.pops = this.pops.filter((p) => {
      const age = calm ? 9 : t - p.born, bye = p.gone !== null ? (calm ? 1 : (t - p.gone) / 0.35) : 0;
      if (bye >= 1) { this.book.remove(p.mesh); return false; }
      if (age > 0) fresh = Math.max(fresh, p.born);
      p.mesh.visible = age > 0;
      p.mesh.scale.setScalar(p.size);
      // Folds up out of the page, takes a hop, then sways a little.
      p.mesh.rotation.set((1 - springy(age / 0.5) * (1 - bye)) * -1.55, 0, calm ? 0 : Math.sin(t * 1.6 + p.seed) * 0.05);
      p.mesh.position.y = TOP + (age > 0.45 && age < 1.25 && !calm ? Math.abs(Math.sin(((age - 0.45) / 0.8) * PI * 2)) * 0.3 * (1.25 - age) : 0);
      return true;
    });
    // The listeners start when something new jumps up.
    let n = 0;
    for (const a of this.folk.all.values()) {
      const since = t - fresh - 0.1 - (n % 4) * 0.12;
      const feel: Mood = fresh > 0 && since > 0 && since < 1.1 ? (['shock', 'cheer', 'clap', 'wave'] as Mood[])[(this.shown + n) % 4] : 'idle';
      if (feel !== a.mood) { a.mood = feel; a.since = t; }
      n++;
    }
    this.folk.step(t, dt, calm);
  }
}

// ---------- the writing room ----------
/** A small book, open or shut. */
class Tome {
  readonly root = new T.Group();
  private halves: T.Group[] = [];
  private pages: T.Mesh[] = [];
  private open = 1;
  constructor(color: string) {
    for (const side of [-1, 1]) {
      const g = new T.Group(), back = new T.Mesh(new T.BoxGeometry(0.56, 0.035, 0.74), paper(color)), leaf = new T.Mesh(new T.BoxGeometry(0.52, 1, 0.68).translate(0, 0.5, 0), paper(PAPER));
      back.position.set(side * 0.28, 0.018, 0);
      leaf.position.set(side * 0.265, 0.035, 0);
      g.add(back, leaf);
      this.pages.push(leaf);
      this.halves.push(g);
      this.root.add(g);
    }
    this.thick(0);
    solid(this.root);
  }
  /** Pages for every word written. */
  thick(n: number) { for (const p of this.pages) p.scale.y = 0.03 + Math.min(0.16, n * 0.0016); }
  step(want: number, amount: number) {
    this.open += (want - this.open) * Math.min(1, amount);
    this.halves[0].rotation.z = -(1 - this.open) * PI * 0.98;
    this.halves[0].position.y = (1 - this.open) * 0.2;
  }
}

export interface Writing {
  players: PlayerInfo[];
  /** Who has a book to write in right now. */
  writers: string[];
  done: string[];
  /** Team stories: who sits together, and how long their story is. */
  teams?: { team: string[]; words: number }[];
  /** Pass-along: the books move on when this changes. */
  turn: number;
  /** Pass-along: about how long the stories are. */
  words: number;
}
interface Flying { tome: Tome; from: [number, number]; to: [number, number]; /** 0 to 1: how far along. */ way: number; owner: string }
export class Desks extends StageSet<Writing> {
  private folk = new Folk(this.scene);
  private desks: { root: T.Group; wide: number }[] = [];
  private books: Flying[] = [];
  private quills = new Map<string, T.Group>();
  private state: Writing | null = null;
  private turn = -1;
  private shape = '';
  constructor(host: HTMLElement, private hues: string[]) {
    super(host, COLORS);
    this.view = { tall: 3.9, lift: 2.4, aim: 0.31 };
    room(this.scene, false);
  }
  set(s: Writing) {
    this.state = s;
    const mood: Record<string, Mood> = {};
    for (const p of s.players) mood[p.id] = s.done.includes(p.id) ? 'clap' : s.writers.includes(p.id) ? 'idle' : 'think';
    this.folk.set(s.players, mood, this.t);
    for (const p of s.players) if (!this.quills.has(p.id)) {
      const q = new T.Group();
      tube(q, '#e9dcc4', [0, 0.17, 0], 0.012, 0.016, 0.34);
      // The feather: a long vane curving off the shaft, dipped in pink.
      ball(q, '#fff8ee', [0.03, 0.31, 0], [0.075, 0.19, 0.01], [0, 0, -0.16]);
      ball(q, '#f1a9bd', [0.06, 0.44, 0.002], [0.05, 0.1, 0.011], [0, 0, -0.3]);
      tube(q, '#c9b48e', [0.03, 0.31, 0.01], 0.007, 0.004, 0.32, [0, 0, -0.16]);
      solid(q);
      this.scene.add(q);
      this.quills.set(p.id, q);
    }
    for (const [id, q] of this.quills) if (!s.players.some((p) => p.id === id)) { this.scene.remove(q); this.quills.delete(id); }
    this.place();
  }
  private desk(i: number, x: number, w: number) {
    const wide = Math.round(w * 50) / 50;
    if (this.desks[i]?.wide !== wide) {
      if (this.desks[i]) this.scene.remove(this.desks[i].root);
      const g = new T.Group();
      box(g, '#a86f4a', [0, 0.62, 0], [wide, 0.09, 0.95]);
      for (const a of [-1, 1]) for (const b of [-0.36, 0.36]) box(g, '#7d4f33', [a * (wide / 2 - 0.09), 0.29, b], [0.09, 0.58, 0.09]);
      solid(g);
      this.scene.add(g);
      this.desks[i] = { root: g, wide };
    }
    this.desks[i].root.position.set(x, 0, 0.75);
  }
  protected place() {
    const s = this.state;
    if (!s) return;
    const want: { id: string; x: number; words: number }[] = [];
    let n = 0;
    if (s.teams) {
      const bay = (this.half * 2 - 0.6) / s.teams.length;
      s.teams.forEach((t, i) => {
        const x = (i - (s.teams!.length - 1) / 2) * bay, gap = Math.min(1.45, (bay - 0.7) / Math.max(1, t.team.length - 1));
        this.desk(n++, x, clamp(bay * 0.55, 1.3, 2.4));
        t.team.forEach((id, k) => { const off = k - (t.team.length - 1) / 2; this.folk.send(id, x + off * gap, -0.35, -off * 0.35); });
        want.push({ id: t.team.join(), x, words: t.words });
      });
    } else {
      const gap = Math.min(2.1, (this.half * 2 - 1.6) / Math.max(1, s.players.length - 1));
      s.players.forEach(({ id }, i) => {
        const x = (i - (s.players.length - 1) / 2) * gap;
        this.desk(n++, x, Math.min(1.45, gap * 0.86));
        this.folk.send(id, x, -0.25);
        if (s.writers.includes(id)) want.push({ id, x, words: s.words });
      });
    }
    for (const d of this.desks.splice(n)) this.scene.remove(d.root);
    while (this.books.length > want.length) this.scene.remove(this.books.pop()!.tome.root);
    const moved = this.started && s.turn !== this.turn, shape = `${this.half.toFixed(1)}|${want.map((w) => w.id).join()}`;
    want.forEach((_, i) => {
      // Pass-along: each book goes on to the next writer along.
      const w = s.teams ? want[i] : want[(i + s.turn) % want.length], at: [number, number] = [w.x, 0.75];
      let b = this.books[i];
      if (!b) { b = { tome: new Tome(this.hues[i % this.hues.length]), from: at, to: at, way: 1, owner: w.id }; this.scene.add(b.tome.root); this.books.push(b); }
      b.tome.thick(w.words);
      b.owner = w.id;
      if (moved) { b.from = b.to; b.to = at; b.way = 0; } else if (shape !== this.shape) { b.from = b.to = at; b.way = 1; }
    });
    this.turn = s.turn;
    this.shape = shape;
  }
  protected mark(id: string) {
    const a = this.folk.all.get(id);
    return a ? ([a.x, -0.02, 1.35] as [number, number, number]) : null;
  }
  protected step(dt: number, calm: boolean) {
    const s = this.state!, t = this.t;
    this.folk.step(t, dt, calm);
    this.books.forEach((b, i) => {
      b.way = calm ? 1 : Math.min(1, b.way + dt / (0.95 + (i % 3) * 0.12));
      const u = smooth(b.way), flying = b.way < 1;
      b.tome.root.position.set(b.from[0] + (b.to[0] - b.from[0]) * u, 0.67 + Math.sin(u * PI) * (1.1 + (i % 3) * 0.2), b.from[1] + Math.sin(u * PI) * 0.35);
      b.tome.root.rotation.set(0.12, 0, flying ? Math.sin(u * PI * 2) * 0.35 : 0);
      // Flaps its way over; shuts once its writer is done.
      b.tome.step(flying ? 0.6 + Math.sin(t * 22) * 0.35 : s.done.includes(b.owner) ? 0 : 1, calm ? 1 : dt * (flying ? 25 : 7));
    });
    for (const [id, q] of this.quills) {
      const a = this.folk.all.get(id)!, book = this.books.find((b) => b.owner.split(',').includes(id));
      q.visible = !!book && book.way >= 1 && s.writers.includes(id) && !s.done.includes(id);
      if (!q.visible) continue;
      const k = calm ? 0 : t * 1.4 + a.seed;
      q.position.set(book!.to[0] + 0.08 + (k % 1) * 0.36, 0.79 + (calm ? 0 : Math.abs(Math.sin(t * 13 + a.seed)) * 0.03), book!.to[1] - 0.18 + (Math.floor(k) % 4) * 0.12);
      q.rotation.set(-0.3, 0, -0.5 + (calm ? 0 : Math.sin(t * 13) * 0.08));
    }
  }
}

// ---------- the shelf ----------
export interface Shelved { books: { id: string; title: string; words: number; pic?: string }[] }
export class Shelf extends StageSet<Shelved> {
  private books: { root: T.Group; sign: Sign }[] = [];
  private list: Shelved['books'] = [];
  private key = '';
  private born = 0;
  constructor(host: HTMLElement, private hues: string[]) {
    super(host, COLORS);
    this.view = { tall: 3.1, lift: 0.9, aim: 0.41 };
    room(this.scene, false);
    const plank = new T.Group();
    box(plank, '#8d5a3b', [0, 0.12, 0], [60, 0.24, 1.5]);
    box(plank, '#a86f4a', [0, 0.25, 0.02], [60, 0.03, 1.52]);
    this.scene.add(solid(plank));
  }
  set(s: Shelved) {
    this.list = s.books;
    this.place();
  }
  protected place() {
    if (!this.w) return;
    const n = this.list.length, gap = Math.min(2.5, (this.half * 2 - 1) / Math.max(1, n)), wide = Math.min(1.7, gap * 0.84), tall = wide * 1.36, key = `${wide.toFixed(2)}|${this.list.map((b) => b.id + b.title).join()}`;
    if (key !== this.key) {
      for (const b of this.books) { this.scene.remove(b.root); b.sign.dispose(); }
      this.born = this.key ? this.t - 9 : this.t;
      this.key = key;
      this.books = this.list.map((b, i) => this.bind(b, this.hues[i % this.hues.length], wide, tall));
    }
    this.books.forEach((b, i) => { b.root.position.x = (i - (n - 1) / 2) * gap; });
  }
  private bind(b: Shelved['books'][number], hue: string, wide: number, tall: number) {
    const root = new T.Group(), thick = 0.16 + Math.min(0.34, b.words * 0.003), sign = new Sign(wide, tall, 512);
    for (const s of [-1, 1]) box(root, hue, [0, tall / 2, s * (thick / 2 - 0.01)], [wide, tall, 0.04]);
    box(root, hue, [-wide / 2, tall / 2, 0], [0.05, tall, thick]);
    box(root, PAPER, [0.02, tall / 2, 0], [wide - 0.07, tall - 0.08, thick - 0.03]);
    sign.set(b.id, (c, w, h) => {
      c.fillStyle = hue;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#0000001f';
      c.fillRect(0, 0, w * 0.07, h);
      c.strokeStyle = '#fff8eecc';
      c.lineWidth = 7;
      c.strokeRect(w * 0.12, h * 0.05, w * 0.82, h * 0.9);
      c.fillStyle = '#fff8ee';
      c.beginPath();
      c.arc(w * 0.53, h * 0.74, w * 0.19, 0, PI * 2);
      c.fill();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `${w * 0.22}px ${EMOJI}`;
      c.fillStyle = '#3a1d2e';
      c.fillText(b.pic ?? '📖', w * 0.53, h * 0.753);
      words(c, b.title, { x: w * 0.16, y: h * 0.08, w: w * 0.74, h: h * 0.48 }, FONT, 74);
    });
    sign.mesh.position.set(0, tall / 2, thick / 2 + 0.014);
    root.add(sign.mesh);
    this.scene.add(solid(root));
    return { root, sign };
  }
  protected mark(id: string) {
    const i = this.list.findIndex((b) => b.id === id), b = this.books[i];
    return b ? ([b.root.position.x, 0.18, 0.8] as [number, number, number]) : null;
  }
  protected step(_dt: number, calm: boolean) {
    const t = this.t, turn = Math.floor(t / 1.6) % Math.max(1, this.books.length);
    this.books.forEach((b, i) => {
      // They drop onto the shelf one after another, then take turns to hop.
      const u = calm ? 9 : t - this.born - i * 0.14, down = clamp(u / 0.4, 0, 1), hop = calm || u < 2 || turn !== i ? 0 : Math.max(0, Math.sin((t % 1.6) * 4));
      b.root.visible = u > 0;
      b.root.position.y = 0.26 + (1 - down * down) * 4 + hop * 0.1;
      b.root.rotation.set(0, calm ? -0.1 : Math.sin(t * 0.6 + i) * 0.09 - 0.1, down === 1 && u < 1 && !calm ? Math.sin(u * 22) * 0.05 * (1 - u) : hop * 0.04);
    });
  }
}
