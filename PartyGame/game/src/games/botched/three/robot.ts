// A 3D robot: its body, wheels and parts, and how it carries itself. Built from code, so there are no model files.
import * as T from 'three';
import { ST, kindOf, slotsOf, type Robot } from '../../../../shared/botched-rules';
import { Build, PI, finishes, scrap } from './build';
import { DARK, GOLD, PARTS3D, STEEL, type Anim, type Doing } from './parts';

export type { Doing } from './parts';
const RUBBER = '#1c1c20';
const white = new T.Color('#ffffff'), soot = new T.Color('#3a3330');
const shade = (hex: string, f: number) => '#' + new T.Color(hex).multiplyScalar(f).getHexString();
const lighten = (hex: string, f: number) => '#' + new T.Color(hex).lerp(white, f).getHexString();
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** A robot on screen. Place `root`, then call `animate` once a frame. */
export interface Rig {
  root: T.Group;
  height: number;
  animate: (d: Doing) => void;
  /** Takes the parts off it; they are then the caller's to throw about and scrap. */
  strip: () => T.Group[];
  dispose: () => void;
}

export function buildRobot3D(r: Robot, color: string): Rig {
  const mats = finishes(), paint = mats.paint as T.MeshStandardMaterial, metal = mats.metal as T.MeshStandardMaterial;
  const eyes = new T.MeshBasicMaterial({ color: '#7fe7ff', toneMapped: false }), lamp = new T.MeshBasicMaterial({ color: '#ff5d5d', toneMapped: false });
  // root: where it stands. tilt: turning over. body: riding on its springs.
  const root = new T.Group(), tilt = new T.Group(), body = new T.Group();
  root.add(tilt);
  tilt.add(body);
  const anim: Anim[] = [];
  const base = r.base ?? 'box', low = base === 'lowrider';
  const big = r.wheels === 'bigWheels', grippy = r.wheels === 'grippy', treads = r.wheels === 'treads', pontoons = r.wheels === 'pontoons';
  const wr = big ? 0.42 : treads ? 0.25 : pontoons ? 0.32 : 0.28;
  const has = (p: string) => (Object.values(r) as unknown[]).includes(p);
  const lift = wr - 0.27 + (has('riserBlocks') ? 0.12 : has('springLegs') || has('suspension') ? 0.07 : 0);
  const y0 = 0.28 + lift, top = (low ? 0.62 : base === 'tower' ? 1.15 : base === 'dome' ? 0.85 : base === 'skiff' ? 0.72 : base === 'hauler' ? 0.9 : 0.8) + lift;
  const hl = low ? 1.12 : base === 'tower' ? 0.8 : base === 'skiff' ? 1.2 : base === 'hauler' ? 1.06 : 1, hw = low ? 0.62 : base === 'tower' ? 0.47 : base === 'hauler' ? 0.64 : 0.55;
  const light = lighten(color, 0.32), dark = shade(color, 0.55), h = top - y0, mid = (y0 + top) / 2;

  // ---- body
  const b = new Build();
  if (base === 'dome') {
    b.box(color, [0, y0 + 0.14, 0], [2, 0.28, 1.12], 0.1).box(dark, [0, y0 + 0.29, 0], [1.94, 0.04, 1.08], 0.015);
    b.dome(color, [0, y0 + 0.28, 0], [0.92, top - y0 - 0.28, 0.5]).dome(light, [0, top - 0.17, 0], [0.42, 0.18, 0.28]);
  } else if (base === 'skiff') {
    b.plate(color, [0, 0, 0], [[-1.02, y0 + 0.08], [-0.92, y0], [0.6, y0], [0.98, y0 + 0.2], [1.2, top], [-1.05, top]], hw * 2.1, undefined, 'paint', 0.05);
    b.box('#f6f4ec', [-0.02, y0 + 0.2, 0], [2.02, 0.06, hw * 2.16], 0.02).box(dark, [-0.12, top + 0.02, 0], [1.6, 0.05, 0.84], 0.02);
  } else if (low) {
    b.plate(color, [0, 0, 0], [[-1.1, y0 + 0.04], [-1.02, y0], [1, y0], [1.12, y0 + 0.08], [1.05, y0 + 0.2], [0.2, top], [-0.95, top], [-1.1, top - 0.08]], hw * 2, undefined, 'paint', 0.045);
    b.box(light, [-0.35, top + 0.015, 0], [1, 0.05, 0.16], 0.02).box(dark, [0, y0 + 0.03, 0], [2.1, 0.06, hw * 2.08], 0.02);
  } else {
    b.box(color, [0, mid, 0], [hl * 2, h, hw * 2], base === 'tower' ? 0.09 : 0.11).box(light, [-0.08, top, 0], [hl * 1.5, 0.05, hw * 1.45], 0.02).box(dark, [0, y0 + 0.05, 0], [hl * 2.03, 0.1, hw * 2.05], 0.03);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(dark, [-0.5 + i * 0.13, mid + 0.06, s * hw], [0.06, base === 'tower' ? 0.42 : 0.2, 0.03], 0.01);
  }
  // The Hauler's cab and bull bar.
  if (base === 'hauler') b.box(color, [0.76, top + 0.1, 0], [0.56, 0.24, hw * 1.9], 0.07).box(light, [0.76, top + 0.22, 0], [0.42, 0.04, hw * 1.5], 0.02);
  if (base === 'hauler') for (const z of [-0.3, 0.3]) b.box(STEEL, [hl + 0.1, y0 + 0.08, z], [0.06, 0.16, 0.06], 0.02, undefined, 'metal').box(STEEL, [hl + 0.1, y0 + 0.15, 0], [0.06, 0.06, 0.74], 0.02, undefined, 'metal');
  for (const s of [-1, 1]) for (const x of [-hl * 0.86, hl * 0.86]) b.ball(STEEL, [x, y0 + 0.1, s * (hw + 0.005)], 0.03, 'metal');
  // Face: a dark visor with two bright eyes.
  const fy = base === 'dome' ? y0 + 0.15 : low ? y0 + 0.13 : y0 + h * 0.52, fh = low ? 0.15 : base === 'dome' ? 0.18 : 0.26, tall = low ? 0.75 : 1.15;
  b.box('#15161f', [hl - 0.01, fy, 0], [0.1, fh, Math.min(0.82, hw * 1.5)], 0.045);
  b.cyl('#50565c', [-0.63, top + 0.2, hw * 0.5], 0.022, 0.016, 0.42, 'y', 'metal');
  b.into(body, mats);
  const eyeball = new T.SphereGeometry(0.07, 14, 10);
  const eyeG = [-0.17, 0.17].map((z) => { const e = new T.Mesh(eyeball, eyes); e.scale.set(0.4, tall, 1); e.position.set(hl + 0.045, fy, z); body.add(e); return e; });
  const bulb = new T.Mesh(new T.SphereGeometry(0.06, 12, 8), lamp);
  bulb.position.set(-0.63, top + 0.45, hw * 0.5);
  body.add(bulb);

  // ---- wheels
  const wheels: T.Group[] = [], wz = low ? 0.72 : base === 'tower' ? 0.6 : base === 'hauler' ? 0.79 : 0.68;
  let rolled = 0;
  if (treads) {
    const belt = new Build(), L = 0.68, N = 15, edge: [number, number][] = [];
    for (let i = 0; i <= 16; i++) { const a = -PI / 2 + (i / 16) * PI; edge.push([L + Math.cos(a) * wr, Math.sin(a) * wr]); }
    for (let i = 0; i <= 16; i++) { const a = PI / 2 + (i / 16) * PI; edge.push([-L + Math.cos(a) * wr, Math.sin(a) * wr]); }
    for (const s of [-1, 1]) {
      belt.plate('#26262b', [0, wr, s * wz], edge, 0.28, undefined, 'paint', 0.01);
      for (const x of [-L, 0, L]) belt.cyl('#8d99a5', [x, wr, s * (wz + 0.145)], wr * 0.62, wr * 0.62, 0.02, 'z', 'metal');
    }
    belt.into(tilt, mats);
    const cleats = new T.InstancedMesh(new T.BoxGeometry(0.07, 0.05, 0.32), new T.MeshStandardMaterial({ color: '#4a4a52', roughness: 0.8 }), N * 2);
    cleats.castShadow = true;
    cleats.frustumCulled = false;
    tilt.add(cleats);
    const round = PI * wr, loop = 4 * L + 2 * round, m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), one = new T.Vector3(1, 1, 1), axis = new T.Vector3(0, 0, 1);
    anim.push(() => {
      for (let i = 0; i < N * 2; i++) {
        let d = (((i % N) / N) * loop + rolled * wr) % loop, x: number, y: number, a: number;
        if (d < 0) d += loop;
        // Along the top, round the front, back underneath, round the back.
        if (d < 2 * L) [x, y, a] = [-L + d, 2 * wr, 0];
        else if (d < 2 * L + round) { const u = (d - 2 * L) / wr; [x, y, a] = [L + Math.sin(u) * wr, wr + Math.cos(u) * wr, -u]; }
        else if (d < 4 * L + round) [x, y, a] = [L - (d - 2 * L - round), 0, PI];
        else { const u = (d - 4 * L - round) / wr; [x, y, a] = [-L - Math.sin(u) * wr, wr - Math.cos(u) * wr, PI - u]; }
        cleats.setMatrixAt(i, m.compose(p.set(x, y, (i < N ? -1 : 1) * wz), q.setFromAxisAngle(axis, a), one));
      }
      cleats.instanceMatrix.needsUpdate = true;
    });
  } else
    for (const x of [-0.62, 0.62]) for (const s of [-1, 1]) {
      const g = new T.Group(), w = new Build(), width = grippy ? 0.32 : big ? 0.3 : pontoons ? 0.36 : 0.22;
      if (pontoons) w.ring('#ffd166', [0, 0, 0], wr * 0.62, wr * 0.38).cyl('#ff9f1c', [0, 0, 0], wr * 0.4, wr * 0.4, width * 0.6, 'z');
      else {
        w.cyl(RUBBER, [0, 0, 0], wr * 0.98, wr * 0.98, width, 'z', 'paint', 24).cyl('#c8d0d8', [0, 0, s * width * 0.46], wr * 0.55, wr * 0.55, 0.05, 'z', 'metal');
        const knobs = grippy ? 12 : big ? 10 : 0;
        for (let i = 0; i < knobs; i++) for (const k of [-1, 1]) { const a = (i / knobs) * PI * 2 + k * 0.12; w.box(grippy ? '#6b3f1d' : '#2e2e34', [Math.cos(a) * wr, Math.sin(a) * wr, k * width * 0.24], [0.07, 0.09, width * 0.42], 0.015, [0, 0, a]); }
      }
      // Coloured spokes, so you can see it turning.
      for (const a of [0, PI / 2]) w.box(pontoons ? '#fff3c4' : color, [0, 0, s * (width / 2 + 0.018)], [wr * 0.95, 0.055, 0.03], 0.01, [0, 0, a]);
      w.ball(STEEL, [0, 0, s * (width / 2 + 0.03)], 0.05, 'metal').into(g, mats);
      g.rotation.order = 'YXZ';
      g.position.set(x, wr, s * (wz + (big ? 0.06 : 0)));
      tilt.add(g);
      wheels.push(g);
    }

  // ---- parts
  const mounts: T.Group[] = [];
  // The mast stands on a post; the keel hangs on a fin.
  if (base === 'tower') new Build().cyl('#5a6670', [0, top + 0.22, 0], 0.035, 0.035, 0.45, 'y', 'metal').into(body, mats);
  if (base === 'skiff') new Build().box('#5a6670', [-0.55, y0 - 0.06, 0], [0.3, 0.12, 0.04], 0.01, undefined, 'metal').into(body, mats);
  for (const spot of slotsOf(r)) {
    if (spot === 'wheels') continue;
    const part = r[spot], slot = kindOf(spot);
    if (!part || !(part in PARTS3D)) continue;
    const isTop = slot === 'topFront' || slot === 'topRear', rocket = part === 'booster' || part === 'nitro';
    const g = new T.Group(), inner = new T.Group();
    const roofY = base === 'dome' ? top - 0.12 : top + 0.02;
    if (spot === 'mast') g.position.set(0, top + 0.47, 0);
    else if (spot === 'roofMid') g.position.set(base === 'hauler' ? -0.15 : -0.2, roofY, 0);
    else if (isTop) g.position.set(low ? (slot === 'topFront' ? 0.45 : -0.82) : (slot === 'topFront' ? 1 : -1) * (base === 'tower' ? 0.42 : base === 'skiff' ? 0.2 : 0.45 * hl), roofY, 0);
    else if (spot === 'keel') g.position.set(-0.55, y0 - 0.12, 0);
    else if (slot === 'under') g.position.set(base === 'skiff' ? 0.4 : 0, y0, 0);
    else if (spot === 'chin') g.position.set(hl + 0.02, y0 + 0.08, 0);
    else g.position.set(slot === 'front' ? hl + 0.02 : -hl - 0.02, low ? y0 + 0.2 : base === 'dome' && slot === 'front' ? y0 + 0.4 : y0 + Math.min(0.34, h * 0.6), 0);
    // Rear mounts face backwards; so does anything that pushes from the top or underneath.
    if (slot === 'rear' || (slot !== 'front' && (rocket || part === 'fan' || part === 'waterJet' || part === 'motor'))) g.rotation.y = PI;
    g.add(inner);
    if (isTop && rocket) inner.position.y = 0.2;
    if (slot === 'under' && (rocket || part === 'fan')) { inner.position.y = -0.08; inner.scale.setScalar(0.8); }
    const pb = new Build();
    if (!isTop && slot !== 'under') pb.box(DARK, [0, 0, 0], [0.07, 0.3, 0.6], 0.02, undefined, 'metal');
    PARTS3D[part as keyof typeof PARTS3D]({
      b: pb, g: inner, mats, anim, color, slot, top: isTop,
      piece: (at, f) => { const q = new T.Group(), qb = new Build(); q.position.set(...at); f(qb); qb.into(q, mats); inner.add(q); return q; },
    });
    if (r.lv?.[spot] === 2) {
      // Upgraded: a gold star spins on it.
      const s = new T.Group(), star = Array.from({ length: 10 }, (_, i): [number, number] => { const a = PI / 2 + (i * PI) / 5, q = i % 2 ? 0.05 : 0.11; return [Math.cos(a) * q, Math.sin(a) * q]; });
      new Build().plate(GOLD, [0, 0, 0], star, 0.05, undefined, 'metal', 0.008).into(s, mats);
      s.position.set(isTop || slot === 'under' ? 0 : 0.2, slot === 'under' ? 0.05 : isTop ? 0.62 : 0.42, slot === 'under' ? hw + 0.25 : 0);
      inner.add(s);
      anim.push((d) => (s.rotation.y = d.t * 2.2));
    }
    pb.into(inner, mats);
    (part === 'suspension' || part === 'springLegs' ? tilt : body).add(g);
    mounts.push(g);
  }

  // ---- how it carries itself
  let bob = 0, bobV = 0, pitch = 0, flip = 0, burnt = 0, blink = 2 + Math.random() * 3;
  const animate = (d: Doing) => {
    rolled += (d.speed / wr) * d.dt;
    wheels.forEach((w, i) => { w.rotation.z = -rolled; w.rotation.y = i > 1 ? clamp(d.turn * 0.16, -0.5, 0.5) : 0; });
    // The body rides on springs: it squats when it pulls away, dives when it brakes, and shakes when hit.
    const dt = Math.min(d.dt, 0.03), push = -Math.abs(d.accel) * 0.002 + (d.hit < 0.12 ? 0.05 : 0) + (Math.abs(d.speed) > 1 ? Math.sin(d.t * 23) * 0.008 : 0);
    bobV += ((push - bob) * 170 - bobV * 13) * dt;
    bob += bobV * dt;
    body.position.y = clamp(bob, -0.1, 0.14) + (d.st === ST.ok && Math.abs(d.speed) < 0.3 ? Math.sin(d.t * 26) * 0.004 : 0);
    pitch += (clamp(d.accel * 0.011, -0.13, 0.13) - pitch) * Math.min(1, d.dt * 8);
    body.rotation.z = pitch + Math.sin(d.t * 41) * 0.012 * d.strain;
    body.rotation.x = d.hit < 0.35 ? Math.sin(d.hit * 40) * 0.09 * (1 - d.hit / 0.35) : -d.turn * 0.03;
    // Over it goes, with a hop in the middle.
    const want = d.st === ST.flipped ? 1 : 0;
    flip += Math.sign(want - flip) * Math.min(Math.abs(want - flip), d.dt * 3.2);
    tilt.rotation.x = flip * PI;
    tilt.position.y = flip * (top + 0.02) + Math.sin(flip * PI) * 0.7;
    const dead = d.st === ST.out || d.st === ST.sunk, dazed = d.st === ST.flipped || d.st === ST.stuck || d.st === ST.spin;
    burnt += ((1 - d.health) * 0.75 - burnt) * Math.min(1, d.dt * 3);
    metal.color.copy(paint.color.copy(white).lerp(soot, Math.min(0.85, burnt)));
    paint.roughness = 0.5 + burnt * 0.4;
    eyes.color.set(dead ? '#2a2d36' : dazed ? '#ffb454' : d.health < 0.35 ? '#ff6b6b' : '#7fe7ff');
    blink -= d.dt;
    if (blink < 0) blink = 2 + Math.random() * 4;
    const cross = d.st === ST.boost || (d.health < 0.35 && !dead), open = dead ? 0.25 : blink < 0.12 ? 0.1 : cross ? 1.2 : 1;
    eyeG.forEach((e, i) => { e.scale.y = tall * open; e.rotation.x = cross ? (i ? 0.4 : -0.4) : 0; });
    bulb.visible = !dead && (d.st === ST.ok || Math.sin(d.t * 14) > 0);
    for (const f of anim) f(d);
  };
  return {
    root, height: top, animate,
    strip: () => mounts.splice(0),
    dispose: () => { scrap(root); Object.values(mats).forEach((m) => m.dispose()); eyes.dispose(); lamp.dispose(); },
  };
}
