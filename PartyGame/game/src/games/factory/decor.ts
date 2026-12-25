// What a crew has bought, standing on its own floor: funnels over fed machines, a slide to the dock, a neon sign, skates on the workers.
import * as T from 'three';
import { direction, machinesFor, ownedPerks, type Floor } from '../../../shared/factory/sim';
import { pieceCenter, type Piece } from '../../../shared/factory/travel';
import { group, gold, coral, steel, ivory, ink, paint, type Kit } from './models';
import { local, MACHINE } from './workshop';

const STOCK: Record<string, number> = { Saw: 0xf7b961, Lathe: 0xe29749, Press: 0xb0c4d4, Bender: 0xb0c4d4, Molder: 0x6f8fe8, Sewing: 0xf36486 };
const glow = (color: number) => new T.MeshBasicMaterial({ color });
export type Decor = { update: (time: number, reduced: boolean) => void; dispose: () => void };

/** `pop`: things that weren't here a moment ago arrive with a bounce. */
export function decorate(k: Kit, parent: T.Object3D, index: number, f: Floor, toy: (parent: T.Object3D, kind: string) => T.Object3D, fresh: (key: string) => boolean): Decor {
  const moving: ((time: number, reduced: boolean) => void)[] = [], mats: T.Material[] = [], geos: T.BufferGeometry[] = [], owned = ownedPerks(f), born = performance.now() / 1000;
  const lit = (color: number) => { const m = glow(color); mats.push(m); return m; };
  const shape = <G extends T.BufferGeometry>(g: G) => { geos.push(g); return g; };
  function stand(key: string, x: number, y: number, z: number, scale = 1) {
    const g = group(parent, x, y, z);
    g.scale.setScalar(scale);
    if (fresh(key)) moving.push((_, reduced) => {
      const t = performance.now() / 1000 - born;
      g.scale.setScalar(scale * (reduced || t > 0.7 ? 1 : Math.max(0.01, 1 + 1.7 * Math.pow(t / 0.7 - 1, 3) + 0.7 * Math.pow(t / 0.7 - 1, 2))));
    });
    return g;
  }
  const has = (key: string) => owned.includes(key);
  for (const m of machinesFor(f.set)) {
    const [x, z] = pieceCenter(f, m as Piece);
    if (has('feed:' + m)) {
      const g = stand('feed:' + m, x, 0, z, MACHINE), { box, cyl, finish } = k.make(g);
      cyl(steel, -1.05, 1.9, -0.95, 0.13, 3.8);
      box(ink, -0.5, 3.62, -0.8, 1.3, 0.16, 0.3);
      for (let n = 0; n < 4; n++) cyl(gold, 0, 3.85 - n * 0.22, -0.7, 0.85 - n * 0.18, 0.23, 'y', 12);
      cyl(ink, 0, 2.95, -0.7, 0.2, 0.5);
      for (const [dx, dz] of [[-0.3, 0], [0.3, 0.1], [0, -0.25]]) box(STOCK[m], dx, 4.05, -0.7 + dz, 0.42, 0.34, 0.42, 0.06);
      finish();
      const drop = k.make(g);
      drop.box(STOCK[m], 0, 0, 0, 0.3, 0.3, 0.3, 0.05);
      const bit = drop.finish();
      moving.push((time, reduced) => { const t = (time * 0.7 + x) % 1; bit.visible = !reduced; bit.position.set(0, 2.7 - t * t * 1.2, -0.6 + t * 0.4); bit.rotation.z = t * 5; });
    }
    if (has('turbo:' + m)) {
      const g = stand('turbo:' + m, x, 0, z, MACHINE), { cyl, box, finish } = k.make(g);
      for (const d of [0, 1]) { cyl(steel, 1.18, 1.35 + d * 0.1, -0.35 - d * 0.55, 0.15, 1.7); cyl(ink, 1.18, 2.24 + d * 0.1, -0.35 - d * 0.55, 0.19, 0.14); }
      box(coral, 1.1, 0.72, -0.1, 0.34, 0.5, 1.6, 0.1);
      finish();
      const flames = [0, 1].map((d) => {
        const cone = new T.Mesh(shape(new T.ConeGeometry(0.17, 0.62, 8)), lit(d ? 0xffb02e : 0xff7a2e));
        cone.position.set(1.18, 2.6 + d * 0.1, -0.35 - d * 0.55);
        g.add(cone);
        return cone;
      });
      moving.push((time, reduced) => flames.forEach((c, d) => c.scale.set(1, reduced ? 1 : 0.75 + 0.35 * Math.sin(time * 19 + d * 2 + x), 1)));
    }
    if (has('hopper')) {
      const g = stand('hopper', x, 0, z, MACHINE), { box, finish } = k.make(g);
      box(gold, 0, 1.05, 1.45, 2.5, 0.12, 0.6, 0.04);
      box(gold, 0, 1.2, 1.74, 2.5, 0.3, 0.1, 0.03);
      finish();
    }
    if (has('double')) {
      const g = stand('double', x, 0, z, MACHINE), { cyl, box, finish } = k.make(g);
      box(ivory, 0, 0.45, 1.3, 0.95, 0.52, 0.08, 0.06);
      for (const d of [-0.22, 0.22]) { cyl(coral, d, 0.45, 1.36, 0.17, 0.06, 'z'); cyl(gold, d, 0.45, 1.4, 0.07, 0.06, 'z'); }
      finish();
    }
  }
  if (has('chute')) {
    const g = stand('chute', 0, 0, 0), { box, finish } = k.make(g), dock = local(f, 'Dock', 0, 0.55, 0);
    for (const i of [0, 1]) {
      const from = local(f, ('belt' + i) as Piece, direction(f, i) * 2.6, 1.55, 0), dx = dock.x - from.x, dz = dock.z - from.z, len = Math.hypot(dx, dz);
      const steps = Math.max(3, Math.round(len / 0.5)), a = -Math.atan2(dz, dx);
      for (let n = 0; n <= steps; n++) {
        const t = n / steps, y = from.y + (dock.y + 0.35 - from.y) * t;
        box(n % 2 ? gold : 0xffd45f, from.x + dx * t, y, from.z + dz * t, len / steps + 0.06, 0.08, 0.85, 0, 0, a);
        for (const s of [-1, 1]) box(coral, from.x + dx * t + Math.sin(a) * 0.45 * s, y + 0.14, from.z + dz * t + Math.cos(a) * 0.45 * s, len / steps + 0.06, 0.22, 0.09, 0, 0, a);
      }
    }
    finish();
  }
  if (has('jigs')) {
    const g = stand('jigs', -7.15, 0, -6.2), { box, cyl, finish } = k.make(g);
    box(0xbd7539, 0, 2.05, 0, 2, 1.35, 0.12, 0.05);
    cyl(coral, -0.6, 2.1, 0.12, 0.08, 0.9, 'y', 8); box(steel, -0.6, 2.55, 0.12, 0.46, 0.2, 0.12);
    cyl(steel, 0, 2.05, 0.12, 0.27, 0.08, 'z'); cyl(0xbd7539, 0, 2.05, 0.17, 0.13, 0.08, 'z');
    box(gold, 0.58, 2.05, 0.12, 0.14, 0.95, 0.1); box(steel, 0.58, 1.68, 0.12, 0.3, 0.3, 0.1);
    finish();
  }
  if (f.line) {
    const g = stand('line:' + f.line, 0, 0, -6.3), { box, finish } = k.make(g);
    for (const x of [-1.3, 1.3]) box(ink, x, 1.9, -0.1, 0.16, 1.2, 0.16);
    box(ink, 0, 3.1, -0.1, 3.7, 1.9, 0.2, 0.12);
    box(paint[index], 0, 3.1, 0.02, 3.45, 1.65, 0.08, 0.1);
    finish();
    const star = toy(g, f.line);
    star.position.set(0, 2.5, 0.55);
    star.scale.setScalar(1.25);
    moving.push((time, reduced) => void (star.rotation.y = reduced ? 0.4 : time * 0.9));
    const bulbs = Array.from({ length: 18 }, (_, n) => {
      const t = n / 18, p = t * 2 * (3.7 + 1.9), at = p < 3.7 ? [p - 1.85, 0.95] : p < 5.6 ? [1.85, 0.95 - (p - 3.7)] : p < 9.3 ? [1.85 - (p - 5.6), -0.95] : [-1.85, -0.95 + (p - 9.3)];
      const b = new T.Mesh(shape(new T.SphereGeometry(has('brand') ? 0.13 : 0.08, 8, 6)), lit(0xffe58a));
      b.position.set(at[0], 3.1 + at[1], 0.1);
      g.add(b);
      return b;
    });
    if (has('brand')) {
      const tube = new T.Mesh(shape(new T.TorusGeometry(1.02, 0.07, 8, 28)), lit(0xff4fa3));
      tube.position.set(0, 3.1, 0.14);
      g.add(tube);
      const m = tube.material as T.MeshBasicMaterial;
      moving.push((time, reduced) => {
        m.color.setHSL(reduced ? 0.92 : (time * 0.12) % 1, 1, 0.65);
        bulbs.forEach((b, n) => b.scale.setScalar(reduced || (Math.floor(time * 6) + n) % 3 ? 0.7 : 1.35));
      });
    }
  }
  if (has('window')) {
    const g = stand('window', 5.2, 0, -6.3), { box, finish } = k.make(g);
    box(0xbd7539, 0, 2.7, -0.15, 3, 1.75, 0.2, 0.08);
    box(0x9fe4f5, 0, 2.7, -0.02, 2.7, 1.45, 0.06, 0.02);
    box(ivory, 0, 2.02, 0.35, 2.9, 0.12, 0.7);
    for (let n = 0; n < 6; n++) box(n % 2 ? ivory : coral, -1.3 + n * 0.52, 3.72, 0.3, 0.52, 0.12, 0.95, 0.02);
    finish();
    ['boat', 'rocket'].forEach((kind, n) => { const t = toy(g, kind); t.position.set(-0.65 + n * 1.3, 2.1, 0.4); t.scale.setScalar(0.72); });
  }
  if (has('bell')) {
    const g = stand('bell', -4.2, 0, -6.3), { box, finish } = k.make(g);
    box(ink, 0, 2.4, 0, 0.16, 2, 0.16); box(ink, 0.45, 3.4, 0, 1.05, 0.14, 0.16);
    finish();
    const bell = group(g, 0.8, 3.33, 0), b = k.make(bell);
    for (let n = 0; n < 5; n++) b.cyl(gold, 0, -0.18 - n * 0.14, 0, 0.17 + n * 0.075, 0.15);
    b.ball(ink, 0, -0.92, 0, 0.12);
    b.finish();
    moving.push((time, reduced) => void (bell.rotation.z = reduced ? 0 : Math.sin(time * 9) * 0.5 * Math.max(0, Math.sin(time * 0.8 + 2) - 0.6)));
  }
  if (has('patience')) {
    const g = stand('patience', -7, 0, 5.4), { box, cyl, ball, finish } = k.make(g);
    box(0xbd7539, 0, 0.45, 0, 1.9, 0.16, 0.7); box(0xbd7539, 0, 0.95, -0.32, 1.9, 0.6, 0.12);
    for (const x of [-0.75, 0.75]) box(ink, x, 0.2, 0, 0.12, 0.42, 0.6);
    for (const [x, c] of [[-0.45, 0xb192ff], [0.45, 0x56caff]] as const) { box(c, x, 0.88, 0, 0.5, 0.6, 0.42, 0.15); ball(0xffc186, x, 1.42, 0.02, 0.27); box(ink, x, 1.62, 0, 0.5, 0.14, 0.5, 0.05); }
    cyl(0x4fae62, 1.4, 0.75, 0, 0.36, 0.8, 'y', 8); cyl(coral, 1.4, 0.2, 0, 0.27, 0.4);
    finish();
  }
  if (has('cover')) {
    const g = stand('cover', 7.2, 0, 5.3), { cyl, finish } = k.make(g);
    cyl(ink, 0, 1.1, 0, 0.07, 2.2);
    for (let n = 0; n < 5; n++) cyl(n % 2 ? ivory : coral, 0, 2.02 + n * 0.12, 0, 1.15 - n * 0.24, 0.14, 'y', 12);
    finish();
  }
  if (has('wrap')) {
    const at = local(f, 'Dock', 0, 0, 0), g = stand('wrap', at.x, 0, at.z), { box, ball, finish } = k.make(g);
    box(coral, 0, 0.56, 0, 0.36, 0.06, 1.95); box(coral, 0, 0.3, 0.98, 0.36, 0.5, 0.06);
    for (const s of [-1, 1]) box(coral, s * 0.42, 0.78, 0.86, 0.72, 0.34, 0.3, 0.14, s * 0.5);
    ball(0xc92f2f, 0, 0.72, 0.9, 0.19);
    finish();
  }
  return { update: (time, reduced) => moving.forEach((m) => m(time, reduced)), dispose: () => { mats.forEach((m) => m.dispose()); geos.forEach((g) => g.dispose()); } };
}

/** Red shoes, or skates with wheels, on a worker's two feet. */
export function footwear(k: Kit, feet: T.Object3D[], kind: 'shoes' | 'skates') {
  return feet.map((leg) => {
    const g = group(leg), { box, cyl, finish } = k.make(g);
    box(coral, 0, -0.27, 0.09, 0.43, 0.32, 0.72, 0.11);
    box(ivory, 0, -0.43, 0.09, 0.46, 0.09, 0.76, 0.03);
    if (kind === 'skates') for (const z of [-0.16, 0.34]) for (const x of [-0.16, 0.16]) cyl(gold, x, -0.52, z, 0.11, 0.1, 'x', 10);
    finish();
    return g;
  });
}
