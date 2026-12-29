// What every cosmetic in shared/cosmetics.ts looks like in 3D. Hats and faces are placed on the head (its centre is
// 0,0,0; it is about 0.57 in radius and faces +z), necks and backs on the body (feet at y = 0), effects around both.
// Hard-to-earn ones all move or glow.
import * as THREE from 'three';
import { ball, box, cone, cutout, dome, keep, mat, PI, put, ring, rod, tube, type Paint, type Tick, type V } from './character-shapes';

export interface Worn { head: THREE.Group; body: THREE.Group; aura: THREE.Group; tick: Tick[]; color: string }

const GOLD = () => mat('#ffc93c', { metal: true, glow: 0.12 });
const INK = '#22222c';
const FLAT: V = [PI / 2, 0, 0];
const sides = [-1, 1] as const;
const cap = (h: THREE.Object3D, c: Paint) => dome(h, c, [0, 0.24, -0.02], [0.585, 0.43, 0.585]);
const group = (to: THREE.Object3D, at: V, rot: V = [0, 0, 0]) => {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.set(...rot);
  to.add(g);
  return g;
};
/** Glasses arms: from the edge of the lens back over the ears. */
const temples = (h: THREE.Object3D, c: Paint) => { for (const s of sides) rod(h, c, [s * 0.37, 0.09, 0.6], [s * 0.595, 0.12, 0.06], 0.018); };
/** `n` things flying round the character, always turned to face front (they are flat). */
function orbit(w: Worn, n: number, r: number, y: number, speed: number, make: (g: THREE.Group, i: number) => void) {
  for (let i = 0; i < n; i++) {
    const g = group(w.aura, [0, 0, 0]);
    make(g, i);
    w.tick.push((t) => {
      const a = t * speed + (i / n) * PI * 2;
      g.position.set(Math.cos(a) * r, y + Math.sin(t * 2 + i * 2) * 0.12, Math.sin(a) * r);
      g.rotation.y = Math.sin(t * 1.7 + i * 2) * 0.55;
    });
  }
}

export const WEAR: Record<string, (w: Worn) => void> = {
  // ---------- free ----------
  beanie: (w) => {
    cap(w.head, w.color);
    ring(w.head, '#fff', [0, 0.28, -0.02], 0.55, 0.075, FLAT);
    ball(w.head, '#fff', [0, 0.72, -0.02], 0.12);
  },
  glasses: (w) => {
    for (const s of sides) {
      ring(w.head, INK, [s * 0.21, 0.08, 0.61], 0.16, 0.026);
    }
    temples(w.head, INK);
    box(w.head, INK, [0, 0.1, 0.62], [0.1, 0.03, 0.03]);
  },
  scarf: (w) => {
    ring(w.body, '#d8434e', [0, 0.86, 0.02], 0.3, 0.09, FLAT);
    for (let i = 0; i < 4; i++) box(w.body, i % 2 ? '#fff' : '#d8434e', [0.17, 0.74 - i * 0.1, 0.42], [0.15, 0.1, 0.06], [-0.05, 0, 0.1]);
  },
  balloon: (w) => {
    const g = group(w.body, [0.56, 0.5, -0.25]);
    ball(g, '#ff5d73', [0, 1.35, 0], [0.27, 0.33, 0.27]);
    cone(g, '#ff5d73', [0, 1, 0], 0.06, 0.08);
    tube(g, '#eee', [0, 0.5, 0], 0.012, 0.012, 0.95);
    w.tick.push((t) => (g.rotation.z = -0.1 + Math.sin(t * 1.3) * 0.08));
  },

  // ---------- easy ----------
  cap: (w) => {
    cap(w.head, '#e63946');
    ball(w.head, '#c42b38', [0, 0.27, 0.6], [0.37, 0.04, 0.3], [0.28, 0, 0]);
    ball(w.head, '#fff', [0, 0.67, -0.02], 0.05);
  },
  clownNose: (w) => void ball(w.head, mat('#ff2e3e', { glow: 0.25 }), [0, -0.05, 0.68], 0.15),
  partyHat: (w) => {
    cone(w.head, '#7b5cff', [0, 0.82, 0], 0.27, 0.66);
    for (let i = 0; i < 7; i++) {
      const y = i / 7, a = i * 2.2, r = 0.25 * (1 - y);
      ball(w.head, ['#ffd166', '#ef476f', '#06d6a0'][i % 3], [Math.cos(a) * r, 0.55 + y * 0.52, Math.sin(a) * r], 0.045);
    }
    ball(w.head, '#ffd166', [0, 1.17, 0], 0.1);
  },
  safari: (w) => {
    tube(w.head, '#c9a86a', [0, 0.27, 0], 0.82, 0.78, 0.05);
    cap(w.head, '#d9bb80');
    ring(w.head, '#7a5530', [0, 0.33, 0], 0.565, 0.04, FLAT);
  },
  starGlasses: (w) => {
    for (const s of sides) {
      cutout(w.head, 'star', mat('#ffcc2e', { glow: 0.2 }), [s * 0.22, 0.08, 0.61], 0.23);
      ball(w.head, '#4b2a6b', [s * 0.22, 0.08, 0.64], [0.1, 0.1, 0.02]);
    }
    box(w.head, '#ffcc2e', [0, 0.09, 0.61], [0.12, 0.04, 0.04]);
    temples(w.head, '#ffcc2e');
  },
  beret: (w) => {
    ball(w.head, '#b3203a', [0.1, 0.48, 0], [0.58, 0.17, 0.56], [0, 0, -0.2]);
    tube(w.head, '#b3203a', [0.14, 0.67, 0], 0.025, 0.025, 0.12);
  },
  moustache: (w) => {
    for (const s of sides) {
      ball(w.head, '#3a2416', [s * 0.12, -0.19, 0.64], [0.15, 0.065, 0.05], [0, 0, -s * 0.2]);
      ring(w.head, '#3a2416', [s * 0.3, -0.14, 0.57], 0.075, 0.028, [0, s * 0.4, s > 0 ? -2.2 : -1.2], PI * 1.4);
    }
  },
  bowTie: (w) => {
    for (const s of sides) cone(w.body, '#e63946', [s * 0.12, 0.8, 0.42], 0.12, 0.2, [0, 0, (s * PI) / 2], 0.4);
    ball(w.body, '#a8202c', [0, 0.8, 0.44], 0.055);
  },
  hardHat: (w) => {
    cap(w.head, '#ffb703');
    tube(w.head, '#ffb703', [0, 0.29, 0.06], 0.68, 0.65, 0.045);
    box(w.head, '#ffd45e', [0, 0.6, -0.02], [0.12, 0.14, 0.72]);
  },
  sword: (w) => {
    const g = group(w.body, [0, 0.72, -0.5], [0, 0, 0.85]);
    g.scale.setScalar(1.35);
    box(g, '#a9b0b3', [0, -0.15, 0], [0.13, 1.1, 0.035]);
    box(g, '#a8653a', [0.02, -0.4, 0.005], [0.08, 0.2, 0.04]);
    box(g, '#7a4b22', [0, 0.43, 0], [0.42, 0.07, 0.09]);
    tube(g, '#4b2d14', [0, 0.6, 0], 0.045, 0.045, 0.28);
    ball(g, '#c79a3a', [0, 0.77, 0], 0.07);
  },
  cape: (w) => {
    const m = put(w.body, keep('cape', () => new THREE.CylinderGeometry(0.34, 0.78, 1, 20, 1, true, PI / 2 + 0.1, PI - 0.2)), '#b3122f', [0, 0.46, -0.08], [1, 0.86, 1]);
    ring(w.body, '#fff4dc', [0, 0.87, 0], 0.32, 0.08, FLAT);
    w.tick.push((t) => (m.rotation.x = 0.1 + Math.sin(t * 2) * 0.05));
  },
  headphones: (w) => {
    ring(w.head, INK, [0, 0.06, 0], 0.62, 0.045, [0, 0, 0], PI);
    for (const s of sides) {
      tube(w.head, '#ff3d81', [s * 0.6, 0.02, 0], 0.19, 0.17, 0.14, [0, 0, PI / 2]);
      tube(w.head, INK, [s * 0.68, 0.02, 0], 0.13, 0.13, 0.05, [0, 0, PI / 2]);
    }
  },
  propeller: (w) => {
    cap(w.head, '#3a86ff');
    ball(w.head, '#ffbe0b', [0, 0.27, 0.58], [0.34, 0.04, 0.27], [0.28, 0, 0]);
    tube(w.head, '#ddd', [0, 0.73, 0], 0.025, 0.025, 0.18);
    const p = group(w.head, [0, 0.83, 0]);
    for (const s of sides) ball(p, s > 0 ? '#ff006e' : '#ffbe0b', [s * 0.2, 0, 0], [0.2, 0.025, 0.08]);
    w.tick.push((t) => (p.rotation.y = t * 9));
  },
  boa: (w) => {
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * PI * 2;
      ball(w.body, i % 2 ? '#ff5fb7' : '#ff8fd0', [Math.cos(a) * 0.38, 0.84 + (i % 3) * 0.02, Math.sin(a) * 0.42], 0.11 + (i % 2) * 0.02);
    }
    for (const s of sides) for (let i = 0; i < 5; i++) ball(w.body, i % 2 ? '#ff5fb7' : '#ff8fd0', [s * (0.2 + i * 0.015), 0.74 - i * 0.11, 0.46 - i * 0.005], 0.1);
  },
  nameTag: (w) => {
    const g = group(w.body, [0.02, 0.58, 0.46], [-0.1, 0, 0.06]);
    box(g, '#e63946', [0, 0, 0], [0.5, 0.32, 0.03]);
    box(g, '#fff', [0, -0.04, 0.01], [0.46, 0.18, 0.03]);
    box(g, '#fff', [0, 0.105, 0.015], [0.24, 0.035, 0.015]);
    // Whatever is written there, nobody else can read it.
    for (let i = 0; i < 5; i++) rod(g, INK, [-0.16 + i * 0.065, i % 2 ? -0.08 : 0, 0.03], [-0.095 + i * 0.065, i % 2 ? 0 : -0.08, 0.03], 0.012);
  },
  knightHelm: (w) => {
    const steel = mat('#b9c3d0', { metal: true, glow: 0.08 });
    dome(w.head, steel, [0, 0.12, -0.02], [0.63, 0.6, 0.63]);
    ring(w.head, '#8a95a5', [0, 0.17, -0.02], 0.615, 0.045, FLAT);
    // The visor, pushed up so the face still shows.
    ball(w.head, steel, [0, 0.42, 0.42], [0.45, 0.14, 0.26], [-0.5, 0, 0]);
    for (const x of [-2, -1, 0, 1, 2]) box(w.head, INK, [x * 0.1, 0.46, 0.65], [0.05, 0.03, 0.05], [-0.5, 0, 0]);
    for (let i = 0; i < 6; i++) ball(w.head, i % 2 ? '#d8262e' : '#f04a50', [0, 0.78 + Math.sin((i / 5) * PI) * 0.14, 0.2 - i * 0.14], [0.08, 0.15, 0.12], [-i * 0.3, 0, 0]);
  },

  // ---------- takes some doing ----------
  thirdEye: (w) => {
    const g = group(w.head, [0, 0.36, 0.5], [-0.55, 0, 0]);
    ball(g, mat('#b388ff', { glow: 0.5 }), [0, 0, -0.03], [0.2, 0.135, 0.05]);
    ball(g, '#fff', [0, 0, 0], [0.16, 0.1, 0.05]);
    const p = group(g, [0, 0, 0.045]);
    ball(p, mat('#8a2be2', { glow: 0.6 }), [0, 0, 0], [0.07, 0.075, 0.02]);
    ball(p, INK, [0, 0, 0.015], [0.03, 0.055, 0.015]);
    const lid = ball(g, '#7a4fc9', [0, 0, 0.012], [0.17, 0.11, 0.065]);
    w.tick.push((t) => {
      p.position.x = Math.sin(t * 0.9) * 0.05;
      lid.visible = t % 3.4 > 3.25;
    });
  },
  speech: (w) => {
    const g = group(w.aura, [0.78, 2.05, 0]);
    ball(g, '#fff', [0, 0, 0], [0.36, 0.24, 0.07]);
    cone(g, '#fff', [-0.2, -0.25, 0], 0.08, 0.24, [0, 0, 2.5], 0.6);
    const dots = [-1, 0, 1].map((i) => ball(g, INK, [i * 0.15, 0, 0.07], 0.045));
    w.tick.push((t) => {
      dots.forEach((d, i) => (d.position.y = Math.max(0, Math.sin(t * 4 - i * 0.8)) * 0.07));
      g.position.y = 2.05 + Math.sin(t * 1.5) * 0.04;
    });
  },
  arrow: (w) => {
    const g = group(w.head, [0, 0.36, 0], [0, 0, 0.12]);
    for (const s of sides) rod(g, '#a8703c', [s * 0.4, 0, 0], [s * 0.95, 0, 0], 0.03);
    cone(g, mat('#aeb8c4', { metal: true }), [1.02, 0, 0], 0.1, 0.22, [0, 0, -PI / 2]);
    for (let i = 0; i < 3; i++) for (const k of sides) box(g, i === 1 ? '#fff' : '#e63946', [-0.74 - i * 0.09, k * 0.07, 0], [0.08, 0.14, 0.02], [0, 0, k * 0.5]);
  },
  heartGlasses: (w) => {
    for (const s of sides) {
      cutout(w.head, 'heart', mat('#ff3d7f', { glow: 0.25 }), [s * 0.23, 0.08, 0.6], 0.2);
      cutout(w.head, 'heart', '#7a1239', [s * 0.23, 0.085, 0.625], 0.135);
    }
    box(w.head, '#ff3d7f', [0, 0.1, 0.61], [0.1, 0.04, 0.04]);
    temples(w.head, '#ff3d7f');
  },
  lifeRing: (w) => {
    const g = group(w.body, [0, 0.6, 0.02], [0.08, 0, 0]);
    for (let i = 0; i < 8; i++) ring(g, i % 2 ? '#fff' : '#f2542d', [0, 0, 0], 0.56, 0.13, [PI / 2, 0, (i * PI) / 4 + PI / 8], PI / 4);
  },
  shoppingBag: (w) => {
    ([[-0.62, '#ff5d8f', 0.5], [0.62, '#2ec4b6', 0.42]] as const).forEach(([x, c, h], i) => {
      const g = group(w.body, [x, 0.3, -0.12], [0, i ? -0.25 : 0.25, 0]);
      box(g, c, [0, 0, 0], [0.4, h, 0.22]);
      for (const z of sides) ring(g, '#fff', [0, h / 2, z * 0.08], 0.1, 0.016, [0, 0, 0], PI);
      if (i) cutout(g, 'star', '#fff', [0, 0, 0.12], 0.11);
      else cutout(g, 'heart', '#fff', [0, 0, 0.12], 0.1);
      // Tissue paper, or something nobody needed.
      for (const k of sides) cone(g, i ? '#ffe066' : '#d9f3ff', [k * 0.09, h / 2 + 0.04, 0], 0.08, 0.16, [0, 0, -k * 0.3]);
      w.tick.push((t) => (g.rotation.z = Math.sin(t * 2 + i * 2) * 0.05));
    });
  },
  nightcap: (w) => {
    cap(w.head, '#5b6fd6');
    ring(w.head, '#fff', [0, 0.29, -0.02], 0.55, 0.08, FLAT);
    const g = group(w.head, [0.1, 0.6, 0]);
    for (let i = 0; i < 7; i++) ball(g, i % 2 ? '#fff' : '#5b6fd6', [i * 0.1, 0.1 + Math.sin(i * 0.52) * 0.2 - i * i * 0.01, 0], 0.27 - i * 0.025);
    ball(g, '#fff', [0.66, -0.36, 0], 0.13);
    w.tick.push((t) => (g.rotation.z = Math.sin(t * 1.6) * 0.05));
  },
  backpack: (w) => {
    box(w.body, '#2a9d8f', [0, 0.6, -0.48], [0.92, 0.72, 0.28]);
    box(w.body, '#21867a', [0, 0.45, -0.66], [0.4, 0.26, 0.1]);
    tube(w.body, '#e9c46a', [0, 1.03, -0.48], 0.14, 0.14, 1.15, [0, 0, PI / 2]);
    for (const s of sides) ring(w.body, '#1b5e56', [s * 0.24, 0.62, 0], 0.4, 0.04, [0, PI / 2, 0]);
  },
  medal: (w) => {
    for (const s of sides) box(w.body, s > 0 ? '#3a6fd8' : '#e63946', [s * 0.1, 0.72, 0.42], [0.08, 0.32, 0.03], [-0.1, 0, -s * 0.5]);
    tube(w.body, GOLD(), [0, 0.52, 0.47], 0.15, 0.15, 0.04, FLAT);
    cutout(w.body, 'star', '#fff3c4', [0, 0.52, 0.5], 0.09);
  },
  lei: (w) => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2;
      ball(w.body, ['#ff5fa2', '#ffd166', '#ff8c42', '#fff'][i % 4], [Math.cos(a) * 0.37, 0.8 - Math.sin(a) * 0.1, Math.sin(a) * 0.4], 0.09);
    }
  },
  deerstalker: (w) => {
    cap(w.head, '#9a7a4e');
    for (const z of sides) ball(w.head, '#80643c', [0, 0.3, z * 0.56], [0.28, 0.035, 0.24]);
    for (const s of sides) ball(w.head, '#80643c', [s * 0.42, 0.5, 0], [0.12, 0.24, 0.2], [0, 0, s * 0.5]);
    ball(w.head, '#5f4826', [0, 0.69, 0], 0.07);
  },
  gradCap: (w) => {
    cap(w.head, '#23233a');
    box(w.head, '#2c2c48', [0, 0.67, 0], [0.95, 0.05, 0.95], [0.08, PI / 4, 0.03]);
    tube(w.head, '#ffd166', [0.4, 0.52, 0.34], 0.022, 0.022, 0.3);
    ball(w.head, '#ffd166', [0.4, 0.36, 0.34], [0.05, 0.09, 0.05]);
  },
  ninjaMask: (w) => {
    ball(w.head, '#2a2c42', [0, -0.22, 0.03], [0.6, 0.37, 0.61]);
    ring(w.head, '#2a2c42', [0, 0.32, 0], 0.55, 0.075, FLAT);
    for (const s of sides) box(w.head, '#e63946', [s * 0.14 + 0.45, 0.24, -0.4], [0.09, 0.42, 0.03], [0.2, 0, -0.6 + s * 0.35]);
  },
  pencil: (w) => {
    const g = group(w.body, [0, 0.8, -0.5], [0, 0, -0.8]);
    g.scale.setScalar(1.25);
    tube(g, '#ffc53a', [0, 0, 0], 0.11, 0.11, 1.15);
    tube(g, '#c9ccd1', [0, 0.62, 0], 0.115, 0.115, 0.12);
    tube(g, '#ff8fa3', [0, 0.74, 0], 0.11, 0.11, 0.14);
    cone(g, '#f3d9b0', [0, -0.69, 0], 0.11, 0.24, [PI, 0, 0]);
    cone(g, '#2b2b35', [0, -0.78, 0], 0.045, 0.09, [PI, 0, 0]);
  },
  monocle: (w) => {
    ring(w.head, GOLD(), [0.21, 0.08, 0.62], 0.18, 0.032);
    ball(w.head, mat('#d7f0ff', { alpha: 0.35 }), [0.21, 0.08, 0.62], [0.17, 0.17, 0.03]);
    for (let i = 0; i < 6; i++) ball(w.head, GOLD(), [0.39 + i * 0.022, -0.02 - i * 0.075, 0.52 - i * 0.03], 0.024);
  },
  goldChain: (w) => {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * PI * 2;
      ring(w.body, GOLD(), [Math.cos(a) * 0.38, 0.78 - Math.max(0, Math.sin(a)) * 0.16, Math.sin(a) * 0.43], 0.065, 0.026, [i % 2 ? 0 : 1.3, -a, 0]);
    }
  },
  fedora: (w) => {
    tube(w.head, '#4a4e63', [0, 0.36, 0.02], 0.78, 0.78, 0.045, [0.08, 0, 0]);
    tube(w.head, '#4a4e63', [0, 0.57, 0], 0.51, 0.41, 0.4);
    ring(w.head, '#15161f', [0, 0.43, 0], 0.5, 0.05, FLAT);
  },
  bubblePipe: (w) => {
    rod(w.head, '#3b2110', [0.07, -0.22, 0.54], [0.4, -0.27, 0.74], 0.032);
    tube(w.head, '#7a4824', [0.42, -0.2, 0.75], 0.08, 0.1, 0.2);
    tube(w.head, '#3b2110', [0.42, -0.095, 0.75], 0.085, 0.085, 0.01);
    for (let i = 0; i < 3; i++) {
      const b = ball(w.head, mat('#c9f0ff', { alpha: 0.55, glow: 0.2 }), [0, 0, 0], 0.06);
      w.tick.push((t) => {
        const p = (t * 0.45 + i / 3) % 1;
        b.position.set(0.42 + Math.sin(p * 7 + i) * 0.07, -0.05 + p * 0.8, 0.75);
        b.scale.setScalar(0.03 + p * 0.07);
      });
    }
  },
  halo: (w) => {
    const r = ring(w.head, mat('#ffe37a', { glow: 0.9 }), [0, 0.84, 0], 0.36, 0.05, FLAT);
    w.tick.push((t) => (r.position.y = 0.84 + Math.sin(t * 2) * 0.04));
  },
  tape: (w) => {
    for (const s of sides) box(w.head, '#a3acb8', [0, -0.18, 0.63], [0.4, 0.09, 0.03], [0.15, 0, s * 0.45]);
  },
  groucho: (w) => {
    WEAR.glasses(w);
    ball(w.head, '#f0b48c', [0, -0.05, 0.68], [0.1, 0.13, 0.14]);
    for (const s of sides) {
      ball(w.head, INK, [s * 0.11, -0.21, 0.64], [0.13, 0.065, 0.06], [0, 0, -s * 0.25]);
      ball(w.head, INK, [s * 0.21, 0.3, 0.55], [0.14, 0.05, 0.05], [0, 0, -s * 0.2]);
    }
  },
  judgeWig: (w) => {
    cap(w.head, '#eeeae0');
    for (const s of sides) for (let i = 0; i < 4; i++) tube(w.head, i % 2 ? '#d8d2c2' : '#f4f1e8', [s * 0.58, 0.24 - i * 0.18, -0.02], 0.1, 0.1, 0.34, FLAT);
    for (let i = -2; i <= 2; i++) ball(w.head, '#f4f1e8', [i * 0.17, 0.42 - Math.abs(i) * 0.03, 0.4 - Math.abs(i) * 0.05], 0.11);
  },
  quillCap: (w) => {
    ball(w.head, '#3f7d4f', [0, 0.42, 0], [0.62, 0.18, 0.62]);
    cone(w.head, '#4d9460', [0, 0.62, -0.05], 0.4, 0.42, [-0.35, 0, 0]);
    ball(w.head, '#fdf6e3', [0.44, 0.76, 0], [0.09, 0.4, 0.03], [0, 0, -0.35]);
    tube(w.head, '#c9b98a', [0.38, 0.6, 0.02], 0.018, 0.012, 0.6, [0, 0, -0.35]);
  },
  cardRuff: (w) => {
    for (let i = 0; i < 12; i++) {
      const g = group(w.body, [0, 0, 0], [0, (i / 12) * PI * 2, 0]);
      box(g, '#fff', [0, 0.86, 0.44], [0.22, 0.3, 0.012], [-0.95, 0, 0.12]);
      cutout(g, 'heart', i % 2 ? '#e63946' : INK, [0, 0.87, 0.455], 0.055, [-0.95, 0, 0.12]);
    }
  },
  windupKey: (w) => {
    const g = group(w.body, [0.16, 0.86, -0.3], [0.35, -1.0, 0]);
    const k = group(g, [0, 0, 0]);
    tube(k, GOLD(), [0, 0, -0.3], 0.06, 0.06, 0.6, FLAT);
    for (const s of sides) ring(k, GOLD(), [s * 0.2, 0, -0.66], 0.17, 0.06);
    w.tick.push((t) => (k.rotation.z = t * 1.6));
  },
  potatoHat: (w) => {
    ball(w.head, '#c08a4b', [0, 0.74, 0], [0.34, 0.26, 0.28], [0, 0, 0.15]);
    for (const [x, y] of [[-0.12, 0.8], [0.14, 0.7], [0.02, 0.88]]) ball(w.head, '#8b5e2d', [x, y, 0.24], 0.03);
    tube(w.head, '#444', [0.1, 1.02, 0], 0.02, 0.02, 0.14, [0, 0, -0.3]);
    const f = ball(w.head, mat('#ffb52e', { glow: 1.2 }), [0.13, 1.12, 0], 0.07);
    w.tick.push((t) => f.scale.setScalar(0.06 + Math.abs(Math.sin(t * 11)) * 0.035));
  },
  goggles: (w) => {
    ring(w.head, '#6b4226', [0, 0.1, 0], 0.575, 0.05, FLAT);
    for (const s of sides) {
      tube(w.head, '#b98a3c', [s * 0.21, 0.09, 0.58], 0.185, 0.185, 0.1, FLAT);
      tube(w.head, mat('#7fd8ff', { metal: true, glow: 0.3 }), [s * 0.21, 0.09, 0.63], 0.135, 0.135, 0.04, FLAT);
    }
  },
  dice: (w) => {
    const g = group(w.head, [0, 0.83, 0], [0.2, 0.6, 0.12]);
    box(g, '#fff', [0, 0, 0], [0.5, 0.5, 0.5]);
    const dot = (x: number, y: number, z: number) => ball(g, '#d8262e', [x, y, z], 0.05);
    for (const s of sides) for (const k of [-1, 0, 1]) dot(s * 0.13, k * 0.15, 0.25);
    for (const k of [-0.13, 0, 0.13]) {
      dot(0.25, k, k);
      dot(-0.25, k, k);
      dot(k, 0.25, k);
    }
  },
  wizardHat: (w) => {
    tube(w.head, '#3c2a83', [0, 0.37, 0], 0.82, 0.8, 0.04);
    cone(w.head, '#4b36a3', [0, 0.85, -0.04], 0.49, 0.95, [-0.12, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const y = i / 6, a = i * 2.1, r = 0.46 * (1 - y);
      cutout(w.head, 'star', mat('#ffe066', { glow: 0.6 }), [Math.sin(a) * r, 0.5 + y * 0.7, Math.cos(a) * r - 0.02], 0.08, [0, a, 0]);
    }
  },
  hearts: (w) => orbit(w, 5, 0.85, 1.15, 0.9, (g, i) => cutout(g, 'heart', mat(i % 2 ? '#ff5d8f' : '#ff8fab', { glow: 0.4 }), [0, 0, 0], 0.13, undefined, 0.6)),
  broom: (w) => {
    const g = group(w.body, [0, 0.8, -0.5], [0, 0, 0.8]);
    g.scale.setScalar(1.3);
    tube(g, '#8a5a30', [0, 0.1, 0], 0.045, 0.045, 1.4);
    cone(g, '#dcae52', [0, -0.68, 0], 0.22, 0.5);
    ring(g, '#b3203a', [0, -0.48, 0], 0.09, 0.035, FLAT);
  },
  compass: (w) => {
    ring(w.body, '#7a4824', [0, 0.86, 0.02], 0.31, 0.03, FLAT);
    const g = group(w.body, [0, 0.62, 0.47], [-0.12, 0, 0]);
    tube(g, GOLD(), [0, 0, 0], 0.16, 0.16, 0.06, FLAT);
    tube(g, '#fff6d9', [0, 0, 0.03], 0.13, 0.13, 0.02, FLAT);
    const n = group(g, [0, 0, 0.055]);
    cone(n, '#d8434e', [0, 0.05, 0], 0.03, 0.1);
    cone(n, INK, [0, -0.05, 0], 0.03, 0.1, [PI, 0, 0]);
    w.tick.push((t) => (n.rotation.z = Math.sin(t * 1.4) * 0.5 + Math.sin(t * 5) * 0.12));
  },
  twoFace: (w) => {
    for (const s of sides) {
      const c = s < 0 ? '#f7f0dc' : '#432d58';
      ball(w.head, c, [s * 0.21, 0.09, 0.53], [0.22, 0.15, 0.1], [0, s * 0.35, s * 0.18]);
      ball(w.head, s < 0 ? INK : '#ffd84d', [s * 0.22, 0.09, 0.63], [0.075, 0.05, 0.02], [0, s * 0.35, s * 0.18]);
    }
    ball(w.head, GOLD(), [0, 0.12, 0.62], 0.05);
  },
  giftHat: (w) => {
    box(w.head, '#ef476f', [0, 0.69, 0], [0.6, 0.5, 0.6]);
    box(w.head, '#ffd166', [0, 0.69, 0], [0.13, 0.51, 0.615]);
    box(w.head, '#ffd166', [0, 0.69, 0], [0.615, 0.51, 0.13]);
    for (const s of sides) ring(w.head, '#ffd166', [s * 0.13, 1.02, 0], 0.11, 0.04, [0, 0, s * 0.5]);
  },

  // ---------- hard: these all move or glow ----------
  discoBall: (w) => {
    const g = group(w.aura, [0, 2.4, 0]);
    const m = new THREE.MeshStandardMaterial({ color: '#dfe7ff', metalness: 0.6, roughness: 0.2, flatShading: true, emissiveIntensity: 0.35 });
    put(g, keep('disco', () => new THREE.IcosahedronGeometry(1, 2)), m, [0, 0, 0], 0.27);
    w.tick.push((t) => {
      g.rotation.y = t * 1.6;
      m.emissive.setHSL((t * 0.15) % 1, 0.9, 0.5);
    });
    orbit(w, 6, 0.8, 1.5, 1.6, (o, i) => ball(o, mat(['#ff5d8f', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff', '#ff9f1c'][i], { glow: 1 }), [0, 0, 0], 0.06));
  },
  flameHair: (w) => {
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, r = i ? 0.13 + (i % 4) * 0.1 : 0, h = 0.78 - r * 1.1;
      const m = cone(w.head, mat(['#ff4d1c', '#ff8a1f', '#ffc93c'][i % 3], { glow: 0.85 }), [Math.cos(a) * r, 0.38 + h / 2, Math.sin(a) * r - 0.04], 0.16, h);
      w.tick.push((t) => {
        m.scale.y = h * (0.85 + Math.sin(t * 9 + i * 1.7) * 0.2);
        m.rotation.z = Math.sin(t * 6 + i) * 0.12;
      });
    }
  },
  stars: (w) => orbit(w, 6, 0.95, 1, 1.8, (g) => cutout(g, 'star', mat('#ffd84d', { glow: 0.8 }), [0, 0, 0], 0.15, undefined, 0.5)),
  ufo: (w) => {
    const g = group(w.aura, [0, 0, 0]);
    ball(g, mat('#aab4c8', { metal: true, glow: 0.1 }), [0, 0, 0], [0.36, 0.09, 0.36]);
    ball(g, '#5fc95f', [0, 0.12, 0], 0.08);
    ball(g, mat('#8ff7d2', { glow: 0.3, alpha: 0.5 }), [0, 0.08, 0], [0.17, 0.17, 0.17]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      const l = ball(g, mat('#ffe066', { glow: 1 }), [Math.cos(a) * 0.31, -0.03, Math.sin(a) * 0.31], 0.035);
      w.tick.push((t) => l.scale.setScalar(Math.floor(t * 6) % 8 === i ? 0.06 : 0.032));
    }
    cone(g, mat('#b9ffe6', { alpha: 0.22, glow: 0.6 }), [0, -0.36, 0], 0.3, 0.62);
    w.tick.push((t) => g.position.set(0.74 + Math.sin(t * 0.9) * 0.12, 2.2 + Math.sin(t * 2.1) * 0.08, -0.1));
  },
  rainbow: (w) => {
    ['#ff4d6d', '#ff9f1c', '#ffe066', '#3ddc84', '#4cc9f0', '#b388ff'].forEach((c, i) => {
      const r = ring(w.aura, mat(c, { glow: 0.7 }), [0, 0.95, 0], 1 - i * 0.05, 0.026);
      w.tick.push((t) => r.rotation.set(PI / 2 + Math.sin(t * 0.9 + i * 0.16) * 0.55, Math.cos(t * 0.9 + i * 0.16) * 0.45, 0));
    });
  },
  fog: (w) => {
    const g = group(w.aura, [0, 2.32, 0]);
    for (const [x, y, r] of [[0, 0.04, 0.26], [-0.27, -0.03, 0.19], [0.28, -0.02, 0.2], [0.1, 0.12, 0.18]]) ball(g, '#8f9bb0', [x, y, 0], [r, r * 0.8, r]);
    for (let i = 0; i < 8; i++) {
      const d = ball(w.aura, mat('#7cc6ff', { glow: 0.3 }), [0, 0, 0], [0.022, 0.07, 0.022]);
      w.tick.push((t) => {
        const p = (t * 1.3 + i / 8) % 1;
        d.position.set(-0.36 + ((i * 3) % 8) * 0.1, 2.2 - p * 0.75, 0.34 * Math.sin(i * 2));
      });
    }
    const b = cutout(g, 'bolt', mat('#ffe066', { glow: 1.2 }), [0.05, -0.34, 0.1], 0.17);
    w.tick.push((t) => (b.visible = t % 2.2 < 0.22));
  },
  frame: (w) => {
    const g = group(w.body, [0, 1.12, -0.5]);
    for (const s of sides) {
      box(g, GOLD(), [s * 0.82, 0, 0], [0.16, 2, 0.12]);
      box(g, GOLD(), [0, s * 0.96, 0], [1.8, 0.16, 0.12]);
      for (const k of sides) ball(g, GOLD(), [s * 0.82, k * 0.96, 0], 0.16);
    }
    box(g, '#7fa8a0', [0, 0, -0.03], [1.56, 1.84, 0.02]);
    for (let i = 0; i < 4; i++) {
      const m = cutout(g, 'star', mat('#fffbe0', { glow: 1.2 }), [i % 2 ? 0.82 : -0.82, i < 2 ? 0.96 : -0.96, 0.18], 0.1);
      w.tick.push((t) => {
        m.scale.setScalar(Math.max(0.001, Math.sin(t * 2.2 + i * 1.6)) * 0.18);
        m.rotation.z = t;
      });
    }
  },
  ghost: (w) => {
    const g = group(w.aura, [0, 0, 0]);
    const m = mat('#eef3ff', { glow: 0.3 });
    ball(g, m, [0, 0.1, 0], [0.2, 0.23, 0.2]);
    tube(g, m, [0, -0.05, 0], 0.22, 0.2, 0.26);
    for (const x of [-1, 0, 1]) cone(g, m, [x * 0.13, -0.24, 0], 0.08, 0.14, [PI, 0, 0]);
    for (const s of sides) ball(g, INK, [s * 0.07, 0.12, 0.19], [0.035, 0.05, 0.03]);
    ball(g, INK, [0, 0.01, 0.21], [0.03, 0.04, 0.02]);
    w.tick.push((t) => {
      g.position.set(-0.82 + Math.sin(t * 0.8) * 0.12, 1.55 + Math.sin(t * 1.7) * 0.14, 0.05);
      g.rotation.y = 0.4 + Math.sin(t * 0.8) * 0.3;
    });
  },
  siren: (w) => {
    tube(w.head, '#2a2d3a', [0, 0.54, 0], 0.28, 0.26, 0.12);
    const m = new THREE.MeshStandardMaterial({ color: '#ff2e3e', emissive: '#ff2e3e', emissiveIntensity: 0.9 });
    put(w.head, keep('dome', () => new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, 0, PI / 2)), m, [0, 0.59, 0], [0.22, 0.34, 0.22]);
    const beam = group(w.head, [0, 0.74, 0]);
    for (const s of sides) cone(beam, mat('#ffd9dc', { alpha: 0.3, glow: 0.8 }), [s * 0.5, 0, 0], 0.17, 0.7, [0, 0, (s * PI) / 2]);
    w.tick.push((t) => {
      beam.rotation.y = t * 5;
      m.color.set(Math.floor(t * 3) % 2 ? '#2e6bff' : '#ff2e3e');
      m.emissive.copy(m.color);
    });
  },
  camera: (w) => {
    ring(w.body, INK, [0, 0.84, 0.02], 0.32, 0.03, FLAT);
    const g = group(w.body, [0, 0.58, 0.5], [-0.1, 0, 0]);
    box(g, '#2b2d3a', [0, 0, 0], [0.46, 0.28, 0.16]);
    box(g, '#c9ced8', [0, 0.1, 0.005], [0.47, 0.08, 0.17]);
    box(g, '#2b2d3a', [0, 0.18, 0], [0.18, 0.1, 0.14]);
    tube(g, '#15161f', [0, -0.03, 0.12], 0.12, 0.11, 0.12, FLAT);
    ball(g, mat('#6fb7ff', { glow: 0.4 }), [0, -0.03, 0.18], [0.08, 0.08, 0.03]);
    const bulb = ball(g, mat('#fffbe0', { glow: 0.5 }), [0, 0.18, 0.09], [0.07, 0.035, 0.02]);
    const flash = cutout(g, 'star', mat('#fffde8', { glow: 1.6 }), [0, 0.18, 0.16], 0.3, undefined, 0.05);
    w.tick.push((t) => {
      const p = t % 2.4;
      flash.visible = p > 0.5 && p < 0.72;
      flash.scale.setScalar(0.32 - Math.abs(p - 0.61) * 1.6);
      bulb.scale.x = flash.visible ? 0.09 : 0.07;
    });
  },
  raven: (w) => {
    const g = group(w.aura, [0, 0, 0]), black = mat('#2a2b3d', { glow: 0.12 });
    ball(g, black, [0, 0, 0], [0.13, 0.13, 0.24]);
    ball(g, black, [0, 0.13, 0.2], 0.12);
    cone(g, '#8b8f9c', [0, 0.11, 0.36], 0.045, 0.16, FLAT);
    for (const s of sides) ball(g, mat('#ff2e4d', { glow: 1.3 }), [s * 0.085, 0.16, 0.27], 0.028);
    cone(g, black, [0, 0, -0.28], 0.1, 0.24, FLAT, 0.4);
    const wings = sides.map((s) => {
      const wing = group(g, [s * 0.08, 0.05, 0]);
      for (let i = 0; i < 3; i++) ball(wing, i ? '#3a3c55' : black, [s * (0.2 + i * 0.03), 0, 0.04 - i * 0.09], [0.24 - i * 0.03, 0.02, 0.075], [0, s * i * 0.25, 0]);
      return wing;
    });
    w.tick.push((t) => {
      wings.forEach((x, i) => (x.rotation.z = sides[i] * (0.25 + Math.sin(t * 10) * 0.6)));
      g.position.set(-0.78 + Math.sin(t * 0.9) * 0.14, 1.95 + Math.sin(t * 1.8) * 0.1, 0.05);
      g.rotation.y = 0.45 + Math.sin(t * 0.9) * 0.35;
    });
  },
  jetpack: (w) => {
    box(w.body, '#3a3f4d', [0, 0.6, -0.46], [0.6, 0.3, 0.1]);
    for (const s of sides) {
      tube(w.body, mat('#c4ccd8', { metal: true, glow: 0.1 }), [s * 0.44, 0.6, -0.54], 0.2, 0.2, 0.66);
      ball(w.body, '#e63946', [s * 0.44, 0.93, -0.54], [0.2, 0.22, 0.2]);
      tube(w.body, '#3a3f4d', [s * 0.44, 0.26, -0.54], 0.17, 0.11, 0.12);
      const f = cone(w.body, mat('#ffa51f', { glow: 1.1 }), [s * 0.44, 0, -0.54], 0.13, 0.5, [PI, 0, 0]);
      const c = cone(w.body, mat('#fff1a8', { glow: 1.4 }), [s * 0.44, 0, -0.52], 0.07, 0.28, [PI, 0, 0]);
      w.tick.push((t) => {
        const k = 0.8 + Math.sin(t * 23 + s) * 0.2;
        f.scale.y = 0.5 * k;
        f.position.y = 0.2 - 0.25 * k;
        c.scale.y = 0.28 * k;
        c.position.y = 0.2 - 0.14 * k;
      });
    }
  },
  angelWings: (w) => {
    for (const s of sides) {
      const g = group(w.body, [s * 0.12, 0.66, -0.42]);
      // Three rows of feathers fanned out from the shoulder, longest at the back, warming to gold near the shoulder.
      const row = (c: Paint, z: number, n: number, long: number, from: number, step: number) => {
        for (let i = 0; i < n; i++) {
          const a = from - i * step, l = long * (0.86 + Math.sin(((i + 0.6) / n) * PI) * 0.22 - (i / n) * 0.34);
          ball(g, c, [(s * Math.cos(a) * l) / 2, (Math.sin(a) * l) / 2, z - i * 0.008], [l / 2, l * 0.088, 0.03], [0, 0, s * a]);
        }
      };
      row(mat('#fffaf0', { glow: 0.16 }), 0, 8, 1.2, 1.02, 0.22);
      row(mat('#fff3d2', { glow: 0.2 }), 0.045, 7, 0.86, 1, 0.24);
      row(mat('#ffe6a3', { glow: 0.25 }), 0.09, 5, 0.52, 0.95, 0.3);
      w.tick.push((t) => (g.rotation.y = s * (0.25 + Math.sin(t * 3.2) * 0.3)));
    }
  },
  gemCrown: (w) => {
    const g = group(w.head, [0, 0.62, 0]);
    tube(g, GOLD(), [0, 0, 0], 0.36, 0.38, 0.16);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2, x = Math.cos(a) * 0.35, z = Math.sin(a) * 0.35;
      cone(g, GOLD(), [x, 0.2, z], 0.1, 0.3);
      ball(g, mat(['#ff2e63', '#2ec4ff', '#3ddc84', '#b388ff'][i % 4], { glow: 0.7 }), [x, 0.38, z], 0.055);
    }
    w.tick.push((t) => {
      g.position.y = 0.62 + Math.sin(t * 2) * 0.04;
      g.rotation.y = t * 0.8;
    });
  },
  demonWings: (w) => {
    for (const s of sides) {
      const g = group(w.body, [s * 0.12, 0.7, -0.42]);
      cutout(g, 'bat', '#4a1230', [0, 0, 0], 0.95, undefined, 0.04).scale.x *= s;
      cutout(g, 'bat', mat('#ff2e4d', { glow: 0.8 }), [0, 0, -0.03], 1.01, undefined, 0.02).scale.x *= s;
      w.tick.push((t) => (g.rotation.y = s * (0.2 + Math.sin(t * 4) * 0.35)));
      cone(w.head, mat('#ff2e4d', { glow: 0.5 }), [s * 0.24, 0.6, 0.12], 0.08, 0.3, [0.2, 0, -s * 0.45]);
    }
  },
  lightning: (w) => {
    orbit(w, 4, 0.85, 1, 3.2, (g) => cutout(g, 'bolt', mat('#ffe83b', { glow: 1.1 }), [0, 0, 0], 0.22));
    const hoops = [0, 1].map((i) => ring(w.aura, mat('#7be0ff', { glow: 1 }), [0, 0.4 + i * 0.9, 0], 0.76, 0.02, FLAT));
    w.tick.push((t) =>
      hoops.forEach((q, i) => {
        q.visible = Math.sin(t * 17 + i * 2) > -0.2;
        q.rotation.set(PI / 2 + Math.sin(t * 9 + i) * 0.25, Math.cos(t * 7 + i) * 0.25, 0);
      }),
    );
  },
};
