// What the ground looks like: one small painted texture per surface, tiled every 4 metres.
import * as T from 'three';

const S = 256;
type Paint = (c: CanvasRenderingContext2D, rnd: () => number) => void;
function tile(base: string, paint: Paint): T.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  c.fillStyle = base;
  c.fillRect(0, 0, S, S);
  let seed = 7;
  paint(c, () => ((seed = (seed * 16807) % 2147483647) / 2147483647));
  const t = new T.CanvasTexture(cv);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Soft blotches that wrap round the edges, so the tiles don't show. */
const blots = (n: number, r0: number, r1: number, colors: string[]): Paint => (c, rnd) => {
  for (let i = 0; i < n; i++) {
    const x = rnd() * S, y = rnd() * S, r = r0 + rnd() * (r1 - r0);
    c.fillStyle = colors[Math.floor(rnd() * colors.length)];
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      if (x + dx < -r || x + dx > S + r || y + dy < -r || y + dy > S + r) continue;
      c.beginPath();
      c.ellipse(x + dx, y + dy, r, r * (0.6 + rnd() * 0.4), rnd() * 3, 0, Math.PI * 2);
      c.fill();
    }
  }
};
const both = (...p: Paint[]): Paint => (c, r) => p.forEach((f) => f(c, r));
const std = (map: T.Texture, o: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ map, roughness: 0.9, ...o });

const make: Record<string, () => T.MeshStandardMaterial> = {
  flat: () => std(tile('#4b4f66', both(blots(26, 14, 46, ['#51566f40', '#43475c40']), blots(700, 0.6, 1.7, ['#6b7088', '#3a3d50', '#5d627a'])))),
  rough: () => std(tile('#8a6f55', both(blots(40, 10, 40, ['#7a604960', '#99805f60']), blots(260, 1, 4, ['#6b5441', '#a58c6d', '#574333'])))),
  gravel: () => std(tile('#a29b93', blots(1500, 1.4, 4, ['#c4beb6', '#7d7770', '#b1aaa1', '#8f8880']))),
  dock: () => std(tile('#a87549', (c, r) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = ['#b17f52', '#9d6b41', '#a87549'][i % 3]; c.fillRect(i * 32, 0, 32, S); c.fillStyle = '#4e2f1888'; c.fillRect(i * 32, 0, 2.5, S); for (let k = 0; k < 6; k++) { c.fillStyle = '#7c512e55'; c.fillRect(i * 32 + 5 + r() * 22, r() * S, 1.5, 30 + r() * 60); } }
  })),
  ramp: () => std(tile('#a596a2', both(blots(300, 0.8, 2, ['#b9abb6', '#8f818d']), (c) => {
    c.strokeStyle = '#ffd166'; c.lineWidth = 9; c.lineJoin = 'round';
    for (const y of [64, 192]) { c.beginPath(); c.moveTo(92, y - 34); c.lineTo(150, y); c.lineTo(92, y + 34); c.stroke(); }
  }))),
  grass: () => std(tile('#5d8a4a', both(blots(30, 16, 44, ['#68965240', '#517b4150']), blots(420, 0.8, 2.4, ['#6b9a55', '#50783f'])))),
  sand: () => std(tile('#ecd08a', both(blots(24, 14, 40, ['#f3dca055', '#dcbc7355']), blots(600, 0.6, 1.4, ['#c9a65f', '#fbeabb'])))),
  dirt: () => std(tile('#a4704b', both(blots(34, 12, 44, ['#93613f60', '#b5815960']), blots(260, 1, 3.4, ['#7e5133', '#bf8d63'])))),
  mud: () => std(tile('#4f3520', blots(60, 10, 40, ['#3f2917a0', '#604229a0', '#573a2380'])), { roughness: 0.28 }),
  snow: () => std(tile('#f3f8fc', blots(30, 14, 46, ['#ffffffa0', '#dfeaf460']))),
  ice: () => std(tile('#cfe9f7', both(blots(20, 18, 50, ['#e6f6ff80', '#b5dcf080']), (c, r) => {
    c.lineWidth = 1.2;
    for (let i = 0; i < 16; i++) { let x = r() * S, y = r() * S; c.strokeStyle = '#ffffffc0'; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) c.lineTo((x += (r() - 0.5) * 70), (y += (r() - 0.5) * 70)); c.stroke(); }
  })), { roughness: 0.08, metalness: 0.15 }),
  shallow: () => std(tile('#63bfe2', blots(40, 8, 30, ['#8ad6f080', '#4baed480'])), { roughness: 0.15 }),
  belt: () => std(tile('#2f3a42', (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#3d4a54' : '#35414a'; c.fillRect(i * 32, 0, 29, S); c.fillStyle = '#1a2126'; c.fillRect(i * 32 + 29, 0, 3, S); } c.fillStyle = '#ffd166'; for (const y of [64, 192]) { c.beginPath(); c.moveTo(20, y - 16); c.lineTo(52, y); c.lineTo(20, y + 16); c.fill(); } }), { roughness: 0.6 }),
  beltback: () => { const m = surfaceOf('belt').clone(); m.map = m.map!.clone(); m.map.repeat.x = -1; return m; },
  sidebelt: () => std(tile('#413c55', (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#524c6b' : '#494360'; c.fillRect(0, i * 32, S, 29); c.fillStyle = '#231f31'; c.fillRect(0, i * 32 + 29, S, 3); } c.fillStyle = '#ff9f68'; for (const x of [64, 192]) { c.beginPath(); c.moveTo(x - 16, 20); c.lineTo(x, 52); c.lineTo(x + 16, 20); c.fill(); } }), { roughness: 0.6 }),
  magnet: () => std(tile('#4a3b52', (c) => { for (const [x, y] of [[0, 0], [1, 1], [0, 1], [1, 0]]) { const red = (x + y) % 2 === 0; c.fillStyle = red ? '#b23a48' : '#3d5a9e'; c.fillRect(x * 128 + 6, y * 128 + 6, 116, 116); c.fillStyle = red ? '#ff8f9b' : '#a3bdf5'; c.font = '900 70px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(red ? 'N' : 'S', x * 128 + 64, y * 128 + 68); } }), { roughness: 0.4, metalness: 0.3 }),
  lava: () => {
    const map = tile('#e2550c', both(blots(30, 14, 44, ['#ff9a1f', '#ffc53d', '#ff7a14']), blots(22, 16, 40, ['#3a1410', '#54190f', '#2b0f0d'])));
    return std(map, { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.85, roughness: 0.7 });
  },
  log: () => surfaceOf('rough'),
};
const cache = new Map<string, T.MeshStandardMaterial>();
export function surfaceOf(kind: string): T.MeshStandardMaterial {
  let m = cache.get(kind);
  if (!m) cache.set(kind, (m = (make[kind] ?? make.flat)()));
  return m;
}
/** Conveyors run and lava flows. */
export function moveSurfaces(t: number) {
  const b = cache.get('belt'), r = cache.get('beltback'), s = cache.get('sidebelt'), l = cache.get('lava');
  if (b) b.map!.offset.x = (-t * 0.75) % 1;
  if (r) r.map!.offset.x = (-t * 0.75) % 1;
  if (s) s.map!.offset.y = (-t * 0.4) % 1;
  if (l) l.map!.offset.set((t * 0.015) % 1, Math.sin(t * 0.2) * 0.06);
}
