import * as T from 'three';
import type { FactoryView } from '../../../server/games/factory';
import { direction, parts, type Floor } from '../../../shared/factory/sim';
import { group, kit, item, person, helmets, pi, ink, steel, type Kit } from './models';
import { workshop, platforms as pads } from './workshop';

import { counterX, distance, station, type Point, type Trip } from '../../../shared/factory/travel';
function elapsed(job: Trip, slot: number, progress: number) {
  return (slot - job.start + progress) * 6;
}
function follow(path: Point[], fraction: number, from: T.Vector3, to: T.Vector3) {
  let left = distance(path) * Math.max(0, Math.min(1, fraction));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      len = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (left <= len || i === path.length - 1) {
      from.set(a[0], 0, a[1]);
      to.set(b[0], 0, b[1]);
      return len ? Math.min(1, left / len) : 1;
    }
    left -= len;
  }
  return 1;
}
const ease = (n: number) => {
  const v = Math.min(1, Math.max(0, n));
  return v * v * (3 - 2 * v);
};
function board(k: Kit, index: number, v0: FactoryView) {
  const floor = v0.floors[index];
  const counters = [counterX(floor, 0), counterX(floor, 1)];
  const platforms = [...pads];
  if (floor.swapped) platforms.reverse();
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 80);
  camera.position.set(0, 16.5, 14);
  camera.lookAt(0, 0.5, 0);
  const sun = new T.DirectionalLight(0xfff3d3, 2.15);
  sun.position.set(-6, 12, 4);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 30 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.038;
  sun.shadow.intensity = 0.55;
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffd4b6, 1.55));
  const { wheel, ram, spindle, lines, arm, stores } = workshop(k, scene, index, floor.set > 0, counters);
  if (floor.driver !== null) {
    const tool = k.make(scene),
      x = platforms[floor.driver] + 0.62;
    tool.cyl(ink, x, 2.95, 4.6, 0.12, 0.84);
    tool.box(0xffbb25, x - 0.22, 3.35, 4.6, 0.74, 0.36, 0.4);
    tool.cyl(steel, x - 0.5, 3.09, 4.6, 0.07, 0.38);
    tool.finish();
  }
  const models = new Map<string, T.Mesh>();
  function load(parent: T.Object3D, kind: string, x: number, y: number, z: number, scale = 1) {
    if (!models.has(kind)) models.set(kind, item(k, new T.Group(), kind));
    const mesh = models.get(kind)!.clone();
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    parent.add(mesh);
    return mesh;
  }
  const workers = [0, 1].map((n) => {
    const seat = v0.seats.indexOf(floor.ids[n]);
    const w = person(k, scene, index, seat);

    const cargo = group(w.body, 0, 0.83, 0.83);
    const ring = k.make(w.root);
    ring.cyl(helmets[seat], 0, 0.034, 0, 0.72, 0.026);
    ring.cyl(0x394251, 0, 0.056, 0, 0.592, 0.023);
    ring.finish();
    const dots = Array.from({ length: 9 }, () => {
      const b = k.make(scene);
      b.cyl(helmets[seat], 0, 0, 0, 0.09, 0.026, 'y', 8);
      return b.finish();
    });
    return { ...w, cargo, dots, origin: new T.Vector3(), end: new T.Vector3() };
  });
  const display = group(scene),
    toys: T.Object3D[] = [];
  const pickups: { mesh: T.Object3D; job: Trip }[] = [];
  const dispatched: T.Object3D[] = [];
  const animations: ((progress: number, reduced: boolean) => void)[] = [];
  const puffs = Array.from({ length: 10 }, (_, n) => {
    const b = k.make(scene);
    b.box(n % 2 ? 0xffc533 : 0xfff4ad, 0, 0, 0, 0.11, 0.19, 0.11, 0);
    return b.finish();
  });
  let serial = '',
    lastScore = 0;
  const outgoing: string[] = [];
  function refresh(f: Floor, v: FactoryView) {
    const key = [v.match, v.slot, f.swapped, f.rackLeft, ...f.reversed].join('/');
    platforms[0] = pads[Number(f.swapped)];
    platforms[1] = -platforms[0];
    if (serial === key) return;
    stores.scale.x = f.rackLeft ? -1 : 1;

    const first = !serial.startsWith(v.match + '/');
    serial = key;
    display.clear();
    toys.length = 0;
    pickups.length = dispatched.length = animations.length = 0;
    if (!first && f.score > lastScore)
      outgoing.forEach((kind, n) => {
        dispatched.push(load(display, kind, 0, 0.9, 3.9 - n * 1.3, 1.24));
      });
    lastScore = f.score;
    outgoing.length = 0;
    const bins: Record<string, number> = { Saw: 0, Press: 0, Lathe: 0, Bender: 0 };
    f.stock.forEach((p) => {
      const m = parts[p].machine;
      if (m === 'Bender') {
        load(display, p, -7.35 + (bins[m]++ ? 0.51 : -0.51), 1.22, 1.16, 0.75);
        return;
      }
      load(display, p, station(f, m)[0] + (bins[m]++ ? 0.62 : -0.62), 1.21, -3.84, 0.9);
    });
    f.rack.forEach((p, n) => load(display, p, station(f, 'Rack')[0], 1 + n * 0.57, -4.77, 1.1));
    f.bays.forEach((b, i) => {
      const shipping = Object.values(f.trips).find((j) => j.bay === i && j.to === 'Dock');
      if (i >= 2) {
        b.loaded.forEach((part, n) =>
          load(display, part, counters[i - 2] + (n - (b.loaded.length - 1) / 2) * 0.83, 1.07, 0, 0.72),
        );
        return;
      }
      const center = platforms[i],
        d = -direction(f, i);
      const line = lines.find((l) => l.d === Math.sign(center))!;
      line.arrows.rotation.y = d === 1 ? pi : 0;
      const fast = f.driver === i && v.slot > 0 && b.ready === v.slot;
      const active = b.ready !== null && (b.ready > v.slot || fast);
      const toy = b.ready === null ? null : load(display, b.product!, center - d * 2.08, 0.95, 4.59, 1.18);
      if (toy) {
        toys.push(toy);
        if (shipping) pickups.push({ mesh: toy, job: shipping });
      }
      const incoming =
        active || !toy
          ? b.loaded.map((p, n) => {
              const x = center + d * (b.loaded.length === 1 ? 2.05 : 1.64 + (n % 2) * 0.87);
              const z = 4.59 + (n === 2 ? 0.47 : b.loaded.length === 3 ? -0.41 : 0);
              return load(display, p, x, 0.95, z, b.loaded.length === 1 ? 1 : 0.67);
            })
          : [];
      animations.push((progress, reduced) => {
        const t = active ? Math.min(1, progress / (fast ? 0.32 : 1)) : 1;
        line.belt.position.x = active && !reduced ? -d * ((t * 12) % 1) * 0.4 : 0;
        line.amber.visible = active && t < 0.94;
        line.green.visible = !!toy && t >= 0.94 && toy.visible;
        if (!active) return;
        incoming.forEach((m, n) => {
          const u = reduced ? 1 : ease((t - 0.08 * n) / 0.33);
          const start = 1.64 + (n % 2) * 0.87;
          m.position.x = center + d * start * (1 - u);
          m.visible = u < 0.93;
        });
        if (toy) {
          const u = reduced ? Number(t >= 0.94) : ease((t - 0.57) / 0.4);
          toy.visible = toy.visible && u > 0;
          toy.scale.setScalar(0.78 + 0.4 * u);
          toy.position.x = center - d * 2.08 * u;
          toy.position.y = 0.95 + Math.sin(u * pi) * 0.13;
        }
      });
    });
    workers.forEach((w, n) => {
      w.cargo.clear();
      const job = f.trips[f.ids[n]];
      const pos = f.positions[f.ids[n]];
      w.root.position.set(pos[0], 0, pos[1]);
      if (!job) return;
      if (job.key.startsWith('build:')) return;
      const kind = job.to === 'Dock' ? f.bays[job.bay!].product! : job.key.startsWith('make:') ? job.from : job.part!;
      if (job.to === 'Dock') {
        if (job.arrival === v.slot + 1) outgoing.push(kind);
      } else if (job.part && !job.key.startsWith('make:')) {
        if (job.sourceBay !== undefined) {
          const i = job.sourceBay;
          const x = i >= 2 ? counters[i - 2] : platforms[i] - direction(f, i) * 2.05;
          pickups.push({ job, mesh: load(display, kind, x, 1.05, i >= 2 ? 0 : 4.59, 0.8) });
          return;
        }
        const [x] = station(f, job.from);
        pickups.push({
          job,
          mesh: load(
            display,
            kind,
            job.from === 'Bender' ? -7.35 : x,
            1.26,
            job.from === 'Bender' ? 1.16 : job.from === 'Rack' ? -4.73 : -3.81,
            1,
          ),
        });
      }
      load(w.cargo, kind, 0, 0, 0, job.to === 'Dock' ? 0.87 : 1.11);
    });
  }
  function draw(v: FactoryView, progress: number, time: number, reduced: boolean, panel: HTMLElement) {
    const f = v.floors[index];
    refresh(f, v);
    const cutting = f.running.some((r) => parts[r.part].machine === 'Saw');
    const pressing = f.running.some((r) => parts[r.part].machine === 'Press');
    arm.rotation.y =
      !reduced && f.running.some((r) => parts[r.part].machine === 'Bender') ? Math.sin(progress * pi * 2) * 2.5 : 0;
    spindle.rotation.x =
      !reduced && f.running.some((r) => parts[r.part].machine === 'Lathe') ? progress * 24 * pi : 0;
    wheel.rotation.z = reduced ? 0 : cutting ? progress * 32 * pi : 0;
    ram.position.y = 2.04 - (pressing && !reduced ? 0.52 * Math.sin(progress * 4 * pi) ** 2 : 0);
    puffs.forEach((mesh, n) => {
      mesh.visible = !reduced && (cutting || pressing);
      const t = (progress * 6 + n * 0.37) % 1;
      const x = cutting && (!pressing || n % 2) ? -4.9 : 4.9;
      mesh.position.set(x + Math.sin(n * 23) * t * 1.45, 1.4 + Math.sin(t * pi) * 1.13, -4.09 + t * 0.48);
      mesh.rotation.z = t * 6 + n;
      mesh.scale.setScalar(1 - t);
    });
    toys.forEach((m) => (m.visible = true));
    pickups.forEach(({ mesh, job }) => (mesh.visible = elapsed(job, v.slot, progress) < job.pickup));
    dispatched.forEach((mesh, n) => {
      mesh.visible = progress < 0.46 + n * 0.2;
      mesh.position.z = 3.9 + progress * 6 - n * 1.27;
      mesh.rotation.y = progress * 0.5;
    });
    animations.forEach((run) => run(progress, reduced));
    toys.forEach((m) => (m.rotation.y = reduced ? 0 : Math.sin(time * 2) * 0.18));
    function label(selector: string, point: T.Vector3) {
      const node = panel.querySelector<HTMLElement>(selector);
      if (!node) return;
      const pos = point.clone().project(camera);
      node.style.left = 50 + 50 * pos.x + '%';
      node.style.top = 50 - 50 * pos.y + '%';
    }
    workers.forEach((w, n) => {
      const job = f.trips[f.ids[n]];
      const timeInTrip = job ? elapsed(job, v.slot, progress) : 0;
      const carrying = !!job && timeInTrip >= job.pickup;
      const from = w.origin,
        to = w.end;
      const step = !job
        ? 1
        : carrying
          ? follow(job.haul, (timeInTrip - job.pickup - 0.25) / (job.seconds - job.pickup - 0.25), from, to)
          : follow(job.approach, timeInTrip / job.pickup, from, to);
      const moving = !!job && step > 0 && step < 1 && from.distanceTo(to) > 0.1;
      if (job) w.root.position.lerpVectors(from, to, step);
      else w.root.position.x = f.positions[f.ids[n]][0];
      w.root.position.x += n ? 0.32 : -0.32;
      const heading = Math.atan2(to.x - from.x, to.z - from.z);
      let target = moving ? heading : 0;
      const stride = moving && !reduced ? Math.sin(time * 16) : 0;
      w.body.position.y = Math.abs(stride) * 0.11;
      w.body.rotation.z = stride * 0.055;
      w.feet.forEach((leg, i) => (leg.rotation.x = (i ? 1 : -1) * stride * 0.62));
      const working = job && timeInTrip >= job.seconds;
      if (working) {
        target =
          job.to === 'Dock' || job.to.endsWith('belt')
            ? 0
            : job.to === 'Bender'
              ? -pi / 2
              : job.to === 'Recycle'
                ? pi / 2
                : pi;
        if (!reduced) w.body.rotation.z = 0.09 * Math.sin(time * 10);
      }
      const delta = target - w.root.rotation.y;
      w.root.rotation.y += reduced ? delta : Math.atan2(Math.sin(delta), Math.cos(delta)) * 0.27;
      const holding = !!job && !job.key.startsWith('build:');
      const lift = job && holding ? ease((timeInTrip - job.pickup + 0.22) / 0.45) : 0;
      const drop = job ? ease((timeInTrip - (job.arrival - job.start) * 6 + 0.5) / 0.5) : 0;
      const reach = lift * (1 - drop);
      const wrench = working && !holding && !reduced ? Math.sin(time * 12) : 0;
      w.arms.forEach((arm, i) => {
        const swing = (i ? 1 : -1) * stride * 0.56;
        arm.rotation.x =
          working && !holding ? -1.2 + wrench * 0.43 * (i ? 1 : -1) : swing * (1 - reach) - 1.53 * reach;
        arm.rotation.z = (i ? -1 : 1) * reach * 0.14;
      });
      w.head.rotation.x = -0.43 + 0.19 * reach + 0.08 * wrench;
      w.cargo.visible = carrying && holding;
      w.cargo.position.set(0, 0.59 + 0.45 * reach, 0.75 + 0.31 * drop);
      w.cargo.rotation.z = -w.body.rotation.z * 0.85;
      w.dots.forEach((dot, j) => {
        dot.visible = moving;
        dot.position.lerpVectors(w.root.position, to, (j + 1) / 10);
        dot.position.y = 0.085;
      });
      label('.tw-tag-' + n, w.root.position.clone().add(new T.Vector3(0, 2.4, 0)));
    });
    for (const name of ['Saw', 'Lathe', 'Rack', 'Press'])
      label(
        name === 'Rack' ? '.tw-stock' : '.tw-' + name.toLowerCase(),
        new T.Vector3(station(f, name)[0], 3.1, -5.66),
      );
    if (f.set) label('.tw-bender', new T.Vector3(-7.35, 2.48, -0.16));
    counters.forEach((x, i) => label('.tw-bench-' + (i + 2), new T.Vector3(x, 1.1, 0.85)));
    label('.tw-dock', new T.Vector3(0, 1, 5.75));
    platforms.forEach((x, n) => label('.tw-bench-' + n, new T.Vector3(x, 2.59, 4.74)));
  }
  return { scene, camera, draw, dispose: () => sun.shadow.dispose() };
}

export function startScene(
  canvas: HTMLCanvasElement,
  panels: HTMLElement[],
  get: () => { view: FactoryView; at: number; paused: boolean },
  fail: () => void,
) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) throw Error('WebGL 2 unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const k = kit();
  const boards = panels.map((_, i) => board(k, i, get().view));
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.setScissorTest(true);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0,
    dirty = true,
    last = -1;
  const observer = new ResizeObserver(() => (dirty = true));
  observer.observe(canvas);
  panels.forEach((p) => observer.observe(p));
  let rects: { x: number; y: number; w: number; h: number }[] = [];
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const { view: v, at, paused } = get();
    if (paused && !dirty && last >= at) return;
    if (!dirty && now - last < 1000 / 60 - 1) return;
    last = now;
    if (dirty) {
      const box = canvas.getBoundingClientRect();
      if (!box.width || !box.height) return;
      renderer.setSize(box.width, box.height, false);
      rects = panels.map((panel) => {
        const r = panel.getBoundingClientRect();
        return { x: r.left - box.left, y: box.bottom - r.bottom, w: r.width, h: r.height };
      });
      dirty = false;
    }
    const passed = (v.limit - v.slot) * 6000 - v.remaining + (paused ? 0 : Math.max(0, now - at));
    const progress = Math.max(0, Math.min(1, passed / 6000));
    boards.forEach((b, i) => {
      const { x, y, w, h } = rects[i];
      if (!w || !h) return;
      const width = Math.max(18.65, (13.6 * w) / h),
        height = (width * h) / w;
      const c = b.camera;
      c.left = -width / 2;
      c.right = width / 2;
      c.top = height / 2;
      c.bottom = -height / 2;
      c.updateProjectionMatrix();
      c.updateMatrixWorld();
      b.draw(v, progress, now / 1000, reduce.matches, panels[i]);
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.render(b.scene, c);
    });
  }
  const lost = (e: Event) => {
    e.preventDefault();
    fail();
  };
  canvas.addEventListener('webglcontextlost', lost);
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost', lost);
    boards.forEach((b) => b.dispose());
    k.dispose();
    renderer.dispose();
  };
}
