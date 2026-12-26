// Who Knew?'s finales. Every game ends on one of them, in rotation. Each is a little game of its own that the main game
// (whoknew.ts) hands the floor to: Dollhouse, Social map, Forgery and Time capsule, with more in whoknew-finales.ts and whoknew-shows.ts. The bets need the
// scores and live in whoknew.ts itself. Each pays roughly 300 to someone who does well, times `Host.weight`.
import { adultOk } from '../../shared/types';
import { cleanText } from '../../shared/text';
import { blockedWord } from '../../shared/plothand-words';
import { FUN, MORNINGS, WORK, cleanDay, type Day } from '../../shared/whoknew-day';
import { BANK, bankKey, type BankQ } from '../../shared/whoknew-bank';
import { GameError, type GameContext } from '../framework/game';
import { botGood } from '../framework/bots';
import { hasBankAnswer } from './whoknew-bankgen';
import { FAKES, FORGERY, FORGERY_MATURE } from './whoknew-forgery-content';
import type { Person } from './whoknew';

export type SpecialId = 'dollhouse' | 'map' | 'forgery' | 'capsule';
/** Everything a game can end on. */
export type FinaleId = SpecialId | 'line' | 'split' | 'seats' | 'prove' | 'bets' | 'letters' | 'board' | 'survey' | 'doors';
export const FINALES: Record<FinaleId, { name: string; min: number; rules: string }> = {
  dollhouse: { name: 'Dollhouse', min: 3, rules: 'Everyone’s typical day plays out in one house, but only as shadows. Work out who is who. The sooner you’re right, the more it pays.' },
  map: { name: 'Social map', min: 4, rules: 'Everyone is a light on a map. The closer two lights are, the closer those two people are, in one way or another. One light at a time: who is it?' },
  forgery: { name: 'Forgery', min: 3, rules: 'One person answers honestly. Everyone else forges an answer in their name. Spot the real one, and fool people with yours.' },
  line: { name: 'The Lineup', min: 4, rules: 'One question, one line, from least to most. People join it one at a time: where does each of them fit?' },
  split: { name: 'Down the middle', min: 4, rules: 'Write a yes or no question for the others. You want exactly half of them to say yes, and the closer you get, the more it pays.' },
  seats: { name: 'Seating plan', min: 4, rules: 'A dinner party with very fussy guests. The clues come from things you’ve said about yourselves. Work out who sits where, and be quick.' },
  prove: { name: 'Prove it', min: 3, rules: 'Pick a dare and how far you’ll go. Everyone else bets on whether you can. Then you do it, right here, right now.' },
  bets: { name: 'Place your bets', min: 3, rules: 'Everyone guesses a number about this room. Then bet on whoever’s guess you trust. The closest one that isn’t too high wins, and long shots pay more.' },
  letters: { name: 'Missing Letters', min: 3, rules: 'Every puzzle is something true about this whole room. Take turns calling letters, and solve it on your phone the moment you see it. The more blanks, the more it pays.' },
  board: { name: 'The Big Board', min: 3, rules: 'A board of questions, all about you lot. Everyone answers every one, and the quickest right answer picks the next. One square hides a wager.' },
  survey: { name: 'Room Survey', min: 4, rules: 'Two teams. Everyone fills in the same survey, then each team guesses what the other one said. Five misses and you’re out.' },
  doors: { name: 'Two Doors', min: 3, rules: 'Two people step behind two doors and answer the same questions. Everyone else calls it: same answer, or not?' },
  capsule: { name: 'Time capsule', min: 3, rules: 'Seal in what you think someone will say. Then they answer for real, in front of everyone.' },
};
/**
 * The finales real games rotate through. Empty until they've been tried with real people from the developer panel's test
 * menu (shared/trials.ts): adding an id here is all it takes. With none, the game ends after round 3.
 */
export const READY = new Set<FinaleId>();
/** What the main game lends a special. */
export interface Host {
  ctx: GameContext;
  people(): Person[];
  now(): number;
  phase(): string;
  go(phase: string, seconds: number, next: () => void, opts?: { fixed?: boolean; label?: string; answers?: boolean }): void;
  /** Has everyone still playing done it? `not`: people it doesn't apply to. */
  allIn(done: { has(id: string): boolean }, not?: string[]): boolean;
  pay(id: string, points: number): void;
  /** The special is over. `swap`: it couldn't be played after all, so try another. */
  stop(swap?: boolean): void;
  bank(): BankQ[];
  /** Everything pays this many times over. */
  weight: number;
}
const LETTERS = 'ABCDEFGHIJKLMNOP';

export abstract class Special {
  abstract readonly id: FinaleId;
  /** What everyone has made from this special so far. */
  readonly points = new Map<string, number>();
  /** From the latest reveal alone. */
  gains: Record<string, number> = {};
  constructor(protected h: Host) {}
  abstract start(): void;
  abstract act(id: string, type: string, data: any): void;
  /** For the TV and every phone: nothing secret. */
  abstract view(): Record<string, unknown>;
  abstract mine(id: string): Record<string, unknown>;
  abstract bot(id: string): void;
  /** The host skipped ahead. */
  abstract advance(): void;
  /** Someone left: maybe everyone else is already in. */
  abstract left(): void;

  protected get rng() { return this.h.ctx.rng; }
  protected name(id: string) { return this.h.ctx.name(id); }
  protected pay(list: Record<string, number>) {
    this.gains = {};
    for (const [id, n] of Object.entries(list)) {
      const pts = Math.round(n * this.h.weight);
      this.gains[id] = pts;
      if (!pts) continue;
      this.points.set(id, (this.points.get(id) ?? 0) + pts);
      this.h.pay(id, pts);
    }
  }
}

/** For the Dollhouse: lettered strangers, and everyone's guesses at who they are. */
class Tags {
  readonly letters: string[];
  private who = new Map<string, string>();
  /** Player -> letter -> who they say it is, and when they said so. */
  readonly said = new Map<string, Map<string, { id: string; at: number }>>();
  constructor(ids: string[]) {
    ids.forEach((id, i) => this.who.set(LETTERS[i], id));
    this.letters = [...this.who.keys()];
  }
  truth(letter: string) { return this.who.get(letter)!; }
  letterOf(id: string) { return this.letters.find((l) => this.who.get(l) === id) ?? null; }
  /** Yours is given, so there is nothing to work out there. */
  toFind(id: string) { return this.letters.filter((l) => this.who.get(l) !== id); }
  tag(by: string, letter: string, id: string | null, at: number) {
    if (!this.who.has(letter) || this.who.get(letter) === by) throw new GameError('Pick one of the others.');
    if (id !== null && (id === by || ![...this.who.values()].includes(id))) throw new GameError('Pick someone who is in it.');
    const mine = this.said.get(by) ?? new Map<string, { id: string; at: number }>();
    this.said.set(by, mine);
    if (mine.get(letter)?.id === id) return;
    // A name can only be in one place.
    for (const [l, t] of mine) if (t.id === id) mine.delete(l);
    if (id === null) mine.delete(letter);
    else mine.set(letter, { id, at });
  }
  mine(id: string) { return Object.fromEntries([...(this.said.get(id) ?? [])].map(([l, t]) => [l, t.id])); }
  full(id: string) { return this.toFind(id).every((l) => this.said.get(id)?.has(l)); }
  hits() { return Object.fromEntries(this.letters.map((l) => [l, [...this.said].filter(([, m]) => m.get(l)?.id === this.truth(l)).map(([id]) => id)])); }
}

// ---------- Dollhouse ----------
const HOUSE_MAX = 8, WATCH_SECS = 75;
class Dollhouse extends Special {
  readonly id = 'dollhouse';
  private days = new Map<string, Day>();
  private tags: Tags | null = null;
  private began = 0;
  start() {
    this.h.go('dayWrite', 75, () => this.watch(), { label: 'Your typical day' });
    this.h.ctx.narrate('Tell your phone about a typical day. Nobody sees it until it is in the house.');
  }
  private watch() {
    if (this.h.phase() !== 'dayWrite') return;
    const ids = this.rng.shuffle([...this.days.keys()].filter((id) => this.h.ctx.ids().includes(id))).slice(0, HOUSE_MAX);
    if (ids.length < 3) return this.h.stop(true);
    this.tags = new Tags(ids);
    this.began = this.h.now();
    this.h.go('dayWatch', WATCH_SECS, () => this.reveal(), { fixed: true, label: 'One day' });
    this.h.ctx.narrate('Five in the morning. Watch the shadows, and name them on your phone.', true);
  }
  private reveal() {
    if (this.h.phase() !== 'dayWatch') return;
    const tags = this.tags!, got: Record<string, number> = {};
    for (const id of this.h.ctx.ids()) {
      const find = tags.toFind(id);
      // Counted from when they settled on the right name: all of it at dawn, down to two fifths by the end.
      const credit = find.reduce((n, l) => { const t = tags.said.get(id)?.get(l); return n + (t?.id === tags.truth(l) ? 1 - 0.6 * Math.min(1, (t.at - this.began) / (WATCH_SECS * 1000)) : 0); }, 0);
      got[id] = find.length ? (400 * credit) / find.length : 0;
    }
    this.pay(got);
    this.h.go('dayReveal', 8 + tags.letters.length, () => this.h.stop(), { fixed: true });
    this.h.ctx.sfx('reveal');
    this.h.ctx.narrate('Lights on! Here is who was who.', true);
  }
  act(id: string, type: string, data: any) {
    if (type === 'day' && this.h.phase() === 'dayWrite') {
      const day = cleanDay(data);
      if (!day) throw new GameError('Fill in every part of your day.');
      this.days.set(id, day);
      this.h.ctx.sfx('pop');
      if (this.h.allIn(this.days)) this.h.ctx.after(400, () => this.watch());
    } else if (type === 'tag' && this.h.phase() === 'dayWatch') this.tags!.tag(id, String(data?.letter), data?.id ?? null, this.h.now());
    else throw new GameError('Not now.');
  }
  view() {
    const t = this.tags, over = this.h.phase() === 'dayReveal';
    return { done: this.h.phase() === 'dayWrite' ? [...this.days.keys()] : undefined, shadows: t?.letters.map((l) => ({ letter: l, day: this.days.get(t.truth(l)), ...(over ? { who: t.truth(l) } : {}) })) ?? [], ...(over ? { hits: t!.hits() } : {}) };
  }
  mine(id: string) {
    const t = this.tags;
    return t ? { letter: t.letterOf(id), tags: t.mine(id), names: t.letters.map((l) => t.truth(l)).filter((x) => x !== id).sort() } : { sent: this.days.has(id) };
  }
  bot(id: string) {
    const r = this.rng, hours = (a: number, b: number) => (a + r.int((b - a) * 2 + 1) / 2) % 24;
    if (this.h.phase() === 'dayWrite' && !this.days.has(id)) return this.act(id, 'day', { wake: hours(5, 10), bed: hours(21, 26), from: hours(7, 10), to: hours(15, 19), morning: r.pick(MORNINGS).key, work: r.pick(WORK).key, fun: r.sample(FUN, 3).map((x) => x.key) });
    if (this.h.phase() === 'dayWatch') botTag(this, this.h, this.tags!, id, 0.35);
  }
  advance() { if (this.h.phase() === 'dayWrite') this.watch(); else if (this.h.phase() === 'dayWatch') this.reveal(); else this.h.stop(); }
  left() { if (this.h.phase() === 'dayWrite' && this.days.size && this.h.allIn(this.days)) this.watch(); }
}
function botTag(s: Special, h: Host, tags: Tags, id: string, often: number) {
  if (!h.ctx.rng.chance(often)) return;
  const open = tags.toFind(id).filter((l) => !tags.said.get(id)?.has(l));
  if (!open.length) return;
  const l = h.ctx.rng.pick(open), names = tags.letters.map((x) => tags.truth(x)).filter((x) => x !== id && ![...(tags.said.get(id)?.values() ?? [])].some((t) => t.id === x));
  s.act(id, 'tag', { letter: l, id: botGood(h.ctx.global, h.ctx.rng, 0.7) && names.includes(tags.truth(l)) ? tags.truth(l) : h.ctx.rng.pick(names) });
}

// ---------- Social map ----------
interface Topic { id: string; /** Asked of everyone about everyone, from far apart to close; none if it is worked out from their answers. */ ask?: string; words?: string[]; /** Finishes "The closer two lights are, ..." */ closer: string; /** Finishes "Lines join people who ..." */ lines: string }
export const TOPICS: Topic[] = [
  { id: 'talk', ask: 'How often do you talk to…', words: ['Just met', 'Hardly ever', 'Now and then', 'Every week', 'Every day'], closer: 'the more often those two talk', lines: 'talk about weekly or more' },
  { id: 'known', ask: 'How long have you known…', words: ['Just met', 'Under a year', '1 to 4 years', '5 to 12 years', 'Longer'], closer: 'the longer those two have known each other', lines: 'go back years' },
  { id: 'trip', ask: 'How long could you share a car with…', words: ['An hour', 'A day', 'A weekend', 'A week', 'Forever'], closer: 'the longer those two would last on a road trip', lines: 'could share a car for a week' },
  { id: 'alike', closer: 'the more alike those two have answered tonight', lines: 'answered the most alike' },
];
/** Lights guessed at in a round. Any more and it drags; the rest are named at the end. */
const MAX_LIGHTS = 6;
/** A right name, by how many are still possible on that player's own list. Whoever hasn't come up yet can rule themselves out, so
 *  a flat prize would favour them; with this one, it makes no real difference when your light comes up. */
export const lightPays = (left: number) => 30 + 10 * Math.min(7, left);
class SocialMap extends Special {
  readonly id = 'map';
  topic: Topic = TOPICS[0];
  /** Player -> other -> what they said, 0 to 4. Never shown to anyone. */
  private rates = new Map<string, Record<string, number>>();
  private near = new Map<string, number>();
  private spots: Record<string, { x: number; y: number }> = {};
  private who = new Map<string, string>();
  private order: string[] = [];
  private i = -1;
  private picks = new Map<string, string>();
  private lit = new Set<string>();
  private knew: Record<string, number> = {};
  private ids: string[] = [];
  start() {
    this.ids = this.h.ctx.ids().slice();
    const used = this.h.ctx.used('whoknew-map'), alike = this.fromAnswers(), can = TOPICS.filter((t) => t.ask || alike);
    if (can.every((t) => used.has(t.id))) for (const t of can) used.delete(t.id);
    this.topic = this.rng.pick(can.filter((t) => !used.has(t.id)));
    used.add(this.topic.id);
    if (!this.topic.ask) {
      this.near = alike!;
      return this.chart();
    }
    this.h.go('mapRate', 20 + 5 * (this.ids.length - 1), () => this.rated(), { label: 'About each other' });
    this.h.ctx.narrate(`${this.topic.ask!.replace('…', '')} each person here? Your answers are averaged with theirs, and never shown.`);
  }
  private key(a: string, b: string) { return [a, b].sort().join('|'); }
  private pair(a: string, b: string) { return this.near.get(this.key(a, b)) ?? 1; }
  private pairs(ids: string[]) { return ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b] as const)); }
  /** How alike everyone's answers about themselves have been, on the same 0 to 4. Null until there is enough to go on. */
  private fromAnswers(): Map<string, number> | null {
    const people = this.h.people(), out = new Map<string, number>();
    for (const [a, b] of this.pairs(people.map((x) => x.id))) {
      const [x, y] = [a, b].map((id) => people.find((z) => z.id === id)!), same: number[] = [];
      for (const q of BANK) {
        if (q.kind === 'text' || !hasBankAnswer(x, q) || !hasBankAnswer(y, q)) continue;
        const [u, v] = [x.p[bankKey(q.id)], y.p[bankKey(q.id)]];
        if (q.kind === 'choice') same.push(q.ordered ? 1 - Math.abs(q.options!.indexOf(u as string) - q.options!.indexOf(v as string)) / (q.options!.length - 1) : u === v ? 1 : 0);
        else {
          const all = people.map((z) => z.p[bankKey(q.id)]).filter((z): z is number => typeof z === 'number'), wide = q.kind === 'scale' ? 9 : Math.max(...all) - Math.min(...all);
          if (typeof u === 'number' && typeof v === 'number') same.push(wide ? 1 - Math.abs(u - v) / wide : 1);
        }
      }
      if (same.length < 5) return null;
      out.set(this.key(a, b), same.reduce((m, n) => m + n, 0) / same.length);
    }
    const lo = Math.min(...out.values()), hi = Math.max(...out.values());
    if (hi - lo < 0.05) return null;
    for (const [k, v] of out) out.set(k, 0.4 + (3.6 * (v - lo)) / (hi - lo));
    return out;
  }
  private rated() {
    if (this.h.phase() !== 'mapRate') return;
    for (const [a, b] of this.pairs(this.ids)) {
      const said = [this.rates.get(a)?.[b], this.rates.get(b)?.[a]].filter((x): x is number => typeof x === 'number');
      if (said.length) this.near.set(this.key(a, b), said.reduce((x, y) => x + y, 0) / said.length);
    }
    this.chart();
  }
  private chart() {
    const ids = (this.ids = this.ids.filter((id) => this.h.ctx.ids().includes(id))), all = this.pairs(ids).map(([a, b]) => this.pair(a, b));
    // Everyone equally close makes a ring with nothing to read in it.
    if (ids.length < 4 || Math.max(...all) - Math.min(...all) < 1) return this.h.stop(true);
    const at = layout(ids, (a, b) => 1.15 - this.pair(a, b) / 4, this.rng);
    this.rng.shuffle(ids.slice()).forEach((id, i) => { this.who.set(LETTERS[i], id); this.spots[LETTERS[i]] = at[ids.indexOf(id)]; });
    // The last two are hardly a guess: whoever they are, they know it.
    this.order = this.rng.shuffle([...this.who.keys()]).slice(0, Math.min(MAX_LIGHTS, ids.length - 2));
    this.next();
  }
  /** Names no light has been given yet. */
  private open() { return this.ids.filter((id) => ![...this.lit].some((l) => this.who.get(l) === id)); }
  private next(): void {
    this.i++;
    this.picks.clear();
    const l = this.order[this.i];
    if (!l) return this.finish();
    if (!this.h.ctx.ids().includes(this.who.get(l)!)) { this.lit.add(l); return this.next(); }
    this.h.go('mapAsk', this.i ? 18 : 28, () => this.tell(), { label: `Who is ${l}?` });
    this.h.ctx.narrate(this.i ? `Who is light ${l}?` : `The closer two lights are, ${this.topic.closer}. Your own letter is on your phone. First: who is light ${l}?`, true);
    this.h.ctx.sfx('whoosh');
  }
  private tell() {
    if (this.h.phase() !== 'mapAsk') return;
    const l = this.order[this.i], id = this.who.get(l)!, worth = (x: string) => lightPays(this.open().filter((y) => y !== x).length), guessers = [...this.picks].filter(([x]) => x !== id), right = guessers.filter(([, v]) => v === id);
    // Whoever it is can't guess themselves, so they get what the others made on average. Nobody loses out by their turn.
    this.pay({ ...Object.fromEntries(guessers.map(([x, v]) => [x, v === id ? worth(x) : 0])), [id]: guessers.length ? right.reduce((n, [x]) => n + worth(x), 0) / guessers.length : 0 });
    this.knew[l] = right.length;
    this.lit.add(l);
    this.h.go('mapTell', 6, () => this.next(), { fixed: true });
    this.h.ctx.sfx(right.length ? 'correct' : 'buzz');
    this.h.ctx.narrate(`${this.name(id)}! ${right.length ? `${right.length} of ${guessers.length} knew.` : 'Nobody saw it.'}`, true);
  }
  private finish() {
    this.h.go('mapReveal', 12, () => this.h.stop(), { fixed: true });
    this.h.ctx.sfx('reveal');
    this.h.ctx.narrate('And here is everyone.', true);
  }
  act(id: string, type: string, data: any) {
    const phase = this.h.phase();
    if (type === 'rate' && phase === 'mapRate') {
      const v = data?.rates, others = this.ids.filter((x) => x !== id);
      if (!v || !others.every((x) => !this.h.ctx.ids().includes(x) || (Number.isInteger(v[x]) && v[x] >= 0 && v[x] < 5))) throw new GameError('Answer for everyone.');
      this.rates.set(id, Object.fromEntries(others.filter((x) => x in v).map((x) => [x, v[x]])));
      this.h.ctx.sfx('pop');
      if (this.h.allIn(this.rates)) this.h.ctx.after(400, () => this.rated());
    } else if (type === 'pick' && phase === 'mapAsk') {
      if (data?.value === id || !this.open().includes(data?.value)) throw new GameError('Pick one of the names.');
      if (this.picks.has(id)) throw new GameError('You already answered.');
      this.picks.set(id, data.value);
      this.h.ctx.sfx('pop');
      if (this.h.allIn(this.picks)) this.h.ctx.after(500, () => this.tell());
    } else throw new GameError('Not now.');
  }
  view() {
    const phase = this.h.phase(), over = phase === 'mapReveal', told = phase === 'mapTell', l = this.order[this.i], strong = this.pairs(this.ids).map(([a, b]) => this.pair(a, b)).sort((a, b) => b - a), least = this.topic.ask ? 2.5 : (strong[Math.floor(strong.length / 4)] ?? 4), letter = (id: string) => [...this.who].find(([, x]) => x === id)?.[0];
    return {
      topic: { ask: this.topic.ask, closer: this.topic.closer, lines: this.topic.lines },
      // A count, not names: who hasn't answered could give the light away.
      inNow: phase === 'mapRate' ? this.rates.size : this.picks.size, of: this.ids.length,
      spots: [...this.who].map(([k, id]) => ({ letter: k, ...this.spots[k], who: over || this.lit.has(k) ? id : null, knew: this.knew[k] ?? null })),
      ask: l && (phase === 'mapAsk' || told) ? { n: this.i + 1, total: this.order.length, letter: l, ...(told ? { right: this.who.get(l), picks: Object.fromEntries([...this.picks].filter(([x]) => x !== this.who.get(l))) } : {}) } : null,
      // The strong ties, as lines. Never the weak ones.
      ...(over ? { ties: this.pairs(this.ids).flatMap(([a, b]) => (this.pair(a, b) >= least ? [{ a: letter(a), b: letter(b), v: this.pair(a, b) }] : [])) } : {}),
    };
  }
  mine(id: string) {
    const letter = [...this.who].find(([, x]) => x === id)?.[0] ?? null;
    return letter
      ? { letter, picked: this.picks.get(id) ?? null, isMe: this.h.phase() === 'mapAsk' && this.order[this.i] === letter, names: this.open().filter((x) => x !== id), worth: lightPays(this.open().filter((x) => x !== id).length) * this.h.weight }
      : { sent: this.rates.has(id), others: this.ids.filter((x) => x !== id), words: this.topic.words };
  }
  bot(id: string) {
    const r = this.rng, phase = this.h.phase();
    // Bots fall into two circles of friends, so there is a map to draw.
    if (phase === 'mapRate' && !this.rates.has(id)) { const i = this.ids.indexOf(id); return this.act(id, 'rate', { rates: Object.fromEntries(this.ids.filter((x) => x !== id).map((x) => { const j = this.ids.indexOf(x); return [x, Math.max(0, Math.min(4, (i % 2 === j % 2 ? 3 : 1) + r.int(3) - 1))]; })) }); }
    if (phase !== 'mapAsk' || this.picks.has(id)) return;
    const right = this.who.get(this.order[this.i])!, names = this.open().filter((x) => x !== id);
    this.act(id, 'pick', { value: right !== id && botGood(this.h.ctx.global, r, 0.7) ? right : r.pick(names) });
  }
  advance() { const p = this.h.phase(); if (p === 'mapRate') this.rated(); else if (p === 'mapAsk') this.tell(); else if (p === 'mapTell') this.next(); else this.h.stop(); }
  left() { const p = this.h.phase(); if (p === 'mapRate' && this.rates.size && this.h.allIn(this.rates)) this.rated(); else if (p === 'mapAsk' && this.picks.size && this.h.allIn(this.picks)) this.tell(); }
}
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** Puts points on a plane so that their distances come as near as they can to the ones wanted. In 0..1 both ways. */
export function layout(ids: string[], want: (a: string, b: string) => number, rng: { next(): number }): { x: number; y: number }[] {
  let best: { x: number; y: number }[] = [], least = Infinity;
  for (let go = 0; go < 6; go++) {
    const p = ids.map(() => ({ x: rng.next(), y: rng.next() }));
    for (let step = 0; step < 400; step++) {
      const pull = 0.12 * (1 - step / 440);
      for (let i = 0; i < p.length; i++) for (let j = 0; j < p.length; j++) {
        if (i === j) continue;
        const d = Math.max(0.001, far(p[i], p[j])), k = ((d - want(ids[i], ids[j])) / d) * pull;
        p[i].x += (p[j].x - p[i].x) * k;
        p[i].y += (p[j].y - p[i].y) * k;
      }
    }
    const off = p.reduce((n, a, i) => n + p.slice(i + 1).reduce((m, b, j) => m + (far(a, b) - want(ids[i], ids[i + 1 + j])) ** 2, 0), 0);
    if (off < least) { least = off; best = p; }
  }
  const xs = best.map((a) => a.x), ys = best.map((a) => a.y), [x0, y0] = [Math.min(...xs), Math.min(...ys)], w = Math.max(0.01, Math.max(...xs) - x0), h = Math.max(0.01, Math.max(...ys) - y0);
  const flat = best.map((a) => ({ x: (a.x - x0) / w, y: (a.y - y0) / h }));
  // Lights on top of each other can't be told apart, so nudge them.
  for (let step = 0; step < 60; step++) flat.forEach((a, i) => flat.forEach((b, j) => { const d = far(a, b); if (i !== j && d < 0.2) { const k = (0.2 - d) / 2 / Math.max(d, 0.01); a.x += (a.x - b.x || 0.01) * k; a.y += (a.y - b.y || 0.01) * k; } }));
  return flat.map((a) => ({ x: Math.min(1, Math.max(0, a.x)), y: Math.min(1, Math.max(0, a.y)) }));
}

// ---------- Forgery ----------
const TARGETS = 3, FORGERS = 7;
interface Case { target: string; ask: string; tv: string; forgers: string[]; texts: Map<string, string>; options: { text: string; by: string[]; real: boolean }[]; votes: Map<string, number> }
class Forgery extends Special {
  readonly id = 'forgery';
  private cases: Case[] = [];
  private ci = -1;
  private wrote = new Set<string>();
  start() {
    const ids = this.h.ctx.ids(), r = this.rng, used = this.h.ctx.used('whoknew-forgery'), pool = [...FORGERY, ...(adultOk(this.h.ctx.global.rating) ? FORGERY_MATURE : [])];
    if (pool.filter((p) => !used.has(p[0])).length < TARGETS) for (const p of pool) used.delete(p[0]);
    const asks = r.shuffle(pool.filter((p) => !used.has(p[0]))).slice(0, TARGETS);
    this.cases = r.shuffle([...ids]).slice(0, TARGETS).map((target, i) => { used.add(asks[i][0]); return { target, ask: asks[i][0], tv: asks[i][1].replace('{name}', this.name(target)), forgers: [], texts: new Map(), options: [], votes: new Map() }; });
    // Two forgeries each at most, spread evenly.
    for (let pass = 0; pass < 2; pass++) for (const id of r.shuffle([...ids])) {
      const c = this.cases.filter((x) => x.target !== id && !x.forgers.includes(id) && x.forgers.length < FORGERS).sort((a, b) => a.forgers.length - b.forgers.length)[0];
      c?.forgers.push(id);
    }
    const most = Math.max(...ids.map((id) => this.tasks(id).length));
    this.h.go('forgeWrite', 15 + 30 * most, () => this.nextCase(), { label: 'Write' });
    this.h.ctx.narrate('Check your phone. Be honest when it is about you, and somebody else when it is not.');
  }
  private tasks(id: string) { return this.cases.flatMap((c, i) => (c.target === id ? [{ i, real: true, text: c.ask }] : c.forgers.includes(id) ? [{ i, real: false, text: c.tv }] : [])); }
  private nextCase() {
    if (this.h.phase() !== 'forgeWrite' && this.h.phase() !== 'forgeReveal') return;
    for (this.ci++; this.ci < this.cases.length; this.ci++) {
      const c = this.cases[this.ci], real = c.texts.get(c.target);
      if (!real || !this.h.ctx.ids().includes(c.target)) continue;
      const map = new Map<string, Case['options'][number]>();
      for (const [id, text] of [[c.target, real] as const, ...[...c.texts].filter(([id]) => id !== c.target)]) {
        const k = same(text), at = map.get(k);
        if (at) at.by.push(id);
        else map.set(k, { text, by: [id], real: id === c.target });
      }
      if (map.size < 2) continue;
      c.options = this.rng.shuffle([...map.values()]);
      this.h.go('forgeVote', 14 + 3 * c.options.length, () => this.reveal(), { label: 'Which is real?' });
      this.h.ctx.narrate(`${c.tv} One of these is the truth.`, true);
      this.h.ctx.sfx('whoosh');
      return;
    }
    // Nobody wrote enough to play with.
    this.h.stop(!this.points.size && !this.cases.some((c) => c.options.length));
  }
  private reveal() {
    if (this.h.phase() !== 'forgeVote') return;
    const c = this.cases[this.ci], real = c.options.findIndex((o) => o.real), got: Record<string, number> = {}, add = (id: string, n: number) => { got[id] = (got[id] ?? 0) + n; };
    let found = 0;
    for (const [id, i] of c.votes) {
      add(id, i === real ? 100 : 0);
      if (i === real) found++;
      else for (const by of c.options[i].by) add(by, 40);
    }
    // Wrote the very same thing: they plainly know them.
    for (const by of c.options[real].by) if (by !== c.target) add(by, 100);
    if (c.votes.size) add(c.target, (80 * found) / c.votes.size);
    this.pay(got);
    this.h.go('forgeReveal', 12, () => this.nextCase(), { fixed: true });
    this.h.ctx.sfx(found ? 'reveal' : 'buzz');
    this.h.ctx.narrate(`${this.name(c.target)} really said: ${c.options[real].text}. ${found ? `${found} of ${c.votes.size} knew.` : 'Nobody spotted it!'}`, true);
  }
  private voters() { const c = this.cases[this.ci]; return this.h.ctx.ids().filter((id) => id !== c.target && !c.options.find((o) => o.real)?.by.includes(id)); }
  act(id: string, type: string, data: any) {
    if (type === 'write' && this.h.phase() === 'forgeWrite') {
      const task = this.tasks(id).find((t) => t.i === data?.i), c = task && this.cases[task.i];
      if (!c) throw new GameError('That one isn’t yours.');
      const text = cleanText(String(data?.text ?? ''), 70).trim();
      if (text.length < 2) throw new GameError('Write a little more.');
      if (text.toLowerCase().split(/[^a-z]+/).some((w) => w && blockedWord(w, adultOk(this.h.ctx.global.rating)))) throw new GameError('Try another word.');
      c.texts.set(id, text);
      this.h.ctx.sfx('pop');
      if (this.tasks(id).every((t) => this.cases[t.i].texts.has(id))) this.wrote.add(id);
      if (this.h.allIn(this.wrote)) this.h.ctx.after(400, () => this.h.phase() === 'forgeWrite' && this.nextCase());
    } else if (type === 'pick' && this.h.phase() === 'forgeVote') {
      const c = this.cases[this.ci], i = Number(data?.i);
      if (!this.voters().includes(id)) throw new GameError('Sit this one out, and keep a straight face.');
      if (!c.options[i] || c.options[i].by.includes(id)) throw new GameError('Pick one you didn’t write.');
      if (c.votes.has(id)) throw new GameError('You already picked.');
      c.votes.set(id, i);
      this.h.ctx.sfx('pop');
      if (this.h.allIn(c.votes, this.h.ctx.ids().filter((x) => !this.voters().includes(x)))) this.h.ctx.after(500, () => this.reveal());
    } else throw new GameError('Not now.');
  }
  view() {
    const p = this.h.phase(), c = this.cases[this.ci], over = p === 'forgeReveal';
    return {
      done: p === 'forgeWrite' ? [...this.wrote] : p === 'forgeVote' ? [...c.votes.keys()] : undefined,
      n: this.ci + 1, total: this.cases.length,
      card: c && { target: c.target, text: c.tv, options: c.options.map((o, i) => ({ text: o.text, ...(over ? { by: o.by, real: o.real, votes: [...c.votes].filter(([, v]) => v === i).map(([id]) => id) } : {}) })) },
    };
  }
  mine(id: string) {
    if (this.h.phase() === 'forgeWrite') return { tasks: this.tasks(id).map((t) => ({ ...t, who: this.cases[t.i].target, sent: this.cases[t.i].texts.has(id) })) };
    const c = this.cases[this.ci];
    return c ? { votes: this.h.phase() === 'forgeVote' && this.voters().includes(id), picked: c.votes.get(id) ?? null, own: c.options.findIndex((o) => o.by.includes(id)) } : {};
  }
  bot(id: string) {
    if (this.h.phase() === 'forgeWrite') { const t = this.tasks(id).find((x) => !this.cases[x.i].texts.has(id)); if (t) this.act(id, 'write', { i: t.i, text: this.rng.pick(FAKES) }); return; }
    const c = this.cases[this.ci];
    if (this.h.phase() !== 'forgeVote' || c.votes.has(id) || !this.voters().includes(id)) return;
    const real = c.options.findIndex((o) => o.real), open = c.options.flatMap((o, i) => (o.by.includes(id) ? [] : [i]));
    this.act(id, 'pick', { i: botGood(this.h.ctx.global, this.rng, 0.7) ? real : this.rng.pick(open) });
  }
  advance() { if (this.h.phase() === 'forgeVote') this.reveal(); else this.nextCase(); }
  left() { if (this.h.phase() === 'forgeWrite' && this.wrote.size && this.h.allIn(this.wrote)) this.nextCase(); else if (this.h.phase() === 'forgeVote' && this.cases[this.ci].votes.size && this.h.allIn(this.cases[this.ci].votes, this.h.ctx.ids().filter((x) => !this.voters().includes(x)))) this.reveal(); }
}
const same = (t: string) => t.toLowerCase().replace(/\b(a|an|the|my|i|would|i'd)\b/g, '').replace(/[^a-z0-9]/g, '') || t;

// ---------- Time capsule ----------
class Capsule extends Special {
  readonly id = 'capsule';
  private list: { who: string; q: BankQ }[] = [];
  private i = -1;
  private sealed = new Map<string, string>();
  private answer: string | null = null;
  start() {
    const people = this.h.people(), used = this.h.ctx.used('whoknew-capsule'), all = this.h.bank().filter((q) => q.kind === 'choice' && !q.city && !q.gens && !q.era && !q.ordered && q.options!.length >= 4 && q.options!.length <= 6 && !people.some((x) => hasBankAnswer(x, q)));
    if (all.filter((q) => !used.has(q.id)).length < 3) for (const q of all) used.delete(q.id);
    const qs = this.rng.shuffle(all.filter((q) => !used.has(q.id)));
    this.list = this.rng.shuffle(people.map((x) => x.id)).slice(0, 3).flatMap((who, i) => (qs[i] ? [{ who, q: qs[i] }] : []));
    if (!this.list.length) return this.h.stop(true);
    this.next();
  }
  private next(): void {
    this.i++;
    const c = this.list[this.i];
    if (!c) return this.h.stop();
    if (!this.h.ctx.ids().includes(c.who)) return this.next();
    this.h.ctx.used('whoknew-capsule').add(c.q.id);
    this.sealed.clear();
    this.answer = null;
    this.h.go('capSeal', 20, () => this.open(), { label: 'Seal it in' });
    this.h.ctx.narrate(`${this.name(c.who)}, don't say a word yet. Everyone else: ${c.q.ask} What will ${this.name(c.who)} say?`, true);
    this.h.ctx.sfx('whoosh');
  }
  private open() {
    if (this.h.phase() !== 'capSeal') return;
    const c = this.list[this.i];
    this.h.go('capAnswer', 25, () => this.reveal(), { label: `${this.name(c.who)}…` });
    this.h.ctx.sfx('drum');
    this.h.ctx.narrate(`Sealed! ${this.name(c.who)}, say it out loud, tell us why, then tap it.`, true);
  }
  private reveal() {
    if (this.h.phase() !== 'capAnswer') return;
    const c = this.list[this.i], right = [...this.sealed].filter(([, v]) => v === this.answer).map(([id]) => id), n = this.sealed.size;
    // Rarer calls pay more: from 120 if everyone knew it, up to 200 for the only one who did.
    this.pay(this.answer === null ? {} : { ...Object.fromEntries([...this.sealed.keys()].map((id) => [id, right.includes(id) ? 120 + 80 * (1 - (right.length - 1) / Math.max(1, n - 1)) : 0])), [c.who]: n ? (120 * right.length) / n : 0 });
    this.h.go('capReveal', 9, () => this.next(), { fixed: true });
    this.h.ctx.sfx(right.length ? 'correct' : 'buzz');
    this.h.ctx.narrate(this.answer === null ? `${this.name(c.who)} is keeping that one to themselves.` : `${this.answer}! ${right.length ? `${right.length} of ${n} called it.` : 'Nobody saw that coming.'}`, true);
  }
  act(id: string, type: string, data: any) {
    const c = this.list[this.i], v = String(data?.value ?? '');
    if (type !== 'pick' || !c) throw new GameError('Not now.');
    if (!c.q.options!.includes(v)) throw new GameError('Pick one of the options.');
    if (this.h.phase() === 'capSeal') {
      if (id === c.who) throw new GameError('Wait for them to seal it.');
      if (this.sealed.has(id)) throw new GameError('Yours is sealed.');
      this.sealed.set(id, v);
      this.h.ctx.sfx('pop');
      if (this.h.allIn(this.sealed, [c.who])) this.h.ctx.after(400, () => this.open());
    } else if (this.h.phase() === 'capAnswer') {
      if (id !== c.who) throw new GameError('It’s up to them now.');
      this.answer = v;
      this.reveal();
    } else throw new GameError('Not now.');
  }
  view() {
    const c = this.list[this.i], over = this.h.phase() === 'capReveal';
    return c ? { n: this.i + 1, total: this.list.length, done: this.h.phase() === 'capSeal' ? [...this.sealed.keys()] : undefined, who: c.who, text: c.q.ask, options: c.q.options, sealed: this.sealed.size, ...(over ? { answer: this.answer, calls: Object.fromEntries(this.sealed) } : {}) } : {};
  }
  mine(id: string) { return { mySeal: this.sealed.get(id) ?? null }; }
  bot(id: string) {
    const c = this.list[this.i];
    if (this.h.phase() === 'capSeal' && id !== c.who && !this.sealed.has(id)) this.act(id, 'pick', { value: this.rng.pick(c.q.options!) });
    else if (this.h.phase() === 'capAnswer' && id === c.who && this.rng.chance(0.4)) this.act(id, 'pick', { value: this.rng.chance(0.5) && this.sealed.size ? this.rng.pick([...this.sealed.values()]) : this.rng.pick(c.q.options!) });
  }
  advance() { const p = this.h.phase(); if (p === 'capSeal') this.open(); else if (p === 'capAnswer') this.reveal(); else this.next(); }
  left() {
    const c = this.list[this.i], p = this.h.phase();
    if (c && (p === 'capSeal' || p === 'capAnswer') && !this.h.ctx.ids().includes(c.who)) this.next();
    else if (p === 'capSeal' && this.sealed.size && this.h.allIn(this.sealed, [c.who])) this.open();
  }
}

export function makeSpecial(id: SpecialId, h: Host): Special {
  return id === 'dollhouse' ? new Dollhouse(h) : id === 'map' ? new SocialMap(h) : id === 'forgery' ? new Forgery(h) : new Capsule(h);
}
