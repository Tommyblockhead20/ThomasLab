import { randomBytes } from 'node:crypto';
import { cleanStroke, ERASER, MAX_STROKES, strokeInk, trimStroke, type DrawingData, type SavedStroke, type Stroke } from '../../shared/drawing';
import { GameError } from './game';

export interface PadOptions {
  inkMax?: number | null;
  colorCost?: boolean;
  /** Black only: any other pen colour is drawn as black. */
  mono?: boolean;
  maxStrokes?: number;
  /** Start from a copy of another drawing's strokes (used for tampering/touch-ups). */
  base?: Stroke[];
}

interface Pad extends DrawingData {
  owner: string;
  colorCost: boolean;
  mono: boolean;
  maxStrokes: number;
  lastColor?: number;
  createdAt: number;
  firstStrokeAt: number | null;
  saved: Map<string, SavedStroke>;
}

/**
 * Server-side drawing pads. Strokes stream in as they are finished, so ink is authoritative:
 * undo and clear remove strokes from the picture but never refund ink.
 */
export class Pads {
  private pads = new Map<string, Pad>();
  constructor(private onChange: (id: string, owner: string) => void) {}

  create(owner: string, opts: PadOptions = {}): string {
    const id = 'dw_' + randomBytes(6).toString('hex');
    this.pads.set(id, {
      id,
      owner,
      strokes: opts.base ? opts.base.map((s) => ({ ...s, p: s.p.slice() })) : [],
      inkMax: opts.inkMax ?? null,
      inkUsed: 0,
      done: false,
      v: 0,
      colorCost: !!opts.colorCost,
      mono: !!opts.mono,
      maxStrokes: opts.maxStrokes ?? MAX_STROKES,
      createdAt: Date.now(),
      firstStrokeAt: null,
      saved: new Map(),
    });
    return id;
  }

  get(id: string | null | undefined): DrawingData | null {
    if (!id) return null;
    const p = this.pads.get(id);
    return p ? { id: p.id, strokes: p.strokes, inkMax: p.inkMax, inkUsed: p.inkUsed, lastColor: p.lastColor, done: p.done, v: p.v } : null;
  }

  owner(id: string) {
    return this.pads.get(id)?.owner;
  }

  inkLeftFraction(id: string): number {
    const p = this.pads.get(id);
    if (!p || p.inkMax == null) return 1;
    return Math.max(0, 1 - p.inkUsed / p.inkMax);
  }

  isBlank(id: string): boolean {
    return (this.pads.get(id)?.strokes.length ?? 0) === 0;
  }

  firstStrokeAt(id: string) {
    return this.pads.get(id)?.firstStrokeAt ?? null;
  }

  lock(id: string | null | undefined) {
    const p = id ? this.pads.get(id) : undefined;
    if (p && !p.done) {
      p.done = true;
      p.v++;
      this.onChange(p.id, p.owner);
    }
  }

  delete(id: string) {
    this.pads.delete(id);
  }

  private mine(owner: string, id: unknown): Pad {
    const p = typeof id === 'string' ? this.pads.get(id) : undefined;
    if (!p || p.owner !== owner) throw new GameError('That drawing is not yours.');
    return p;
  }

  private editable(p: Pad) {
    if (p.done) throw new GameError('That drawing is already submitted.');
    return p;
  }

  /** Returns the ink used so far. */
  stroke(owner: string, id: unknown, raw: unknown): number {
    return this.saveStroke(owner, id, raw).inkUsed;
  }

  saveStroke(owner: string, id: unknown, raw: unknown, strokeId?: string): SavedStroke {
    const p = this.mine(owner, id);
    const saved = strokeId && p.saved.get(strokeId);
    if (saved) return saved;
    this.editable(p);
    let s = cleanStroke(raw);
    if (!s) throw new GameError('That stroke could not be read.');
    if (s.f && p.inkMax != null) throw new GameError('No fill tool in this game.');
    if (p.mono && s.c !== ERASER) s.c = 0;
    if (p.strokes.length >= p.maxStrokes) throw new GameError('No strokes left.');
    let cost = strokeInk(s, p.colorCost, p.lastColor);
    if (p.inkMax != null && s.c !== ERASER) {
      const left = p.inkMax - p.inkUsed;
      if (left <= 0.05) throw new GameError('Out of ink!');
      if (cost > left) {
        s = trimStroke(s, left);
        if (!s) throw new GameError('Out of ink!');
        cost = left;
      }
    }
    p.strokes.push(s);
    p.inkUsed += cost;
    if (s.c !== ERASER) p.lastColor = s.c;
    p.firstStrokeAt ??= Date.now();
    p.v++;
    const reply = { inkUsed: p.inkUsed, stroke: s };
    if (strokeId) {
      if (p.saved.size >= MAX_STROKES * 2) p.saved.delete(p.saved.keys().next().value!);
      p.saved.set(strokeId, reply);
    }
    this.onChange(p.id, owner);
    return reply;
  }

  undo(owner: string, id: unknown) {
    const p = this.editable(this.mine(owner, id));
    p.strokes.pop();
    p.v++;
    this.onChange(p.id, owner);
  }

  clear(owner: string, id: unknown) {
    const p = this.editable(this.mine(owner, id));
    p.strokes = [];
    p.v++;
    this.onChange(p.id, owner);
  }

  clearAll() {
    this.pads.clear();
  }
}
