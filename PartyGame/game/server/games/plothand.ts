// Plotpourri — write ridiculous stories with the word cards you were dealt.
//
// Each writing round:
//  1. Everyone is dealt 10 content-word cards and names one plot card (a custom word) they can use a limited number of times (setting).
//     Function words ("the", "was", "with"…), punctuation and inflections ("ran", "raccoons") are free.
//  2. Writing. A turn adds up to `turnCards` (2) content words (hand cards, which are spent, or the custom word)
//     plus any free words. Waiting players earn more cards from 3–10 second minigames.
//     - Team stories (6+ players only): always at least 3 teams of 2–4 that share a prompt and a writing
//       clock; teammates alternate turns. A turn passes on after idleSkip seconds (default 30); the stalled
//       player keeps their draft and can add it on their next turn. Story length: short 6 / medium 10 /
//       long 15 minutes (long is always a single round).
//       With fewer than 6 players, "teams" falls back to pass-along, so a vote always has 2+ other stories.
//     - Pass-along stories (the alt mode, used for 3–5 players): one story per player; everyone writes at once, then the
//       stories rotate. You only see the previous sentence and the one in progress.
//     - Secret owners (experimental): pass-along, but every other turn you write the story you secretly own.
//  3. Stories are read aloud, then voted on.
//     - Teams: pick your favorite of the OTHER teams' stories. Team score = WORD_PTS × content words × votes /
//       eligible voters, given to every member. Content words = hand cards + plot card uses (one per turn);
//       free words do not count. So a long story with one vote can beat a ten-word joke with five. If only two stories survive (a team wrote nothing or left), players rate
//       the other story 1–5 stars instead (WORD_PTS × content words × average / 5), since "pick the other one" would be meaningless.
//     - Pass-along: vote for a favorite story (an honorary award) and up to two funniest sentences you
//       did not write alone. The top sentences (up to 5, fewer for short games) pay 300 to each contributor.
//     - Owners: as pass-along, plus the owner gets 1000 × story votes / eligible voters.
import { plotTour, stepSeconds, type TourStep } from '../../shared/plothand-tour';
import { adultOk, adultOnly, type Rating } from '../../shared/types';
import type { Rng } from '../../shared/rng';
import { checkTurn, cardPool, joinText, looksLikeWord, isFree, blockedWord, wordCount, type Card, type HandCard, type Pos } from '../../shared/plothand-words';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import { GRACE_MS } from '../framework/scheduler';
import { BaseGame, GameError, assignTeams, clampInt, teamSizes, type GameContext, type GameModule } from '../framework/game';
import { botGood, botSkill, botWeighted } from '../framework/bots';
import { PROMPTS_FAMILY, PROMPTS_MATURE } from './plothand-content';
let POS_MAP: Map<string, Pos> | null = null;
function posOfWord(w: string): Pos | undefined {
  if (!POS_MAP) { POS_MAP = new Map(); for (const c of cardPool(true)) if (!POS_MAP.has(c.word)) POS_MAP.set(c.word, c.pos); }
  return POS_MAP.get(w);
}
import { MINI_KINDS, MINI_LABEL, PICK_KINDS, makePuzzle, type MiniKind, type Puzzle } from './plothand-minigames';

const HAND_SIZE = 10;
const OFFERS = 4;
const CUSTOM_TIME = 45;
const VOTE_TIME = 60;
const RESULTS_TIME = 14;
const RANDOM_COOLDOWN = 40;
const SENTENCE_PRIZE = 300;
/** Team mode: points per content word at a 100% vote share. */
export const WORD_PTS = 40;

/** Team-mode story length in minutes. Long is a single round. */
export const TEAM_LENGTH: Record<string, number> = { short: 8, medium: 13, long: 18 };

/** Pass-along turn length in seconds. The spec suggested 5/10/15 s, which is too short to type a phrase on a phone. */
// Raised a few times, last to 30/50/70 after the Dec 27 playtest wanted longer rounds.
export const TURN_SECONDS: Record<string, number> = { fast: 30, normal: 50, slow: 70 };
// Raised 10/14/16 -> 12/18/22: a 3-player, 2-story game ended near 20 words a story.
export const TURNS: Record<string, number> = { fast: 12, normal: 18, slow: 22 };
const FIRST_TURN_BONUS = 15;
/** Team turns: the writer's phone ticks when this many seconds are left. */
const TURN_WARNING = 10;
/** Team stories need at least this many teams (so voting is a real choice) and so this many players. */
const MIN_TEAMS = 3;
const MIN_TEAM_PLAYERS = 6;

type Mode = 'teams' | 'rotate' | 'owners';

interface Line {
  by: string;
  /** Exactly what was appended to the story (including the joining space). */
  chunk: string;
  /** The first content word this turn used (a hand card or the plot word). */
  word?: string;
  kind?: 'card' | 'plot';
  /** Every content word this turn used (turns may hold up to turnCards). */
  words?: { w: string; kind: 'card' | 'plot' }[];
}
/** Content words of a line (older lines only carried one). */
function lineWords(l: Line): { w: string; kind: 'card' | 'plot' }[] {
  return l.words ?? (l.word ? [{ w: l.word, kind: l.kind ?? 'card' }] : []);
}
interface Story {
  id: string;
  title: string;
  text: string;
  lines: Line[];
  team?: string[];
  owner?: string;
  /** Team mode: whose turn it is, and since when. */
  turn?: string;
  turnToken?: number;
  /** Session time (ms) when this turn passes on by itself, and how long it lasts. */
  turnEnds?: number;
  turnMs?: number;
}
interface Offer {
  slot: number;
  word: string;
  pos: Pos;
  kind: MiniKind;
}
interface PState {
  hand: HandCard[];
  custom: string | null;
  /** Plot card uses left this round; null = unlimited. */
  customLeft: number | null;
  offers: Offer[];
  puzzle: { p: Puzzle; offer: Offer; started: number } | null;
  /** After a math/memory win: pick one of these words. */
  choice: HandCard[] | null;
  randomAt: number;
  feedback: { ok: boolean; text: string; n: number } | null;
  earned: number;
  solved: number;
  words: number;
  cardsPlayed: number;
}
interface Sentence {
  id: string;
  story: string;
  text: string;
  by: string[];
}
interface Ballot {
  /** Every story they liked: as many as they want. */
  stories?: string[];
  stars?: number;
  sentences?: string[];
}

export function sentencesOf(story: Story): Sentence[] {
  const out: Sentence[] = [];
  let cur = '';
  let by = new Set<string>();
  const close = () => {
    const t = cur.trim();
    if (wordCount(t) > 0) out.push({ id: `${story.id}.${out.length}`, story: story.id, text: t, by: [...by] });
    cur = '';
    by = new Set();
  };
  for (const l of story.lines) {
    const parts = l.chunk.split(/(?<=[.!?]["')\]]?)(?=\s|$)/);
    parts.forEach((p, i) => {
      cur += p;
      if (/\S/.test(p)) by.add(l.by);
      if (i < parts.length - 1 || /[.!?]["')\]]?\s*$/.test(p)) close();
    });
  }
  close();
  return out;
}

/** The plot card if it still has uses left this round. */
function plotWord(s: PState): string | null {
  return s.custom && (s.customLeft == null || s.customLeft > 0) ? s.custom : null;
}

export class PlotHand extends BaseGame {
  mode: Mode;
  /** Free play: pass-along stories, read aloud, no vote and no points. Forced for 2 players. */
  free = false;
  rounds: number;
  round = 0;
  pace: string;
  /** Team mode story length key (short / medium / long). */
  length: string;
  /** Plot card uses per round; 0 = unlimited. */
  plotUses: number;
  /** Max content cards per turn. */
  turnCards: number;
  pool: Card[];
  ps = new Map<string, PState>();
  stories: Story[] = [];
  prompt = '';
  usedPrompts = new Set<string>();
  // pass-along
  turn = 0;
  turns = 0;
  submitted = new Set<string>();
  ownerIdx: number[] = [];
  /** Seats at round start (pass-along maths uses this, not the live player count). */
  seats = 0;
  /** Pass-along: authors who chose to read their own story aloud (default is the TV voice). */
  readSelf = new Set<string>();
  /** After each read: the per-word tally the screen animates. */
  tally: { words: { w: string; by: string; pts: number; kind: 'card' | 'plot' | 'free' }[]; total: number } | null = null;
  // reading / voting
  readIdx = 0;
  ballots = new Map<string, Ballot>();
  sentences: Sentence[] = [];
  lastResult: any = null;
  /** Per-player counters at the start of the current story, for the phone's end-of-story stats. */
  roundStart: Record<string, { words: number; cards: number; solved: number; earned: number }> = {};
  bestsellers = new Set<string>();
  history: { round: number; best: { title: string; text: string; by: string[] } | null }[] = [];
  feedbackSeq = 0;
  token = 0;
  deltas: Record<string, number> = {};
  storyVotes = new Map<string, number>();

  constructor(ctx: GameContext) {
    super(ctx);
    const n = ctx.ids().length;
    const m = ctx.settings.mode ?? 'auto';
    // Teams need 3+ teams of 2+, so 6 players at least; smaller groups play pass-along instead.
    this.mode = m === 'teams' || m === 'auto' || !m ? (n >= MIN_TEAM_PLAYERS ? 'teams' : 'rotate') : m === 'owners' ? 'owners' : 'rotate';
    // Competitive modes need 3+ so a vote is never just two people judging each other; 2 players always play free.
    if (m === 'free' || n < 3) {
      this.mode = 'rotate';
      this.free = true;
    }
    // One full story per game by default: a story should run 40+ words, and splitting one sitting into two short
    // stories made each feel thin. Hosts can still ask for 2-3.
    this.rounds = clampInt(ctx.settings.rounds, 1, 3) ?? 1;
    this.turnCards = clampInt(ctx.settings.turnCards, 1, 3) ?? 2;
    this.pace = ['fast', 'normal', 'slow'].includes(ctx.settings.pace) ? ctx.settings.pace : 'normal';
    this.length = ctx.settings.length in TEAM_LENGTH ? ctx.settings.length : 'medium';
    if (this.mode === 'teams' && this.length === 'long') this.rounds = 1;
    const uses = Number(ctx.settings.plotUses ?? 5);
    this.plotUses = Number.isFinite(uses) && uses > 0 ? Math.floor(uses) : 0;
    this.pool = cardPool(adultOk(ctx.global.rating));
    this.tour = plotTour({ mode: this.mode, free: this.free, plotUses: this.plotUses, turnCards: this.turnCards, turnSecs: Math.round(this.idleSecs() * (ctx.global.timerScale || 1)) });
    this.go('intro', this.tourLimit(0), () => this.startRound(), { fixed: true });
    // The narrator reads each step as the TV lights it up. (Skipped rules have already moved on by the time this runs.)
    const seq = this.phaseSeq;
    queueMicrotask(() => {
      if (this.phaseSeq === seq) this.tourStep(0, seq);
    });
  }

  private tour: TourStep[] = [];
  private step = 0;
  /** The most the tour can still take from step k on. */
  private tourLimit = (k: number) => this.tour.slice(k).reduce((a, s, i) => a + BaseGame.sayLimit(stepSeconds(s), k + i === 0), 1);
  private tourStep(k: number, seq: number) {
    if (this.phaseSeq !== seq) return;
    if (k >= this.tour.length) return this.startRound();
    this.step = k;
    if (k) this.ctx.retime?.(this.tourLimit(k) * (this.ctx.global.timerScale || 1));
    this.sayThen(k ? this.tour[k].text : `Welcome to Plotpourri. ${this.tour[k].text}`, stepSeconds(this.tour[k]) * 0.85 * (this.ctx.global.timerScale || 1), k === 0, () => this.tourStep(k + 1, seq));
    this.ctx.update();
  }

  private rng(): Rng {
    return this.ctx.rng;
  }
  private st(id: string): PState {
    let s = this.ps.get(id);
    if (!s) {
      s = { hand: [], custom: null, customLeft: null, offers: [], puzzle: null, choice: null, randomAt: 0, feedback: null, earned: 0, solved: 0, words: 0, cardsPlayed: 0 };
      this.ps.set(id, s);
    }
    return s;
  }
  private award(id: string, pts: number) {
    if (!pts || this.free) return;
    this.ctx.addScore(id, pts);
    this.deltas[id] = (this.deltas[id] ?? 0) + pts;
  }

  // ---------- cards ----------
  /** A balanced hand: about 4 nouns, 3 verbs, 2 adjectives and 1 adverb, no duplicates. */
  deal(): HandCard[] {
    const r = this.rng();
    const want: [Pos, number][] = [
      ['n', 4],
      ['v', 3],
      ['a', 2],
      ['r', 1],
    ];
    const hand: HandCard[] = [];
    for (const [pos, k] of want) for (const c of r.sample(this.pool.filter((c) => c.pos === pos), k)) hand.push({ word: c.word, pos: c.pos });
    while (hand.length < HAND_SIZE) hand.push(this.randomCard(hand));
    return r.shuffle(hand);
  }
  randomCard(avoid: HandCard[] = []): HandCard {
    const r = this.rng();
    for (let i = 0; i < 20; i++) {
      const c = r.pick(this.pool);
      if (!avoid.some((h) => h.word === c.word)) return { word: c.word, pos: c.pos };
    }
    const c = r.pick(this.pool);
    return { word: c.word, pos: c.pos };
  }
  private newOffer(id: string, slot: number): Offer {
    const s = this.st(id);
    const usedKinds = new Set(s.offers.filter((o) => o.slot !== slot).map((o) => o.kind));
    const kinds = MINI_KINDS.filter((k) => !usedKinds.has(k));
    const card = this.randomCard([...s.hand, ...s.offers]);
    return { slot, word: card.word, pos: card.pos, kind: this.rng().pick(kinds.length ? kinds : MINI_KINDS) };
  }

  // ---------- rounds ----------
  /** End-of-story numbers for one phone (Jackbox-style personal recap). */
  roundStats(id: string) {
    const s = this.st(id);
    const z = this.roundStart[id] ?? { words: 0, cards: 0, solved: 0, earned: 0 };
    const r = this.lastResult ?? {};
    const team = (r.teams ?? []).find((t: any) => t.team?.includes(id));
    const owned = (r.owners ?? []).find((o: any) => o.owner === id);
    const lines = this.readable().flatMap((st) => st.lines.filter((l) => l.by === id));
    const longest = lines.map((l) => l.chunk.trim()).sort((a, b) => b.length - a.length)[0] ?? null;
    const scores = this.ctx.ids().map((p) => this.ctx.scores.get(p) ?? 0).sort((a, b) => b - a);
    return {
      words: s.words - z.words,
      cards: s.cardsPlayed - z.cards,
      solved: s.solved - z.solved,
      earned: s.earned - z.earned,
      turns: lines.length,
      longest,
      pts: this.deltas[id] ?? 0,
      rank: scores.indexOf(this.ctx.scores.get(id) ?? 0) + 1,
      of: scores.length,
      team: team ? { kind: r.kind, words: team.words, votes: team.votes, eligible: team.eligible, stars: team.stars, pts: team.pts } : owned ? { votes: owned.votes, pts: owned.pts } : null,
      sentences: (r.sentences ?? []).filter((x: any) => x.by?.includes(id)).map((x: any) => x.text),
      title: team ? this.readable().find((st) => st.id === team.id)?.title ?? null : owned?.title ?? null,
    };
  }

  startRound() {
    this.round++;
    this.deltas = {};
    this.ballots.clear();
    this.storyVotes.clear();
    const ids = this.ctx.ids();
    for (const id of ids) {
      const s = this.st(id);
      this.roundStart[id] = { words: s.words, cards: s.cardsPlayed, solved: s.solved, earned: s.earned };
      s.hand = this.deal();
      s.custom = null;
      s.customLeft = this.plotUses || null;
      s.feedback = null;
      // Minigames never carry between stories.
      s.puzzle = null;
      s.choice = null;
      s.offers = [];
      for (let k = 0; k < OFFERS; k++) s.offers.push(this.newOffer(id, k));
    }
    this.seats = ids.length;
    // Pass-along: half as many stories as players (rounded up), so everyone gets every other turn off to win words.
    const nStories = this.mode === 'teams' ? 1 : this.mode === 'rotate' ? Math.ceil(ids.length / 2) : ids.length;
    const prompts = this.pickPrompts(nStories);
    if (this.mode === 'teams') {
      this.prompt = prompts[0];
      // At least 3 teams so everyone has 2+ other stories to choose between: 6 → 2/2/2, 8 → 3/3/2, 12 → 4/4/4.
      const sizes = teamSizes(ids.length, 2, 4, Math.max(MIN_TEAMS, Math.ceil(ids.length / 4)));
      const teams = assignTeams(ids, sizes, this.rng(), this.ctx.teamHistory, this.ctx.forcedTeams);
      this.stories = teams.map((team, i) => ({ id: `t${i}`, title: this.prompt, text: '', lines: [], team, turn: team[(this.round - 1) % team.length] }));
    } else {
      this.prompt = '';
      const order = this.rng().shuffle(ids.map((_, i) => i));
      this.ownerIdx = order;
      this.stories = prompts.map((title, i) => ({ id: `s${i}`, title, text: '', lines: [], owner: this.mode === 'owners' ? ids[order[i]] : undefined }));
    }
    this.ctx.narrate(this.mode === 'teams' ? `Round ${this.round}. Your story: ${this.prompt}. Pick your plot card.` : `Round ${this.round}. Pick your plot card.`);
    this.go('custom', CUSTOM_TIME, () => this.startWrite());
  }

  private pickPrompts(k: number): string[] {
    const r = this.rng();
    const rating = this.ctx.global.rating;
    // 18+ only rooms write only 18+ stories while there are enough of them for this round.
    const all = adultOnly(rating) && PROMPTS_MATURE.length >= k * 2 ? [...PROMPTS_MATURE] : [...PROMPTS_FAMILY, ...(adultOk(rating) ? PROMPTS_MATURE : [])];
    const used = this.ctx.used('plothand');
    let fresh = all.filter((p) => !used.has(p) && !this.usedPrompts.has(p));
    if (fresh.length < k) {
      // This group has written them all: start over.
      for (const p of all) used.delete(p);
      fresh = all.filter((p) => !this.usedPrompts.has(p));
    }
    if (fresh.length < k) fresh = all;
    const out = r.sample(fresh, k);
    for (const p of out) {
      used.add(p);
      this.usedPrompts.add(p);
    }
    return out;
  }

  startWrite() {
    if (this.mode === 'teams') {
      for (const s of this.stories) this.startTeamTurn(s, s.turn!, FIRST_TURN_BONUS);
      this.ctx.narrate(`Start writing! Up to ${this.cardCount()} a turn, and as many small words as you like.`, false, 'start');
      this.go('write', TEAM_LENGTH[this.length] * 60, () => this.endWrite(), { label: 'Writing' });
    } else {
      this.turn = 0;
      this.turns = TURNS[this.pace];
      this.ctx.narrate(`Start writing! Add up to ${this.cardCount()} to the story in front of you, and as many small words as you like.`, false, 'start');
      this.startTurn();
    }
  }

  // Team turns
  private cardCount() {
    return this.turnCards === 1 ? 'one card' : `${this.turnCards === 2 ? 'two' : this.turnCards} cards`;
  }
  /** Seconds before a team turn passes on by itself. 0 = never. */
  private idleSecs() {
    return Number(this.ctx.settings.idleSkip ?? 45) || 0;
  }
  private now() {
    return this.ctx.now?.() ?? Date.now();
  }
  private startTeamTurn(s: Story, who: string, extra = 0) {
    s.turn = who;
    const token = (s.turnToken = ++this.token), idle = this.idleSecs();
    s.turnEnds = s.turnMs = undefined;
    if (!idle) return;
    const mine = () => this.phase === 'write' && s.turnToken === token;
    s.turnMs = (idle + extra) * 1000 * this.ctx.global.timerScale;
    s.turnEnds = this.now() + s.turnMs;
    this.ctx.after(s.turnMs + GRACE_MS, () => mine() && this.nextTeamTurn(s, true));
    if (s.turnMs > TURN_WARNING * 1500) this.ctx.after(s.turnMs - TURN_WARNING * 1000, () => mine() && this.ctx.sfx('tock', s.turn));
  }
  /** Who writes after `s.turn`: the next teammate who is still here. */
  private nextWriter(s: Story): string {
    const team = s.team!, active = new Set(this.ctx.activeIds()), i = team.indexOf(s.turn!);
    for (let k = 1; k <= team.length; k++) {
      const cand = team[(i + k) % team.length];
      if (active.has(cand)) return cand;
    }
    return s.turn!;
  }
  /** For the countdowns: when the turn ends by the clock on the wall, which is what screens go by. */
  private turnClock(s: Story) {
    return s.turnEnds === undefined ? {} : { turnEnds: Math.round(s.turnEnds - this.now() + Date.now()), turnMs: s.turnMs };
  }
  private nextTeamTurn(s: Story, idle = false) {
    const next = this.nextWriter(s);
    if (idle) this.ctx.sfx('tick', s.turn);
    this.startTeamTurn(s, next);
    this.ctx.sfx('pop', next);
    this.ctx.update();
  }

  // Pass-along turns
  /** Which story player `p` (seat index) writes on turn `t`. */
  storyFor(p: number, t = this.turn): number {
    if (this.mode === 'rotate') {
      // k = ceil(n/2) stories; on turn t story j is written by seat (2j + t) % n. Everyone else is off this turn.
      const n = this.seats;
      if (p < 0 || p >= n) return -1;
      const d = (((p - t) % n) + n) % n;
      return d % 2 === 0 && d / 2 < this.stories.length ? d / 2 : -1;
    }
    const n = this.stories.length;
    if (this.mode === 'owners') {
      const owned = this.ownerIdx.indexOf(p);
      if (t % 2 === 0) return owned;
      const k = (((t - 1) / 2) % (n - 1)) + 1;
      return this.ownerIdx.indexOf((p + k) % n);
    }
    return (p + t) % n;
  }
  /** Players who write this turn (pass-along) and are still here. */
  writers(): string[] {
    const active = new Set(this.ctx.activeIds());
    return this.ctx.ids().filter((id, p) => active.has(id) && this.storyFor(p) >= 0);
  }
  private writersIn() {
    const w = this.writers();
    return w.length > 0 && w.every((id) => this.submitted.has(id));
  }
  private startTurn() {
    this.submitted.clear();
    const secs = TURN_SECONDS[this.pace] + (this.turn < 3 ? FIRST_TURN_BONUS : 0);
    this.go('write', secs, () => this.endTurn(), { label: `Turn ${this.turn + 1}` });
  }
  private endTurn() {
    this.turn++;
    if (this.turn >= this.turns) return this.endWrite();
    this.ctx.sfx('whoosh');
    this.startTurn();
  }

  endWrite() {
    for (const s of this.stories) s.turnToken = -1;
    this.ctx.playtest?.record('writing-round', {
      round: this.round, mode: this.mode,
      stories: this.stories.map(s => ({ words: wordCount(s.text), turns: s.lines.length, sentences: sentencesOf(s).length })),
    });
    this.readIdx = 0;
    this.ctx.sfx('reveal');
    this.startRead();
  }

  /** A name voters can tell apart: the title, or (when stories share a prompt) the team or the opening words. */
  private label(s: Story): string {
    if (this.stories.filter((x) => x.title === s.title).length < 2) return s.title;
    if (s.team?.length) return s.team.map((id) => this.ctx.name(id)).join(' & ');
    const words = s.text.trim().split(/\s+/).filter(Boolean);
    return words.length ? words.slice(0, 7).join(' ') + (words.length > 7 ? '…' : '') : s.title;
  }

  private readable() {
    return this.stories.filter((s) => s.lines.length > 0);
  }
  /**
   * Who reads a story aloud: the owner (owners mode), else the first team member / first contributor,
   * but only if that person chose "I'll read it" on their phone. Otherwise the TV reads it (TTS).
   */
  private readerOf(s: Story): string | null {
    const cand = s.owner ?? s.team?.[0] ?? s.lines[0]?.by;
    return cand && this.readSelf.has(cand) && this.ctx.activeIds().includes(cand) ? cand : null;
  }
  private startRead() {
    const list = this.readable();
    if (this.readIdx >= list.length) return this.startVote();
    const s = list[this.readIdx];
    const words = wordCount(s.text);
    const reader = this.readerOf(s);
    this.tally = null;
    if (reader) this.ctx.narrate(`${this.ctx.name(reader)}, read “${s.title}” out loud!`);
    else this.ctx.narrate(`${s.title}. ${s.text}`, true);
    // Human readers get a bit more time and can tap Done (advance) when finished.
    const secs = Math.max(8, Math.min(90, 5 + words * (reader ? 0.55 : 0.42)));
    this.go('read', secs, () => this.startScore(), { fixed: !reader });
  }
  /** A short celebratory per-word tally after each story is read (display only; votes decide points). */
  private startScore() {
    const list = this.readable();
    const s = list[this.readIdx];
    if (!s) return this.nextRead();
    // Every content word is worth the same: the plot card is already reusable, so doubling it over-rewarded it.
    const words = s.lines.flatMap((l) => lineWords(l).map((x) => ({ w: x.w, by: l.by, kind: x.kind, pts: WORD_PTS })));
    if (!words.length) return this.nextRead();
    this.tally = { words, total: words.reduce((a, b) => a + b.pts, 0) };
    this.ctx.sfx('drum');
    this.go('score', Math.min(12, 3 + words.length * 0.7), () => this.nextRead(), { fixed: true });
  }
  private nextRead() {
    this.readIdx++;
    this.startRead();
  }

  // ---------- voting ----------
  private voteKind(): 'pick' | 'stars' | 'sentences' {
    if (this.mode !== 'teams') return 'sentences';
    return this.readable().length === 2 ? 'stars' : 'pick';
  }
  private ownStories(id: string): string[] {
    if (this.mode === 'teams') return this.stories.filter((s) => s.team!.includes(id)).map((s) => s.id);
    if (this.mode === 'owners') return this.stories.filter((s) => s.owner === id).map((s) => s.id);
    return [];
  }
  private startVote() {
    const list = this.readable();
    this.sentences = this.mode === 'teams' ? [] : list.flatMap((s) => sentencesOf(s));
    if (!list.length) {
      this.lastResult = { empty: true };
      return this.go('results', RESULTS_TIME, () => this.afterResults());
    }
    if (this.free) {
      // Free play: skip the vote, just show the stories again.
      this.lastResult = { free: true, stories: list.map((s) => ({ id: s.id, title: s.title, text: s.text, by: [...new Set(s.lines.map((l) => l.by))] })) };
      const longest = list.slice().sort((a, b) => wordCount(b.text) - wordCount(a.text))[0];
      this.history.push({ round: this.round, best: { title: longest.title, text: longest.text, by: [...new Set(longest.lines.map((l) => l.by))] } });
      this.ctx.sfx('drum');
      return this.go('results', RESULTS_TIME, () => this.afterResults());
    }
    this.ctx.narrate(this.voteKind() === 'stars' ? "Rate the other team's story." : this.mode === 'teams' ? "Vote for every story you liked, as long as it isn't yours!" : this.voteKind() === 'sentences' ? 'Vote for every story you liked, and up to three of the funniest lines.' : 'Vote for every one you liked!', false, 'vote');
    this.go('vote', this.scaled(VOTE_TIME, 4), () => this.endVote());
  }

  private endVote() {
    const list = this.readable();
    const ids = this.ctx.ids();
    const kind = this.voteKind();
    const result: any = { kind };
    const counts = new Map<string, number>();
    for (const b of this.ballots.values()) for (const s of b.stories ?? []) counts.set(s, (counts.get(s) ?? 0) + 1);
    this.storyVotes = counts;
    if (this.mode === 'teams') {
      result.teams = list.map((s) => {
        const eligible = ids.filter((id) => !s.team!.includes(id)).length;
        // Content words played (hand cards + plot card uses); free words are not counted.
        const words = s.lines.reduce((a, l) => a + lineWords(l).length, 0);
        let pts = 0,
          votes = 0,
          stars = 0;
        if (kind === 'pick') {
          votes = counts.get(s.id) ?? 0;
          pts = eligible ? Math.round((WORD_PTS * words * votes) / eligible) : 0;
        } else {
          const rs = [...this.ballots.entries()].filter(([id, b]) => !s.team!.includes(id) && b.stars).map(([, b]) => b.stars!);
          // Players who did not rate count as a neutral 3 stars so a missing vote cannot sink a team.
          const total = rs.reduce((a, b) => a + b, 0) + (eligible - rs.length) * 3;
          stars = eligible ? total / eligible : 0;
          pts = Math.round((WORD_PTS * words * stars) / 5);
        }
        for (const id of s.team!) this.award(id, pts);
        return { id: s.id, team: s.team, votes, stars: Math.round(stars * 10) / 10, eligible, words, pts };
      });
      const sortedTeams = result.teams.slice().sort((a: any, b: any) => b.pts - a.pts);
      const best = sortedTeams[0];
      const bs = list.find((s) => s.id === best?.id);
      if (bs && best && best.pts > 0 && (kind === 'pick' ? best.votes > 0 && (sortedTeams.length < 2 || best.pts > sortedTeams[1].pts) : best.stars >= ACHIEVEMENT_TARGETS.ph_stars_min)) {
        for (const id of bs.team!) this.bestsellers.add(id);
      }
      this.history.push({ round: this.round, best: bs ? { title: bs.title, text: bs.text, by: bs.team! } : null });
    } else {
      const sv = new Map<string, number>();
      for (const b of this.ballots.values()) for (const x of b.sentences ?? []) sv.set(x, (sv.get(x) ?? 0) + 1);
      const ranked = this.sentences.filter((s) => (sv.get(s.id) ?? 0) > 0).sort((a, b) => sv.get(b.id)! - sv.get(a.id)!);
      const k = Math.min(5, Math.max(1, Math.round(this.sentences.length / 4)));
      const cut = ranked.length > k ? sv.get(ranked[k - 1].id)! : 0;
      const winners = ranked.filter((s, i) => i < k || sv.get(s.id) === cut);
      for (const s of winners) for (const id of s.by) this.award(id, SENTENCE_PRIZE);
      result.sentences = winners.map((s) => ({ text: s.text, votes: sv.get(s.id), by: s.by }));
      if (this.mode === 'owners')
        result.owners = list.map((s) => {
          const eligible = ids.filter((id) => id !== s.owner).length;
          const votes = counts.get(s.id) ?? 0;
          const pts = eligible ? Math.round((1000 * votes) / eligible) : 0;
          this.award(s.owner!, pts);
          return { id: s.id, title: this.label(s), owner: s.owner, votes, pts };
        });
      const fav = list.slice().sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))[0];
      result.favorite = fav && (counts.get(fav.id) ?? 0) > 0 ? { id: fav.id, title: this.label(fav), votes: counts.get(fav.id) } : null;
      if (this.mode === 'owners' && fav?.owner && (counts.get(fav.id) ?? 0) >= 2) this.bestsellers.add(fav.owner);
      if (this.mode === 'rotate' && ranked[0] && (sv.get(ranked[0].id) ?? 0) >= ACHIEVEMENT_TARGETS.ph_line_min_votes) {
        for (const id of ranked[0].by) this.bestsellers.add(id);
      }
      const contributors = fav ? [...new Set(fav.lines.map((l) => l.by))] : [];
      this.history.push({ round: this.round, best: result.favorite ? { title: fav.title, text: fav.text, by: contributors } : null });
    }
    this.lastResult = result;
    this.ctx.sfx('drum');
    this.go('results', RESULTS_TIME, () => this.afterResults());
  }

  private afterResults() {
    if (this.round < this.rounds) return this.startRound();
    this.finishGame();
  }

  private finishGame() {
    const ids = this.ctx.ids();
    const top = (f: (s: PState) => number) => {
      const best = ids.slice().sort((a, b) => f(this.st(b)) - f(this.st(a)))[0];
      return best && f(this.st(best)) > 0 ? best : null;
    };
    const awards = [];
    const puzzler = top((s) => s.solved);
    if (puzzler) awards.push({ title: 'Puzzle Master', playerId: puzzler, detail: `${this.st(puzzler).solved} minigames solved`, icon: '🧩' });
    const wordy = top((s) => s.words);
    if (wordy) awards.push({ title: 'Wordsmith', playerId: wordy, detail: `${this.st(wordy).words} words written`, icon: '✒️' });
    const hoarder = top((s) => s.hand.length);
    if (hoarder && this.st(hoarder).hand.length > 3) awards.push({ title: 'Card Hoarder', playerId: hoarder, detail: `${this.st(hoarder).hand.length} unplayed cards`, icon: '🃏' });
    const T = ACHIEVEMENT_TARGETS;
    const best = this.history.at(-1)?.best;
    const stats = Object.fromEntries(
      ids.map((id) => [
        id,
        [
          { label: 'Words written', value: this.st(id).words },
          { label: 'Cards played', value: this.st(id).cardsPlayed },
          { label: 'Minigames solved', value: this.st(id).solved },
        ],
      ]),
    );
    const achievements = Object.fromEntries(
      ids.map((id) => {
        const list: EarnedAchievement[] = [];
        if (this.bestsellers.has(id)) list.push('ph_author');
        if (this.st(id).solved >= T.ph_puzzler_solved) list.push({ id: 'ph_puzzler', value: this.st(id).solved });
        if (this.st(id).words >= T.ph_wordy_words) list.push({ id: 'ph_wordy', value: this.st(id).words });
        return [id, list];
      }),
    );
    this.ctx.finish({
      headline: this.free ? 'Free play complete' : best ? `Best story: “${best.title}”` : 'No story got a vote',
      unranked: this.free,
      awards,
      stats,
      achievements,
      verdict: this.free ? undefined : this.history
        .filter((h) => h.best)
        .map((h) => `Round ${h.round}: ${h.best!.by.map((id) => this.ctx.name(id)).join(', ')}`)
        .join(' · '),
    });
  }

  // ---------- input ----------
  action(id: string, type: string, data: any) {
    const s = this.st(id);
    switch (type) {
      case 'custom': {
        if (this.phase !== 'custom' && this.phase !== 'write') throw new GameError('Not now.');
        if (s.custom) throw new GameError('You already picked your plot card.');
        const word = String(data?.word ?? '')
          .trim()
          .toLowerCase();
        if (!looksLikeWord(word)) throw new GameError('One word, letters only (2–16).');
        if (isFree(word)) throw new GameError('That word is already free. Pick something juicier.');
        // Any word goes (more creative than our list). Slurs are always refused; rude words only on family rating unless the host turned the filter off.
        const bad = blockedWord(word, adultOk(this.ctx.global.rating));
        if (bad === 'slur' || (bad && this.ctx.settings.plotFilter !== 'off')) throw new GameError('Pick a different word.');
        s.custom = word;
        this.ctx.update();
        if (this.phase === 'custom' && this.allIn({ has: (x: string) => !!this.st(x).custom })) this.ctx.after(400, () => this.phase === 'custom' && this.startWrite());
        return;
      }
      case 'play':
      case 'pass': {
        if (this.phase !== 'write') throw new GameError('Not now.');
        const story = this.myStory(id);
        if (!story) throw new GameError('No story for you right now.');
        if (this.mode === 'teams' && story.turn !== id) throw new GameError("It's not your turn.");
        if (this.mode !== 'teams' && this.submitted.has(id)) throw new GameError('Already added this turn.');
        if (type === 'play') {
          const text = String(data?.text ?? '').replace(/\s+/g, ' ').trim();
          const chk = checkTurn(text, s.hand, plotWord(s), this.turnCards);
          if (!chk.ok) throw new GameError(chk.error ?? 'Not allowed.');
          for (const c of chk.cards) {
            const i = s.hand.findIndex((h) => h.word === c);
            if (i >= 0) s.hand.splice(i, 1);
          }
          const words: { w: string; kind: 'card' | 'plot' }[] = chk.cards.map((w) => ({ w, kind: 'card' as const }));
          if (chk.usedCustom && plotWord(s)) words.push({ w: plotWord(s)!, kind: 'plot' });
          const before = story.text;
          story.text = joinText(story.text, text);
          story.lines.push({ by: id, chunk: story.text.slice(before.length), word: words[0]?.w, kind: words[0]?.kind, words });
          if (chk.usedCustom && s.customLeft != null) s.customLeft--;
          s.words += chk.words;
          s.cardsPlayed += words.length;
          if (s.hand.length === 0) s.hand.push(this.randomCard());
        }
        if (this.mode === 'teams') this.nextTeamTurn(story);
        else {
          this.submitted.add(id);
          this.ctx.update();
          if (this.writersIn()) {
            const seq = this.phaseSeq;
            this.ctx.after(300, () => this.phaseSeq === seq && this.endTurn());
          }
        }
        return;
      }
      case 'mg': {
        if (this.phase === 'intro') throw new GameError('Not now.');
        if (this.owesTurn(id)) throw new GameError('Add your words to the story first.');
        const offer = s.offers.find((o) => o.slot === Number(data?.slot));
        if (!offer) throw new GameError('That reward is gone.');
        const p = makePuzzle(offer.kind, this.rng());
        const now = Date.now();
        s.puzzle = { p, offer, started: now };
        this.ctx.update();
        return;
      }
      case 'mga': {
        const pz = s.puzzle;
        if (!pz) throw new GameError('No puzzle open.');
        s.puzzle = null;
        const ok = pz.p.check(data?.answer);
        const log = this.ctx.playtest;
        log?.record('word-minigame', { seat: log.seat(id), kind: pz.offer.kind, solved: ok });
        const i = s.offers.findIndex((o) => o.slot === pz.offer.slot);
        const pick = ok && PICK_KINDS.includes(pz.offer.kind);
        // Word puzzles award the word the player actually typed (any valid answer counts).
        const WORD_KINDS: MiniKind[] = ['anagram', 'build', 'search', 'missing'];
        if (ok && WORD_KINDS.includes(pz.offer.kind)) {
          const w = String(data?.answer ?? '').trim().toLowerCase().replace(/[^a-z]/g, '');
          if (w) pz.offer = { ...pz.offer, word: w, pos: posOfWord(w) ?? pz.offer.pos };
        }
        // Odd one out: you get the word you tapped (the odd one).
        if (ok && pz.offer.kind === 'odd') {
          const w = String((pz.p.data.options as string[])[Number(data?.answer)] ?? '');
          if (w) pz.offer = { ...pz.offer, word: w, pos: posOfWord(w) ?? pz.offer.pos };
        }
        if (pick) {
          const a = this.randomCard([...s.hand, pz.offer]);
          const b = this.randomCard([...s.hand, pz.offer, a]);
          s.choice = this.rng().shuffle([{ word: pz.offer.word, pos: pz.offer.pos }, a, b]);
          s.solved++;
          this.ctx.sfx('correct', id);
        } else if (ok) {
          s.hand.push({ word: pz.offer.word, pos: pz.offer.pos });
          s.earned++;
          s.solved++;
          this.ctx.sfx('correct', id);
        } else this.ctx.sfx('wrong', id);
        s.feedback = { ok, text: pick ? 'Solved! Pick a word' : ok ? `+ ${pz.offer.word}` : 'Missed it!', n: ++this.feedbackSeq };
        if (i >= 0) s.offers[i] = this.newOffer(id, pz.offer.slot);
        this.ctx.update();
        return;
      }
      case 'pick': {
        const c = s.choice?.find((h) => h.word === String(data?.word ?? ''));
        if (!c) throw new GameError('Pick one of the offered words.');
        s.choice = null;
        s.hand.push(c);
        s.earned++;
        s.feedback = { ok: true, text: `+ ${c.word}`, n: ++this.feedbackSeq };
        this.ctx.update();
        return;
      }
      case 'mgx': {
        s.puzzle = null;
        this.ctx.update();
        return;
      }
      case 'random': {
        if (this.phase === 'intro') throw new GameError('Not now.');
        const now = Date.now();
        if (now < s.randomAt) throw new GameError('Not yet.');
        const c = this.randomCard(s.hand);
        s.hand.push(c);
        s.earned++;
        s.randomAt = now + RANDOM_COOLDOWN * 1000;
        s.feedback = { ok: true, text: `+ ${c.word}`, n: ++this.feedbackSeq };
        this.ctx.update();
        return;
      }
      case 'readpref': {
        if (data?.self) this.readSelf.add(id);
        else this.readSelf.delete(id);
        this.ctx.update();
        return;
      }
      case 'readdone': {
        // The reader taps "Done reading" to move on early.
        const st = this.readable()[this.readIdx];
        if (this.phase !== 'read' || !st || this.readerOf(st) !== id) throw new GameError('Not your story to finish.');
        this.startScore();
        return;
      }
      case 'vote': {
        if (this.phase !== 'vote') throw new GameError('Voting is closed.');
        if (this.ballots.has(id)) throw new GameError('You already voted.');
        const kind = this.voteKind();
        const own = this.ownStories(id);
        const ids = new Set(this.readable().map((x) => x.id));
        const b: Ballot = {};
        if (kind === 'stars') {
          const stars = clampInt(data?.stars, 1, 5);
          if (!stars) throw new GameError('Pick 1–5 stars.');
          b.stars = stars;
        } else {
          const liked: string[] = [...new Set<string>((Array.isArray(data?.stories) ? data.stories : [data?.story ?? '']).map(String))];
          if (!liked.length || liked.some((x) => !ids.has(x))) throw new GameError('Pick a story.');
          if (liked.some((x) => own.includes(x))) throw new GameError("You can't vote for your own story.");
          b.stories = liked;
          if (kind === 'sentences') {
            const sel = Array.isArray(data?.sentences) ? [...new Set(data.sentences.map(String))].slice(0, 3) : [];
            for (const x of sel) {
              const sen = this.sentences.find((y) => y.id === x);
              if (!sen) throw new GameError('Unknown sentence.');
              if (sen.by.length === 1 && sen.by[0] === id) throw new GameError("You can't vote for a sentence you wrote alone.");
            }
            b.sentences = sel as string[];
          }
        }
        this.ballots.set(id, b);
        this.ctx.update();
        if (this.allIn(this.ballots)) this.ctx.after(400, () => this.phase === 'vote' && this.endVote());
        return;
      }
      default:
        throw new GameError('Unknown action.');
    }
  }

  /** The story this player is writing right now. */
  private myStory(id: string): Story | undefined {
    if (this.mode === 'teams') return this.stories.find((s) => s.team!.includes(id));
    const p = this.ctx.ids().indexOf(id);
    if (p < 0) return undefined;
    const k = this.storyFor(p);
    return k >= 0 ? this.stories[k] : undefined;
  }

  advance() {
    switch (this.phase) {
      case 'intro':
        return this.startRound();
      case 'custom':
        return this.startWrite();
      case 'write':
        return this.mode === 'teams' ? this.endWrite() : this.endTurn();
      case 'read':
        return this.startScore();
      case 'score':
        return this.nextRead();
      case 'vote':
        return this.endVote();
      case 'results':
        return this.afterResults();
    }
  }
  skip() {
    if (this.phase === 'write') return this.endWrite();
    if (this.phase === 'read' || this.phase === 'score') return this.startVote();
    this.advance();
  }
  onLeave(id: string) {
    if (this.phase === 'write' && this.mode === 'teams') {
      const s = this.stories.find((x) => x.turn === id);
      if (s) this.nextTeamTurn(s);
    } else if (this.phase === 'write' && this.writersIn()) this.ctx.after(300, () => this.phase === 'write' && this.endTurn());
    else if (this.phase === 'vote' && this.allIn(this.ballots)) this.ctx.after(300, () => this.phase === 'vote' && this.endVote());
  }

  // ---------- views ----------
  private storyCard(s: Story) {
    return { id: s.id, title: this.label(s), words: wordCount(s.text), team: s.team };
  }
  screenView() {
    const base = { phase: this.phase, mode: this.mode, free: this.free, round: this.round, rounds: this.rounds, prompt: this.prompt };
    const ids = this.ctx.ids();
    switch (this.phase) {
      case 'intro':
        return { ...base, tour: this.tour, tourAt: this.step, turnCards: this.turnCards, plotUses: this.plotUses };
      case 'custom':
        return { ...base, done: ids.filter((id) => this.st(id).custom), teams: this.mode === 'teams' ? this.stories.map((s) => s.team) : undefined };
      case 'write':
        if (this.mode === 'teams')
          return {
            ...base,
            teams: this.stories.map((s) => ({ ...this.storyCard(s), turn: s.turn, ...this.turnClock(s), last: s.lines.at(-1)?.chunk.trim() ?? '' })),
          };
        return { ...base, turnCards: this.turnCards, turn: this.turn + 1, turns: this.turns, done: [...this.submitted], writers: this.writers(), stories: this.stories.map((s) => this.storyCard(s)) };
      case 'read': {
        const list = this.readable();
        const s = list[this.readIdx];
        // Pass-along/owner stories do not show authors (ownership is secret in owners mode).
        const reader = s && this.readerOf(s);
        return { ...base, idx: this.readIdx + 1, total: list.length, reader: reader ? this.ctx.name(reader) : null, story: s && { title: s.title, text: s.text, team: s.team } };
      }
      case 'score': {
        const list = this.readable();
        const s = list[this.readIdx];
        return {
          ...base,
          idx: this.readIdx + 1,
          total: list.length,
          story: s && { title: s.title },
          tally: this.tally && { total: this.tally.total, words: this.tally.words.map((x) => ({ ...x, by: this.mode === 'owners' ? undefined : this.ctx.name(x.by) })) },
        };
      }
      case 'vote':
        return { ...base, kind: this.voteKind(), done: [...this.ballots.keys()], stories: this.readable().map((s) => this.storyCard(s)) };
      case 'results':
        return { ...base, result: this.lastResult, deltas: this.deltas, stories: this.readable().map((s) => this.storyCard(s)) };
      default:
        return base;
    }
  }

  /** It is this player's turn to write and they have not yet: no new minigame until they do. */
  owesTurn(id: string): boolean {
    if (this.phase !== 'write') return false;
    const story = this.myStory(id);
    if (!story) return false;
    return this.mode === 'teams' ? story.turn === id : !this.submitted.has(id);
  }
  playerView(id: string) {
    const s = this.st(id);
    const base: any = { phase: this.phase, mode: this.mode, round: this.round, rounds: this.rounds, turnCards: this.turnCards };
    const kit = () => ({
      hand: s.hand,
      custom: s.custom,
      customLeft: s.customLeft,
      // the reward word stays secret until it is won
      offers: s.offers.map((o) => ({ slot: o.slot, pos: o.pos, kind: o.kind, pick: PICK_KINDS.includes(o.kind), label: MINI_LABEL[o.kind] })),
      choice: s.choice,
      puzzle: s.puzzle && { kind: s.puzzle.p.kind, prompt: s.puzzle.p.prompt, data: s.puzzle.p.data, seconds: s.puzzle.p.seconds, started: s.puzzle.started },
      randomAt: s.randomAt,
      feedback: s.feedback,
      owesTurn: this.owesTurn(id),
    });
    switch (this.phase) {
      case 'custom':
        return { ...base, ...kit(), readSelf: this.readSelf.has(id), prompt: this.prompt || undefined, team: this.mode === 'teams' ? this.stories.find((x) => x.team!.includes(id))?.team : undefined };
      case 'write': {
        const story = this.myStory(id);
        if (!story) {
          // Sitting this turn out (half as many pass-along stories as players): free time for word games.
          let nextIn = 0;
          const p = this.ctx.ids().indexOf(id);
          for (let k = 1; k <= this.seats && this.turn + k < this.turns; k++) {
            const saved = this.turn;
            this.turn += k;
            const has = this.storyFor(p) >= 0;
            this.turn = saved;
            if (has) {
              nextIn = k;
              break;
            }
          }
          return { ...base, ...kit(), offTurn: true, turn: this.turn + 1, turns: this.turns, nextIn };
        }
        if (this.mode === 'teams')
          return { ...base, ...kit(), title: story.title, text: story.text, myTurn: story.turn === id, turnPlayer: story.turn, next: this.nextWriter(story), ...this.turnClock(story), team: story.team };
        const sens = splitForView(story.text);
        const own = this.mode === 'owners' && story.owner === id;
        return {
          ...base,
          ...kit(),
          title: story.title,
          own,
          // You only see the previous finished sentence and the one in progress (owners see their whole story).
          previous: own ? sens.done.join(' ') : (sens.done.at(-1) ?? ''),
          current: sens.current,
          fresh: !story.text,
          submitted: this.submitted.has(id),
          turn: this.turn + 1,
          turns: this.turns,
        };
      }
      case 'read':
      case 'score': {
        const list = this.readable();
        const st = list[this.readIdx];
        return { ...base, ...kit(), readSelf: this.readSelf.has(id), reading: !!st && this.readerOf(st) === id, text: st && this.readerOf(st) === id ? st.text : undefined, title: st?.title };
      }
      case 'vote': {
        const b = this.ballots.get(id);
        if (b) return { ...base, ...kit(), voted: true };
        const own = this.ownStories(id);
        return {
          ...base,
          kind: this.voteKind(),
          stories: this.readable()
            .filter((x) => !own.includes(x.id))
            .map((x) => ({ id: x.id, title: this.label(x), text: x.text })),
          sentences: this.sentences.map((x) => ({ id: x.id, text: x.text, own: x.by.length === 1 && x.by[0] === id })),
        };
      }
      case 'results':
        return { ...base, ...kit(), readSelf: this.readSelf.has(id), delta: this.deltas[id] ?? 0, stats: this.roundStats(id) };
      default:
        return base;
    }
  }

  // ---------- bots ----------
  botAct(id: string) {
    const r = this.rng();
    const s = this.st(id);
    if ((this.phase === 'custom' || this.phase === 'write') && !s.custom && r.chance(0.6)) {
      return this.action(id, 'custom', { word: r.pick(BOT_CUSTOM_WORDS) });
    }
    if (this.phase !== 'intro') {
      if (s.choice) {
        // Smarter bots take the part of speech their hand is shortest on.
        const count = (pos: Pos) => s.hand.filter((h) => h.pos === pos).length;
        const best = botGood(this.ctx.global, r) ? s.choice.slice().sort((a, b) => count(a.pos) - count(b.pos))[0] : r.pick(s.choice);
        return this.action(id, 'pick', { word: best.word });
      }
      if (s.puzzle) return this.action(id, 'mga', { answer: botGood(this.ctx.global, r, 1.15) ? s.puzzle.p.solution : 'zzz' });
    }
    if (this.phase === 'write') {
      const story = this.myStory(id);
      const myTurn = story && (this.mode === 'teams' ? story.turn === id : !this.submitted.has(id));
      if (myTurn) {
        const text = botFragment(s, r, this.ctx.global, this.turnCards);
        if (text && checkTurn(text, s.hand, plotWord(s), this.turnCards).ok) return this.action(id, 'play', { text });
        return this.action(id, 'pass', {});
      }
      if (r.chance(0.4)) return this.action(id, 'mg', { slot: r.pick(s.offers).slot });
      return;
    }
    if (this.phase === 'vote' && !this.ballots.has(id)) {
      const v = this.playerView(id) as any;
      const g = this.ctx.global;
      if (v.kind === 'stars') {
        // Stars track how full the story is, with some noise.
        const story = this.readable()[0];
        const q = story ? storyQuality(story.text) : 0.5;
        const stars = Math.round(1 + 4 * q + (r.next() - 0.5) * 2 * (1.2 - botSkill(g)));
        return this.action(id, 'vote', { stars: Math.max(1, Math.min(5, stars)) });
      }
      if (!v.stories?.length) return;
      const story = botWeighted(g, r, v.stories as { id: string; text: string }[], (x) => 0.2 + storyQuality(x.text));
      const sents = (v.sentences as { id: string; text: string; own: boolean }[]).filter(x => !x.own);
      const chosen: string[] = [];
      while (chosen.length < Math.min(2, sents.length)) {
        const s2 = botWeighted(g, r, sents.filter((x) => !chosen.includes(x.id)), (x) => 0.2 + sentenceQuality(x.text));
        chosen.push(s2.id);
      }
      return this.action(id, 'vote', { story: story.id, sentences: chosen });
    }
  }

  debug() {
    return {
      phase: this.phase,
      mode: this.mode,
      round: `${this.round}/${this.rounds}`,
      turn: this.mode === 'teams' ? undefined : `${this.turn + 1}/${this.turns}`,
      stories: this.stories.map((s) => ({ title: s.title, owner: s.owner && this.ctx.name(s.owner), team: s.team?.map((x) => this.ctx.name(x)), turn: s.turn && this.ctx.name(s.turn), text: s.text })),
      hands: Object.fromEntries([...this.ps].map(([id, p]) => [this.ctx.name(id), `${p.custom ?? '—'} | ${p.hand.map((h) => h.word).join(' ')}`])),
    };
  }
}

/** Splits a story into finished sentences and the unfinished tail. */
export function splitForView(text: string): { done: string[]; current: string } {
  const parts = text.split(/(?<=[.!?]["')\]]?)\s+/);
  const last = parts.at(-1) ?? '';
  if (/[.!?]["')\]]?$/.test(last)) return { done: parts.filter(Boolean), current: '' };
  return { done: parts.slice(0, -1), current: last };
}

const BOT_TEMPLATES: Record<Pos, string[]> = {
  n: ['the {w}', 'a {w}', 'with the {w}', 'and the {w}.', 'because of a {w},'],
  v: ['and then {w}', 'was {w}', 'and {w}.', 'had to {w}'],
  a: ['very {w}', 'so {w}!', 'the {w}', 'was {w}.'],
  r: ['{w}.', 'and {w}', '{w},'],
};
/** Longer turns built only from free words, so they pass checkTurn with one card. */
const BOT_RICH: Record<Pos, string[]> = {
  n: ['and that is when they found the {w}.', 'but nobody could stop the {w}', 'all because of one {w}.', 'so they ran back to get the {w},', 'and then out of nowhere came a {w}!', 'which is why we never talk about the {w}.', 'it was the {w} all along.'],
  v: ['so they all had to {w} together.', 'and then they would not stop {w}ing', 'until it was time to {w}.', 'but first they had to {w},', 'and everyone was {w}ing again!', 'so we just {w}ed and hoped.'],
  a: ['and it was very, very {w}.', 'which was way too {w} for them', 'and it got so {w} that they left.', 'but it was still {w},', 'it was all a little bit {w}!'],
  r: ['and then {w} it all went wrong.', 'so they left {w},', '{w}, nobody said a word.', 'and {w} they were home again.'],
};
const BOT_CUSTOM_WORDS = ['banana', 'kazoo', 'wombat', 'yodel', 'spatula', 'moist', 'gravy', 'llama', 'pickle', 'trombone', 'noodle', 'walrus', 'catapult', 'glitter', 'burrito', 'penguin', 'waffle', 'cactus', 'jellybean', 'unicycle', 'meatball', 'hamster', 'volcano', 'mustache', 'pudding', 'tornado', 'gnome', 'sock', 'lobster', 'disco', 'goblin', 'marshmallow', 'trampoline', 'squid', 'karaoke', 'toaster', 'pirate', 'muffin', 'raccoon', 'blender', 'snorkel', 'confetti', 'cheese', 'dragon', 'bagpipe', 'pajamas', 'yeti', 'hotdog', 'robot', 'sprinkles'];

function botFragment(s: PState, r: Rng, g: GameContext['global'], max: number): string | null {
  if (plotWord(s) && r.chance(0.2 + botSkill(g) * 0.3)) {
    const t = r.pick(BOT_RICH.n).replace('{w}', s.custom!);
    return checkTurn(t, s.hand, plotWord(s), max).ok ? t : `the ${s.custom}`;
  }
  if (!s.hand.length) return null;
  const cands: string[] = [];
  for (const c of s.hand) {
    for (const t of [...BOT_TEMPLATES[c.pos], ...(botGood(g, r) ? BOT_RICH[c.pos] : [])]) {
      const text = t.replace('{w}', c.word);
      if (checkTurn(text, s.hand, plotWord(s), max).ok) cands.push(text);
    }
  }
  if (!cands.length) {
    const c = r.pick(s.hand);
    return r.pick(BOT_TEMPLATES[c.pos]).replace('{w}', c.word);
  }
  // Skilled bots favour fuller turns that finish a sentence.
  return botWeighted(g, r, cands, (t) => 0.3 + t.split(/\s+/).length / 8 + (/[.!?]$/.test(t) ? 0.5 : 0));
}

/** 0..1: longer stories with more finished sentences rate higher. */
function storyQuality(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  const sents = (text.match(/[.!?]/g) ?? []).length;
  return Math.min(1, words / 90) * 0.7 + Math.min(1, sents / 6) * 0.3;
}
function sentenceQuality(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.min(1, words / 16) + (/[!?]$/.test(text) ? 0.15 : 0);
}

export const plothand: GameModule = { id: 'plothand', create: (ctx) => new PlotHand(ctx) };
