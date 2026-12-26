// Four more of Who Knew?'s finales, on the same footing as the ones in whoknew-specials.ts: The Lineup (where does everyone fit
// in the line?), Down the middle (write a yes/no question that splits the room), Seating plan (a logic puzzle made of this
// room's own answers) and Prove it (dares, with everyone betting on them).
import { Board, Doors, Letters, Survey } from './whoknew-shows';
import { adultOk } from '../../shared/types';
import { cleanText } from '../../shared/text';
import { blockedWord } from '../../shared/plothand-words';
import { BANK, NA, SKIP, bankForPhone, fillCity, type BankQ } from '../../shared/whoknew-bank';
import { GameError } from '../framework/game';
import { botGood } from '../framework/bots';
import { botBankAnswer, cleanBankAnswer, numAnswer, rawAnswer, show, topOf } from './whoknew-bankgen';
import { DARES, type Dare } from './whoknew-prove-content';
import { Special, makeSpecial, type FinaleId, type Host } from './whoknew-specials';
import type { Person } from './whoknew';

const pct = (n: number, of: number) => (of ? n / of : 0);

// ---------- The Lineup ----------
interface Row { q: BankQ; said: Map<string, number>; /** Everyone in this line, in the order they come up. The first is just placed. */ order: string[]; /** Lowest first. */ standing: string[] }
const LINES = 2, LINE_SIZE = 5;
/** For the right spot, by how many spots there were. */
export const spotPays = (gaps: number) => 10 + 12 * gaps;
/** Which gaps in a line (0 = before everyone) a number fits. Equal numbers fit on either side. */
export function fits(line: number[], v: number): number[] {
  return Array.from({ length: line.length + 1 }, (_, g) => g).filter((g) => (g === 0 || line[g - 1] <= v) && (g === line.length || line[g] >= v));
}
class Lineup extends Special {
  readonly id = 'line';
  private qs: BankQ[] = [];
  private told = new Map<string, Map<string, number | null>>();
  private rows: Row[] = [];
  private ri = 0;
  private at = 0;
  private picks = new Map<string, number>();
  private right: number[] = [];
  start() {
    const used = this.h.ctx.used('whoknew-line'), all = this.h.bank().filter((q) => q.kind === 'num' && !q.city && !q.gens && !q.minAge && !q.na);
    if (all.filter((q) => !used.has(q.id)).length < LINES) for (const q of all) used.delete(q.id);
    this.qs = this.rng.shuffle(all.filter((q) => !used.has(q.id))).slice(0, LINES);
    if (!this.qs.length) return this.h.stop(true);
    for (const q of this.qs) used.add(q.id);
    this.h.go('lineWrite', 45, () => this.build(), { label: 'About you' });
    this.h.ctx.narrate('Two quick questions about you, on your phone. Then we find out where you stand.');
  }
  private build() {
    if (this.h.phase() !== 'lineWrite') return;
    const been = new Set<string>();
    for (const q of this.qs) {
      const said = new Map<string, number>();
      for (const id of this.h.ctx.ids()) { const v = this.told.get(id)?.get(q.id); if (typeof v === 'number') said.set(id, v); }
      if (said.size < 3 || new Set(said.values()).size < 3) continue;
      // Whoever wasn't in the first line gets into the second.
      const order = this.rng.shuffle([...said.keys()]).sort((a, b) => +been.has(a) - +been.has(b)).slice(0, LINE_SIZE);
      if (new Set(order.map((id) => said.get(id))).size < 3) continue;
      order.forEach((id) => been.add(id));
      // Someone near the middle starts, so there is a real choice from the off.
      const mid = [...order].sort((a, b) => said.get(a)! - said.get(b)!)[Math.floor(order.length / 2)];
      this.rows.push({ q, said, order: [mid, ...order.filter((id) => id !== mid)], standing: [mid] });
    }
    if (!this.rows.length) return this.h.stop(true);
    this.at = 0;
    this.next();
  }
  private get row() { return this.rows[this.ri]; }
  private get up() { return this.row.order[this.at]; }
  private next(): void {
    this.at++;
    this.picks.clear();
    if (this.at >= this.row.order.length) {
      if (this.ri + 1 >= this.rows.length) return this.h.stop();
      this.ri++;
      this.at = 0;
      return this.next();
    }
    if (!this.h.ctx.ids().includes(this.up)) return this.next();
    const first = this.at === 1, v = this.row.standing[0];
    this.h.go('lineAsk', first ? 24 : 15, () => this.tell(), { label: `Where does ${this.name(this.up)} go?` });
    this.h.ctx.narrate(first ? `${this.row.q.ask} ${this.name(v)} said ${show(this.row.q, this.row.said.get(v)!)}. Where does ${this.name(this.up)} go in the line?` : `Next up: ${this.name(this.up)}.`, true);
    this.h.ctx.sfx('whoosh');
  }
  private tell() {
    if (this.h.phase() !== 'lineAsk') return;
    const { said, standing, q } = this.row, up = this.up, v = said.get(up)!, line = standing.map((id) => said.get(id)!), right = (this.right = fits(line, v));
    const worth = spotPays(line.length + 1), guessers = [...this.picks].filter(([id]) => id !== up), hits = guessers.filter(([, g]) => right.includes(g)).length;
    // They know their own number, so they sit it out and get what the others averaged.
    this.pay({ ...Object.fromEntries(guessers.map(([id, g]) => [id, right.includes(g) ? worth : 0])), [up]: worth * pct(hits, guessers.length) });
    this.row.standing = [...standing.slice(0, right[0]), up, ...standing.slice(right[0])];
    this.h.go('lineTell', this.at === this.row.order.length - 1 ? 9 : 6, () => this.next(), { fixed: true });
    this.h.ctx.sfx(hits ? 'correct' : 'buzz');
    this.h.ctx.narrate(`${show(q, v)}! ${hits ? `${hits} of ${guessers.length} had it.` : 'Nobody had that.'}`, true);
  }
  act(id: string, type: string, data: any) {
    const phase = this.h.phase();
    if (type === 'tell' && phase === 'lineWrite') {
      const q = this.qs.find((x) => x.id === data?.id), mine = this.told.get(id) ?? new Map<string, number | null>();
      if (!q || mine.has(q.id)) throw new GameError('That question is done.');
      const v = cleanBankAnswer(q, data.value);
      mine.set(q.id, v === SKIP || v === NA ? null : Number(v));
      this.told.set(id, mine);
      this.h.ctx.sfx('pop');
      if (this.h.allIn({ has: (x) => this.wrote(x) })) this.h.ctx.after(400, () => this.build());
    } else if (type === 'pick' && phase === 'lineAsk') {
      const g = Number(data?.gap);
      if (id === this.up) throw new GameError('You know where you go. Say nothing!');
      if (this.picks.has(id)) throw new GameError('You already picked.');
      if (!Number.isInteger(g) || g < 0 || g > this.row.standing.length) throw new GameError('Pick a spot in the line.');
      this.picks.set(id, g);
      this.h.ctx.sfx('pop');
      if (this.h.allIn(this.picks, [this.up])) this.h.ctx.after(500, () => this.tell());
    } else throw new GameError('Not now.');
  }
  private wrote(id: string) { return this.told.get(id)?.size === this.qs.length; }
  view() {
    const phase = this.h.phase();
    if (phase === 'lineWrite') return { done: this.h.ctx.ids().filter((id) => this.wrote(id)), questions: this.qs.length };
    const { q, said, standing } = this.row, told = phase === 'lineTell';
    return {
      n: this.ri * 100 + this.at, line: this.ri + 1, lines: this.rows.length, text: q.ask, up: this.up, left: this.row.order.length - this.at,
      done: phase === 'lineAsk' ? [...this.picks.keys()] : undefined, worth: spotPays(standing.length + (told ? 0 : 1)) * this.h.weight,
      // Only the numbers of people already in the line.
      stand: standing, values: standing.map((id) => show(q, said.get(id)!)),
      ...(told ? { right: this.right, picks: Object.fromEntries([...this.picks].filter(([x]) => x !== this.up)) } : {}),
    };
  }
  mine(id: string) {
    if (this.h.phase() !== 'lineWrite') return { isMe: this.up === id, picked: this.picks.get(id) ?? null };
    const q = this.qs.find((x) => !this.told.get(id)?.has(x.id));
    return { ask: q ? bankForPhone(q, null) : null, n: (this.told.get(id)?.size ?? 0) + 1 };
  }
  bot(id: string) {
    const r = this.rng, phase = this.h.phase();
    if (phase === 'lineWrite') { const q = this.qs.find((x) => !this.told.get(id)?.has(x.id)); if (q) this.act(id, 'tell', { id: q.id, value: botBankAnswer(q, r) }); return; }
    if (phase !== 'lineAsk' || id === this.up || this.picks.has(id)) return;
    const { said, standing } = this.row, right = fits(standing.map((x) => said.get(x)!), said.get(this.up)!);
    this.act(id, 'pick', { gap: botGood(this.h.ctx.global, r, 0.6) ? r.pick(right) : r.int(standing.length + 1) });
  }
  advance() { const p = this.h.phase(); if (p === 'lineWrite') this.build(); else if (p === 'lineAsk') this.tell(); else this.next(); }
  left() { const p = this.h.phase(); if (p === 'lineWrite' && this.told.size && this.h.allIn({ has: (x) => this.wrote(x) })) this.build(); else if (p === 'lineAsk' && this.picks.size && this.h.allIn(this.picks, [this.up])) this.tell(); }
}

// ---------- Down the middle ----------
interface Split { by: string; text: string; yes: Set<string>; no: Set<string> }
/** 1 for as even as it could be with this many answers, 0 for all one way. */
export function evenness(yes: number, no: number): number {
  const n = yes + no, par = n % 2;
  return n < 2 ? 0 : 1 - (Math.abs(yes - no) - par) / Math.max(1, n - par);
}
const SPLIT_BOTS = ['Have you ever faked being sick?', 'Would you eat a bug for $50?', 'Do you sing in the shower?', 'Could you beat a goose in a fight?', 'Have you ever ghosted someone?', 'Do you believe in ghosts?', 'Would you move abroad tomorrow?', 'Have you broken a bone?', 'Do you make your bed?', 'Would you read a partner’s texts?', 'Have you ever cried at an ad?', 'Could you go a week without coffee?', 'Do you talk to yourself?', 'Would you go skydiving?', 'Have you ever lied in a job interview?', 'Do you like your own voice?'];
class SplitRoom extends Special {
  readonly id = 'split';
  private qs: Split[] = [];
  private calls = new Map<string, number>();
  /** Worst split first, so it builds. */
  private order: number[] = [];
  private i = -1;
  start() {
    this.h.go('splitWrite', 60, () => this.ask(), { label: 'Write your question' });
    this.h.ctx.narrate('Write a yes or no question for everyone else. You want exactly half of them to say yes.');
  }
  private ask() {
    if (this.h.phase() !== 'splitWrite') return;
    if (this.qs.length < 3) return this.h.stop(true);
    this.qs = this.rng.shuffle(this.qs);
    this.h.go('splitAnswer', 10 + 5 * this.qs.length, () => this.call(), { label: 'Yes or no?' });
    this.h.ctx.narrate('Now answer everyone else’s. Be honest: nobody sees who said what.', true);
  }
  private answered(id: string) { return this.qs.every((q) => q.by === id || q.yes.has(id) || q.no.has(id)); }
  private score(q: Split) { return evenness(q.yes.size, q.no.size); }
  private call() {
    if (this.h.phase() !== 'splitAnswer') return;
    this.h.go('splitCall', 15 + this.qs.length, () => this.count(), { label: 'Which split best?' });
    this.h.ctx.narrate('Before we count: which one do you think split the room best?', true);
  }
  private count() {
    if (this.h.phase() !== 'splitCall') return;
    this.order = this.rng.shuffle(this.qs.map((_, i) => i)).sort((a, b) => this.score(this.qs[a]) - this.score(this.qs[b]));
    this.next();
  }
  private next(): void {
    this.i++;
    const q = this.qs[this.order[this.i]];
    if (!q) return this.h.stop();
    const last = this.i === this.order.length - 1, best = this.score(this.qs[this.order.at(-1)!]);
    // The callers are paid on the last one, once it is clear which it was.
    this.pay({ ...(last && best ? Object.fromEntries([...this.calls].map(([id, k]) => [id, this.score(this.qs[k]) === best ? 80 : 0])) : {}), [q.by]: 150 * this.score(q) ** 1.5 + (last && best && this.calls.has(q.by) && this.score(this.qs[this.calls.get(q.by)!]) === best ? 80 : 0) });
    this.h.go('splitTell', last ? 10 : this.order.length > 8 ? 5 : 7, () => this.next(), { fixed: true });
    this.h.ctx.sfx(last ? 'reveal' : 'pop');
    this.h.ctx.narrate(`${last ? 'And the best split of all. ' : ''}${q.text} ${q.yes.size} yes, ${q.no.size} no.`, true);
  }
  act(id: string, type: string, data: any) {
    const phase = this.h.phase();
    if (type === 'write' && phase === 'splitWrite') {
      if (this.qs.some((q) => q.by === id)) throw new GameError('Yours is in.');
      const text = cleanText(String(data?.text ?? ''), 90).trim();
      if (text.length < 8) throw new GameError('Write a whole question.');
      if (text.toLowerCase().split(/[^a-z]+/).some((w) => w && blockedWord(w, adultOk(this.h.ctx.global.rating)))) throw new GameError('Try another word.');
      this.qs.push({ by: id, text: /[?!.]$/.test(text) ? text : `${text}?`, yes: new Set(), no: new Set() });
      this.h.ctx.sfx('pop');
      if (this.h.allIn({ has: (x) => this.qs.some((q) => q.by === x) })) this.h.ctx.after(400, () => this.ask());
    } else if (type === 'say' && phase === 'splitAnswer') {
      const q = this.qs[Number(data?.i)];
      if (!q || q.by === id) throw new GameError('Not that one.');
      if (q.yes.has(id) || q.no.has(id)) throw new GameError('You already answered.');
      (data?.yes ? q.yes : q.no).add(id);
      if (this.h.allIn({ has: (x) => this.answered(x) })) this.h.ctx.after(400, () => this.call());
    } else if (type === 'pick' && phase === 'splitCall') {
      const k = Number(data?.i);
      if (!this.qs[k]) throw new GameError('Pick one of the questions.');
      if (this.calls.has(id)) throw new GameError('You already picked.');
      this.calls.set(id, k);
      this.h.ctx.sfx('pop');
      if (this.h.allIn(this.calls)) this.h.ctx.after(500, () => this.count());
    } else throw new GameError('Not now.');
  }
  view() {
    const phase = this.h.phase(), q = this.qs[this.order[this.i]];
    return {
      done: phase === 'splitWrite' ? this.qs.map((x) => x.by) : phase === 'splitAnswer' ? this.h.ctx.ids().filter((id) => this.answered(id)) : phase === 'splitCall' ? [...this.calls.keys()] : undefined,
      // No names on them until they are counted.
      questions: phase === 'splitAnswer' || phase === 'splitCall' ? this.qs.map((x) => x.text) : [],
      ...(phase === 'splitTell' ? { n: this.i + 1, total: this.order.length, split: { text: q.text, by: q.by, yes: q.yes.size, no: q.no.size, even: this.score(q), last: this.i === this.order.length - 1, callers: [...this.calls].filter(([, k]) => this.qs[k] === q).map(([id]) => id) } } : {}),
    };
  }
  mine(id: string) {
    const phase = this.h.phase();
    return phase === 'splitWrite' ? { sent: this.qs.some((q) => q.by === id) } : phase === 'splitAnswer' ? { todo: this.qs.flatMap((q, i) => (q.by === id || q.yes.has(id) || q.no.has(id) ? [] : [i])) } : { picked: this.calls.get(id) ?? null };
  }
  bot(id: string) {
    const r = this.rng, phase = this.h.phase();
    if (phase === 'splitWrite' && !this.qs.some((q) => q.by === id)) this.act(id, 'write', { text: r.pick(SPLIT_BOTS.filter((t) => !this.qs.some((q) => q.text === t))) });
    if (phase === 'splitAnswer') { const i = this.qs.findIndex((q) => q.by !== id && !q.yes.has(id) && !q.no.has(id)); if (i >= 0) this.act(id, 'say', { i, yes: r.chance(0.2 + ((i * 37) % 60) / 100) }); }
    if (phase === 'splitCall' && !this.calls.has(id)) this.act(id, 'pick', { i: r.int(this.qs.length) });
  }
  advance() { const p = this.h.phase(); if (p === 'splitWrite') this.ask(); else if (p === 'splitAnswer') this.call(); else if (p === 'splitCall') this.count(); else this.next(); }
  left() {
    const p = this.h.phase();
    if (p === 'splitWrite' && this.qs.length && this.h.allIn({ has: (x) => this.qs.some((q) => q.by === x) })) this.ask();
    else if (p === 'splitAnswer' && this.h.allIn({ has: (x) => this.answered(x) })) this.call();
    else if (p === 'splitCall' && this.calls.size && this.h.allIn(this.calls)) this.count();
  }
}

// ---------- Seating plan ----------
interface Tell { who: string; /** "whoever ...", true of one guest only. */ text: string; topic: string }
export interface Clue { text: string; /** Is it true of this order of guests, left to right? */ ok: (order: string[]) => boolean; /** People it describes without naming. */ about: string[]; /** What that takes to work out. */ topics: string[] }
const orders = (ids: string[]): string[][] => (ids.length < 2 ? [ids] : ids.flatMap((x, i) => orders([...ids.slice(0, i), ...ids.slice(i + 1)]).map((o) => [x, ...o])));
const upper = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Things that are true of exactly one of these guests, from what they said about themselves. */
export function tellsOf(guests: Person[], bank: BankQ[]): Tell[] {
  const out: Tell[] = [];
  for (const q of bank) {
    if (q.city || q.kind === 'text') continue;
    if (q.kind === 'choice' && !q.ordered) {
      const said = guests.map((x) => rawAnswer(x, q));
      if (said.filter((v) => v !== undefined).length < guests.length) continue;
      guests.forEach((x, i) => { if (said.filter((v) => v === said[i]).length === 1) out.push({ who: x.id, topic: q.id, text: `whoever said “${said[i]}” to “${fillCity(q.ask, null).replace(/[.:…]+$/, '')}”` }); });
      continue;
    }
    const vals = guests.map((x) => numAnswer(x, q));
    if (vals.some((v) => v === undefined)) continue;
    for (const low of [false, true]) {
      const phrase = topOf(q, null, low), end = low ? Math.min(...(vals as number[])) : Math.max(...(vals as number[]));
      if (phrase && vals.filter((v) => v === end).length === 1) out.push({ who: guests[vals.indexOf(end)].id, topic: q.id, text: `whoever ${phrase}` });
    }
  }
  return out;
}
/** A set of clues that leaves one seating, described more than named. Null if there isn't enough to say about people. */
export function makeClues(seats: string[], tells: Tell[], name: (id: string) => string, rng: Host['ctx']['rng']): Clue[] | null {
  const n = seats.length, at = (o: string[], id: string) => o.indexOf(id);
  const pool: Clue[] = [], add = (text: string, ok: Clue['ok'], ts: (Tell | null)[]) => { if (ok(seats)) pool.push({ text: upper(text), ok, about: ts.flatMap((t) => (t ? [t.who] : [])), topics: ts.flatMap((t) => (t ? [t.topic] : [])) }); };
  const refs: { id: string; text: string; tell: Tell | null }[] = [...tells.map((t) => ({ id: t.who, text: t.text, tell: t })), ...seats.map((id) => ({ id, text: name(id), tell: null }))];
  for (const a of refs) {
    if (a.tell) {
      add(`${a.text} has a seat at one end.`, (o) => at(o, a.id) === 0 || at(o, a.id) === n - 1, [a.tell]);
      if (n % 2) add(`${a.text} sits right in the middle.`, (o) => at(o, a.id) === (n - 1) / 2, [a.tell]);
      add(`${a.text} is not at either end.`, (o) => at(o, a.id) > 0 && at(o, a.id) < n - 1, [a.tell]);
    }
    for (const b of refs) {
      // At least one of the two is only described, and nobody is measured against themselves.
      if (a.id === b.id || (!a.tell && !b.tell) || (a.tell && b.tell && a.tell.topic === b.tell.topic)) continue;
      const ts = [a.tell, b.tell];
      add(`${a.text} sits directly to the left of ${b.text}.`, (o) => at(o, b.id) - at(o, a.id) === 1, ts);
      add(`${a.text} sits somewhere to the left of ${b.text}.`, (o) => at(o, b.id) > at(o, a.id), ts);
      if (a.id < b.id) {
        add(`${a.text} sits next to ${b.text}.`, (o) => Math.abs(at(o, b.id) - at(o, a.id)) === 1, ts);
        add(`${a.text} refuses to sit next to ${b.text}.`, (o) => Math.abs(at(o, b.id) - at(o, a.id)) !== 1, ts);
      }
    }
  }
  const all = orders([...seats].sort());
  let best: Clue[] | null = null;
  for (let go = 0; go < 60; go++) {
    let left = all;
    const picked: Clue[] = [], topics = new Map<string, number>();
    for (const c of rng.shuffle(pool.slice())) {
      if (left.length === 1) break;
      // One use of each fact, so every clue takes knowing something new.
      if (c.topics.some((t) => topics.has(t))) continue;
      const next = left.filter(c.ok);
      if (next.length === left.length) continue;
      left = next;
      picked.push(c);
      for (const t of c.topics) topics.set(t, 1);
    }
    if (left.length !== 1) continue;
    const lean = picked.filter((c) => { const rest = picked.filter((x) => x !== c && !('cut' in x)); if (all.filter((o) => rest.every((x) => x.ok(o))).length === 1) { (c as any).cut = true; return false; } return true; });
    picked.forEach((c) => delete (c as any).cut);
    const good = (x: Clue[]) => -Math.abs(x.length - n) + new Set(x.flatMap((c) => c.about)).size * 0.5;
    if (!best || good(lean) > good(best)) best = lean;
  }
  return best;
}
const SEAT_SECS = 135;
class Seating extends Special {
  readonly id = 'seats';
  private seats: string[] = [];
  private clues: Clue[] = [];
  private facts: Tell[] = [];
  private plans = new Map<string, { order: string[]; at: number }>();
  private began = 0;
  private out = 1;
  start() {
    const people = this.h.people(), size = people.length >= 7 ? 6 : people.length >= 5 ? 5 : 4, bank = BANK.filter((q) => !q.mature || adultOk(this.h.ctx.global.rating));
    // A few different parties, in case one gives nothing to go on.
    for (let go = 0; go < 6 && !this.clues.length; go++) {
      const guests = this.rng.shuffle(people.slice()).slice(0, size), tells = tellsOf(guests, bank), ids = guests.map((x) => x.id);
      const clues = tells.length >= 3 ? makeClues(ids, tells, (id) => this.name(id), this.rng) : null;
      if (clues) { this.seats = ids; this.clues = clues; this.facts = tells; }
    }
    if (!this.clues.length) return this.h.stop(true);
    this.began = this.h.now();
    this.h.go('seatPlan', SEAT_SECS, () => this.reveal(), { label: 'Seat the guests' });
    this.deal();
  }
  /** Clues come one at a time, so they can be read out. */
  private deal() {
    if (this.h.phase() !== 'seatPlan') return;
    this.h.ctx.narrate(this.clues[this.out - 1].text, true);
    this.h.ctx.sfx('whoosh');
    if (this.out < this.clues.length) this.h.ctx.after(9000, () => { if (this.h.phase() !== 'seatPlan') return; this.out++; this.deal(); this.h.ctx.update(); });
  }
  private reveal() {
    if (this.h.phase() !== 'seatPlan') return;
    const n = this.seats.length, got: Record<string, number> = {};
    for (const [id, p] of this.plans) {
      const right = p.order.filter((x, i) => x === this.seats[i]).length;
      // Every seat right is what it's about; a few right is worth a little, and being quick a little more.
      got[id] = right === n ? 200 + 100 * Math.max(0, 1 - (p.at - this.began) / (SEAT_SECS * 1000)) : (110 * right) / n;
    }
    this.pay(got);
    const solved = [...this.plans.values()].filter((p) => p.order.every((x, i) => x === this.seats[i])).length;
    this.h.go('seatReveal', 16, () => this.h.stop(), { fixed: true });
    this.h.ctx.sfx(solved ? 'reveal' : 'buzz');
    this.h.ctx.narrate(`From left to right: ${this.seats.map((id) => this.name(id)).join(', ')}. ${solved ? `${solved} of you got the whole table.` : 'Nobody got the whole table.'}`, true);
  }
  act(id: string, type: string, data: any) {
    if (type !== 'plan' || this.h.phase() !== 'seatPlan') throw new GameError('Not now.');
    if (this.plans.has(id)) throw new GameError('Yours is locked in.');
    const order = data?.order;
    if (!Array.isArray(order) || order.length !== this.seats.length || new Set(order).size !== order.length || !order.every((x) => this.seats.includes(x))) throw new GameError('Seat every guest.');
    this.plans.set(id, { order, at: this.h.now() });
    this.h.ctx.sfx('pop');
    if (this.h.allIn(this.plans)) this.h.ctx.after(500, () => this.reveal());
  }
  view() {
    const over = this.h.phase() === 'seatReveal', byTopic = (c: Clue) => c.topics.map((t, i) => ({ who: c.about[i], text: this.facts.find((f) => f.topic === t && f.who === c.about[i])?.text ?? '' }));
    return {
      done: over ? undefined : [...this.plans.keys()], guests: [...this.seats].sort(), clues: this.clues.slice(0, over ? undefined : this.out).map((c) => ({ text: c.text, ...(over ? { about: byTopic(c) } : {}) })), more: over ? 0 : this.clues.length - this.out,
      ...(over ? { stand: this.seats, hits: Object.fromEntries([...this.plans].map(([id, p]) => [id, p.order.filter((x, i) => x === this.seats[i]).length])) } : {}),
    };
  }
  mine(id: string) { return { plan: this.plans.get(id)?.order ?? null }; }
  bot(id: string) {
    if (this.h.phase() !== 'seatPlan' || this.plans.has(id) || this.out < this.clues.length || !this.rng.chance(0.15)) return;
    // Solves some of the clues and guesses the rest.
    const known = this.clues.filter(() => botGood(this.h.ctx.global, this.rng, 1.1)), left = orders([...this.seats]).filter((o) => known.every((c) => c.ok(o)));
    this.act(id, 'plan', { order: this.rng.pick(left) });
  }
  advance() { if (this.h.phase() === 'seatPlan') this.reveal(); else this.h.stop(); }
  left() { if (this.h.phase() === 'seatPlan' && this.plans.size && this.h.allIn(this.plans)) this.reveal(); }
}

// ---------- Prove it ----------
const TURNS = 3;
/** For pulling it off, by how bold the target was. */
export const DARE_PAYS = [60, 110, 180];
interface Turn { who: string; ref: string; dares: Dare[]; dare: Dare | null; level: number; bets: Map<string, boolean>; count: number; did: boolean | null }
class ProveIt extends Special {
  readonly id = 'prove';
  private turns: Turn[] = [];
  private i = -1;
  start() {
    const ids = this.h.ctx.ids(), r = this.rng, used = this.h.ctx.used('whoknew-prove'), who = r.shuffle([...ids]).slice(0, TURNS);
    if (DARES.filter((d) => !used.has(d.id)).length < who.length * 3) for (const d of DARES) used.delete(d.id);
    const dares = r.shuffle(DARES.filter((d) => !used.has(d.id)));
    // The referee is someone who isn't performing, if there are enough people.
    const idle = r.shuffle(ids.filter((id) => !who.includes(id)));
    this.turns = who.map((id, i) => ({ who: id, ref: idle.length ? idle[i % idle.length] : who[(i + 1) % who.length], dares: dares.slice(i * 3, i * 3 + 3), dare: null, level: 0, bets: new Map(), count: 0, did: null }));
    this.next();
  }
  private get t() { return this.turns[this.i]; }
  private get target() { return this.t.dare!.targets[this.t.level]; }
  private next(): void {
    this.i++;
    const t = this.t;
    if (!t) return this.h.stop();
    const here = this.h.ctx.ids();
    if (!here.includes(t.who)) return this.next();
    if (!here.includes(t.ref)) t.ref = here.find((id) => id !== t.who) ?? t.who;
    if (t.ref === t.who) return this.h.stop();
    this.h.go('provePick', 25, () => this.choose(t.dares[0], 0), { label: `${this.name(t.who)} picks a dare` });
    this.h.ctx.narrate(`${this.name(t.who)}, pick a dare. How far do you dare to go?`, true);
    this.h.ctx.sfx('whoosh');
  }
  private choose(d: Dare, level: number) {
    if (this.h.phase() !== 'provePick') return;
    this.t.dare = d;
    this.t.level = level;
    this.h.ctx.used('whoknew-prove').add(d.id);
    this.h.go('proveBet', 18, () => this.ready(), { label: 'Will they do it?' });
    this.h.ctx.narrate(`${this.name(this.t.who)} says: ${d.text}. ${this.target} ${d.unit} in ${d.secs} seconds. Will they do it?`, true);
  }
  private betting(id: string) { return id !== this.t.who && id !== this.t.ref; }
  private ready() {
    if (this.h.phase() !== 'proveBet') return;
    this.h.go('proveReady', 6, () => this.run(), { fixed: true, label: 'Get ready' });
    this.h.ctx.sfx('drum');
    this.h.ctx.narrate(`${this.name(this.t.ref)} is counting. ${this.name(this.t.who)}, get ready!`, true);
  }
  private run() {
    if (this.h.phase() !== 'proveReady') return;
    this.h.go('proveGo', this.t.dare!.secs, () => this.settle(), { fixed: true, label: 'Go!', answers: true });
    this.h.ctx.sfx('start');
    this.h.ctx.narrate('Go!');
  }
  private settle() {
    if (this.h.phase() !== 'proveGo') return;
    const t = this.t, did = (t.did = t.count >= this.target), n = t.bets.size, right = [...t.bets].filter(([, yes]) => yes === did).map(([id]) => id);
    // Being right against the crowd pays up to double.
    const each = 50 + 50 * (1 - pct(right.length, n)), gets = Object.fromEntries([...t.bets.keys()].map((id) => [id, right.includes(id) ? each : 0]));
    // The referee has no side to take: they get what the bettors averaged, or a flat fee with nobody betting.
    this.pay({ ...gets, [t.ref]: n ? (each * right.length) / n : 30, [t.who]: did ? DARE_PAYS[t.level] : 0 });
    this.h.go('proveTell', 9, () => this.next(), { fixed: true });
    this.h.ctx.sfx(did ? 'win' : 'lose');
    this.h.ctx.narrate(did ? `${t.count}! ${this.name(t.who)} did it!` : `${t.count} out of ${this.target}. Not quite!`, true);
  }
  act(id: string, type: string, data: any) {
    const t = this.t, phase = this.h.phase();
    if (type === 'dare' && phase === 'provePick') {
      const d = t.dares.find((x) => x.id === data?.id), level = Number(data?.level);
      if (id !== t.who) throw new GameError('It’s their dare.');
      if (!d || ![0, 1, 2].includes(level)) throw new GameError('Pick one of the dares.');
      this.choose(d, level);
    } else if (type === 'bet' && phase === 'proveBet') {
      if (!this.betting(id)) throw new GameError(id === t.ref ? 'Referees can’t bet.' : 'You’re the one doing it!');
      if (t.bets.has(id)) throw new GameError('Your bet is in.');
      t.bets.set(id, !!data?.yes);
      this.h.ctx.sfx('coin');
      if (this.h.allIn(t.bets, [t.who, t.ref])) this.h.ctx.after(500, () => this.ready());
    } else if (type === 'count' && phase === 'proveGo') {
      if (id !== t.ref) throw new GameError('Only the referee counts.');
      t.count = Math.max(0, t.count + (data?.undo ? -1 : 1));
      if (!data?.undo) this.h.ctx.sfx('pop');
      // A moment's grace, in case that last one was a slip of the thumb.
      if (t.count >= this.target) this.h.ctx.after(1200, () => { if (this.t === t && t.count >= this.target) this.settle(); });
    } else throw new GameError('Not now.');
  }
  view() {
    const t = this.t, phase = this.h.phase(), over = phase === 'proveTell';
    if (!t) return {};
    return {
      n: this.i + 1, total: this.turns.length, who: t.who, ref: t.ref, done: phase === 'proveBet' ? [...t.bets.keys()] : undefined,
      dare: t.dare && { text: t.dare.text, unit: t.dare.unit, secs: t.dare.secs, target: this.target, level: t.level, pays: DARE_PAYS[t.level] * this.h.weight }, count: t.count,
      ...(phase === 'proveReady' || phase === 'proveGo' || over ? { bets: Object.fromEntries(t.bets) } : {}), ...(over ? { did: t.did } : {}),
    };
  }
  mine(id: string) {
    const t = this.t;
    return t ? { role: id === t.who ? 'who' : id === t.ref ? 'ref' : 'bet', bet: t.bets.get(id) ?? null, ...(id === t.who && this.h.phase() === 'provePick' ? { dares: t.dares.map((d) => ({ id: d.id, text: d.text, unit: d.unit, secs: d.secs, targets: d.targets })), pays: DARE_PAYS.map((p) => p * this.h.weight) } : {}) } : {};
  }
  bot(id: string) {
    const t = this.t, r = this.rng, phase = this.h.phase();
    if (phase === 'provePick' && id === t.who) this.act(id, 'dare', { id: r.pick(t.dares).id, level: r.int(3) });
    else if (phase === 'proveBet' && this.betting(id) && !t.bets.has(id)) this.act(id, 'bet', { yes: r.chance([0.7, 0.5, 0.3][t.level]) });
    else if (phase === 'proveGo' && id === t.ref) { const k = r.int(Math.ceil(this.target / 4) + 1); for (let i = 0; i < k && this.h.phase() === 'proveGo'; i++) this.act(id, 'count', {}); }
  }
  advance() { const p = this.h.phase(); if (p === 'provePick') this.choose(this.t.dares[0], 0); else if (p === 'proveBet') this.ready(); else if (p === 'proveReady') this.run(); else if (p === 'proveGo') this.settle(); else this.next(); }
  left() {
    const t = this.t, p = this.h.phase(), here = this.h.ctx.ids();
    if (!t || p === 'proveTell') return;
    if (!here.includes(t.who)) return this.next();
    // Someone has to keep count.
    if (!here.includes(t.ref)) { const next = here.find((id) => id !== t.who); if (!next) return this.h.stop(); t.ref = next; t.bets.delete(next); }
    if (p === 'proveBet' && t.bets.size && this.h.allIn(t.bets, [t.who, t.ref])) this.ready();
  }
}

export function makeFinale(id: Exclude<FinaleId, 'bets'>, h: Host): Special {
  if (id === 'letters') return new Letters(h);
  if (id === 'board') return new Board(h);
  if (id === 'survey') return new Survey(h);
  if (id === 'doors') return new Doors(h);
  return id === 'line' ? new Lineup(h) : id === 'split' ? new SplitRoom(h) : id === 'seats' ? new Seating(h) : id === 'prove' ? new ProveIt(h) : makeSpecial(id, h);
}
