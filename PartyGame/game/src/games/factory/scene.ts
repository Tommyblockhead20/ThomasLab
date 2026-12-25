import * as T from 'three';
import type { FactoryView } from '../../../server/games/factory';
import { direction, parts, machinesFor, layoutKey, name, ownedPerks, type Floor } from '../../../shared/factory/sim';
import { group, kit, item, person, helmets, pi, type Kit } from './models';
import { shell, stations, local, BELT, DOCK } from './workshop';
import { decorate, footwear, type Decor } from './decor';
import {
  activePieces,
  distance,
  pieceCenter,
  station,
  PIECES,
  type Piece,
  type Point,
  type Trip,
} from '../../../shared/factory/travel';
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
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 80);
  camera.position.set(0, 16.5, 14);
  camera.lookAt(0, 0.5, 0);
  const sun = new T.DirectionalLight(0xfff3d3, 2.15);
  sun.position.set(-6, 12, 4);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 30 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(v0.floors.length > 2 ? 640 : 1024);
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.038;
  sun.shadow.intensity = 0.55;
  const sky = new T.HemisphereLight(0xfffaff, 0xffd4b6, 1.55);
  scene.add(sun, sky);
  // Lamps for the evening. They light the floor in warm pools once the sun has gone.
  const lamps = [-4.5, 4.5].map((x) => {
    const l = new T.PointLight(0xffc06a, 0, 15, 1.3);
    l.position.set(x, 4.4, 0.6);
    scene.add(l);
    return l;
  });
  let night = -1;
  /** `t`: 0 opening time to 1 closing time; `dark`: 0 day to 1 the middle of the night. */
  function daylight(t: number, dark: number, ease: boolean) {
    night = night < 0 || !ease ? dark : night + (dark - night) * 0.03;
    const low = Math.pow(Math.abs(t - 0.45) / 0.55, 2);
    sun.color.setHex(0xfff3d3).lerp(warm.setHex(t < 0.45 ? 0xffd9a0 : 0xff9d5c), Math.min(1, low * 0.9)).lerp(warm.setHex(0x7f9cff), night);
    sun.position.set(-9 + t * 18, 12 - low * 4, 4);
    sun.intensity = 2.15 * (1 - night * 0.86);
    sky.color.setHex(0xfffaff).lerp(warm.setHex(0x6d83d8), night * 0.8);
    sky.intensity = 1.55 * (1 - night * 0.66);
    const on = Math.max(night, t > 0.8 ? (t - 0.8) * 2.2 : 0);
    lamps.forEach((l) => (l.intensity = on * 48));
  }
  const warm = new T.Color();
  shell(k, scene, index);
  // Stations are rebuilt whenever the crew moves something (or a new tool arrives).
  const equipment = group(scene);
  let built = '';
  let rig = stations(k, equipment, index, floor, machinesFor(floor.set));
  // Everything the crew has bought stands on its floor; the pieces it has just bought bounce in.
  const extras = group(scene);
  let decor: Decor | undefined, dressed: string | null = null, had: string[] = [];
  const shoes = new Map<T.Object3D[], T.Object3D[]>();
  function dress(f: Floor) {
    const owned = ownedPerks(f), key = owned.join() + layoutKey(f) + f.set;
    if (key === dressed) return;
    const first = dressed === null;
    dressed = key;
    decor?.dispose();
    extras.clear();
    decor = decorate(k, extras, index, f, (parent, kind) => item(k, parent, kind), (p) => !first && !had.includes(p));
    had = owned;
    const pair = owned.includes('skates') ? 'skates' : owned.includes('shoes') ? 'shoes' : null;
    for (const w of workers) {
      shoes.get(w.feet)?.forEach((s) => s.removeFromParent());
      shoes.delete(w.feet);
      if (pair) shoes.set(w.feet, footwear(k, w.feet, pair));
    }
  }
  function rebuild(f: Floor) {
    const key = layoutKey(f) + f.set + f.perks.includes('twin');
    if (key === built) return;
    built = key;
    equipment.clear();
    rig = stations(k, equipment, index, f, machinesFor(f.set));
  }
  const models = new Map<string, T.Mesh>();
  function load(parent: T.Object3D, kind: string, at: T.Vector3, scale = 1) {
    if (!models.has(kind)) models.set(kind, item(k, new T.Group(), kind));
    const mesh = models.get(kind)!.clone();
    mesh.position.copy(at);
    mesh.scale.setScalar(scale);
    parent.add(mesh);
    return mesh;
  }
  const workers = floor.ids.map((_, n) => {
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
    lastSold = 0;
  const outgoing: string[] = [];
  /** Sold toys ride off the end of the dock, whichever way they got there. */
  const leaving: { mesh: T.Object3D; from: number; at: T.Vector3 }[] = [];
  const parade = group(scene);
  const beltOf = (i: number) => ('belt' + i) as Piece;
  /** Where a part waits to be collected at a station (the tray at its front, or on top). */
  function tray(f: Floor, place: string, side = 0): T.Vector3 {
    const p = (PIECES as readonly string[]).includes(place) ? (place as Piece) : null;
    if (!p) {
      const [x, z] = station(f, place);
      return new T.Vector3(x, 1, z);
    }
    if (p === 'Saw' || p === 'Press' || p === 'Lathe') return local(f, p, side * 0.62, 1.3, 0.85);
    if (p === 'Bender') return local(f, p, side * 0.55, 1.4, 0.8);
    if (p === 'Rack') return local(f, p, 0, 1.25, 0);
    return local(f, p, 0, 1.6, 0);
  }
  function refresh(f: Floor, v: FactoryView) {
    const key = [v.match, v.slot, f.version, layoutKey(f)].join('/');
    if (serial === key) return;
    rebuild(f);
    const first = !serial.startsWith(v.match + '/');
    serial = key;
    display.clear();
    toys.length = 0;
    pickups.length = dispatched.length = animations.length = 0;
    const dock = local(f, 'Dock', 0, 0.9 / DOCK, -1.2);
    const tools = machinesFor(f.set);
    const bins: Record<string, number> = Object.fromEntries(tools.map((m) => [m, 0]));
    for (const machine of tools) {
      const input = f.inputs[machine];
      if (input) load(display, input, local(f, machine as Piece, 0, 1.6, 0), 0.75);
    }
    f.stock.forEach((p) => {
      const m = parts[p].machine;
      if (m === 'Molder' || m === 'Sewing') load(display, p, local(f, m, 0, 2.5, 0.4), 0.75);
      else load(display, p, tray(f, m, bins[m]++ ? 1 : -1), 0.8);
    });
    f.rack.forEach((p, n) => load(display, p, local(f, 'Rack', 0, 1.25 + n * 0.7, 0), 1));
    f.bays.forEach((b, i) => {
      const shipping = Object.values(f.trips).find((j) => j.bay === i && j.to === 'Dock');
      if (i >= 2) {
        const items = [...b.loaded, ...b.raw];
        items.forEach((part, n) =>
          load(display, part, local(f, ('counter' + (i - 2)) as Piece, (n - (items.length - 1) / 2) * 0.83, 1.07, 0), 0.62),
        );
        return;
      }
      const belt = beltOf(i),
        d = direction(f, i);
      const line = rig.lines[i];
      if (!line) return;
      const at = (x: number, z = 0) => local(f, belt, x, 0.95, z);
      const fast = f.driver === i && v.slot > 0 && b.ready === v.slot;
      const active = b.ready !== null && (b.ready > v.slot || fast);
      const toy = b.ready === null ? null : load(display, b.product!, at(d * 2.08), 1);
      if (toy) {
        toys.push(toy);
        if (shipping) pickups.push({ mesh: toy, job: shipping });
      }
      const start = (n: number, count: number) => (count === 1 ? 2.05 : 1.64 + (n % 2) * 0.87);
      const incoming =
        active || !toy
          ? b.loaded.map((p, n) => {
              const z = n === 2 ? 0.47 : b.loaded.length === 3 ? -0.41 : 0;
              return load(display, p, at(-d * start(n, b.loaded.length), z), b.loaded.length === 1 ? 0.85 : 0.57);
            })
          : [];
      const [cx] = pieceCenter(f, belt);
      animations.push((progress, reduced) => {
        const t = active ? Math.min(1, progress / (fast ? 0.32 : 1)) : 1;
        line.belt.position.x = active && !reduced ? d * ((t * 12) % 1) * 0.4 : 0;
        line.amber.visible = active && t < 0.94;
        line.green.visible = !!toy && t >= 0.94 && toy.visible;
        if (!active) return;
        incoming.forEach((m, n) => {
          const u = reduced ? 1 : ease((t - 0.08 * n) / 0.33);
          m.position.x = cx - d * start(n, b.loaded.length) * (1 - u) * BELT;
          m.visible = u < 0.93;
        });
        if (toy) {
          const u = reduced ? Number(t >= 0.94) : ease((t - 0.57) / 0.4);
          toy.visible = toy.visible && u > 0;
          toy.scale.setScalar(0.66 + 0.34 * u);
          toy.position.x = cx + d * 2.08 * u * BELT;
          toy.position.y = (0.95 + Math.sin(u * pi) * 0.13) * BELT;
        }
      });
    });
    workers.forEach((w, n) => {
      w.cargo.clear();
      const job = f.trips[f.ids[n]];
      const pos = f.positions[f.ids[n]];
      w.root.position.set(pos[0], 0, pos[1]);
      if (!job || job.op) {
        const held = f.held[f.ids[n]];
        const cargo = held ?? (job?.op === 'pick' ? job.cargo : undefined);
        if (job?.op === 'deliver' && cargo && job.arrival === v.slot + 1) outgoing.push(cargo);
        if (cargo) load(w.cargo, cargo, new T.Vector3(), 0.9);
        return;
      }
      if (job.key.startsWith('build:')) return;
      const kind =
        job.to === 'Dock'
          ? f.bays[job.bay!].product!
          : job.raw
            ? job.raw
            : job.key.startsWith('make:')
              ? job.from
              : job.part!;
      if (job.to === 'Dock') {
        if (job.arrival === v.slot + 1) outgoing.push(kind);
      } else if (job.sourceBay !== undefined || (job.part && !job.key.startsWith('make:'))) {
        const i = job.sourceBay;
        const at =
          i === undefined
            ? tray(f, job.from)
            : i >= 2
              ? local(f, ('counter' + (i - 2)) as Piece, 0, 1.15, 0)
              : local(f, beltOf(i), direction(f, i) * 2.05, 1.1, 0);
        pickups.push({ job, mesh: load(display, kind, at, 0.8) });
      }
      load(w.cargo, kind, new T.Vector3(), job.to === 'Dock' ? 0.87 : 1.11);
    });
  }
  /** The station a trip is heading for, so the worker turns to face it when they arrive. */
  function goal(f: Floor, job: Trip) {
    if (job.op) return job.to;
    if (job.to === 'Dock') return 'Dock';
    return job.bay !== undefined ? name(f, job.bay) : job.to;
  }
  function draw(v: FactoryView, progress: number, time: number, reduced: boolean, panel: HTMLElement) {
    const f = v.floors[index];
    refresh(f, v);
    dress(f);
    decor?.update(time, reduced);
    if (v.phase === 'shift' || v.phase === 'intro') {
      if (f.shipped.length > lastSold && lastSold >= 0)
        f.shipped.slice(lastSold).forEach((s, n) => {
          const at = local(f, 'Dock', 0, 0.9 / DOCK, -0.4);
          leaving.push({ mesh: load(parade, s.product, at, 1.15), from: time + n * 0.35, at });
        });
      lastSold = f.shipped.length;
    }
    for (let n = leaving.length - 1; n >= 0; n--) {
      const { mesh, from, at } = leaving[n], t = (time - from) / 1.6;
      if (t > 1) { mesh.removeFromParent(); leaving.splice(n, 1); continue; }
      const u = Math.max(0, t);
      mesh.position.set(at.x, at.y + (reduced ? 0 : Math.abs(Math.sin(u * pi * 2)) * 0.5 * (1 - u)), at.z + u * u * 6);
      mesh.rotation.y = reduced ? 0 : u * pi * 2;
      mesh.scale.setScalar(1.15 * Math.min(1, (1 - u) * 5));
    }
    const closed = v.phase === 'break' || v.phase === 'vote';
    daylight(v.phase === 'shift' ? Math.max(0, Math.min(1, (v.slot + progress) / v.limit)) : v.phase === 'intro' ? 0.45 : closed ? 1 : 0.1, closed ? 1 : 0, !reduced);
    const tools = machinesFor(f.set);
    const { wheel, ram, spindle, arm } = rig;
    const cutting = f.running.some((r) => parts[r.part].machine === 'Saw');
    const pressing = f.running.some((r) => parts[r.part].machine === 'Press');
    arm.rotation.y =
      !reduced && f.running.some((r) => parts[r.part].machine === 'Bender') ? Math.sin(progress * pi * 2) * 2.5 : 0;
    spindle.rotation.x =
      !reduced && f.running.some((r) => parts[r.part].machine === 'Lathe') ? progress * 24 * pi : 0;
    wheel.rotation.z = reduced ? 0 : cutting ? progress * 32 * pi : 0;
    ram.position.y = 2.04 - (pressing && !reduced ? 0.52 * Math.sin(progress * 4 * pi) ** 2 : 0);
    const [sawX, sawZ] = pieceCenter(f, 'Saw'),
      [pressX, pressZ] = pieceCenter(f, 'Press');
    puffs.forEach((mesh, n) => {
      mesh.visible = !reduced && (cutting || pressing);
      const t = (progress * 6 + n * 0.37) % 1;
      const saw = cutting && (!pressing || n % 2);
      const x = saw ? sawX : pressX,
        z = saw ? sawZ : pressZ;
      mesh.position.set(x + Math.sin(n * 23) * t * 1.2, 1.1 + Math.sin(t * pi) * 0.9, z + 0.4 + t * 0.4);
      mesh.rotation.z = t * 6 + n;
      mesh.scale.setScalar(1 - t);
    });
    toys.forEach((m) => (m.visible = true));
    pickups.forEach(({ mesh, job }) => (mesh.visible = elapsed(job, v.slot, progress) < job.pickup));
    const [, dockZ] = pieceCenter(f, 'Dock');
    dispatched.forEach((mesh, n) => {
      mesh.visible = progress < 0.46 + n * 0.2;
      mesh.position.z = dockZ - 0.7 + progress * 4 - n * 1.27;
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
      else w.root.position.set(f.positions[f.ids[n]][0], 0, f.positions[f.ids[n]][1]);
      w.root.position.x += (n - (floor.ids.length - 1) / 2) * 0.34;
      const heading = Math.atan2(to.x - from.x, to.z - from.z);
      let target = moving ? heading : w.root.rotation.y;
      const stride = moving && !reduced ? Math.sin(time * 16) : 0;
      w.body.position.y = Math.abs(stride) * 0.11;
      w.body.rotation.z = stride * 0.055;
      w.feet.forEach((leg, i) => (leg.rotation.x = (i ? 1 : -1) * stride * 0.62));
      const working = job && timeInTrip >= job.seconds;
      if (working) {
        const [sx, sz] = station(f, goal(f, job));
        if (Math.hypot(sx - w.root.position.x, sz - w.root.position.z) > 0.3)
          target = Math.atan2(sx - w.root.position.x, sz - w.root.position.z);
        if (!reduced) w.body.rotation.z = 0.09 * Math.sin(time * 10);
      }
      const delta = target - w.root.rotation.y;
      w.root.rotation.y += reduced ? delta : Math.atan2(Math.sin(delta), Math.cos(delta)) * 0.27;
      const holding = job?.op ? job.op !== 'run' && job.op !== 'walk' : !!job && !job.key.startsWith('build:');
      const lift = job && holding ? ease((timeInTrip - job.pickup + 0.22) / 0.45) : 0;
      const drop = job ? ease((timeInTrip - (job.arrival - job.start) * 6 + 0.5) / 0.5) : 0;
      const reach = lift * (1 - drop);
      const wrench = working && !holding && !reduced ? Math.sin(time * 12) : 0;
      w.arms.forEach((limb, i) => {
        const swing = (i ? 1 : -1) * stride * 0.56;
        limb.rotation.x =
          working && !holding ? -1.2 + wrench * 0.43 * (i ? 1 : -1) : swing * (1 - reach) - 1.53 * reach;
        limb.rotation.z = (i ? -1 : 1) * reach * 0.14;
      });
      w.head.rotation.x = -0.43 + 0.19 * reach + 0.08 * wrench;
      w.cargo.visible = !!f.held[f.ids[n]] || (carrying && holding);
      w.cargo.position.set(0, 0.59 + 0.45 * reach, 0.75 + 0.31 * drop);
      w.cargo.rotation.z = -w.body.rotation.z * 0.85;
      w.dots.forEach((dot, j) => {
        dot.visible = moving;
        dot.position.lerpVectors(w.root.position, to, (j + 1) / 10);
        dot.position.y = 0.085;
      });
      label('.tw-tag-' + n, w.root.position.clone().add(new T.Vector3(0, 2.4, 0)));
    });
    // Signs float just behind each station.
    const sign = (selector: string, p: Piece, height: number) => {
      const [x, z] = pieceCenter(f, p);
      label(selector, new T.Vector3(x, height, z - 0.75));
    };
    for (const p of activePieces(tools)) {
      if (p.startsWith('belt') || p.startsWith('counter')) continue;
      sign('.tw-' + p.toLowerCase(), p, p === 'Recycle' || p === 'Dock' ? 1.4 : 2.3);
    }
    [0, 1].forEach((i) => {
      const [x, z] = pieceCenter(f, ('counter' + i) as Piece);
      label('.tw-bench-' + (i + 2), new T.Vector3(x, 1.1, z + 0.75));
      const [bx, bz] = pieceCenter(f, beltOf(i));
      label('.tw-bench-' + i, new T.Vector3(bx, 2.4, bz + 0.1));
      // Each belt has its own loading (in) and unloading (out) stop.
      for (const out of [false, true]) {
        const [ex, ez] = station(f, name(f, i) + (out ? ' out' : ''));
        label('.tw-belt-' + (out ? 'out' : 'in') + '-' + i, new T.Vector3(ex, 1.35, ez - 0.75));
      }
    });
  }
  return { scene, camera, draw, dispose: () => { sun.shadow.dispose(); decor?.dispose(); } };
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
  // The in-game Motion setting, not the OS flag (see ui/fx.tsx): Windows with animations off would freeze the whole floor.
  const calm = () => document.documentElement.classList.contains('calm');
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
      // Room above the back wall for whatever stands on it.
      const f = v.floors[i], up = f.line || f.perks.some((k) => k === 'window' || k === 'bell' || k === 'jigs') ? Math.max(0, Math.min(1.5, 8.2 - height / 2)) : 0;
      c.top = height / 2 + up;
      c.bottom = -height / 2 + up;
      c.updateProjectionMatrix();
      c.updateMatrixWorld();
      b.draw(v, progress, now / 1000, calm(), panels[i]);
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
