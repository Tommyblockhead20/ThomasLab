// Plot Hand minigames: tiny 3–10 second puzzles that earn word cards. Generated and checked on the
// server; the client only ever receives the puzzle, never the answer.
import { readFileSync } from 'node:fs';
import wordListPath from 'word-list';
import type { Rng } from '../../shared/rng';
import { cardPool, FUNCTION_WORDS } from '../../shared/plothand-words';
import { CATEGORIES, EXTRA_WORDS } from './plothand-content';
import { BIG_DICT } from './plothand-dict';
import { blockedWord, forms, isFree } from '../../shared/plothand-words';

export type MiniKind = 'anagram' | 'build' | 'search' | 'missing' | 'odd' | 'math' | 'memory' | 'pattern';
// 'pattern' (What's next?) is retired: too easy and not about words. Kept in the type so old code compiles.
export const MINI_KINDS: MiniKind[] = ['anagram', 'build', 'search', 'missing', 'odd', 'math', 'memory'];
/** Non-word puzzles: winning one lets you pick 1 of 3 words instead of a mystery card. */
export const PICK_KINDS: MiniKind[] = ['math', 'memory'];
export const MINI_LABEL: Record<MiniKind, string> = {
  anagram: 'Unscramble',
  build: 'Make a word',
  search: 'Word search',
  missing: 'Fill the gaps',
  odd: 'Odd one out',
  math: 'Quick maths',
  memory: 'Memory',
  pattern: "What's next?",
};

export interface Puzzle {
  kind: MiniKind;
  prompt: string;
  /** Sent to the phone. */
  data: Record<string, unknown>;
  seconds: number;
  /** Server only. */
  check(answer: unknown): boolean;
  /** Server only: a correct answer, for bots and tests. */
  solution: unknown;
}

/** Plain lowercase words usable in word puzzles. */
export const DICT: Set<string> = (() => {
  const s = new Set<string>();
  for (const c of cardPool(false)) if (/^[a-z]+$/.test(c.word)) s.add(c.word);
  for (const x of EXTRA_WORDS) s.add(x);
  for (const x of FUNCTION_WORDS) if (x.length >= 4) s.add(x);
  for (const list of Object.values(CATEGORIES)) for (const x of list) s.add(x);
  return s;
})();
/** Everything accepted as an answer: puzzle words, their forms, and the big hand-written list. Puzzles are still BUILT from DICT. */
export const CHECK: Set<string> = (() => {
  const s = new Set<string>(BIG_DICT);
  for (const w of DICT) for (const f of forms(w, 'any')) s.add(f);
  return s;
})();
// Free words ("through", "before") are never puzzle answers: they would not count as a won word.
let expandedDictionary: Set<string> | undefined;
function okWord(word: string) {
  if (!/^[a-z]+$/.test(word) || isFree(word) || blockedWord(word, false)) return false;
  if (CHECK.has(word)) return true;
  expandedDictionary ??= new Set(readFileSync(wordListPath, 'utf8').split(/\r?\n/));
  return expandedDictionary.has(word);
}
const BY_LEN = (min: number, max: number) => [...DICT].filter((x) => x.length >= min && x.length <= max && okWord(x));
const W46 = BY_LEN(4, 6);
const W68 = BY_LEN(6, 8);
const W57 = BY_LEN(5, 7);
const W67 = BY_LEN(6, 7);

const norm = (a: unknown) => typeof a === 'string' ? a.trim().toLowerCase() : '';

function letterCounts(s: string) {
  const m = new Map<string, number>();
  for (const ch of s) m.set(ch, (m.get(ch) ?? 0) + 1);
  return m;
}
function buildable(word: string, letters: string) {
  const have = letterCounts(letters);
  for (const [ch, n] of letterCounts(word)) if ((have.get(ch) ?? 0) < n) return false;
  return true;
}

export function makePuzzle(kind: MiniKind, rng: Rng): Puzzle {
  switch (kind) {
    case 'anagram': {
      const word = rng.pick(W68);
      let s = word;
      for (let i = 0; i < 10 && s === word; i++) s = rng.shuffle([...word]).join('');
      return { kind, prompt: 'Make any word from these letters', data: { letters: s.toUpperCase() }, seconds: 10, solution: word,
        check: (a) => { const x = norm(a); return okWord(x) && buildable(x, word); } };
    }
    case 'build': {
      const seed = rng.pick(W67);
      const letters = rng.shuffle([...seed, 'eaoiu'[rng.int(5)], 'tnsrlhd'[rng.int(7)]]).join('');
      return {
        kind,
        prompt: 'Make any word from these',
        data: { letters: letters.toUpperCase() },
        seconds: 10,
        solution: seed,
        check: (a) => {
          const x = norm(a);
          return okWord(x) && buildable(x, letters);
        },
      };
    }
    case 'search': {
      // Two or three words hidden among common letters, about four in ten of them vowels, so other words turn up by luck too.
      const size = 7, fill = 'eeeeaaaaiiiooouunnttssrrlldhmcpgb';
      const grid: string[] = Array(size * size).fill('');
      const hidden: string[] = [];
      for (let tries = 0; tries < 60 && hidden.length < 3; tries++) {
        const word = rng.pick(W46);
        if (hidden.includes(word)) continue;
        const across = rng.chance(0.5), fixed = rng.int(size), start = rng.int(size - word.length + 1);
        const at = [...word].map((_, i) => (across ? fixed * size + start + i : (start + i) * size + fixed));
        if (at.some((k, i) => grid[k] && grid[k] !== word[i])) continue;
        at.forEach((k, i) => (grid[k] = word[i]));
        hidden.push(word);
      }
      const word = hidden[0];
      for (let i = 0; i < grid.length; i++) grid[i] ||= fill[rng.int(fill.length)];
      const lines: string[] = [];
      for (let r = 0; r < size; r++) lines.push(grid.slice(r * size, r * size + size).join(''));
      for (let c = 0; c < size; c++) lines.push(Array.from({ length: size }, (_, r) => grid[r * size + c]).join(''));
      return {
        kind,
        prompt: 'Find a word across or down and type it',
        data: { grid: grid.map((x) => x.toUpperCase()), size },
        seconds: 10,
        solution: word,
        check: (a) => {
          const x = norm(a);
          return okWord(x) && lines.some((l) => l.includes(x));
        },
      };
    }
    case 'missing': {
      const word = rng.pick(W57);
      const hide = new Set(rng.sample([...Array(word.length).keys()].slice(1), word.length >= 6 ? 2 : 1));
      const shown = [...word].map((ch, i) => (hide.has(i) ? '_' : ch.toUpperCase())).join(' ');
      const re = new RegExp('^' + [...word].map((ch, i) => (hide.has(i) ? '[a-z]' : ch)).join('') + '$');
      return { kind, prompt: 'Fill in the missing letters', data: { shown }, seconds: 10, solution: word,
        check: (a) => { const x = norm(a); return okWord(x) && re.test(x); } };
    }
    case 'odd': {
      const [a, b] = rng.sample(Object.keys(CATEGORIES), 2);
      const three = rng.sample(CATEGORIES[a], 3);
      const odd = rng.pick(CATEGORIES[b].filter((x) => !CATEGORIES[a].includes(x)));
      const options = rng.shuffle([...three, odd]);
      const idx = options.indexOf(odd);
      return { kind, prompt: "Which one doesn't belong?", data: { options }, seconds: 8, solution: idx, check: (x) => Number(x) === idx };
    }
    case 'math': {
      const t = rng.int(3);
      let q: string, ans: number;
      // a little tricky: two operations, order of operations matters
      if (t === 0) {
        const x = 6 + rng.int(10),
          y = 3 + rng.int(10),
          z = 5 + rng.int(40);
        q = `${z} + ${x} × ${y}`;
        ans = z + x * y;
      } else if (t === 1) {
        const x = 11 + rng.int(9),
          y = 3 + rng.int(7),
          z = 10 + rng.int(30);
        q = `${x} × ${y} − ${z}`;
        ans = x * y - z;
      } else {
        const y = 3 + rng.int(7),
          ansQ = 4 + rng.int(12),
          z = 2 + rng.int(9);
        q = `${y * ansQ} ÷ ${y} × ${z}`;
        ans = ansQ * z;
      }
      return { kind, prompt: 'Solve it', data: { question: q }, seconds: 12, solution: ans, check: (a) => Number(String(a).trim()) === ans };
    }
    case 'memory': {
      const size = 5;
      const cells = rng.sample([...Array(size * size).keys()], 7).sort((x, y) => x - y);
      return {
        kind,
        prompt: 'Remember the lit tiles, then tap them',
        data: { size, cells, showMs: 1500, count: cells.length },
        seconds: 12,
        solution: cells,
        check: (a) => Array.isArray(a) && a.length === cells.length && [...new Set(a.map(Number))].sort((x, y) => x - y).join() === cells.join(),
      };
    }
    case 'pattern': {
      const SYMBOLS = ['🔴', '🔵', '🟢', '🟡', '🟣', '⭐', '🔺', '⬛'];
      const period = 2 + rng.int(2);
      const unit = rng.sample(SYMBOLS, period);
      const len = period * 2 + 1 + rng.int(period);
      const seq = Array.from({ length: len }, (_, i) => unit[i % period]);
      const next = unit[len % period];
      const options = rng.shuffle([next, ...rng.sample(SYMBOLS.filter((s) => s !== next), 3)]);
      const idx = options.indexOf(next);
      return { kind, prompt: 'What comes next?', data: { seq, options }, seconds: 8, solution: idx, check: (x) => Number(x) === idx };
    }
  }
}
