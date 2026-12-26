// King of the Skill: question bank, answer matching and closeness scoring. Server only: importing this on a page would send every
// phone the answers. Pages use kingskill-names.ts.
import ancient from './king-of-the-skill/bank/ancient.json';
import animals from './king-of-the-skill/bank/animals.json';
import art from './king-of-the-skill/bank/art.json';
import body from './king-of-the-skill/bank/body.json';
import books from './king-of-the-skill/bank/books.json';
import business from './king-of-the-skill/bank/business.json';
import childhood from './king-of-the-skill/bank/childhood.json';
import culture from './king-of-the-skill/bank/culture.json';
import food from './king-of-the-skill/bank/food.json';
import games from './king-of-the-skill/bank/games.json';
import geography from './king-of-the-skill/bank/geography.json';
import language from './king-of-the-skill/bank/language.json';
import math from './king-of-the-skill/bank/math.json';
import medieval from './king-of-the-skill/bank/medieval.json';
import modern from './king-of-the-skill/bank/modern.json';
import movies from './king-of-the-skill/bank/movies.json';
import music from './king-of-the-skill/bank/music.json';
import plants from './king-of-the-skill/bank/plants.json';
import science from './king-of-the-skill/bank/science.json';
import space from './king-of-the-skill/bank/space.json';
import sports from './king-of-the-skill/bank/sports.json';
import tech from './king-of-the-skill/bank/tech.json';
import transportation from './king-of-the-skill/bank/transportation.json';
import trends from './king-of-the-skill/bank/trends-2020s.json';
import tv from './king-of-the-skill/bank/tv.json';
import uspolitics from './king-of-the-skill/bank/us-politics.json';
import { deal, topicsFor, type Run } from './king-of-the-skill/runs';
import { far, KM_PER_MILE, metric, type Units } from './units';

export type Difficulty = 'easy' | 'medium' | 'hard';
export type ClosestKind = 'number' | 'year' | 'percent' | 'duration' | 'location' | 'order' | 'hilo';
interface QBase { id: string; difficulty: Difficulty; q: string }
export type KQuestion =
  | (QBase & { type: 'choice'; options: string[]; answer: number })
  | (QBase & { type: 'typed'; answers: string[]; exact?: boolean; not?: string[] })
  | (QBase & { type: 'closest'; kind: Exclude<ClosestKind, 'location' | 'order' | 'hilo'>; answer: number; min: number; max: number; unit?: string })
  | (QBase & { type: 'closest'; kind: 'location'; answer: { lat: number; lng: number }; label?: string })
  | (QBase & { type: 'closest'; kind: 'order'; items: string[] })
  | HiLo;
/** A run of higher or lower: the first thing's number is shown, and each next one is a guess against the one before. */
export type HiLo = QBase & { type: 'closest'; kind: 'hilo'; items: { name: string; value: number; text: string }[]; up: string; down: string };

const FILES = [movies, tv, music, books, trends, games, childhood, food, art, culture, business, uspolitics, geography, ancient, medieval, modern, science, space, body, animals, plants, sports, language, math, transportation, tech] as unknown as { category: string; questions: KQuestion[] }[];

export { CATEGORY_NAMES } from './kingskill-names';

export const BANK: Record<string, KQuestion[]> = Object.fromEntries(FILES.map((f) => [f.category, f.questions]));
export const CATEGORIES = Object.keys(BANK);

// ---------- higher or lower ----------
export { topicsFor };
/** The question in the room's units. The ones that differ carry their imperial wording and answer beside the metric. */
export const inUnits = (q: KQuestion, u: Units | undefined): KQuestion => {
  const { imperial, ...base } = q as KQuestion & { imperial?: Partial<KQuestion> };
  return (metric(u) || !imperial ? base : { ...base, ...imperial }) as KQuestion;
};

export function hiloQuestion(run: Run, difficulty: Difficulty, u?: Units): HiLo {
  const t = run.topic;
  return { id: `run-${t.id}`, difficulty, type: 'closest', kind: 'hilo', q: t.q, up: t.up, down: t.down, items: run.items.map(([name, value]) => ({ name, value, text: t.show(value, u, name) })) };
}
export const dealRun = deal;
/** What each step's answer is: true for the bigger-number button. */
export const hiloTruth = (q: HiLo) => q.items.slice(1).map((x, k) => x.value > q.items[k].value);
/** Right or wrong for each step taken so far. */
export const hiloMarks = (q: HiLo, picks: boolean[]) => { const t = hiloTruth(q); return picks.map((up, k) => up === t[k]); };

// ---------- typed answers ----------
export function normalize(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ')
    .replace(/^\s*(the|a|an)\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function lev(a: string, b: string) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
}
/** Listed aliases, plus typo forgiveness (1 typo from 5 letters, 2 from 9) unless the question is an exact-spelling one.
 *  `not`: wrong answers that look like a typo of the right one (inflation for deflation), and misspellings of those. */
export function typedMatches(q: { answers: string[]; exact?: boolean; not?: string[] }, guess: string) {
  const g = normalize(guess);
  if (!g) return false;
  const wrong = Math.min(Infinity, ...(q.not ?? []).map((w) => lev(normalize(w), g)));
  return q.answers.some((a) => {
    const n = normalize(a);
    if (n === g || n.replace(/ /g, '') === g.replace(/ /g, '')) return true;
    if (q.exact) return false;
    const allow = n.length >= 9 ? 2 : n.length >= 5 ? 1 : 0;
    return allow > 0 && lev(n, g) <= allow && lev(n, g) < wrong;
  });
}

// ---------- closest answers ----------
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Error as a 0..1+ fraction ("how wrong"), comparable across kinds. 0 is exact. */
export function closestError(q: Extract<KQuestion, { type: 'closest' }>, guess: any): number {
  // Share of the run that was wrong. Steps never reached count as wrong.
  if (q.kind === 'hilo') return 1 - hiloMarks(q, guess).filter(Boolean).length / (q.items.length - 1);
  if (q.kind === 'location') return km(q.answer, guess) / 4000;
  if (q.kind === 'order') {
    // Fraction of item pairs in the wrong order (Kendall distance).
    const pos = (guess as number[]).map((i) => i);
    let bad = 0,
      pairs = 0;
    for (let a = 0; a < pos.length; a++)
      for (let b = a + 1; b < pos.length; b++) {
        pairs++;
        if (pos[a] > pos[b]) bad++;
      }
    return pairs ? bad / pairs : 0;
  }
  return Math.abs(guess - q.answer) / Math.max(1, (q.max - q.min) * 0.25);
}
/** Readable distance for the reveal. */
export function describeMiss(q: Extract<KQuestion, { type: 'closest' }>, guess: any, u?: Units): string {
  if (q.kind === 'hilo') return `${hiloMarks(q, guess).filter(Boolean).length} of ${q.items.length - 1}`;
  if (q.kind === 'location') return `${far(km(q.answer, guess) / KM_PER_MILE, u)} off`;
  if (q.kind === 'order') {
    const e = closestError(q, guess);
    return e === 0 ? 'perfect' : `${Math.round(e * 6)} swap${Math.round(e * 6) === 1 ? '' : 's'} off`;
  }
  const d = Math.abs(guess - q.answer);
  return d === 0 ? 'exact' : `${+d.toFixed(2)} off`;
}
export function answerText(q: KQuestion): string {
  if (q.type === 'choice') return q.options[q.answer];
  if (q.type === 'typed') return q.answers[0];
  if (q.kind === 'location') return q.label ?? `${q.answer.lat.toFixed(1)}, ${q.answer.lng.toFixed(1)}`;
  if (q.kind === 'order') return q.items.join(' → ');
  if (q.kind === 'hilo') return q.items.map((x) => `${x.name} (${x.text})`).join(' → ');
  return `${q.answer}${q.kind === 'percent' ? '%' : q.unit ? ' ' + q.unit : ''}`;
}
