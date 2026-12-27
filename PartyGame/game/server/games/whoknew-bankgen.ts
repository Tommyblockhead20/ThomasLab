// Who Knew? question formats built from the in-game question bank (shared/whoknew-bank.ts).
//
// Each generator picks a bank question with enough usable answers and returns a trivia question, or
// null when the answers don't make a fair one (ties, everyone agreeing, too few answers…). The caller
// runs every generator many times and keeps the best mix.
import { BANK_BY_ID, NA, SKIP, bankKey, fillCity, type BankQ } from '../../shared/whoknew-bank';
import { cleanText, countOne } from '../../shared/text';
import { GameError } from '../framework/game';
import type { Category, Gen, Opt, Person, Question } from './whoknew';

export const fmtNum = (n: number) => (Math.abs(n) >= 1000 ? Math.round(n).toLocaleString('en-US') : String(Math.round(n * 10) / 10));
export const opt = (x: Person): Opt => ({ value: x.id, label: x.name, player: x.id });
const names = (list: Person[]) => list.map((x) => x.name).join(list.length === 2 ? ' and ' : ', ').replace(/, ([^,]*)$/, ' and $1');

// ---------- reading answers ----------
export function rawAnswer(x: Person, q: BankQ): number | string | undefined {
  const v = x.p[bankKey(q.id)];
  if (v === undefined || v === null || v === NA || v === SKIP) return undefined;
  if (q.kind === 'choice' && !q.options!.includes(String(v))) return undefined;
  if (q.cap !== undefined && typeof v === 'number') return Math.min(v, q.cap);
  return v as number | string;
}
export function hasBankAnswer(x: Person, q: BankQ): boolean {
  const v = x.p[bankKey(q.id)];
  return v === SKIP || (v === NA && !!q.na) || rawAnswer(x, q) !== undefined;
}
export const isNumeric = (q: BankQ) => q.kind === 'num' || q.kind === 'scale' || (q.kind === 'choice' && !!q.ordered);
/** A comparable number: the value itself, or an ordered choice's position. */
export function numAnswer(x: Person, q: BankQ): number | undefined {
  const v = rawAnswer(x, q);
  if (v === undefined) return undefined;
  if (q.kind === 'choice') {
    const i = q.options!.indexOf(String(v));
    return i < 0 ? undefined : i;
  }
  return typeof v === 'number' ? v : undefined;
}
const answeredBy = (g: Gen, q: BankQ) => g.people.filter((x) => rawAnswer(x, q) !== undefined);
const numericBy = (g: Gen, q: BankQ) => g.people.filter((x) => numAnswer(x, q) !== undefined);
const sameText = (a: unknown, b: unknown) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

/** How an answer reads on the TV. */
export function show(q: BankQ, v: number | string): string {
  if (q.kind === 'scale') return `${v}/10`;
  if (q.kind === 'choice' || q.kind === 'text') return `“${v}”`;
  const n = Number(v);
  if (q.unit === 'dollars') return `$${fmtNum(n)}`;
  if (q.unit === '%') return `${fmtNum(n)}%`;
  return countOne(`${fmtNum(n)}${n === q.cap ? '+' : ''} ${q.unit ?? ''}`.trim());
}
/** A sentence stating someone's answer. */
export function statement(q: BankQ, name: string, v: number | string, city: string | null): string {
  if (q.say && q.kind === 'num') {
    const n = Number(v);
    const amount = fmtNum(n) + (n === q.cap ? '+' : '');
    return countOne(fillCity(q.say, city).replace('{v}', amount)).replace('{name}', name);
  }
  if (q.kind === 'scale') return `${name} rated ${fillCity(q.rate, city)} ${v} out of 10.`;
  return `${fillCity(q.short, city)}: ${name} said “${v}”.`;
}
const cmpOf = (q: BankQ, city: string | null) => fillCity(q.kind === 'scale' ? `rated ${q.rate} higher` : q.cmp, city);
export const topOf = (q: BankQ, city: string | null, low: boolean) => fillCity(q.kind === 'scale' ? `rated ${q.rate} the ${low ? 'lowest' : 'highest'}` : low ? q.low : q.top, city);
/** "has taken the most" → "have taken the most", for two people at once. */
const plural = (does: string) => does.replace(/^\w+/, (w) => ({ has: 'have', is: 'are', was: 'were', does: 'do' } as Record<string, string>)[w] ?? w.replace(/([^s])s$/, '$1'));
/** "Is this difference big enough to be a fair question?" */
function distinct(q: BankQ, a: number, b: number): boolean {
  if (a === b) return false;
  if (q.log) return Math.max(a, b) >= 1.4 * Math.max(1, Math.min(a, b));
  return true;
}
/** An answer at the very top or bottom of the allowed range: its owner would know they win any comparison. */
function atEnd(q: BankQ, v: number): boolean {
  if (q.kind === 'scale') return v <= 1 || v >= 10;
  if (q.kind === 'choice') return v <= 0 || v >= q.options!.length - 1;
  return v <= (q.min ?? -Infinity) || v >= (q.cap ?? q.max ?? Infinity);
}
/** The room's middle answer (median), rounded to something readable. Less thrown by one wild answer than a mean. */
function roomMedian(q: BankQ, list: Person[]): number {
  const v = list.map((x) => numAnswer(x, q)!).sort((a, b) => a - b);
  const mid = v.length / 2;
  const m = v.length % 2 ? v[Math.floor(mid)] : (v[mid - 1] + v[mid]) / 2;
  return Math.abs(m) >= 100 ? Math.round(m) : Math.round(m * 10) / 10;
}
const averageChart = (q: BankQ, list: Person[]) =>
  list.map((x) => ({ label: x.name, value: numAnswer(x, q)!, display: show(q, rawAnswer(x, q)!), player: x.id })).sort((a, b) => b.value - a.value);
/** A believable but wrong version of an answer: a bit higher or lower, or a neighbouring option. */
function nudge(g: Gen, q: BankQ, v: number | string): number | string | undefined {
  if (q.kind === 'choice') {
    const i = q.options!.indexOf(String(v));
    if (q.ordered) {
      const near = [i - 1, i + 1].filter((j) => j >= 0 && j < q.options!.length);
      return near.length ? q.options![g.rng.pick(near)] : undefined;
    }
    const others = q.options!.filter((o) => o !== v);
    return others.length ? g.rng.pick(others) : undefined;
  }
  const n = Number(v);
  if (q.kind === 'scale') {
    const opts = [n - 3, n - 2, n + 2, n + 3].filter((x) => x >= 1 && x <= 10);
    return opts.length ? g.rng.pick(opts) : undefined;
  }
  const step = q.step ?? 1;
  const lo = q.min ?? 0,
    hi = q.cap ?? q.max ?? Infinity;
  for (let tries = 0; tries < 6; tries++) {
    const f = q.log ? 1.6 + g.rng.next() * 1.4 : 1.25 + g.rng.next() * 0.5;
    let x = g.rng.chance(0.5) ? n * f : n / f;
    if (Math.abs(x - n) < 2 * step) x = n + (g.rng.chance(0.5) ? 2 : -2) * step;
    const big = Math.abs(x) >= 100 ? (Math.abs(x) >= 1000 ? 100 : 5) : 1;
    x = Math.round(x / Math.max(step, big)) * Math.max(step, big);
    if (x >= lo && x <= hi && x !== n) return x;
  }
  return undefined;
}
/** "Ava has taken more flights than Ben." (a beats b on q) */
const beats = (q: BankQ, a: Person, b: Person, city: string | null) => `${a.name} ${cmpOf(q, city)} than ${b.name}.`;

function bankPool(g: Gen, test: (q: BankQ) => boolean): BankQ[] {
  return g.bank.filter(test);
}
const base = (q: BankQ, g: Gen, extra: Partial<Question>): Partial<Question> => ({ sub: fillCity(q.ask, g.city), topic: q.id, ...extra });

// ---------- generators ----------
type Maker = (g: Gen) => Question | null;
export const BANK_GENERATORS: { cat: Category; weight: number; quality: number; make: Maker }[] = [
  // Head to head, numbers: "Who would drive longer before flying: Ava or Ben?"
  {
    cat: 'head2head',
    weight: 3,
    quality: 0.7,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => isNumeric(q) && !!cmpOf(q, g.city)));
      if (!q) return null;
      const list = numericBy(g, q);
      if (list.length < 2) return null;
      const [a, b] = g.rng.sample(list, 2);
      const va = numAnswer(a, q)!,
        vb = numAnswer(b, q)!;
      if (!distinct(q, va, vb) || atEnd(q, va) || atEnd(q, vb)) return null;
      const win = va > vb ? a : b;
      const disp = (x: Person) => show(q, rawAnswer(x, q)!);
      return {
        ...base(q, g, {}),
        key: `h2h-${q.id}-${[a.id, b.id].sort()}`,
        category: 'head2head',
        input: 'pick',
        text: `Who ${cmpOf(q, g.city)}: ${a.name} or ${b.name}?`,
        about: [a.id, b.id],
        options: [opt(a), opt(b)],
        correct: [win.id],
        fact: `${a.name}: ${disp(a)}. ${b.name}: ${disp(b)}.`,
        chart: q.kind === 'choice' ? undefined : [a, b].map((x) => ({ label: x.name, value: numAnswer(x, q)!, display: disp(x), player: x.id, hit: x === win })),
      } as Question;
    },
  },
  // Head to head, choices: "Did Ava and Ben give the same answer?" Each of them knows only their own half.
  {
    cat: 'head2head',
    weight: 2,
    quality: 0.55,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'choice'));
      if (!q) return null;
      const list = answeredBy(g, q);
      if (list.length < 2) return null;
      const [a, b] = g.rng.sample(list, 2);
      const same = sameText(rawAnswer(a, q), rawAnswer(b, q));
      return {
        ...base(q, g, {}),
        key: `same-${q.id}-${[a.id, b.id].sort()}`,
        category: 'head2head',
        input: 'pick',
        text: `${fillCity(q.short, g.city)}: did ${a.name} and ${b.name} give the same answer?`,
        about: [a.id, b.id],
        options: [
          { value: 'same', label: 'Same answer' },
          { value: 'diff', label: 'Different answers' },
        ],
        correct: [same ? 'same' : 'diff'],
        fact: `${a.name}: “${rawAnswer(a, q)}”. ${b.name}: “${rawAnswer(b, q)}”.`,
      } as Question;
    },
  },
  // The whole room, numbers: "Who would wait the longest for a burger?"
  {
    cat: 'group',
    weight: 3,
    quality: 0.75,
    make: (g) => {
      const low = g.rng.chance(0.3);
      const q = g.rng.pick(bankPool(g, (q) => isNumeric(q) && !!topOf(q, g.city, low)));
      if (!q) return null;
      const list = numericBy(g, q);
      if (list.length < 3) return null;
      const vals = list.map((x) => numAnswer(x, q)!);
      const best = low ? Math.min(...vals) : Math.max(...vals);
      const win = list.filter((x) => numAnswer(x, q) === best);
      if (win.length > 1) return null;
      const disp = (x: Person) => show(q, rawAnswer(x, q)!);
      return {
        ...base(q, g, {}),
        key: `grp-${q.id}-${low ? 'min' : 'max'}`,
        category: 'group',
        input: 'pick',
        text: `Who ${topOf(q, g.city, low)}?`,
        about: [],
        options: list.map(opt),
        correct: [win[0].id],
        fact: `${win[0].name}: ${disp(win[0])}.`,
        chart: list.map((x) => ({ label: x.name, value: numAnswer(x, q)!, display: disp(x), player: x.id, hit: x === win[0] })).sort((a, b) => b.value - a.value),
      } as Question;
    },
  },
  // The whole room, a rare answer: "Who picked 'Capybara'?"
  {
    cat: 'group',
    weight: 2,
    quality: 0.6,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'choice' || q.kind === 'text'));
      if (!q) return null;
      const list = answeredBy(g, q);
      if (list.length < 3) return null;
      const counts = new Map<string, Person[]>();
      for (const x of list) {
        const k = String(rawAnswer(x, q)).trim().toLowerCase();
        counts.set(k, [...(counts.get(k) ?? []), x]);
      }
      const solo = [...counts.values()].filter((v) => v.length === 1);
      if (!solo.length) return null;
      const who = g.rng.pick(solo)[0];
      return {
        ...base(q, g, {}),
        key: `grp-${q.id}-${who.id}`,
        category: 'group',
        input: 'pick',
        text: q.kind === 'text' ? `Whose answer was “${rawAnswer(who, q)}”?` : `Only one person answered “${rawAnswer(who, q)}”. Who?`,
        about: [],
        options: list.map(opt),
        correct: [who.id],
        fact: `${who.name}!`,
      } as Question;
    },
  },
  // Odd one out: everyone agreed except one person.
  {
    cat: 'oddone',
    weight: 3,
    quality: 0.85,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'choice'));
      if (!q) return null;
      const list = answeredBy(g, q);
      if (list.length < 4) return null;
      const counts = new Map<string, Person[]>();
      for (const x of list) counts.set(String(rawAnswer(x, q)), [...(counts.get(String(rawAnswer(x, q))) ?? []), x]);
      if (counts.size !== 2) return null;
      const [[common, many], [rare, few]] = [...counts.entries()].sort((a, b) => b[1].length - a[1].length);
      if (few.length !== 1) return null;
      return {
        ...base(q, g, {}),
        key: `odd-${q.id}`,
        category: 'oddone',
        input: 'pick',
        text: `Everyone but one person gave the same answer. Who’s the odd one out?`,
        about: [],
        options: list.map(opt),
        correct: [few[0].id],
        fact: `${many.length} people said “${common}”. ${few[0].name} said “${rare}”.`,
      } as Question;
    },
  },
  // Ranking: 3–5 people, distinct answers.
  {
    cat: 'ranking',
    weight: 3,
    quality: 0.7,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => (q.kind === 'num' || q.kind === 'scale') && !!cmpOf(q, g.city)));
      if (!q) return null;
      const list = numericBy(g, q);
      if (list.length < 3) return null;
      const n = Math.min(list.length, g.rng.pick([3, 4, 4, 5]));
      const pick = g.rng.sample(list, n);
      if (new Set(pick.map((x) => numAnswer(x, q))).size < n) return null;
      const order = pick.slice().sort((a, b) => numAnswer(b, q)! - numAnswer(a, q)!);
      return {
        ...base(q, g, {}),
        key: `rank-${q.id}-${pick.map((x) => x.id).sort()}`,
        category: 'ranking',
        input: 'rank',
        text: `Rank by: ${fillCity(q.short, g.city).toLowerCase()}.`,
        about: pick.map((x) => x.id),
        options: pick.map(opt),
        correct: order.map((x) => x.id),
        unit: 'highest to lowest',
        fact: order.map((x) => `${x.name} (${show(q, rawAnswer(x, q)!)})`).join(' › '),
      } as Question;
    },
  },
  // Estimate the room's median (middle) answer: everyone's own answer is just one data point.
  {
    cat: 'estimate',
    weight: 3,
    quality: 0.65,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => (q.kind === 'num' && q.cap === undefined) || q.kind === 'scale'));
      if (!q) return null;
      const list = numericBy(g, q);
      if (list.length < 3) return null;
      const v = roomMedian(q, list);
      const scale: 'log' | number = q.kind === 'scale' ? 2 : q.log || (q.max ?? 0) >= 1000 ? 'log' : Math.max(1, Math.abs(v) * 0.4, ((q.max ?? 10) - (q.min ?? 0)) * 0.04);
      return {
        ...base(q, g, {}),
        key: `med-${q.id}`,
        category: 'estimate',
        input: 'number',
        text: q.kind === 'scale' ? `${fillCity(q.short, g.city)}: line everyone’s 1–10 ratings up. What’s the middle one?` : `${fillCity(q.short, g.city)}: line everyone’s answers up. What’s the middle one?`,
        about: [],
        correct: v,
        unit: q.kind === 'scale' ? 'out of 10' : q.unit,
        min: q.kind === 'scale' ? 1 : q.min,
        max: q.kind === 'scale' ? 10 : q.max,
        scale,
        fact: `The middle answer: ${show(q, v)}.`,
        chart: averageChart(q, list),
        botGuess: [Math.max(q.min ?? 0, v * 0.5), Math.min(q.max ?? 10, v * 1.6 + 1)],
      } as Question;
    },
  },
  // Math: add up the room's answers.
  {
    cat: 'math',
    weight: 2,
    quality: 0.55,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'num' && !!q.sum && q.cap === undefined));
      if (!q) return null;
      const list = numericBy(g, q);
      // A pair playing together adds up too: each of them knows only their own half.
      if (list.length < Math.min(3, g.people.length)) return null;
      const total = list.reduce((s, x) => s + numAnswer(x, q)!, 0);
      if (total <= 0) return null;
      const who = list.length === g.people.length ? 'everyone' : `these ${list.length} players`;
      return {
        ...base(q, g, {}),
        key: `sum-${q.id}`,
        category: 'math',
        input: 'number',
        text: `${fillCity(q.short, g.city)}: add up the answers of ${who}. What’s the total?`,
        about: [],
        correct: Math.round(total * 10) / 10,
        unit: q.unit,
        min: 0,
        max: 100000,
        scale: Math.max(5, total * 0.35),
        fact: list.map((x) => `${x.name} ${fmtNum(numAnswer(x, q)!)}`).join(' + ') + ` = ${fmtNum(total)}.`,
        chart: list.map((x) => ({ label: x.name, value: numAnswer(x, q)!, display: fmtNum(numAnswer(x, q)!), player: x.id })).sort((a, b) => b.value - a.value),
        botGuess: [total * 0.5, total * 1.5],
      } as Question;
    },
  },
  // Math: the gap between two people's answers.
  {
    cat: 'math',
    weight: 2,
    quality: 0.5,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'num' && !q.log && q.cap === undefined));
      if (!q) return null;
      const list = numericBy(g, q);
      if (list.length < 2) return null;
      const [x, y] = g.rng.sample(list, 2);
      const [a, b] = numAnswer(x, q)! >= numAnswer(y, q)! ? [x, y] : [y, x];
      const diff = Math.round((numAnswer(a, q)! - numAnswer(b, q)!) * 10) / 10;
      if (diff <= 0) return null;
      return {
        ...base(q, g, {}),
        key: `diff-${q.id}-${[a.id, b.id].sort()}`,
        category: 'math',
        input: 'number',
        text: `${fillCity(q.short, g.city)}: how far apart are ${a.name}’s and ${b.name}’s answers?`,
        about: [a.id, b.id],
        correct: diff,
        unit: q.unit,
        min: 0,
        max: q.max,
        scale: Math.max(2, diff * 0.5),
        fact: `${a.name} ${show(q, numAnswer(a, q)!)} − ${b.name} ${show(q, numAnswer(b, q)!)} = ${fmtNum(diff)}.`,
        botGuess: [0, diff * 2 + 2],
      } as Question;
    },
  },
  // Math: the room's average rating.
  {
    cat: 'math',
    weight: 1,
    quality: 0.5,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'scale'));
      if (!q) return null;
      const list = numericBy(g, q);
      if (list.length < 3) return null;
      const avg = list.reduce((s, x) => s + numAnswer(x, q)!, 0) / list.length;
      return {
        ...base(q, g, {}),
        key: `med-${q.id}`,
        category: 'math',
        input: 'number',
        text: `What was the room’s average rating of ${fillCity(q.rate, g.city)}? (1 to 10, decimals welcome)`,
        about: [],
        correct: Math.round(avg * 10) / 10,
        unit: 'out of 10',
        min: 1,
        max: 10,
        scale: 2,
        fact: `${fmtNum(avg)} out of 10.`,
        chart: list.map((x) => ({ label: x.name, value: numAnswer(x, q)!, display: `${numAnswer(x, q)}/10`, player: x.id })).sort((a, b) => b.value - a.value),
        botGuess: [3, 8],
      } as Question;
    },
  },
  // Matching: distinct choice or text answers.
  {
    cat: 'match',
    weight: 3,
    quality: 0.85, // matching is slightly favored
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'choice' || q.kind === 'text'));
      if (!q) return null;
      const list = answeredBy(g, q);
      if (list.length < 3) return null;
      const n = Math.min(list.length, 4);
      const pick = g.rng.sample(list, n);
      if (new Set(pick.map((x) => String(rawAnswer(x, q)).toLowerCase().trim())).size < n) return null;
      const right = g.rng.shuffle(pick.map((x, i) => ({ value: `r${i}`, label: String(rawAnswer(x, q)) })));
      const correct: Record<string, string> = {};
      pick.forEach((x, i) => (correct[x.id] = `r${i}`));
      return {
        ...base(q, g, {}),
        key: `match-${q.id}-${pick.map((x) => x.id).sort()}`,
        category: 'match',
        input: 'match',
        text: `Match each player to their answer: ${fillCity(q.short, g.city).toLowerCase()}.`,
        about: pick.map((x) => x.id),
        left: pick.map(opt),
        right,
        correct,
        fact: pick.map((x) => `${x.name}: ${rawAnswer(x, q)}`).join(' · '),
      } as Question;
    },
  },
  // Majority: what did most of the room pick?
  {
    cat: 'majority',
    weight: 2,
    quality: 0.6,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'choice' && q.options!.length >= 3));
      if (!q) return null;
      const list = answeredBy(g, q);
      if (list.length < 3) return null;
      const count = (o: string) => list.filter((x) => rawAnswer(x, q) === o).length;
      const top = Math.max(...q.options!.map(count));
      const winners = q.options!.filter((o) => count(o) === top);
      if (winners.length > 1 || top === list.length) return null;
      return {
        ...base(q, g, {}),
        key: `maj-${q.id}`,
        category: 'majority',
        input: 'pick',
        text: `What was the room’s most popular answer?`,
        about: [],
        options: q.options!.map((o) => ({ value: o, label: o })),
        correct: winners,
        fact: `${top} of ${list.length} said “${winners[0]}”.`,
        chart: q.options!.map((o) => ({ label: o, value: count(o), display: String(count(o)), hit: o === winners[0] })),
      } as Question;
    },
  },
  // Count: how many picked X?
  {
    cat: 'predict',
    weight: 1,
    quality: 0.45,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'choice'));
      if (!q) return null;
      const list = answeredBy(g, q);
      if (list.length < 4) return null;
      const value = g.rng.pick(q.options!);
      const hits = list.filter((x) => rawAnswer(x, q) === value);
      return {
        ...base(q, g, {}),
        key: `count-${q.id}-${value}`,
        category: 'predict',
        input: 'number',
        text: `Of the ${list.length} players who answered, how many said “${value}”?`,
        about: [],
        correct: hits.length,
        unit: 'players',
        min: 0,
        max: list.length,
        exactish: true,
        fact: `${hits.length} of ${list.length}${hits.length ? `: ${names(hits)}` : ''}.`,
        chart: q.options!.map((o) => ({ label: o, value: list.filter((x) => rawAnswer(x, q) === o).length, display: String(list.filter((x) => rawAnswer(x, q) === o).length), hit: o === value })),
        botGuess: [0, list.length],
      } as Question;
    },
  },
  // Select everyone who…
  {
    cat: 'select',
    weight: 3,
    quality: 0.75,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'choice' || q.kind === 'num' || q.kind === 'scale'));
      if (!q) return null;
      const list = q.kind === 'choice' ? answeredBy(g, q) : numericBy(g, q);
      if (list.length < 4) return null;
      let hits: Person[];
      let text: string;
      let fact: string;
      if (q.kind === 'choice') {
        const value = g.rng.pick(q.options!);
        hits = list.filter((x) => rawAnswer(x, q) === value);
        text = `Select everyone who answered “${value}”.`;
        fact = hits.length ? `${names(hits)}.` : 'Nobody!';
      } else {
        const sorted = list.map((x) => numAnswer(x, q)!).sort((a, b) => a - b);
        const thr = sorted[Math.floor(sorted.length / 2) - (g.rng.chance(0.5) ? 1 : 0)];
        hits = list.filter((x) => numAnswer(x, q)! > thr);
        text = `Select everyone who answered more than ${show(q, thr)}.`;
        fact = list.map((x) => `${x.name} ${show(q, numAnswer(x, q)!)}`).join(' · ');
      }
      if (hits.length < 2 || hits.length > list.length - 1) return null;
      return {
        ...base(q, g, {}),
        key: `sel-${q.id}`,
        category: 'select',
        input: 'multi',
        text,
        about: [],
        options: list.map(opt),
        correct: hits.map((x) => x.id),
        fact,
      } as Question;
    },
  },
  // Shared answer: exactly two players gave the same answer.
  {
    cat: 'shared',
    weight: 2,
    quality: 0.8,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind !== 'scale'));
      if (!q) return null;
      const list = answeredBy(g, q);
      if (list.length < 4) return null;
      const groups = new Map<string, Person[]>();
      for (const x of list) {
        const k = String(rawAnswer(x, q)).trim().toLowerCase();
        groups.set(k, [...(groups.get(k) ?? []), x]);
      }
      const sizes = [...groups.values()].map((v) => v.length);
      if (sizes.filter((s) => s === 2).length !== 1 || sizes.some((s) => s > 2)) return null;
      const two = [...groups.values()].find((v) => v.length === 2)!;
      return {
        ...base(q, g, {}),
        key: `shared-${q.id}`,
        category: 'shared',
        input: 'multi',
        pickCount: 2,
        text: `Exactly two players gave the same answer. Which two?`,
        about: [],
        options: list.map(opt),
        correct: two.map((x) => x.id),
        fact: `${names(two)} both said ${show(q, rawAnswer(two[0], q)!)}.`,
      } as Question;
    },
  },
  // Two fibs and a fact about a pair: three comparisons between the same two people, only one true.
  // Each of them knows their own answers but not the other's, so they can still play.
  {
    cat: 'fibs',
    weight: 3,
    quality: 0.85,
    make: (g) => {
      const pairUp = g.rng.sample(g.people, 2);
      if (pairUp.length < 2) return null;
      const [a, b] = pairUp;
      const usable = g.rng.shuffle(
        g.bank.filter((q) => {
          if (!isNumeric(q) || !cmpOf(q, g.city)) return false;
          const va = numAnswer(a, q),
            vb = numAnswer(b, q);
          return va !== undefined && vb !== undefined && distinct(q, va, vb) && !atEnd(q, va) && !atEnd(q, vb);
        }),
      );
      if (usable.length < 3) return null;
      const lines = usable.slice(0, 3).map((q, i) => {
        const aWins = numAnswer(a, q)! > numAnswer(b, q)!;
        const [w, l] = (i === 0) === aWins ? [a, b] : [b, a]; // the first is true, the others flipped
        return { q, text: beats(q, w, l, g.city) };
      });
      const truth = lines[0].text;
      const opts = g.rng.shuffle(lines.map((x) => x.text)).map((t, i) => ({ value: `s${i}`, label: t }));
      return {
        key: `fibs-${[a.id, b.id].sort()}-${lines[0].q.id}`,
        topic: lines[0].q.id,
        topics: lines.map((x) => x.q.id),
        category: 'fibs',
        input: 'pick',
        text: `Two of these are fibs. Which one is true about ${a.name} and ${b.name}?`,
        about: [a.id, b.id],
        options: opts,
        correct: [opts.find((o) => o.label === truth)!.value],
        fact: lines.map(({ q }) => `${fillCity(q.short, g.city)}: ${a.name} ${show(q, rawAnswer(a, q)!)}, ${b.name} ${show(q, rawAnswer(b, q)!)}`).join('. ') + '.',
      } as Question;
    },
  },
  // Closest call: whose answer is nearest a target value? You know your own distance, not anyone else's.
  {
    cat: 'overunder',
    weight: 2,
    quality: 0.6,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'num' || q.kind === 'scale'));
      if (!q) return null;
      const list = numericBy(g, q);
      if (list.length < 3) return null;
      const vals = list.map((y) => numAnswer(y, q)!).sort((a, b) => a - b);
      const lo = vals[0],
        hi = vals[vals.length - 1];
      if (hi <= lo) return null;
      const step = q.kind === 'scale' ? 1 : (q.step ?? 1);
      const target = Math.round((lo + (0.15 + 0.7 * g.rng.next()) * (hi - lo)) / step) * step;
      const dist = (x: Person) => (q.log ? Math.abs(Math.log((numAnswer(x, q)! + 1) / (target + 1))) : Math.abs(numAnswer(x, q)! - target));
      const sorted = list.slice().sort((a, b) => dist(a) - dist(b));
      if (dist(sorted[0]) === dist(sorted[1])) return null;
      return {
        ...base(q, g, {}),
        key: `near-${q.id}`,
        category: 'overunder',
        input: 'pick',
        text: `${fillCity(q.short, g.city)}: whose answer is closest to ${show(q, target)}?`,
        about: [],
        options: list.map(opt),
        correct: [sorted[0].id],
        fact: `${sorted[0].name} was closest with ${show(q, rawAnswer(sorted[0], q)!)}.`,
        chart: averageChart(q, list).map((c) => ({ ...c, hit: c.player === sorted[0].id })),
      } as Question;
    },
  },
  // Spot the real answers (5+ players): everyone's answer is shown, but all except two were nudged.
  // Nobody may pick their own line, so the two real ones have to find each other.
  {
    cat: 'facts',
    weight: 2,
    quality: 0.8,
    make: (g) => {
      if (g.people.length < 5) return null;
      const q = g.rng.pick(bankPool(g, (q) => q.kind !== 'text' && answeredBy(g, q).length >= 5));
      if (!q) return null;
      const list = g.rng.shuffle(answeredBy(g, q)).slice(0, 8);
      const real = list.slice(0, 2);
      const shown = new Map<string, number | string>();
      // Every line shows a different value, so a duplicate can't give a fake away (or hide a real one).
      const taken = new Set(real.map((x) => show(q, rawAnswer(x, q)!)));
      if (taken.size < 2) return null;
      for (const x of real) shown.set(x.id, rawAnswer(x, q)!);
      for (const x of list.slice(2)) {
        let v: number | string | undefined;
        for (let t = 0; t < 8 && (v === undefined || taken.has(show(q, v))); t++) v = nudge(g, q, rawAnswer(x, q)!);
        if (v === undefined || taken.has(show(q, v))) return null;
        taken.add(show(q, v));
        shown.set(x.id, v);
      }
      const n = list.length;
      const edge: Record<string, number> = {};
      // Random-guess odds: a nudged player has 2 real lines among n−1 options, a real one only 1.
      for (const x of list) edge[x.id] = (real.includes(x) ? 1 : 2) / (n - 1) - ((n - 2) * 2 + 2) / n / (n - 1);
      return {
        ...base(q, g, {}),
        key: `facts-${q.id}`,
        category: 'facts',
        input: 'pick',
        text: `${fillCity(q.short, g.city)}: only two of these are real. Pick one (not your own).`,
        about: [],
        edge,
        noSelf: true,
        options: list.map((x) => ({ value: x.id, label: `${x.name}: ${show(q, shown.get(x.id)!)}`, player: x.id })),
        correct: real.map((x) => x.id),
        fact: list.map((x) => `${x.name} ${show(q, rawAnswer(x, q)!)}`).join(', ') + `. Real: ${names(real)}.`,
      } as Question;
    },
  },
  // ---- formats for answers the others can't use: spread out, tied, or with no clear favourite ----
  // Nobody said it: one real option that no one picked, among ones that someone did. Works even when everyone disagrees.
  {
    cat: 'majority',
    weight: 2,
    quality: 0.75,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'choice' && q.options!.length >= 3));
      if (!q) return null;
      const list = answeredBy(g, q);
      if (list.length < Math.max(2, g.people.length - 1)) return null;
      const said = q.options!.filter((o) => list.some((x) => rawAnswer(x, q) === o)), unsaid = q.options!.filter((o) => !said.includes(o));
      if (said.length < 2 || !unsaid.length) return null;
      const none = g.rng.pick(unsaid), shown = new Set([none, ...g.rng.sample(said, Math.min(3, said.length))]);
      return {
        ...base(q, g, {}),
        key: `none-${q.id}`,
        category: 'majority',
        input: 'pick',
        text: `One of these answers was picked by nobody. Which one?`,
        about: [],
        options: q.options!.filter((o) => shown.has(o)).map((o) => ({ value: o, label: o })),
        correct: [none],
        fact: `Nobody said “${none}”.`,
        chart: q.options!.filter((o) => shown.has(o)).map((o) => ({ label: o, value: list.filter((x) => rawAnswer(x, q) === o).length, display: String(list.filter((x) => rawAnswer(x, q) === o).length), hit: o === none })),
      } as Question;
    },
  },
  // This or that: which of two answers was more popular. For questions without one clear favourite.
  {
    cat: 'majority',
    weight: 2,
    quality: 0.65,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'choice'));
      if (!q) return null;
      const list = answeredBy(g, q);
      if (list.length < 4) return null;
      const count = (o: string) => list.filter((x) => rawAnswer(x, q) === o).length;
      const [a, b] = g.rng.sample(q.options!, 2);
      if (count(a) === count(b) || Math.max(count(a), count(b)) < 2) return null;
      const win = count(a) > count(b) ? a : b;
      return {
        ...base(q, g, {}),
        key: `duel-${q.id}`,
        category: 'majority',
        input: 'pick',
        text: `Which answer got more votes in this room: “${a}” or “${b}”?`,
        about: [],
        options: [a, b].map((o) => ({ value: o, label: o })),
        correct: [win],
        fact: `“${a}” ${count(a)}, “${b}” ${count(b)}.`,
        chart: [a, b].map((o) => ({ label: o, value: count(o), display: String(count(o)), hit: o === win })),
      } as Question;
    },
  },
  // Answer twin: exactly one other person said the same as this player.
  {
    cat: 'shared',
    weight: 2,
    quality: 0.8,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'choice' || q.kind === 'scale'));
      if (!q) return null;
      const list = answeredBy(g, q);
      if (list.length < 4) return null;
      const twins = list.filter((x) => list.filter((y) => sameText(rawAnswer(x, q), rawAnswer(y, q))).length === 2);
      if (!twins.length) return null;
      const who = g.rng.pick(twins), twin = twins.find((y) => y !== who && sameText(rawAnswer(who, q), rawAnswer(y, q)))!;
      return {
        ...base(q, g, {}),
        key: `twin-${q.id}-${who.id}`,
        category: 'shared',
        input: 'pick',
        text: `Exactly one person gave the same answer as ${who.name}. Who?`,
        about: [who.id],
        options: list.filter((x) => x !== who).map(opt),
        correct: [twin.id],
        fact: `${who.name} and ${twin.name} both said ${show(q, rawAnswer(who, q)!)}.`,
      } as Question;
    },
  },
  // Tied at the top: two people share the highest answer, which rules out "who has the most".
  {
    cat: 'shared',
    weight: 2,
    quality: 0.8,
    make: (g) => {
      const low = g.rng.chance(0.3);
      const q = g.rng.pick(bankPool(g, (q) => isNumeric(q) && !!topOf(q, g.city, low)));
      if (!q) return null;
      const list = numericBy(g, q);
      if (list.length < 4) return null;
      const vals = list.map((x) => numAnswer(x, q)!), best = low ? Math.min(...vals) : Math.max(...vals), win = list.filter((x) => numAnswer(x, q) === best);
      if (win.length !== 2) return null;
      return {
        ...base(q, g, {}),
        key: `tied-${q.id}-${low ? 'min' : 'max'}`,
        category: 'shared',
        input: 'multi',
        pickCount: 2,
        text: `It’s a tie! Which two ${plural(topOf(q, g.city, low))}?`,
        about: [],
        options: list.map(opt),
        correct: win.map((x) => x.id),
        fact: `${names(win)}: ${show(q, rawAnswer(win[0], q)!)} each.`,
        chart: averageChart(q, list).map((c) => ({ ...c, hit: win.some((x) => x.id === c.player) })),
      } as Question;
    },
  },
  // How many of us: a headcount past a line. Never spoiled by ties.
  {
    cat: 'predict',
    weight: 2,
    quality: 0.6,
    make: (g) => {
      const q = g.rng.pick(bankPool(g, (q) => q.kind === 'num' || q.kind === 'scale'));
      if (!q) return null;
      const list = numericBy(g, q);
      if (list.length < 4) return null;
      const vals = [...new Set(list.map((x) => numAnswer(x, q)!))].sort((a, b) => a - b);
      if (vals.length < 2) return null;
      const line = g.rng.pick(vals.slice(1)), hits = list.filter((x) => numAnswer(x, q)! >= line);
      return {
        ...base(q, g, {}),
        key: `tally-${q.id}`,
        category: 'predict',
        input: 'number',
        text: `Of the ${list.length} players who answered, how many said ${show(q, line).replace(/\+/, '')} or more?`,
        about: [],
        correct: hits.length,
        unit: 'players',
        min: 0,
        max: list.length,
        exactish: true,
        fact: `${hits.length} of ${list.length}: ${names(hits)}.`,
        chart: averageChart(q, list).map((c) => ({ ...c, hit: hits.some((x) => x.id === c.player) })),
        botGuess: [0, list.length],
      } as Question;
    },
  },
  // Generation gap: older half of the room vs younger half (later rounds only).
  {
    cat: 'gengap',
    weight: 2,
    quality: 0.8,
    make: (g) => {
      if (g.round < 2) return null;
      const aged = g.people.filter((x) => typeof x.p.birthYear === 'number').sort((a, b) => (a.p.birthYear as number) - (b.p.birthYear as number));
      if (aged.length < 4) return null;
      const half = Math.floor(aged.length / 2);
      const older = aged.slice(0, half),
        younger = aged.slice(aged.length - half);
      if ((younger[0].p.birthYear as number) - (older[older.length - 1].p.birthYear as number) < 4) return null;
      const q = g.rng.pick(bankPool(g, (q) => isNumeric(q) && q.kind !== 'choice' && !!cmpOf(q, g.city)));
      if (!q) return null;
      const avg = (side: Person[]) => {
        const v = side.map((x) => numAnswer(x, q)).filter((n): n is number => n !== undefined);
        return v.length >= 2 ? v.reduce((s, n) => s + n, 0) / v.length : null;
      };
      const ao = avg(older),
        ay = avg(younger);
      if (ao === null || ay === null || !distinct(q, ao, ay) || Math.abs(ao - ay) < (q.kind === 'scale' ? 1 : 0.5)) return null;
      const label = (side: Person[]) => names(side);
      return {
        ...base(q, g, {}),
        key: `gap-${q.id}`,
        category: 'gengap',
        input: 'pick',
        text: `Older vs younger! On average, which side ${cmpOf(q, g.city)}?`,
        about: [],
        options: [
          { value: 'older', label: `The elders: ${label(older)}` },
          { value: 'younger', label: `The youngsters: ${label(younger)}` },
        ],
        correct: [ao > ay ? 'older' : 'younger'],
        fact: `Elders averaged ${show(q, Math.round(ao * 10) / 10)}; youngsters averaged ${show(q, Math.round(ay * 10) / 10)}.`,
      } as Question;
    },
  },
];

/** Which formats can use this one question's answers, for the playtest log. */
export function formatsFor(g: Gen, q: BankQ): Category[] {
  const out = new Set<Category>();
  for (const gen of BANK_GENERATORS) for (let i = 0; i < 6 && !out.has(gen.cat); i++) {
    try { if (gen.make({ ...g, bank: [q] })) out.add(gen.cat); } catch { /* not this one */ }
  }
  return [...out];
}

/** A believable wrong answer for "two fibs": someone else's real answer if possible. */
function fakeAnswer(g: Gen, q: BankQ, x: Person): number | string | undefined {
  const real = rawAnswer(x, q)!;
  const others = g.people.filter((y) => y !== x).map((y) => rawAnswer(y, q)).filter((v) => v !== undefined);
  if (q.kind === 'num') {
    const r = Number(real);
    const far = others.map(Number).filter((v) => distinct({ ...q, log: true }, v, r) && Math.abs(v - r) >= 2);
    if (far.length) return g.rng.pick(far);
    const v = Math.round(r >= 4 ? r * g.rng.pick([0.25, 3]) : r + 3 + g.rng.int(6));
    return Math.min(q.cap ?? q.max ?? v, Math.max(q.min ?? 0, v));
  }
  if (q.kind === 'scale') {
    const r = Number(real);
    return r >= 5 ? r - 4 - g.rng.int(Math.min(3, r - 3)) : r + 4 + g.rng.int(Math.min(3, 7 - r));
  }
  if (q.kind === 'choice') {
    const alts = q.options!.filter((o) => o !== real);
    return alts.length ? g.rng.pick(alts) : undefined;
  }
  return undefined;
}

// ---------- validating what players type into the bank ----------
export function cleanBankAnswer(q: BankQ, v: unknown): number | string {
  if (v === null || v === undefined) return SKIP;
  if (v === NA) {
    if (!q.na) throw new GameError('Pick an answer or skip.');
    return NA;
  }
  switch (q.kind) {
    case 'num': {
      const n = Number(v);
      if (!Number.isFinite(n) || n < (q.min ?? 0) || n > (q.max ?? 1e9)) throw new GameError(`Enter a number from ${fmtNum(q.min ?? 0)} to ${fmtNum(q.max ?? 1e9)}.`);
      return q.step && q.step < 1 ? Math.round(n * 100) / 100 : Math.min(q.cap ?? Infinity, Math.round(n));
    }
    case 'scale': {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 10) throw new GameError('Pick 1 to 10.');
      return n;
    }
    case 'choice':
      if (typeof v !== 'string' || !q.options!.includes(v)) throw new GameError('Pick one of the options.');
      return v;
    case 'text': {
      const t = cleanText(v, 40);
      if (!t) throw new GameError('Type an answer or skip.');
      return t;
    }
  }
}

const BOT_TEXT = ['pickles', 'juggling', 'beekeeper', 'Sir Crispy', 'olives', 'Five More Minutes', 'astronaut', 'cheese puffs', 'yodeling', 'Toast', 'mayonnaise'];
/** Random but plausible bank answers for dev bots. */
export function botBankAnswer(q: BankQ, r: Gen['rng']): number | string | null {
  if (r.chance(0.08)) return null;
  if (q.na && r.chance(0.08)) return NA;
  switch (q.kind) {
    case 'num': {
      const lo = q.min ?? 0,
        hi = q.cap ?? q.max ?? 100;
      const v = q.log ? Math.round(Math.exp(Math.log(lo + 1) + r.next() * (Math.log(Math.min(hi, 1e6) + 1) - Math.log(lo + 1))) - 1) : lo + r.next() * Math.min(hi - lo, Math.max(10, (hi - lo) * 0.3));
      return Math.round(Math.min(hi, Math.max(lo, v)));
    }
    case 'scale':
      return 1 + r.int(10);
    case 'choice':
      return r.pick(q.options!);
    case 'text':
      return r.pick(BOT_TEXT);
  }
}

export const bankQ = (id: string) => BANK_BY_ID[id];
