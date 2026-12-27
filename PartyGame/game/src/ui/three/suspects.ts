// The suspects of the mystery games: little toy people, with a 3D model for every detail a clue can mention (Chain of Custody's
// categories in server/games/chain-content.ts, and Silent Witness's traits). A detail with no model here simply isn't shown;
// the cards still name it. Same space as the players' characters: y up, facing +z, feet on y = 0.
import * as T from 'three';
import { ball, box, cone, cutout, dome, keep, mat, PI, put, ring, rod, tube, type Tick, type V } from '../character-shapes';
import { poser, type Rig } from '../character-models';

/** What they look like. `wear`: detail kind ("hat", "pet"…) to option key. */
export interface Person { hair: string; skin: string; shirt: string; pattern?: 'striped' | 'star'; wear: Record<string, string> }

const SKINS = ['#f1c9a0', '#e0ac7a', '#c68a55', '#8f5b34', '#f7d9bd', '#a86f45'];
const HAIRS = ['#2b2120', '#6b4226', '#d9a93f', '#b8482c', '#8d949c', '#3d2c4f'];
const SHIRTS = ['#4a6fa5', '#b5534f', '#5b8a5a', '#8a5fa0', '#c98f3d', '#3f8f8c', '#7a6a5a', '#a34f7a'];
/** The same name always gets the same face. */
export function faceOf(name: string): Pick<Person, 'hair' | 'skin' | 'shirt'> {
  let h = 7;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { skin: SKINS[h % 6], hair: HAIRS[(h >>> 3) % 6], shirt: SHIRTS[(h >>> 6) % 8] };
}

type G = T.Object3D;
type Make = (g: G, p: Person, tick: Tick[]) => void;
const FLAT: V = [PI / 2, 0, 0], sides = [-1, 1] as const;
const INK = '#22222c', WOOD = '#9a6236', PALE = '#d9b27c';
const steel = () => mat('#c3ccd4', { metal: true }), brass = () => mat('#e2b13c', { metal: true, glow: 0.08 }), glass = () => mat('#e8f6ff', { alpha: 0.35 });
const at = (to: G, p: V, r: V = [0, 0, 0], s = 1) => { const g = new T.Group(); g.position.set(...p); g.rotation.set(...r); g.scale.setScalar(s); to.add(g); return g; };

// ---------- on the head (centre 0,0,0; about 0.47 in radius; looks along +z) ----------
const brim = (g: G, c: string, r: number, y = 0.24, flat = 1) => { const b = tube(g, c, [0, y, 0], r, r, 0.045); b.scale.z *= flat; };
const crown = (g: G, c: string, r0: number, r1: number, h: number, y = 0.24) => tube(g, c, [0, y + h / 2, 0], r0, r1, h);
/** A cowboy brim: one sheet, rolled up at both sides and dipping front and back. */
function rolledBrim() {
  const b = new T.RingGeometry(0.36, 0.74, 40, 8).rotateX(-PI / 2), q = b.getAttribute('position');
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); q.setY(i, Math.abs(x) ** 3 * 0.78 - z * z * 0.12); q.setZ(i, z * 0.86); }
  b.computeVertexNormals();
  return b;
}
const HATS: Record<string, Make> = {
  tophat: (g) => { brim(g, '#1d1d24', 0.62); crown(g, '#1d1d24', 0.4, 0.44, 0.62); crown(g, '#b0283a', 0.412, 0.416, 0.13, 0.27); },
  bowler: (g) => { brim(g, '#3a2c25', 0.56); dome(g, '#4a382f', [0, 0.24, 0], [0.43, 0.42, 0.43]); crown(g, '#1f1713', 0.435, 0.43, 0.09, 0.25); },
  cowboy: (g) => { put(g, keep('rolledBrim', rolledBrim), '#a56a35', [0, 0.25, 0]); crown(g, '#b87a42', 0.4, 0.32, 0.4); ball(g, '#8a5527', [0, 0.65, 0], [0.12, 0.06, 0.28]); crown(g, '#5b3417', 0.405, 0.4, 0.08, 0.27); },
  sunhat: (g0) => { const g = at(g0, [0, 0.13, 0.02], [-0.16, 0, 0]); cone(g, '#f0d48a', [0, 0.22, 0], 0.86, 0.24); dome(g, '#f5dfa0', [0, 0.24, 0], [0.42, 0.34, 0.42]); crown(g, '#e76f8a', 0.43, 0.42, 0.1, 0.22); ball(g, '#fff', [0.3, 0.3, 0.34], 0.07); },
  fedora: (g) => { brim(g, '#5d6470', 0.62, 0.24, 0.92); crown(g, '#6b7380', 0.42, 0.34, 0.36); ball(g, '#4c525c', [0, 0.61, 0.02], [0.08, 0.05, 0.26]); crown(g, '#23262c', 0.425, 0.41, 0.1, 0.26); },
  cap: (g) => { dome(g, '#3a6fd8', [0, 0.16, 0], [0.5, 0.42, 0.5]); ball(g, '#2c55a8', [0, 0.23, 0.5], [0.33, 0.035, 0.32], [0.16, 0, 0]); ball(g, '#2c55a8', [0, 0.58, 0], 0.045); },
  beanie: (g) => { dome(g, '#2c8c8c', [0, 0.14, 0], [0.51, 0.5, 0.51]); ring(g, '#1f6b6b', [0, 0.18, 0], 0.48, 0.08, FLAT); ball(g, '#f3efe0', [0, 0.7, 0], 0.15); },
  beret: (g) => { ball(g, '#c43a4a', [0.08, 0.42, 0], [0.57, 0.17, 0.55], [0, 0, -0.2]); tube(g, '#c43a4a', [0.1, 0.61, 0], 0.03, 0.02, 0.1); },
  buckethat: (g) => { tube(g, '#93a85a', [0, 0.2, 0], 0.68, 0.48, 0.18); crown(g, '#a3b86a', 0.48, 0.4, 0.3, 0.27); },
  helmet: (g) => { dome(g, '#f2553d', [0, 0.14, -0.03], [0.54, 0.46, 0.6]); for (const x of [-0.2, 0, 0.2]) ball(g, INK, [x, 0.585 - Math.abs(x) * 0.17, -0.02], [0.045, 0.035, 0.24]); ring(g, INK, [0, 0.12, 0.08], 0.5, 0.02, [0, 0, PI], PI).scale.y *= 1.16; },
  partycone: (g) => { cone(g, '#ee4a81', [0, 0.72, 0], 0.36, 0.82); for (const [y, r] of [[0.5, 0.27], [0.72, 0.18], [0.92, 0.1]]) ring(g, '#fff0aa', [0, y, 0], r, 0.025, FLAT); ball(g, '#ffe066', [0, 1.15, 0], 0.11); },
  wizardhat: (g) => { brim(g, '#3b3fa8', 0.7); cone(g, '#4a4fc4', [0, 0.72, 0], 0.42, 0.98); for (const [x, y, z] of [[-0.12, 0.5, 0.29], [0.13, 0.7, 0.21], [-0.03, 0.9, 0.15]] as V[]) cutout(g, 'star', '#ffe066', [x, y, z], 0.09, [-0.4, 0, 0]); },
  witchhat: (g) => { brim(g, '#1f1b26', 0.74); cone(g, '#2a2433', [0, 0.6, 0], 0.4, 0.74); cone(g, '#2a2433', [0.13, 1.0, 0], 0.13, 0.36, [0, 0, -0.75]); crown(g, '#7bbf3a', 0.405, 0.37, 0.1, 0.27); box(g, '#ffd34d', [0, 0.32, 0.4], [0.16, 0.14, 0.04]); },
  gnomehat: (g) => { ring(g, '#fff', [0, 0.2, 0], 0.44, 0.085, FLAT); cone(g, '#d8343a', [0, 0.56, 0], 0.46, 0.66); ball(g, '#d8343a', [0.24, 0.86, 0], [0.26, 0.15, 0.17], [0, 0, -0.6]); ball(g, '#fff', [0.5, 0.68, 0], 0.1); },
};
Object.assign(HATS, {
  crown: (g) => { tube(g, brass(), [0, 0.36, 0], 0.46, 0.44, 0.2); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; cone(g, brass(), [Math.cos(a) * 0.42, 0.55, Math.sin(a) * 0.42], 0.1, 0.22); ball(g, ['#d8343a', '#2b6fe0'][i % 2], [Math.cos(a) * 0.45, 0.36, Math.sin(a) * 0.45], 0.05); } },
  jester: (g) => { ring(g, '#ffd12e', [0, 0.2, 0], 0.46, 0.06, FLAT); dome(g, '#7b2cbf', [0, 0.18, 0], [0.48, 0.36, 0.48]); for (const [s, c] of [[-1, '#d8343a'], [1, '#2f9e6f']] as [number, string][]) { cone(g, c, [s * 0.46, 0.52, 0], 0.2, 0.62, [0, 0, -s * 1.9]); ball(g, brass(), [s * 0.74, 0.4, 0], 0.085); } cone(g, '#ffd12e', [0, 0.72, 0.02], 0.2, 0.5, [0.35, 0, 0]); ball(g, brass(), [0, 0.95, 0.1], 0.085); },
  viking: (g) => { dome(g, steel(), [0, 0.14, 0], [0.51, 0.46, 0.51]); ring(g, brass(), [0, 0.18, 0], 0.49, 0.045, FLAT); ring(g, brass(), [0, 0.14, 0], 0.515, 0.03, [0, PI / 2, 0], PI).scale.y *= 0.9; box(g, brass(), [0, 0.07, 0.49], [0.07, 0.24, 0.04]); for (const s of sides) { cone(g, '#f3ead6', [s * 0.62, 0.42, 0], 0.12, 0.34, [0, 0, -s * 1.1]); cone(g, '#f3ead6', [s * 0.78, 0.62, 0], 0.08, 0.32, [0, 0, -s * 0.15]); } },
  antlers: (g) => { ring(g, '#5b3417', [0, 0.3, -0.02], 0.47, 0.035, FLAT); for (const s of sides) { tube(g, '#8a5a30', [s * 0.3, 0.68, 0], 0.045, 0.035, 0.72, [0, 0, -s * 0.35]); tube(g, '#8a5a30', [s * 0.52, 0.72, 0], 0.03, 0.025, 0.36, [0, 0, -s * 1.1]); tube(g, '#8a5a30', [s * 0.3, 0.86, 0], 0.028, 0.02, 0.32, [0, 0, s * 0.5]); } },
  bunnyears: (g) => { ring(g, '#ff7fb0', [0, 0.05, 0], 0.515, 0.03, [0, 0, 0], PI); for (const s of sides) { ball(g, '#fff', [s * 0.18, 0.82, 0], [0.11, 0.36, 0.06], [0, 0, -s * 0.18]); ball(g, '#ffb3c4', [s * 0.18, 0.82, 0.045], [0.06, 0.26, 0.03], [0, 0, -s * 0.18]); } },
  chefhat: (g) => { crown(g, '#fff', 0.42, 0.42, 0.34, 0.2); for (const [x, z] of [[0, 0], [0.24, 0.1], [-0.24, 0.1], [0.12, -0.22], [-0.14, -0.2]]) ball(g, '#fbfaf5', [x, 0.66, z], [0.27, 0.2, 0.27]); },
  gradcap: (g0) => { crown(g0, '#23232c', 0.46, 0.43, 0.3, 0.18); const g = at(g0, [0, 0.09, 0]); box(g, '#23232c', [0, 0.42, 0], [1.02, 0.045, 1.02], [0, PI / 4, 0]); tube(g, '#ffd12e', [0.4, 0.44, 0.2], 0.014, 0.014, 0.82, [0, -0.45, PI / 2]); cone(g, '#ffd12e', [0.72, 0.24, 0.36], 0.05, 0.28); ball(g, '#ffd12e', [0, 0.46, 0], 0.045); },
  hardhat: (g) => { dome(g, '#ffc21f', [0, 0.16, 0], [0.52, 0.45, 0.55]); tube(g, '#ffc21f', [0, 0.18, 0.08], 0.6, 0.6, 0.045); ball(g, '#e0a312', [0, 0.38, 0], [0.07, 0.26, 0.5]); tube(g, INK, [0, 0.4, 0.5], 0.12, 0.12, 0.09, FLAT); ball(g, mat('#fff7c4', { glow: 0.9 }), [0, 0.4, 0.55], [0.1, 0.1, 0.04]); },
  nightcap: (g) => { ring(g, '#fff', [0, 0.22, 0], 0.44, 0.08, FLAT); dome(g, '#5b8fd6', [0, 0.22, 0], [0.44, 0.34, 0.44]); cone(g, '#5b8fd6', [0.3, 0.52, 0], 0.26, 0.6, [0, 0, -1.4]); cone(g, '#5b8fd6', [0.62, 0.34, 0], 0.13, 0.4, [0, 0, -2.6]); ball(g, '#fff', [0.72, 0.14, 0], 0.1); },
} satisfies Record<string, Make>);
HATS.partyhat = HATS.partycone;
/** Hats that sit in the hair: it stays full instead of being tucked under a crown. */
const OPEN = new Set(['antlers', 'bunnyears', 'crown', 'partycone', 'partyhat', 'beret']);
const eyeball = (g: G, s: number) => { ball(g, '#fff', [s * 0.17, 0.05, 0.405], [0.085, 0.105, 0.055]); ball(g, INK, [s * 0.165, 0.05, 0.452], [0.045, 0.06, 0.025]); };
const both = (g: G) => sides.forEach((s) => eyeball(g, s));
const arms2 = (g: G, c: string | T.Material) => { for (const s of sides) rod(g, c, [s * 0.29, 0.06, 0.48], [s * 0.485, 0.08, 0.06], 0.016); box(g, c, [0, 0.07, 0.5], [0.09, 0.03, 0.03]); };
const EYES: Record<string, Make> = {
  none: both,
  glasses: (g) => { both(g); for (const s of sides) ring(g, INK, [s * 0.175, 0.05, 0.5], 0.135, 0.024); arms2(g, INK); },
  squareglasses: (g) => { both(g); for (const s of sides) { for (const k of sides) { box(g, '#8d2f3a', [s * 0.18, 0.05 + k * 0.125, 0.5], [0.3, 0.045, 0.04]); box(g, '#8d2f3a', [s * 0.18 + k * 0.13, 0.05, 0.5], [0.045, 0.29, 0.04]); } } arms2(g, '#8d2f3a'); },
  heartglasses: (g) => { for (const s of sides) cutout(g, 'heart', '#ff4d7e', [s * 0.19, 0.05, 0.49], 0.18); arms2(g, '#d92f60'); },
  starglasses: (g) => { for (const s of sides) cutout(g, 'star', '#ffc93c', [s * 0.2, 0.05, 0.49], 0.21); arms2(g, '#d99b1c'); },
  shades: (g) => { for (const s of sides) box(g, mat('#121217', { metal: true }), [s * 0.18, 0.04, 0.48], [0.29, 0.17, 0.06], [0, s * 0.2, 0]); arms2(g, '#121217'); },
  goggles: (g) => { ring(g, '#3a3a44', [0, 0.05, 0], 0.475, 0.05, FLAT); ball(g, '#2a2a32', [0, 0.05, 0.38], [0.37, 0.19, 0.16]); ball(g, mat('#ff9a2e', { metal: true, glow: 0.25 }), [0, 0.055, 0.42], [0.32, 0.145, 0.155]); },
  swimgoggles: (g) => { ring(g, '#1a6fd1', [0, 0.06, 0], 0.47, 0.025, FLAT); both(g); for (const s of sides) { ring(g, '#1a6fd1', [s * 0.17, 0.05, 0.47], 0.115, 0.04); ball(g, mat('#7fd6ff', { alpha: 0.45 }), [s * 0.17, 0.05, 0.47], [0.11, 0.11, 0.06]); } },
  heromask: (g) => { ball(g, '#d8343a', [0, 0.06, 0.2], [0.44, 0.17, 0.3]); for (const s of sides) { cone(g, '#d8343a', [s * 0.42, 0.16, 0.24], 0.09, 0.26, [0, 0, -s * 1.1]); ball(g, '#fff', [s * 0.17, 0.05, 0.47], [0.095, 0.07, 0.04]); ball(g, INK, [s * 0.165, 0.05, 0.505], [0.035, 0.045, 0.02]); } },
  patch: (g) => { eyeball(g, 1); ball(g, '#1b1b22', [-0.17, 0.04, 0.42], [0.135, 0.135, 0.06]); ring(g, '#1b1b22', [0, 0.1, 0], 0.468, 0.02, [PI / 2 + 0.06, 0.26, 0]); },
  monocle: (g) => { both(g); ring(g, brass(), [0.175, 0.05, 0.5], 0.14, 0.026); ball(g, glass(), [0.175, 0.05, 0.49], [0.13, 0.13, 0.02]); for (let i = 0; i < 6; i++) ball(g, brass(), [0.32 + Math.sin(i * 0.6) * 0.04, -0.03 - i * 0.075, 0.42 - i * 0.015], 0.02); },
  wink: (g) => { eyeball(g, -1); ring(g, INK, [0.17, 0.02, 0.45], 0.085, 0.022, [0, 0, 0], PI); },
  blackeye: (g) => { ball(g, '#6d3f86', [0.17, 0.045, 0.38], [0.17, 0.16, 0.075]); both(g); },
  threed: (g) => { for (const [s, c] of [[-1, '#e8344a'], [1, '#2f7fe8']] as [number, string][]) { box(g, '#fff', [s * 0.18, 0.05, 0.47], [0.34, 0.25, 0.04], [0, s * 0.15, 0]); box(g, c, [s * 0.18, 0.05, 0.495], [0.25, 0.16, 0.03], [0, s * 0.15, 0]); } arms2(g, '#fff'); },
  cateye: (g) => { both(g); for (const s of sides) { ring(g, '#1fa5a0', [s * 0.18, 0.04, 0.5], 0.125, 0.03); cone(g, '#1fa5a0', [s * 0.34, 0.16, 0.47], 0.06, 0.2, [0, 0, -s * 0.9]); } arms2(g, '#1fa5a0'); },
  halfmoon: (g) => { both(g); for (const s of sides) { ring(g, brass(), [s * 0.17, 0.02, 0.5], 0.125, 0.022, [0, 0, PI], PI); box(g, brass(), [s * 0.17, 0.02, 0.5], [0.27, 0.025, 0.025]); } arms2(g, brass()); },
  nosepiece: (g) => { both(g); for (const s of sides) ring(g, INK, [s * 0.18, 0.05, 0.5], 0.14, 0.036); arms2(g, INK); ball(g, '#f2b48c', [0, -0.07, 0.56], [0.13, 0.15, 0.17]); for (const s of sides) { ball(g, INK, [s * 0.11, -0.19, 0.5], [0.14, 0.05, 0.05], [0, 0, -s * 0.2]); ball(g, INK, [s * 0.17, 0.23, 0.45], [0.12, 0.035, 0.04]); } },
};
const beardy = (g: G, c: string, y: number, r: V) => ball(g, c, [0, y, 0.22], r);
const FACES: Record<string, Make> = {
  beard: (g, p) => { beardy(g, p.hair, -0.32, [0.37, 0.26, 0.26]); cone(g, p.hair, [0, -0.62, 0.28], 0.3, 0.62, [PI, 0, 0], 0.6); },
  mustache: (g, p) => { for (const s of sides) { ball(g, p.hair, [s * 0.1, -0.15, 0.46], [0.13, 0.05, 0.05], [0, 0, s * 0.25]); ring(g, p.hair, [s * 0.25, -0.1, 0.42], 0.065, 0.026, [0, s * 0.4, s > 0 ? -PI / 2 : PI * 0.9], PI * 1.2); } },
  goatee: (g, p) => { cone(g, p.hair, [0, -0.48, 0.34], 0.12, 0.34, [PI - 0.1, 0, 0]); for (const s of sides) ball(g, p.hair, [s * 0.09, -0.16, 0.46], [0.1, 0.035, 0.04], [0, 0, -s * 0.25]); },
  stubble: (g, p) => { for (let i = 0; i < 46; i++) { const a = (i * 2.4) % (PI * 1.1) - PI * 0.55, y = -0.12 - ((i * 7) % 11) * 0.026, r = Math.sqrt(Math.max(0, 0.2209 - y * y)); ball(g, p.hair, [Math.sin(a) * r, y, Math.cos(a) * r * 0.99], 0.014); } },
  sideburns: (g, p) => { for (const s of sides) ball(g, p.hair, [s * 0.39, -0.13, 0.17], [0.13, 0.25, 0.18]); },
  clown: (g) => void ball(g, mat('#f0262e', { glow: 0.2 }), [0, -0.05, 0.52], 0.12),
  cheekstar: (g) => void cutout(g, 'star', '#2b6fe0', [0.27, -0.12, 0.38], 0.12, [0.15, 0.6, 0]),
  freckles: (g) => { for (const s of sides) for (let i = 0; i < 7; i++) { const x = s * (0.16 + (i % 4) * 0.055), y = -0.05 - Math.floor(i / 4) * 0.06 - (i % 2) * 0.02; ball(g, '#a4592c', [x, y, Math.sqrt(0.2209 - x * x - y * y)], 0.019); } },
  mole: (g) => void ball(g, '#4a2a1c', [0.13, -0.29, 0.36], 0.045),
  scar: (g) => { box(g, '#b0413a', [0.27, -0.09, 0.385], [0.035, 0.28, 0.02], [0.1, 0.6, -0.5]); for (const k of [-0.08, 0, 0.08]) box(g, '#b0413a', [0.27 + k * 0.5, -0.09 + k, 0.39], [0.1, 0.02, 0.02], [0.1, 0.6, -0.5]); },
  fangs: (g) => { ball(g, '#5b1420', [0, -0.2, 0.42], [0.13, 0.05, 0.05]); for (const s of sides) cone(g, '#fff', [s * 0.07, -0.25, 0.46], 0.03, 0.12, [PI, 0, 0]); },
  tongue: (g) => { ball(g, '#5b1420', [0, -0.19, 0.42], [0.12, 0.05, 0.05]); ball(g, '#ff6f91', [0, -0.27, 0.46], [0.075, 0.12, 0.04]); box(g, '#d94a6e', [0, -0.26, 0.5], [0.012, 0.14, 0.01]); },
  gaptooth: (g) => { ball(g, '#5b1420', [0, -0.19, 0.41], [0.17, 0.085, 0.06]); box(g, '#fff', [-0.05, -0.145, 0.465], [0.075, 0.07, 0.02]); box(g, '#fff', [0.1, -0.145, 0.45], [0.055, 0.07, 0.02]); },
  bubblegum: (g, _p, t) => { const b = ball(g, mat('#ff7fc0', { alpha: 0.85 }), [0, -0.17, 0.6], 0.17); t.push((s) => b.scale.setScalar(0.15 + Math.sin(s * 1.8) * 0.03)); },
};
// ---------- round the neck (0,0,0 is the middle of the body; the neck is at 0.3, the chest front near z 0.32) ----------
const strap = (g: G, c: string | T.Material, thick = 0.014) => { for (const s of sides) tube(g, c, [s * 0.1, 0.2, 0.25], thick, thick, 0.36, [-0.35, 0, s * 0.5]); };
const NECKS: Record<string, Make> = {
  scarf: (g) => { ring(g, '#d8343a', [0, 0.31, 0], 0.2, 0.08, FLAT); for (const [y, c] of [[0.24, '#d8343a'], [0.16, '#d8343a'], [0.04, '#fff'], [-0.08, '#d8343a'], [-0.2, '#fff']] as [number, string][]) box(g, c, [0.13, y, 0.36 - y * 0.12], [0.15, 0.125, 0.045], [-0.12, 0, 0]); },
  bowtie: (g) => { for (const s of sides) cone(g, '#e0352f', [s * 0.13, 0.25, 0.3], 0.12, 0.2, [0, 0, s * PI / 2], 0.45); ball(g, '#a81f28', [0, 0.25, 0.32], 0.055); },
  necktie: (g) => { box(g, '#2b4fa8', [0, 0.25, 0.3], [0.1, 0.08, 0.06]); cone(g, '#2b4fa8', [0, 0.04, 0.35], 0.09, 0.42, [0.12, 0, 0], 0.35); cone(g, '#2b4fa8', [0, -0.2, 0.33], 0.09, 0.12, [PI, 0, 0], 0.35); for (const y of [0.1, -0.03]) box(g, '#ffd12e', [0, y, 0.375], [0.11, 0.025, 0.02], [0.12, 0, 0.5]); },
  bandana: (g) => { ring(g, '#c4302b', [0, 0.29, 0], 0.19, 0.055, FLAT); cone(g, '#c4302b', [0, 0.14, 0.31], 0.26, 0.32, [PI + 0.2, 0, 0], 0.25); for (const [x, y] of [[0, 0.17], [-0.09, 0.22], [0.09, 0.22], [0, 0.07]]) ball(g, '#fff', [x, y, 0.385], 0.016); },
  pearls: (g) => { for (let i = 0; i < 15; i++) { const a = PI * 0.5 + (i - 7) * 0.24; ball(g, mat('#fbf4ea', { metal: true }), [Math.cos(a) * 0.23, 0.24 - (1 - Math.abs(i - 7) / 7) * 0.12, Math.sin(a) * 0.3 + 0.02], 0.035); } },
  medal: (g) => { for (const s of sides) box(g, s < 0 ? '#d8343a' : '#2b6fe0', [s * 0.075, 0.14, 0.31], [0.055, 0.3, 0.02], [-0.15, 0, s * 0.35]); tube(g, brass(), [0, -0.05, 0.36], 0.11, 0.11, 0.035, FLAT); cutout(g, 'star', '#fff3b0', [0, -0.05, 0.385], 0.065); },
  camera: (g) => { strap(g, INK); box(g, '#2b2b33', [0, -0.02, 0.38], [0.3, 0.2, 0.13]); tube(g, steel(), [0, -0.02, 0.47], 0.075, 0.075, 0.1, FLAT); ball(g, '#4aa3df', [0, -0.02, 0.52], [0.05, 0.05, 0.02]); box(g, mat('#fff7c4', { glow: 0.4 }), [0.1, 0.105, 0.4], [0.07, 0.05, 0.06]); },
  whistle: (g) => { for (const s of sides) rod(g, '#ffd12e', [s * 0.17, 0.3, 0.16], [s * 0.02, 0.05, 0.36], 0.014); tube(g, '#e0352f', [0, 0, 0.36], 0.06, 0.06, 0.07, [0, 0, PI / 2]); box(g, '#e0352f', [0.02, 0.045, 0.42], [0.06, 0.04, 0.1]); },
  cowbell: (g, _p, t) => { ring(g, '#7a4a24', [0, 0.28, 0], 0.2, 0.035, FLAT); const q = at(g, [0, 0.14, 0.34]); tube(q, brass(), [0, -0.06, 0], 0.13, 0.08, 0.2); ball(q, INK, [0, -0.18, 0], 0.035); t.push((s) => (q.rotation.z = Math.sin(s * 4) * 0.18)); },
};

// ---------- in the hand (the fist is at 0,0,0; things stand up from it) ----------
/** A stringed instrument held across the front: body low, neck up. */
const strings = (g: G, c: string, r: number, neck: number, round: boolean) => {
  const q = at(g, [0.02, 0.06, 0.16], [0, 0, -0.35]);
  if (round) { tube(q, '#f3ead6', [0, 0, 0], r, r, 0.09, FLAT); ring(q, c, [0, 0, 0], r, 0.04); }
  else { ball(q, c, [0, 0, 0], [r, r * 0.95, 0.09]); ball(q, c, [0, r * 1.05, 0], [r * 0.76, r * 0.7, 0.085]); ball(q, INK, [0, r * 0.3, 0.075], [r * 0.3, r * 0.3, 0.03]); }
  box(q, '#4a2d1a', [0, r + neck / 2, 0.05], [0.07, neck + r * 0.6, 0.05]);
  box(q, '#2e1b0f', [0, r + neck + r * 0.3, 0.05], [0.12, 0.16, 0.05]);
  return q;
};
const stick = (g: G, c: string | T.Material, h: number, low = -0.62, r = 0.03) => tube(g, c, [0.04, low + h / 2, 0.06], r, r, h);
const bell = (g: G, p: V, r: number, l: number, rot: V) => cone(g, brass(), p, r, l, rot);
const HOLD: Record<string, Make> = {
  guitar: (g) => void strings(g, '#c9752d', 0.25, 0.62, false),
  ukulele: (g) => void strings(g, '#e3a64f', 0.15, 0.32, false),
  banjo: (g) => void strings(g, '#7d4a24', 0.22, 0.62, true),
  violin: (g) => { strings(g, '#8a3b1c', 0.15, 0.34, false); box(g, '#5b3417', [0.3, 0.25, 0.2], [0.025, 0.85, 0.025], [0, 0, -0.2]); },
  trumpet: (g) => { const q = at(g, [0, 0.12, 0.12], [0, 0.5, 0.15]); tube(q, brass(), [0, 0, 0], 0.03, 0.03, 0.62, [0, 0, PI / 2]); bell(q, [0.38, 0, 0], 0.17, 0.2, [0, 0, PI / 2]); ring(q, brass(), [0, -0.08, 0], 0.09, 0.022); for (const x of [-0.08, 0, 0.08]) tube(q, steel(), [x, 0.08, 0], 0.02, 0.02, 0.14); },
  saxophone: (g) => { const q = at(g, [0, 0.12, 0.14], [0, 0.3, 0]); tube(q, brass(), [-0.08, 0.15, 0], 0.075, 0.03, 0.74, [0, 0, 0.12]); ring(q, brass(), [0.06, -0.2, 0], 0.13, 0.06, [0, 0, PI], PI); bell(q, [0.2, -0.02, 0], 0.15, 0.32, [PI, 0, -0.15]); tube(q, INK, [-0.2, 0.55, 0], 0.025, 0.025, 0.18, [0, 0, 1.2]); },
  trombone: (g) => { const q = at(g, [0.05, 0.12, 0.12], [0, 0.5, 0.35]); for (const y of [0, 0.14]) tube(q, brass(), [0.12, y, 0], 0.022, 0.022, 1.15, [0, 0, PI / 2]); ring(q, brass(), [0.7, 0.07, 0], 0.07, 0.022, [0, 0, -PI / 2], PI); bell(q, [-0.5, 0.2, 0], 0.19, 0.24, [0, 0, -PI / 2]); },
  tuba: (g) => { const q = at(g, [0.02, 0.1, 0.2]); ring(q, brass(), [0, 0, 0], 0.26, 0.085); ring(q, brass(), [0, 0, 0.03], 0.13, 0.05); tube(q, brass(), [0.18, 0.4, 0], 0.09, 0.13, 0.5); bell(q, [0.18, 0.72, 0], 0.32, 0.3, [PI, 0, 0]); },
  umbrella: (g) => { stick(g, '#4a2d1a', 1.95, -0.35, 0.024); const c = cone(g, '#d8343a', [0.04, 1.5, 0.06], 0.72, 0.36); c.castShadow = true; for (let i = 0; i < 8; i++) ball(g, '#fff', [0.04 + Math.cos((i * PI) / 4) * 0.71, 1.32, 0.06 + Math.sin((i * PI) / 4) * 0.71], 0.03); ring(g, '#4a2d1a', [0.1, -0.35, 0.06], 0.06, 0.024, [0, 0, PI], PI); },
  cane: (g) => { stick(g, '#5b3417', 0.75, -0.35, 0.032); ring(g, '#5b3417', [-0.05, 0.4, 0.06], 0.09, 0.034, [0, 0, 0], PI); tube(g, brass(), [0.04, -0.33, 0.06], 0.04, 0.04, 0.06); },
  broom: (g) => { stick(g, PALE, 1.5, -0.3); cone(g, '#d9a441', [0.04, 1.32, 0.06], 0.2, 0.46, [PI, 0, 0]); ring(g, '#b0283a', [0.04, 1.17, 0.06], 0.08, 0.028, FLAT); },
  mop: (g) => { stick(g, '#5aa0d8', 1.5, -0.3); ball(g, '#f3f0e6', [0.04, 1.24, 0.06], [0.17, 0.12, 0.17]); for (let i = 0; i < 13; i++) { const a = (i / 13) * PI * 2, out = i % 2 ? 0.17 : 0.13; ball(g, i % 2 ? '#e4ddcb' : '#f7f4ec', [0.04 + Math.cos(a) * out, 1.06 - (i % 3) * 0.03, 0.06 + Math.sin(a) * out], [0.045, 0.21, 0.045], [-Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22]); } },
  rod: (g) => { const q = at(g, [0.04, 0, 0.06], [0.1, 0, -0.25]); tube(q, '#3b2412', [0, 0.62, 0], 0.03, 0.01, 1.75); tube(q, steel(), [0.07, 0.05, 0], 0.07, 0.07, 0.06, FLAT); tube(q, '#e8f0f5', [0.21, 1.1, 0], 0.007, 0.007, 0.85, [0, 0, 0.5]); ball(q, '#4aa3df', [0.43, 0.66, 0], [0.07, 0.14, 0.04]); cone(q, '#4aa3df', [0.43, 0.83, 0], 0.08, 0.1, [PI, 0, 0], 0.4); },
  hammer: (g) => { stick(g, WOOD, 0.62, -0.16, 0.036); box(g, steel(), [0.06, 0.5, 0.06], [0.4, 0.15, 0.15]); },
  wrench: (g) => { stick(g, steel(), 0.6, -0.16, 0.042); ring(g, steel(), [0.04, 0.54, 0.06], 0.12, 0.05, [0, 0, 2.3], PI * 1.5); },
  saw: (g) => { const q = at(g, [0.04, 0.05, 0.08], [0, 0, 0.1]); ring(q, WOOD, [0, 0, 0], 0.1, 0.045); box(q, steel(), [0, 0.46, 0], [0.22, 0.74, 0.02]); for (let i = 0; i < 9; i++) cone(q, steel(), [0.13, 0.14 + i * 0.08, 0], 0.035, 0.06, [0, 0, -PI / 2], 0.3); },
  axe: (g) => { stick(g, WOOD, 0.95, -0.3, 0.034); cutout(g, 'axe', '#c33b32', [0.1, 0.52, 0.06], 0.22, undefined, 0.3); cutout(g, 'axe', steel(), [0.15, 0.52, 0.06], 0.24, undefined, 0.16); },
  suitcase: (g) => { const q = at(g, [0.02, -0.28, 0.08]); box(q, '#8a4a24', [0, 0, 0], [0.56, 0.4, 0.17]); for (const x of [-0.16, 0.16]) box(q, '#d9b27c', [x, 0, 0], [0.05, 0.41, 0.18]); ring(q, INK, [0, 0.2, 0], 0.08, 0.024, [0, 0, 0], PI); },
  bucket: (g) => { const q = at(g, [0.02, -0.28, 0.08]); tube(q, '#2f8fd8', [0, 0, 0], 0.17, 0.22, 0.32); ring(q, '#1f6aa8', [0, 0.16, 0], 0.22, 0.02, FLAT); ring(q, steel(), [0, 0.14, 0], 0.21, 0.014, [0, 0, 0], PI); },
  basket: (g) => { const q = at(g, [0.02, -0.3, 0.08]); tube(q, '#c98f4d', [0, 0, 0], 0.22, 0.26, 0.24); for (const y of [-0.06, 0.04]) ring(q, '#9a6a34', [0, y, 0], 0.24, 0.016, FLAT); ball(q, '#d8343a', [0, 0.12, 0], [0.23, 0.07, 0.23]); for (const x of [-0.08, 0.08]) ball(q, '#fff', [x, 0.17, 0.06], [0.05, 0.02, 0.05]); ring(q, '#9a6a34', [0, 0.1, 0], 0.23, 0.024, [0, 0, 0], PI); },
  birdcage: (g) => { const q = at(g, [0.02, -0.36, 0.1]); tube(q, brass(), [0, -0.14, 0], 0.2, 0.2, 0.035); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; tube(q, brass(), [Math.cos(a) * 0.18, 0.04, Math.sin(a) * 0.18], 0.009, 0.009, 0.34); } for (const r of [0, PI / 2]) ring(q, brass(), [0, 0.2, 0], 0.18, 0.011, [0, r, 0], PI); ball(q, '#ffd93b', [0, 0, 0], [0.07, 0.09, 0.08]); cone(q, '#f28a1c', [0, 0.03, 0.09], 0.022, 0.05, FLAT); },
  lantern: (g) => { const q = at(g, [0.02, -0.28, 0.08]); for (const y of [-0.16, 0.14]) tube(q, INK, [0, y, 0], 0.15, 0.13, 0.05); tube(q, mat('#ffcf5c', { glow: 0.9, alpha: 0.85 }), [0, -0.01, 0], 0.1, 0.1, 0.24); for (const x of sides) for (const z of sides) tube(q, INK, [x * 0.1, -0.01, z * 0.1], 0.012, 0.012, 0.28); ring(q, INK, [0, 0.18, 0], 0.09, 0.016, [0, 0, 0], PI); },
  racket: (g) => { stick(g, '#2b2b33', 0.44, -0.16, 0.034); const q = at(g, [0.04, 0.54, 0.06]); ring(q, '#e0352f', [0, 0, 0], 0.23, 0.03).scale.y *= 1.2; for (let i = -2; i <= 2; i++) { box(q, '#fff', [i * 0.075, 0, 0], [0.008, 0.46, 0.008]); box(q, '#fff', [0, i * 0.085, 0], [0.4, 0.008, 0.008]); } },
  bat: (g) => { stick(g, '#d9a45c', 0.42, -0.16, 0.034); tube(g, '#d9a45c', [0.04, 0.6, 0.06], 0.04, 0.09, 0.7); ball(g, '#d9a45c', [0.04, 0.95, 0.06], [0.09, 0.05, 0.09]); tube(g, INK, [0.04, -0.02, 0.06], 0.042, 0.042, 0.24); },
  golfclub: (g) => { stick(g, steel(), 1.1, -0.72, 0.018); tube(g, INK, [0.04, 0.26, 0.06], 0.03, 0.03, 0.28); ball(g, steel(), [0.13, -0.7, 0.08], [0.14, 0.06, 0.05], [0, 0, 0.15]); },
  hockeystick: (g) => { stick(g, '#c9752d', 1.2, -0.7, 0.028); box(g, '#22222c', [0.2, -0.7, 0.06], [0.36, 0.1, 0.045], [0, 0, 0.12]); tube(g, '#fff', [0.04, 0.38, 0.06], 0.032, 0.032, 0.22); },
  pan: (g) => { stick(g, INK, 0.42, -0.16, 0.032); tube(g, '#3a3a44', [0.04, 0.5, 0.06], 0.25, 0.22, 0.07, FLAT); ball(g, '#fff', [0.02, 0.5, 0.1], [0.13, 0.11, 0.015]); ball(g, '#ffc21f', [0.03, 0.51, 0.115], [0.05, 0.05, 0.02]); },
  // snacks
  popcorn: (g) => { tube(g, '#fff', [0, 0.14, 0.12], 0.12, 0.17, 0.28); for (let i = 0; i < 6; i++) box(g, '#e0352f', [Math.sin(i * 1.05) * 0.145, 0.14, 0.12 + Math.cos(i * 1.05) * 0.145], [0.05, 0.28, 0.012], [0, i * 1.05, 0]); for (let i = 0; i < 12; i++) ball(g, i % 3 ? '#fff6d8' : '#ffe38a', [Math.cos(i * 2.4) * 0.03 * (i % 5), 0.3 + (i % 3) * 0.045, 0.12 + Math.sin(i * 2.4) * 0.03 * (i % 5)], 0.055); },
  fries: (g) => { box(g, '#e0352f', [0, 0.12, 0.12], [0.26, 0.24, 0.12]); for (let i = 0; i < 8; i++) box(g, '#ffd05a', [-0.1 + i * 0.029, 0.3 + (i % 3) * 0.04, 0.1 + (i % 2) * 0.04], [0.03, 0.28, 0.03], [0, 0, (i - 3.5) * -0.05]); },
  noodles: (g) => { const q = at(g, [0, 0.12, 0.12]); tube(q, '#fff', [0, 0, 0], 0.13, 0.19, 0.24).rotation.y = PI / 4; cutout(q, 'heart', '#d8343a', [0, 0, 0.17], 0.07); for (let i = 0; i < 5; i++) ring(q, '#f3d27a', [-0.06 + i * 0.03, 0.14, 0], 0.06, 0.016, [i, i * 2, 0]); for (const x of [0.04, 0.09]) tube(q, '#9a6236', [x, 0.28, 0], 0.012, 0.012, 0.4, [0, 0, -0.35]); },
  soda: (g) => { tube(g, '#2b9fe0', [0, 0.14, 0.12], 0.095, 0.13, 0.3); tube(g, '#fff', [0, 0.3, 0.12], 0.14, 0.14, 0.03); tube(g, '#e0352f', [0.03, 0.44, 0.12], 0.016, 0.016, 0.3, [0, 0, -0.2]); ball(g, '#fff', [0, 0.14, 0.24], [0.06, 0.06, 0.02]); },
  carrot: (g) => { cone(g, '#f28a1c', [0, 0.12, 0.1], 0.085, 0.44, [PI, 0, 0]); for (const x of [-0.05, 0, 0.05]) ball(g, '#4fae3f', [x, 0.42, 0.1], [0.025, 0.12, 0.025], [0, 0, -x * 6]); },
  corn: (g) => { ball(g, '#ffd23c', [0, 0.22, 0.1], [0.085, 0.24, 0.085]); for (let i = 0; i < 24; i++) ball(g, '#ffe27a', [Math.cos(i * 2.4) * 0.08, 0.06 + i * 0.013, 0.1 + Math.sin(i * 2.4) * 0.08], 0.022); for (const s of sides) ball(g, '#6fbf4a', [s * 0.08, 0.04, 0.1], [0.05, 0.16, 0.04], [0, 0, -s * 0.35]); },
  kebab: (g) => { tube(g, PALE, [0, 0.22, 0.1], 0.012, 0.012, 0.74); const c = ['#8a4a24', '#6fbf4a', '#d8343a', '#8a4a24', '#ffd12e']; c.forEach((x, i) => box(g, x, [0, 0.1 + i * 0.1, 0.1], [0.14, 0.085, 0.12], [0, i * 0.5, 0])); },
  icepop: (g) => { box(g, PALE, [0, 0, 0.1], [0.05, 0.2, 0.025]); ball(g, '#ff5d8f', [0, 0.38, 0.1], [0.11, 0.09, 0.055]); box(g, '#ff5d8f', [0, 0.28, 0.1], [0.21, 0.2, 0.09]); box(g, '#ffd12e', [0, 0.16, 0.1], [0.212, 0.09, 0.092]); },
  icecream: (g) => { cone(g, '#dba15a', [0, 0.12, 0.08], 0.11, 0.32, [PI, 0, 0]); ball(g, '#ffb3cf', [0, 0.34, 0.08], 0.14); ball(g, '#fff4dc', [0, 0.5, 0.08], 0.11); ball(g, '#d8343a', [0, 0.62, 0.08], 0.04); },
  donut: (g) => { ring(g, '#d99a55', [0, 0.16, 0.12], 0.13, 0.078); ring(g, '#ff7fb0', [0, 0.16, 0.15], 0.13, 0.066); for (let i = 0; i < 8; i++) ball(g, ['#fff', '#ffe066', '#7fe7ff'][i % 3], [Math.cos(i * 0.8) * 0.13, 0.16 + Math.sin(i * 0.8) * 0.13, 0.215], 0.016); },
  cupcake: (g) => { tube(g, '#6fa8dc', [0, 0.09, 0.1], 0.1, 0.14, 0.17); ball(g, '#ffb3cf', [0, 0.22, 0.1], [0.17, 0.11, 0.17]); ball(g, '#ffc9de', [0, 0.32, 0.1], [0.11, 0.08, 0.11]); ball(g, '#d8343a', [0, 0.42, 0.1], 0.045); },
  lollipop: (g) => { tube(g, '#fff', [0, 0.12, 0.08], 0.017, 0.017, 0.4); tube(g, '#ff5d8f', [0, 0.46, 0.08], 0.2, 0.2, 0.06, FLAT); for (const r of [0.15, 0.09, 0.035]) ring(g, '#fff', [0, 0.46, 0.115], r, 0.017); },
  cookie: (g) => { tube(g, '#d49a55', [0, 0.17, 0.12], 0.19, 0.19, 0.06, FLAT); for (let i = 0; i < 7; i++) ball(g, '#4a2a16', [Math.cos(i * 2.4) * (0.04 + i * 0.016), 0.17 + Math.sin(i * 2.4) * (0.04 + i * 0.016), 0.155], 0.026); },
  pizza: (g) => { const q = at(g, [0, 0.2, 0.12]); cone(q, '#ffd15c', [0, 0, 0], 0.22, 0.42, [PI, 0, 0], 0.16); box(q, '#c98a45', [0, 0.22, 0], [0.46, 0.08, 0.1]); for (const [x, y] of [[-0.08, 0.1], [0.08, 0.08], [0, -0.04]]) tube(q, '#c4362c', [x, y, 0.035], 0.045, 0.045, 0.03, FLAT); },
  hotdog: (g) => { const q = at(g, [0, 0.12, 0.13], [0, 0.2, 0.35]); tube(q, '#e0a45c', [0, 0, 0], 0.095, 0.095, 0.4, [0, 0, PI / 2]); tube(q, '#c4452c', [0, 0.06, 0.02], 0.058, 0.058, 0.52, [0, 0, PI / 2]); for (let i = 0; i < 6; i++) ball(q, '#ffd12e', [-0.2 + i * 0.08, 0.12, 0.02 + (i % 2) * 0.04], 0.025); },
  burger: (g) => { dome(g, '#d99348', [0, 0.23, 0.12], [0.19, 0.15, 0.19]); tube(g, '#6fbf4a', [0, 0.215, 0.12], 0.2, 0.2, 0.03); tube(g, '#6b3a20', [0, 0.175, 0.12], 0.185, 0.185, 0.06); tube(g, '#ffc93c', [0, 0.14, 0.12], 0.195, 0.195, 0.02); tube(g, '#d99348', [0, 0.1, 0.12], 0.17, 0.185, 0.07); },
  taco: (g) => { const q = at(g, [0, 0.1, 0.13], [0, 0.2, 0]); for (const z of sides) dome(q, '#f0c050', [0, 0, z * 0.05], [0.25, 0.25, 0.035]).rotation.x = z * 0.14; for (let i = 0; i < 9; i++) { const a = (PI * (i + 0.5)) / 9; ball(q, ['#6fbf4a', '#d8343a', '#8a4a24'][i % 3], [Math.cos(a) * 0.23, 0.02 + Math.sin(a) * 0.235, 0], 0.05); } },
  pretzel: (g) => { for (const s of sides) ring(g, '#a5622a', [s * 0.095, 0.22, 0.12], 0.09, 0.035); ring(g, '#a5622a', [0, 0.17, 0.12], 0.17, 0.035, [0, 0, PI], PI); for (let i = 0; i < 6; i++) ball(g, '#fff', [Math.cos(i * 1.05) * 0.15, 0.2 + Math.sin(i * 1.05) * 0.08, 0.165], 0.014); },
  banana: (g) => { ring(g, '#ffd93b', [0.1, 0.24, 0.1], 0.2, 0.055, [0, 0, PI * 0.72], PI * 0.75); ball(g, '#5b4a1a', [-0.05, 0.42, 0.1], 0.035); },
  apple: (g) => { ball(g, '#d8343a', [0, 0.15, 0.1], [0.16, 0.15, 0.16]); tube(g, '#4a2d1a', [0, 0.32, 0.1], 0.013, 0.013, 0.1); ball(g, '#6fbf4a', [0.06, 0.34, 0.1], [0.07, 0.02, 0.035], [0, 0, 0.4]); },
  watermelon: (g) => { const q = at(g, [0, 0.12, 0.13]); const half = (c: string, r: number, z: number) => { const m = tube(q, c, [0, 0, 0], r, r, 0.07 + z, FLAT); m.scale.z *= 0.62; m.position.y = 0.05; }; half('#3f8f3c', 0.26, 0); half('#eaf7d8', 0.235, 0.008); half('#f0465a', 0.21, 0.016); for (let i = 0; i < 6; i++) ball(q, INK, [-0.12 + i * 0.05, 0.05 + ((i * 5) % 3 - 1) * 0.05, 0.05], [0.013, 0.02, 0.01]); },
  pear: (g) => { ball(g, '#b9cf4a', [0, 0.12, 0.1], [0.15, 0.14, 0.15]); ball(g, '#b9cf4a', [0, 0.27, 0.1], [0.09, 0.13, 0.09]); tube(g, '#4a2d1a', [0.01, 0.42, 0.1], 0.013, 0.013, 0.1); },
};

// ---------- beside them on the floor (0,0,0 is the ground; looks along +z) ----------
const spots = (g: G, y: number, z: number, r = 0.035, gap = 0.07) => sides.forEach((s) => ball(g, INK, [s * gap, y, z], r));
const four = (g: G, c: string, w: number, l: number, h: number) => { for (const x of sides) for (const z of sides) tube(g, c, [x * w, h / 2, z * l], 0.045, 0.045, h); };
const wag = (o: G, t: Tick[], n = 5, a = 0.4) => t.push((s) => (o.rotation.y = Math.sin(s * n) * a));
const beast = (g: G, c: string, belly: string, ear: 'point' | 'flop', tick: Tick[], bushy = false) => {
  ball(g, c, [0, 0.32, -0.12], [0.2, 0.19, 0.32]); four(g, c, 0.12, 0.2, 0.24);
  ball(g, c, [0, 0.56, 0.2], [0.19, 0.18, 0.18]); ball(g, belly, [0, 0.5, 0.34], [0.1, 0.075, 0.1]); ball(g, INK, [0, 0.53, 0.44], 0.03); spots(g, 0.6, 0.35);
  for (const s of sides) if (ear === 'point') cone(g, c, [s * 0.12, 0.76, 0.18], 0.075, 0.17); else ball(g, '#5b3a22', [s * 0.19, 0.55, 0.18], [0.05, 0.14, 0.08]);
  const t = at(g, [0, 0.4, -0.4]);
  if (bushy) { ball(t, c, [0, 0.04, -0.16], [0.1, 0.1, 0.24], [-0.4, 0, 0]); ball(t, '#fff', [0, 0.14, -0.34], [0.07, 0.07, 0.1]); } else tube(t, c, [0, 0.14, -0.1], 0.03, 0.025, 0.36, [-0.5, 0, 0]);
  wag(t, tick);
};
const rodent = (g: G, c: string, belly: string) => { ball(g, c, [0, 0.17, -0.04], [0.17, 0.17, 0.23]); ball(g, belly, [0, 0.13, 0.08], [0.12, 0.11, 0.12]); ball(g, c, [0, 0.29, 0.16], [0.13, 0.12, 0.13]); ball(g, '#ff9db0', [0, 0.27, 0.3], 0.022); spots(g, 0.32, 0.27, 0.024, 0.05); };
const bird = (g: G, c: string, belly: string, bill: string, long = false) => { ball(g, c, [0, 0.32, -0.03], [0.18, 0.22, 0.23]); ball(g, belly, [0, 0.29, 0.1], [0.13, 0.16, 0.12]); ball(g, c, [0, 0.6, 0.06], [0.14, 0.14, 0.14]); cone(g, bill, [0, 0.58, 0.24], 0.05, long ? 0.2 : 0.12, FLAT, long ? 1.7 : 1); spots(g, 0.64, 0.17, 0.027, 0.06); for (const s of sides) { ball(g, c, [s * 0.18, 0.33, -0.05], [0.05, 0.16, 0.18]); tube(g, bill, [s * 0.07, 0.06, 0], 0.018, 0.018, 0.13); ball(g, bill, [s * 0.07, 0.015, 0.05], [0.05, 0.015, 0.08]); } };
const PETS: Record<string, Make> = {
  cat: (g, _p, t) => beast(g, '#7d7f88', '#d5d8de', 'point', t),
  dog: (g, _p, t) => beast(g, '#c98f55', '#f3e2c8', 'flop', t),
  fox: (g, _p, t) => beast(g, '#e8702a', '#fff2e0', 'point', t, true),
  rabbit: (g, _p, t) => { rodent(g, '#f3f0ec', '#fff'); for (const s of sides) { const q = at(g, [s * 0.06, 0.38, 0.12], [-0.1, 0, -s * 0.12]); ball(q, '#f3f0ec', [0, 0.17, 0], [0.045, 0.2, 0.035]); ball(q, '#ffb3c4', [0, 0.17, 0.02], [0.025, 0.15, 0.025]); ball(g, '#f3f0ec', [s * 0.13, 0.09, -0.06], [0.06, 0.09, 0.13]); } const q = at(g, [0, 0.17, -0.27]); ball(q, '#fff', [0, 0, 0], 0.075); wag(q, t, 7, 0.2); },
  mouse: (g) => { rodent(g, '#9aa0aa', '#d9dce2'); for (const s of sides) ball(g, '#ffb3c4', [s * 0.12, 0.42, 0.12], [0.085, 0.085, 0.03]); tube(g, '#ff9db0', [0.08, 0.05, -0.38], 0.016, 0.008, 0.42, [PI / 2, 0, 0.4]); },
  hamster: (g) => { rodent(g, '#e5a558', '#fff5e2'); for (const s of sides) { ball(g, '#fff5e2', [s * 0.1, 0.25, 0.2], 0.075); ball(g, '#c98740', [s * 0.09, 0.41, 0.12], 0.04); } },
  hedgehog: (g) => { rodent(g, '#e9c9a0', '#fbeed8'); for (let i = 0; i < 34; i++) { const h = 1 - (i / 34) * 0.95, r = Math.sqrt(1 - h * h), a = i * 2.4; if (Math.sin(a) * r > 0.55) continue; const m = cone(g, i % 2 ? '#5f4330' : '#7d5a40', [Math.cos(a) * r * 0.2, 0.2 + h * 0.18, Math.sin(a) * r * 0.25 - 0.06], 0.035, 0.15); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(Math.cos(a) * r, h, Math.sin(a) * r).normalize()); } },
  squirrel: (g, _p, t) => { rodent(g, '#b5562a', '#f6dfc0'); for (const s of sides) cone(g, '#b5562a', [s * 0.08, 0.44, 0.13], 0.035, 0.1); const q = at(g, [0, 0.1, -0.24]); ball(q, '#c9682f', [0, 0.26, -0.08], [0.13, 0.3, 0.14], [0.25, 0, 0]); ball(q, '#c9682f', [0, 0.52, 0.02], [0.12, 0.13, 0.13]); wag(q, t, 7, 0.2); },
  parrot: (g) => { bird(g, '#e0352f', '#ffc93c', '#2b2b33'); for (const s of sides) ball(g, '#2b6fe0', [s * 0.19, 0.28, -0.12], [0.04, 0.16, 0.14]); cone(g, '#2b6fe0', [0, 0.16, -0.32], 0.08, 0.4, [-1, 0, 0], 0.4); },
  chicken: (g) => { bird(g, '#fbfaf5', '#fff', '#f2a33a'); for (const [y, z] of [[0.77, 0.1], [0.79, 0.03], [0.75, -0.04]]) ball(g, '#e0352f', [0, y, z], 0.045); ball(g, '#e0352f', [0, 0.49, 0.19], [0.03, 0.055, 0.03]); ball(g, '#fbfaf5', [0, 0.46, -0.26], [0.06, 0.17, 0.1], [-0.5, 0, 0]); },
  duck: (g) => { bird(g, '#ffd93b', '#ffe67a', '#f28a1c', true); ball(g, '#ffd93b', [0, 0.4, -0.26], [0.07, 0.06, 0.1], [0.7, 0, 0]); },
  owl: (g) => { bird(g, '#7d5434', '#d9b98c', '#f2a33a'); for (const s of sides) { ball(g, '#fff', [s * 0.07, 0.64, 0.15], [0.07, 0.07, 0.04]); ball(g, INK, [s * 0.07, 0.64, 0.185], 0.034); cone(g, '#7d5434', [s * 0.1, 0.76, 0.05], 0.045, 0.13, [0, 0, -s * 0.3]); } },
  snake: (g, _p, t) => { for (const [r, y] of [[0.24, 0.06], [0.17, 0.16]]) ring(g, '#5fae4a', [0, y, -0.03], r, 0.065, FLAT); const q = at(g, [0, 0.2, 0]); tube(q, '#5fae4a', [0, 0.2, 0.03], 0.06, 0.05, 0.42); ball(q, '#6fc057', [0, 0.45, 0.1], [0.095, 0.075, 0.14]); spots(q, 0.5, 0.19, 0.024, 0.05); box(q, '#e0352f', [0, 0.43, 0.27], [0.015, 0.01, 0.1]); wag(q, t, 1.8, 0.5); },
  lizard: (g, _p, t) => { ball(g, '#3fae8c', [0, 0.14, 0], [0.12, 0.09, 0.27]); ball(g, '#3fae8c', [0, 0.2, 0.3], [0.1, 0.075, 0.13]); spots(g, 0.27, 0.33, 0.03, 0.06); for (const x of sides) for (const z of [-0.14, 0.16]) tube(g, '#2f8a6e', [x * 0.16, 0.07, z], 0.03, 0.025, 0.2, [0, 0, x * 0.9]); for (let i = 0; i < 4; i++) cone(g, '#ffb84a', [0, 0.24, 0.12 - i * 0.1], 0.03, 0.09); const q = at(g, [0, 0.12, -0.24]); cone(q, '#3fae8c', [0, 0, -0.24], 0.075, 0.55, [-PI / 2, 0, 0]); wag(q, t, 3, 0.35); },
  turtle: (g) => { dome(g, '#5b7f38', [0, 0.1, -0.02], [0.27, 0.23, 0.31]); tube(g, '#d9c787', [0, 0.1, -0.02], 0.28, 0.28, 0.045); for (const [x, z] of [[0, 0], [0.14, 0.1], [-0.14, 0.1], [0.13, -0.15], [-0.13, -0.15]]) ball(g, '#7da44f', [x, 0.3 - Math.hypot(x, z) * 0.45, z - 0.02], [0.07, 0.035, 0.07]); ball(g, '#8fbf66', [0, 0.2, 0.38], [0.09, 0.085, 0.1]); spots(g, 0.24, 0.45, 0.02, 0.045); for (const x of sides) for (const z of sides) ball(g, '#8fbf66', [x * 0.22, 0.05, z * 0.2], [0.08, 0.05, 0.08]); },
  frog: (g, _p, t) => { const q = at(g, [0, 0, 0]); ball(q, '#62b94a', [0, 0.17, 0], [0.21, 0.16, 0.22]); ball(q, '#dff2b8', [0, 0.12, 0.1], [0.15, 0.1, 0.14]); for (const s of sides) { ball(q, '#62b94a', [s * 0.1, 0.32, 0.08], 0.075); ball(q, '#fff', [s * 0.1, 0.34, 0.13], 0.045); ball(q, INK, [s * 0.1, 0.34, 0.17], 0.022); ball(q, '#4f9c3b', [s * 0.21, 0.09, -0.06], [0.08, 0.08, 0.16], [0, s * 0.5, 0]); } t.push((s) => (q.position.y = Math.max(0, Math.sin(s * 2.2)) ** 8 * 0.25)); },
};

Object.assign(PETS, {
  pig: (g, _p, t) => { ball(g, '#ffa9b8', [0, 0.32, -0.08], [0.24, 0.22, 0.34]); four(g, '#f08a9c', 0.13, 0.2, 0.2); ball(g, '#ffa9b8', [0, 0.46, 0.26], [0.19, 0.18, 0.17]); tube(g, '#f08a9c', [0, 0.43, 0.43], 0.08, 0.08, 0.06, FLAT); for (const s of sides) { ball(g, INK, [s * 0.03, 0.43, 0.465], 0.014); cone(g, '#f08a9c', [s * 0.12, 0.64, 0.24], 0.06, 0.13, [0.4, 0, -s * 0.4]); } spots(g, 0.52, 0.4, 0.026, 0.08); const q = at(g, [0, 0.4, -0.42]); ring(q, '#f08a9c', [0, 0, 0], 0.05, 0.018); wag(q, t, 6, 0.6); },
  sheep: (g) => { for (let i = 0; i < 16; i++) { const h = 1 - (i / 16) * 1.5, r = Math.sqrt(Math.max(0, 1 - h * h)), a = i * 2.4; ball(g, '#f7f4ea', [Math.cos(a) * r * 0.17, 0.4 + h * 0.13, Math.sin(a) * r * 0.24 - 0.08], 0.13); } four(g, '#3a3540', 0.11, 0.18, 0.24); ball(g, '#3a3540', [0, 0.52, 0.27], [0.12, 0.16, 0.13]); ball(g, '#f7f4ea', [0, 0.68, 0.22], [0.13, 0.08, 0.11]); for (const s of sides) { ball(g, '#3a3540', [s * 0.15, 0.55, 0.24], [0.08, 0.035, 0.05], [0, 0, -s * 0.4]); ball(g, '#fff', [s * 0.055, 0.55, 0.385], 0.028); ball(g, INK, [s * 0.055, 0.55, 0.408], 0.014); } },
  goat: (g, _p, t) => { beast(g, '#d9d2c4', '#f5f0e6', 'flop', t); for (const s of sides) cone(g, '#6b5a48', [s * 0.07, 0.83, 0.12], 0.035, 0.26, [-0.45, 0, -s * 0.15]); cone(g, '#f5f0e6', [0, 0.36, 0.34], 0.05, 0.2, [PI, 0, 0]); },
  cow: (g, _p, t) => { ball(g, '#fbfaf5', [0, 0.42, -0.1], [0.24, 0.22, 0.36]); for (const [x, y, z] of [[0.16, 0.48, 0], [-0.17, 0.44, -0.2], [0.1, 0.56, -0.24], [-0.12, 0.54, 0.08]] as V[]) ball(g, '#2b2b33', [x, y, z], [0.1, 0.09, 0.1]); four(g, '#fbfaf5', 0.13, 0.22, 0.3); ball(g, '#fbfaf5', [0, 0.62, 0.28], [0.15, 0.16, 0.15]); ball(g, '#ffb3c4', [0, 0.54, 0.39], [0.12, 0.08, 0.08]); for (const s of sides) { cone(g, '#e9dcc0', [s * 0.1, 0.8, 0.26], 0.03, 0.13, [0, 0, -s * 0.5]); ball(g, '#2b2b33', [s * 0.18, 0.68, 0.25], [0.08, 0.04, 0.04], [0, 0, s * 0.3]); } spots(g, 0.66, 0.415, 0.026, 0.06); const q = at(g, [0, 0.5, -0.46]); tube(q, '#fbfaf5', [0, -0.14, 0], 0.016, 0.016, 0.3); ball(q, '#2b2b33', [0, -0.3, 0], 0.04); wag(q, t); },
  crab: (g, _p, t) => { const q = at(g, [0, 0, 0]); ball(q, '#e8472f', [0, 0.2, 0], [0.27, 0.15, 0.2]); for (const s of sides) { for (let i = 0; i < 3; i++) tube(q, '#c4361f', [s * 0.28, 0.12, -0.1 + i * 0.1], 0.02, 0.015, 0.24, [0, 0, s * 0.7]); ball(q, '#e8472f', [s * 0.36, 0.34, 0.16], [0.1, 0.13, 0.07], [0, 0, -s * 0.4]); cone(q, '#fff', [s * 0.4, 0.45, 0.17], 0.03, 0.09); tube(q, '#c4361f', [s * 0.09, 0.36, 0.1], 0.016, 0.016, 0.12); ball(q, '#fff', [s * 0.09, 0.43, 0.1], 0.045); ball(q, INK, [s * 0.09, 0.43, 0.14], 0.022); } t.push((s) => (q.position.x = Math.sin(s * 3) * 0.05)); },
  spider: (g, _p, t) => { const q = at(g, [0, 0, 0]); ball(q, '#2b2433', [0, 0.27, -0.12], [0.2, 0.18, 0.22]); ball(q, '#3a3145', [0, 0.25, 0.12], [0.12, 0.11, 0.12]); for (const s of sides) { for (let i = 0; i < 4; i++) { const z = -0.12 + i * 0.09, a = (i - 1.5) * 0.35; tube(q, '#2b2433', [s * 0.2, 0.33, z], 0.018, 0.018, 0.28, [a, 0, s * 1.0]); tube(q, '#2b2433', [s * 0.37, 0.18, z + a * 0.1], 0.016, 0.01, 0.38, [a, 0, -s * 0.35]); } ball(q, '#fff', [s * 0.05, 0.3, 0.215], 0.035); ball(q, INK, [s * 0.05, 0.3, 0.245], 0.016); } t.push((s) => (q.position.y = Math.abs(Math.sin(s * 3)) * 0.03)); },
  snail: (g) => { ball(g, '#d9b27c', [0, 0.08, 0.06], [0.11, 0.08, 0.36]); ball(g, '#c9752d', [0, 0.29, -0.06], [0.1, 0.22, 0.22]); for (const s of sides) for (const [r, k] of [[0.15, 0.022], [0.08, 0.02]]) ring(g, '#8a4a24', [s * 0.09, 0.29, -0.06], r, k, [0, PI / 2, 0]); for (const s of sides) { tube(g, '#d9b27c', [s * 0.05, 0.24, 0.34], 0.015, 0.015, 0.22, [0.2, 0, -s * 0.2]); ball(g, INK, [s * 0.075, 0.35, 0.365], 0.028); } },
  octopus: (g, _p, t) => { ball(g, '#9a5fd0', [0, 0.42, 0], [0.22, 0.26, 0.21]); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2, q = at(g, [Math.cos(a) * 0.17, 0.13, Math.sin(a) * 0.17], [0, -a, 0]); tube(q, '#9a5fd0', [0.08, 0, 0], 0.045, 0.05, 0.24, [0, 0, 1.0]); ball(q, '#b98ae0', [0.2, -0.07, 0], [0.08, 0.04, 0.045]); t.push((s) => (q.rotation.z = Math.sin(s * 2 + i) * 0.12)); } for (const s of sides) { ball(g, '#fff', [s * 0.08, 0.42, 0.19], 0.055); ball(g, INK, [s * 0.08, 0.42, 0.235], 0.028); } },
} satisfies Record<string, Make>);

// ---------- behind them, side on ----------
const wheel = (g: G, x: number, y: number, r: number) => { ring(g, '#1f1f26', [x, y, 0], r, 0.05); for (let i = 0; i < 3; i++) box(g, steel(), [x, y, 0], [r * 1.9, 0.016, 0.016], [0, 0, (i * PI) / 3]); ball(g, steel(), [x, y, 0], 0.045); };
const bar = (g: G, c: string | T.Material, a: [number, number], b: [number, number], r = 0.032) => tube(g, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], r, r, Math.hypot(b[0] - a[0], b[1] - a[1]), [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0]) - PI / 2]);
const seat = (g: G, x: number, y: number) => ball(g, INK, [x, y, 0], [0.15, 0.045, 0.08]);
const board = (g: G, c: string, l: number, y: number, turn = 0.16) => { box(g, c, [0, y, 0], [l, 0.05, 0.3]); for (const s of sides) box(g, c, [s * (l / 2 + 0.08), y + 0.05, 0], [0.22, 0.05, 0.3], [0, 0, s * turn * 3]); };
const boat = (g: G, c: string, deck: boolean) => { ball(g, c, [0, 0.27, 0], [1.05, 0.25, 0.3]); if (deck) ball(g, '#f3efe0', [0, 0.36, 0], [0.96, 0.19, 0.27]); else ball(g, '#4a2d1a', [0, 0.42, 0], [0.84, 0.13, 0.24]); };
const paddle = (g: G, twin: boolean) => { const q = at(g, [0.1, 0.66, 0.32], [0, 0, 1.15]); tube(q, PALE, [0, 0, 0], 0.025, 0.025, 1.7); for (const s of twin ? sides : [1]) ball(q, '#e76f51', [0, s * 0.85, 0], [0.1, 0.2, 0.03]); };
const RIDES: Record<string, Make> = {
  bike: (g) => { for (const x of [-0.56, 0.56]) wheel(g, x, 0.36, 0.34); bar(g, '#d8343a', [-0.56, 0.36], [-0.22, 0.84]); bar(g, '#d8343a', [-0.22, 0.84], [0.4, 0.8]); bar(g, '#d8343a', [-0.06, 0.32], [0.4, 0.8]); bar(g, '#d8343a', [-0.06, 0.32], [-0.22, 0.84]); bar(g, '#d8343a', [0.36, 1.02], [0.56, 0.36]); bar(g, steel(), [0.36, 1.02], [0.22, 1.08], 0.025); seat(g, -0.24, 0.9); },
  tricycle: (g) => { wheel(g, 0.5, 0.36, 0.34); for (const z of [-0.2, 0.2]) wheel(at(g, [0, 0, z]), -0.5, 0.22, 0.2); bar(g, '#2b6fe0', [-0.5, 0.24], [0.36, 0.66], 0.045); bar(g, '#2b6fe0', [0.34, 0.95], [0.5, 0.36], 0.04); bar(g, steel(), [0.34, 0.95], [0.16, 1.02], 0.028); seat(g, -0.16, 0.62); box(g, '#ff7fb0', [0.12, 0.98, 0], [0.05, 0.05, 0.3]); },
  unicycle: (g) => { const q = at(g, [0.72, 0, 0]); wheel(q, 0, 0.4, 0.38); bar(q, '#8a4fd0', [0, 0.4], [0, 1.2], 0.04); seat(q, 0, 1.26); box(q, INK, [0, 0.4, 0.1], [0.2, 0.05, 0.12]); },
  tandem: (g) => { for (const x of [-0.92, 0.92]) wheel(g, x, 0.36, 0.34); bar(g, '#2f9e6f', [-0.92, 0.36], [-0.58, 0.84]); bar(g, '#2f9e6f', [-0.58, 0.84], [0.76, 0.82]); bar(g, '#2f9e6f', [-0.46, 0.32], [0.76, 0.82]); bar(g, '#2f9e6f', [-0.46, 0.32], [-0.58, 0.84]); bar(g, '#2f9e6f', [0.18, 0.32], [0.08, 0.84]); bar(g, '#2f9e6f', [0.72, 1.04], [0.92, 0.36]); bar(g, steel(), [0.72, 1.04], [0.58, 1.1], 0.025); bar(g, steel(), [0.08, 0.84], [0.2, 1.08], 0.025); seat(g, -0.6, 0.9); seat(g, 0.04, 0.9); },
  scooter: (g) => { for (const x of [-0.5, 0.5]) wheel(g, x, 0.13, 0.11); box(g, '#2b6fe0', [0, 0.17, 0], [0.92, 0.05, 0.16]); bar(g, steel(), [0.5, 0.15], [0.42, 1.15], 0.035); box(g, INK, [0.41, 1.16, 0], [0.06, 0.06, 0.5]); },
  skateboard: (g0) => { const g = at(g0, [0.45, 0, 0.35]); board(g, '#e0622f', 1.0, 0.2); for (const x of [-0.36, 0.36]) for (const z of [-0.12, 0.12]) tube(g, '#ffe066', [x, 0.08, z], 0.08, 0.08, 0.07, FLAT); },
  pogo: (g) => { const q = at(g, [0.72, 0, 0]); tube(q, '#d8343a', [0, 0.85, 0], 0.045, 0.045, 0.95); for (let i = 0; i < 7; i++) ring(q, steel(), [0, 0.1 + i * 0.05, 0], 0.07, 0.018, FLAT); ball(q, INK, [0, 0.05, 0], 0.06); box(q, INK, [0, 0.48, 0], [0.4, 0.05, 0.12]); box(q, INK, [0, 1.32, 0], [0.5, 0.06, 0.06]); },
  hoverboard: (g, _p, t) => { const q = at(g, [0.45, 0, 0.35]); board(q, '#ff4fa3', 1.0, 0.34, 0.08); box(q, mat('#7ff6ff', { glow: 1 }), [0, 0.29, 0], [0.8, 0.03, 0.2]); t.push((s) => (q.position.y = Math.sin(s * 2.5) * 0.05)); },
  sled: (g0) => { const g = at(g0, [0.25, 0, 0]); for (const z of [-0.14, 0.14]) { box(g, '#b0283a', [-0.05, 0.05, z], [1.3, 0.05, 0.05]); ring(g, '#b0283a', [0.6, 0.2, z], 0.15, 0.028, [0, 0, -PI / 2], PI); } for (const x of [-0.4, 0, 0.4]) box(g, '#b0283a', [x, 0.16, 0], [0.05, 0.2, 0.3]); for (const z of [-0.12, 0, 0.12]) box(g, WOOD, [0, 0.28, z], [1.15, 0.045, 0.09]); },
  skis: (g) => { for (const s of sides) { const q = at(g, [s * 0.62, 0, 0], [0, 0, -s * 0.07]); box(q, '#2b6fe0', [0, 0.95, 0], [0.13, 1.8, 0.04]); box(q, '#fff', [0, 1.2, 0.025], [0.13, 0.2, 0.01]); box(q, '#2b6fe0', [0, 1.92, 0.05], [0.13, 0.2, 0.04], [0.5, 0, 0]); } for (const s of sides) bar(g, steel(), [s * 0.86, 0], [s * 0.8, 1.2], 0.018); },
  snowboard: (g) => { const q = at(g, [0.68, 0, 0], [0, 0, -0.06]); ball(q, '#7b2cbf', [0, 0.88, 0], [0.22, 0.88, 0.04]); for (const y of [0.55, 1.2]) box(q, INK, [0, y, 0.05], [0.3, 0.12, 0.05]); cutout(q, 'bolt', '#ffe066', [0, 0.87, 0.05], 0.17); },
  snowmobile: (g) => { ball(g, '#e0352f', [0.2, 0.46, 0], [0.55, 0.22, 0.24]); ball(g, INK, [-0.4, 0.56, 0], [0.42, 0.1, 0.17]); box(g, '#26262e', [-0.35, 0.2, 0], [0.95, 0.24, 0.26]); ball(g, glass(), [0.42, 0.76, 0], [0.06, 0.18, 0.2], [0, 0, 0.4]); for (const z of [-0.2, 0.2]) { box(g, '#ffd12e', [0.62, 0.05, z], [0.7, 0.04, 0.09]); bar(at(g, [0, 0, z]), steel(), [0.55, 0.08], [0.45, 0.4], 0.024); } ball(g, mat('#fff6c4', { glow: 0.8 }), [0.73, 0.5, 0], 0.06); },
  canoe: (g) => { boat(g, '#a5482c', false); for (const s of sides) ball(g, '#a5482c', [s * 0.93, 0.4, 0], [0.24, 0.09, 0.08], [0, 0, s * 0.75]); paddle(g, false); },
  rowboat: (g) => { boat(g, '#2f7fae', false); box(g, PALE, [0, 0.52, 0], [0.16, 0.04, 0.44]); box(g, PALE, [-0.42, 0.5, 0], [0.16, 0.04, 0.4]); for (const s of sides) bar(at(g, [0, 0, 0.3]), PALE, [s * 0.1, 0.66], [s * 0.95, 0.3], 0.028); for (const s of sides) box(g, PALE, [s * 0.98, 0.28, 0.3], [0.24, 0.12, 0.03], [0, 0, -s * 0.4]); },
  surfboard: (g) => { const q = at(g, [0.72, 0, 0], [0, 0, -0.06]); ball(q, '#ffd166', [0, 1.0, 0], [0.26, 1.0, 0.045]); box(q, '#e0352f', [0, 1.0, 0.02], [0.07, 1.85, 0.07]); cone(q, '#2b6fe0', [0, 0.2, 0.06], 0.08, 0.16, [PI / 2, 0, 0], 0.3); },
  kayak: (g) => { boat(g, '#ff8a1f', false); ball(g, '#ff9f45', [0, 0.36, 0], [1.02, 0.16, 0.26]); ball(g, '#2b2b33', [0, 0.5, 0], [0.24, 0.05, 0.16]); paddle(g, true); },
};

Object.assign(RIDES, {
  hotair: (g, _p, t) => { const q = at(g, [0.35, 0, -0.35]); box(q, '#a5702f', [0, 0.28, 0], [0.5, 0.36, 0.4]); for (const y of [0.18, 0.32]) box(q, '#7d4f1e', [0, y, 0], [0.52, 0.03, 0.42]); for (const x of sides) for (const z of sides) tube(q, PALE, [x * 0.27, 0.86, z * 0.2], 0.012, 0.012, 0.86, [z * 0.12, 0, -x * 0.12]); ball(q, '#e0352f', [0, 1.95, 0], [0.78, 0.86, 0.78]); for (const a of [0, PI / 3, (PI * 2) / 3]) ball(q, '#ffd12e', [0, 1.95, 0], [0.8, 0.865, 0.2], [0, a, 0]); t.push((s) => (q.position.y = 0.04 + Math.sin(s) * 0.04)); },
  carpet: (g, _p, t) => { const q = at(g, [0.35, 0.42, 0.1]); for (let i = 0; i < 9; i++) { const x = -0.72 + i * 0.18, part = at(q, [x, 0, 0]); box(part, i % 2 ? '#7b2cbf' : '#c43a6a', [0, 0, 0], [0.185, 0.035, 0.62]); t.push((s) => (part.position.y = Math.sin(s * 3 + i * 0.7) * 0.05)); } for (const s of sides) for (let i = 0; i < 5; i++) tube(q, brass(), [s * 0.88, -0.02, -0.24 + i * 0.12], 0.014, 0.008, 0.14, [0, 0, s * 1.2]); },
  rocket: (g, _p, t) => { const q = at(g, [0.7, 0.12, -0.15]); tube(q, '#f5f3ee', [0, 0.75, 0], 0.26, 0.24, 1.1); cone(q, '#e0352f', [0, 1.53, 0], 0.25, 0.48); tube(q, steel(), [0, 1.0, 0.2], 0.12, 0.12, 0.1, FLAT); ball(q, '#4aa3df', [0, 1.0, 0.25], [0.09, 0.09, 0.03]); for (const a of [0, PI * 0.66, PI * 1.33]) box(q, '#e0352f', [Math.sin(a) * 0.32, 0.3, Math.cos(a) * 0.32], [0.05, 0.4, 0.26], [0, a, 0]); const f = cone(q, mat('#ff9a2e', { glow: 1 }), [0, 0.06, 0], 0.17, 0.36, [PI, 0, 0]); t.push((s) => (f.scale.y = 0.3 + Math.sin(s * 22) * 0.06)); },
  witchbroom: (g, _p, t) => { const q = at(g, [0.25, 0.62, 0.05], [0, 0, 0.12]); tube(q, WOOD, [0.2, 0, 0], 0.034, 0.034, 1.5, [0, 0, PI / 2]); cone(q, '#d9a441', [-0.76, 0, 0], 0.2, 0.62, [0, 0, -PI / 2]); for (const x of [-0.5, -0.56]) ring(q, '#5b3417', [x, 0, 0], 0.08, 0.018, [0, PI / 2, 0]); t.push((s) => (q.position.y = 0.62 + Math.sin(s * 2.4) * 0.05)); },
  cart: (g) => { const s0 = steel(), q = at(g, [0.35, 0, 0]); for (const x of [-0.35, 0.35]) for (const z of sides) ball(q, INK, [x, 0.06, z * 0.17], 0.06); for (const z of sides) { bar(at(q, [0, 0, z * 0.2]), s0, [-0.4, 0.14], [0.4, 0.14], 0.018); for (let i = 0; i < 7; i++) tube(q, s0, [-0.38 + i * 0.13, 0.62, z * 0.21], 0.01, 0.01, 0.46); for (const y of [0.4, 0.62, 0.85]) bar(at(q, [0, 0, z * 0.21]), s0, [-0.42, y], [0.44, y], 0.012); } box(q, '#c3ccd4', [0, 0.4, 0], [0.84, 0.02, 0.42]); bar(q, s0, [-0.4, 0.14], [-0.5, 1.0], 0.02); tube(q, '#e0352f', [-0.52, 1.0, 0], 0.03, 0.03, 0.46, FLAT); },
  wheelbarrow: (g) => { const q = at(g, [0.3, 0, 0]); wheel(q, 0.56, 0.2, 0.18); cone(q, '#2f9e6f', [0.02, 0.5, 0], 0.62, 0.5, [PI, PI / 4, 0], 0.75); for (const z of sides) { bar(at(q, [0, 0, z * 0.18]), PALE, [0.5, 0.22], [-0.86, 0.66], 0.026); bar(at(q, [0, 0, z * 0.18]), steel(), [-0.3, 0.44], [-0.32, 0.02], 0.022); } for (const x of [-0.2, 0.05, 0.28]) ball(q, '#6b4322', [x, 0.7, 0], [0.2, 0.09, 0.2]); },
  stroller: (g) => { const q = at(g, [0.4, 0, 0]); for (const x of [-0.3, 0.3]) for (const z of sides) wheel(at(q, [0, 0, z * 0.18]), x, 0.13, 0.11); ball(q, '#3f8fd8', [0, 0.55, 0], [0.42, 0.24, 0.25]); dome(q, '#2b6fb0', [0.14, 0.6, 0], [0.3, 0.36, 0.26]); for (const z of sides) { bar(at(q, [0, 0, z * 0.18]), steel(), [0.3, 0.13], [-0.62, 1.02], 0.02); bar(at(q, [0, 0, z * 0.18]), steel(), [-0.3, 0.13], [0.16, 0.5], 0.02); } tube(q, INK, [-0.63, 1.03, 0], 0.028, 0.028, 0.4, FLAT); },
  wagon: (g) => { const q = at(g, [0.3, 0, 0]); for (const x of [-0.36, 0.36]) for (const z of sides) wheel(at(q, [0, 0, z * 0.24]), x, 0.15, 0.13); box(q, '#d8252f', [0, 0.32, 0], [1.05, 0.06, 0.46]); for (const z of sides) box(q, '#d8252f', [0, 0.43, z * 0.22], [1.05, 0.2, 0.035]); for (const x of sides) box(q, '#d8252f', [x * 0.51, 0.43, 0], [0.035, 0.2, 0.46]); bar(q, INK, [0.52, 0.3], [0.95, 0.85], 0.022); box(q, INK, [0.96, 0.87, 0], [0.04, 0.04, 0.22]); },
} satisfies Record<string, Make>);

// ---------- on each foot (0,0,0 is the ground under the ankle; toes along +z) ----------
type Shoe = (g: G, s: number) => void;
const sole = (g: G, c: string, l = 0.2, w = 0.13, y = 0.07) => ball(g, c, [0, y, 0.07], [w, 0.075, l]);
const shaft = (g: G, c: string, h: number, r = 0.115) => tube(g, c, [0, h / 2 + 0.03, 0], r, r * 1.08, h);
const SHOES: Record<string, Shoe> = {
  plain: (g) => void sole(g, '#3a3036'),
  boots: (g, s) => { sole(g, '#8a4f24', 0.22); shaft(g, '#9c5c2c', 0.3); cone(g, '#8a4f24', [0, 0.07, 0.28], 0.08, 0.14, FLAT); cutout(g, 'star', '#ffd34d', [s * 0.03, 0.22, 0.13], 0.06); box(g, '#4a2812', [0, 0.02, -0.06], [0.12, 0.05, 0.08]); },
  rainboots: (g) => { sole(g, '#ffd12e', 0.21, 0.14); shaft(g, '#ffd12e', 0.3, 0.125); ring(g, '#e0a800', [0, 0.32, 0], 0.13, 0.025, FLAT); },
  hikingboots: (g) => { sole(g, '#7a5a35', 0.21, 0.14, 0.09); box(g, '#26221e', [0, 0.02, 0.07], [0.26, 0.045, 0.4]); shaft(g, '#7a5a35', 0.2, 0.12); for (const y of [0.14, 0.2]) box(g, '#e0352f', [0, y, 0.125], [0.14, 0.022, 0.03]); },
  kneeboots: (g) => { sole(g, '#1f1b22', 0.21); shaft(g, '#1f1b22', 0.4, 0.12); ring(g, '#4a4450', [0, 0.43, 0], 0.13, 0.022, FLAT); },
  sneakers: (g) => { sole(g, '#e0352f', 0.21, 0.14, 0.09); box(g, '#fff', [0, 0.03, 0.07], [0.27, 0.055, 0.42]); ball(g, '#fff', [0, 0.075, 0.24], [0.1, 0.055, 0.07]); for (const z of [0.08, 0.14]) box(g, '#fff', [0, 0.16, z], [0.13, 0.018, 0.022]); },
  heels: (g) => { ball(g, '#d61f5c', [0, 0.07, 0.17], [0.1, 0.05, 0.13]); ball(g, '#d61f5c', [0, 0.14, 0.02], [0.09, 0.05, 0.13], [0.5, 0, 0]); tube(g, '#d61f5c', [0, 0.07, -0.08], 0.014, 0.026, 0.14); },
  sandals: (g) => { box(g, '#8a5a30', [0, 0.02, 0.07], [0.23, 0.04, 0.42]); ball(g, '#e9b98f', [0, 0.07, 0.08], [0.095, 0.05, 0.18]); for (const z of [0.02, 0.16]) box(g, '#6b4322', [0, 0.115, z], [0.21, 0.025, 0.045]); ring(g, '#6b4322', [0, 0.15, -0.03], 0.09, 0.018, FLAT); },
  flipflops: (g) => { box(g, '#23b5d3', [0, 0.02, 0.07], [0.24, 0.04, 0.44]); ball(g, '#e9b98f', [0, 0.07, 0.08], [0.095, 0.05, 0.18]); for (const s of sides) box(g, '#ff5d8f', [s * 0.05, 0.115, 0.13], [0.025, 0.025, 0.19], [0, s * 0.45, 0]); },
  skates: (g) => { sole(g, '#fff', 0.19, 0.12, 0.17); shaft(g, '#fff', 0.34, 0.11); box(g, steel(), [0, 0.04, 0.07], [0.025, 0.08, 0.44]); for (const z of [-0.03, 0.17]) box(g, steel(), [0, 0.1, z], [0.05, 0.06, 0.04]); },
  rollers: (g) => { sole(g, '#ff7fb0', 0.19, 0.12, 0.2); shaft(g, '#ff7fb0', 0.36, 0.11); for (const x of sides) for (const z of [-0.05, 0.2]) tube(g, '#ffe066', [x * 0.09, 0.06, z], 0.06, 0.06, 0.05, [0, 0, PI / 2]); },
  flippers: (g, s) => { ball(g, '#1fa5a0', [0, 0.07, 0.03], [0.12, 0.07, 0.15]); box(g, '#1fa5a0', [s * 0.03, 0.035, 0.36], [0.32, 0.03, 0.46], [0, s * 0.12, 0]); for (const x of [-0.09, 0, 0.09]) box(g, '#17807c', [x + s * 0.03, 0.055, 0.36], [0.02, 0.02, 0.44], [0, s * 0.12, 0]); },
  clownshoes: (g) => { ball(g, '#e0352f', [0, 0.1, 0.24], [0.2, 0.13, 0.24]); ball(g, '#ffd12e', [0, 0.09, 0.02], [0.15, 0.1, 0.17]); ball(g, '#2b6fe0', [0, 0.2, 0.08], 0.05); },
  slippers: (g) => { ball(g, '#fbf4f7', [0, 0.1, 0.1], [0.16, 0.11, 0.22]); for (const s of sides) { ball(g, '#fbf4f7', [s * 0.06, 0.28, 0.12], [0.04, 0.13, 0.03], [0, 0, -s * 0.2]); ball(g, '#ffb3c4', [s * 0.06, 0.28, 0.14], [0.02, 0.09, 0.02], [0, 0, -s * 0.2]); ball(g, INK, [s * 0.05, 0.14, 0.29], 0.018); } ball(g, '#ff7fa0', [0, 0.11, 0.32], 0.025); },
};

const toes = (g: G, c: string) => { ball(g, c, [0, 0.07, 0.08], [0.1, 0.06, 0.17]); for (let i = 0; i < 4; i++) ball(g, c, [-0.06 + i * 0.04, 0.05, 0.25 - Math.abs(i - 1) * 0.012], 0.026); };
Object.assign(SHOES, {
  barefeet: (g) => { toes(g, '#e9b98f'); tube(g, '#e9b98f', [0, 0.16, 0], 0.075, 0.08, 0.16); },
  stripedsocks: (g) => { ball(g, '#fff', [0, 0.07, 0.08], [0.11, 0.07, 0.19]); ball(g, '#2f9e6f', [0, 0.07, 0.2], [0.095, 0.06, 0.08]); for (let i = 0; i < 4; i++) tube(g, i % 2 ? '#2f9e6f' : '#fff', [0, 0.14 + i * 0.07, 0], 0.1, 0.1, 0.07); },
  ballet: (g) => { ball(g, '#ff9dc0', [0, 0.06, 0.08], [0.1, 0.06, 0.19]); tube(g, '#f7d9bd', [0, 0.2, 0], 0.075, 0.08, 0.22); for (const r of [0.45, -0.45]) for (const y of [0.17, 0.26]) ring(g, '#ff9dc0', [0, y, 0], 0.085, 0.014, [PI / 2 + r, 0, 0]); },
  clogs: (g) => { ball(g, '#e0a45c', [0, 0.1, 0.08], [0.13, 0.1, 0.22]); cone(g, '#e0a45c', [0, 0.16, 0.31], 0.07, 0.16, [0.9, 0, 0]); ball(g, '#7a4a24', [0, 0.17, -0.02], [0.09, 0.04, 0.09]); cutout(g, 'heart', '#d8343a', [0, 0.2, 0.15], 0.05, [-1.0, 0, 0]); },
} satisfies Record<string, Shoe>);

export function buildSuspect(p: Person): Rig {
  const root = new T.Group(), body = new T.Group(), head = new T.Group(), tick: Tick[] = [], w = p.wear;
  root.add(body);
  body.add(head);
  // Trousers, shirt, arms.
  for (const s of sides) {
    tube(body, '#3c4256', [s * 0.15, 0.2, 0], 0.115, 0.14, 0.32);
    (SHOES[w.shoes] ?? SHOES.plain)(at(body, [s * 0.16, 0, 0]), s);
  }
  const shirt = p.pattern ? '#f7f5ee' : p.shirt;
  ball(body, shirt, [0, 0.62, 0], [0.38, 0.38, 0.32]);
  ball(body, '#3c4256', [0, 0.36, 0], [0.33, 0.14, 0.29]);
  if (p.pattern === 'striped') for (const [y, r] of [[0.46, 0.35], [0.6, 0.385], [0.74, 0.355], [0.86, 0.265]]) { const m = ring(body, '#22252b', [0, y, 0], r, 0.03, FLAT); m.scale.y *= 0.84; }
  if (p.pattern === 'star') cutout(body, 'star', '#a62354', [0, 0.64, 0.33], 0.15, [-0.08, 0, 0]);
  tube(body, p.skin, [0, 0.96, 0], 0.13, 0.12, 0.16);
  NECKS[w.neck]?.(at(body, [0, 0.62, 0]), p, tick);
  const arms = sides.map((s) => {
    const g = new T.Group();
    g.position.set(s * 0.33, 0.8, 0.02);
    ball(g, shirt, [0, -0.1, 0], [0.12, 0.18, 0.12]);
    if (p.pattern === 'striped') ring(g, '#22252b', [0, -0.14, 0], 0.112, 0.022, FLAT);
    ball(g, p.skin, [0, -0.3, 0], [0.09, 0.15, 0.09]);
    body.add(g);
    return g;
  });
  // Big things go in the right hand, snacks in the left. The hand hangs, so the thing is turned back upright.
  const hand = (arm: G, key: string | undefined, out: number, lean: number) => { if (key && HOLD[key]) HOLD[key](at(arm, [0, -0.42, 0.04], [lean, 0, out]), p, tick); };
  hand(arms[1], w.carry, -0.42, 0.25);
  hand(arms[0], w.snack, 0.42, 0.7);
  // Head: hair at the back and sides, with a fringe unless a hat covers it.
  ball(head, p.skin, [0, 0, 0], [0.47, 0.46, 0.46]);
  const hatted = !!w.hat && w.hat !== 'none' && !!HATS[w.hat], open = !hatted || OPEN.has(w.hat);
  // Under a hat the hair has to stay below the brim, or it pokes out through the crown.
  if (open) ball(head, p.hair, [0, 0.05, -0.1], [0.5, 0.47, 0.44]);
  else ball(head, p.hair, [0, -0.06, -0.1], [0.5, 0.36, 0.44]);
  if (open) { dome(head, p.hair, [0, 0.13, -0.02], [0.495, 0.38, 0.49]); if (!hatted) for (const s of sides) ball(head, p.hair, [s * 0.17, 0.3, 0.33], [0.22, 0.1, 0.12], [0.3, s * 0.4, -s * 0.35]); }
  for (const s of sides) ball(head, p.skin, [s * 0.47, -0.02, 0.02], [0.07, 0.1, 0.06]);
  if (w.face !== 'clown') ball(head, p.skin, [0, -0.05, 0.47], [0.06, 0.055, 0.06]);
  if (w.face !== 'beard') ring(head, '#7a3f2c', [0, -0.17, 0.43], 0.1, 0.018, [0.25, 0, PI], PI);
  if (hatted) HATS[w.hat](head, p, tick);
  (EYES[w.eyes] ?? both)(head, p, tick);
  FACES[w.face]?.(head, p, tick);
  if (PETS[w.pet]) PETS[w.pet](at(root, [w.ride ? -0.72 : 0.78, 0, 0.42], [0, w.ride ? 0.3 : -0.3, 0], 1.05), p, tick);
  if (RIDES[w.ride]) RIDES[w.ride](at(root, [0, 0, -0.62]), p, tick);
  const rig = poser({ root, body, head, arms, tick });
  return { root, pose: (t, mood) => { rig.pose(t, mood); if (mood === 'idle') { arms[1].rotation.z = 0.42; arms[0].rotation.z = -0.42; if (w.carry) arms[1].rotation.x = -0.35; if (w.snack) arms[0].rotation.x = -0.75; } } };
}
