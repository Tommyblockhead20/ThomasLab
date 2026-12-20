import * as T from 'three';
import { type Kit, group, pi, paint, trim, ink, steel, ivory, gold, coral } from './models';

export const platforms = [-4.25, 4.25];
export function workshop(k: Kit, world: T.Scene, i: number) {
  const main = paint[i],
    dark = trim[i];
  const { box, cyl, finish } = k.make(world);
  // Cutaway enamel base, inset ceramic floor and a service wall with brass pipework.
  box(ink, 0, -0.71, 0, 15.5, 0.67, 10.9, 0.31);
  box(main, 0, -0.38, 0, 15.5, 0.53, 10.9, 0.21);
  box(dark, 0, -0.2, 0, 15.16, 0.26, 10.57, 0.12);
  for (let x = 0; x < 12; x++)
    for (let z = 0; z < 8; z++) {
      box((x + z) % 2 ? 0xead8b3 : 0xdfcca7, (x - 5.5) * 1.25, -0.085, (z - 3.5) * 1.29, 1.235, 0.16, 1.276, 0.025);
    }
  box(dark, 0, 0.55, -5.04, 15.2, 1.42, 0.46);
  box(main, 0, 1.29, -5.04, 15.35, 0.15, 0.6);
  for (const y of [0.5, 0.92]) {
    cyl(gold, 0, y, -4.7, 0.093, 14.6, 'x');
    for (const x of [-6.8, -4.8, -1.6, 1.6, 4.8, 6.8]) cyl(ink, x, y, -4.7, 0.13, 0.14, 'x');
  }
  for (const d of [-1, 1]) {
    box(main, 7.42 * d, 0.22, 0, 0.31, 0.51, 10.38);
    for (const z of [-4.87, 0, 4.87]) {
      box(dark, d * 7.4, 0.42, z, 0.58, 0.87, 0.58);
      box(ivory, d * 7.4, 0.91, z, 0.61, 0.13, 0.61);
      cyl(steel, d * 7.4, 1, z, 0.11, 0.08);
    }
    for (let n = 0; n < 8; n++) box(ivory, d * (1.5 + n * 0.7), 0.005, 0.42, 0.38, 0.015, 0.09, 0);
    // Stock crates on the outside, tool beds on the inside.
    const x = d * 5.99;
    box(ink, x, 0.26, -3.42, 1.86, 0.53, 2.06, 0.1);
    box(0xaa6032, x, 0.67, -3.42, 1.83, 0.61, 2, 0.06);
    for (const s of [-1, 1]) box(0xf6ac50, x + s * 0.8, 0.73, -3.42, 0.16, 0.88, 2.1);
    for (let n = 0; n < 3; n++) {
      const y = 1.06 + n * 0.28;
      box(d < 0 ? 0xf7b961 : 0xb0c4d4, x, y, -3.42, 1.59 - n * 0.13, 0.25, 1.74, 0.045);
      box(d < 0 ? 0xb66936 : steel, x, y, -2.53, 1.41 - n * 0.13, 0.09, 0.03);
    }
    for (const s of [-1, 1]) box(ink, x + s * 0.44, 1.77, -3.42, 0.11, 0.08, 1.83);
    const mx = d * 3.17;
    box(ink, mx, 0.22, -3.31, 2.77, 0.44, 2.31, 0.12);
    box(main, mx, 0.68, -3.31, 2.62, 0.72, 2.17, 0.12);
    box(steel, mx, 1.09, -3.31, 2.79, 0.2, 2.29, 0.06);
    box(ink, mx, 0.65, -2.19, 1.92, 0.4, 0.12);
    for (let n = 0; n < 6; n++) box(gold, mx - 0.76 + n * 0.3, 0.65, -2.11, 0.14, 0.35, 0.05, 0, -0.4);
    k.shadow(world, mx, -3.14, 4.45, 3.42);
    k.shadow(world, x, -3.12, 3.16, 3.2);
    // Two open workbenches and their corner lamps.
    const bx = d * 4.25;
    box(ink, bx, 0.33, 3.51, 4.03, 0.68, 2.34, 0.14);
    box(dark, bx, 0.61, 3.51, 4.17, 0.49, 2.44, 0.09);
    box(gold, bx, 0.91, 3.51, 4.25, 0.15, 2.52, 0.07);
    box(0x36485c, bx, 1, 3.51, 3.97, 0.11, 2.25, 0.08);
    for (const s of [-1, 1]) {
      box(steel, bx + s * 1.85, 1.1, 3.5, 0.12, 0.09, 1.95);
      for (const z of [2.66, 4.34]) cyl(ivory, bx + s * 1.68, 1.09, z, 0.075, 0.09);
    }
    cyl(ink, bx + d * 1.99, 1.33, 3.9, 0.17, 0.72);
    cyl(gold, bx + d * 1.99, 1.76, 3.9, 0.16, 0.24);
    k.shadow(world, bx, 3.62, 5.8, 3.75);
  }
  // Rack.
  box(ink, 0, 0.42, -3.56, 2.53, 0.83, 1.98, 0.09);
  for (let n = 0; n < 5; n++) box(0xbd7b44, (n - 2) * 0.486, 0.89, -3.56, 0.45, 0.17, 2.05);
  for (const x of [-1.13, 1.13]) box(gold, x, 1, -3.56, 0.11, 0.2, 2.11);
  k.shadow(world, 0, -3.27, 3.74, 3.2);
  // Saw, guard and teeth.
  box(dark, -3.18, 1.57, -3.98, 2.01, 0.9, 0.5, 0.14);
  const wheel = group(world, -3.18, 1.6, -3.56);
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
  for (const x of [2.17, 4.17]) cyl(ink, x, 1.85, -3.66, 0.145, 1.7);
  box(main, 3.17, 2.69, -3.66, 2.64, 0.51, 1.36, 0.13);
  box(ink, 3.17, 2.7, -2.97, 1.63, 0.33, 0.1);
  for (let n = 0; n < 5; n++) box(gold, 2.55 + n * 0.31, 2.69, -2.9, 0.14, 0.32, 0.04, 0, -0.4);
  const ram = group(world, 3.17, 2.04, -3.57);
  const piston = k.make(ram);
  piston.cyl(steel, 0, 0.23, 0, 0.33, 0.91);
  piston.box(coral, 0, -0.25, 0, 1.58, 0.3, 1.24, 0.07);
  piston.finish();
  // Outbound rollers.
  box(ink, 0, 0.33, 3.9, 2.83, 0.68, 3.47, 0.12);
  for (const x of [-1.33, 1.33]) box(gold, x, 0.82, 3.9, 0.21, 0.36, 3.43);
  for (let n = 0; n < 10; n++) cyl(n % 2 ? steel : 0x53617a, 0, 0.7, 2.43 + n * 0.32, 0.14, 2.48, 'x', 10);
  for (const x of [-0.25, 0.25]) box(ivory, x, 0.87, 4.26, 0.74, 0.06, 0.19, 0.02, 0, Math.sign(x) * 0.63);
  box(ink, 6.61, 0.45, 0.72, 1.19, 0.91, 1.4, 0.15);
  box(0x7db344, 6.61, 0.97, 0.72, 1.28, 0.16, 1.43);
  box(ink, 6.61, 1.05, 0.72, 0.85, 0.08, 0.77);
  finish();
  return { wheel, ram };
}
