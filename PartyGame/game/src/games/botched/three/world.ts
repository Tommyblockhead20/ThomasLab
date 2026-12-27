// The Botched stadium in 3D: ground, stands, sky, light and cameras, plus the robots on it. Stadium.tsx works out what is
// happening from the simulation's frames and calls draw() once a frame; names, scores and commentary stay on its flat canvas on top.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { COURSE, JUMP, ST, SLOTS, partsOf, type EventId, type Leg, type Robot } from '../../../../shared/botched-rules';
import type { PlayerInfo } from '../../../../shared/types';
import type { Mood, Rig as Person } from '../../../ui/character-models';
import { Build, PI, finishes, scrap, shape, sign } from './build';
import { Crowd, character, hash, type Seat } from './people';
import { buildRobot3D, type Doing, type Rig } from './robot';
import { moveSurfaces, surfaceOf } from './surfaces';

/** The flat canvas's size; project() answers in it. */
const VW = 1000, VH = 560;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (v: number) => { const x = clamp(v, 0, 1); return x * x * (3 - 2 * x); };

export interface Setup {
  kind: EventId;
  arena: boolean;
  tug: boolean;
  /** Hot Potato: the ground keeps changing. */
  hot: boolean;
  /** Width of the track, its length, and where each lane runs. */
  width: number;
  length: number;
  lanes: number[];
  /** Arenas: starting radius. Tug of War: how many ropes. */
  radius: number;
  ropes: number;
  /** Rumble Run: how far the lane is squeezed in at x. */
  inset: (x: number) => number;
  fans: PlayerInfo[];
}
export interface Bot { r: Robot; color: string; x: number; y: number; z: number; yaw: number; pitch: number; sc: number; st: number; health: number; wind: number; shot: number; zap: number; strain: number; /** It was destroyed, not just stopped or pushed out. */ wrecked: boolean; wet: boolean }
export interface Mote { x: number; y: number; z: number; life: number; max: number; size: number; color: string; g: number }
export interface Frame {
  dt: number;
  /** Seconds since the curtain went up, and the length of the countdown. */
  el: number;
  countdown: number;
  t: number;
  ended: boolean;
  calm: boolean;
  bots: Bot[];
  /** Who the camera should keep in the shot. */
  watch: number[];
  decoys: { key: number; color: string; base?: Robot['base']; x: number; y: number; z: number; yaw: number }[];
  /** The ring's radius now (arenas), and whether it is closing in. */
  ring: number;
  closing: boolean;
  legs?: Leg[];
  spans: [number, number][];
  ground: (x: number) => number;
  /** Changes whenever the ground does. */
  groundKey: string;
  surface: (x: number) => string;
  slicks: { x: number; y: number; size: number; long: number }[];
  motes: Mote[];
  moods: Mood[];
  gate: { x: number; angle: number } | null;
  cords: { a: number; b: number }[];
  /** 0 to 1: how loud the crowd is. */
  joy: number;
  /** Slow-motion replay: stay close on this robot. */
  replay: number | null;
  /** Once it is over: who to circle in triumph. */
  hero: number | null;
}

// ---------- one renderer for everything ----------
let gl: T.WebGLRenderer | null = null, room: T.Texture | null = null, broken = false;
function renderer(): T.WebGLRenderer {
  if (gl) return gl;
  gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.NeutralToneMapping;
  gl.toneMappingExposure = 1.05;
  gl.domElement.className = 'bt-world';
  gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); broken = true; });
  const pm = new T.PMREMGenerator(gl);
  room = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  return gl;
}
/** False once the graphics driver has given up; the flat stadium takes over. */
export const healthy = () => !broken;

type Look = { sky: [string, string]; fog: string; sun: string; power: number; fill: number; hill: string[]; night?: boolean; snow?: boolean };
const LOOKS: Record<string, Look> = {
  day: { sky: ['#3f8fd6', '#d3ecf5'], fog: '#cfe6ee', sun: '#fff3d6', power: 2.6, fill: 1.1, hill: ['#8fb29a', '#6f9c84', '#a9c3b4'] },
  basin: { sky: ['#2f8fb5', '#c9f0ee'], fog: '#c6e9e8', sun: '#fff6e0', power: 2.6, fill: 1.15, hill: ['#6fa69c', '#4f8b86', '#93bdb4'] },
  hill: { sky: ['#6a6fb0', '#ffd3a1'], fog: '#f3cda6', sun: '#ffd9a0', power: 2.7, fill: 1, hill: ['#b98c7a', '#94756f', '#caa48c'] },
  night: { sky: ['#0b1026', '#39406e'], fog: '#2a3057', sun: '#dfe6ff', power: 2.5, fill: 1.5, hill: ['#2b3357', '#222a4a', '#353e66'], night: true },
  ice: { sky: ['#6fb1dd', '#f2fafe'], fog: '#e8f4fa', sun: '#fff8ec', power: 1.7, fill: 0.75, hill: ['#e6f1f8', '#c9dfec', '#f8fcff'], snow: true },
};
const lookFor = (k: EventId, arena: boolean) => LOOKS[k === 'ice' || k === 'pass' || k === 'icesumo' ? 'ice' : arena || k === 'potato' || k === 'rumble' ? 'night' : k === 'water' || k === 'splash' || k === 'river' ? 'basin' : k === 'hill' || k === 'mud' || k === 'jump' || k === 'lava' ? 'hill' : 'day'];

/** Painted signs, kept for next time. */
const boards = new Map<string, T.Material>();
interface Actor { rig: Rig; key: string; x: number; y: number; z: number; yaw: number; speed: number; accel: number; turn: number; health: number; hit: number; swing: number; st: number; gone: number; fly: number }
interface Bit { g: T.Object3D; v: T.Vector3; w: T.Vector3; life: number; floor: number }

export class World {
  private scene = new T.Scene();
  private cam = new T.PerspectiveCamera(30, VW / VH, 0.5, 600);
  private sun: T.DirectionalLight;
  /** The road, which Hot Potato keeps swapping, and what stands beside it, which stays. */
  private course = new T.Group();
  private beside = new T.Group();
  private besideKey = '';
  private sky = new T.Group();
  private clouds: T.Object3D[] = [];
  private mats = finishes();
  private crowd = new Crowd(620);
  private people: Person[];
  private actors: Actor[] = [];
  private decoys = new Map<number, { rig: Rig; seen: number }>();
  private bits: Bit[] = [];
  private motes: T.InstancedMesh;
  private flakes: T.Points | null = null;
  private slicks: T.Mesh[] = [];
  private cords: T.Group[] = [];
  private water: { mesh: T.Mesh; base: Float32Array }[] = [];
  private gate = new T.Group();
  private ringTop: T.Group | null = null;
  private stands: { x0: number; x1: number; base: number }[] = [];
  private arcSeats: Seat[] = [];
  private spot: T.Vector3[] = [];
  private look: Look;
  private at = new T.Vector3();
  private far = 40;
  /** What the camera is looking at this very frame (the way in sweeps along the course). */
  private eye = new T.Vector3();
  private az = 0;
  private up = 0.4;
  private shake = 0;
  private key = '';
  private window: [number, number] = [0, 0];
  private slow = 0;
  private frames = 0;
  private ratio = Math.min(1.5, window.devicePixelRatio || 1);
  private frame = 0;
  /** Pixels (of the flat canvas) to a metre, about where the action is. */
  scale = 20;

  constructor(private s: Setup, private host: HTMLElement) {
    const r = renderer();
    host.prepend(r.domElement);
    this.look = lookFor(s.kind, s.arena);
    this.scene.environment = room;
    this.scene.environmentIntensity = this.look.night ? 0.35 : 0.5;
    this.scene.fog = new T.Fog(this.look.fog, 90, 330);
    this.sun = new T.DirectionalLight(this.look.sun, this.look.power);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target, new T.HemisphereLight(this.look.sky[1], this.look.snow ? '#dbe8f0' : '#6d6a55', this.look.fill), this.course, this.beside, this.sky, this.crowd.group, this.gate);
    this.makeSky();
    this.people = s.fans.map((p) => { const c = character(p); this.scene.add(c.root); return c; });
    this.motes = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ transparent: true, opacity: 0.72, depthWrite: false, emissive: '#555555' }), 900);
    this.motes.frustumCulled = false;
    this.motes.count = 0;
    this.scene.add(this.motes);
    this.makeGate();
    if (s.arena) this.makeArena();
    if (s.tug) this.makeField();
  }

  // ---------- scenery ----------
  private makeSky() {
    const g = new T.SphereGeometry(420, 24, 16), top = new T.Color(this.look.sky[0]), low = new T.Color(this.look.sky[1]), c = new T.Color(), ink = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < g.attributes.position.count; i++) c.copy(low).lerp(top, clamp(g.attributes.position.getY(i) / 230, 0, 1) ** 0.7).toArray(ink, i * 3);
    g.setAttribute('color', new T.BufferAttribute(ink, 3));
    this.sky.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false })));
    const hills = new Build();
    for (let i = 0; i < 46; i++) {
      const a = PI + (i / 45) * PI * 1.1 - PI * 0.05, h = hash(i * 3), d = 210 + h * 90, tall = 22 + hash(i * 7) * 46;
      hills.cone(this.look.hill[i % 3], [Math.cos(a) * d, tall / 2 - 12, Math.sin(a) * d], 30 + h * 34, tall, [0, h * 6, 0], undefined, 6);
      if (tall > 46 || this.look.snow) hills.cone('#ffffff', [Math.cos(a) * d, tall - 12 - tall * 0.11, Math.sin(a) * d], (30 + h * 34) * 0.225, tall * 0.225, [0, h * 6, 0], undefined, 6);
    }
    const flat = { ...this.mats, paint: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }) };
    hills.into(this.sky, flat, false);
    if (this.look.night) {
      const p = new Float32Array(600 * 3);
      for (let i = 0; i < 600; i++) { const a = hash(i) * PI * 2, u = 0.08 + hash(i + 900) * 0.9; p.set([Math.cos(a) * 400 * Math.sqrt(1 - u * u), 400 * u, Math.sin(a) * 400 * Math.sqrt(1 - u * u)], i * 3); }
      this.sky.add(new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)), new T.PointsMaterial({ color: '#dfe8ff', size: 2, sizeAttenuation: false, fog: false, depthWrite: false })));
    } else
      for (let i = 0; i < 9; i++) {
        const b = new Build(), g2 = new T.Group();
        for (let k = 0; k < 5; k++) b.ball('#ffffff', [(k - 2) * 7 + hash(i + k) * 3, hash(i * 5 + k) * 3, hash(k * 9 + i) * 4], [6 + hash(k + i * 3) * 4, 3 + hash(k * 7 + i) * 2.4, 4.5]);
        b.into(g2, { ...this.mats, paint: new T.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.88 }) }, false);
        g2.position.set((hash(i * 11) - 0.5) * 460, 62 + hash(i * 13) * 55, -170 - hash(i * 17) * 90);
        this.clouds.push(g2);
        this.sky.add(g2);
      }
    if (this.look.snow) {
      const p = new Float32Array(700 * 3);
      for (let i = 0; i < p.length; i++) p[i] = hash(i) * 60;
      this.flakes = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)), new T.PointsMaterial({ color: '#ffffff', size: 0.17, transparent: true, opacity: 0.9, depthWrite: false }));
      this.flakes.frustumCulled = false;
      this.scene.add(this.flakes);
    }
  }
  /** Tall lamps, lit at night. */
  private mast(b: Build, x: number, y: number, z: number, turn: number) {
    const c = Math.cos(turn), s = Math.sin(turn);
    b.cyl('#5d6b75', [x, y + 7, z], 0.24, 0.14, 14, 'y', 'metal').box('#39444c', [x + s * 0.25, y + 14.2, z + c * 0.25], [3.4, 1.7, 0.35], 0.08, [0.35, turn, 0]);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { const u = -1.2 + i * 0.8; b.ball(this.look.night ? '#fffbe6' : '#eef3f5', [x + u * c + s * 0.5, y + 13.85 + k * 0.75, z - u * s + c * 0.5], [0.27, 0.27, 0.16], this.look.night ? 'glow' : 'paint', [0.35, turn, 0]); }
  }
  private board(text: string, at: [number, number, number], w: number, h: number, turn: number, o: Parameters<typeof sign>[1], to: T.Object3D = this.course) {
    const key = text + JSON.stringify(o);
    let mat = boards.get(key);
    if (!mat) boards.set(key, (mat = new T.MeshStandardMaterial({ map: sign(text, o), roughness: 0.7, transparent: !o?.paper, side: T.DoubleSide })));
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    m.position.set(...at);
    m.rotation.y = turn;
    to.add(m);
    return m;
  }
  private tree(b: Build, x: number, y: number, z: number, h: number) {
    const s = 0.8 + h * 0.7, snow = this.look.snow, c = snow ? ['#cfe0e6', '#e6f0f4', '#ffffff'] : [['#2f7a52', '#38905f', '#45a870'], ['#4d8f3a', '#5da646', '#6fbb54']][h > 0.6 ? 1 : 0];
    b.cyl('#7a5236', [x, y + 0.7 * s, z], 0.2 * s, 0.15 * s, 1.6 * s);
    for (let i = 0; i < 3; i++) b.cone(c[i], [x, y + (1.9 + i * 1.15) * s, z], (1.5 - i * 0.36) * s, 1.9 * s, [0, h * 9 + i, 0], undefined, 8);
  }

  /** The track from x0 to x1, with everything beside it. */
  private makeCourse(f: Frame, x0: number, x1: number) {
    const { s } = this, W = s.width, { ground } = f, step = 0.5;
    this.course.children.slice().forEach(scrap);
    this.water = [];
    const wet = (x: number) => f.spans.some(([a, b]) => x >= a && x < b);
    const hilly = s.kind === 'hill' || s.kind === 'pass';
    // --- road, one strip per stretch of the same surface
    type Strip = { kind: string; xs: number[] };
    const strips: Strip[] = [];
    const steep = (x: number) => Math.abs(ground(x + step) - ground(x)) > step * 3;
    for (let x = Math.max(-12, x0); x < x1 - 1e-6; x += step) {
      const kind = wet(x + step / 2) ? 'none' : f.surface(x + step / 2), last = strips.at(-1);
      if (last && last.kind === kind && !steep(x - step)) last.xs.push(x + step);
      else strips.push({ kind, xs: [x, x + step] });
    }
    const side: number[] = [], sideInk: number[] = [], earth = new T.Color(s.kind === 'water' ? '#7a5230' : this.look.snow ? '#b9cbd6' : '#6d4f3b'), deep = earth.clone().multiplyScalar(0.7);
    for (const { kind, xs } of strips) {
      if (kind === 'none') continue;
      const pos: number[] = [], uv: number[] = [], index: number[] = [];
      const y = (x: number, first: boolean) => ground(first ? x + 0.01 : x - 0.01);
      xs.forEach((x, i) => {
        const h = y(x, i === 0), inn = s.inset(x);
        pos.push(x, h, -inn, x, h, -(W - inn));
        uv.push(x / 4, inn / 4, x / 4, (W - inn) / 4);
        if (i) { const k = i * 2; index.push(k - 2, k, k - 1, k, k + 1, k - 1); }
      });
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      const m = new T.Mesh(g, surfaceOf(kind));
      m.receiveShadow = true;
      this.course.add(m);
      // Its near and far edges, and the ends where the ground drops away.
      const wall = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
        side.push(ax, ay, az, ax, ay - 0.9, az, bx, by, bz, bx, by, bz, ax, ay - 0.9, az, bx, by - 0.9, bz);
        for (const c of [earth, deep, earth, earth, deep, deep]) sideInk.push(c.r, c.g, c.b);
      };
      for (let i = 1; i < xs.length; i++) {
        const [a, b] = [xs[i - 1], xs[i]], [ha, hb] = [y(a, i === 1), y(b, false)];
        wall(a, ha, -s.inset(a), b, hb, -s.inset(b));
        wall(b, hb, -(W - s.inset(b)), a, ha, -(W - s.inset(a)));
      }
      const end = xs.at(-1)!, h = y(end, false), drop = Math.max(0, h - ground(end + 0.02));
      for (let d = 0; d < drop; d += 0.9) { const hh = h - d; wall(end, hh, 0, end, hh, -W); }
    }
    if (side.length) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(side, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(sideInk, 3));
      g.computeVertexNormals();
      this.course.add(new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.95 })));
    }
    this.makeLand(f, x0, x1, hilly);
    for (const [a, b] of f.spans) this.makeWater(Math.max(a, x0 - 40), Math.min(b, x1 + 40), W + 3.1);

    // --- everything standing on it
    const b = new Build();
    const paintable = (x: number) => !wet(x) && ground(x) - ground(x + 0.5) < 1;
    if (s.kind !== 'rumble')
      for (let i = 1; i < s.lanes.length; i++) {
        const z = -(s.lanes[i - 1] + s.lanes[i]) / 2;
        for (let x = Math.ceil(Math.max(-11, x0) / 2.4) * 2.4; x < x1; x += 2.4) if (paintable(x) && paintable(x + 1.2) && f.surface(x) !== 'sand') b.box('#f4f4f0', [x + 0.6, (ground(x) + ground(x + 1.2)) / 2 + 0.012, z], [1.2, 0.02, 0.1], 0, [0, 0, Math.atan2(ground(x + 1.2) - ground(x), 1.2)]);
      }
    const checker = (x: number) => { const a = s.inset(x), n = Math.round((W - 2 * a) / 0.7), d = (W - 2 * a) / n; for (let j = 0; j < n; j++) for (let k = 0; k < 2; k++) b.box((j + k) % 2 ? '#17171c' : '#ffffff', [x + (k + 0.5) * 0.7, ground(x) + 0.018, -(a + (j + 0.5) * d)], [0.7, 0.02, d], 0); };
    if (x0 < 0) checker(-1.4);
    const finish = s.kind !== 'hill' && s.kind !== 'jump' && !s.hot;
    if (finish) {
      checker(s.length);
      const L = s.length + 0.7, y = ground(s.length);
      for (const z of [0.7, -W - 0.7]) b.box('#e9edf0', [L, y + 2.9, z], [0.45, 5.8, 0.45], 0.05, undefined, 'metal').box('#ef476f', [L, y + 0.3, z], [0.9, 0.6, 0.9], 0.08);
      b.box('#ef476f', [L, y + 5.4, -W / 2], [0.7, 1.5, W + 2.4], 0.1);
      for (let i = 0; i < 12; i++) b.box(i % 2 ? '#17171c' : '#ffffff', [L, y + 6.3, -W / 2 + (i - 5.5) * ((W + 2.4) / 12)], [0.72, 0.3, (W + 2.4) / 12], 0);
      for (const t of [-1, 1]) this.board('FINISH', [L + t * 0.37, y + 5.4, -W / 2], Math.min(W, 8), 1.3, (t * PI) / 2, { w: 512, h: 96 });
    }
    for (let x = Math.ceil(x0 / 5) * 5; x < x1; x += 5) if (!wet(x) && x > -11) {
      const y = ground(x), z = s.kind === 'rumble' ? 0.7 - s.inset(x) : 0.7;
      b.cone('#ff7b00', [x, y + 0.36, z], 0.24, 0.72).box('#ff7b00', [x, y + 0.02, z], [0.56, 0.05, 0.56], 0.02).cyl('#ffffff', [x, y + 0.36, z], 0.135, 0.095, 0.13);
    }
    for (let m = 25; m < (s.kind === 'hill' ? x1 : s.hot || s.kind === 'jump' ? 0 : s.length); m += 25) if (m > x0) this.board(`${m} m`, [m, ground(m) + 1.9, -W - 1.2], 2.3, 0.9, 0, { w: 192, h: 76, ink: '#1b1b2f', paper: '#ffffff' }), b.cyl('#8c98a0', [m, ground(m) + 0.8, -W - 1.24], 0.06, 0.06, 1.6, 'y', 'metal');
    for (const g of f.legs ?? (s.kind === 'obstacle' ? COURSE : [])) if (g.kind === 'log' && g.from > x0 && g.from < x1) {
      const r = (g.p ?? 0.7) / 2, x = g.from + 0.5, y = ground(g.from) + r;
      b.cyl('#8a5a34', [x, y, -W / 2], r, r, W - 0.3, 'z', undefined, 14);
      for (const z of [-0.14, -W + 0.14]) b.cyl('#d9b27c', [x, y, z], r * 0.86, r * 0.86, 0.04, 'z').cyl('#b98a54', [x, y, z], r * 0.5, r * 0.5, 0.05, 'z');
      for (let k = 0; k < W; k++) b.box('#6b4224', [x + Math.cos(k * 2.1) * r * 0.97, y + Math.abs(Math.sin(k * 2.1)) * r * 0.97, -0.6 - k], [0.05, 0.05, 0.7], 0);
    }
    for (let x = Math.max(0, x0); x < x1; x += 0.7) if (f.surface(x) === 'rough' && !wet(x)) {
      const k = Math.round(x / 0.7), q = 0.09 + hash(k * 3) * 0.2, a = s.inset(x);
      b.add(shape('rock', () => new T.DodecahedronGeometry(1, 0)), ['#9c8672', '#7d6a58', '#b3a08c'][k % 3], [x, ground(x) + q * 0.3, -(a + 0.3 + hash(k * 11) * (W - 2 * a - 0.6))], [hash(k), hash(k + 5) * 3, 0], [q, q * 0.75, q * 0.9]);
    }
    if (s.kind === 'jump') {
      const a = JUMP.runway - JUMP.rampLen, h = JUMP.rampLen * Math.tan(JUMP.angle);
      b.plate('#f4a261', [a, 0, -W / 2], [[0, 0], [JUMP.rampLen, 0], [JUMP.rampLen, h]], W - 0.3, undefined, undefined, 0.02);
      for (let k = 0; k < 5; k++) b.box('#ffffff', [a + (k + 0.6) * 1.15, (k + 0.6) * 1.15 * Math.tan(JUMP.angle) + 0.02, -W / 2], [0.35, 0.03, W - 0.4], 0, [0, 0, JUMP.angle]);
      for (let m = 5; m <= 85; m += 5) { b.box(m % 10 ? '#fff8e0' : '#ef476f', [JUMP.runway + m, 0.02, -W / 2], [m % 10 ? 0.07 : 0.16, 0.02, W], 0); if (m % 10 === 0) this.board(`${m} m`, [JUMP.runway + m, 1.1, -W - 1], 2.4, 1, 0, { w: 192, h: 80, ink: '#ffffff', paper: '#e76f51' }); }
    }
    b.into(this.course, this.mats);
    // --- beside it: stands on the flat, forest in the hills
    const key = `${x0}:${x1}`;
    if (this.besideKey === key) return;
    this.besideKey = key;
    this.beside.children.slice().forEach(scrap);
    this.stands = [];
    if (hilly) for (let x = Math.floor(x0 / 3.2) * 3.2; x < x1; x += 3.2) for (const k of [0, 1, 2, 3]) {
      const h = hash(x * 3 + k * 17);
      if (h < 0.35) continue;
      const z = k ? -(W + 4.5 + k * 5.5 + h * 5) : 9 + h * 14;
      this.tree(b, x + h * 2, ground(x) + this.bump(x, -z, W), z, h);
    }
    else {
      const size = 14;
      for (let x = Math.floor(x0 / size) * size; x < x1; x += size) {
        const base = s.hot || wet(x + size / 2) ? 0 : Math.round(ground(x + size / 2) * 2) / 2, c = x + size / 2;
        this.stands.push({ x0: x, x1: x + size, base });
        for (let r = 0; r < 6; r++) b.box(r % 2 ? '#c3ccd4' : '#aeb9c3', [c, base + 0.55 + r * 0.55 - 0.02, -(W + 4.3 + r * 1.5)], [size, 1.1 + r * 1.1, 1.5], 0);
        b.box('#2b3f52', [c, base + 0.55, -(W + 3.45)], [size, 1.15, 0.16], 0).box('#ffd166', [c, base + 1.16, -(W + 3.45)], [size, 0.09, 0.22], 0);
        b.box('#33475a', [c, base + 5.4, -(W + 12.8)], [size, 11, 0.4], 0);
        // A roof over the back rows.
        b.box('#ef476f', [c, base + 10.8, -(W + 9.8)], [size, 0.25, 7], 0, [0.12, 0, 0]).box('#ffffff', [c, base + 10.35, -(W + 6.32)], [size, 0.55, 0.14], 0);
        b.cyl('#8c98a0', [x, base + 5.4, -(W + 11.8)], 0.16, 0.16, 10.8, 'y', 'metal');
        const k = Math.round(x / size);
        this.board(['BOTCHED', 'BOLTS & CO', 'RUSTY’S SCRAP', 'BOTCHED', 'NUTS 4 NUTS', 'OIL’S WELL'][((k % 6) + 6) % 6], [c, base + 0.56, -(W + 3.36)], 6.4, 0.8, 0, { w: 512, h: 64, ink: k % 2 ? '#ffd166' : '#ffffff' }, this.beside);
        if (k % 3 === 0) this.mast(b, x, base, -(W + 14), 0);
        if (hash(k * 5) > 0.4) this.tree(b, c + hash(k) * 5, base - 0.35, 12 + hash(k * 3) * 16, hash(k * 9));
      }
    }
    b.into(this.beside, this.mats);
  }
  /** Rolling country beyond the course. */
  private bump(x: number, y: number, W: number) {
    const out = Math.max(0, Math.max(-y - 6, y - W - 16)) / 20;
    return -0.3 + Math.min(1, out) * (Math.sin(x * 0.07 + y * 0.05) + Math.sin(x * 0.031 - y * 0.09)) * 1.6;
  }
  private makeLand(f: Frame, x0: number, x1: number, hilly: boolean) {
    const { s } = this, W = s.width, xs: number[] = [], ys = [-95, -60, -38, -22, -11, -4, -0.7, W + 0.7, W + 3.2, W + 14, W + 26, W + 48, W + 90, W + 170];
    for (let x = x0 - 90; x <= x1 + 90; x += 4) xs.push(x);
    for (const [a, b] of f.spans) xs.push(a - 0.05, a + 0.05, b - 0.05, b + 0.05);
    xs.sort((a, b) => a - b);
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    xs.forEach((x, i) => ys.forEach((y, j) => {
      const pond = f.spans.some(([a, b]) => x > a && x < b) && y > -80 && y < W + 3.1;
      const slope = f.surface(x) === 'ramp' || f.surface(x) === 'snow' || hilly || s.kind === 'obstacle' ? f.ground(clamp(x, x0, x1)) : 0;
      pos.push(x, pond ? -2.2 : slope + this.bump(x, y, W) - (j === 6 || j === 7 ? 0.25 : 0), -y);
      uv.push(x / 9, y / 9);
      if (i && j) { const a = i * ys.length + j; index.push(a, a - ys.length, a - 1, a - 1, a - ys.length, a - ys.length - 1); }
    }));
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new T.Mesh(g, surfaceOf(this.look.snow ? 'snow' : s.kind === 'jump' || s.kind === 'lava' ? 'sand' : 'grass'));
    m.receiveShadow = true;
    this.course.add(m);
  }
  private makeWater(a: number, b: number, back: number, front = 120, level = -0.15) {
    if (b <= a) return;
    const nx = Math.min(80, Math.ceil((b - a) / 1.3)), g = new T.PlaneGeometry(b - a, front + back, nx, 74).rotateX(-PI / 2).translate((a + b) / 2, level, (front - back) / 2);
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: '#1f8fdc', roughness: 0.16, metalness: 0.35, transparent: true, opacity: 0.8, flatShading: true, envMapIntensity: 2.2 }));
    m.receiveShadow = true;
    this.course.add(m);
    this.water.push({ mesh: m, base: (g.attributes.position.array as Float32Array).slice() });
  }

  private makeArena() {
    const { s } = this, R = s.radius, b = new Build(), ice = s.kind === 'icesumo', moat = s.kind === 'moat';
    const floor = new T.Mesh(new T.CircleGeometry(230, 48).rotateX(-PI / 2).translate(0, -3.2, 0), new T.MeshStandardMaterial({ color: ice ? '#dfeef7' : '#2c3350', roughness: 0.95 }));
    floor.receiveShadow = true;
    this.course.add(floor);
    // Stands round the back and sides; the near side stays open for the camera.
    const from = -0.24 * PI, to = 1.24 * PI, rows = 7, n = 44;
    for (let r = 0; r < rows; r++) {
      const d = R + 5 + r * 1.55, y = r * 0.85 - 1.4;
      for (let i = 0; i < n; i++) { const a = from + ((i + 0.5) / n) * (to - from); b.box(ice ? (r % 2 ? '#a9c3d6' : '#c3d8e6') : r % 2 ? '#4a5480' : '#596494', [Math.cos(a) * d, y - 1.2, -Math.sin(a) * d], [1.56, 2.6, (d * (to - from)) / n + 0.12], 0, [0, a, 0]); }
      const seats = Math.floor((d * (to - from)) / 1.12);
      for (let i = 0; i < seats; i++) {
        const h = hash(i * 13 + r * 71);
        if (h < 0.1) continue;
        const a = from + ((i + 0.5 + (r % 2) * 0.5) / seats) * (to - from);
        this.arcSeats.push({ x: Math.cos(a) * d, y: y + 0.1, z: -Math.sin(a) * d, face: a - PI / 2 + PI, h: (h - 0.1) / 0.9 });
      }
    }
    for (let i = 0; i < n; i++) { const a = from + ((i + 0.5) / n) * (to - from), d = R + 4.1; b.box(i % 2 ? '#ef476f' : '#ffd166', [Math.cos(a) * d, -1.35, -Math.sin(a) * d], [0.16, 1.1, (d * (to - from)) / n + 0.05], 0, [0, a, 0]); }
    for (const a of [0.02, 0.3, 0.7, 0.98]) this.mast(b, Math.cos(a * PI) * (R + 18), -2, -Math.sin(a * PI) * (R + 18), (a - 0.5) * PI);
    b.into(this.course, this.mats);
    s.fans.forEach((_, i) => { const a = PI * (0.1 + (0.8 * (i + 0.5)) / s.fans.length); const d = moat ? R + 5 : R + 3; this.spot.push(new T.Vector3(Math.cos(a) * d, moat ? -1.28 : -1.5, -Math.sin(a) * d)); });
    if (moat) this.arcSeats = this.arcSeats.filter((q) => !this.spot.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 1.1));
    // The ring itself: scaled as it closes in.
    const ring = (this.ringTop = new T.Group()), d = new Build(), m = 48;
    const kind = ice ? 'ice' : s.kind === 'mudbrawl' ? 'mud' : s.kind === 'sumo' ? 'sand' : 'flat';
    const top = new T.CircleGeometry(1, 64), uv = top.attributes.uv, p = top.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) * R) / 4, (p.getY(i) * R) / 4);
    const disc = new T.Mesh(top.rotateX(-PI / 2), surfaceOf(kind));
    disc.receiveShadow = true;
    ring.add(disc);
    for (let i = 0; i < m; i++) { const a = ((i + 0.5) / m) * PI * 2; d.box(i % 2 ? '#ffd166' : '#1b1b2f', [Math.cos(a) * 0.965, 0.004, -Math.sin(a) * 0.965], [0.07, 0.012, (PI * 2 * 0.99) / m], 0, [0, a, 0]).box(i % 4 < 2 ? '#4c5384' : '#3a4069', [Math.cos(a) * 0.985, -0.5, -Math.sin(a) * 0.985], [0.03, 0.98, (PI * 2) / m + 0.002], 0, [0, a, 0]); }
    d.ring('#ffffff', [0, 0.002, 0], 0.45, 0.004, [PI / 2, 0, 0]);
    d.into(ring, this.mats);
    this.course.add(ring);
    if (moat) {
      // Water all round the platform, up to the barrier.
      const g = new T.RingGeometry(1, R + 4, 56, 9).rotateX(-PI / 2).translate(0, -0.55, 0), w = new T.Mesh(g, new T.MeshStandardMaterial({ color: '#1f8fdc', roughness: 0.16, metalness: 0.35, transparent: true, opacity: 0.88, flatShading: true, envMapIntensity: 2.2 }));
      w.receiveShadow = true;
      this.course.add(w);
      this.water.push({ mesh: w, base: (g.attributes.position.array as Float32Array).slice() });
    }
  }
  private makeField() {
    const { s } = this, b = new Build(), deep = (s.ropes - 1) * 6.5 + 5, land = new T.Mesh(new T.CircleGeometry(230, 40).rotateX(-PI / 2).translate(0, -0.04, 0), surfaceOf('grass'));
    const uv = land.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 60, uv.getY(i) * 60);
    land.receiveShadow = true;
    this.course.add(land);
    for (let m = 0; m < s.ropes; m++) {
      const z = -(1.5 + m * 6.5);
      for (const x of [-8.3, 8.3]) b.box('#d2b077', [x, 0.02, z], [13.4, 0.06, 3.3], 0.02);
      b.box('#4a2f19', [0, 0.0, z], [3.2, 0.08, 3.9], 0.03);
      for (let k = 0; k < 12; k++) b.ball('#5f3f24', [(hash(k + m) - 0.5) * 2.8, 0.03, z + (hash(k * 5 + m) - 0.5) * 3.4], [0.2 + hash(k) * 0.3, 0.05, 0.2 + hash(k * 3) * 0.2]);
      for (const x of [-7.6, 7.6]) b.box('#ffffff', [x, 0.07, z], [0.14, 0.02, 3.3], 0);
    }
    b.box('#a47148', [0, 0.45, 4.5], [10, 0.14, 1], 0.04);
    for (const x of [-4.4, 4.4]) b.box('#7d5333', [x, 0.2, 4.5], [0.2, 0.45, 0.8], 0.03);
    b.cyl('#dfe5ea', [0, 3, -deep - 1.4], 0.08, 0.06, 6.4, 'y', 'metal');
    // Low stands along the back, bunting, and trees all round.
    for (let r = 0; r < 4; r++) b.box(r % 2 ? '#c3ccd4' : '#aeb9c3', [0, 0.35 + r * 0.32, -(deep + 6.2 + r * 1.5)], [46, 0.7 + r * 0.64, 1.5], 0);
    b.box('#2b3f52', [0, 0.4, -(deep + 5.35)], [46, 0.9, 0.16], 0);
    for (let i = 0; i < 34; i++) b.plate(['#ef476f', '#ffd166', '#06d6a0', '#118ab2'][i % 4], [-23 + i * 1.4, 3.3 - Math.sin(((i % 9) / 8) * PI) * 0.5, -(deep + 5.2)], [[-0.35, 0], [0.35, 0], [0, -0.7]], 0.03, undefined, undefined, 0);
    for (let i = 0; i < 34; i++) { const a = PI + (i / 33) * PI * 1.0 - 0, d = 34 + hash(i * 3) * 34; this.tree(b, -Math.cos(a) * d, 0, -deep * 0.5 + Math.sin(a) * d - 4, hash(i * 7)); }
    b.into(this.course, this.mats);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 40; i++) { const h = hash(i * 13 + r * 7); if (h > 0.12) this.arcSeats.push({ x: -22.4 + (i + (r % 2) * 0.5) * 1.14, y: 0.7 + r * 0.64, z: -(deep + 6.2 + r * 1.5), face: 0, h: (h - 0.12) / 0.88 }); }
    s.fans.forEach((_, i) => this.spot.push(new T.Vector3(-13 + (26 * (i + 0.5)) / s.fans.length, 0, -deep - 2.4)));
  }
  private makeGate() {
    const b = new Build(), W = this.s.width + 1.4;
    for (let i = 0; i < 10; i++) b.box(i % 2 ? '#ffffff' : '#e63946', [0, 0, ((i + 0.5) / 10) * W], [0.18, 0.55, W / 10], 0.02);
    b.into(this.gate, this.mats);
    this.gate.visible = false;
  }

  // ---------- each frame ----------
  /** Where a spot in the simulation lands on the flat canvas. */
  project(x: number, y: number, z: number): [number, number] {
    const v = V1.set(x, z, -y).project(this.cam);
    return v.z > 1 ? [-999, -999] : [((v.x + 1) / 2) * VW, ((1 - v.y) / 2) * VH];
  }
  draw(f: Frame) {
    const { s } = this, dt = Math.min(0.1, f.dt), t = f.t;
    this.frame++;
    this.aim(f, dt);
    if (!s.arena && !s.tug) {
      // Hot Potato's road never ends, so only the stretch around the camera is built.
      const near: [number, number] = s.hot ? [Math.floor((this.at.x - 70) / 40) * 40, Math.ceil((this.at.x + 110) / 40) * 40] : [-40, s.length + 60];
      if (this.key !== f.groundKey || near[0] < this.window[0] || near[1] > this.window[1]) {
        this.key = f.groundKey;
        this.window = near;
        this.makeCourse(f, near[0], near[1]);
      }
    }
    moveSurfaces(t);
    if (this.ringTop) { this.ringTop.scale.set(f.ring, s.kind === 'moat' ? 2.6 : 3.2, f.ring); }
    for (const w of this.water) {
      const p = w.mesh.geometry.attributes.position as T.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const x = w.base[i * 3], z = w.base[i * 3 + 2]; p.setY(i, w.base[i * 3 + 1] + (f.calm ? 0 : Math.sin(x * 0.9 + t * 1.9) * 0.09 + Math.sin(z * 1.1 - t * 1.4 + x * 0.5) * 0.09 + Math.sin(x * 2.3 - z * 1.7 + t * 2.6) * 0.04)); }
      p.needsUpdate = true;
    }
    f.bots.forEach((b, i) => this.drawBot(b, i, f, dt));
    this.drawDecoys(f, dt);
    this.drawBits(dt);
    this.drawExtras(f);
    this.drawPeople(f);
    this.sky.position.set(this.at.x, 0, this.at.z);
    this.clouds.forEach((c, i) => { c.position.x += dt * (0.7 + (i % 3) * 0.4); if (c.position.x > 260) c.position.x = -260; });
    if (this.flakes) {
      this.flakes.position.set(this.at.x - 30, 0, this.at.z - 30);
      const p = this.flakes.geometry.attributes.position as T.BufferAttribute;
      if (!f.calm) for (let i = 0; i < p.count; i++) { p.setY(i, (p.getY(i) - dt * (2 + (i % 5) * 0.4) + 30) % 30); p.setX(i, (p.getX(i) + dt * 0.8 + 60) % 60); }
      p.needsUpdate = true;
    }
    this.render(f.dt);
  }

  private drawBot(b: Bot, i: number, f: Frame, dt: number) {
    const key = JSON.stringify(SLOTS.map((x) => b.r[x] ?? 0)) + (b.r.base ?? '') + JSON.stringify(b.r.lv ?? {}) + b.color;
    let a = this.actors[i];
    if (!a || a.key !== key) {
      const old = a?.rig;
      const rig = buildRobot3D(b.r, b.color);
      this.scene.add(rig.root);
      a = this.actors[i] = { ...(a ?? { x: b.x, y: b.y, z: b.z, yaw: b.yaw, speed: 0, accel: 0, turn: 0, health: b.health, hit: 9, swing: 9, st: b.st, gone: b.st === ST.out && b.wrecked ? 9 : 0, fly: 0 }), rig, key };
      old?.dispose();
    }
    const vx = (b.x - a.x) / Math.max(dt, 1e-3), vy = (b.y - a.y) / Math.max(dt, 1e-3), jump = Math.hypot(vx, vy) > 80;
    const speed = jump ? a.speed : vx * Math.cos(b.yaw) + vy * Math.sin(b.yaw), k = Math.min(1, dt * 10), was = a.speed;
    a.speed += (speed - a.speed) * k;
    a.accel += (clamp((a.speed - was) / Math.max(dt, 1e-3), -40, 40) - a.accel) * k;
    let spin = b.yaw - a.yaw;
    while (spin > PI) spin -= PI * 2;
    while (spin < -PI) spin += PI * 2;
    a.turn += (clamp(spin / Math.max(dt, 1e-3), -6, 6) - a.turn) * k;
    a.hit += dt;
    a.swing += dt;
    if (b.health < a.health - 0.004) { if (a.hit > 0.15) a.hit = 0; if (b.health < a.health - 0.12) this.shake = Math.max(this.shake, 0.5); }
    // The simulation swings a hammer about once a second at anyone in reach in front.
    if (a.swing > 1.1 && partsOf(b.r).includes('hammer') && b.st !== ST.out && b.st !== ST.flipped && f.el > f.countdown &&
      f.bots.some((o, j) => j !== i && o.st !== ST.out && Math.hypot(o.x - b.x, o.y - b.y) < 2.9 && Math.cos(Math.atan2(o.y - b.y, o.x - b.x) - b.yaw) > 0.55)) a.swing = 0;
    if (b.st === ST.out && a.st !== ST.out && b.wrecked) this.wreck(a, b, f.ground);
    Object.assign(a, { x: b.x, y: b.y, z: b.z, yaw: b.yaw, health: b.health, st: b.st });
    const root = a.rig.root, bob = b.wet && b.st !== ST.sunk ? Math.sin(f.t * 2.1 + i * 1.7) * 0.05 : 0;
    root.visible = true;
    root.position.set(b.x, b.z + bob, -b.y);
    root.rotation.order = 'YZX';
    root.rotation.set(b.wet ? Math.sin(f.t * 1.6 + i) * 0.05 : 0, b.yaw, b.pitch);
    root.scale.setScalar(b.sc);
    if (b.st === ST.out || b.st === ST.sunk) {
      a.gone += dt;
      if (a.fly) {
        // Blown sky high by the potato.
        root.position.y += Math.max(0, a.gone * 15 - a.gone * a.gone * 11);
        root.rotation.x += a.gone * 7;
        root.rotation.z += a.gone * 5;
        root.visible = a.gone < 1.35;
      } else if (b.wrecked) { root.position.y -= Math.max(0, a.gone - 2.5) * 0.7; root.rotation.z -= 0.12; root.visible = a.gone < 4.5; }
      else if (b.st === ST.sunk) { root.position.y -= a.gone * 0.8; root.visible = a.gone < 2.5; }
      else if (b.z < -4) root.visible = false;
    } else a.gone = 0;
    a.rig.animate({ dt, t: f.t + i * 3.1, speed: a.speed, accel: a.accel, st: b.st, air: b.st === ST.air, wet: b.wet, health: b.health, swing: a.swing, shot: b.shot, zap: b.zap, hit: a.hit, wind: b.wind, turn: a.turn, strain: b.strain });
  }
  /** Its parts come off and go flying. */
  private wreck(a: Actor, b: Bot, ground: (x: number) => number) {
    this.shake = 1;
    a.fly = this.s.hot ? 1 : 0;
    a.rig.root.updateMatrixWorld(true);
    for (const p of a.rig.strip()) {
      this.scene.attach(p);
      this.bits.push({ g: p, v: new T.Vector3((Math.random() - 0.5) * 9, 5 + Math.random() * 6, (Math.random() - 0.5) * 9), w: new T.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6), life: 0, floor: (this.s.arena ? 0 : ground(b.x)) + 0.12 });
    }
  }
  private drawBits(dt: number) {
    this.bits = this.bits.filter((q) => {
      q.life += dt;
      q.v.y -= 16 * dt;
      q.g.position.addScaledVector(q.v, dt);
      q.g.rotation.x += q.w.x * dt;
      q.g.rotation.y += q.w.y * dt;
      q.g.rotation.z += q.w.z * dt;
      if (q.g.position.y < q.floor && q.v.y < 0) { q.g.position.y = q.floor; q.v.set(q.v.x * 0.55, -q.v.y * 0.42, q.v.z * 0.55); q.w.multiplyScalar(0.5); }
      if (q.life > 4) q.g.scale.multiplyScalar(Math.max(0, 1 - dt * 5));
      if (q.life < 5) return true;
      scrap(q.g);
      return false;
    });
  }
  private drawDecoys(f: Frame, dt: number) {
    for (const d of f.decoys) {
      let q = this.decoys.get(d.key);
      if (!q) { q = { rig: buildRobot3D({ base: d.base, topRear: 'decoy' }, d.color), seen: 0 }; this.scene.add(q.rig.root); this.decoys.set(d.key, q); }
      q.seen = this.frame;
      q.rig.root.position.set(d.x, d.z + Math.abs(Math.sin(f.t * 9 + d.key)) * 0.07, -d.y);
      q.rig.root.rotation.y = d.yaw;
      q.rig.root.scale.setScalar(0.72);
      q.rig.animate({ ...IDLE, dt, t: f.t, speed: 4 });
    }
    for (const [k, q] of this.decoys) if (q.seen !== this.frame) { q.rig.dispose(); this.decoys.delete(k); }
  }
  private drawExtras(f: Frame) {
    // Dust, sparks, splashes and confetti.
    const n = Math.min(900, f.motes.length), near = clamp(this.far / 26, 0.3, 1);
    for (let i = 0; i < n; i++) {
      const p = f.motes[i], left = 1 - p.life / p.max, r = p.size * (p.g < 0 ? 0.7 + p.life : 1) * Math.sqrt(Math.max(0, left));
      this.motes.setMatrixAt(i, M1.compose(V1.set(p.x, p.z, -p.y), Q0, V2.setScalar(Math.max(0.001, r * near))));
      this.motes.setColorAt(i, C1.set(p.color));
    }
    this.motes.count = n;
    this.motes.instanceMatrix.needsUpdate = true;
    if (this.motes.instanceColor) this.motes.instanceColor.needsUpdate = true;
    f.slicks.forEach((q, i) => {
      let m = this.slicks[i];
      if (!m) { m = this.slicks[i] = new T.Mesh(new T.CircleGeometry(1, 28).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: '#33264a', roughness: 0.22, metalness: 0.75, envMapIntensity: 3 })); this.scene.add(m); m.receiveShadow = true; }
      m.visible = true;
      m.position.set(q.x, (this.s.arena ? 0 : f.ground(q.x)) + 0.03, -q.y);
      m.rotation.z = this.s.arena ? 0 : Math.atan2(f.ground(q.x + 0.4) - f.ground(q.x - 0.4), 0.8);
      m.scale.set(q.size, 1, q.long);
    });
    for (let i = f.slicks.length; i < this.slicks.length; i++) this.slicks[i].visible = false;
    f.cords.forEach((c, i) => {
      let g = this.cords[i];
      if (!g) {
        g = this.cords[i] = new T.Group();
        const b = new Build();
        for (let k = 0; k < 24; k++) b.box(k % 2 ? '#c79a5f' : '#a87b45', [(k + 0.5) / 24 - 0.5, 0, 0], [1 / 24, 0.13, 0.13], 0, [k, 0, 0]);
        b.into(g, this.mats);
        const flag = new T.Group();
        new Build().cone('#ef476f', [0, -0.5, 0], 0.3, 0.8, [PI, 0, 0]).into(flag, this.mats);
        flag.name = 'flag';
        this.scene.add(g, flag);
        g.userData.flag = flag;
      }
      const a = f.bots[c.a], b = f.bots[c.b], x0 = a.x + 1.15 * a.sc, x1 = b.x - 1.15 * b.sc, y = 0.72;
      g.visible = g.userData.flag.visible = true;
      g.position.set((x0 + x1) / 2, y + (f.calm ? 0 : Math.sin(f.t * 40 + i) * 0.012), -a.y);
      g.scale.set(Math.max(0.1, x1 - x0), 1, 1);
      g.userData.flag.position.set((x0 + x1) / 2, y, -a.y);
    });
    for (let i = f.cords.length; i < this.cords.length; i++) this.cords[i].visible = this.cords[i].userData.flag.visible = false;
    this.gate.visible = !!f.gate;
    if (f.gate) { this.gate.position.set(f.gate.x, f.ground(f.gate.x) + 1.2, -this.s.width - 0.7); this.gate.rotation.x = -f.gate.angle; }
  }
  private drawPeople(f: Frame) {
    const { s } = this, W = s.width;
    let seats = this.arcSeats;
    if (this.stands.length) {
      seats = [];
      const half = clamp(this.far * 0.75, 42, 62), mid = this.eye.x;
      for (const q of this.stands) {
        if (q.x1 < mid - half || q.x0 > mid + half) continue;
        for (let r = 0; r < 6; r++) for (let k = Math.ceil(q.x0 / 1.16); k * 1.16 < q.x1; k++) {
          const h = hash(k * 13 + r * 7);
          if (h < 0.16 || seats.length >= 620) continue;
          seats.push({ x: (k + (r % 2) * 0.5) * 1.16, y: q.base + 1.1 + r * 1.1 - 0.02, z: -(W + 4.25 + r * 1.5), face: 0, h: (h - 0.16) / 0.84 });
        }
      }
    }
    if (s.kind !== 'hill' && s.kind !== 'pass') this.crowd.draw(seats, f.t, f.joy, f.calm);
    // The players: along the barrier, always the few seats nearest the camera.
    const n = this.people.length, gap = 3.3;
    this.people.forEach((p, i) => {
      const { root } = p;
      p.pose(f.calm ? 0.6 : f.t + i * 0.37, f.calm ? 'idle' : f.moods[i] ?? 'idle');
      const hop = root.position.y;
      if (this.spot[i]) { root.position.copy(this.spot[i]); root.position.y += hop; root.rotation.y = s.arena ? Math.atan2(-root.position.x, -root.position.z) : 0; }
      else {
        // Everyone in turn, repeating; each stands at whichever of their places is closest.
        const lap = Math.max(n, 4) * gap, x = Math.round((this.at.x - i * gap) / lap) * lap + i * gap, wet = f.spans.some(([a, b]) => x > a - 1 && x < b + 1);
        root.position.set(x, (wet ? 0.25 : f.ground(clamp(x, -12, s.hot ? 1e5 : s.length + 30))) + hop - 0.25, -(W + 2.3));
        root.rotation.y = clamp((this.at.x - x) * 0.03, -0.6, 0.6);
      }
      root.scale.setScalar(1.02);
    });
  }

  /** Winds the scene back for a replay: robots whole again, nothing lying about. */
  rewind() {
    this.actors.forEach((a) => a.rig.dispose());
    this.actors = [];
    this.bits.forEach((q) => scrap(q.g));
    this.bits = [];
    this.shake = 0;
    this.cut = true;
  }
  /** Jump straight to the next shot instead of gliding there. */
  private cut = false;

  // ---------- camera ----------
  private aim(f: Frame, dt: number) {
    const { s } = this, W = s.width, watch = (f.watch.length ? f.watch : f.bots.map((_, i) => i)).map((i) => f.bots[i]);
    const xs = watch.map((b) => b.x), hi = Math.max(...xs), lo = Math.min(...xs), sway = f.calm ? 0 : 1, start = clamp(f.el / Math.max(0.1, f.countdown - 0.3), 0, 1);
    let az = 0.12 + Math.sin(f.el * 0.21) * 0.34 * sway, up = 0.4 + Math.sin(f.el * 0.13 + 1) * 0.06 * sway, least = 15, most = 78;
    let points: [number, number, number][];
    if (s.arena) {
      const R = Math.max(6, f.ring * 0.72);
      az = Math.sin(f.el * 0.16) * 0.62 * sway;
      up = 0.56 + Math.sin(f.el * 0.11) * 0.1 * sway;
      points = watch.filter((b) => b.st !== ST.out).map((b) => [b.x, b.y, 0.5]);
      for (let i = 0; i < 6; i++) points.push([Math.cos((i / 6) * PI * 2) * R, Math.sin((i / 6) * PI * 2) * R, 0]);
      least = 24;
    } else if (s.tug) {
      const deep = (s.ropes - 1) * 6.5 + 3.5;
      az = Math.sin(f.el * 0.2) * 0.32 * sway;
      up = 0.44;
      points = [[-13, -0.5, 0], [13, -0.5, 0], [-13, deep, 1.5], [13, deep, 1.5]];
    } else {
      // A pack too spread out to fit: stay with the front of it.
      const from = f.el < f.countdown ? -5 : Math.max(lo, hi - 40), to = f.el < f.countdown ? 9 : hi + 4;
      const zs = watch.filter((b) => b.x >= from - 1).map((b) => b.z), z0 = zs.length ? Math.min(...zs) : 0, z1 = zs.length ? Math.max(...zs) : 0;
      points = [[from - 1.5, 0, z0], [to, 0, z1], [from - 1.5, W, z0 + 1.4], [to, W, z1 + 1.6]];
      const home = !s.hot && s.kind !== 'hill' && s.kind !== 'jump' && hi > s.length - 16;
      if (home) { az = 0.62; up = 0.27; points.push([s.length, 0, f.ground(s.length)], [s.length, W, f.ground(s.length) + 6]); }
      if (s.kind === 'jump' && watch.some((b) => b.st === ST.air)) { az = 0.05; up = 0.2; }
      if (s.kind === 'hill') { az = -0.2 + Math.sin(f.el * 0.2) * 0.2 * sway; up = 0.3; }
    }
    const star = f.replay ?? f.hero;
    if (star != null && f.bots[star]) {
      const b = f.bots[star], r = f.replay != null ? 2.6 : 2.1;
      points = [[b.x - r, b.y, b.z], [b.x + r, b.y, b.z], [b.x, b.y, b.z + 2.6]];
      // Anyone right beside it belongs in the picture too.
      if (f.replay != null) for (const o of f.bots) if (o !== b && Math.hypot(o.x - b.x, o.y - b.y) < 5) points.push([o.x, o.y, o.z + 0.5]);
      least = f.replay != null ? 9 : 8;
      az = f.replay != null ? (s.arena ? this.az + 0.1 : 0.55) : f.calm ? 0.5 : f.el * 0.7;
      up = f.replay != null ? 0.17 : 0.24;
      if (f.hero != null && !f.calm) this.az = az;
    }
    const jumpTo = this.cut || f.el < 0.1;
    this.cut = false;
    const ease1 = jumpTo ? 1 : Math.min(1, dt * 1.4);
    this.az += (az - this.az) * ease1;
    this.up += (up - this.up) * ease1;
    // Fit every point inside the part of the picture the order board leaves free.
    const dir = V3.set(Math.sin(this.az) * Math.cos(this.up), Math.sin(this.up), Math.cos(this.az) * Math.cos(this.up)), right = V4.set(Math.cos(this.az), 0, -Math.sin(this.az)), top = V5.crossVectors(dir, right);
    const mid = points.reduce((m, p) => m.add(V1.set(p[0], p[2], -p[1])), V2.set(0, 0, 0)).multiplyScalar(1 / points.length).clone();
    const tan = Math.tan((this.cam.fov * PI) / 360), tx = tan * (VW / VH) * 0.7, ty = tan * 0.72;
    let l = 1e9, r = -1e9, d = -1e9, u = 1e9;
    let dist = least;
    for (let pass = 0; pass < 2; pass++) {
      l = 1e9; r = -1e9; d = 1e9; u = -1e9;
      for (const p of points) { V1.set(p[0], p[2], -p[1]).sub(mid); const a = V1.dot(right), b = V1.dot(top); l = Math.min(l, a); r = Math.max(r, a); d = Math.min(d, b); u = Math.max(u, b); }
      mid.addScaledVector(right, (l + r) / 2).addScaledVector(top, (d + u) / 2);
    }
    for (const p of points) { V1.set(p[0], p[2], -p[1]).sub(mid); const near = V1.dot(dir); dist = Math.max(dist, Math.abs(V1.dot(right)) / tx + near, Math.abs(V1.dot(top)) / ty + near); }
    dist = Math.min(most, dist);
    const settle = jumpTo ? 1 : Math.min(1, dt * (star != null ? 24 : s.arena || s.tug ? 1.6 : 2.6));
    this.at.lerp(mid, settle);
    this.far += (dist - this.far) * settle;
    // The way in: a sweep over the course, down to the start line.
    const q = f.calm ? 1 : ease(start), look = V1.copy(this.at);
    let away = this.far, high = this.up, round = this.az;
    if (q < 1) {
      const back = 1 - q;
      if (s.arena || s.tug) { round += back * 1.5; high += back * 0.35; away *= 1 + back * 0.9; }
      else { look.x += back * Math.min(70, s.hot ? 60 : s.length * 0.55); look.y += back * 3; round += back * 0.9; high += back * 0.22; away *= 1 + back * 0.6; }
    }
    this.cam.position.set(look.x + Math.sin(round) * Math.cos(high) * away, look.y + Math.sin(high) * away, look.z + Math.cos(round) * Math.cos(high) * away);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    if (!f.calm && this.shake) this.cam.position.add(V2.set(Math.sin(f.t * 71), Math.sin(f.t * 83), Math.sin(f.t * 67)).multiplyScalar(this.shake ** 2 * 0.3));
    this.cam.lookAt(look);
    this.eye.copy(look);
    this.cam.setViewOffset(VW, VH, 88, -34, VW, VH);
    this.cam.updateMatrixWorld();
    this.scale = VH / (2 * tan * away);
    // Shadows only where we are looking.
    const reach = clamp(away * 0.62, 18, 52), sc = this.sun.shadow.camera;
    this.sun.target.position.copy(look);
    this.sun.position.set(look.x - 26, look.y + 58, look.z + 30);
    if (Math.abs(sc.right - reach) > 3) { sc.left = sc.bottom = -reach; sc.right = sc.top = reach; sc.near = 5; sc.far = 150; sc.updateProjectionMatrix(); }
  }
  private render(dt: number) {
    const r = renderer(), w = this.host.clientWidth || VW, h = Math.round((w * VH) / VW), size = r.getSize(S1);
    if (size.x !== w || size.y !== h || r.getPixelRatio() !== this.ratio) { r.setPixelRatio(this.ratio); r.setSize(w, h, false); }
    r.render(this.scene, this.cam);
    // Too slow for this machine: fewer pixels first, then no shadows.
    this.frames++;
    if (this.frames > 40 && document.visibilityState === 'visible') {
      this.slow += (dt > 0.034 ? 1 : -1.5);
      if (this.slow < 0) this.slow = 0;
      if (this.slow > 60) { this.slow = 0; if (this.ratio > 0.8) this.ratio = Math.max(0.75, this.ratio - 0.35); else if (r.shadowMap.enabled) { r.shadowMap.enabled = false; this.sun.castShadow = false; } }
    }
  }
  dispose() {
    this.actors.forEach((a) => a.rig.dispose());
    this.decoys.forEach((q) => q.rig.dispose());
    this.bits.forEach((q) => scrap(q.g));
    this.crowd.dispose();
    this.scene.children.slice().forEach(scrap);
    this.sun.shadow.dispose();
    Object.values(this.mats).forEach((m) => m.dispose());
    renderer().domElement.remove();
  }
}
const V1 = new T.Vector3(), V2 = new T.Vector3(), V3 = new T.Vector3(), V4 = new T.Vector3(), V5 = new T.Vector3(), M1 = new T.Matrix4(), Q0 = new T.Quaternion(), C1 = new T.Color(), S1 = new T.Vector2();
export const IDLE: Doing = { dt: 0, t: 0, speed: 0, accel: 0, st: ST.ok, air: false, wet: false, health: 1, swing: 9, shot: 9, zap: 9, hit: 9, wind: 0, turn: 0, strain: 0 };

// ---------- robots on their own, for the gallery and the results ----------
let studio: { scene: T.Scene; cam: T.PerspectiveCamera } | null = null;
export class Turntable {
  private rig: Rig;
  /** How far the robot reaches above a plain one (a mast, a balloon, wings): the camera steps back for it. */
  private tall: number;
  constructor(r: Robot, color: string) {
    this.rig = buildRobot3D(r, color);
    this.rig.animate({ ...IDLE, dt: 0.02, t: 0 });
    this.tall = Math.max(0, new T.Box3().setFromObject(this.rig.root).max.y - 1.75);
  }
  draw(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) {
    const g = renderer();
    if (!studio) {
      const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1 / 0.72, 0.1, 40), key = new T.DirectionalLight('#fff3dd', 2.6), rim = new T.DirectionalLight('#9ec5ff', 1.4);
      key.position.set(3, 6, 5);
      rim.position.set(-4, 3, -4);
      scene.add(key, rim, new T.HemisphereLight('#ffffff', '#6a6480', 1.2));
      scene.environment = room;
      scene.environmentIntensity = 0.55;
      studio = { scene, cam };
    }
    studio.cam.position.set(0, 2.5 + this.tall * 0.5, 6.6 + this.tall * 2.2);
    studio.cam.lookAt(0, 0.68 + this.tall * 0.5, 0);
    this.rig.root.rotation.y = -0.5 + Math.sin(t * 0.8) * 0.6;
    this.rig.animate({ ...IDLE, dt, t });
    studio.scene.add(this.rig.root);
    const size = g.getSize(S1);
    if (size.x !== w || size.y !== h || g.getPixelRatio() !== 1) { g.setPixelRatio(1); g.setSize(w, h, false); }
    g.render(studio.scene, studio.cam);
    studio.scene.remove(this.rig.root);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(g.domElement, 0, 0);
  }
  dispose() { this.rig.dispose(); }
}
