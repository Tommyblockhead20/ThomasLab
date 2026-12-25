// The Dollhouse special in 3D: a house with its front off, a garden on one side and the street on the other. Shadows go about
// their day in it, and at the end the lights come on and they turn out to be the players. games/whoknew/Specials.tsx drives it.
import * as T from 'three';
import type { PlayerInfo } from '../../../../shared/types';
import type { Room } from '../../../../shared/whoknew-day';
import { buildCharacter, type Mood, type Rig } from '../../../ui/character-models';
import { ball, box, cone, mat, PI, ring, tube } from '../../../ui/character-shapes';
import { character, weld } from '../../botched/three/people';
import { clamp, StageSet } from '../../../ui/three/stageset';

export interface HouseState {
  hour: number;
  shadows: { letter: string; room: Room; what: string; /** Known at the end: the real person. */ who?: PlayerInfo }[];
}
interface Actor { rig: Rig; key: string; root: T.Group; x: number; y: number; z: number; to: [number, number, number]; lying: boolean; lie: number; yaw: number; mood: Mood; seed: number; /** How far the label is lifted, and where it goes if not right overhead. */ high: number; over: number | null }

/** The house is modelled at full width, then squeezed so the garden and the street fit on the screen beside it. */
const W = 3.5, H = 2.15, SMALL = 0.62, SLIM = 0.83;
/** Middle of each room's floor. */
const ROOMS: Record<Room, [x: number, y: number]> = { bed: [-W, H], bath: [0, H], study: [W, H], kitchen: [-W, 0], living: [0, 0], gym: [W, 0], garden: [-7.25, 0], out: [7.25, 0] };
/** Metres of floor to stand on, side by side. */
const SPAN: Partial<Record<Room, number>> = { garden: 1.2, out: 1.2 };
const WALLS: Partial<Record<Room, string>> = { bed: '#7d86c9', bath: '#86cfd6', study: '#d8a06a', kitchen: '#f0c35c', living: '#d97b86', gym: '#8fbf7a' };
const MOODS: Record<string, Mood> = { tv: 'idle', games: 'cheer', friends: 'cheer', gym: 'dance', workout: 'dance', music: 'dance', family: 'clap', kids: 'clap', rush: 'walk', dog: 'walk', pet: 'clap', cook: 'clap', clean: 'walk', read: 'think', computer: 'think', home: 'think', craft: 'think', scroll: 'think', phone: 'think' };
const DAWN = new T.Color('#f7b58a'), NOON = new T.Color('#8fd0f2'), DUSK = new T.Color('#c9668a'), NIGHT = new T.Color('#141a3d'), C = new T.Color();
/** The colour of the sky at an hour. */
function skyAt(h: number, out: T.Color) {
  const t = ((h % 24) + 24) % 24, mix = (a: T.Color, b: T.Color, u: number) => out.copy(a).lerp(b, clamp(u, 0, 1));
  return t < 5 ? out.copy(NIGHT) : t < 7 ? mix(NIGHT, DAWN, (t - 5) / 2) : t < 9 ? mix(DAWN, NOON, (t - 7) / 2) : t < 17 ? out.copy(NOON) : t < 19.5 ? mix(NOON, DUSK, (t - 17) / 2.5) : t < 21.5 ? mix(DUSK, NIGHT, (t - 19.5) / 2) : out.copy(NIGHT);
}
const daylight = (h: number) => { const t = ((h % 24) + 24) % 24; return clamp(Math.min((t - 5) / 3, (21 - t) / 3), 0, 1); };

export class House extends StageSet<HouseState> {
  private actors = new Map<string, Actor>();
  private state: HouseState = { hour: 4, shadows: [] };
  private back = new T.Mesh(new T.PlaneGeometry(60, 20), new T.MeshBasicMaterial({ color: NIGHT }));
  private lamps = new Map<Room, { light: T.PointLight; bulb: T.MeshStandardMaterial }>();
  private orb = new T.Mesh(new T.SphereGeometry(0.5, 24, 18), new T.MeshBasicMaterial({ color: '#fff3c4' }));
  private dark = new T.MeshStandardMaterial({ color: '#1b1830', roughness: 1, emissive: '#3a3270', emissiveIntensity: 0.35 });

  constructor(host: HTMLElement) {
    super(host, { back: '#141a3d', sky: '#ffffff', ground: '#6a5a50', sun: '#fff0d8' }, { sky: 1, sun: 1.6 });
    this.view = { tall: 5.9, lift: 0.7, aim: 0.43 };
    this.back.position.set(0, 5, -7);
    this.scene.add(this.back, this.orb);
    this.build();
  }
  private build() {
    const g = new T.Group(), wood = '#7a4b30', white = '#f7efe2';
    // Lawn, street, and hills behind.
    box(g, '#5f9a52', [0, -0.16, 1], [40, 0.3, 9]);
    box(g, '#4b4f5c', [W * 2.55, -0.005, 0.6], [W * 1.65, 0.03, 4]);
    for (let i = 0; i < 4; i++) box(g, '#f2e9c9', [5.7 + i * 1.1, 0.016, 1.9], [0.6, 0.01, 0.09]);
    for (const [x, r] of [[-12, 4], [-5, 3.2], [6, 3.6], [13, 4.4]]) ball(g, '#4c8a55', [x, -1.2, -5], [r * 1.6, r, 1]);
    // The shell: back walls, floors, side walls.
    for (const [room, color] of Object.entries(WALLS)) {
      const [x, y] = ROOMS[room as Room];
      box(g, color, [x, y + H / 2, -1.45], [W, H, 0.1]);
      box(g, wood, [x, y - 0.03, -0.2], [W, 0.1, 2.5]);
    }
    for (const x of [-1.5, -0.5, 0.5, 1.5]) box(g, white, [x * W, H, -0.2], [0.12, H * 2, 2.5]);
    box(g, white, [0, H * 2, -0.2], [W * 3 + 0.2, 0.12, 2.6]);
    // Roof and chimney.
    const roof = new T.Mesh(new T.CylinderGeometry(0.01, W * 1.72, 1.15, 4, 1).rotateY(PI / 4), mat('#a8443c'));
    roof.scale.z = 0.42;
    roof.position.set(0, H * 2 + 0.62, -0.3);
    g.add(roof);
    box(g, '#8a5a48', [W * 0.8, H * 2 + 0.85, -0.5], [0.4, 0.9, 0.4]);
    // Bedroom: bunks four high, so everyone fits.
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { box(g, wood, [-W + s * 0.82, H + 0.1 + i * 0.5, -0.85], [1.5, 0.06, 0.8]); box(g, i % 2 ? '#cfe0ff' : '#ffd9e6', [-W + s * 0.82, H + 0.16 + i * 0.5, -0.85], [1.44, 0.07, 0.74]); }
    // Bathroom.
    box(g, white, [-1, H + 0.35, -0.9], [1.1, 0.55, 0.6]);
    tube(g, '#c9d4dc', [-1.4, H + 1.1, -1.2], 0.03, 0.03, 1.3);
    tube(g, white, [0.35, H + 0.25, -1], 0.17, 0.22, 0.5);
    box(g, '#dff4ff', [1.15, H + 1.35, -1.38], [0.75, 0.8, 0.04]);
    box(g, white, [1.15, H + 0.75, -1.15], [0.8, 0.12, 0.45]);
    // Study: desk with a screen, an easel, a guitar.
    box(g, wood, [W - 0.85, H + 0.6, -1], [1.3, 0.08, 0.6]);
    for (const s of [-1, 1]) box(g, wood, [W - 0.85 + s * 0.55, H + 0.3, -1], [0.08, 0.6, 0.5]);
    box(g, '#22242e', [W - 0.85, H + 0.95, -1.15], [0.7, 0.45, 0.05]);
    box(g, mat('#7ac8ff', { glow: 0.7 }), [W - 0.85, H + 0.95, -1.12], [0.62, 0.37, 0.02]);
    box(g, white, [W + 0.5, H + 0.95, -1.2], [0.7, 0.8, 0.05], [-0.12, 0, 0]);
    ball(g, '#c96f2c', [W + 1.35, H + 0.4, -1.25], [0.2, 0.26, 0.07]);
    tube(g, wood, [W + 1.35, H + 0.9, -1.25], 0.03, 0.03, 0.8);
    // Kitchen.
    box(g, white, [-W + 0.35, 0.42, -1.1], [2.3, 0.84, 0.55]);
    box(g, '#5a4b42', [-W + 0.35, 0.87, -1.1], [2.4, 0.07, 0.62]);
    box(g, '#b7c4cc', [-W - 1.3, 0.85, -1.05], [0.65, 1.7, 0.65]);
    tube(g, '#c0392b', [-W + 0.9, 1, -1.1], 0.17, 0.17, 0.2);
    // Living room: sofa, telly, rug, lamp.
    box(g, '#4d6fb0', [-0.55, 0.32, -0.95], [1.7, 0.36, 0.65]);
    box(g, '#4d6fb0', [-0.55, 0.68, -1.22], [1.7, 0.6, 0.18]);
    box(g, '#1a1b24', [1.1, 1.15, -1.36], [1, 0.6, 0.06]);
    box(g, mat('#a5d8ff', { glow: 0.6 }), [1.1, 1.15, -1.32], [0.92, 0.52, 0.02]);
    const rug = new T.Mesh(new T.CircleGeometry(1, 32).rotateX(-PI / 2).scale(1.2, 1, 0.6), mat('#f4d58d'));
    rug.position.set(0.1, 0.03, 0.1);
    g.add(rug);
    // Gym.
    for (const s of [-1, 1]) tube(g, '#2b2d38', [W + s * 0.45, 0.75, -1.1], 0.24, 0.24, 0.09, [0, 0, PI / 2]);
    tube(g, '#b9c0ca', [W, 0.75, -1.1], 0.03, 0.03, 1.2, [0, 0, PI / 2]);
    ball(g, '#ef6f8e', [W - 1.2, 0.35, -1], 0.34);
    // Garden: a tree, a picket fence, flowers.
    const gx = ROOMS.garden[0];
    tube(g, wood, [gx - 1.1, 0.7, -1.2], 0.1, 0.14, 1.4);
    ball(g, '#4f9a52', [gx - 1.1, 1.85, -1.2], [0.8, 0.75, 0.6]);
    for (let i = 0; i < 9; i++) box(g, white, [gx - 1.6 + i * 0.4, 0.3, -1.7], [0.12, 0.6, 0.05]);
    for (let i = 0; i < 6; i++) { tube(g, '#3f7f3f', [gx - 0.5 + i * 0.35, 0.12, -1.35], 0.015, 0.015, 0.25); ball(g, ['#ff6f91', '#ffd166', '#b388ff'][i % 3], [gx - 0.5 + i * 0.35, 0.28, -1.35], 0.07); }
    // The street: an office, a shop with an awning, a bus stop.
    const sx = ROOMS.out[0];
    box(g, '#6d7fa3', [sx - 0.7, 1.25, -1.9], [1.4, 2.5, 0.8]);
    for (let i = 0; i < 9; i++) box(g, mat('#ffe9a8', { glow: 0.5 }), [sx - 1.1 + (i % 3) * 0.4, 0.75 + Math.floor(i / 3) * 0.6, -1.49], [0.22, 0.32, 0.02]);
    box(g, '#c98a5a', [sx + 0.9, 0.75, -1.9], [1.5, 1.5, 0.8]);
    for (let i = 0; i < 6; i++) box(g, i % 2 ? '#fff' : '#e2574c', [sx + 0.28 + i * 0.25, 1.2, -1.35], [0.25, 0.06, 0.4], [0.5, 0, 0]);
    tube(g, '#aab', [sx + 1.75, 0.7, -0.9], 0.03, 0.03, 1.4);
    ring(g, '#e2574c', [sx + 1.75, 1.5, -0.9], 0.14, 0.04);
    cone(g, '#4c8a55', [sx - 1.75, 0.9, -1.7], 0.4, 1.7);
    g.traverse((o) => { o.receiveShadow = true; });
    const house = weld({ root: g, pose: () => {} }).root;
    house.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    house.scale.x = SLIM;
    this.scene.add(house);
    for (const room of Object.keys(WALLS) as Room[]) {
      const [x, y] = ROOMS[room], bulb = new T.MeshStandardMaterial({ color: '#fff2c0', emissive: '#ffe08a', emissiveIntensity: 0 }), light = new T.PointLight('#ffd68a', 0, 4.2, 1.3), m = new T.Mesh(new T.SphereGeometry(0.1, 14, 10), bulb);
      m.position.set(x * SLIM, y + H - 0.2, -0.4);
      light.position.set(x * SLIM, y + H - 0.45, 0.5);
      this.lamps.set(room, { light, bulb });
      this.scene.add(m, light);
    }
  }
  /** A plain figure with nothing to tell it by. */
  private shadow(): Rig {
    const rig = weld(buildCharacter({ avatar: '', color: '#1b1830' }));
    rig.root.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) m.material = this.dark; });
    return rig;
  }
  set(s: HouseState) {
    this.state = s;
    const here = new Set(s.shadows.map((x) => x.letter));
    for (const [l, a] of this.actors) if (!here.has(l)) { this.scene.remove(a.root); this.actors.delete(l); }
    const inRoom = new Map<Room, string[]>();
    for (const x of s.shadows) inRoom.set(x.room, [...(inRoom.get(x.room) ?? []), x.letter]);
    const over = s.shadows.some((x) => x.who);
    s.shadows.forEach((x, i) => {
      const key = x.who ? `${x.who.id}${x.who.avatar}${x.who.color}${(x.who.look ?? []).join()}` : 'shadow';
      let a = this.actors.get(x.letter);
      if (!a || a.key !== key) {
        if (a) this.scene.remove(a.root);
        const rig = x.who ? character(x.who) : this.shadow(), root = new T.Group().add(rig.root);
        rig.root.scale.setScalar(SMALL);
        root.traverse((o) => { o.castShadow = true; });
        this.scene.add(root);
        a = { rig, key, root, x: a?.x ?? NaN, y: a?.y ?? 0, z: a?.z ?? 0, to: [0, 0, 0], lying: false, lie: a?.lie ?? 0, yaw: 0, mood: 'idle', seed: i * 1.9, high: 0, over: null };
        this.actors.set(x.letter, a);
      }
      const mates = inRoom.get(x.room)!, k = mates.indexOf(x.letter), n = mates.length, [wide, ry] = ROOMS[x.room], rx = wide * SLIM;
      a.lying = !over && x.what === 'sleep';
      a.mood = over ? 'dance' : (MOODS[x.what] ?? 'idle');
      if (over) a.to = [(i - (s.shadows.length - 1) / 2) * Math.min(1.7, (this.half * 1.8) / s.shadows.length), 0, 2.3];
      // Everyone has a bunk of their own, so nobody is moved by a neighbour getting up.
      else if (a.lying) a.to = [rx + (i % 2 ? 0.68 : -0.68) - 0.45, ry + 0.38 + Math.floor(i / 2) * 0.5, -0.8];
      else { const span = SPAN[x.room] ?? 2.3, two = n > (span < 2 ? 2 : 4), row = two ? k % 2 : 0, per = two ? Math.ceil(n / 2) : n, at = two ? Math.floor(k / 2) : k; a.to = [rx + (at - (per - 1) / 2 + (row ? 0.4 : 0)) * Math.min(0.85, span / per), ry + 0.02, row ? -0.45 : 0.35]; }
      // Labels of a crowd take turns to sit higher, so they don't cover each other; outside they stack up.
      const crowd = !over && !a.lying && n > 1;
      a.high = !crowd ? 0 : SPAN[x.room] ? k * 0.38 : k % 2 ? 0.36 : 0;
      a.over = crowd && SPAN[x.room] ? rx - 0.2 : null;
      if (Number.isNaN(a.x)) { [a.x, a.y, a.z] = a.to; a.lie = a.lying ? 1 : 0; }
    });
  }
  protected place() { this.set(this.state); }
  protected mark(id: string) {
    const a = this.actors.get(id);
    if (!a) return null;
    // Beside a sleeper, above anyone else.
    return (a.lie > 0.5 ? [a.x + 0.55, a.y + 0.16, a.z + 0.4] : [a.over ?? a.x, a.y + 1.62 + a.high, a.z]) as [number, number, number];
  }
  protected step(dt: number, calm: boolean) {
    const s = this.state, t = this.t, day = daylight(s.hour), over = s.shadows.some((x) => x.who), slow = calm || !this.started ? 1 : Math.min(1, dt * 1.6);
    (this.back.material as T.MeshBasicMaterial).color.lerp(skyAt(over ? 19 : s.hour, C), slow);
    this.sky.intensity += (0.45 + day * 0.9 - this.sky.intensity) * slow;
    this.sun.intensity += (0.25 + day * 1.7 - this.sun.intensity) * slow;
    // Sun by day, moon by night, each crossing the sky.
    const up = ((s.hour % 24) + 24) % 24, sunny = up >= 5.5 && up < 20, u = sunny ? (up - 5.5) / 14.5 : (((up - 20 + 24) % 24)) / 9.5;
    this.orb.position.set((u - 0.5) * this.half * 1.9, 3.6 + Math.sin(u * PI) * 1.9, -6.5);
    (this.orb.material as T.MeshBasicMaterial).color.set(sunny ? '#ffe27a' : '#f4f1ff');
    for (const [room, l] of this.lamps) {
      const on = over || s.shadows.some((x) => x.room === room && x.what !== 'sleep') ? (over ? 6 : 7.5 * (1 - day * 0.6)) : 0;
      l.light.intensity += (on - l.light.intensity) * slow;
      l.bulb.emissiveIntensity = Math.min(1.6, l.light.intensity / 3);
    }
    for (const a of this.actors.values()) {
      const dx = a.to[0] - a.x, dy = a.to[1] - a.y, dz = a.to[2] - a.z, far = Math.hypot(dx, dy, dz), go = far > 0.06 && !calm;
      const k = go ? Math.min(1, (dt * clamp(far * 2.2, 2, 11)) / far) : 1;
      a.x += dx * k;
      a.y += dy * k;
      a.z += dz * k;
      a.lie += ((a.lying && far < 0.6 ? 1 : 0) - a.lie) * (calm ? 1 : Math.min(1, dt * 7));
      a.yaw += ((go && Math.abs(dx) > 0.4 ? Math.sign(dx) * 1.2 : 0) - a.yaw) * Math.min(1, dt * 9);
      a.rig.pose(calm ? 0.6 : t + a.seed, a.lying ? 'idle' : go ? 'walk' : a.mood);
      a.root.position.set(a.x, a.y, a.z);
      a.root.rotation.set(0, a.yaw * (1 - a.lie), a.lie * (-PI / 2));
    }
  }
}
