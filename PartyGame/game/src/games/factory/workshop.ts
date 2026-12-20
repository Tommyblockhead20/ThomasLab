import { counters } from '../../../shared/factory/travel';
import * as T from 'three';
import { type Kit, group, pi, paint, trim, ink, steel, ivory, gold, coral } from './models';

export const platforms = [-5, 5];
export function workshop(k: Kit, world: T.Scene, i: number, expanded: boolean) {
  const main = paint[i],
    dark = trim[i];
  const { box, cyl, finish } = k.make(world);
  // Cutaway enamel base, inset ceramic floor and a service wall with brass pipework.
  box(ink, 0, -0.71, 0, 18, 0.67, 13.48, 0.31);
  box(main, 0, -0.38, 0, 18, 0.53, 13.48, 0.21);
  box(dark, 0, -0.2, 0, 17.66, 0.26, 13.15, 0.12);
  for (let x = 0; x < 14; x++)
    for (let z = 0; z < 10; z++) {
      box((x + z) % 2 ? 0xead8b3 : 0xdfcca7, (x - 6.5) * 1.25, -0.085, (z - 4.5) * 1.29, 1.235, 0.16, 1.276, 0.025);
    }
  box(dark, 0, 0.55, -6.33, 17.7, 1.42, 0.46);
  box(main, 0, 1.29, -6.33, 17.85, 0.15, 0.6);
  for (const y of [0.5, 0.92]) {
    cyl(gold, 0, y, -5.99, 0.093, 17.1, 'x');
    for (const x of [-6.8, -4.8, -1.6, 1.6, 4.8, 6.8]) cyl(ink, x, y, -5.99, 0.13, 0.14, 'x');
  }
  const lines = [];
  for (const d of [-1, 1]) {
    box(main, 8.67 * d, 0.22, 0, 0.31, 0.51, 12.96);
    for (const z of [-6.16, 0, 6.16]) {
      box(dark, d * 8.65, 0.42, z, 0.58, 0.87, 0.58);
      box(ivory, d * 8.65, 0.91, z, 0.61, 0.13, 0.61);
      cyl(steel, d * 8.65, 1, z, 0.11, 0.08);
    }
    for (let n = 0; n < 8; n++) box(ivory, d * (1.5 + n * 0.7), 0.005, 0.42, 0.38, 0.015, 0.09, 0);
    // Stock crates on the outside, tool beds on the inside.
    const x = d * 7.34;
    box(ink, x, 0.26, -4.71, 1.86, 0.53, 2.06, 0.1);
    box(0xaa6032, x, 0.67, -4.71, 1.83, 0.61, 2, 0.06);
    for (const s of [-1, 1]) box(0xf6ac50, x + s * 0.8, 0.73, -4.71, 0.16, 0.88, 2.1);
    for (let n = 0; n < 3; n++) {
      const y = 1.06 + n * 0.28;
      box(d < 0 ? 0xf7b961 : 0xb0c4d4, x, y, -4.71, 1.59 - n * 0.13, 0.25, 1.74, 0.045);
      box(d < 0 ? 0xb66936 : steel, x, y, -3.82, 1.41 - n * 0.13, 0.09, 0.03);
    }
    for (const s of [-1, 1]) box(ink, x + s * 0.44, 1.77, -4.71, 0.11, 0.08, 1.83);
    const mx = d * 4.9;
    box(ink, mx, 0.22, -4.6, 2.49, 0.44, 2.31, 0.12);
    box(main, mx, 0.68, -4.6, 2.36, 0.72, 2.17, 0.12);
    box(steel, mx, 1.09, -4.6, 2.5, 0.2, 2.29, 0.06);
    box(ink, mx, 0.65, -3.48, 1.92, 0.4, 0.12);
    for (let n = 0; n < 6; n++) box(gold, mx - 0.76 + n * 0.3, 0.65, -3.4, 0.14, 0.35, 0.05, 0, -0.4);
    k.shadow(world, mx, -4.43, 4.45, 3.42);
    k.shadow(world, x, -4.41, 3.16, 3.2);
    // Enclosed assembly lines feed toward the central shipping dock.
    const bx = d * 5;
    box(ink, bx, 0.39, 4.59, 6.3, 0.78, 2.2, 0.15);
    box(steel, bx, 0.8, 4.59, 6.32, 0.12, 2.16);
    for (const z of [3.51, 5.67]) box(gold, bx, 0.79, z, 6.4, 0.28, 0.13);
    const belt = k.make(world);
    for (let n = -7; n <= 7; n++) belt.box(ink, bx + n * 0.4, 0.88, 4.59, 0.33, 0.09, 1.98, 0.03);
    box(dark, bx, 1.57, 4.59, 2.14, 1.62, 2.46, 0.22);
    box(main, bx, 2.32, 4.59, 2.29, 0.51, 2.58, 0.2);
    for (const sign of [-1, 1]) {
      box(ink, bx + sign * 1.08, 1.46, 4.59, 0.06, 1.14, 1.98);
      box(gold, bx + sign * 1.12, 2.06, 4.59, 0.13, 0.17, 2.12);
      for (let j = 0; j < 4; j++) box(ink, bx + sign * 0.81, 2.58, 4.08 + j * 0.31, 0.25, 0.04, 0.12);
    }
    box(ink, bx, 1.56, 5.84, 1.62, 0.49, 0.08);
    for (let j = 0; j < 5; j++) box(gold, bx - 0.63 + j * 0.31, 1.56, 5.89, 0.16, 0.4, 0.06, 0, -0.42);
    const lamp = (color: number) => {
      const bulb = k.make(world);
      bulb.box(color, bx, 2.63, 3.78, 1.1, 0.16, 0.24);
      return bulb.finish();
    };
    const arrows = group(world, bx, 0.96, 4.59);
    const marks = k.make(arrows);
    for (const x of [-2.1, 2.1]) {
      marks.box(ivory, x - 0.14, 0, 0, 1.1, 0.035, 0.2, 0);
      for (const sign of [-1, 1]) marks.box(gold, x + 0.22, 0, 0.24 * sign, 0.8, 0.05, 0.21, 0, 0, sign * 0.72);
    }
    marks.finish();
    lines.push({ arrows, belt: belt.finish(), amber: lamp(0xffac14), green: lamp(0x68ff7b), d });
    k.shadow(world, bx, 4.67, 8, 3.9);
  }
  // Turn a wooden blank between two chucks.
  box(ink, 0, 0.48, -4.69, 2.4, 0.96, 2.21, 0.13);
  box(main, 0, 1, -4.69, 2.42, 0.37, 2.23);
  for (const d of [-1, 1]) {
    box(dark, d * 0.98, 1.61, -4.84, 0.42, 1.16, 1.37, 0.11);
    cyl(steel, d * 0.76, 1.78, -4.84, 0.39, 0.29, 'x');
  }
  const spindle = group(world, 0, 1.78, -4.84);
  const wood = k.make(spindle);
  wood.cyl(0xe29749, 0, 0, 0, 0.34, 1.3, 'x');
  for (const x of [-0.46, 0.46]) wood.cyl(0xffcf74, x, 0, 0, 0.41, 0.21, 'x');
  wood.box(0x94481f, 0, 0.33, 0, 0.72, 0.04, 0.08);
  wood.finish();
  const stores = group(world);
  const bins = k.make(stores);
  bins.box(0x97542f, -2.43, 0.48, -4.79, 2, 0.96, 2.12, 0.09);
  for (let n = 0; n < 3; n++)
    for (let j = 0; j < 3 - n; j++)
      bins.cyl(n === 1 ? 0xb56a31 : 0xffbc64, -2.43, 1.21 + n * 0.41, -5.29 + j * 0.54 + n * 0.27, 0.26, 1.87, 'x');
  // Rack.
  bins.box(ink, 2.43, 0.42, -4.85, 1.92, 0.83, 1.98);
  for (let n = -2; n <= 2; n++) bins.box(0xbd7b44, 2.43 + n * 0.38, 0.89, -4.85, 0.35, 0.17, 2.05);
  for (const x of [1.53, 3.33]) bins.box(gold, x, 1, -4.85, 0.11, 0.2, 2.11);
  bins.finish();
  // Saw, guard and teeth.
  box(dark, -4.9, 1.57, -5.27, 2.01, 0.9, 0.5, 0.14);
  const wheel = group(world, -4.9, 1.6, -4.85);
  const blade = k.make(wheel);
  blade.cyl(0xe4eff7, 0, 0, 0, 0.81, 0.17, 'z', 32);
  blade.cyl(steel, 0, 0, 0.11, 0.6, 0.09, 'z');
  blade.cyl(gold, 0, 0, 0.22, 0.22, 0.18, 'z');
  for (let n = 0; n < 16; n++) {
    const a = (pi * n) / 8;
    blade.box(0xe4eff7, 0.82 * Math.cos(a), 0.82 * Math.sin(a), 0, 0.27, 0.16, 0.14, 0, a + 0.5);
  }
  blade.finish();
  // Press.
  for (const x of [3.94, 5.86]) cyl(ink, x, 1.85, -4.95, 0.145, 1.7);
  box(main, 4.9, 2.69, -4.95, 2.64, 0.51, 1.36, 0.13);
  box(ink, 4.9, 2.7, -4.26, 1.63, 0.33, 0.1);
  for (let n = 0; n < 5; n++) box(gold, 4.28 + n * 0.31, 2.69, -4.19, 0.14, 0.32, 0.04, 0, -0.4);
  const ram = group(world, 4.9, 2.04, -4.86);
  const piston = k.make(ram);
  piston.cyl(steel, 0, 0.23, 0, 0.33, 0.91);
  piston.box(coral, 0, -0.25, 0, 1.58, 0.3, 1.24, 0.07);
  piston.finish();
  // A rotating arm wraps strip metal around the fixed die.
  const arm = group(world, -7.35, 1.53, 0.36);
  if (expanded) {
    box(ink, -7.35, 0.45, 0.36, 2.25, 0.9, 2.1, 0.15);
    box(main, -7.35, 0.96, 0.36, 2.29, 0.44, 2.2, 0.12);
    cyl(steel, -7.35, 1.26, 0.36, 0.91, 0.2);
    cyl(ink, -7.35, 1.62, 0.36, 0.32, 0.68);
    cyl(gold, -7.35, 1.97, 0.36, 0.25, 0.08);
    const handle = k.make(arm);
    handle.box(coral, 0.44, 0, 0, 1, 0.21, 0.32);
    handle.cyl(ivory, 0.77, 0.08, 0, 0.18, 0.48);
    handle.finish();
  }
  for (const x of counters) {
    box(ink, x, 0.42, 0, 2.48, 0.84, 1.34, 0.12);
    box(main, x, 0.75, 0, 2.6, 0.37, 1.48, 0.09);
    box(0xbd7539, x, 0.96, 0, 2.7, 0.17, 1.54, 0.06);
    for (const z of [-0.47, 0, 0.47]) box(0xffca7e, x, 1.04, z, 2.58, 0.08, 0.45, 0.03);
    k.shadow(world, x, 0, 4.1, 2.5);
  }
  // Outbound rollers.
  box(ink, 0, 0.33, 5.12, 2.83, 0.68, 3.47, 0.12);
  for (const x of [-1.33, 1.33]) box(gold, x, 0.82, 5.12, 0.21, 0.36, 3.43);
  for (let n = 0; n < 10; n++) cyl(n % 2 ? steel : 0x53617a, 0, 0.7, 3.65 + n * 0.32, 0.14, 2.48, 'x', 10);
  for (const z of [4.12, 6.34])
    for (const x of [-0.27, 0.27]) box(ivory, x, 0.88, z, 0.86, 0.06, 0.2, 0.02, 0, Math.sign(x) * 0.72);
  box(ink, 7.65, 0.45, 0.72, 1.19, 0.91, 1.4, 0.15);
  box(0x7db344, 7.65, 0.97, 0.72, 1.28, 0.16, 1.43);
  box(ink, 7.65, 1.05, 0.72, 0.85, 0.08, 0.77);
  finish();
  return { wheel, ram, spindle, lines, arm, stores };
}
