import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CREWS, WORKERS } from '../../../shared/factory/crews';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const ink = 0x263449,
  steel = 0x8396ab,
  ivory = 0xfff3cd,
  gold = 0xffba27,
  coral = 0xf24d39;
export const paint = CREWS.map((c) => c.main),
  trim = CREWS.map((c) => c.dark);
export const helmets = WORKERS;
export const pi = Math.PI;
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
// Bake each rigid assembly to one vertex-coloured mesh. No per-bolt draw calls.
export function kit() {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 });
  const cache = new Map<string, T.BufferGeometry>();
  const owned = new Set<T.BufferGeometry>();
  function make(parent: T.Object3D) {
    const chunks: T.BufferGeometry[] = [];
    function piece(shape: T.BufferGeometry, c: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
      const g = shape.index ? shape.toNonIndexed() : shape.clone();
      g.deleteAttribute('uv');
      g.rotateX(rx);
      g.rotateY(ry);
      g.rotateZ(rz);
      g.translate(x, y, z);
      const color = new T.Color(c),
        rgb = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
      g.setAttribute('color', new T.BufferAttribute(rgb, 3));
      chunks.push(g);
    }
    const shape = (key: string, make: () => T.BufferGeometry) => {
      if (!cache.has(key)) cache.set(key, make());
      return cache.get(key)!;
    };
    const box = (
      c: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      r = 0.04,
      rz = 0,
      ry = 0,
    ) => {
      piece(
        shape([w, h, d, r].join(), () => (r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d))),
        c,
        x,
        y,
        z,
        0,
        ry,
        rz,
      );
    };
    const cyl = (c: number, x: number, y: number, z: number, r: number, h: number, axis = 'y', sides = 16) => {
      piece(
        shape('c' + [r, h, sides].join(), () => new T.CylinderGeometry(r, r, h, sides)),
        c,
        x,
        y,
        z,
        axis === 'z' ? pi / 2 : 0,
        0,
        axis === 'x' ? pi / 2 : 0,
      );
    };
    const ball = (c: number, x: number, y: number, z: number, r: number) => {
      piece(
        shape('s' + r, () => new T.SphereGeometry(r, 14, 10)),
        c,
        x,
        y,
        z,
      );
    };
    return {
      box,
      cyl,
      ball,
      finish() {
        const geometry = mergeGeometries(chunks);
        const mesh = new T.Mesh(geometry, material);
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
        owned.add(geometry);
        for (const chunk of chunks) chunk.dispose();
        return mesh;
      },
    };
  }

  // A soft, baked contact patch also works on low-end integrated graphics.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!,
    fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, '#13192bbe');
  fade.addColorStop(0.56, '#13192b68');
  fade.addColorStop(1, '#13192b00');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(canvas);
  const shadowMat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const plane = new T.PlaneGeometry(1, 1);
  function shadow(parent: T.Object3D, x: number, z: number, w: number, d: number) {
    const m = new T.Mesh(plane, shadowMat);
    parent.add(m);
    m.rotation.x = -pi / 2;
    m.scale.set(w, d, 1);
    m.position.set(x, 0.018, z);
    return m;
  }
  return {
    make,
    shadow,
    dispose() {
      for (const g of [...owned, ...cache.values(), plane]) g.dispose();
      map.dispose();
      shadowMat.dispose();
      material.dispose();
    },
  };
}
export type Kit = ReturnType<typeof kit>;

export function item(k: Kit, parent: T.Object3D, kind: string) {
  const { box, cyl, finish } = k.make(parent);
  if (kind === 'rails' || kind === 'sled' || kind === 'heli') {
    for (const z of [-0.34, 0.34]) {
      box(ink, 0, 0.11, z, 1.51, 0.12, 0.12);
      box(steel, 0.75, 0.22, z, 0.34, 0.13, 0.12, 0.03, 0.77);
      for (const x of [-0.4, 0.4]) box(steel, x, 0.24, z, 0.1, 0.32, 0.1);
    }
    if (kind === 'sled') {
      for (const z of [-0.32, 0, 0.32]) box(coral, 0, 0.42, z, 1.33, 0.14, 0.28);
    } else if (kind === 'heli') {
      box(coral, 0.12, 0.74, 0, 1.2, 0.77, 0.8, 0.26);
      box(0x68d9ec, 0.5, 0.79, 0, 0.52, 0.54, 0.75, 0.15);
      box(coral, -0.75, 0.8, 0, 0.91, 0.2, 0.18);
      box(gold, -1.1, 1, 0, 0.18, 0.51, 0.14);
      cyl(ink, 0, 1.21, 0, 0.08, 0.31);
      box(ink, 0, 1.38, 0, 1.96, 0.09, 0.17, 0.03, 0, 0.28);
    }
  } else if (kind === 'rod' || kind === 'hook' || kind === 'crane') {
    const x = kind === 'hook' ? 0 : 0.68;
    if (kind === 'crane') {
      box(gold, -0.08, 0.44, 0, 1.43, 0.36, 0.72);
      box(0x29b6c6, -0.41, 0.81, 0, 0.54, 0.55, 0.63);
      for (const z of [-0.39, 0.39]) for (const dx of [-0.53, 0.33]) cyl(ink, dx, 0.23, z, 0.23, 0.16, 'z');
      box(gold, 0.16, 1.06, 0, 1.41, 0.16, 0.22, 0.04, 0.61);
    }
    if (kind === 'rod') {
      box(0xbe692d, 0, 0.81, 0, 2, 0.11, 0.12, 0.04, 0.78);
      cyl(0x38bcbe, -0.38, 0.45, 0, 0.23, 0.23, 'z');
    }
    const y = kind === 'hook' ? 0.1 : 0.76;
    box(steel, x, y + 0.38, 0, 0.11, 0.74, 0.11);
    box(ink, x + 0.13, y, 0, 0.38, 0.11, 0.11);
    box(ink, x + 0.28, y + 0.12, 0, 0.1, 0.3, 0.11);
  } else if (kind === 'Dowel' || kind === 'body') {
    cyl(kind === 'body' ? 0xffd67b : 0xba7138, 0, 0.29, 0, 0.29, 1.31, 'x');
    for (const x of [-0.54, 0.54]) cyl(0xffbb58, x, 0.29, 0, 0.31, 0.14, 'x');
  } else if (kind === 'hull') {
    box(0x2992c0, 0, 0.18, 0, 1, 0.34, 0.63);
    box(0x52daf7, 0, 0.39, 0, 1.48, 0.16, 0.78);
  } else if (kind === 'plane' || kind === 'wing') {
    const plane = kind === 'plane';
    box(0x23b6ce, 0, 0.12, 0, plane ? 0.56 : 1.5, 0.19, plane ? 1.65 : 0.45);
    if (plane) {
      cyl(gold, 0, 0.43, 0, 0.28, 1.56, 'x');
      box(coral, -0.63, 0.69, 0, 0.3, 0.45, 0.13);
      box(coral, -0.63, 0.43, 0, 0.33, 0.12, 0.81);
      box(ink, 0.82, 0.43, 0, 0.1, 0.86, 0.14);
      cyl(coral, 0.89, 0.43, 0, 0.14, 0.19, 'x');
    }
  } else if (kind === 'fins' || kind === 'rocket') {
    const rocket = kind === 'rocket';
    for (const d of [-1, 1]) box(coral, d * 0.38, 0.33, 0, 0.26, 0.68, 0.24, 0.04, d * 0.47);
    if (rocket) {
      cyl(ivory, 0, 0.78, 0, 0.35, 1.03);
      cyl(gold, 0, 0.28, 0, 0.37, 0.15);
      cyl(ink, 0, 0.92, 0.32, 0.2, 0.08, 'z');
      cyl(0x47cdec, 0, 0.92, 0.37, 0.14, 0.07, 'z');
      for (let n = 0; n < 5; n++) cyl(coral, 0, 1.32 + n * 0.09, 0, 0.35 - 0.069 * n, 0.11);
    }
  } else if (kind === 'prop') {
    for (const d of [-1, 1]) box(ink, 0, 0.49, 0, 1.22, 0.17, 0.15, 0.07, d * 0.74);
    cyl(gold, 0, 0.49, 0, 0.2, 0.23, 'z');
  } else if (kind === 'skids') {
    for (const z of [-0.28, 0.28]) {
      box(0xc87e43, 0, 0.13, z, 1.21, 0.2, 0.18);
      box(0xe5a462, 0.53, 0.23, z, 0.39, 0.2, 0.18, 0, -0.53);
    }
  } else if (kind === 'blank') {
    cyl(0xcc8e4d, 0, 0.12, 0, 0.1, 1.3, 'x');
    cyl(ink, -0.47, 0.12, 0, 0.14, 0.34, 'x');
  } else if (kind === 'tower') {
    cyl(0xe4aa71, 0, 0.43, 0, 0.31, 0.86);
    cyl(ink, 0, 0.01, 0, 0.42, 0.12);
  } else if (kind === 'hub' || kind === 'rotor') {
    cyl(steel, 0, 0.15, 0, 0.34, 0.18, 'y', 12);
    for (const a of [0, pi / 2]) box(gold, 0, 0.27, 0, 0.8, 0.12, 0.15, 0, 0, a);
  } else if (kind === 'wheels') {
    for (const x of [-0.28, 0.28]) {
      cyl(ink, x, 0.33, 0, 0.34, 0.26, 'z');
      cyl(gold, x, 0.33, 0.14, 0.21, 0.06, 'z');
      cyl(steel, x, 0.33, 0.18, 0.09, 0.06, 'z');
    }
  } else if (kind === 'boiler') {
    cyl(coral, 0, 0.38, 0, 0.34, 0.73);
    cyl(ink, 0, 0.78, 0, 0.22, 0.15);
    for (const y of [0.12, 0.63]) cyl(gold, 0, y, 0, 0.37, 0.09);
  } else if (kind === 'boat') {
    box(0x1876b6, 0, 0.18, 0, 1.45, 0.35, 0.7, 0.16);
    box(ivory, 0, 0.4, 0, 1.3, 0.14, 0.61);
    box(gold, -0.14, 0.62, 0, 0.68, 0.38, 0.52);
    box(ink, -0.12, 0.65, 0.27, 0.44, 0.18, 0.04);
    cyl(coral, -0.25, 0.98, 0, 0.13, 0.4);
  } else if (kind === 'cart' || kind === 'train') {
    box(coral, 0, 0.39, 0, 1.5, 0.32, 0.75, 0.09);
    for (const x of [-0.46, 0.46])
      for (const z of [-0.37, 0.37]) {
        cyl(ink, x, 0.22, z, 0.24, 0.16, 'z');
        cyl(gold, x, 0.22, z * 1.23, 0.12, 0.06, 'z');
      }
    if (kind === 'train') {
      box(0x289b92, -0.4, 0.86, 0, 0.62, 0.74, 0.68);
      box(ivory, -0.4, 0.94, 0.35, 0.32, 0.3, 0.06);
      box(coral, -0.4, 1.28, 0, 0.83, 0.13, 0.86);
      cyl(0x2981bd, 0.28, 0.78, 0, 0.32, 0.87, 'x');
      cyl(ink, 0.5, 1.15, 0, 0.12, 0.38);
    } else {
      box(gold, 0, 0.57, 0, 1.5, 0.15, 0.75);
      box(ink, 0.89, 0.67, 0, 0.09, 0.88, 0.1, 0.03, -0.48);
    }
  } else if (kind === 'Plastic' || kind === 'canopy' || kind === 'shell' || kind === 'turtle') {
    const paint = kind === 'turtle' ? 0x83bd43 : 0x44c2ee;
    for (const y of [0.19, 0.34, 0.49]) cyl(paint, 0, y, 0, 0.49 - y * 0.42, 0.17, 'y', 20);
    if (kind === 'turtle') {
      box(0x426f42, 0.44, 0.16, 0, 0.36, 0.27, 0.35);
      for (const x of [-0.28, 0.28]) for (const z of [-0.26, 0.26]) cyl(ink, x, 0.1, z, 0.13, 0.1, 'z');
    }
  } else if (
    kind === 'Fabric' ||
    kind === 'sail' ||
    kind === 'banner' ||
    kind === 'sailboat' ||
    kind === 'glider' ||
    kind === 'windmill' ||
    kind === 'parade' ||
    kind === 'racer'
  ) {
    const paint = kind === 'sailboat' ? 0x228fbe : kind === 'glider' ? 0xf6ac27 : 0xf36486;
    box(paint, 0, 0.16, 0, 1.27, 0.25, 0.64);
    if (kind === 'glider') box(ivory, 0, 0.41, 0, 0.35, 0.14, 1.68);
    else if (kind === 'racer') {
      box(0x79d7f1, 0, 0.44, 0, 0.51, 0.28, 0.47);
      for (const x of [-0.46, 0.46]) for (const z of [-0.34, 0.34]) cyl(ink, x, 0.18, z, 0.17, 0.13, 'z');
    } else if (kind === 'windmill') {
      cyl(ink, 0, 0.59, 0, 0.18, 0.95);
      for (const a of [0.65, 2.22]) box(ivory, 0, 0.98, 0.22, 1.28, 0.19, 0.12, 0, a);
    } else if (kind !== 'Fabric') {
      cyl(ink, 0, 0.48, 0, 0.05, 0.9);
      box(ivory, 0.27, 0.68, 0, 0.53, 0.48, 0.12, 0.02, kind === 'sailboat' ? 0.28 : 0);
    }
  } else if (kind === 'Metal') {
    for (const x of [-0.23, 0.23]) box(steel, x, 0.22, 0, 0.42, 0.39, 0.83);
    box(0xc9dfeb, 0, 0.56, 0, 0.43, 0.32, 0.8);
  } else {
    for (const z of [-0.22, 0.22]) box(0xd58a3c, 0, 0.18, z, 1.15, 0.32, 0.39);
    for (const x of [-0.36, 0.36]) box(kind === 'Timber' ? ink : gold, x, 0.2, 0, 0.13, 0.38, 0.87);
  }
  return finish();
}

export function person(k: Kit, parent: T.Object3D, crew: number, index: number) {
  const root = group(parent),
    body = group(root),
    hat = helmets[index];
  k.shadow(root, 0, 0, 1.8, 1.4);
  const { box, cyl, ball, finish } = k.make(body);
  box(paint[crew], 0, 0.81, 0, 0.85, 0.83, 0.64, 0.19);
  box(ink, 0, 0.63, 0.32, 0.57, 0.36, 0.09);
  box(ivory, 0, 0.91, 0.34, 0.27, 0.13, 0.05);
  const head = group(body, 0, 1.48, 0.06);
  head.rotation.x = -0.43;
  const face = k.make(head);
  face.box([0xffc186, 0xb8704e, 0xe5a272, 0x8a5338][index % 4], 0, 0, 0, 1.04, 0.92, 0.92, 0.21);
  for (const sign of [-1, 1]) {
    face.box(ink, sign * 0.21, 0.02, 0.46, 0.12, 0.22, 0.06, 0.03);
    face.ball(ink, sign * 0.5, 0, 0, 0.17);
  }
  face.box(ink, 0, -0.19, 0.46, 0.18, 0.05, 0.05, 0.018);
  face.cyl(hat, 0, 0.53, 0, 0.6, 0.34);
  face.cyl(hat, 0, 0.38, 0.04, 0.67, 0.11);
  face.box(hat, 0, 0.71, 0, 0.2, 0.13, 1.04);
  face.box(ivory, 0, 0.55, 0.59, 0.28, 0.21, 0.06);
  face.finish();
  finish();
  const feet = [-1, 1].map((sign) => {
    const leg = group(root, sign * 0.22, 0.48, 0);
    const m = k.make(leg);
    m.box(ink, 0, -0.24, 0.06, 0.38, 0.46, 0.62, 0.11);
    m.finish();
    return leg;
  });
  const arms = [-1, 1].map((sign) => {
    const shoulder = group(body, sign * 0.49, 1.12, 0);
    const arm = k.make(shoulder);
    arm.box(trim[crew], 0, -0.21, 0, 0.29, 0.52, 0.36, 0.13);
    arm.ball(ivory, 0, -0.52, 0.09, 0.19);
    arm.finish();
    return shoulder;
  });
  return { root, body, feet, arms, head };
}
