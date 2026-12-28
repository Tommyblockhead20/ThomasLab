// Barely Drawn — draw a prompt with a small tank of ink; saved ink multiplies your score.
//
// Modes
//  classic : everyone picks one of three easy prompts and draws at once (with 20% more ink); then each drawing is
//            shown in turn for 60 s and everyone else types as many guesses as they like (wrong ones show on the TV).
//            The artist may approve near-misses ("kitty" for "cat").
//  match   : (default) everyone draws at once; then everyone matches drawings to prompts from one list (every real
//            prompt this round plus a few decoys: 4 up to 4 players, 3 up to 8, 2 up to 12, then 1; settable).
//            Line-up style shows one drawing at a time; board style shows every drawing at once and players tap
//            prompts onto drawings (each prompt once). No typing.
//  live    : one artist at a time (two side by side from 9 players, settable); everyone else guesses while the
//            drawings appear, and a typed guess counts for whichever drawing it matches. Each artist has one clock (drawTime)
//            for picking (at most 10 s, then a random prompt) and drawing. The first correct guess scores full;
//            later guesses drop linearly from full (at the first correct guess) to half (at the end of the drawing).
//
// Scoring (from the design brief):
//   artist  = value x correctFraction x (0.4 + 0.6 x inkLeft)       value is 100 / 150 / 200
//   guesser = 50 / 75 / 100 by prompt value (classic: x1, x0.75, then x0.5 from the third try on; live: see above)
//   inkLeft is the fraction of YOUR OWN tank left, so a smaller adaptive tank does not lower it by itself.
import { adultOk, adultOnly, type Rating } from '../../shared/types';
import { botDumb, botGood } from '../framework/bots';
import { nextBotStrokes } from '../framework/bot-doodles';
import { andList, matchesAnswer, normalizeAnswer, cleanText } from '../../shared/text';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import { BaseGame, GameError, type GameContext, type GameModule } from '../framework/game';
import { seen } from '../seen';
import type { Prompt } from './barelydrawn-prompts';
import { LOOKALIKES } from './barelydrawn-lookalikes';
import { ALL_PROMPTS as PROMPTS, SETS, SIBLINGS, type PromptSet } from './barelydrawn-sets';
/** Ink tanks are 50% bigger than the setting's number (Normal 100 holds 150), so sparse is a choice, not a cap. */
export const INK_SCALE = 1.5;
/** Matched sets cover at most this many artists per round (one set per tier each). */
const SETS_MAX_PLAYERS = 10;

type Mode = 'classic' | 'match' | 'live';
/** Extra prompts in the line-up list that nobody drew (the most, for small rooms). */
export const LINEUP_DECOYS = 4;
/** Auto decoys: big rooms already have a long list, so fewer fakes are needed. */
export const decoysFor = (n: number) => (n <= 4 ? 4 : n <= 8 ? 3 : n <= 12 ? 2 : 1);
/** Auto live artists: two draw at once from 9 players, so a round doesn't drag. */
export const liveArtistsFor = (n: number) => (n >= 9 ? 2 : 1);
/** Seconds to pick for each drawing in the line-up. */
const LINEUP_SECS = 20;
/** Seconds each drawing has to itself when the answers come out, and then all of them together. A big room's go by a little quicker. */
const showEach = (n: number) => (n > 9 ? 3.2 : 4), SHOW_ALL = 11;
const TIERS = [100, 150, 200] as const;
const GUESS_VALUE: Record<number, number> = { 100: 50, 150: 75, 200: 100 };
const TRY_FACTOR = [1, 0.75, 0.5];
/** Classic guess time per drawing. */
const CLASSIC_GUESS_SECS = 60;
/** Classic gets a bit more ink than the other modes. */
const CLASSIC_INK = 1.2;
const LIVE_MAX_GUESSES = 15;
const LABELS = 'ABCDEFGHIJKLMNOP';

interface Entry {
  artist: string;
  prompt: Prompt;
  pad: string;
  label: string;
  /** Guessers who could score on this drawing (active, not the artist) when guessing opened. */
  eligible: string[];
  correct: Map<string, number>; // guesser -> points
  approved: Set<string>;
  guesses: Map<string, string[]>; // wrong guesses per guesser
  artistPts: number;
  inkLeft: number;
  blank: boolean;
  /** live: when the first correct guess landed. */
  firstAt?: number;
  /** Matched sets: the line-up for this drawing (its whole set). */
  options?: Prompt[];
}

export function artistScore(value: number, correctFraction: number, inkLeft: number) {
  return Math.round(value * correctFraction * (0.4 + 0.6 * Math.max(0, Math.min(1, inkLeft))));
}

export function autoRounds(mode: Mode, n: number) {
  if (mode === 'live') return 2;
  if (mode === 'match') return 4;
  return 3;
}

/** Adaptive ink: next round's tank shrinks the more of the room got your drawing (nobody 100%, half 75%, everyone 50%). */
export const ADAPT_MIN = 0.5;
export const nextTankFraction = (correctFraction: number) => 1 - (1 - ADAPT_MIN) * Math.max(0, Math.min(1, correctFraction));

export class BarelyDrawn extends BaseGame {
  mode: Mode;
  rounds: number;
  round = 0;
  inkMax: number;
  adaptive: boolean;
  /** Fraction of inkMax each artist gets next round (adaptive ink). */
  tankFor = new Map<string, number>();
  drawTime: number;
  offers = new Map<string, Prompt[]>();
  picked = new Map<string, Prompt>();
  pads = new Map<string, string>(); // artist -> pad
  drawDone = new Set<string>();
  entries: Entry[] = [];
  /** classic: index into `entries` being guessed. live: the current entry. */
  gi = -1;
  liveOrder: string[] = [];
  ti = -1;
  liveStart = 0;
  livePickAt = 0;
  liveDrawSecs = 45;
  matches = new Map<string, Record<string, string>>();
  matchStyle: 'lineup' | 'board';
  boardLocked = new Set<string>();
  liveGroups: string[][] = [];
  /** live: the artists drawing right now. */
  group: string[] = [];
  liveDone = new Set<string>();
  lineupOptions: Prompt[] = [];
  /** Index of the drawing currently on screen in the line-up. */
  li = 0;
  deltas: Record<string, number> = {};
  all: Entry[] = [];
  used: Set<string>;
  known: Set<string>;
  botStrokes = new Map<string, number>();
  /** Matched-set line-up: each drawing's choices are its own set of six. */
  sets: boolean;
  setOf = new Map<string, PromptSet>();
  /** Trial finales: one stroke only, or your own lines hidden from you. */
  twist: 'oneline' | 'blind' | null = null;

  constructor(ctx: GameContext) {
    super(ctx);
    const s = ctx.settings;
    this.mode = (['classic', 'match', 'live'].includes(s.mode) ? s.mode : 'match') as Mode;
    this.rounds = Number(s.rounds) || autoRounds(this.mode, ctx.ids().length);
    this.inkMax = Number(s.ink) || 100;
    this.adaptive = s.adaptiveInk !== false && s.adaptiveInk !== 0;
    this.drawTime = Number(s.drawTime) || 45;
    this.matchStyle = s.matchStyle === 'board' ? 'board' : 'lineup';
    this.sets = this.mode === 'match' && s.lineupSource !== 'mixed' && ctx.ids().length <= SETS_MAX_PLAYERS;
    this.used = ctx.used('barelydrawn');
    this.known = new Set(PROMPTS.flatMap((p) => [p.text, ...p.aliases]).map(normalizeAnswer));
    if (ctx.trial === 'oneline' || ctx.trial === 'blind') {
      this.twist = ctx.trial;
      this.mode = 'match';
      this.matchStyle = 'lineup';
      this.sets = ctx.ids().length <= SETS_MAX_PLAYERS;
      this.rounds = 1;
      this.go('intro', 1, () => this.startRound(), { fixed: true });
      return;
    }
    ctx.narrate('Welcome to Barely Drawn! Draw your prompt with as little ink as you dare. Every drop you save is worth points, if anyone can still tell what it is.', true);
    this.go('intro', 9, () => this.startRound(), { fixed: true });
  }

  // ---------- prompts ----------
  private pool(value: number, taken: Set<string>) {
    const ok = (p: Prompt) => p.value === value && !taken.has(p.key) && (adultOk(this.ctx.global.rating) || !p.mature);
    let list = PROMPTS.filter((p) => ok(p) && !this.used.has(p.key));
    if (!list.length) {
      for (const p of PROMPTS) if (p.value === value) this.used.delete(p.key);
      list = PROMPTS.filter(ok);
    }
    return seen.freshest('barelydrawn', list, (p) => p.key);
  }
  private setFor(value: number, taken: Set<string>): Prompt {
    const rating = this.ctx.global.rating;
    const ok = (s: PromptSet) => s.value === value && !taken.has('set:' + s.id) && (adultOk(rating) || !s.mature);
    let list = SETS.filter((s) => ok(s) && !this.used.has('set:' + s.id));
    if (!list.length) {
      for (const s of SETS) if (s.value === value) this.used.delete('set:' + s.id);
      list = SETS.filter(ok);
    }
    // 18+ only rooms draw from the 18+ sets first.
    if (adultOnly(rating) && list.some((s) => s.mature)) list = list.filter((s) => s.mature);
    const set = this.ctx.rng.pick(seen.freshest('barelydrawn', list, (s) => 'set:' + s.id));
    taken.add('set:' + set.id);
    // A topic that comes round again brings a different prompt.
    const left = set.prompts.filter((p) => !this.used.has(p.key));
    const p = this.ctx.rng.pick(seen.freshest('barelydrawn', left.length ? left : set.prompts, (p) => p.key));
    this.setOf.set(p.key, set);
    return p;
  }
  private offerFor(taken: Set<string>): Prompt[] {
    if (this.sets) return TIERS.map((v) => this.setFor(v, taken));
    // Classic offers three easy prompts.
    return (this.mode === 'classic' ? [100, 100, 100] : TIERS).map((v) => {
      const p = this.ctx.rng.pick(this.pool(v, taken));
      taken.add(p.key);
      return p;
    });
  }

  // ---------- round flow ----------
  /** This artist's ink tank for the current round. */
  tank(id: string) {
    return Math.round(this.inkMax * INK_SCALE * (this.mode === 'classic' ? CLASSIC_INK : 1) * (this.adaptive ? (this.tankFor.get(id) ?? 1) : 1));
  }

  private startRound() {
    this.round++;
    this.deltas = {};
    this.entries = [];
    this.gi = -1;
    if (this.mode === 'live') {
      this.liveOrder = this.ctx.rng.shuffle(this.ctx.ids());
      const n = this.liveOrder.length;
      const k = Math.max(1, Math.min(2, Number(this.ctx.settings.liveArtists) || liveArtistsFor(n)));
      this.liveGroups = [];
      for (let i = 0; i < n; i += k) this.liveGroups.push(this.liveOrder.slice(i, i + k));
      this.ti = -1;
      return this.nextTurn();
    }
    this.offers.clear();
    this.picked.clear();
    const taken = new Set<string>();
    for (const id of this.ctx.ids()) this.offers.set(id, this.offerFor(taken));
    this.ctx.narrate(this.round === 1 ? (this.mode === 'classic' ? 'Pick a prompt to draw.' : 'Pick a prompt. Harder ones are worth more, if people get them.') : `Round ${this.round}. Pick your next prompt.${this.adaptive && this.round === 2 ? ' Heads up: the more people got your last drawing, the less ink you get now.' : ''}`);
    this.go('pick', 12, () => this.endPick());
  }

  private choose(id: string, tier: number) {
    const offer = this.offers.get(id);
    const p = offer?.[tier];
    if (!p) throw new GameError('Pick one of the three prompts.');
    if (this.picked.has(id)) throw new GameError('You already picked.');
    this.picked.set(id, p);
    this.used.add(p.key);
    const set = this.setOf.get(p.key);
    if (set) this.used.add('set:' + set.id);
    seen.add('barelydrawn', set ? [p.key, 'set:' + set.id] : [p.key]);
  }

  private endPick() {
    for (const id of this.ctx.ids()) if (!this.picked.has(id) && this.offers.has(id)) this.choose(id, 1);
    this.pads.clear();
    this.drawDone.clear();
    this.botStrokes.clear();
    for (const id of this.ctx.ids()) this.pads.set(id, this.ctx.pads.create(id, { inkMax: this.tank(id), colorCost: !!this.ctx.settings.colorCost, mono: !this.ctx.settings.colors, ...(this.twist === 'oneline' ? { maxStrokes: 1 } : {}) }));
    this.ctx.narrate(this.twist === 'oneline' ? 'One line! Once your finger lifts, that’s your drawing.' : this.twist === 'blind' ? 'Draw! You can’t see your lines, and nobody can until the end.' : this.round === 1 ? "Draw! Erasing is free, but it won't give ink back." : 'Draw!', false, 'start');
    this.ctx.sfx('start');
    this.go('draw', this.drawTime, () => this.endDraw());
  }

  private makeEntry(artist: string, i: number): Entry {
    const pad = this.pads.get(artist)!;
    this.ctx.pads.lock(pad);
    return {
      artist,
      prompt: this.picked.get(artist)!,
      pad,
      label: LABELS[i] ?? String(i + 1),
      eligible: [],
      correct: new Map(),
      approved: new Set(),
      guesses: new Map(),
      artistPts: 0,
      inkLeft: this.ctx.pads.inkLeftFraction(pad),
      blank: this.ctx.pads.isBlank(pad),
    };
  }

  private endDraw() {
    const artists = this.ctx.rng.shuffle(this.ctx.ids());
    this.entries = artists.map((a, i) => this.makeEntry(a, i));
    this.all.push(...this.entries);
    if (this.mode === 'match') return this.startLineup();
    // Classic: blank drawings are skipped (they score nothing).
    this.entries = this.entries.filter((e) => !e.blank);
    this.entries.forEach((e, i) => (e.label = LABELS[i] ?? String(i + 1)));
    this.nextDrawing();
  }

  // ---------- classic ----------
  private nextDrawing(): void {
    this.gi++;
    const e = this.entries[this.gi];
    if (!e) return this.endRound();
    e.eligible = this.ctx.activeIds().filter((id) => id !== e.artist);
    if (!e.eligible.length) return this.nextDrawing();
    this.ctx.narrate(this.gi === 0 ? `First up: a drawing by ${this.ctx.name(e.artist)}. What is it?` : `Next, from ${this.ctx.name(e.artist)}.`, true);
    this.go('guess', CLASSIC_GUESS_SECS, () => this.revealDrawing());
  }

  get cur(): Entry | null {
    return this.entries[this.gi] ?? null;
  }

  private finished(e: Entry, id: string) {
    // Nobody runs out of guesses: you're finished once you get it.
    return e.correct.has(id);
  }

  /** Drawings open for guessing right now: the one on screen (classic) or every live canvas. */
  private open(): Entry[] {
    if (this.mode === 'live') return this.entries;
    return this.cur ? [this.cur] : [];
  }

  private checkGuessesDone() {
    const open = this.open();
    if (!open.length) return;
    const act = this.ctx.activeIds();
    const allDone = open.every((e) => {
      const live = e.eligible.filter((id) => act.includes(id));
      return !live.length || live.every((id) => this.finished(e, id));
    });
    const anyone = open.some((e) => e.eligible.some((id) => act.includes(id)));
    if (anyone && allDone) {
      const seq = this.phaseSeq;
      this.ctx.after(600, () => {
        if (this.phaseSeq === seq) this.revealDrawing();
      });
    }
  }

  /** Later rounds are worth more: ×1 in the first, rising evenly to ×1.5 in the last, so the leader can still be caught. */
  private boost(pts: number) {
    const w = this.rounds > 1 ? 1 + (0.5 * (Math.min(this.round, this.rounds) - 1)) / (this.rounds - 1) : 1;
    return Math.round(pts * w);
  }

  private guessPoints(e: Entry, tries: number) {
    const base = GUESS_VALUE[e.prompt.value];
    if (this.mode === 'live') {
      const now = Date.now();
      if (e.firstAt == null) {
        e.firstAt = now;
        return base;
      }
      const end = this.liveStart + this.liveDrawSecs * 1000;
      const left = this.phase === 'liveDraw' && end > e.firstAt ? Math.max(0, Math.min(1, (end - now) / (end - e.firstAt))) : 0;
      return Math.round(base * (0.5 + 0.5 * left));
    }
    return Math.round(base * (TRY_FACTOR[tries] ?? 0.5));
  }

  private guess(id: string, raw: unknown) {
    const open = this.open();
    if (!open.length) throw new GameError('Nothing to guess right now.');
    if (open.some((e) => e.artist === id)) throw new GameError("You're the artist!");
    for (const e of open) {
      if (e.eligible.includes(id)) continue;
      if (this.mode !== 'live') throw new GameError('You joined after guessing opened.');
      e.eligible.push(id);
    }
    const limit = this.mode === 'live' ? LIVE_MAX_GUESSES : Infinity;
    const left = open.filter((e) => !e.correct.has(id));
    if (!left.length) throw new GameError('You already got it!');
    const cands = left.filter((e) => (e.guesses.get(id)?.length ?? 0) < limit);
    if (!cands.length) throw new GameError('No guesses left.');
    const text = cleanText(raw, 40);
    if (!text) throw new GameError('Type a guess.');
    if (cands.some((e) => (e.guesses.get(id) ?? []).some((w) => normalizeAnswer(w) === normalizeAnswer(text)))) throw new GameError('You already tried that.');
    // A guess counts for whichever open drawing it matches.
    const hit = cands.find((e) => matchesAnswer(text, [e.prompt.text, ...e.prompt.aliases], { knownWords: this.known }));
    if (hit) {
      hit.correct.set(id, this.boost(this.guessPoints(hit, hit.guesses.get(id)?.length ?? 0)));
      this.ctx.sfx('correct', id);
      this.ctx.sfx('pop');
    } else {
      for (const e of cands) e.guesses.set(id, [...(e.guesses.get(id) ?? []), text]);
      this.ctx.sfx('wrong', id);
    }
    this.checkGuessesDone();
  }

  /** The artist accepts a near-miss. It is shown on the TV as approved, so the room can judge. */
  private approve(id: string, player: unknown) {
    const e = this.open().find((x) => x.artist === id);
    if (!e) throw new GameError('Only the artist can approve guesses.');
    if (!['guess', 'liveDraw', 'liveGuess'].includes(this.phase)) throw new GameError('Too late to approve.');
    if (typeof player !== 'string' || !e.guesses.get(player)?.length) throw new GameError('That player has no guess to approve.');
    if (e.correct.has(player)) throw new GameError('They already got it.');
    e.correct.set(player, this.boost(this.guessPoints(e, e.guesses.get(player)!.length - 1)));
    e.approved.add(player);
    this.ctx.sfx('correct', player);
    this.checkGuessesDone();
  }

  private score(e: Entry) {
    const n = e.eligible.length;
    const frac = n ? e.correct.size / n : 0;
    e.artistPts = this.boost(artistScore(e.prompt.value, frac, e.inkLeft));
    if (this.adaptive && !e.blank) this.tankFor.set(e.artist, nextTankFraction(frac));
    if (e.artistPts) this.award(e.artist, e.artistPts);
    for (const [g, pts] of e.correct) this.award(g, pts);
    const log = this.ctx.playtest;
    log?.record('drawing-result', {
      round: this.round, mode: this.mode, artistSeat: log.seat(e.artist), prompt: e.prompt.key, difficulty: e.prompt.value,
      eligible: n, correct: e.correct.size, wrongGuesses: [...e.guesses.values()].reduce((sum, guesses) => sum + guesses.length, 0),
      matchesSubmitted: [...this.matches.values()].filter(match => match[e.label] !== undefined).length,
      inkLeft: e.inkLeft, strokes: this.ctx.pads.get(e.pad)?.strokes.length, artistPoints: e.artistPts, blank: e.blank,
    });
  }

  private award(id: string, pts: number) {
    if (!pts) return;
    this.ctx.addScore(id, pts);
    this.deltas[id] = (this.deltas[id] ?? 0) + pts;
  }

  private revealDrawing() {
    const open = this.open();
    if (!open.length || (this.phase !== 'guess' && this.phase !== 'liveDraw' && this.phase !== 'liveGuess')) return;
    for (const e of open) {
      if (this.phase === 'liveDraw') {
        // Revealed early (everyone got it): measure the ink now, not at the start.
        e.inkLeft = this.ctx.pads.inkLeftFraction(e.pad);
        e.blank = this.ctx.pads.isBlank(e.pad);
      }
      this.ctx.pads.lock(e.pad);
      this.score(e);
    }
    const said = open.map((e) => `${e.prompt.text}${open.length > 1 ? ` (${e.correct.size} of ${e.eligible.length})` : ''}`).join(' and ');
    const e = open[0];
    const hits = open.reduce((a, x) => a + x.correct.size, 0);
    if (open.length > 1) this.ctx.narrate(`They were ${said}!`, true, hits ? 'good' : 'nobody');
    else this.ctx.narrate(`It was ${e.prompt.text}! ${e.correct.size ? `${e.correct.size} of ${e.eligible.length} got it.` : 'Nobody got it.'}`, true, !hits ? 'nobody' : e.correct.size * 2 >= e.eligible.length ? 'good' : undefined);
    this.ctx.sfx(hits ? 'reveal' : 'buzz');
    this.go('reveal', 9, () => (this.mode === 'live' ? this.nextTurn() : this.nextDrawing()), { fixed: true });
  }

  // ---------- match (line-up) ----------
  private startLineup() {
    const drawn = this.entries.filter((e) => !e.blank);
    if (drawn.length < 2) {
      // Not enough drawings to match; score nothing and move on.
      return this.endRound();
    }
    if (this.sets) {
      for (const e of drawn) e.options = [...(this.setOf.get(e.prompt.key)?.prompts ?? [e.prompt])].sort((a, b) => a.text.localeCompare(b.text));
      this.lineupOptions = [...new Map(drawn.flatMap((e) => e.options!).map((p) => [p.key, p])).values()].sort((a, b) => a.text.localeCompare(b.text));
      return this.openLineup(drawn, this.lineupOptions.length - drawn.length);
    }
    const taken = new Set(this.entries.map((e) => e.prompt.key));
    const decoys: Prompt[] = [];
    const setting = this.ctx.settings.decoys;
    const nDecoys = setting === undefined || setting === null || setting === 'auto' || Number(setting) < 0 ? decoysFor(drawn.length) : Math.min(LINEUP_DECOYS, Number(setting) || 0);
    // Each drawing brings a lookalike of the same difficulty ('snail' brings 'slug', 'hearing a pin drop' brings
    // 'eavesdropping'), so a sparse drawing is genuinely ambiguous. Random decoys then top the list up to nDecoys.
    const lookOn = this.ctx.settings.componentDecoys !== false;
    const said = new Set(drawn.flatMap((e) => [e.prompt.text, ...e.prompt.aliases].map(normalizeAnswer)));
    // In big rooms only some drawings get one (at most max(nDecoys, 6)) so the list stays readable.
    const lookCap = Math.max(nDecoys, 6);
    for (const e of lookOn ? this.ctx.rng.shuffle([...drawn]) : []) {
      if (decoys.length >= lookCap) break;
      const fresh = (LOOKALIKES[e.prompt.key] ?? SIBLINGS.get(e.prompt.key) ?? []).filter((t) => !taken.has(t) && !said.has(normalizeAnswer(t)));
      if (!fresh.length) continue;
      const t = this.ctx.rng.pick(fresh);
      const p = PROMPTS.find((q) => q.key === t) ?? { key: t, text: t, aliases: [], value: e.prompt.value };
      taken.add(p.key);
      said.add(normalizeAnswer(p.text));
      decoys.push(p);
    }
    while (decoys.length < nDecoys) {
      const pool = this.pool(this.ctx.rng.pick([...TIERS]), taken);
      if (!pool.length) break;
      const p = this.ctx.rng.pick(pool);
      taken.add(p.key);
      decoys.push(p);
    }
    this.lineupOptions = [...drawn.map((e) => e.prompt), ...decoys].sort((a, b) => a.text.localeCompare(b.text));
    this.openLineup(drawn, decoys.length);
  }

  /** The choices for one drawing: its own set in matched-set rooms, otherwise the shared list. */
  private optionsFor(e: Entry | undefined) {
    return (this.matchStyle === 'lineup' && e?.options) || this.lineupOptions;
  }

  private openLineup(drawn: Entry[], nDecoys: number) {
    const decoys = { length: nDecoys };
    this.entries = this.ctx.rng.shuffle([...drawn]);
    this.entries.forEach((e, i) => {
      e.label = LABELS[i] ?? String(i + 1);
      e.eligible = this.ctx.activeIds().filter((id) => id !== e.artist);
    });
    this.matches.clear();
    this.li = -1;
    const fakes = decoys.length ? ` ${decoys.length === 1 ? 'One of them was' : `${decoys.length} of them were`} never drawn!` : '';
    if (this.matchStyle === 'board') {
      this.boardLocked.clear();
      this.ctx.narrate(`Every drawing is up at once. Tap a prompt onto each one, then lock in.${fakes}`, true);
      return this.go('board', 20 + 6 * drawn.length, () => this.endLineup());
    }
    this.ctx.narrate(this.sets ? 'Line-up time. One drawing at a time: which of these six did they draw?' : `Line-up time. One drawing at a time: pick its prompt from the list.${fakes}`);
    this.nextLineup();
  }

  private get lineupCur() {
    return this.entries[this.li];
  }

  private nextLineup() {
    this.li++;
    if (!this.lineupCur) return this.endLineup();
    this.ctx.sfx('swoosh');
    this.go('lineup', LINEUP_SECS, () => this.nextLineup());
  }

  private submitMatch(id: string, key: unknown) {
    const e = this.lineupCur;
    if (!e) throw new GameError('Not matching right now.');
    if (e.artist === id) throw new GameError('You drew this one. Sit back.');
    const m = this.matches.get(id) ?? {};
    if (m[e.label]) throw new GameError('Already locked in.');
    if (typeof key !== 'string' || !this.optionsFor(e).some((p) => p.key === key)) throw new GameError('Pick a prompt.');
    m[e.label] = key;
    this.matches.set(id, m);
    const waiting = this.ctx.activeIds().filter((g) => g !== e.artist && !this.matches.get(g)?.[e.label]);
    if (!waiting.length) {
      const at = this.li;
      this.ctx.after(500, () => this.phase === 'lineup' && this.li === at && this.nextLineup());
    }
  }

  /** Board: put a prompt on a drawing (or clear it with key null). Each prompt sits on at most one drawing. */
  private boardAssign(id: string, label: unknown, key: unknown) {
    if (this.boardLocked.has(id)) throw new GameError('Already locked in.');
    const e = this.entries.find((x) => x.label === label);
    if (!e) throw new GameError('Pick a drawing.');
    if (e.artist === id) throw new GameError('You drew this one.');
    const m = { ...(this.matches.get(id) ?? {}) };
    if (key === null || key === undefined || key === '') delete m[e.label];
    else {
      if (typeof key !== 'string' || !this.lineupOptions.some((p) => p.key === key)) throw new GameError('Pick a prompt.');
      for (const l of Object.keys(m)) if (m[l] === key) delete m[l];
      m[e.label] = key;
    }
    this.matches.set(id, m);
  }

  private boardLock(id: string) {
    if (this.boardLocked.has(id)) throw new GameError('Already locked in.');
    this.boardLocked.add(id);
    this.ctx.sfx('pop');
    this.checkBoardDone();
  }

  private checkBoardDone() {
    if (this.phase === 'board' && this.allIn(this.boardLocked)) this.ctx.after(500, () => this.phase === 'board' && this.endLineup());
  }

  private endLineup() {
    for (const e of this.entries) {
      for (const [g, m] of this.matches) if (g !== e.artist && m[e.label] === e.prompt.key) e.correct.set(g, this.boost(GUESS_VALUE[e.prompt.value]));
      e.eligible = e.eligible.filter((g) => this.matches.has(g) || this.ctx.activeIds().includes(g));
      this.score(e);
    }
    this.ctx.narrate("Let's see how you did.");
    this.ctx.sfx('reveal');
    this.go('lineupReveal', SHOW_ALL + showEach(this.entries.length) * this.entries.length, () => this.endRound(), { fixed: true });
  }

  // ---------- live ----------
  private nextTurn(): void {
    this.ti++;
    const g = this.liveGroups[this.ti];
    if (!g) return this.endRound();
    const act = this.ctx.activeIds();
    this.group = g.filter((id) => act.includes(id));
    if (!this.group.length) return this.nextTurn();
    this.offers.clear();
    this.picked.clear();
    this.liveDone.clear();
    const taken = new Set<string>();
    for (const a of this.group) this.offers.set(a, this.offerFor(taken));
    const names = this.group.map((a) => this.ctx.name(a));
    this.ctx.narrate(names.length > 1 ? `${andList(names)} are up, side by side. Pick your prompts.` : `${names[0]} is up. Pick a prompt.`);
    this.livePickAt = Date.now();
    this.go('livePick', 10, () => this.startLiveDraw());
  }

  /** First artist of the current live turn (kept for views and older callers). */
  private get liveArtist() {
    return this.group[0];
  }

  private startLiveDraw() {
    const act = this.ctx.activeIds();
    this.group = this.group.filter((id) => act.includes(id));
    if (!this.group.length) return this.nextTurn();
    const eligible = act.filter((id) => !this.group.includes(id));
    this.entries = this.group.map((artist, i) => {
      if (!this.picked.has(artist)) this.choose(artist, 1);
      const pad = this.ctx.pads.create(artist, { inkMax: this.tank(artist), colorCost: !!this.ctx.settings.colorCost, mono: !this.ctx.settings.colors });
      this.pads.set(artist, pad);
      this.botStrokes.delete(artist);
      return {
        artist,
        prompt: this.picked.get(artist)!,
        pad,
        label: this.group.length > 1 ? LABELS[i] : '',
        eligible: [...eligible],
        correct: new Map(),
        approved: new Set(),
        guesses: new Map(),
        artistPts: 0,
        inkLeft: 1,
        blank: false,
      } as Entry;
    });
    this.all.push(...this.entries);
    this.gi = 0;
    this.liveStart = Date.now();
    this.ctx.narrate('Guess as fast as you can!');
    // One clock for picking and drawing: whatever the pick took comes off the drawing time.
    const picked = Math.min(10, (Date.now() - this.livePickAt) / 1000);
    this.liveDrawSecs = Math.max(15, Math.round(this.drawTime - picked));
    this.go('liveDraw', this.liveDrawSecs, () => this.endLiveDraw());
  }

  private endLiveDraw() {
    if (!this.entries.length || this.phase !== 'liveDraw') return;
    const act = this.ctx.activeIds();
    let pending = false;
    for (const e of this.entries) {
      this.ctx.pads.lock(e.pad);
      e.inkLeft = this.ctx.pads.inkLeftFraction(e.pad);
      e.blank = this.ctx.pads.isBlank(e.pad);
      if (!e.blank && e.eligible.some((id) => act.includes(id) && !e.correct.has(id))) pending = true;
    }
    if (!pending) return this.revealDrawing();
    this.go('liveGuess', 10, () => this.revealDrawing());
  }

  // ---------- end ----------
  private endRound() {
    if (this.round >= this.rounds) return this.end();
    this.go('scores', 7, () => this.startRound(), { fixed: true });
  }

  private end() {
    const awards = [];
    const scored = this.all.filter((e) => !e.blank && e.eligible.length);
    const best = scored.slice().sort((a, b) => b.artistPts - a.artistPts)[0];
    if (best?.artistPts) awards.push({ title: 'Masterpiece', playerId: best.artist, detail: `“${best.prompt.text}” earned ${best.artistPts} points.`, icon: '🖼️' });
    const miser = scored.filter((e) => e.correct.size / e.eligible.length >= 0.5).sort((a, b) => b.inkLeft - a.inkLeft)[0];
    if (miser) awards.push({ title: 'Ink Miser', playerId: miser.artist, detail: `Half the room got “${miser.prompt.text}” with ${Math.round(miser.inkLeft * 100)}% of the ink left.`, icon: '🖋️' });
    const hits = new Map<string, number>();
    for (const e of this.all) for (const g of e.correct.keys()) hits.set(g, (hits.get(g) ?? 0) + 1);
    const eye = [...hits].sort((a, b) => b[1] - a[1])[0];
    if (eye) awards.push({ title: 'Best Guesser', playerId: eye[0], detail: `${eye[1]} correct guesses.`, icon: '👁️' });
    const modern = scored.filter((e) => e.correct.size === 0).sort((a, b) => a.inkLeft - b.inkLeft)[0];
    if (modern) awards.push({ title: 'Modern Art', playerId: modern.artist, detail: `Nobody saw “${modern.prompt.text}”.`, icon: '🎨' });
    const mine = (id: string) => this.all.filter((e) => e.artist === id && !e.blank);
    const stats = Object.fromEntries(this.ctx.ids().map((id) => [id, [
      { label: 'Correct guesses', value: hits.get(id) ?? 0 },
      { label: 'Points from your drawings', value: mine(id).reduce((t, e) => t + e.artistPts, 0) },
      { label: 'Drawings guessed', value: `${mine(id).filter((e) => e.correct.size).length} of ${mine(id).length}` },
      { label: 'Average ink left', value: mine(id).length ? `${Math.round((100 * mine(id).reduce((t, e) => t + e.inkLeft, 0)) / mine(id).length)}%` : '-' },
    ]]));
    const T = ACHIEVEMENT_TARGETS;
    const achievements = Object.fromEntries(
      this.ctx.ids().map((id) => {
        const list: EarnedAchievement[] = [];
        const own = mine(id);
        const miserBest = own
          .filter((e) => e.eligible.length >= 2 && e.correct.size / e.eligible.length >= 0.5)
          .reduce((m, e) => Math.max(m, Math.round(e.inkLeft * 100)), -1);
        if (miserBest >= T.bd_miser_ink_pct) list.push({ id: 'bd_miser', value: miserBest });
        const guessable = this.all.filter((e) => !e.blank && e.artist !== id && e.eligible.includes(id)).length;
        const myHits = hits.get(id) ?? 0;
        const guessPct = guessable > 0 ? Math.round((100 * myHits) / guessable) : 0;
        if (myHits >= T.bd_eye_min_hits && guessPct >= T.bd_eye_pct) list.push({ id: 'bd_eye', value: guessPct });
        if (own.some((e) => e.eligible.length >= T.bd_sweep_min_guessers && e.correct.size === e.eligible.length)) list.push('bd_sweep');
        return [id, list];
      }),
    );
    this.ctx.finish({ headline: scored.length ? `${scored.filter((e) => e.correct.size).length} of ${scored.length} drawings got guessed` : 'Not a single drawing to guess', awards, stats, achievements });
  }

  // ---------- input ----------
  action(id: string, type: string, data: any) {
    switch (type) {
      case 'pick': {
        if (this.phase === 'pick') {
          this.choose(id, Number(data?.tier));
          if (this.allIn(this.picked)) this.ctx.after(250, () => this.phase === 'pick' && this.endPick());
          return;
        }
        if (this.phase === 'livePick' && this.group.includes(id)) {
          this.choose(id, Number(data?.tier));
          if (this.allIn(this.picked, this.group)) this.ctx.after(250, () => this.phase === 'livePick' && this.startLiveDraw());
          return;
        }
        throw new GameError('Not picking right now.');
      }
      case 'done': {
        if (this.phase === 'draw') {
          if (this.drawDone.has(id)) throw new GameError('Already submitted.');
          this.ctx.pads.lock(this.pads.get(id));
          this.drawDone.add(id);
          if (this.allIn(this.drawDone)) this.ctx.after(300, () => this.phase === 'draw' && this.endDraw());
          return;
        }
        if (this.phase === 'liveDraw' && this.group.includes(id)) {
          const e = this.entries.find((x) => x.artist === id);
          if (e) this.ctx.pads.lock(e.pad);
          this.liveDone.add(id);
          if (this.allIn(this.liveDone, this.group)) this.endLiveDraw();
          return;
        }
        throw new GameError('Not drawing right now.');
      }
      case 'guess':
        if (!['guess', 'liveDraw', 'liveGuess'].includes(this.phase)) throw new GameError('Not guessing right now.');
        return this.guess(id, data?.text);
      case 'approve':
        return this.approve(id, data?.player);
      case 'match':
        if (this.phase === 'board') return this.boardAssign(id, data?.label, data?.key);
        if (this.phase !== 'lineup') throw new GameError('Not matching right now.');
        return this.submitMatch(id, data?.key);
      case 'lock':
        if (this.phase !== 'board') throw new GameError('Not matching right now.');
        return this.boardLock(id);
    }
    throw new GameError('Unknown action.');
  }

  onPadChange() {
    // Ink meters on the TV (draw phase) and the live drawing.
    if (this.phase === 'draw' || this.phase === 'liveDraw') this.ctx.update();
  }

  advance() {
    switch (this.phase) {
      case 'pick':
        return this.endPick();
      case 'draw':
        return this.endDraw();
      case 'guess':
      case 'liveGuess':
        return this.revealDrawing();
      case 'liveDraw':
        return this.endLiveDraw();
      case 'lineup':
        return this.nextLineup();
      case 'board':
        return this.endLineup();
      case 'livePick':
        return this.startLiveDraw();
      case 'reveal':
        return this.mode === 'live' ? this.nextTurn() : this.nextDrawing();
      case 'lineupReveal':
      case 'scores':
        return this.round >= this.rounds ? this.end() : this.startRound();
      case 'intro':
        return this.startRound();
    }
  }

  onLeave(id: string) {
    this.drawDone.delete(id);
    this.matches.delete(id);
    this.boardLocked.delete(id);
    this.checkBoardDone();
    if (this.phase === 'draw' && this.allIn(this.drawDone)) this.ctx.after(300, () => this.phase === 'draw' && this.endDraw());
    if (this.phase === 'livePick' && this.group.includes(id)) {
      this.ctx.after(0, () => {
        if (this.phase !== 'livePick') return;
        const left = this.group.filter((a) => this.ctx.activeIds().includes(a));
        if (!left.length) this.nextTurn();
        else if (this.allIn(this.picked, left)) this.startLiveDraw();
      });
    }
    if (this.phase === 'liveDraw' && this.group.includes(id)) {
      this.ctx.after(0, () => this.phase === 'liveDraw' && this.allIn(this.liveDone, this.group.filter((a) => this.ctx.activeIds().includes(a))) && this.endLiveDraw());
    }
    if (this.phase === 'guess' || this.phase === 'liveDraw' || this.phase === 'liveGuess') this.checkGuessesDone();
  }

  // ---------- views ----------
  private entryPublic(e: Entry, reveal: boolean) {
    return {
      artist: e.artist,
      pad: e.pad,
      label: e.label,
      value: e.prompt.value,
      correct: [...e.correct.keys()],
      approved: [...e.approved],
      eligible: e.eligible.length,
      ...(reveal
        ? {
            prompt: e.prompt.text,
            inkLeft: Math.round(e.inkLeft * 100),
            artistPts: e.artistPts,
            points: Object.fromEntries(e.correct),
            guesses: Object.fromEntries([...e.guesses].map(([g, list]) => [g, list.slice(-3)])),
          }
        : {}),
    };
  }

  screenView() {
    const base = { phase: this.phase, mode: this.mode, round: this.round, rounds: this.rounds, inkMax: this.tank('') };
    switch (this.phase) {
      case 'intro':
        return base;
      case 'pick':
        return { ...base, done: [...this.picked.keys()] };
      case 'draw':
        return {
          ...base,
          done: [...this.drawDone],
          ink: Object.fromEntries([...this.pads].map(([id, pad]) => [id, Math.round(this.ctx.pads.inkLeftFraction(pad) * 100)])),
        };
      case 'guess':
        return {
          ...base,
          entry: this.entryPublic(this.cur!, false),
          n: this.gi + 1,
          total: this.entries.length,
          done: this.cur!.eligible.filter((id) => this.finished(this.cur!, id)),
          // Keep earlier guesses on the TV when someone eventually solves the drawing.
          wrong: [...this.cur!.guesses].flatMap(([player, list]) => list.map((text) => ({ player, text }))).slice(-16),
        };
      case 'reveal':
        return {
          ...base,
          entry: this.entryPublic(this.cur!, true),
          entries: this.open().map((e) => this.entryPublic(e, true)),
          n: this.mode === 'live' ? this.ti + 1 : this.gi + 1,
          total: this.mode === 'live' ? this.liveGroups.length : this.entries.length,
        };
      case 'lineup':
        return {
          ...base,
          drawing: { label: this.lineupCur.label, pad: this.lineupCur.pad, artist: this.lineupCur.artist },
          n: this.li + 1,
          total: this.entries.length,
          options: this.optionsFor(this.lineupCur).map((p) => p.text),
          decoys: this.lineupCur.options ? this.lineupCur.options.length - 1 : this.lineupOptions.length - this.entries.length,
          done: [...this.matches].filter(([, m]) => m[this.lineupCur.label]).map(([g]) => g),
        };
      case 'board':
        return {
          ...base,
          drawings: this.entries.map((e) => ({ label: e.label, pad: e.pad, artist: e.artist })),
          options: this.lineupOptions.map((p) => p.text),
          decoys: this.lineupOptions.length - this.entries.length,
          done: [...this.boardLocked],
          placed: Object.fromEntries([...this.matches].map(([g, m]) => [g, Object.keys(m).length])),
        };
      case 'lineupReveal':
        return { ...base, each: showEach(this.entries.length), drawings: this.entries.map((e) => this.entryPublic(e, true)), decoys: this.sets ? [] : this.lineupOptions.filter((p) => !this.entries.some((e) => e.prompt.key === p.key)).map((p) => p.text) };
      case 'livePick':
        return { ...base, artist: this.liveArtist, artists: this.group, picked: [...this.picked.keys()], n: this.ti + 1, total: this.liveGroups.length };
      case 'liveDraw':
      case 'liveGuess': {
        const e = this.cur!;
        return {
          ...base,
          entry: this.entryPublic(e, false),
          entries: this.entries.map((x) => ({ ...this.entryPublic(x, false), ink: Math.round(this.ctx.pads.inkLeftFraction(x.pad) * 100), done: this.liveDone.has(x.artist) })),
          n: this.ti + 1,
          total: this.liveGroups.length,
          inkLeft: Math.round(this.ctx.pads.inkLeftFraction(e.pad) * 100),
        };
      }
      case 'scores':
        return { ...base, deltas: this.deltas };
    }
    return base;
  }

  playerView(id: string) {
    const base = { phase: this.phase, mode: this.mode };
    const e = this.cur;
    switch (this.phase) {
      case 'pick':
        return { ...base, offers: this.offerView(id), picked: this.picked.get(id)?.text ?? null };
      case 'draw':
        return { ...base, ...this.drawView(id), done: this.drawDone.has(id) };
      case 'guess':
      case 'liveDraw':
      case 'liveGuess': {
        if (!e) return base;
        if (this.mode === 'live') return this.livePlayerView(id, base);
        if (id === e.artist) {
          const drawing = { prompt: e.prompt.text };
          return {
            ...base,
            artist: true,
            ...drawing,
            correct: [...e.correct.keys()],
            wrong: [...e.guesses].filter(([g]) => !e.correct.has(g)).flatMap(([g, list]) => list.map((text) => ({ player: g, text }))).slice(-24),
          };
        }
        const mine = e.guesses.get(id) ?? [];
        return {
          ...base,
          artist: false,
          artistId: e.artist,
          value: e.prompt.value,
          correct: e.correct.has(id),
          approved: e.approved.has(id),
          points: e.correct.get(id) ?? 0,
          wrong: mine,
          triesLeft: null,
          canGuess: e.eligible.includes(id),
        };
      }
      case 'reveal': {
        if (!e) return base;
        const open = this.open();
        const own = open.find((x) => x.artist === id);
        if (own) return { ...base, prompt: own.prompt.text, artist: true, points: own.artistPts, got: false };
        return { ...base, prompt: open.map((x) => x.prompt.text).join(' & '), artist: false, points: open.reduce((a, x) => a + (x.correct.get(id) ?? 0), 0), got: open.some((x) => x.correct.has(id)), gotAll: open.every((x) => x.correct.has(id)) };
      }
      case 'board': {
        const m = this.matches.get(id) ?? {};
        return {
          ...base,
          drawings: this.entries.map((x) => ({ label: x.label, pad: x.pad, mine: x.artist === id })),
          options: this.lineupOptions.map((p) => ({ value: p.key, label: p.text })),
          assigned: m,
          locked: this.boardLocked.has(id),
        };
      }
      case 'lineup': {
        const e = this.lineupCur;
        const picked = this.matches.get(id)?.[e.label];
        return {
          ...base,
          label: e.label,
          n: this.li + 1,
          total: this.entries.length,
          artist: e.artist,
          mine: e.artist === id,
          options: this.optionsFor(e).map((p) => ({ value: p.key, label: p.text })),
          picked: picked ? this.optionsFor(e).find((p) => p.key === picked)?.text : null,
        };
      }
      case 'livePick':
        if (this.group.includes(id)) return { ...base, offers: this.offerView(id), picked: this.picked.get(id)?.text ?? null, partner: this.group.find((a) => a !== id) ?? null };
        return { ...base, waitingFor: this.liveArtist, waitingForAll: this.group };
    }
    return base;
  }

  private livePlayerView(id: string, base: Record<string, unknown>) {
    const own = this.entries.find((x) => x.artist === id);
    if (own) {
      const drawing = this.phase === 'liveDraw' && !this.liveDone.has(id) ? this.drawView(id) : { prompt: own.prompt.text };
      return {
        ...base,
        artist: true,
        ...drawing,
        done: this.liveDone.has(id),
        correct: [...own.correct.keys()],
        wrong: [...own.guesses].filter(([g]) => !own.correct.has(g)).flatMap(([g, list]) => list.map((text) => ({ player: g, text }))).slice(-24),
      };
    }
    const wrong = [...new Set(this.entries.flatMap((x) => x.guesses.get(id) ?? []))];
    const most = Math.max(0, ...this.entries.filter((x) => !x.correct.has(id)).map((x) => x.guesses.get(id)?.length ?? 0));
    return {
      ...base,
      artist: false,
      artistId: this.entries[0].artist,
      pad: this.entries[0].pad,
      pads: this.entries.map((x) => ({ pad: x.pad, artistId: x.artist, label: x.label, value: x.prompt.value, correct: x.correct.has(id), approved: x.approved.has(id), points: x.correct.get(id) ?? 0 })),
      value: this.entries[0].prompt.value,
      correct: this.entries.every((x) => x.correct.has(id)),
      approved: this.entries.some((x) => x.approved.has(id)),
      points: this.entries.reduce((a, x) => a + (x.correct.get(id) ?? 0), 0),
      wrong,
      triesLeft: LIVE_MAX_GUESSES - most,
      canGuess: true,
    };
  }

  private offerView(id: string) {
    return (this.offers.get(id) ?? []).map((p, tier) => ({ tier, text: p.text, value: p.value }));
  }

  private drawView(id: string) {
    const p = this.picked.get(id);
    return { pad: this.pads.get(id), prompt: p?.text, value: p?.value, inkMax: this.tank(id), colorCost: !!this.ctx.settings.colorCost, colors: !!this.ctx.settings.colors, twist: this.twist };
  }

  // ---------- bots ----------
  botAct(id: string) {
    const r = this.ctx.rng;
    const e = this.cur;
    if ((this.phase === 'pick' && !this.picked.has(id)) || (this.phase === 'livePick' && this.group.includes(id) && !this.picked.has(id))) return this.action(id, 'pick', { tier: r.int(3) });
    const drawing = (this.phase === 'draw' && !this.drawDone.has(id)) || (this.phase === 'liveDraw' && this.group.includes(id) && !this.liveDone.has(id));
    if (drawing) {
      const s = nextBotStrokes(this.pads.get(id), this.picked.get(id)?.text, r);
      if (!s) return this.action(id, 'done', {});
      try {
        for (const x of s) this.ctx.pads.stroke(id, this.pads.get(id), x);
      } catch {
        return this.action(id, 'done', {});
      }
      return;
    }
    const target = ['guess', 'liveDraw', 'liveGuess'].includes(this.phase) && !this.open().some((x) => x.artist === id) ? this.open().find((x) => !this.finished(x, id) && (this.mode === 'live' || x.eligible.includes(id))) : undefined;
    if (target) {
      if ((target.guesses.get(id)?.length ?? 0) >= (this.mode === 'live' ? 4 : 3)) return;
      // Dumb bots throw out the odd random guess. Smart ones get warmer with each try, like someone squinting harder.
      const tries = target.guesses.get(id)?.length ?? 0;
      if (botDumb(this.ctx.global) && r.chance(0.6)) return;
      const knows = botGood(this.ctx.global, r, 0.45 + 0.35 * tries);
      const text = knows ? (r.chance(0.5) ? target.prompt.text : `a ${target.prompt.text}`) : r.pick(PROMPTS).text;
      try {
        return this.guess(id, text);
      } catch (err) {
        if (!(err instanceof GameError)) throw err;
        return;
      }
    }
    if (e && this.phase === 'guess' && id === e.artist && e.guesses.size && r.chance(0.1)) {
      const g = [...e.guesses.keys()].find((k) => !e.correct.has(k));
      if (g) return this.approve(id, g);
    }
    if (this.phase === 'board' && !this.boardLocked.has(id)) {
      const m = this.matches.get(id) ?? {};
      const todo = this.entries.find((x) => x.artist !== id && !m[x.label]);
      if (!todo) return this.action(id, 'lock', {});
      const free = this.lineupOptions.filter((p) => !Object.values(m).includes(p.key));
      const key = botGood(this.ctx.global, r, 1.1) && free.some((p) => p.key === todo.prompt.key) ? todo.prompt.key : r.pick(free).key;
      return this.action(id, 'match', { label: todo.label, key });
    }
    const lc = this.phase === 'lineup' ? this.lineupCur : null;
    if (lc && lc.artist !== id && !this.matches.get(id)?.[lc.label]) {
      const key = botGood(this.ctx.global, r, 1.1) ? lc.prompt.key : r.pick(this.optionsFor(lc)).key;
      return this.action(id, 'match', { key });
    }
  }

  debug() {
    return {
      phase: this.phase,
      mode: this.mode,
      round: `${this.round}/${this.rounds}`,
      picked: Object.fromEntries([...this.picked].map(([k, p]) => [this.ctx.name(k), p.text])),
      entries: this.entries.map((e) => ({ artist: this.ctx.name(e.artist), prompt: e.prompt.text, correct: e.correct.size, eligible: e.eligible.length, inkLeft: e.inkLeft })),
    };
  }
}

export const barelydrawn: GameModule = { id: 'barelydrawn', create: (ctx) => new BarelyDrawn(ctx) };
