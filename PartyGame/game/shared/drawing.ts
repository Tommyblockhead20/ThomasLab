// Drawing data shared by the drawing pad, the server validator and renderers.
// Coordinates are normalised to a fixed 1000 x 750 canvas so phone size never affects ink.

export const CANVAS_W = 1000;
export const CANVAS_H = 750;
export const PALETTE = ['#1b1b1b', '#e63946', '#1d78d6', '#2a9d3f', '#f4a300', '#8e44ad', '#8b5a2b', '#ffffff'];
export const PALETTE_NAMES = ['Black', 'Red', 'Blue', 'Green', 'Orange', 'Purple', 'Brown', 'White'];
/** Stroke colour index for the eraser: paints paper colour over earlier strokes. Free, and gives no ink back. */
export const ERASER = PALETTE.length;
export const PAPER = '#fffdf7';
export const strokeColor = (c: number) => (c === ERASER ? PAPER : PALETTE[c]);
export const WIDTHS = [6, 12, 24];
/** Canvas pixels of line per unit of ink. 100 units = five canvas widths of line. */
export const INK_PER_UNIT = 50;
/** Extra ink charged whenever a new stroke starts. */
export const STROKE_START_COST = 1;
export const MAX_POINTS_PER_STROKE = 1500;
export const MAX_STROKES = 400;

export interface Stroke {
  /** Palette index. */
  c: number;
  /** Width index. */
  w: number;
  /** Flat list of x,y integer pairs. */
  p: number[];
  /** Fill (paint bucket): floods the area around the single point p with colour c. Unlimited-ink pads only. */
  f?: 1;
}

export interface DrawingData {
  id: string;
  strokes: Stroke[];
  inkMax: number | null;
  inkUsed: number;
  lastColor?: number;
  done: boolean;
  /** Increments each time the drawing changes (used for live refreshes). */
  v: number;
}

export interface SavedStroke { inkUsed: number; stroke: Stroke }

export function strokeLength(p: number[]): number {
  let len = 0;
  for (let i = 2; i + 1 < p.length; i += 2) len += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return len;
}

/** Thicker brushes use more ink. */
export function strokeInk(s: Stroke, colorCost = false, prevColor?: number): number {
  if (s.c === ERASER) return 0;
  if (s.f) return STROKE_START_COST;
  const widthFactor = [1, 1.5, 2.5][s.w] ?? 1;
  let ink = STROKE_START_COST + (strokeLength(s.p) * widthFactor) / INK_PER_UNIT;
  if (colorCost && prevColor !== undefined && prevColor !== s.c && s.c !== ERASER) ink += 2;
  return ink;
}

/** Validates and clamps an incoming stroke. Returns null when unusable. */
export function cleanStroke(raw: unknown): Stroke | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const c = Number(r.c),
    w = Number(r.w);
  if (!Number.isInteger(c) || c < 0 || c > ERASER) return null;
  if (!Number.isInteger(w) || w < 0 || w >= WIDTHS.length) return null;
  if (!Array.isArray(r.p) || r.p.length < 2 || r.p.length > MAX_POINTS_PER_STROKE * 2) return null;
  if (r.f === 1) {
    const x = Number(r.p[0]),
      y = Number(r.p[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || c === ERASER) return null;
    return { c, w, p: [Math.round(Math.min(CANVAS_W, Math.max(0, x))), Math.round(Math.min(CANVAS_H, Math.max(0, y)))], f: 1 };
  }
  const p: number[] = [];
  for (let i = 0; i + 1 < r.p.length; i += 2) {
    const x = Number(r.p[i]),
      y = Number(r.p[i + 1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    p.push(Math.round(Math.min(CANVAS_W, Math.max(0, x))), Math.round(Math.min(CANVAS_H, Math.max(0, y))));
  }
  return { c, w, p };
}

/** Trims a stroke so it consumes at most `budget` ink. */
export function trimStroke(s: Stroke, budget: number): Stroke | null {
  const widthFactor = [1, 1.5, 2.5][s.w] ?? 1;
  let remaining = (budget - STROKE_START_COST) * INK_PER_UNIT / widthFactor;
  if (remaining <= 0) return null;
  const p = [s.p[0], s.p[1]];
  for (let i = 2; i + 1 < s.p.length; i += 2) {
    const seg = Math.hypot(s.p[i] - s.p[i - 2], s.p[i + 1] - s.p[i - 1]);
    if (seg <= remaining) {
      p.push(s.p[i], s.p[i + 1]);
      remaining -= seg;
    } else {
      const f = remaining / seg;
      p.push(Math.round(s.p[i - 2] + (s.p[i] - s.p[i - 2]) * f), Math.round(s.p[i - 1] + (s.p[i + 1] - s.p[i - 1]) * f));
      break;
    }
  }
  return { ...s, p };
}
