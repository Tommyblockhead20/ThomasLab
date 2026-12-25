import * as T from 'three';
import { type Kit, group, pi, paint, trim, ink, steel, ivory, gold, coral } from './models';
import { activePieces, pieceCenter, COLS, ROWS, CELL, center, type Piece } from '../../../shared/factory/travel';
import { direction, type Layout } from '../../../shared/factory/sim';

/** Stations are modelled at full size around their own centre, then shrunk to fit one 2 x 2 square. */
export const MACHINE = 0.78,
  BELT = 0.85,
  DOCK = 0.6;
export const scaleOf = (p: Piece) => (p === 'belt0' || p === 'belt1' ? BELT : p === 'Dock' ? DOCK : MACHINE);
/** World point for a spot given in a station's own (unscaled) coordinates. */
export function local(f: Pick<Layout, 'place'>, p: Piece, x: number, y: number, z: number): T.Vector3 {
  const [cx, cz] = pieceCenter(f, p),
    s = scaleOf(p);
  return new T.Vector3(cx + x * s, y * s, cz + z * s);
}

/** The room itself: enamel base, chequered grid floor and the service wall. Never changes. */
export function shell(k: Kit, world: T.Scene, i: number) {
  const main = paint[i],
    dark = trim[i];
  const { box, cyl, finish } = k.make(world);
  box(ink, 0, -0.71, 0, 18, 0.67, 13.48, 0.31);
  box(main, 0, -0.38, 0, 18, 0.53, 13.48, 0.21);
  box(dark, 0, -0.2, 0, 17.66, 0.26, 13.15, 0.12);
  // Pale grout: the crew's paint used to show through the joints one way and not the other.
  const [x0, z0] = center(0, 0), [x1, z1] = center(COLS - 1, ROWS - 1);
  box(0xc4ad84, (x0 + x1) / 2, -0.115, (z0 + z1) / 2, COLS * CELL, 0.16, ROWS * CELL, 0.01);
  // One tile per grid square, so the layout grid is visible on the floor.
  for (let c = 0; c < COLS; c++)
    for (let r = 0; r < ROWS; r++) {
      const [x, z] = center(c, r);
      box((c + r) % 2 ? 0xead8b3 : 0xdfcca7, x, -0.085, z, CELL - 0.04, 0.16, CELL - 0.04, 0.025);
    }
  box(dark, 0, 0.55, -6.38, 17.7, 1.42, 0.36);
  box(main, 0, 1.29, -6.38, 17.85, 0.15, 0.5);
  for (const y of [0.5, 0.92]) {
    cyl(gold, 0, y, -6.12, 0.093, 17.1, 'x');
    for (const x of [-6.8, -4.8, -1.6, 1.6, 4.8, 6.8]) cyl(ink, x, y, -6.12, 0.13, 0.14, 'x');
  }
  for (const d of [-1, 1]) {
    box(main, 8.67 * d, 0.22, 0, 0.31, 0.51, 12.96);
    for (const z of [-6.16, 0, 6.16]) {
      box(dark, d * 8.65, 0.42, z, 0.58, 0.87, 0.58);
      box(ivory, d * 8.65, 0.91, z, 0.61, 0.13, 0.61);
      cyl(steel, d * 8.65, 1, z, 0.11, 0.08);
    }
  }
  finish();
}

export type Line = { arrows: T.Object3D; belt: T.Object3D; amber: T.Object3D; green: T.Object3D };
/**
 * Every station on the floor, each built facing the camera and placed on its square. Rebuilt whenever the crew
 * changes the layout; returns the moving parts the scene animates.
 */
export function stations(k: Kit, parent: T.Object3D, i: number, f: Layout & { perks?: string[] }, tools: readonly string[]) {
  const main = paint[i],
    dark = trim[i];
  const pieces = activePieces(tools);
  const spot = (p: Piece) => {
    const [x, z] = pieceCenter(f, p);
    const g = group(parent, x, 0, z);
    g.scale.setScalar(scaleOf(p));
    return g;
  };
  let wheel = new T.Group(),
    ram = new T.Group(),
    spindle = new T.Group(),
    arm = new T.Group();
  const lines: Line[] = [];
  for (const p of pieces) {
    const g = spot(p);
    const { box, cyl, finish } = k.make(g);
    if (p === 'Timber' || p === 'Metal') {
      const wood = p === 'Timber';
      box(ink, 0, 0.26, 0, 1.86, 0.53, 2.06, 0.1);
      box(0xaa6032, 0, 0.67, 0, 1.83, 0.61, 2, 0.06);
      for (const s of [-1, 1]) box(0xf6ac50, s * 0.8, 0.73, 0, 0.16, 0.88, 2.1);
      for (let n = 0; n < 3; n++) {
        const y = 1.06 + n * 0.28;
        box(wood ? 0xf7b961 : 0xb0c4d4, 0, y, 0, 1.59 - n * 0.13, 0.25, 1.74, 0.045);
        box(wood ? 0xb66936 : steel, 0, y, 0.89, 1.41 - n * 0.13, 0.09, 0.03);
      }
      for (const s of [-1, 1]) box(ink, s * 0.44, 1.77, 0, 0.11, 0.08, 1.83);
      k.shadow(g, 0, 0.2, 3.16, 3.2);
    } else if (p === 'Saw' || p === 'Press') {
      box(ink, 0, 0.22, 0, 2.49, 0.44, 2.31, 0.12);
      box(main, 0, 0.68, 0, 2.36, 0.72, 2.17, 0.12);
      box(steel, 0, 1.09, 0, 2.5, 0.2, 2.29, 0.06);
      box(ink, 0, 0.65, 1.12, 1.92, 0.4, 0.12);
      for (let n = 0; n < 6; n++) box(gold, -0.76 + n * 0.3, 0.65, 1.2, 0.14, 0.35, 0.05, 0, -0.4);
      k.shadow(g, 0, 0.17, 4.45, 3.42);
      if (p === 'Saw') {
        box(dark, 0, 1.57, -0.67, 2.01, 0.9, 0.5, 0.14);
        wheel = group(g, 0, 1.6, -0.25);
        const blade = k.make(wheel);
        blade.cyl(0xe4eff7, 0, 0, 0, 0.81, 0.17, 'z', 32);
        blade.cyl(steel, 0, 0, 0.11, 0.6, 0.09, 'z');
        blade.cyl(gold, 0, 0, 0.22, 0.22, 0.18, 'z');
        for (let n = 0; n < 16; n++) {
          const a = (pi * n) / 8;
          blade.box(0xe4eff7, 0.82 * Math.cos(a), 0.82 * Math.sin(a), 0, 0.27, 0.16, 0.14, 0, a + 0.5);
        }
        blade.finish();
      } else {
        for (const x of [-0.96, 0.96]) cyl(ink, x, 1.85, -0.35, 0.145, 1.7);
        box(main, 0, 2.69, -0.35, 2.64, 0.51, 1.36, 0.13);
        box(ink, 0, 2.7, 0.34, 1.63, 0.33, 0.1);
        for (let n = 0; n < 5; n++) box(gold, -0.62 + n * 0.31, 2.69, 0.41, 0.14, 0.32, 0.04, 0, -0.4);
        ram = group(g, 0, 2.04, -0.26);
        const piston = k.make(ram);
        piston.cyl(steel, 0, 0.23, 0, 0.33, 0.91);
        piston.box(coral, 0, -0.25, 0, 1.58, 0.3, 1.24, 0.07);
        piston.finish();
      }
    } else if (p === 'Lathe') {
      box(ink, 0, 0.48, 0, 2.4, 0.96, 2.21, 0.13);
      box(main, 0, 1, 0, 2.42, 0.37, 2.23);
      for (const d of [-1, 1]) {
        box(dark, d * 0.98, 1.61, -0.15, 0.42, 1.16, 1.37, 0.11);
        cyl(steel, d * 0.76, 1.78, -0.15, 0.39, 0.29, 'x');
      }
      spindle = group(g, 0, 1.78, -0.15);
      const wood = k.make(spindle);
      wood.cyl(0xe29749, 0, 0, 0, 0.34, 1.3, 'x');
      for (const x of [-0.46, 0.46]) wood.cyl(0xffcf74, x, 0, 0, 0.41, 0.21, 'x');
      wood.box(0x94481f, 0, 0.33, 0, 0.72, 0.04, 0.08);
      wood.finish();
      k.shadow(g, 0, 0.1, 3.6, 3.2);
    } else if (p === 'Dowel') {
      box(0x97542f, 0, 0.48, 0, 2, 0.96, 2.12, 0.09);
      for (let n = 0; n < 3; n++)
        for (let j = 0; j < 3 - n; j++)
          box(n === 1 ? 0xb56a31 : 0xffbc64, 0, 1.21 + n * 0.41, -0.5 + j * 0.54 + n * 0.27, 1.87, 0.4, 0.4, 0.18);
      k.shadow(g, 0, 0.1, 3, 3);
    } else if (p === 'Rack') {
      box(ink, 0, 0.42, 0, 1.92, 0.83, 1.98);
      for (let n = -2; n <= 2; n++) box(0xbd7b44, n * 0.38, 0.89, 0, 0.35, 0.17, 2.05);
      for (const x of [-0.9, 0.9]) box(gold, x, 1, 0, 0.11, 0.2, 2.11);
      k.shadow(g, 0, 0.1, 3, 3);
    } else if (p === 'Bender') {
      box(ink, 0, 0.45, 0, 2.25, 0.9, 2.1, 0.15);
      box(main, 0, 0.96, 0, 2.29, 0.44, 2.2, 0.12);
      cyl(steel, 0, 1.26, 0, 0.91, 0.2);
      cyl(ink, 0, 1.62, 0, 0.32, 0.68);
      cyl(gold, 0, 1.97, 0, 0.25, 0.08);
      arm = group(g, 0, 1.53, 0);
      const handle = k.make(arm);
      handle.box(coral, 0.44, 0, 0, 1, 0.21, 0.32);
      handle.cyl(ivory, 0.77, 0.08, 0, 0.18, 0.48);
      handle.finish();
      k.shadow(g, 0, 0.1, 3.5, 3.2);
    } else if (p === 'Molder' || p === 'Sewing') {
      const tone = p === 'Molder' ? 0x8d61df : 0x27b9a1;
      box(ink, 0, 0.6, 0, 2.2, 1.2, 1.9, 0.12);
      box(tone, 0, 1.45, 0, 2.25, 0.6, 1.95, 0.12);
      if (p === 'Molder') cyl(steel, 0, 1.9, -0.1, 0.6, 0.45);
      else box(steel, -0.44, 2.03, -0.1, 0.74, 0.57, 1.1);
      k.shadow(g, 0, 0.1, 3.4, 3);
    } else if (p === 'Plastic' || p === 'Fabric') {
      box(ink, 0, 0.3, 0, 2, 0.6, 2, 0.12);
      box(p === 'Plastic' ? 0x6f8fe8 : 0xd26aa8, 0, 0.7, 0, 1.9, 0.3, 1.9, 0.1);
      k.shadow(g, 0, 0.1, 3, 3);
    } else if (p === 'counter0' || p === 'counter1') {
      box(ink, 0, 0.42, 0, 2.48, 0.84, 1.34, 0.12);
      box(main, 0, 0.75, 0, 2.6, 0.37, 1.48, 0.09);
      box(0xbd7539, 0, 0.96, 0, 2.7, 0.17, 1.54, 0.06);
      for (const z of [-0.47, 0, 0.47]) box(0xffca7e, 0, 1.04, z, 2.58, 0.08, 0.45, 0.03);
      k.shadow(g, 0, 0, 4.1, 2.5);
    } else if (p === 'Dock') {
      // Two squares wide: a long roller bed with a rail down each side.
      box(ink, 0, 0.33, 0, 6.1, 0.68, 3.1, 0.12);
      for (const x of [-2.97, 2.97]) box(gold, x, 0.82, 0, 0.21, 0.36, 3.06);
      for (let n = 0; n < 9; n++) cyl(n % 2 ? steel : 0x53617a, 0, 0.7, -1.28 + n * 0.32, 0.14, 5.76, 'x', 10);
      for (const z of [-0.7, 0.9])
        for (const x of [-1.9, -1.36, 1.36, 1.9]) box(ivory, x, 0.88, z, 0.86, 0.06, 0.2, 0.02, 0, Math.sign(x) * 0.72);
      k.shadow(g, 0, 0, 7.6, 4);
    } else if (p === 'Recycle') {
      box(ink, 0, 0.45, 0, 1.19, 0.91, 1.4, 0.15);
      box(0x7db344, 0, 0.97, 0, 1.28, 0.16, 1.43);
      box(ink, 0, 1.05, 0, 0.85, 0.08, 0.77);
      k.shadow(g, 0, 0, 2, 2.2);
    } else {
      // Assembly line: an enclosed hood over a moving belt, with a lamp to show it working.
      box(ink, 0, 0.39, 0, 6.3, 0.78, 2.2, 0.15);
      box(steel, 0, 0.8, 0, 6.32, 0.12, 2.16);
      for (const z of [-1.08, 1.08]) box(gold, 0, 0.79, z, 6.4, 0.28, 0.13);
      const belt = k.make(g);
      for (let n = -7; n <= 7; n++) belt.box(ink, n * 0.4, 0.88, 0, 0.33, 0.09, 1.98, 0.03);
      box(dark, 0, 1.57, 0, 2.14, 1.62, 2.46, 0.22);
      box(main, 0, 2.32, 0, 2.29, 0.51, 2.58, 0.2);
      for (const sign of [-1, 1]) {
        box(ink, sign * 1.08, 1.46, 0, 0.06, 1.14, 1.98);
        box(gold, sign * 1.12, 2.06, 0, 0.13, 0.17, 2.12);
        for (let j = 0; j < 4; j++) box(ink, sign * 0.81, 2.58, -0.51 + j * 0.31, 0.25, 0.04, 0.12);
      }
      box(ink, 0, 1.56, 1.25, 1.62, 0.49, 0.08);
      for (let j = 0; j < 5; j++) box(gold, -0.63 + j * 0.31, 1.56, 1.3, 0.16, 0.4, 0.06, 0, -0.42);
      const lamp = (color: number) => {
        const bulb = k.make(g);
        bulb.box(color, 0, 2.63, -0.81, 1.1, 0.16, 0.24);
        return bulb.finish();
      };
      const arrows = group(g, 0, 0.96, 0);
      const marks = k.make(arrows);
      for (const x of [-2.1, 2.1]) {
        marks.box(ivory, x - 0.14, 0, 0, 1.1, 0.035, 0.2, 0);
        for (const sign of [-1, 1]) marks.box(gold, x + 0.22, 0, 0.24 * sign, 0.8, 0.05, 0.21, 0, 0, sign * 0.72);
      }
      marks.finish();
      const bay = p === 'belt0' ? 0 : 1;
      // Arrows point the way the belt runs.
      arrows.rotation.y = direction(f, bay) > 0 ? 0 : pi;
      lines[bay] = { arrows, belt: belt.finish(), amber: lamp(0xffac14), green: lamp(0x68ff7b) };
      k.shadow(g, 0, 0.08, 8, 3.9);
      if (f.driver === bay || f.perks?.includes('twin')) {
        // The fast belt carries a power driver on its hood.
        cyl(ink, 0.62, 2.95, 0, 0.12, 0.84);
        box(0xffbb25, 0.4, 3.35, 0, 0.74, 0.36, 0.4);
        cyl(steel, 0.12, 3.09, 0, 0.07, 0.38);
      }
    }
    finish();
  }
  return { wheel, ram, spindle, arm, lines };
}
