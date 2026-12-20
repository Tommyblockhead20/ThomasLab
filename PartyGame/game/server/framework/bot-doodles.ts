// Simple pictures for developer bots, so bot drawings look like something instead of scribbles.
// A bot's prompt is matched to a doodle by keyword; with no match it picks one from the prompt's text,
// so the same prompt always gets the same kind of picture. One stroke is drawn per bot move.
import { CANVAS_H, CANVAS_W, type Stroke } from '../../shared/drawing';
import type { Rng } from '../../shared/rng';

// Palette indexes from shared/drawing.ts.
const K = 0, RED = 1, BLUE = 2, GREEN = 3, ORANGE = 4, PURPLE = 5, BROWN = 6;
type Pt = [number, number];
/** A stroke in a unit box: x and y run from -1 to 1, y down. */
type U = { c: number; w?: number; p: Pt[] };

const circle = (cx: number, cy: number, rx: number, ry = rx, n = 18, from = 0, to = Math.PI * 2): Pt[] => {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
};
const close = (p: Pt[]): Pt[] => [...p, p[0]];
const rect = (x: number, y: number, w: number, h: number): Pt[] => close([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
const dot = (x: number, y: number): Pt[] => circle(x, y, 0.03, 0.03, 6);

const COLOR_WORDS: [RegExp, number][] = [
  [/\bred|ginger|cherry|tomato|apple\b/, RED],
  [/\bblue|ocean|sea\b/, BLUE],
  [/\bgreen|grass|frog\b/, GREEN],
  [/\borange|yellow|blonde|gold|sun\b/, ORANGE],
  [/\bpurple|violet|grape\b/, PURPLE],
  [/\bbrown|wood|choc/, BROWN],
  [/\bblack|dark\b/, K],
];
const colorIn = (t: string, fallback: number) => COLOR_WORDS.find(([re]) => re.test(t))?.[1] ?? fallback;

/** A face with whatever hair, hat, eyewear and shirt the prompt mentions (Silent Witness suspects). */
function face(t: string): U[] {
  const hair = /hair/.test(t) ? colorIn(t, BROWN) : BROWN;
  const hatted = /\b(cap|hat|beanie)\b/.test(t) && !/no hat/.test(t);
  // The clue (the trait being sketched) is drawn right after the head, so even an unfinished sketch shows it.
  const clue: U[] = [];
  const rest: U[] = [];
  const shirt: Pt[] = [[-0.2, 0.25], [-0.7, 0.4], [-0.8, 1], [0.8, 1], [0.7, 0.4], [0.2, 0.25]];
  (/shirt/.test(t) ? clue : rest).push({ c: /shirt/.test(t) ? colorIn(t, BLUE) : K, w: 0, p: shirt });
  if (!hatted) (/hair/.test(t) ? clue : rest).push({ c: hair, w: 1, p: circle(0, -0.3, 0.42, 0.5, 12, Math.PI * 1.05, Math.PI * 1.95) });
  if (/sunglass|shades/.test(t)) clue.push({ c: K, w: 2, p: rect(-0.32, -0.36, 0.24, 0.12) }, { c: K, w: 2, p: rect(0.08, -0.36, 0.24, 0.12) }, { c: K, p: [[-0.08, -0.3], [0.08, -0.3]] });
  else if (/monocle/.test(t)) clue.push({ c: K, w: 1, p: circle(0.18, -0.3, 0.12) }, { c: ORANGE, p: [[0.3, -0.25], [0.4, 0.1], [0.3, 0.3]] }, { c: K, p: dot(-0.18, -0.3) });
  else if (/glasses/.test(t) && !/no eyewear/.test(t)) clue.push({ c: K, p: circle(-0.18, -0.3, 0.12) }, { c: K, p: circle(0.18, -0.3, 0.12) }, { c: K, p: [[-0.06, -0.3], [0.06, -0.3]] });
  else rest.push({ c: K, p: dot(-0.16, -0.3) }, { c: K, p: dot(0.16, -0.3) });
  if (/top hat/.test(t)) clue.push({ c: K, w: 2, p: [[-0.55, -0.72], [0.55, -0.72]] }, { c: K, w: 1, p: rect(-0.32, -1, 0.64, 0.28) });
  else if (/\bcap\b/.test(t)) clue.push({ c: colorIn(t.replace(/.*cap/, ''), RED), w: 1, p: [...circle(0, -0.68, 0.42, 0.25, 10, Math.PI, Math.PI * 2), [0.75, -0.62], [-0.42, -0.68]] });
  else if (/beanie/.test(t)) clue.push({ c: PURPLE, w: 2, p: [...circle(0, -0.66, 0.42, 0.3, 10, Math.PI, Math.PI * 2), [-0.42, -0.66]] }, { c: PURPLE, w: 2, p: circle(0, -1, 0.07) });
  rest.push({ c: K, p: [[0, -0.22], [-0.05, -0.1], [0.03, -0.08]] }, { c: RED, p: circle(0, -0.08, 0.18, 0.1, 8, 0.3, Math.PI - 0.3) });
  return [{ c: K, p: circle(0, -0.25, 0.42, 0.5) }, ...clue, ...rest];
}

const person = (): U[] => [
  { c: K, p: circle(0, -0.65, 0.2) },
  { c: K, w: 1, p: [[0, -0.45], [0, 0.3]] },
  { c: K, w: 1, p: [[-0.45, -0.25], [0, -0.15], [0.45, -0.35]] },
  { c: K, w: 1, p: [[-0.35, 0.95], [0, 0.3], [0.35, 0.95]] },
  { c: K, p: [[-0.08, -0.62], [-0.07, -0.6]] },
  { c: K, p: [[0.08, -0.62], [0.09, -0.6]] },
  { c: RED, p: circle(0, -0.6, 0.09, 0.06, 6, 0.3, Math.PI - 0.3) },
];

const DOODLES: { words: RegExp; draw: (t: string) => U[] }[] = [
  { words: /\b(hair|eyewear|glasses|sunglasses|shades|monocle|shirt|hat|cap|beanie|headwear|face)\b/, draw: face },
  { words: /\bsun|summer|beach|hot\b/, draw: () => [{ c: ORANGE, w: 2, p: circle(0, 0, 0.4) }, ...Array.from({ length: 8 }, (_, i): U => { const a = (i * Math.PI) / 4; return { c: ORANGE, w: 1, p: [[Math.cos(a) * 0.55, Math.sin(a) * 0.55], [Math.cos(a) * 0.85, Math.sin(a) * 0.85]] }; })] },
  { words: /house|home|cabin|building|shop|store/, draw: () => [{ c: K, w: 1, p: rect(-0.6, -0.1, 1.2, 1) }, { c: RED, w: 1, p: [[-0.75, -0.05], [0, -0.75], [0.75, -0.05]] }, { c: BROWN, w: 1, p: rect(-0.12, 0.4, 0.24, 0.5) }, { c: BLUE, p: rect(0.2, 0.1, 0.25, 0.2) }, { c: BLUE, p: rect(-0.45, 0.1, 0.25, 0.2) }] },
  { words: /tree|forest|park|garden|camp|wood/, draw: () => [{ c: BROWN, w: 2, p: [[-0.08, 0.95], [-0.06, 0.1], [0.06, 0.1], [0.08, 0.95]] }, { c: GREEN, w: 2, p: circle(0, -0.25, 0.5, 0.45) }, { c: GREEN, p: circle(-0.2, -0.3, 0.15) }, { c: RED, p: dot(0.2, -0.1) }] },
  { words: /\bcat|kitten|kitty/, draw: () => [{ c: K, w: 1, p: circle(0, 0.1, 0.5, 0.42) }, { c: K, w: 1, p: [[-0.42, -0.1], [-0.38, -0.65], [-0.1, -0.3]] }, { c: K, w: 1, p: [[0.42, -0.1], [0.38, -0.65], [0.1, -0.3]] }, { c: GREEN, w: 1, p: dot(-0.18, 0) }, { c: GREEN, w: 1, p: dot(0.18, 0) }, { c: RED, p: [[-0.05, 0.15], [0.05, 0.15], [0, 0.22], [-0.05, 0.15]] }, { c: K, p: [[-0.2, 0.25], [-0.75, 0.15]] }, { c: K, p: [[-0.2, 0.3], [-0.75, 0.38]] }, { c: K, p: [[0.2, 0.25], [0.75, 0.15]] }, { c: K, p: [[0.2, 0.3], [0.75, 0.38]] }] },
  { words: /\bdog|puppy|pet\b|walk/, draw: () => [{ c: BROWN, w: 1, p: circle(0, 0, 0.45, 0.5) }, { c: BROWN, w: 2, p: circle(-0.5, 0, 0.13, 0.35) }, { c: BROWN, w: 2, p: circle(0.5, 0, 0.13, 0.35) }, { c: K, w: 1, p: dot(-0.17, -0.1) }, { c: K, w: 1, p: dot(0.17, -0.1) }, { c: K, w: 2, p: circle(0, 0.18, 0.08, 0.05, 8) }, { c: RED, w: 1, p: [[0, 0.25], [0.02, 0.42]] }] },
  { words: /fish|swim|aquarium|ocean|sea\b|lake|river/, draw: () => [{ c: ORANGE, w: 1, p: circle(-0.1, 0, 0.55, 0.32) }, { c: ORANGE, w: 1, p: close([[0.42, 0], [0.85, -0.3], [0.85, 0.3]]) }, { c: K, w: 1, p: dot(-0.4, -0.06) }, { c: BLUE, p: circle(-0.6, -0.55, 0.06) }, { c: BLUE, p: circle(-0.5, -0.75, 0.04) }] },
  { words: /\bcar\b|drive|road|traffic|taxi|bus\b|truck/, draw: () => [{ c: RED, w: 1, p: rect(-0.8, 0, 1.6, 0.35) }, { c: RED, w: 1, p: [[-0.5, 0], [-0.32, -0.5], [0.3, -0.5], [0.5, 0]] }, { c: K, w: 2, p: circle(-0.45, 0.4, 0.17) }, { c: K, w: 2, p: circle(0.45, 0.4, 0.17) }, { c: BLUE, p: rect(-0.25, -0.42, 0.22, 0.32) }, { c: BLUE, p: rect(0.05, -0.42, 0.22, 0.32) }] },
  { words: /flower|rose|plant|spring|wedding|love/, draw: () => [{ c: GREEN, w: 2, p: [[0, 0.95], [0.02, 0]] }, { c: GREEN, w: 1, p: circle(0.18, 0.5, 0.18, 0.08, 10) }, ...[0, 1, 2, 3, 4].map((i): U => ({ c: PURPLE, w: 1, p: circle(Math.cos((i * 2 * Math.PI) / 5) * 0.25, -0.35 + Math.sin((i * 2 * Math.PI) / 5) * 0.25, 0.15) })), { c: ORANGE, w: 2, p: circle(0, -0.35, 0.1) }] },
  { words: /\bstar|night|space|famous|win|award/, draw: () => [{ c: ORANGE, w: 2, p: close(Array.from({ length: 10 }, (_, i): Pt => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 0.35 : 0.85; return [Math.cos(a) * r, Math.sin(a) * r]; })) }] },
  { words: /heart|kiss|date\b|romance|crush/, draw: () => [{ c: RED, w: 2, p: Array.from({ length: 25 }, (_, i): Pt => { const a = (i / 24) * Math.PI * 2; return [0.05 * 16 * Math.sin(a) ** 3, -0.05 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; }) }] },
  { words: /boat|ship|sail|cruise|pirate|fishing/, draw: () => [{ c: BROWN, w: 2, p: close([[-0.8, 0.3], [0.8, 0.3], [0.5, 0.65], [-0.5, 0.65]]) }, { c: K, w: 1, p: [[0, 0.3], [0, -0.85]] }, { c: RED, w: 1, p: close([[0.05, -0.8], [0.6, 0.15], [0.05, 0.15]]) }, { c: BLUE, p: [[-0.95, 0.8], [-0.6, 0.72], [-0.3, 0.82], [0, 0.72], [0.3, 0.82], [0.6, 0.72], [0.95, 0.8]] }] },
  { words: /moon|sleep|bed|dream|nap|midnight/, draw: () => [{ c: ORANGE, w: 2, p: [...circle(0, 0, 0.6, 0.6, 16, Math.PI * 0.35, Math.PI * 1.65), ...circle(0.25, 0, 0.45, 0.48, 12, Math.PI * 1.55, Math.PI * 0.45, )] }, { c: K, p: [[0.5, -0.6], [0.6, -0.5]] }, { c: K, p: [[0.6, -0.6], [0.5, -0.5]] }] },
  { words: /rain|storm|cloud|weather|umbrella/, draw: () => [{ c: BLUE, w: 2, p: [...circle(-0.35, -0.1, 0.25, 0.22, 8, Math.PI * 0.5, Math.PI * 1.5), ...circle(0, -0.3, 0.35, 0.3, 10, Math.PI, Math.PI * 2), ...circle(0.4, -0.1, 0.25, 0.22, 8, Math.PI * 1.5, Math.PI * 2.5), [-0.35, 0.12]] }, ...[-0.4, -0.1, 0.2, 0.5].map((x): U => ({ c: BLUE, w: 1, p: [[x, 0.35], [x - 0.08, 0.6]] }))] },
  { words: /pizza|food|eat|dinner|lunch|snack|cook|kitchen|chef/, draw: () => [{ c: ORANGE, w: 1, p: close([[0, 0.8], [-0.6, -0.5], [0.6, -0.5]]) }, { c: BROWN, w: 2, p: circle(0, -0.42, 0.62, 0.18, 10, Math.PI * 1.05, Math.PI * 1.95) }, { c: RED, w: 1, p: circle(-0.15, -0.2, 0.1) }, { c: RED, w: 1, p: circle(0.15, 0, 0.09) }, { c: RED, w: 1, p: circle(-0.02, 0.35, 0.08) }] },
  { words: /cake|birthday|party|celebrat|bake/, draw: () => [{ c: PURPLE, w: 1, p: rect(-0.6, 0, 1.2, 0.7) }, { c: RED, w: 1, p: [[-0.6, 0.25], [-0.3, 0.35], [0, 0.25], [0.3, 0.35], [0.6, 0.25]] }, ...[-0.3, 0, 0.3].map((x): U => ({ c: BLUE, w: 1, p: [[x, 0], [x, -0.35]] })), ...[-0.3, 0, 0.3].map((x): U => ({ c: ORANGE, w: 1, p: circle(x, -0.45, 0.05, 0.09, 8) }))] },
  { words: /\bball|game|sport|soccer|football|play|gym|run/, draw: () => [{ c: K, w: 1, p: circle(0, 0, 0.6) }, { c: K, w: 1, p: close([[0, -0.2], [0.19, -0.06], [0.12, 0.16], [-0.12, 0.16], [-0.19, -0.06]]) }, { c: K, p: [[0, -0.2], [0, -0.6]] }, { c: K, p: [[0.19, -0.06], [0.57, -0.18]] }, { c: K, p: [[-0.19, -0.06], [-0.57, -0.18]] }, { c: K, p: [[0.12, 0.16], [0.35, 0.48]] }, { c: K, p: [[-0.12, 0.16], [-0.35, 0.48]] }] },
  { words: /ghost|spooky|scary|haunt|dark\b|lights went out/, draw: () => [{ c: K, w: 1, p: [...circle(0, -0.2, 0.5, 0.55, 12, Math.PI, Math.PI * 2), [0.5, 0.7], [0.3, 0.55], [0.15, 0.7], [0, 0.55], [-0.15, 0.7], [-0.3, 0.55], [-0.5, 0.7], [-0.5, -0.2]] }, { c: K, w: 2, p: circle(-0.18, -0.25, 0.06, 0.1, 8) }, { c: K, w: 2, p: circle(0.18, -0.25, 0.06, 0.1, 8) }, { c: K, w: 1, p: circle(0, 0.1, 0.1, 0.14, 8) }] },
  { words: /clock|time|late|watch|alarm|wait/, draw: () => [{ c: K, w: 2, p: circle(0, 0, 0.7) }, { c: K, w: 2, p: [[0, 0], [0, -0.5]] }, { c: RED, w: 1, p: [[0, 0], [0.35, 0.1]] }, ...Array.from({ length: 12 }, (_, i): U => { const a = (i * Math.PI) / 6; return { c: K, p: [[Math.cos(a) * 0.58, Math.sin(a) * 0.58], [Math.cos(a) * 0.65, Math.sin(a) * 0.65]] }; })] },
  { words: /coffee|tea\b|cup|mug|drink|cafe|breakfast/, draw: () => [{ c: BROWN, w: 1, p: [[-0.45, -0.3], [-0.38, 0.6], [0.38, 0.6], [0.45, -0.3]] }, { c: BROWN, w: 1, p: circle(0.5, 0.1, 0.2, 0.22, 10, -Math.PI / 2, Math.PI / 2) }, { c: BROWN, w: 1, p: circle(0, -0.3, 0.45, 0.1) }, { c: K, p: [[-0.15, -0.5], [-0.05, -0.7], [-0.15, -0.9]] }, { c: K, p: [[0.12, -0.5], [0.22, -0.7], [0.12, -0.9]] }] },
  { words: /book|read|library|study|school|homework|class/, draw: () => [{ c: BLUE, w: 1, p: [[0, -0.5], [-0.75, -0.65], [-0.75, 0.55], [0, 0.7], [0.75, 0.55], [0.75, -0.65], [0, -0.5], [0, 0.7]] }, ...[-0.3, -0.1, 0.1].map((y): U => ({ c: K, p: [[-0.6, y - 0.1], [-0.15, y]] })), ...[-0.3, -0.1, 0.1].map((y): U => ({ c: K, p: [[0.15, y], [0.6, y - 0.1]] }))] },
  { words: /phone|call|text|selfie|scroll|online|video|tv\b|computer/, draw: () => [{ c: K, w: 2, p: rect(-0.35, -0.8, 0.7, 1.6) }, { c: BLUE, w: 1, p: rect(-0.25, -0.6, 0.5, 1.1) }, { c: K, p: circle(0, 0.67, 0.05) }, { c: RED, w: 1, p: circle(0, -0.1, 0.12) }] },
  { words: /bird|fly|plane|travel|trip|vacation|airport/, draw: () => [{ c: BLUE, w: 1, p: circle(0, 0.1, 0.4, 0.3) }, { c: BLUE, w: 1, p: circle(0.45, -0.2, 0.18) }, { c: ORANGE, w: 1, p: close([[0.6, -0.22], [0.8, -0.15], [0.6, -0.1]]) }, { c: K, p: dot(0.48, -0.25) }, { c: BLUE, w: 1, p: [[-0.2, 0], [0, -0.45], [0.1, 0]] }, { c: ORANGE, p: [[-0.05, 0.4], [-0.08, 0.65]] }, { c: ORANGE, p: [[0.1, 0.4], [0.12, 0.65]] }] },
  { words: /money|bank|rich|cash|steal|rob|treasure|jewel|key|lock/, draw: () => [{ c: ORANGE, w: 2, p: circle(-0.4, 0, 0.3) }, { c: ORANGE, w: 2, p: [[-0.1, 0], [0.8, 0]] }, { c: ORANGE, w: 2, p: [[0.55, 0], [0.55, 0.25]] }, { c: ORANGE, w: 2, p: [[0.75, 0], [0.75, 0.2]] }] },
  { words: /music|sing|song|band|concert|dance|guitar|karaoke/, draw: () => [{ c: K, w: 2, p: circle(-0.35, 0.45, 0.2, 0.15) }, { c: K, w: 2, p: circle(0.35, 0.3, 0.2, 0.15) }, { c: K, w: 1, p: [[-0.15, 0.45], [-0.15, -0.6], [0.55, -0.75], [0.55, 0.3]] }, { c: K, w: 2, p: [[-0.15, -0.4], [0.55, -0.55]] }] },
  { words: /person|man|woman|friend|someone|me\b|myself|i was|alibi|you were|doing/, draw: person },
];

/** The strokes, in canvas coordinates, of a doodle for this prompt. */
export function doodleFor(prompt: string | null | undefined, rng: Rng): Stroke[] {
  const t = (prompt ?? '').toLowerCase();
  let d = DOODLES.find((x) => x.words.test(t));
  if (!d) {
    let h = 0;
    for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    d = DOODLES[1 + (h % (DOODLES.length - 1))];
  }
  const size = 230 + rng.int(60);
  const cx = CANVAS_W / 2 + rng.int(120) - 60;
  const cy = CANVAS_H / 2 + rng.int(60) - 30;
  const wob = () => rng.int(9) - 4; // a slightly shaky hand
  return d.draw(t).map((s) => ({
    c: s.c,
    w: s.w ?? 0,
    p: s.p.flatMap(([x, y]) => [Math.round(cx + x * size + wob()), Math.round(cy + y * size + wob())]),
  }));
}

const plans = new Map<string, Stroke[][]>();
/** Every doodle is finished in at most this many bot moves, so even slow bots beat a 30 s timer. */
const MAX_MOVES = 6;

/**
 * The next strokes a bot should add to drawing `padId`, or null once the doodle is finished.
 * Keeps each bot's plan between moves; the plan is dropped when it runs out.
 */
export function nextBotStrokes(padId: string | null | undefined, prompt: string | null | undefined, rng: Rng): Stroke[] | null {
  if (!padId) return null;
  if (plans.size > 300) plans.clear(); // rooms that ended mid-drawing
  let plan = plans.get(padId);
  if (!plan) {
    const all = doodleFor(prompt, rng);
    const per = Math.ceil(all.length / MAX_MOVES);
    plan = [];
    for (let i = 0; i < all.length; i += per) plan.push(all.slice(i, i + per));
    plans.set(padId, plan);
  }
  const s = plan.shift();
  if (!s) plans.delete(padId);
  return s ?? null;
}
