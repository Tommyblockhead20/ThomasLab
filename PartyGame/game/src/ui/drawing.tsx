// Drawing pad (phone) and drawing viewer (any screen). Strokes are sent to the server as they finish.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CANVAS_H, CANVAS_W, ERASER, MAX_POINTS_PER_STROKE, PALETTE, PAPER, strokeColor, PALETTE_NAMES, strokeInk, WIDTHS, type DrawingData, type SavedStroke, type Stroke } from '../../shared/drawing';
import { getNet, serverNow, TemporaryNetworkError } from '../net';

/** Paint-bucket fill on the canvas as drawn so far. A small tolerance swallows anti-aliased edges. */
function floodFill(ctx: CanvasRenderingContext2D, x0: number, y0: number, hex: string) {
  const { width: W, height: H } = ctx.canvas;
  const x = Math.min(W - 1, Math.max(0, Math.floor(x0))),
    y = Math.min(H - 1, Math.max(0, Math.floor(y0)));
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const n = parseInt(hex.slice(1), 16);
  const fr = (n >> 16) & 255,
    fg = (n >> 8) & 255,
    fb = n & 255;
  const at = (y * W + x) * 4;
  const tr = d[at],
    tg = d[at + 1],
    tb = d[at + 2];
  if (Math.abs(tr - fr) + Math.abs(tg - fg) + Math.abs(tb - fb) < 12) return;
  const TOL = 96;
  const seen = new Uint8Array(W * H);
  const match = (i: number) => Math.abs(d[i * 4] - tr) + Math.abs(d[i * 4 + 1] - tg) + Math.abs(d[i * 4 + 2] - tb) <= TOL;
  const stack = [y * W + x];
  const edge: number[] = [];
  while (stack.length) {
    const i = stack.pop()!;
    if (seen[i]) continue;
    seen[i] = 1;
    if (!match(i)) {
      edge.push(i);
      continue;
    }
    d[i * 4] = fr;
    d[i * 4 + 1] = fg;
    d[i * 4 + 2] = fb;
    d[i * 4 + 3] = 255;
    const px = i % W;
    if (px > 0) stack.push(i - 1);
    if (px < W - 1) stack.push(i + 1);
    if (i >= W) stack.push(i - W);
    if (i < W * (H - 1)) stack.push(i + W);
  }
  // Colour the one-pixel rim the fill stopped at too, so no pale halo is left inside lines.
  for (const i of edge) {
    d[i * 4] = (d[i * 4] + fr) >> 1;
    d[i * 4 + 1] = (d[i * 4 + 1] + fg) >> 1;
    d[i * 4 + 2] = (d[i * 4 + 2] + fb) >> 1;
  }
  ctx.putImageData(img, 0, 0);
}

export function paint(ctx: CanvasRenderingContext2D, strokes: Stroke[], scale: number) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    if (s.f) {
      floodFill(ctx, s.p[0] * scale, s.p[1] * scale, strokeColor(s.c));
      continue;
    }
    ctx.strokeStyle = strokeColor(s.c);
    ctx.fillStyle = strokeColor(s.c);
    ctx.lineWidth = WIDTHS[s.w] * scale;
    if (s.p.length <= 2) {
      ctx.beginPath();
      ctx.arc(s.p[0] * scale, s.p[1] * scale, (WIDTHS[s.w] * scale) / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(s.p[0] * scale, s.p[1] * scale);
    for (let k = 2; k + 1 < s.p.length; k += 2) ctx.lineTo(s.p[k] * scale, s.p[k + 1] * scale);
    ctx.stroke();
  }
}

// ---------- drawing cache: fetch drawings the server says this client may see ----------
const cache = new Map<string, DrawingData>();
const pending = new Set<string>();
const expected = new Map<string, number>();
const subs = new Set<() => void>();
let batch: string[] = [];
let batchTimer: number | null = null;
const MAX_CACHED_DRAWINGS = 240;
let cacheScope = '';
let cacheEpoch = 0;

function syncDrawingCache() {
  const snap = getNet().state.snap;
  const scope = snap ? `${snap.code}:${snap.gameSeq}` : '';
  if (scope === cacheScope) return;
  cacheScope = scope;
  cacheEpoch++;
  cache.clear();
  expected.clear();
  pending.clear();
  batch = [];
  if (batchTimer !== null) window.clearTimeout(batchTimer);
  batchTimer = null;
}

function flushFetch() {
  syncDrawingCache();
  batchTimer = null;
  const ids = batch.splice(0, 40);
  if (!ids.length) return;
  const epoch = cacheEpoch;
  getNet()
    .request<{ drawings: Record<string, DrawingData | null> }>('drawing:get', { ids })
    .then((r) => {
      syncDrawingCache();
      if (epoch !== cacheEpoch) return;
      for (const id of ids) {
        pending.delete(id);
        const d = r.drawings[id];
        if (d && d.v >= (cache.get(id)?.v ?? -1)) {
          cache.delete(id);
          cache.set(id, d);
          if (cache.size > MAX_CACHED_DRAWINGS) cache.delete(cache.keys().next().value!);
        }
        if (d && d.v < (expected.get(id) ?? 0)) requestDrawing(id);
        else if (d) expected.delete(id);
      }
      subs.forEach((s) => s());
    })
    .catch(() => { if (epoch === cacheEpoch) ids.forEach((id) => pending.delete(id)); });
  if (batch.length) batchTimer = window.setTimeout(flushFetch, 50);
}

function requestDrawing(id: string) {
  syncDrawingCache();
  if (pending.has(id)) return;
  pending.add(id);
  batch.push(id);
  if (batchTimer == null) batchTimer = window.setTimeout(flushFetch, 30);
}

/** Returns the drawing, refreshing when `live` (polls while it is being drawn). */
export function useDrawing(id: string | null | undefined, live = false): DrawingData | null {
  syncDrawingCache();
  const epoch = cacheEpoch;
  const [, force] = useState(0);
  useEffect(() => {
    const s = () => force((x) => x + 1);
    subs.add(s);
    return () => {
      subs.delete(s);
    };
  }, []);
  useEffect(() => {
    if (!id) return;
    const net = getNet();
    const refresh = ({ id: changed, v }: { id: string; v: number }) => {
      syncDrawingCache();
      if (epoch !== cacheEpoch) return;
      if (changed !== id || v <= (cache.get(id)?.v ?? -1)) return;
      expected.set(id, Math.max(expected.get(id) ?? 0, v));
      requestDrawing(id);
    };
    net.socket.on('drawing:changed', refresh);
    const c = cache.get(id);
    if (!c || !c.done) requestDrawing(id);
    // Not-live views still re-check (slower) until the drawing is final, so a copy
    // fetched mid-drawing can't stick around half-finished.
    const t = window.setInterval(() => {
      const d = cache.get(id);
      if (!d || !d.done) requestDrawing(id);
      else if (!live) clearInterval(t);
    }, live ? 700 : 1500);
    return () => {
      clearInterval(t);
      net.socket.off('drawing:changed', refresh);
    };
  }, [id, live, epoch]);
  return id ? (cache.get(id) ?? null) : null;
}

/** `replay`: a pencil draws it again, line by line, at the speed of the lines. */
export function DrawingView({ id, live = false, replay = false, className = '', label, strokes: given }: { id?: string | null; live?: boolean; replay?: boolean; className?: string; label?: string; strokes?: Stroke[] }) {
  const d = useDrawing(given ? null : id, live);
  const strokes = given ?? (live || d?.done ? d?.strokes : undefined);
  const ref = useRef<HTMLCanvasElement>(null), pencil = useRef<HTMLSpanElement>(null), playing = useRef(false);
  useEffect(() => {
    const c = ref.current;
    if (!c || !strokes || !replay || document.documentElement.classList.contains('calm')) return;
    const g = c.getContext('2d')!, scale = c.width / CANVAS_W, tip = pencil.current!;
    // Every line's length, plus a moment to move the pencil across to it.
    const HOP = 60, long = strokes.map((s) => { let n = HOP; for (let k = 2; k + 1 < s.p.length; k += 2) n += Math.hypot(s.p[k] - s.p[k - 2], s.p[k + 1] - s.p[k - 1]); return n; }), all = long.reduce((a, b) => a + b, 0);
    const ms = Math.max(1200, Math.min(3400, 900 + all * 0.7));
    g.fillStyle = PAPER;
    g.fillRect(0, 0, c.width, c.height);
    let at = 0, before = 0, raf = 0;
    const t0 = performance.now();
    playing.current = true;
    tip.style.opacity = '1';
    const tick = (now: number) => {
      const u = Math.min(1, (now - t0) / ms), reach = (1 - (1 - u) ** 1.6) * all;
      // Whole lines the pencil has passed, then as much of this one as it has got to.
      while (at < strokes.length && before + long[at] <= reach) { paint(g, [strokes[at]], scale); before += long[at++]; }
      const s = strokes[at];
      if (s && u < 1) {
        let left = reach - before - HOP, x = s.p[0], y = s.p[1];
        const p = [x, y];
        for (let k = 2; k + 1 < s.p.length && left > 0; k += 2) {
          const dx = s.p[k] - x, dy = s.p[k + 1] - y, n = Math.hypot(dx, dy), f = n > left ? left / n : 1;
          p.push((x += dx * f), (y += dy * f));
          left -= n;
        }
        if (reach - before > HOP && !s.f) paint(g, [{ ...s, p }], scale);
        // Measured each time: the page may still be settling into place.
        tip.style.left = `${c.offsetLeft + c.clientLeft + (x / CANVAS_W) * c.clientWidth}px`;
        tip.style.top = `${c.offsetTop + c.clientTop + (y / CANVAS_H) * c.clientHeight}px`;
      }
      if (u < 1) raf = requestAnimationFrame(tick);
      else {
        // Clean finish, in case anything was missed.
        playing.current = false;
        g.fillStyle = PAPER;
        g.fillRect(0, 0, c.width, c.height);
        paint(g, strokes, scale);
        tip.style.opacity = '0';
      }
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); playing.current = false; };
  }, [replay, strokes?.length, id]);
  useEffect(() => {
    const c = ref.current;
    if (!c || playing.current) return;
    const g = c.getContext('2d')!;
    g.fillStyle = PAPER;
    g.fillRect(0, 0, c.width, c.height);
    if (strokes) paint(g, strokes, c.width / CANVAS_W);
  }, [strokes, d?.v, replay]);
  return (
    <figure className={`drawing ${replay ? 'replay' : ''} ${className}`}>
      <canvas ref={ref} width={CANVAS_W / 2} height={CANVAS_H / 2} aria-label={label ?? 'Drawing'} />
      {replay && (
        <span className="drawing-pencil" ref={pencil} aria-hidden>
          <svg viewBox="0 0 60 60"><path d="M2 58 L8 40 L20 52 Z" fill="#f3d3a2" /><path d="M2 58 L5 49 L11 55 Z" fill="#33323a" /><path d="M8 40 L42 6 L54 18 L20 52 Z" fill="#ffc93c" /><path d="M14 46 L48 12 L54 18 L20 52 Z" fill="#e5a51d" /><path d="M42 6 L47 1 Q50 -1 53 2 L58 7 Q61 10 59 13 L54 18 Z" fill="#ef7d8e" /></svg>
        </span>
      )}
      {!strokes && <div className="drawing-loading">…</div>}
      {label && <figcaption>{label}</figcaption>}
    </figure>
  );
}

// ---------- the pad ----------
interface DrawingPadProps {
  padId: string; inkMax: number | null; colorCost?: boolean; colors?: boolean; prompt?: React.ReactNode;
  onDone?: () => void; doneLabel?: string; base?: Stroke[]; eraseOnly?: boolean; fixedWidth?: number; fill?: boolean;
  /** One stroke and that's it (a stray tap doesn't count). */
  oneLine?: boolean;
  /** The artist never sees their own lines. */
  blind?: boolean;
}

export function DrawingPad(props: DrawingPadProps) {
  return <DrawingPadSession key={props.padId} {...props} />;
}

async function sendStroke(pad: string, stroke: Stroke, strokeId: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await getNet().request<SavedStroke>('act', { type: 'pad:stroke', data: { pad, stroke, strokeId } }, 1400);
    } catch (error) {
      if (!(error instanceof TemporaryNetworkError) || attempt >= 3) throw error;
      await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)));
    }
  }
}

function DrawingPadSession({ padId, inkMax, colorCost = false, colors = true, prompt, onDone, doneLabel = 'Done', base, eraseOnly = false, fixedWidth, fill: canFill = false, oneLine = false, blind = false }: DrawingPadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>(base ?? []);
  const [inkUsed, setInkUsed] = useState(0);
  const [pen, setColor] = useState(0);
  const [erasing, setErasing] = useState(false);
  const [filling, setFilling] = useState(false);
  const color = erasing ? ERASER : pen;
  const [width, setWidth] = useState(fixedWidth ?? 1);
  const [err, setErr] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submissions = useRef(new Set<Promise<boolean>>());
  const sendTail = useRef<Promise<unknown>>(Promise.resolve());
  const editing = useRef(false);
  const current = useRef<{ pointer: number; stroke: Stroke } | null>(null);
  const pencilsDown = useRef(false);
  const lastColor = useRef<number | undefined>(undefined);
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;
  const inkRef = useRef(0);
  const confirmedInk = useRef(0);
  const pendingInk = useRef(new Map<Stroke, number>());
  const syncInk = () => {
    const reserved = [...pendingInk.current.values()].reduce((sum, cost) => sum + cost, 0);
    inkRef.current = Math.min(inkMax ?? Infinity, confirmedInk.current + reserved);
    setInkUsed(inkRef.current);
  };

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const { drawings } = await getNet().request<{ drawings: Record<string, DrawingData | null> }>('drawing:get', { ids: [padId] });
        if (stopped) return;
        const saved = drawings[padId];
        if (!saved) { timer = setTimeout(load, 400); return; }
        setStrokes(saved.strokes);
        lastColor.current = saved.lastColor;
        confirmedInk.current = inkRef.current = saved.inkUsed;
        setInkUsed(saved.inkUsed);
        setReady(true);
      } catch {
        if (!stopped) timer = setTimeout(load, 500);
      }
    };
    void load();
    return () => { stopped = true; clearTimeout(timer); };
  }, [padId]);

  const redraw = (extra?: Stroke) => {
    const c = canvasRef.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    g.fillStyle = PAPER;
    g.fillRect(0, 0, c.width, c.height);
    if (!blind) paint(g, extra ? [...strokesRef.current, extra] : strokesRef.current, c.width / CANVAS_W);
  };
  useEffect(() => redraw(current.current?.stroke), [strokes]);

  const toCanvas = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    return [Math.round(x * CANVAS_W), Math.round(y * CANVAS_H)];
  };
  const down = (e: React.PointerEvent) => {
    if (!ready || editing.current || submitting || pencilsDown.current || current.current || !e.isPrimary || e.button !== 0) return;
    if (oneLine && strokesRef.current.length) return setErr('That was your one line.');
    if (inkMax != null && inkMax - inkRef.current <= 0.05 && color !== ERASER) return setErr('Out of ink!');
    (e.target as Element).setPointerCapture(e.pointerId);
    const stroke: Stroke = { c: color, w: width, p: toCanvas(e), ...(filling && !erasing ? { f: 1 } : {}) };
    current.current = { pointer: e.pointerId, stroke };
    if (stroke.f) return up();
    redraw(stroke);
  };
  const move = (e: React.PointerEvent) => {
    const active = current.current;
    if (!active || active.pointer !== e.pointerId) return;
    const [x, y] = toCanvas(e);
    const { stroke } = active;
    const p = stroke.p;
    if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 4) return;
    p.push(x, y);
    if (p.length > MAX_POINTS_PER_STROKE * 2) {
      stroke.p = p.slice(0, -2).filter((_, i) => i % 4 < 2).concat(x, y);
    }
    // Stop drawing locally when the tank runs dry; the server trims identically.
    if (stroke.c !== ERASER && inkMax != null && strokeInk(stroke, colorCost, lastColor.current) > inkMax - inkRef.current) {
      up();
      return;
    }
    redraw(stroke);
  };
  const queue = (send: () => Promise<void>, failed: (error: Error) => void) => {
    const result = sendTail.current.then(send).then(() => true, (error: Error) => { failed(error); return false; });
    sendTail.current = result;
    submissions.current.add(result);
    void result.then(() => submissions.current.delete(result));
  };
  const up = () => {
    const s = current.current?.stroke;
    current.current = null;
    if (!s) return;
    if (oneLine && s.p.length < 8) return redraw();
    const strokeId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setStrokes((x) => [...x, s]);
    const cost = strokeInk(s, colorCost, lastColor.current);
    if (s.c !== ERASER) lastColor.current = s.c;
    pendingInk.current.set(s, cost);
    syncInk();
    queue(async () => {
      const saved = await sendStroke(padId, s, strokeId);
      confirmedInk.current = saved.inkUsed;
      pendingInk.current.delete(s);
      syncInk();
      setStrokes((x) => x.map((y) => y === s ? saved.stroke : y));
    }, (error) => {
      pendingInk.current.delete(s);
      syncInk();
      setStrokes((x) => x.filter((y) => y !== s));
      setErr('A stroke could not be saved. ' + error.message);
    });
  };
  const finishStroke = (e: React.PointerEvent) => { if (current.current?.pointer === e.pointerId) up(); };
  const finishAtDeadline = useRef(up);
  finishAtDeadline.current = up;
  useEffect(() => {
    const net = getNet();
    let deadline: number | undefined;
    let timeout: ReturnType<typeof setTimeout>;
    const arm = () => {
      const snap = net.state.snap;
      const endsAt = snap?.paused ? undefined : snap?.timer?.endsAt;
      if (endsAt === deadline) return;
      deadline = endsAt;
      clearTimeout(timeout);
      pencilsDown.current = false;
      // Send a held stroke before the server locks the pad at the end of the timer.
      if (endsAt != null) timeout = setTimeout(() => {
        pencilsDown.current = true;
        finishAtDeadline.current();
      }, Math.max(0, endsAt - serverNow() - 300));
    };
    arm();
    const unsubscribe = net.subscribe(arm);
    return () => { unsubscribe(); clearTimeout(timeout); };
  }, []);
  const done = async () => {
    setSubmitting(true);
    up();
    if ((await Promise.all(submissions.current)).every(Boolean)) onDone?.();
    setSubmitting(false);
  };
  const edit = (type: 'pad:undo' | 'pad:clear') => {
    if (editing.current || submitting || current.current) return;
    editing.current = true;
    queue(async () => {
      try {
        await getNet().act(type, { pad: padId });
        setStrokes((x) => type === 'pad:clear' ? [] : x.slice(0, -1));
      } finally { editing.current = false; }
    }, (e) => setErr(e.message));
  };

  const frac = inkMax == null ? 1 : Math.max(0, 1 - inkUsed / inkMax);
  return (
    <div className="pad">
      {prompt && <div className="pad-prompt">{prompt}</div>}
      {inkMax != null && (
        <div className="ink" aria-label={`Ink left ${Math.round(frac * 100)} percent`}>
          <div className="ink-fill" style={{ width: `${frac * 100}%`, background: frac > 0.35 ? '#2a9d8f' : frac > 0.15 ? '#f4a261' : '#e63946' }} />
          <span>{Math.max(0, Math.round(inkMax - inkUsed))} ink</span>
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="pad-canvas"
        width={CANVAS_W / 2}
        height={CANVAS_H / 2}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onLostPointerCapture={finishStroke}
      />
      {!oneLine && !blind && <div className="pad-tools">
        {colors && (
          <div className="swatches">
            {PALETTE.map((c, i) => (
              <button key={c} className={`swatch ${i === color ? 'on' : ''}`} style={{ background: c }} aria-label={PALETTE_NAMES[i]} onClick={() => { setColor(i); setErasing(false); }} />
            ))}
          </div>
        )}
        <div className="widths">
          {fixedWidth == null && WIDTHS.map((w, i) => (
            <button key={w} className={`width ${i === width ? 'on' : ''}`} aria-label={['Thin', 'Medium', 'Thick'][i]} onClick={() => setWidth(i)}>
              <span style={{ width: w / 1.5 + 2, height: w / 1.5 + 2 }} />
            </button>
          ))}
          {canFill && inkMax == null && (
            <button className={`btn small ${filling && !erasing ? '' : 'ghost'}`} aria-pressed={filling && !erasing} onClick={() => { setFilling((f) => !(f && !erasing)); setErasing(false); }}>Fill</button>
          )}
          <button className={`btn small ${erasing ? '' : 'ghost'}`} aria-pressed={erasing} onClick={() => setErasing((e) => !e)} disabled={!strokes.length && !erasing}>Erase</button>
          {!eraseOnly && <button className="btn small ghost" onClick={() => edit('pad:undo')} disabled={!strokes.length}>Undo</button>}
          {!eraseOnly && <button className="btn small ghost" onClick={() => edit('pad:clear')} disabled={!strokes.length}>Clear</button>}
        </div>
      </div>}
      {err && <p className="error">{err}</p>}
      {onDone && (
        <button className="btn big" disabled={submitting || !ready} onClick={() => void done()}>
          {submitting ? 'Saving drawing…' : doneLabel}
        </button>
      )}
    </div>
  );
}

/** Small helper to show a grid of drawings. */
export function DrawingGrid({ items }: { items: { id: string; label?: string; className?: string }[] }) {
  const cols = useMemo(() => (items.length <= 2 ? items.length : items.length <= 4 ? 2 : items.length <= 9 ? 3 : 4), [items.length]);
  return (
    <div className="drawing-grid" style={{ gridTemplateColumns: `repeat(${Math.max(1, cols)}, 1fr)` }}>
      {items.map((it) => (
        <DrawingView key={it.id} id={it.id} label={it.label} className={it.className} />
      ))}
    </div>
  );
}
