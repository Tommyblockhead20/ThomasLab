import { useEffect, useRef } from 'react';
import type { EventId, PartId } from '../../../shared/botched-rules';

type Ink = CanvasRenderingContext2D;
type Point = [number, number];
type Paint = (ctx: Ink) => void;
const steel = ['#91b5c4', '#e2edf0', '#405967'] as const;
const amber = ['#ee9a37', '#ffd084', '#925233'] as const;
const jade = ['#42a99b', '#8de2c3', '#206b70'] as const;
const coral = ['#db6567', '#ffac94', '#863e51'] as const;
const blue = ['#497ecc', '#a5d1fa', '#2b487b'] as const;
const violet = ['#a084ca', '#d7bfff', '#594377'] as const;
const iron = ['#495057', '#868e96', '#212529'] as const;
type Metal = typeof steel | typeof amber | typeof jade | typeof coral | typeof blue | typeof violet | typeof iron;

function shape(ctx: Ink, color: string, points: Point[], outline = '#132431') {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function trace(ctx: Ink, color: string, width: number, ...points: Point[]) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function disc(ctx: Ink, x: number, y: number, rx: number, ry: number, fill: string, edge = '#172936', width = 1.4) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function casework(ctx: Ink, x: number, y: number, w: number, h: number, depth: number, [front, top, side]: Metal) {
  const a = x + depth, b = y - depth * .65;
  shape(ctx, top, [[x, y], [a, b], [a + w, b], [x + w, y]]);
  shape(ctx, side, [[x + w, y], [a + w, b], [a + w, b + h], [x + w, y + h]]);
  shape(ctx, front, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  trace(ctx, top, 1, [x + 2, y + 2], [x + w - 2, y + 2]);
}

function rotor(ctx: Ink, x: number, y: number, r: number, light: string, rim = '#405967', hub = '#d8e7ec') {
  disc(ctx, x + 4, y - 2, r, r, '#334958');
  disc(ctx, x, y, r, r, rim, '#132431', 2);
  disc(ctx, x, y, r * .77, r * .77, '#1d2d36', light, 1.2);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    const tip: Point = [x + Math.cos(angle) * r * .70, y + Math.sin(angle) * r * .70];
    const bend: Point = [tip[0] - Math.sin(angle) * r * .22, tip[1] + Math.cos(angle) * r * .22];
    shape(ctx, light, [[x, y], tip, bend], '');
  }
  disc(ctx, x, y, r * .24, r * .24, hub);
}

function tire(ctx: Ink, x: number, y: number, r: number, rubber: string, hub: string) {
  disc(ctx, x + 6, y - 2, r * .86, r, '#263846', '#111d24', 2);
  disc(ctx, x, y, r * .79, r, rubber, '#10212b', 2);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    trace(ctx, '#a9bbc2', 1.6, [x + Math.cos(a) * r * .59, y + Math.sin(a) * r * .76], [x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .91]);
  }
  disc(ctx, x, y, r * .42, r * .51, hub);
  disc(ctx, x, y, r * .17, r * .2, '#29414d');
}

function shock(ctx: Ink, x: number, y: number, turns: number, color: string) {
  trace(ctx, '#202f3e', 5, [x + 6, y - 23], [x - 5, y + 19]);
  trace(ctx, '#ccdae0', 2.6, [x + 6, y - 23], [x - 5, y + 19]);
  const points: Point[] = Array.from({ length: turns * 2 + 1 }, (_, i) => [
    x + 5 - i * 10 / (2 * turns) + (i % 2 ? 7 : -7),
    y - 17 + i * 33 / (2 * turns),
  ]);
  trace(ctx, '#26323d', 5.5, ...points);
  trace(ctx, color, 3.3, ...points);
  disc(ctx, x + 6, y - 23, 4, 4, '#afc6d0');
  disc(ctx, x - 5, y + 19, 4, 4, '#afc6d0');
}

function thruster(ctx: Ink, palette: Metal, twin = false) {
  casework(ctx, 34, 20, 25, 17, 10, palette);
  shape(ctx, palette[0], [[25, 21], [40, 20], [40, 38], [25, 39], [17, 34], [17, 26]]);
  disc(ctx, 21, 30, 6, 9, '#203442', palette[1], 2.4);
  disc(ctx, 21, 30, 3, 5, twin ? '#80e4e4' : '#ffc075', '');
  if (twin) {
    shape(ctx, palette[0], [[33, 31], [46, 30], [46, 44], [33, 45]]);
    disc(ctx, 32, 38, 4.6, 7.4, '#203442', palette[1], 2);
    disc(ctx, 32, 38, 2, 4, '#80e4e4', '');
  } else {
    trace(ctx, palette[1], 2.7, [46, 22], [46, 34]);
    trace(ctx, palette[1], 2.7, [52, 22], [52, 34]);
  }
}

/** Chunky treads standing out all round a tire. */
function lugs(ctx: Ink, x: number, y: number, r: number, color: string) {
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7;
    for (const [c, w] of [['#10212b', 5], [color, 2.8]] as const) trace(ctx, c, w, [x + Math.cos(a) * r * .74, y + Math.sin(a) * r * .94], [x + Math.cos(a) * r * .88, y + Math.sin(a) * r * 1.1]);
  }
}

const parts: Record<PartId, Paint> = {
  motor(ctx) {
    casework(ctx, 30, 19, 28, 20, 12, blue);
    for (let x = 39; x < 59; x += 5) trace(ctx, '#b2d6eb', 1.5, [x, 19], [x, 36]);
    rotor(ctx, 29, 30, 13, '#bddceb');
  },
  bigWheels(ctx) {
    tire(ctx, 52, 24, 16, '#394b53', '#f4ad56');
    tire(ctx, 29, 35, 17, '#394b53', '#f4ad56');
  },
  grippy(ctx) {
    for (const [x, y, r] of [[53, 24, 12], [30, 34, 13]] as const) {
      lugs(ctx, x + 5, y - 2, r, '#4f8f7a');
      tire(ctx, x, y, r, '#344f4d', '#92d3af');
      lugs(ctx, x, y, r, '#7bc1a5');
    }
  },
  armor(ctx) {
    casework(ctx, 20, 20, 39, 24, 10, steel);
    shape(ctx, '#6b8b9b', [[25, 25], [54, 25], [50, 38], [29, 38]]);
    for (const x of [24, 55]) for (const y of [23, 41]) disc(ctx, x, y, 1.6, 1.6, '#e8efef');
    trace(ctx, '#e2edf0', 2.2, [34, 31], [44, 31]);
  },
  counterweight(ctx) {
    casework(ctx, 17, 20, 43, 24, 11, amber);
    shape(ctx, '#404550', [[20, 28], [57, 28], [57, 37], [20, 37]], '');
    for (let x = 23; x < 53; x += 10) trace(ctx, '#ffd589', 3, [x, 36], [x + 5, 29]);
  },
  wedge(ctx) {
    shape(ctx, '#688594', [[14, 44], [33, 40], [69, 38], [63, 42], [47, 47]]);
    shape(ctx, '#a9bfcb', [[14, 44], [43, 17], [70, 15], [69, 38], [46, 43]]);
    shape(ctx, '#d3dfe3', [[14, 44], [43, 17], [70, 15], [46, 39]]);
    trace(ctx, '#f1f7f7', 1.8, [16, 43], [46, 39], [68, 17]);
  },
  battery(ctx) {
    casework(ctx, 19, 21, 41, 23, 10, jade);
    casework(ctx, 28, 15, 7, 5, 4, steel);
    casework(ctx, 48, 15, 7, 5, 4, amber);
    shape(ctx, '#e0ffdf', [[39, 23], [32, 33], [39, 33], [36, 41], [48, 29], [41, 29], [44, 23]], '');
  },
  suspension(ctx) {
    casework(ctx, 15, 42, 43, 6, 12, steel);
    shock(ctx, 53, 28, 5, '#ffbc5b');
    shock(ctx, 30, 29, 5, '#ffbc5b');
  },
  floats(ctx) {
    for (const [x, y] of [[25, 18], [12, 32]]) {
      casework(ctx, x + 7, y, 40, 13, 8, amber);
      disc(ctx, x + 8, y + 6, 7, 7, '#ffc877');
      for (const band of [15, 34]) trace(ctx, '#e9f1ee', 3.5, [x + band + 7, y - 3], [x + band, y], [x + band, y + 12]);
    }
  },
  spikes(ctx) {
    casework(ctx, 15, 32, 46, 12, 10, coral);
    for (const x of [22, 36, 50]) {
      shape(ctx, '#dce7e9', [[x - 5, 35], [x + 2, 12], [x + 7, 33]]);
      trace(ctx, '#849aa7', 1.5, [x + 2, 14], [x + 2, 35]);
    }
  },
  riserBlocks(ctx) {
    for (const [x, y] of [[37, 20], [14, 26]]) {
      casework(ctx, x, y, 21, 20, 7, amber);
      for (let n = 0; n < 3; n++) trace(ctx, '#8f5434', 1.8, [x + 4, y + 6 + n * 4], [x + 17, y + 6 + n * 4]);
    }
  },
  booster(ctx) { thruster(ctx, amber); },
  hammer(ctx) {
    trace(ctx, '#142534', 10, [25, 46], [45, 15]);
    trace(ctx, '#e5a254', 5.5, [25, 46], [45, 15]);
    casework(ctx, 30, 11, 29, 14, 9, steel);
    casework(ctx, 28, 11, 7, 15, 5, coral);
    casework(ctx, 53, 11, 8, 15, 5, coral);
  },
  wings(ctx) {
    shape(ctx, '#7098be', [[10, 18], [36, 25], [66, 12], [73, 19], [50, 42], [15, 36]]);
    shape(ctx, '#c7ebf6', [[10, 18], [36, 25], [66, 12], [43, 34], [15, 33]]);
    trace(ctx, '#ee9e57', 3, [17, 23], [36, 29], [59, 18]);
    casework(ctx, 35, 34, 9, 9, 6, steel);
  },
  magnet(ctx) {
    const u: Point[] = [[21, 16], [22, 36], [28, 44], [43, 46], [54, 41], [58, 31], [58, 13]];
    ctx.lineCap = 'butt';
    trace(ctx, '#192b38', 14, ...u);
    trace(ctx, '#df6e72', 10, ...u);
    trace(ctx, '#f9b2a1', 2, [25, 24], [27, 36], [35, 41], [45, 41], [51, 37]);
    ctx.lineCap = 'round';
    casework(ctx, 15, 12, 12, 9, 3, steel);
    casework(ctx, 52, 9, 12, 9, 3, steel);
  },
  treads(ctx) {
    shape(ctx, '#324650', [[19, 25], [54, 16], [65, 19], [72, 32], [62, 42], [24, 47], [13, 38]]);
    shape(ctx, '#73898a', [[19, 29], [53, 22], [61, 25], [65, 32], [59, 37], [23, 42], [18, 37]]);
    for (let i = 0; i < 5; i++) {
      disc(ctx, 25 + i * 7.5, 35 - i * 1.4, 4.2, 5.5, '#b9b091');
      trace(ctx, '#b9c7c1', 1.4, [21 + i * 8, 25 - i * 1.8], [23 + i * 8, 28 - i * 1.8]);
    }
  },
  fan(ctx) {
    casework(ctx, 32, 38, 18, 8, 6, steel);
    rotor(ctx, 39, 25, 19, '#a8ddd7', '#397e81');
  },
  waterJet(ctx) {
    thruster(ctx, jade, true);
    trace(ctx, '#80e6ef', 2, [11, 30], [6, 30], [3, 32]);
    trace(ctx, '#80e6ef', 1.5, [25, 42], [18, 43], [13, 45]);
  },
  nitro(ctx) {
    thruster(ctx, coral);
    casework(ctx, 35, 13, 18, 7, 7, violet);
    trace(ctx, '#ffc290', 2.6, [15, 29], [7, 28], [3, 30]);
    trace(ctx, '#fc8868', 2.2, [15, 34], [9, 37]);
  },
  gyro(ctx) {
    casework(ctx, 25, 35, 27, 9, 9, blue);
    disc(ctx, 41, 26, 18, 17, '#273949', '#d4aeec', 2.7);
    disc(ctx, 41, 26, 9, 15, '#49677a', '#9bd4d8', 2);
    disc(ctx, 41, 26, 14, 6, '#35566c', '#d4aeec', 2);
    disc(ctx, 41, 26, 5, 5, '#efe2ff');
  },
  forcefield(ctx) {
    casework(ctx, 25, 40, 26, 7, 9, violet);
    shape(ctx, '#674d9c', [[41, 6], [61, 18], [55, 37], [41, 44], [24, 32], [21, 18]], '#d5b7fc');
    shape(ctx, '#b392ed', [[41, 12], [54, 21], [48, 33], [41, 38], [31, 29], [28, 21]], '#f0d2fd');
    trace(ctx, '#ebe3ff', 2, [41, 12], [41, 38]);
  },
  pontoons: (ctx) => {
    tire(ctx, 52, 24, 15, '#c98b2b', '#ffe6a3');
    tire(ctx, 29, 35, 16, '#c98b2b', '#ffe6a3');
    for (const [x, y] of [[29, 35], [52, 24]]) trace(ctx, '#fff4d1', 2, [x - 9, y], [x + 9, y]);
  },
  plow: (ctx) => {
    shape(ctx, '#925233', [[12, 46], [22, 14], [66, 12], [70, 44]]);
    shape(ctx, '#ee9a37', [[17, 42], [25, 18], [62, 16], [65, 40]]);
    for (const x of [30, 41, 52]) trace(ctx, '#ffd084', 1.6, [x, 19], [x - 2, 40]);
  },
  springLegs: (ctx) => {
    casework(ctx, 18, 14, 44, 8, 8, violet);
    shock(ctx, 28, 30, 5, '#d7bfff');
    shock(ctx, 54, 30, 5, '#d7bfff');
    for (const x of [22, 48]) shape(ctx, '#594377', [[x, 42], [x + 12, 42], [x + 14, 47], [x - 2, 47]]);
  },
  rotor: (ctx) => {
    casework(ctx, 34, 30, 12, 14, 6, steel);
    trace(ctx, '#405967', 3, [40, 30], [40, 22]);
    disc(ctx, 40, 20, 33, 6, '#e2edf088', '#91b5c4', 1.5);
    trace(ctx, '#e2edf0', 3.5, [9, 22], [71, 18]);
    disc(ctx, 40, 20, 4, 3, '#db6567');
  },
  bumper: (ctx) => {
    casework(ctx, 14, 24, 52, 14, 8, coral);
    for (let x = 20; x < 64; x += 11) trace(ctx, '#ffac94', 3, [x, 26], [x + 5, 36]);
  },
  solar: (ctx) => {
    shape(ctx, '#2b487b', [[10, 34], [32, 14], [72, 14], [56, 34]], '#a5d1fa');
    for (let i = 1; i < 4; i++) trace(ctx, '#a5d1fa', 1, [10 + i * 11.5, 34], [32 + i * 10, 14]);
    trace(ctx, '#a5d1fa', 1, [21, 24], [64, 24]);
    trace(ctx, '#405967', 3, [40, 34], [40, 44]);
  },
  grappler: (ctx) => {
    casework(ctx, 12, 30, 18, 12, 6, steel);
    trace(ctx, '#7f6a55', 2, [28, 34], [52, 22]);
    // A claw: two bent fingers, open at the front.
    for (const [ink, w] of [['#132431', 6.4], ['#e2edf0', 3.6]] as const) {
      trace(ctx, ink, w, [54, 21], [59, 11], [68, 10], [72, 17]);
      trace(ctx, ink, w, [54, 21], [62, 30], [71, 28], [73, 22]);
    }
    disc(ctx, 54, 21, 4, 4, '#91b5c4');
  },
  decoy: (ctx) => {
    shape(ctx, '#f2b6c8', [[22, 44], [24, 22], [56, 22], [58, 44]]);
    disc(ctx, 33, 30, 3.5, 3.5, '#132431');
    disc(ctx, 47, 30, 3.5, 3.5, '#132431');
    trace(ctx, '#132431', 2, [32, 38], [40, 41], [48, 38]);
    trace(ctx, '#8d6e63', 2.5, [40, 22], [40, 10]);
  },
  ballast: (ctx) => {
    casework(ctx, 16, 26, 46, 14, 10, iron);
    trace(ctx, '#ced4da', 2, [32, 21], [40, 14], [48, 21]);
    trace(ctx, '#ced4da', 2.5, [40, 14], [40, 34]);
  },
  overclock: (ctx) => {
    casework(ctx, 20, 18, 38, 22, 6, jade);
    for (let x = 24; x < 58; x += 6) { trace(ctx, '#d6c48a', 1.6, [x, 40], [x, 46]); trace(ctx, '#d6c48a', 1.6, [x, 18], [x, 12]); }
    shape(ctx, '#e0ffdf', [[41, 22], [34, 31], [40, 31], [37, 38], [46, 28], [40, 28], [43, 22]], '');
  },
  remote: (ctx) => {
    trace(ctx, '#405967', 2.4, [27, 25], [22, 8]);
    disc(ctx, 22, 8, 3, 3, '#ffe066');
    casework(ctx, 18, 24, 42, 19, 6, violet);
    disc(ctx, 29, 34, 6, 6, '#263846', '#132431', 1.6);
    disc(ctx, 30, 32, 3.4, 3.4, '#ffac94');
    disc(ctx, 47, 30, 2.8, 2.8, '#db6567');
    disc(ctx, 53, 36, 2.8, 2.8, '#8de2c3');
  },
  minibot: (ctx) => {
    casework(ctx, 26, 24, 28, 14, 8, coral);
    tire(ctx, 30, 40, 5, '#1d1d1f', '#ffac94');
    tire(ctx, 50, 40, 5, '#1d1d1f', '#ffac94');
    trace(ctx, '#405967', 2, [40, 24], [40, 14]);
    disc(ctx, 40, 12, 3, 3, '#ffe066');
    disc(ctx, 49, 29, 2.5, 2.5, '#80e4e4', '');
  },
  oil(ctx) {
    casework(ctx, 22, 16, 32, 20, 9, iron);
    trace(ctx, '#ffd084', 2.4, [25, 26], [51, 26]);
    shape(ctx, '#868e96', [[24, 34], [34, 34], [32, 41], [26, 41]]);
    shape(ctx, '#17131f', [[29, 41], [32, 45.5], [32.6, 48], [31.4, 50.6], [29, 51.6], [26.6, 50.6], [25.4, 48], [26, 45.5]], '#8d7cc0');
  },
  spikeGun(ctx) {
    casework(ctx, 18, 24, 26, 16, 8, coral);
    shape(ctx, '#495057', [[46, 25], [62, 25], [62, 34], [46, 34]]);
    for (const y of [21, 29.5, 38]) shape(ctx, '#e2edf0', [[60, y - 2.5], [74, y], [60, y + 2.5]]);
    disc(ctx, 28, 32, 4, 4, '#ffe066');
  },
  balloon(ctx) {
    trace(ctx, '#d8e7ec', 1.8, [40, 34], [38, 41], [42, 48]);
    disc(ctx, 40, 18, 15, 17, '#ff5d73', '#7d2438', 1.8);
    shape(ctx, '#ff5d73', [[40, 33], [36.5, 38], [43.5, 38]], '#7d2438');
    disc(ctx, 34.5, 11, 3.4, 5, '#ffd0d8', '');
  },
  sail(ctx) {
    trace(ctx, '#8b5e3c', 3.4, [34, 48], [34, 3]);
    shape(ctx, '#f4f1de', [[35, 5], [55, 13], [60, 26], [54, 38], [35, 42]]);
    shape(ctx, '#e07a5f', [[35, 17], [57.5, 19], [60, 26], [58.5, 31], [35, 30]], '');
    casework(ctx, 24, 43, 22, 6, 6, steel);
  },
  repair(ctx) {
    casework(ctx, 18, 24, 36, 20, 9, jade);
    shape(ctx, '#f8f9fa', [[33, 27], [39, 27], [39, 31], [43, 31], [43, 37], [39, 37], [39, 41], [33, 41], [33, 37], [29, 37], [29, 31], [33, 31]], '');
    // An open-ended wrench standing in the box.
    for (const [ink, w, jaw] of [['#132431', 7, 5.4], ['#ced4da', 4.4, 3]] as const) {
      trace(ctx, ink, w, [47, 20], [57, 11]);
      ctx.beginPath();
      ctx.arc(61, 7.6, 4.6, -.1, Math.PI * 1.55);
      ctx.strokeStyle = ink;
      ctx.lineWidth = jaw;
      ctx.stroke();
    }
  },
  sponsor(ctx) {
    shape(ctx, '#ffd166', [[18, 14], [62, 9], [65, 38], [21, 43]]);
    shape(ctx, '#fff3c4', [[23, 19], [57, 15], [59.5, 34], [25, 38]], '');
    disc(ctx, 41, 26.5, 8, 8, '#06d6a0', '#0b6e54');
    trace(ctx, '#fff', 2.2, [44, 22.5], [39, 23.5], [39, 26.5], [43.5, 27], [43, 30.5], [38, 30.5]);
  },
  mystery(ctx) {
    casework(ctx, 22, 18, 32, 26, 10, violet);
    trace(ctx, '#ffe066', 3.6, [33, 26], [36, 23], [41, 24], [42, 28], [38, 31], [38, 34]);
    disc(ctx, 38, 39, 1.8, 1.8, '#ffe066', '');
  },
  flywheel(ctx) {
    casework(ctx, 20, 36, 36, 8, 11, violet);
    rotor(ctx, 38, 25, 17, '#cac8f0', '#685890', '#f5d596');
    disc(ctx, 38, 25, 12, 12, 'transparent', '#bda9eb', .9);
  },
};

function paintPart(ctx: Ink, part: PartId, x: number, y: number, width: number, mounted = false) {
  ctx.save();
  ctx.translate(x - width / 2, y - width * .34);
  ctx.scale(width / 80, width / 80);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (!mounted) disc(ctx, 42, 48, 27, 4, '#0d1d2588', '');
  parts[part](ctx);
  ctx.restore();
}

const partImages = new Map<PartId, string>();

export function MountedPart({ part, width, angle = 0, mirror = false }: { part: PartId; width: number; angle?: number; mirror?: boolean }) {
  let image = partImages.get(part);
  if (!image) {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 108;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    paintPart(ctx, part, 80, 54, 160, true);
    ctx.globalCompositeOperation = 'source-atop';
    const light = ctx.createLinearGradient(0, 0, 0, 108);
    light.addColorStop(0, '#f2e2d315');
    light.addColorStop(.48, '#33485712');
    light.addColorStop(1, '#151f34a0');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 160, 108);
    image = canvas.toDataURL();
    partImages.set(part, image);
  }
  return <image className="bt-mounted-part" href={image} x={-width / 2} y={-width * .34} width={width} height={width * .68}
    transform={`rotate(${angle}) scale(${mirror ? -1 : 1} 1)`} pointerEvents="none" aria-hidden="true" />;
}

const courseColor: Record<EventId, string> = {
  drag: '#f8bc73', obstacle: '#e8ae6e', water: '#6cd6e1', hill: '#a3d59b',
  jump: '#cdb4f0', sumo: '#ffb68d', battle: '#fca0aa', tug: '#f5d089',
  ice: '#bfe6f6', mud: '#b08a5e', marathon: '#9fe0a0',
  splash: '#7fd3e8', river: '#8fc7a0', pass: '#d7ecf7', icesumo: '#c8ecfa', moat: '#88c4d8', mudbrawl: '#c79b6e',
  relay: '#f6e27f', maze: '#b9c6d2', magnet: '#f28b8b', lava: '#ff9a5a', rumble: '#ffc0a0', manual: '#a0e7ff',
  potato: '#f0b45c',
};

function rover(ctx: Ink, x: number, y: number, color: string) {
  shape(ctx, color, [[x - 13, y], [x - 9, y - 9], [x + 8, y - 9], [x + 13, y]], '#14222e');
  disc(ctx, x - 7, y + 1, 3.5, 3.5, '#172831', '#bdd0d0', 1);
  disc(ctx, x + 7, y + 1, 3.5, 3.5, '#172831', '#bdd0d0', 1);
  trace(ctx, '#eff3df', 1, [x + 4, y - 6], [x + 7, y - 6]);
}

function paintCourse(ctx: Ink, event: EventId) {
  const ink = courseColor[event];
  const sky = ctx.createLinearGradient(0, 0, 0, 64);
  sky.addColorStop(0, '#223b46');
  sky.addColorStop(1, '#0b1c28');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 110, 64);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 10; y < 64; y += 10) trace(ctx, '#7eabb022', 1, [0, y], [110, y]);
  for (let x = 10; x < 110; x += 10) trace(ctx, '#7eabb022', 1, [x, 0], [x, 64]);
  switch (event) {
    case 'drag':
      shape(ctx, '#3d5059', [[11, 55], [47, 16], [84, 16], [104, 55]], ink);
      for (const [y0, y1] of [[54, 47], [43, 40], [28, 24], [21, 18]]) trace(ctx, '#daf0e3', 1.2 + y0 / 50, [65.5 - (y0 - 16) * .205, y0], [65.5 - (y1 - 16) * .205, y1]);
      // The finish line runs edge to edge, narrowing with the road.
      for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
        const at = (k: number, y: number): Point => { const d = (y - 16) / 39, l = 47 - 36 * d, r = 84 + 20 * d; return [l + (r - l) * k / 10, y]; };
        const y = 30 + j * 4;
        shape(ctx, (i + j) % 2 ? '#e8eee3' : '#1f303b', [at(i, y), at(i + 1, y), at(i + 1, y + 4), at(i, y + 4)], '');
      }
      rover(ctx, 40, 49, '#e1a36c');
      break;
    case 'obstacle':
      shape(ctx, '#6b5348', [[4, 48], [24, 44], [40, 48], [62, 42], [77, 45], [105, 39], [105, 56], [4, 57]], ink);
      shape(ctx, '#b28a65', [[16, 45], [25, 33], [34, 33], [40, 46]]);
      shape(ctx, '#d18a50', [[68, 44], [69, 35], [88, 31], [96, 41]]);
      trace(ctx, '#f3c38b', 1.5, [70, 36], [88, 33]);
      rover(ctx, 50, 40, '#93c9c0');
      break;
    case 'water':
      shape(ctx, '#256779', [[1, 30], [109, 24], [109, 58], [1, 59]], '');
      for (let y = 35; y < 59; y += 8) for (let x = y % 3 * 9 - 10; x < 108; x += 28) {
        trace(ctx, '#6bbbc9', 1.3, [x, y], [x + 5, y - 1.5], [x + 14, y]);
      }
      shape(ctx, '#bd9b70', [[6, 28], [21, 28], [34, 41], [13, 41]], '#e9bc87');
      rover(ctx, 61, 32, '#d5aa71');
      trace(ctx, '#d48e50', 3, [49, 37], [74, 37]);
      trace(ctx, '#f4d084', 1.5, [88, 34], [88, 22], [95, 25], [88, 28]);
      break;
    case 'ice':
      shape(ctx, '#a9d6ea', [[1, 34], [109, 28], [109, 58], [1, 59]], ink);
      trace(ctx, '#ffffff', 1.3, [14, 46], [30, 43]);
      trace(ctx, '#ffffff', 1.3, [70, 50], [92, 46]);
      trace(ctx, '#6aa9c4', 1.5, [36, 40], [44, 44], [40, 49], [49, 47]);
      rover(ctx, 60, 40, '#e1a36c');
      break;
    case 'mud':
      shape(ctx, '#4e3420', [[1, 40], [30, 36], [60, 41], [109, 35], [109, 58], [1, 59]], ink);
      for (const [x, y] of [[18, 48], [46, 52], [80, 47], [96, 53]]) disc(ctx, x, y, 4, 1.6, '#6b4a2b', '', 0);
      rover(ctx, 55, 37, '#93c9c0');
      break;
    case 'marathon':
      shape(ctx, '#3d5059', [[1, 44], [109, 38], [109, 54], [1, 58]], ink);
      for (let x = 8; x < 108; x += 14) trace(ctx, '#daf0e3', 1.5, [x, 51 - x * 0.05], [x + 6, 51 - (x + 6) * 0.05]);
      shape(ctx, '#1f303b', [[78, 14], [96, 14], [96, 26], [78, 26]], ink);
      shape(ctx, '#9fe0a0', [[80, 16], [86, 16], [86, 24], [80, 24]]);
      trace(ctx, ink, 2, [96, 18], [99, 18], [99, 22], [96, 22]);
      rover(ctx, 40, 45, '#d5aa71');
      break;
    case 'hill':
      shape(ctx, '#416351', [[4, 53], [31, 46], [59, 21], [83, 12], [105, 17], [105, 58], [4, 58]], ink);
      trace(ctx, '#6f9971', 1, [9, 55], [37, 50], [63, 28], [86, 19], [101, 22]);
      trace(ctx, '#6f9971', 1, [15, 58], [43, 55], [68, 35], [88, 26], [102, 29]);
      trace(ctx, ink, 2, [83, 14], [83, 5], [93, 8], [83, 11]);
      ctx.save();
      ctx.translate(50, 30);
      ctx.rotate(-.55);
      rover(ctx, 0, 0, '#e6b06a');
      ctx.restore();
      break;
    case 'jump':
      shape(ctx, '#6c6091', [[5, 54], [24, 50], [47, 32], [47, 54]], ink);
      shape(ctx, '#5a5674', [[81, 49], [106, 43], [106, 56], [81, 56]], ink);
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(41, 35);
      ctx.quadraticCurveTo(64, 3, 94, 44);
      ctx.strokeStyle = '#eed1f8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.setLineDash([]);
      rover(ctx, 68, 24, '#d5939d');
      break;
    case 'tug':
      trace(ctx, '#88705d', 4, [7, 49], [103, 49]);
      trace(ctx, ink, 2, [36, 37], [54, 37], [74, 37]);
      trace(ctx, '#f5d5a5', 1.2, [54, 47], [54, 19], [62, 22], [54, 26]);
      rover(ctx, 25, 43, '#d07868');
      rover(ctx, 85, 43, '#78c9bd');
      break;
    case 'splash':
      shape(ctx, '#256779', [[40, 40], [109, 36], [109, 58], [40, 59]], '');
      for (let x = 46; x < 104; x += 16) trace(ctx, '#6bbbc9', 1.3, [x, 47], [x + 5, 45.5], [x + 12, 47]);
      shape(ctx, '#6c6091', [[3, 56], [20, 56], [40, 36], [40, 56]], ink);
      ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(40, 34); ctx.quadraticCurveTo(58, 10, 76, 38);
      ctx.strokeStyle = '#e0f4ff'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.setLineDash([]);
      rover(ctx, 58, 22, '#d5aa71');
      break;
    case 'river':
      shape(ctx, '#256779', [[1, 36], [109, 32], [109, 58], [1, 59]], '');
      shape(ctx, '#4e3420', [[42, 37], [66, 36], [70, 52], [38, 53]], ink);
      for (let x = 6; x < 36; x += 12) trace(ctx, '#6bbbc9', 1.3, [x, 46], [x + 5, 44.5], [x + 10, 46]);
      for (let x = 76; x < 104; x += 12) trace(ctx, '#6bbbc9', 1.3, [x, 46], [x + 5, 44.5], [x + 10, 46]);
      rover(ctx, 54, 40, '#93c9c0');
      break;
    case 'pass':
      shape(ctx, '#416351', [[2, 56], [14, 54], [44, 28], [44, 58], [2, 58]], '');
      shape(ctx, '#a9d6ea', [[44, 28], [109, 26], [109, 58], [44, 58]], ink);
      shape(ctx, '#f4fbff', [[30, 40], [44, 28], [48, 28], [36, 40]]);
      trace(ctx, '#ffffff', 1.3, [60, 38], [80, 37]);
      rover(ctx, 74, 24, '#e1a36c');
      break;
    case 'relay':
      shape(ctx, '#3d5059', [[1, 44], [109, 38], [109, 54], [1, 58]], ink);
      trace(ctx, '#f6e27f', 2, [55, 52], [55, 38]);
      rover(ctx, 40, 46, '#e1a36c');
      rover(ctx, 70, 44, '#93c9c0');
      trace(ctx, '#ffffff', 1.5, [48, 38], [62, 36]);
      break;
    case 'maze':
      shape(ctx, '#3d5059', [[1, 40], [109, 34], [109, 58], [1, 59]], ink);
      for (const [x0, y, x1] of [[10, 46, 50], [60, 42, 100], [20, 53, 70]] as const) {
        trace(ctx, '#1f303b', 4, [x0, y], [x1, y - 1]);
        for (let x = x0 + 4; x < x1; x += 8) trace(ctx, '#b9c6d2', 1, [x, y - 1], [x + 3, y - 1]);
      }
      rover(ctx, 30, 41, '#d5aa71');
      break;
    case 'magnet':
      shape(ctx, '#3d5059', [[1, 44], [109, 38], [109, 58], [1, 58]], ink);
      // Hanging over the road with both poles pointing down at the robot.
      ctx.lineCap = 'butt';
      trace(ctx, '#192b38', 9, [45, 26], [45, 13], [49, 8], [59, 8], [63, 13], [63, 26]);
      trace(ctx, '#df6e72', 6, [45, 25], [45, 13], [49, 8], [59, 8], [63, 13], [63, 25]);
      for (const x of [45, 63]) trace(ctx, '#e2edf0', 6, [x, 20], [x, 25]);
      ctx.lineCap = 'round';
      for (const [x, lean] of [[45, 2], [63, -2]]) for (const k of [-1, 1]) trace(ctx, '#f9b2a1aa', 1.2, [x + k * 2, 28], [x + k * 2 + lean, 33]);
      rover(ctx, 54, 44, '#93c9c0');
      break;
    case 'lava':
      shape(ctx, '#a9d6ea', [[1, 40], [50, 37], [50, 58], [1, 59]], ink);
      shape(ctx, '#7a2412', [[50, 37], [109, 33], [109, 58], [50, 58]], '');
      for (const [x, y] of [[64, 46], [82, 52], [96, 42]]) disc(ctx, x, y, 5, 2, '#ff7b2e', '#ffd166', 1);
      rover(ctx, 72, 36, '#e1a36c');
      break;
    case 'potato':
      shape(ctx, '#6b4a2b', [[1, 44], [36, 42], [36, 58], [1, 59]], '');
      shape(ctx, '#a9d6ea', [[36, 42], [73, 39], [73, 58], [36, 58]], '');
      shape(ctx, '#7a2412', [[73, 39], [109, 37], [109, 58], [73, 58]], '');
      rover(ctx, 84, 44, '#93c9c0');
      rover(ctx, 28, 47, '#e1a36c');
      disc(ctx, 28, 25, 10, 7, '#b98146', '#f3d19b', 1.5);
      trace(ctx, '#f0e8d6', 1.5, [35, 20], [40, 13]);
      disc(ctx, 41, 12, 3, 3, '#ffd166', '#ff7b2e', 1.5);
      break;
    case 'rumble':
      shape(ctx, '#3d5059', [[1, 46], [109, 40], [109, 56], [1, 58]], ink);
      rover(ctx, 36, 47, '#d07868');
      rover(ctx, 60, 45, '#78c9bd');
      shape(ctx, '#f9d48a', [[46, 30], [49, 37], [55, 35], [52, 41], [48, 40], [45, 36]], '');
      break;
    case 'manual':
      shape(ctx, '#3d5059', [[1, 48], [109, 48], [109, 58], [1, 58]], ink);
      shape(ctx, '#8a5a3c', [[64, 48], [64, 42], [72, 42], [72, 48]]);
      trace(ctx, '#e8b3b3', 3, [88, 36], [104, 36]);
      trace(ctx, '#ffffff88', 1.2, [26, 40], [36, 30], [46, 40]);
      rover(ctx, 38, 34, '#d5939d');
      break;
    case 'icesumo':
    case 'moat':
    case 'mudbrawl':
    case 'sumo':
    case 'battle':
      if (event === 'moat') disc(ctx, 55, 45, 54, 18, '#256779', '#6bbbc9', 1.5);
      disc(ctx, 55, 43, 48, 15, event === 'icesumo' ? '#5d8ea3' : event === 'mudbrawl' ? '#3f2a1a' : '#472f3a', ink, 1.5);
      disc(ctx, 55, 39, 48, 15, event === 'icesumo' ? '#bfe6f6' : event === 'mudbrawl' ? '#5a3d24' : '#77525b', ink, 2);
      disc(ctx, 55, 39, 37, 10, event === 'icesumo' ? '#d9f1fb' : event === 'mudbrawl' ? '#6b4a2b' : '#684856', '#e8b3b3', 1);
      rover(ctx, 34, 42, '#80bebc');
      rover(ctx, 76, 41, '#efa169');
      if (event !== 'sumo' && event !== 'icesumo') {
        shape(ctx, '#f9d48a', [[54, 16], [58, 26], [68, 22], [63, 31], [68, 35], [58, 35], [54, 43], [51, 35], [44, 37], [47, 30], [43, 24], [51, 26]], '');
      } else {
        // Two robots leaning on each other.
        for (const x of [49, 52.5]) trace(ctx, '#facbad', 2, [x, 33], [x + 2.6, 36.5], [x, 40]);
        for (const x of [61, 57.5]) trace(ctx, '#facbad', 2, [x, 33], [x - 2.6, 36.5], [x, 40]);
      }
      break;
  }
}

export function PartArt({ part, size = 68 }: { part: PartId; size?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 160, 108);
    paintPart(ctx, part, 80, 54, 160);
  }, [part]);
  return <canvas ref={canvas} className="bt-part-art" width={160} height={108} style={{ width: size, maxWidth: '100%', height: 'auto' }} aria-hidden="true" />;
}

export function CourseArt({ event, size = 110 }: { event: EventId; size?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    paintCourse(ctx, event);
  }, [event]);
  return <canvas ref={canvas} className="bt-course-art" width={220} height={128} style={{ width: size }} aria-hidden="true" />;
}
