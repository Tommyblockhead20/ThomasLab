// Four more Who Knew? finales, as rough first versions to try out from the developer panel: Missing Letters, The Big Board,
// Room Survey and Two Doors. They work like the ones in whoknew-finales.ts. Wherever possible the answers are about the whole
// room, so nobody knows them outright and nobody sits out.
import { adultOk } from '../../shared/types';
import { blockedWord } from '../../shared/plothand-words';
import { cleanText, editDistance, matchesAnswer, normalizeAnswer } from '../../shared/text';
import { BANK, NA, SKIP, bankForPhone, bankKey, type BankQ } from '../../shared/whoknew-bank';
import { GameError, assignTeams } from '../framework/game';
import { botGood } from '../framework/bots';
import { botBankAnswer, cleanBankAnswer, rawAnswer } from './whoknew-bankgen';
import { GROUP, SURVEYS, groupLine, howMany, splitOf, type Split } from './whoknew-group-content';
import { Special, type Host } from './whoknew-specials';
import type { Person } from './whoknew';

/** A few questions everyone answers on their own phone before the show starts. */
class Quiz {
  private told = new Map<string, Map<string, number | string>>();
  constructor(private h: Host, readonly qs: BankQ[], /** Only these people answer. */ private who?: string[]) {}
  private todo(id: string) { return this.who && !this.who.includes(id) ? undefined : this.qs.find((q) => !this.told.get(id)?.has(q.id)); }
  has(id: string) { return !this.todo(id); }
  tell(id: string, data: any) {
    const q = this.todo(id);
    if (!q || q.id !== data?.id) throw new GameError('That question is done.');
    const v = cleanBankAnswer(q, data.value);
    this.told.set(id, (this.told.get(id) ?? new Map<string, number | string>()).set(q.id, v));
    this.h.ctx.sfx('pop');
  }
  /** Everyone, with tonight's answers added to what they had said before. */
  people(): Person[] {
    return this.h.people().map((x) => ({ ...x, p: { ...x.p, ...Object.fromEntries([...(this.told.get(x.id) ?? [])].map(([k, v]) => [bankKey(k), v])) } as Person['p'] }));
  }
  mine(id: string) { const q = this.todo(id); return { ask: q ? bankForPhone(q, null) : null, n: (this.told.get(id)?.size ?? 0) + 1, total: this.qs.length }; }
  /** Bots fill in the lot at once, so nobody waits on them. */
  bot(id: string) { for (let q = this.todo(id); q; q = this.todo(id)) this.tell(id, { id: q.id, value: botBankAnswer(q, this.h.ctx.rng) }); }
  done() { return this.h.ctx.ids().filter((id) => this.has(id)); }
}
const groupQs = (h: Host, n: number) => h.ctx.rng.shuffle(h.bank().filter((q) => GROUP[q.id])).slice(0, n);

// ---------- Missing Letters ----------
const VOWELS = 'AEIOU', CALL_SECS = 8, PUZZLE_SECS = 90, LOCKED_MS = 5000;
export interface Puzzle { text: string; topic: string }
/** True sentences about the room, shortest first. */
export function makePuzzles(people: Person[], qs: BankQ[], count: number, h: Pick<Host, 'ctx'>): Puzzle[] {
  const r = h.ctx.rng, out: Puzzle[] = [];
  for (const s of r.shuffle(qs.map((q) => splitOf(people, q)).filter((x): x is Split => !!x))) {
    const text = groupLine(s, people.length, r)?.toUpperCase().replace(/[^A-Z ]/g, '');
    if (text && out.length < count) out.push({ text, topic: s.topic.topic });
  }
  return out.sort((a, b) => a.text.length - b.text.length);
}
/** Is `guess` the whole sentence? Small slips in longer words are fine; short words, numbers most of all, have to be right. */
export function solves(guess: string, text: string): boolean {
  const g = guess.toUpperCase().replace(/[^A-Z ]/g, '').split(' ').filter(Boolean), t = text.split(' ');
  return g.join('') === t.join('') || (g.length === t.length && t.every((w, i) => w === g[i] || (w.length > 5 && editDistance(w, g[i]) <= 1)));
}

export class Letters extends Special {
  readonly id = 'letters';
  private quiz: Quiz;
  private puzzles: Puzzle[] = [];
  private i = -1;
  private called = new Set<string>();
  private solved = new Map<string, number>();
  private locked = new Map<string, number>();
  private earned = new Map<string, number>();
  private turns: string[] = [];
  private caller: string | null = null;
  private cancel: (() => void) | null = null;
  private last: { letter: string; n: number; by: string | null } | null = null;
  /** `ready`: puzzles made already (The Big Board ends on one). */
  constructor(h: Host, private ready?: Puzzle[]) { super(h); this.quiz = new Quiz(h, ready ? [] : groupQs(h, 4)); }
  start() {
    if (this.ready) { this.puzzles = this.ready; return this.begin(); }
    this.h.go('quizWrite', 60, () => this.build(), { label: 'Quick questions' });
    this.h.ctx.narrate('First, four quick questions. The puzzles are about all of you.');
  }
  private build() {
    if (this.h.phase() !== 'quizWrite') return;
    const people = this.quiz.people(), asked = new Set(this.quiz.qs);
    this.puzzles = makePuzzles(people, this.quiz.qs, 3, this.h);
    // Not enough to go on: whatever they said earlier tonight.
    if (this.puzzles.length < 3) this.puzzles.push(...makePuzzles(people, BANK.filter((q) => GROUP[q.id] && !asked.has(q)), 3 - this.puzzles.length, this.h));
    if (!this.puzzles.length) return this.h.stop(true);
    this.begin();
  }
  private begin() { this.turns = this.rng.shuffle([...this.h.ctx.ids()]); this.next(); }
  private get p() { return this.puzzles[this.i]; }
  private get hidden() { return [...new Set(this.p.text.replace(/ /g, ''))].filter((c) => !this.called.has(c)); }
  /** Share of the squares still blank. */
  private get blank() { const all = this.p.text.replace(/ /g, ''); return [...all].filter((c) => !this.called.has(c)).length / all.length; }
  private next(): void {
    this.i++;
    if (!this.p) return this.h.stop();
    for (const m of [this.called, this.solved, this.locked, this.earned]) m.clear();
    this.last = null;
    this.h.go('letPlay', PUZZLE_SECS, () => this.tell(), { label: 'Solve it' });
    this.h.ctx.narrate(`${this.p.topic}. Solve it on your phone any time you like.`, true);
    this.h.ctx.sfx('whoosh');
    this.turn();
  }
  private later(ms: number, fn: () => void) {
    this.cancel?.();
    const i = this.i;
    this.cancel = this.h.ctx.after(ms, () => { if (this.h.phase() === 'letPlay' && this.i === i) { fn(); this.h.ctx.update(); } });
  }
  private turn() {
    const here = this.h.ctx.activeIds(), at = this.turns.findIndex((id) => here.includes(id) && !this.solved.has(id));
    if (at < 0) return this.later(800, () => this.tell());
    this.caller = this.turns[at];
    this.turns.push(...this.turns.splice(at, 1));
    // Out of time: the board turns one over by itself, so it never stalls.
    this.later(CALL_SECS * 1000, () => this.call(this.rng.pick(this.hidden), null));
  }
  private call(letter: string, by: string | null) {
    const n = [...this.p.text].filter((c) => c === letter).length;
    this.called.add(letter);
    this.caller = null;
    this.last = { letter, n, by };
    if (by && n && !VOWELS.includes(letter)) this.earned.set(by, (this.earned.get(by) ?? 0) + 8 * n);
    this.h.ctx.sfx(n ? 'reveal' : 'buzz');
    if (!this.hidden.length) this.later(1500, () => this.tell());
    else this.later(1600, () => this.turn());
  }
  private tell() {
    if (this.h.phase() !== 'letPlay') return;
    this.cancel?.();
    this.caller = null;
    const first = [...this.solved.keys()][0], all = new Set([...this.earned.keys(), ...this.solved.keys()]);
    this.pay(Object.fromEntries([...all].map((id) => [id, (this.earned.get(id) ?? 0) + (this.solved.has(id) ? 40 + 110 * this.solved.get(id)! + (id === first ? 25 : 0) : 0)])));
    this.h.go('letTell', 8, () => this.next(), { fixed: true });
    this.h.ctx.sfx(first ? 'win' : 'lose');
    this.h.ctx.narrate(`${this.p.text.toLowerCase()}. ${first ? `${this.name(first)} had it first.` : 'Nobody got it in time.'}`, true);
  }
  act(id: string, type: string, data: any) {
    const phase = this.h.phase();
    if (type === 'tell' && phase === 'quizWrite') {
      this.quiz.tell(id, data);
      if (this.h.allIn(this.quiz)) this.h.ctx.after(400, () => this.build());
    } else if (type === 'letter' && phase === 'letPlay') {
      const c = String(data?.letter ?? '').toUpperCase();
      if (id !== this.caller) throw new GameError('It’s not your turn to call.');
      if (!/^[A-Z]$/.test(c) || this.called.has(c)) throw new GameError('Pick a letter nobody has called.');
      this.call(c, id);
    } else if (type === 'solve' && phase === 'letPlay') {
      if (this.solved.has(id)) throw new GameError('You already solved it.');
      if ((this.locked.get(id) ?? 0) > this.h.now()) throw new GameError('Not yet. Give it a few seconds.');
      if (!solves(String(data?.text ?? ''), this.p.text)) {
        this.locked.set(id, this.h.now() + LOCKED_MS);
        throw new GameError('That’s not it. Try again in 5 seconds.');
      }
      this.solved.set(id, this.blank);
      this.h.ctx.sfx('correct');
      if (this.h.allIn(this.solved)) this.later(900, () => this.tell());
      else if (id === this.caller) this.turn();
    } else throw new GameError('Not now.');
  }
  view() {
    if (this.h.phase() === 'quizWrite') return { done: this.quiz.done(), questions: this.quiz.qs.length };
    if (!this.p) return {};
    const over = this.h.phase() === 'letTell';
    return {
      n: this.i + 1, total: this.puzzles.length, topic: this.p.topic, done: over ? undefined : [...this.solved.keys()], solvers: [...this.solved.keys()], up: this.caller ?? undefined, last: this.last, called: [...this.called],
      // A blank is null: the hidden letters never leave the server.
      words: this.p.text.split(' ').map((w) => [...w].map((c) => (over || this.called.has(c) ? c : null))),
    };
  }
  mine(id: string) { return this.h.phase() === 'quizWrite' ? this.quiz.mine(id) : { calling: id === this.caller, solved: this.solved.has(id) }; }
  bot(id: string) {
    const r = this.rng, phase = this.h.phase();
    if (phase === 'quizWrite') { this.quiz.bot(id); if (this.h.allIn(this.quiz)) this.h.ctx.after(400, () => this.build()); return; }
    if (phase !== 'letPlay' || this.solved.has(id)) return;
    if (id === this.caller) return this.act(id, 'letter', { letter: r.pick(r.chance(0.65) && this.hidden.length ? this.hidden : [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter((c) => !this.called.has(c))) });
    if (botGood(this.h.ctx.global, r, 1.2) && r.chance((1 - this.blank) ** 3 * 0.35)) this.act(id, 'solve', { text: this.p.text });
  }
  advance() { const p = this.h.phase(); if (p === 'quizWrite') this.build(); else if (p === 'letPlay') this.tell(); else this.next(); }
  left() {
    const p = this.h.phase();
    if (p === 'quizWrite' && this.h.allIn(this.quiz)) this.build();
    else if (p === 'letPlay' && this.caller && !this.h.ctx.ids().includes(this.caller)) this.turn();
  }
}

// ---------- The Big Board ----------
type Column = 'crowd' | 'count' | 'person';
const COLUMNS: Record<Column, string> = { crowd: 'Crowd favorites', count: 'How many of us?', person: 'Know them?' };
interface Square { col: Column; value: number; text: string; options: string[]; right: string; who?: string }

/** Three columns of three. Crowd favorites and counts are about everyone; each "Know them?" square is about someone different. */
export function makeBoard(people: Person[], qs: BankQ[], h: Pick<Host, 'ctx'>): { squares: (Square | null)[]; spare: BankQ[] } {
  const r = h.ctx.rng, splits = r.shuffle(qs.map((q) => splitOf(people, q)).filter((x): x is Split => !!x)), used = new Set<Split>();
  const take = (ok: (s: Split) => boolean, n = 3) => { const got = splits.filter((s) => !used.has(s) && ok(s)).slice(0, n); got.forEach((s) => used.add(s)); return got; };
  const crowd = take((s) => !!s.top && s.q.options!.length > 2), names = r.shuffle([...people]);
  const person: Square[] = take((s) => s.q.options!.length > 2).flatMap((s) => {
    const x = names.find((y) => rawAnswer(y, s.q) !== undefined);
    if (!x) return [];
    names.splice(names.indexOf(x), 1);
    return [{ col: 'person', value: 0, text: `${s.q.ask} What did ${x.name} say?`, options: s.q.options!, right: String(rawAnswer(x, s.q)), who: x.id } as Square];
  });
  const count: Square[] = take((s) => [...s.counts].some(([o]) => s.topic.say[o])).map((s) => {
    const [option, k] = r.pick([...s.counts].filter(([o]) => s.topic.say[o])), low = Math.max(0, Math.min(people.length - 3, k - r.int(4)));
    return { col: 'count', value: 0, text: howMany(s, option), options: Array.from({ length: Math.min(4, people.length + 1) }, (_, i) => String(low + i)), right: String(k) } as Square;
  });
  // More to choose from is harder, so it sits lower down.
  const rows = (list: Square[]) => { const l = [...list].sort((a, b) => a.options.length - b.options.length); return [0, 1, 2].map((i) => (l[i] ? { ...l[i], value: (i + 1) * 40 } : null)); };
  const cols = [rows(crowd.map((s) => ({ col: 'crowd', value: 0, text: `${s.q.ask} What did we pick most?`, options: s.q.options!, right: s.top! }))), rows(count), rows(person)];
  return { squares: [0, 1, 2].flatMap((row) => cols.map((c) => c[row])), spare: splits.filter((s) => !used.has(s)).map((s) => s.q) };
}

export class Board extends Special {
  readonly id = 'board';
  private quiz: Quiz;
  private squares: (Square | null)[] = [];
  private spare: BankQ[] = [];
  private gone = new Set<number>();
  private at = -1;
  private picker = '';
  /** The square that hides a wager. */
  private secret = -1;
  private bets = new Map<string, number>();
  private answers = new Map<string, string>();
  private tail: Letters | null = null;
  constructor(h: Host) { super(h); this.quiz = new Quiz(h, groupQs(h, 10)); }
  start() {
    this.h.go('quizWrite', 90, () => this.build(), { label: 'Quick questions' });
    this.h.ctx.narrate('Ten quick taps first. Your answers are what’s on the board.');
  }
  private build() {
    if (this.h.phase() !== 'quizWrite') return;
    const b = makeBoard(this.quiz.people(), this.quiz.qs, this.h), open = b.squares.flatMap((s, i) => (s ? [i] : []));
    if (open.length < 5) return this.h.stop(true);
    this.squares = b.squares;
    this.spare = b.spare;
    this.secret = this.rng.pick(open.filter((i) => i > 2).length ? open.filter((i) => i > 2) : open);
    this.picker = this.rng.pick(this.h.ctx.ids());
    this.pick();
  }
  private get s() { return this.squares[this.at]!; }
  private get open() { return this.squares.flatMap((s, i) => (s && !this.gone.has(i) && (!s.who || this.h.ctx.ids().includes(s.who)) ? [i] : [])); }
  private pick(): void {
    this.answers.clear();
    this.bets.clear();
    if (!this.open.length) return this.finish();
    if (!this.h.ctx.activeIds().includes(this.picker)) this.picker = this.rng.pick(this.h.ctx.ids());
    this.h.go('boardPick', 12, () => this.choose(this.rng.pick(this.open)), { label: `${this.name(this.picker)} picks` });
    this.h.ctx.narrate(`${this.name(this.picker)}, pick a square.`, true);
  }
  private choose(i: number) {
    if (this.h.phase() !== 'boardPick') return;
    this.at = i;
    this.gone.add(i);
    if (i !== this.secret) return this.ask();
    this.h.go('boardBet', 14, () => this.ask(), { label: 'Place a wager' });
    this.h.ctx.sfx('sting');
    this.h.ctx.narrate('It’s the hidden wager! Everyone can risk up to a third of their points.', true);
  }
  /** Up to a third of what you have, and never less than a little. */
  private most(id: string) { return Math.max(60, Math.round((this.h.ctx.scores.get(id) ?? 0) / 30) * 10); }
  private ask() {
    this.h.go('boardAsk', 18, () => this.tell(), { label: COLUMNS[this.s.col] });
    this.h.ctx.narrate(this.s.text, true);
    this.h.ctx.sfx('whoosh');
  }
  private tell() {
    if (this.h.phase() !== 'boardAsk') return;
    const s = this.s, got: Record<string, number> = {}, right = [...this.answers].filter(([id, v]) => id !== s.who && v === s.right).map(([id]) => id);
    for (const id of this.h.ctx.ids()) {
      const v = this.answers.get(id), bet = this.at === this.secret ? (this.bets.get(id) ?? 0) / this.h.weight : 0;
      // The person it's about knows the answer, so they call how many of the others will get it.
      const hit = id === s.who ? (v === undefined ? 0 : Math.max(0, 1 - Math.abs(Number(v) - right.length) / 2)) : v === s.right ? 1 : 0;
      got[id] = s.value * hit + (hit === 1 ? bet : -bet);
    }
    this.pay(got);
    // The quickest right answer picks next.
    if (right.length) this.picker = right[0];
    this.h.go('boardTell', 7, () => this.pick(), { fixed: true });
    this.h.ctx.sfx(right.length ? 'correct' : 'buzz');
    this.h.ctx.narrate(`${s.right}. ${right.length ? `${this.name(right[0])} was quickest.` : 'Nobody had it.'}`, true);
  }
  /** One big puzzle closes the show. */
  private finish() {
    const [p] = makePuzzles(this.quiz.people(), this.spare.length ? this.spare : this.quiz.qs, 1, this.h);
    if (!p) return this.h.stop();
    this.tail = new Letters({ ...this.h, weight: this.h.weight * 2, pay: (id, n) => { this.points.set(id, (this.points.get(id) ?? 0) + n); this.h.pay(id, n); }, stop: () => this.h.stop() }, [p]);
    this.tail.start();
  }
  act(id: string, type: string, data: any) {
    if (this.tail) return this.tail.act(id, type, data);
    const phase = this.h.phase();
    if (type === 'tell' && phase === 'quizWrite') {
      this.quiz.tell(id, data);
      if (this.h.allIn(this.quiz)) this.h.ctx.after(400, () => this.build());
    } else if (type === 'square' && phase === 'boardPick') {
      if (id !== this.picker) throw new GameError('It’s not your pick.');
      if (!this.open.includes(Number(data?.i))) throw new GameError('That one is gone.');
      this.choose(Number(data.i));
    } else if (type === 'wager' && phase === 'boardBet') {
      const n = Number(data?.n);
      if (this.bets.has(id)) throw new GameError('Your wager is in.');
      if (!Number.isFinite(n) || n < 0 || n > this.most(id)) throw new GameError('That’s more than you can risk.');
      this.bets.set(id, Math.round(n));
      this.h.ctx.sfx('coin');
      if (this.h.allIn(this.bets)) this.h.ctx.after(500, () => this.h.phase() === 'boardBet' && this.ask());
    } else if (type === 'answer' && phase === 'boardAsk') {
      const v = String(data?.value ?? '');
      if (this.answers.has(id)) throw new GameError('You already answered.');
      if (id === this.s.who ? !(Number(v) >= 0 && Number(v) < this.h.ctx.ids().length) : !this.s.options.includes(v)) throw new GameError('Pick one of the answers.');
      this.answers.set(id, v);
      this.h.ctx.sfx('pop');
      if (this.h.allIn(this.answers)) this.h.ctx.after(500, () => this.tell());
    } else throw new GameError('Not now.');
  }
  view(): Record<string, unknown> {
    if (this.tail) return { ...this.tail.view(), gains: this.tail.gains, closing: true };
    const phase = this.h.phase();
    if (phase === 'quizWrite') return { done: this.quiz.done(), questions: this.quiz.qs.length };
    const s = phase === 'boardAsk' || phase === 'boardTell' ? this.s : null;
    return {
      n: this.gone.size, columns: Object.values(COLUMNS), squares: this.squares.map((x, i) => (x && !this.gone.has(i) ? x.value * this.h.weight : null)), up: phase === 'boardPick' ? this.picker : undefined, wager: this.at === this.secret && phase !== 'boardPick',
      done: phase === 'boardAsk' ? [...this.answers.keys()] : phase === 'boardBet' ? [...this.bets.keys()] : undefined,
      ...(phase === 'boardBet' ? { about: COLUMNS[this.s.col] } : {}),
      crowd: this.h.ctx.ids().length,
      ...(s ? { ask: { text: s.text, options: s.options, col: COLUMNS[s.col], value: s.value * this.h.weight }, who: s.who } : {}),
      ...(phase === 'boardTell' ? { right: s!.right, said: Object.fromEntries([...this.answers].filter(([id]) => id !== s!.who)) } : {}),
    };
  }
  mine(id: string): Record<string, unknown> {
    if (this.tail) return this.tail.mine(id);
    const phase = this.h.phase();
    if (phase === 'quizWrite') return this.quiz.mine(id);
    return { picking: phase === 'boardPick' && id === this.picker, most: this.most(id), bet: this.bets.get(id) ?? null, answer: this.answers.get(id) ?? null };
  }
  bot(id: string) {
    if (this.tail) return this.tail.bot(id);
    const r = this.rng, phase = this.h.phase();
    if (phase === 'quizWrite') { this.quiz.bot(id); if (this.h.allIn(this.quiz)) this.h.ctx.after(400, () => this.build()); }
    else if (phase === 'boardPick' && id === this.picker) this.choose(r.pick(this.open));
    else if (phase === 'boardBet' && !this.bets.has(id)) this.act(id, 'wager', { n: Math.round(this.most(id) * r.next()) });
    else if (phase === 'boardAsk' && !this.answers.has(id)) this.act(id, 'answer', { value: id === this.s.who ? r.int(this.h.ctx.ids().length) : botGood(this.h.ctx.global, r, 0.7) ? this.s.right : r.pick(this.s.options) });
  }
  advance() {
    if (this.tail) return this.tail.advance();
    const p = this.h.phase();
    if (p === 'quizWrite') this.build(); else if (p === 'boardPick') this.choose(this.rng.pick(this.open)); else if (p === 'boardBet') this.ask(); else if (p === 'boardAsk') this.tell(); else this.pick();
  }
  left() {
    if (this.tail) return this.tail.left();
    const p = this.h.phase();
    if (p === 'quizWrite' && this.h.allIn(this.quiz)) this.build();
    else if (p === 'boardPick' && !this.h.ctx.ids().includes(this.picker)) this.pick();
    else if (p === 'boardAsk' && this.answers.size && this.h.allIn(this.answers)) this.tell();
  }
}

// ---------- Room Survey ----------
const STRIKES = 5, SURVEY_ROUNDS = 3, SHOWN = 6;
export interface Slot { text: string; by: string[]; also: string[]; found: string | null }
const same = (a: string, b: string) => matchesAnswer(a, [b]) || matchesAnswer(b, [a]);
/** The same answer from two people is one line on the board, worth more. */
export function groupAnswers(list: { by: string; text: string }[]): Slot[] {
  const out: Slot[] = [];
  for (const { by, text } of list) {
    const hit = out.find((s) => s.also.some((x) => same(text, x)));
    if (!hit) out.push({ text, by: [by], also: [text], found: null });
    else { hit.also.push(text); if (!hit.by.includes(by)) hit.by.push(by); }
  }
  return out.sort((a, b) => b.by.length - a.by.length).slice(0, SHOWN);
}

/** Two teams, each guessing what the OTHER team said, both at once: you'd know your own team's answers. */
export class Survey extends Special {
  readonly id = 'survey';
  private sides: string[][] = [];
  private prompts: (typeof SURVEYS)[number][] = [];
  private wrote = new Map<string, string[][]>();
  private i = -1;
  /** boards[k] is what side k has to find: the other side's answers. */
  private boards: Slot[][] = [[], []];
  private misses: { text: string; by: string }[][] = [[], []];
  start() {
    const ids = this.h.ctx.ids(), used = this.h.ctx.used('whoknew-survey'), r = this.rng;
    if (SURVEYS.filter((x) => !used.has(x.id)).length < SURVEY_ROUNDS) used.clear();
    this.prompts = r.shuffle(SURVEYS.filter((x) => !used.has(x.id))).slice(0, SURVEY_ROUNDS);
    this.prompts.forEach((x) => used.add(x.id));
    this.sides = assignTeams(ids, [Math.ceil(ids.length / 2), Math.floor(ids.length / 2)], r, this.h.ctx.teamHistory, this.h.ctx.forcedTeams);
    this.h.go('surveyWrite', 75, () => this.next(), { label: 'Fill in the survey' });
    this.h.ctx.narrate('Three survey questions, two answers each. Be obvious! You score when the other team guesses what you said.');
  }
  private side(id: string) { return this.sides.findIndex((s) => s.includes(id)); }
  private get full() { return { has: (id: string) => this.side(id) < 0 || (this.wrote.get(id)?.length ?? 0) >= SURVEY_ROUNDS }; }
  private next(): void {
    this.i++;
    if (this.i >= SURVEY_ROUNDS) return this.h.stop();
    this.boards = [0, 1].map((k) => groupAnswers(this.sides[1 - k].flatMap((id) => (this.wrote.get(id)?.[this.i] ?? []).map((text) => ({ by: id, text })))));
    this.misses = [[], []];
    if (!this.boards.some((b) => b.length)) return this.next();
    this.h.go('surveyPlay', 50, () => this.tell(), { label: 'What did they say?' });
    this.h.ctx.narrate(`${this.prompts[this.i].text}. What did the other team say?`, true);
    this.h.ctx.sfx('whoosh');
  }
  private out(k: number) { return this.misses[k].length >= STRIKES || this.boards[k].every((s) => s.found) || !this.sides[k].some((id) => this.h.ctx.activeIds().includes(id)); }
  private tell() {
    if (this.h.phase() !== 'surveyPlay') return;
    const got: Record<string, number> = {}, add = (id: string, n: number) => { got[id] = (got[id] ?? 0) + n; };
    this.boards.forEach((b, k) => {
      for (const s of b.filter((x) => x.found)) {
        for (const id of this.sides[k]) add(id, 10 + 10 * s.by.length);
        add(s.found!, 15);
        for (const id of s.by) add(id, 12);
      }
      if (b.length > 1 && b.every((s) => s.found)) for (const id of this.sides[k]) add(id, 30);
    });
    this.pay(got);
    this.h.go('surveyTell', 10, () => this.next(), { fixed: true });
    const n = this.boards.flat().filter((s) => s.found).length;
    this.h.ctx.sfx(n ? 'win' : 'lose');
    this.h.ctx.narrate(`${n} of ${this.boards.flat().length} found. Here’s the rest.`, true);
  }
  private checkOut() { if (this.out(0) && this.out(1)) this.h.ctx.after(1200, () => this.tell()); }
  act(id: string, type: string, data: any) {
    const phase = this.h.phase(), k = this.side(id), text = (v: unknown) => cleanText(String(v ?? ''), 28);
    if (k < 0) throw new GameError('You can join in next time.');
    if (type === 'fill' && phase === 'surveyWrite') {
      const mine = this.wrote.get(id) ?? [], said = (Array.isArray(data?.answers) ? data.answers : []).map(text).filter((t: string) => normalizeAnswer(t)).slice(0, 2) as string[];
      if (mine.length >= SURVEY_ROUNDS) throw new GameError('Yours is all in.');
      if (!said.length) throw new GameError('Write something first.');
      if (said.length > 1 && same(said[0], said[1])) throw new GameError('Give two different answers.');
      if (said.some((t) => t.toLowerCase().split(/[^a-z]+/).some((w) => w && blockedWord(w, adultOk(this.h.ctx.global.rating))))) throw new GameError('Try another word.');
      this.wrote.set(id, [...mine, said]);
      this.h.ctx.sfx('pop');
      if (this.h.allIn(this.full)) this.h.ctx.after(500, () => this.h.phase() === 'surveyWrite' && this.next());
    } else if (type === 'guess' && phase === 'surveyPlay') {
      const t = text(data?.text);
      if (this.out(k)) throw new GameError('Your team is done with this one.');
      if (!normalizeAnswer(t)) throw new GameError('Type a guess.');
      const hit = this.boards[k].find((s) => s.also.some((x) => same(t, x)));
      if (hit?.found) throw new GameError('That one is already up.');
      if (!hit && this.misses[k].some((m) => same(m.text, t))) throw new GameError('Your team already tried that.');
      if (hit) hit.found = id; else this.misses[k].push({ text: t, by: id });
      this.h.ctx.sfx(hit ? 'correct' : 'buzz');
      this.checkOut();
    } else throw new GameError('Not now.');
  }
  view() {
    if (this.h.phase() === 'surveyWrite') return { sides: this.sides, done: this.h.ctx.ids().filter((id) => this.full.has(id)), questions: SURVEY_ROUNDS };
    if (!this.prompts[this.i]) return { sides: this.sides };
    const over = this.h.phase() === 'surveyTell';
    return {
      n: this.i + 1, total: SURVEY_ROUNDS, sides: this.sides, prompt: this.prompts[this.i].text, strikes: STRIKES, misses: this.misses,
      boards: this.boards.map((b) => b.map((s) => ({ count: s.by.length, found: s.found, ...(s.found || over ? { text: s.text } : {}), ...(over ? { by: s.by } : {}) }))),
    };
  }
  mine(id: string) {
    const k = this.side(id), n = this.wrote.get(id)?.length ?? 0;
    return this.h.phase() === 'surveyWrite' ? { side: k, n, prompt: k < 0 ? null : (this.prompts[n]?.text ?? null) } : { side: k, out: k < 0 || this.out(k) };
  }
  bot(id: string) {
    const r = this.rng, phase = this.h.phase(), k = this.side(id);
    if (k < 0) return;
    // The first few on each list are the obvious ones.
    const say = (list: string[], not: string[] = []) => r.pick(list.filter((x) => !not.includes(x)).slice(0, 4));
    if (phase === 'surveyWrite') for (let n = this.wrote.get(id)?.length ?? 0; n < SURVEY_ROUNDS; n++) { const a = say(this.prompts[n].bots); this.act(id, 'fill', { answers: [a, say(this.prompts[n].bots, [a])] }); }
    else if (phase === 'surveyPlay' && !this.out(k) && r.chance(0.35)) this.act(id, 'guess', { text: r.pick(this.prompts[this.i].bots) });
  }
  advance() { const p = this.h.phase(); if (p === 'surveyPlay') this.tell(); else this.next(); }
  left() { const p = this.h.phase(); if (p === 'surveyWrite' && this.wrote.size && this.h.allIn(this.full)) this.next(); else if (p === 'surveyPlay') this.checkOut(); }
}

// ---------- Two Doors ----------
const DOORS = 5;
export class Doors extends Special {
  readonly id = 'doors';
  private pairs: string[][] = [];
  private k = -1;
  private at = 0;
  private quiz!: Quiz;
  private calls = new Map<string, boolean[]>();
  private matched: boolean[] = [];
  private bank: BankQ[] = [];
  start() {
    const ids = this.rng.shuffle([...this.h.ctx.ids()]);
    // Two pairs once that still leaves people to watch each one.
    this.pairs = [ids.slice(0, 2), ...(ids.length >= 5 ? [ids.slice(2, 4)] : [])];
    this.bank = this.rng.shuffle(this.h.bank().filter((q) => q.kind === 'choice' && !q.gens && !q.city && !q.era && q.options!.length <= 4));
    this.next();
  }
  private get pair() { return this.pairs[this.k]; }
  private next(): void {
    this.k++;
    if (!this.pair || !this.pair.every((id) => this.h.ctx.ids().includes(id))) return this.k < this.pairs.length ? this.next() : this.h.stop();
    const qs = this.bank.splice(0, DOORS);
    if (qs.length < 3) return this.h.stop(!this.points.size);
    this.quiz = new Quiz(this.h, qs, this.pair);
    this.calls.clear();
    this.matched = [];
    this.at = 0;
    const [a, b] = this.pair.map((id) => this.name(id));
    this.h.go('doorsAsk', 50, () => this.open(), { label: 'Behind the doors' });
    this.h.ctx.narrate(`${a} and ${b}, step behind the doors. No talking! The rest of you: where will they say the same thing?`, true);
    this.h.ctx.sfx('whoosh');
  }
  private get ready() { return { has: (id: string) => (this.pair.includes(id) ? this.quiz.has(id) : (this.calls.get(id)?.length ?? 0) >= this.quiz.qs.length) }; }
  private said(id: string, q: BankQ) { const x = this.quiz.people().find((y) => y.id === id), v = x?.p[bankKey(q.id)]; return v === undefined || v === SKIP || v === NA ? null : String(v); }
  /** One door, then the other. */
  private open(): void {
    const q = this.quiz.qs[this.at], [one] = this.pair;
    if (!q) return this.next();
    this.at++;
    this.h.go('doorsOpen', 6, () => this.match(), { fixed: true });
    this.h.ctx.sfx('open');
    this.h.ctx.narrate(`${q.ask} ${this.name(one)} said… ${this.said(one, q) ?? 'nothing'}.`, true);
  }
  private match() {
    if (this.h.phase() !== 'doorsOpen') return;
    const q = this.quiz.qs[this.at - 1], [a, b] = this.pair.map((id) => this.said(id, q)), match = a !== null && a === b;
    this.matched[this.at - 1] = match;
    // The pair scores for thinking alike, everyone else for calling it.
    this.pay({ ...Object.fromEntries([...this.calls].map(([id, c]) => [id, c[this.at - 1] === match ? 30 : 0])), ...Object.fromEntries(this.pair.map((id) => [id, match ? 45 : 0])) });
    this.h.go('doorsTell', 5, () => this.open(), { fixed: true });
    this.h.ctx.sfx(match ? 'correct' : 'buzz');
    this.h.ctx.narrate(match ? `${this.name(this.pair[1])} said the same!` : `${this.name(this.pair[1])} said ${b ?? 'nothing'}.`, true);
  }
  act(id: string, type: string, data: any) {
    if (this.h.phase() !== 'doorsAsk') throw new GameError('Not now.');
    if (type === 'tell') this.quiz.tell(id, data);
    else if (type === 'call') {
      const mine = this.calls.get(id) ?? [];
      if (this.pair.includes(id)) throw new GameError('You’re behind a door!');
      if (mine.length >= this.quiz.qs.length || Number(data?.i) !== mine.length) throw new GameError('You already called that one.');
      this.calls.set(id, [...mine, !!data?.yes]);
    } else throw new GameError('Not now.');
    if (this.h.allIn(this.ready)) this.h.ctx.after(500, () => this.h.phase() === 'doorsAsk' && this.open());
  }
  view() {
    if (!this.pair) return {};
    const tell = this.h.phase() === 'doorsTell', open = tell || this.h.phase() === 'doorsOpen', q = this.quiz.qs[this.at - 1];
    return {
      n: this.k * 10 + this.at, stand: this.pair, pair: this.pair, total: this.quiz.qs.length, matched: this.matched, done: open ? undefined : this.h.ctx.ids().filter((id) => this.ready.has(id)),
      ...(open && q ? { ask: q.ask, said: [this.said(this.pair[0], q) ?? 'No answer', ...(tell ? [this.said(this.pair[1], q) ?? 'No answer'] : [])] } : {}),
      ...(tell ? { calls: Object.fromEntries([...this.calls].map(([id, c]) => [id, c[this.at - 1]])) } : {}),
    };
  }
  mine(id: string) {
    if (this.h.phase() !== 'doorsAsk') return {};
    if (this.pair.includes(id)) return { behind: true, ...this.quiz.mine(id) };
    const i = this.calls.get(id)?.length ?? 0, q = this.quiz.qs[i];
    return { i, call: q ? { text: q.ask, options: q.options } : null };
  }
  bot(id: string) {
    if (this.h.phase() !== 'doorsAsk' || this.ready.has(id)) return;
    if (this.pair.includes(id)) { this.quiz.bot(id); if (this.h.allIn(this.ready)) this.h.ctx.after(500, () => this.h.phase() === 'doorsAsk' && this.open()); }
    else for (let i = this.calls.get(id)?.length ?? 0; i < this.quiz.qs.length; i++) this.act(id, 'call', { i, yes: this.rng.chance(0.4) });
  }
  advance() { if (this.h.phase() === 'doorsOpen') this.match(); else this.open(); }
  left() {
    if (this.h.phase() !== 'doorsAsk') return;
    if (!this.pair.every((id) => this.h.ctx.ids().includes(id))) this.next();
    else if (this.h.allIn(this.ready)) this.open();
  }
}
