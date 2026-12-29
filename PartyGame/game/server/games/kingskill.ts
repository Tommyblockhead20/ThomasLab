// King of the Skill — one player on the hill, everyone else trying to knock them off.
//
// Flow: intro → [per solo turn: handoff → pick (category) → question → (dethrone scene, if they fall) → reveal → … up to 5 questions →
// jackpot choice (bank or double-or-nothing) → dethroned/retired] × every player × rounds → end.
//
// Timing is measured on each phone (ms from the question appearing to the tap) so network lag does not
// matter. The server rejects impossible times. Assumptions (documented, tweakable here):
//  - Solo points per question survived: easy 100, medium 200, hard 300. The jackpot is the sum of
//    what the streak earned; banking pays it again, double-or-nothing pays double or nothing.
//  - Mob points: Dethroned (first correct and faster than the solo) 400, first correct after the solo 200,
//    any other correct 100. Closest questions pay everyone up to 100 by closeness instead.
//  - Each player answers once per question. On multiple choice, a wrong mob answer costs its player WRONG points and freezes the rest of the mob for
//    FREEZE_MS. A frozen player can still lock in: that answer goes off by itself at the thaw, in the order they were locked in, and can still
//    knock the king off. Ice never catches anyone who had already locked in, so one wrong guess can't spoil the ones queued up behind it.
//  - Higher or lower: a run of 2 (easy), 3 (medium) or 4 (hard) guesses, dealt fresh from a topic list (runs.ts). It is a closest
//    question whose error is the share of the run got wrong. Each guess goes to the server on its own, which shows that player, and
//    nobody else, the number they were guessing. The phone's clock stops while it waits for that, so a slow connection costs nothing.
//    Every reign has at most one.
//  - Timing setting. "grace" (default since 2026-12-27): everyone can answer as soon as the question appears, but every mob
//    time gets a margin added before it is compared with the king's (see graceMs), shown while answering and on the reveal.
//    "read": the mob can't answer until the question has been read, and must then be strictly faster than the king. That made
//    the king race the reading clock: in the playtests the mob's best answers all landed the moment the lock opened.
//    In both modes, a closest-answer tie (king and mob equally close) goes to the mob only if they were more than the
//    margin faster. Those are common (a perfect run each, the same order), so the margin shows there too. Pins never tie.
//  - Typed answers with a long answer keep the question open longer (see typingMs).
import { botDumb } from '../framework/bots';
import { seen } from '../seen';
import { BANK, CATEGORIES, CATEGORY_NAMES, answerText, closestError, dealRun, describeMiss, hiloMarks, hiloQuestion, hiloTruth, inUnits, km, topicsFor, typedMatches, type Difficulty, type HiLo, type KQuestion } from '../../shared/kingskill-rules';
import { anonymous } from '../framework/playtest';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import { KM_PER_MILE } from '../../shared/units';
import { GRACE_MS } from '../framework/scheduler';
import { BaseGame, GameError, clampInt, winners, type GameContext, type GameModule } from '../framework/game';

const LADDER: Difficulty[] = ['easy', 'easy', 'medium', 'medium', 'hard'];
const SOLO_PTS: Record<Difficulty, number> = { easy: 100, medium: 200, hard: 300 };
const BIG = 400,
  MEDIUM = 200,
  SMALL = 100,
  CLOSE_MAX = 100;
/** A wrong guess from the mob on multiple choice. */
const WRONG = -50;
const FREEZE_MS = 1500;
/** Answers locked in under the ice go off this long after the thaw, spread over as much again in the order they were locked in. */
const THAW_MS = 100;
const MIN_MS = 150;
/** Read mode: once someone is right, everyone else still gets at least this long (and the mob never less than its window). */
const LAST_CALL_MS = 2000;
/** Typing takes a moment longer. */
const LAST_CALL_TYPED_MS = 3000;
/** Long answers get more time to type: this much for each letter past the first few, in whole seconds. */
const LETTER_MS = 400, SHORT_ANSWER = 6;
const typingMs = (q: KQuestion) => (q.type === 'typed' ? 1000 * Math.ceil((Math.max(0, q.answers[0].length - SHORT_ANSWER) * LETTER_MS) / 1000) : 0);
/** Seconds for the dethroning scene; its beats are in Dethrone.tsx and dethrone.css. */
const DETHRONE_TIME = 6;
/** How often a question is a higher-or-lower run, until the reign has had one. */
const RUN_CHANCE = 0.28;
export const ANIMATIONS = ['crown', 'pushed', 'guillotine', 'trapdoor', 'catapult', 'thief'] as const;

/** `ms`: when it counts from. `tap`: when it was locked in, which is earlier for one that had to wait. `raw`: `ms` as the phone sent it. */
type Ans = { value: any; ms: number; at: number; correct?: boolean; err?: number; tap?: number; raw?: number; iced?: string };
type Result = { id: string; text: string; correct?: boolean; ms?: number; miss?: string; points: number; tag?: string; penaltyMs?: number; marks?: boolean[] };

export class KingSkill extends BaseGame {
  rounds: number;
  round = 1;
  gone = new Set<string>();
  order: string[] = []; // round 1 solo order, for the summary
  solo: string | null = null;
  why = '';
  offered: string[] = [];
  seenOffers = new Map<string, Set<string>>();
  usedCats = new Set<string>();
  /** Subject words (proper nouns) already asked in this streak, so five questions don't all hit the same book. */
  private streakKeys = new Set<string>();
  private qStart = 0;
  private botPlan = new Map<string, { seq: number; think: number; lead: number; right: boolean }>();
  private botTimers: (() => void)[] = [];
  cat = '';
  step = 0; // index into LADDER
  redrawn = new Set<Difficulty>();
  q: KQuestion | null = null;
  qSeq = 0;
  qShuffle: number[] = []; // order items as shown
  /** Higher or lower: the guesses each player has made so far (true = the bigger-number button). */
  picks = new Map<string, boolean[]>();
  private hadRun = false;
  isDon = false;
  readMs = 0;
  /** Rough reading time even when the mob isn't locked out (grace mode), for bots. */
  readEst = 0;
  windowMs = 0;
  /** Grace mode: server time the question will close by (0 = not set). */
  private closeAt = 0;
  private cancelClose: (() => void) | null = null;
  /** Choice/typed: how long the question stays open after the read if nobody is right yet. */
  openMs = 0;
  answers = new Map<string, Ans>();
  results: Result[] = [];
  outcome: { kind: 'survived' | 'dethroned' | 'redraw' | 'retired' | 'don-win' | 'don-lose'; by?: string; anim?: string; text: string; /** What a wrong guess cost the mob. */ note?: string } | null = null;
  streakPts = 0;
  nextUp: string | null = null;
  jackpotChoice: 'bank' | 'double' | null = null;
  used: Set<string>;
  /** Asked in this game: never repeated within it, even when the pool below starts over. */
  private asked = new Set<string>();
  stats = new Map<string, { best: number; dethrones: number; donWins: number }>();

  /** Who has got a number exactly right, or pinned a map as good as perfectly. */
  private bullseyes = new Set<string>();

  constructor(ctx: GameContext) {
    super(ctx);
    const n0 = ctx.activeIds().length;
    this.rounds = (Number(ctx.settings.rounds) ? clampInt(ctx.settings.rounds, 1, 3) : null) ?? (n0 <= 5 ? 3 : n0 <= 8 ? 2 : 1);
    this.used = ctx.used('kingskill');
    for (const id of ctx.ids()) this.stats.set(id, { best: 0, dethrones: 0, donWins: 0 });
    ctx.narrate('Welcome to King of the Skill. One of you takes the hill, and the rest of you are the mob. A word of advice, mob. On multiple choice, only tap if you know it: one wrong guess freezes the lot of you. On anything else, guess away.', true);
    this.go('intro', 9, () => this.nextSolo(null), { fixed: true });
  }

  private s(key: string, def: number) {
    const v = Number(this.ctx.settings[key]);
    return Number.isFinite(v) ? v : def;
  }
  private get n() {
    return this.ctx.activeIds().length;
  }
  /** Everyone answers at once and the mob's times get the grace added (the setup alternative is the read lock). */
  private get graceMode() {
    return this.ctx.settings.timing !== 'read';
  }
  /** ms added to mob times: on every choice/typed question in grace mode, and on closest ties in both modes. A bigger mob has a faster
   *  fastest player, typing varies more than tapping, and a longer run has more to read, so each adds some. In half seconds. */
  private get graceMs() {
    const q = this.q, more = q?.type === 'typed' ? 1000 : q?.type === 'closest' && q.kind === 'hilo' ? (q.items.length - 3) * 1000 : 0;
    return Math.round((this.s('grace', 4) * 1000 + more + Math.max(0, this.n - 3) * this.s('mobDelay', 300)) / 500) * 500;
  }

  // ---------- turn order ----------
  private nextSolo(fromCorrect: string[] | null) {
    let left = this.ctx.activeIds().filter((id) => !this.gone.has(id));
    let newRound = false;
    if (!left.length) {
      if (this.round >= this.rounds) return this.end();
      this.round++;
      this.gone.clear();
      // Whoever just took the hill still starts, even though a new round is beginning.
      left = this.ctx.activeIds();
      newRound = true;
    }
    if (!left.length) return this.end();
    const worst = this.round > 1 && this.ctx.settings.round2Order === 'worst';
    let pick: string | undefined;
    if (worst) {
      pick = [...left].sort((a, b) => (this.ctx.scores.get(a) ?? 0) - (this.ctx.scores.get(b) ?? 0))[0];
      this.why = `Round ${this.round}: lowest score goes first, so ${this.ctx.name(pick)} is up.`;
    } else {
      pick = fromCorrect?.find((id) => left.includes(id));
      if (pick) this.why = newRound ? `Round ${this.round}: ${this.ctx.name(pick)} got it first, so ${this.ctx.name(pick)} starts.` : `${this.ctx.name(pick)} got it first, so ${this.ctx.name(pick)}'s up.`;
      else {
        pick = this.ctx.rng.pick(left);
        this.why = fromCorrect == null ? `${this.ctx.name(pick)} was picked at random to go first.` : `Nobody new got it, so it's random: ${this.ctx.name(pick)}.`;
      }
    }
    this.solo = pick;
    this.gone.add(pick);
    if (this.round === 1) this.order.push(pick);
    this.step = 0;
    this.streakPts = 0;
    this.redrawn.clear();
    this.isDon = false;
    this.jackpotChoice = null;
    this.ctx.sfx('sting');
    // The first of the game takes the crown off the host himself, who has something to say about it.
    const first = this.round === 1 && this.order.length === 1;
    this.ctx.narrate(this.why, false, first ? 'usurped' : undefined);
    this.go('handoff', first ? 9 : 5, () => this.startPick(), { fixed: true });
  }

  private startPick() {
    const id = this.solo!;
    const want = this.round === 1 ? 10 : 7;
    // Nine players with three turns each need more categories than there are: once they run low, they all come back.
    if (CATEGORIES.length - this.usedCats.size < 3) this.usedCats.clear();
    const free = CATEGORIES.filter((c) => !this.usedCats.has(c));
    const seen = this.seenOffers.get(id) ?? new Set<string>();
    const fresh = this.ctx.rng.shuffle(free.filter((c) => !seen.has(c)));
    const rest = this.ctx.rng.shuffle(free.filter((c) => seen.has(c)));
    this.offered = [...fresh, ...rest].slice(0, want);
    for (const c of this.offered) seen.add(c);
    this.seenOffers.set(id, seen);
    this.ctx.narrate(`${this.ctx.name(id)}, pick your category.`);
    this.go('pick', 20, () => this.choose(this.ctx.rng.pick(this.offered)), { label: 'Pick' });
  }

  private choose(cat: string) {
    this.cat = cat;
    this.usedCats.add(cat);
    this.streakKeys.clear();
    this.hadRun = false;
    this.ctx.narrate(`${this.ctx.name(this.solo!)} takes the hill in ${CATEGORY_NAMES[cat]}.`);
    this.ask(LADDER[0]);
  }

  // ---------- questions ----------
  /** Now and then the question is a higher-or-lower run instead, on a topic this group hasn't had lately. */
  private drawRun(diff: Difficulty): HiLo | null {
    if (this.hadRun || !this.ctx.rng.chance(RUN_CHANCE)) return null;
    const all = topicsFor(this.cat, diff);
    if (!all.some((t) => !this.used.has(`run-${t.id}`))) for (const t of all) this.used.delete(`run-${t.id}`);
    const fresh = all.filter((t) => !this.used.has(`run-${t.id}`));
    const run = fresh.length ? dealRun(this.ctx.rng.pick(seen.freshest('kingskill', fresh, (t) => `run-${t.id}`)), diff, this.ctx.rng) : null;
    if (!run) return null;
    this.hadRun = true;
    this.used.add(`run-${run.topic.id}`);
    seen.add('kingskill', [`run-${run.topic.id}`]);
    return hiloQuestion(run, diff, this.ctx.global.units);
  }

  private draw(diff: Difficulty): KQuestion {
    const run = this.drawRun(diff);
    if (run) return run;
    const every = BANK[this.cat].filter((q) => q.difficulty === diff);
    let pool = every.filter((q) => !this.used.has(q.id));
    if (!pool.length) {
      // This group has had them all: start this category and difficulty over.
      for (const q of every) this.used.delete(q.id);
      pool = every.filter((q) => !this.asked.has(q.id));
    }
    const base = pool.length ? pool : every;
    const fresh = base.filter((x) => !subjectKeys(x).some((k) => this.streakKeys.has(k)));
    // Ones no other group on this computer has had lately, while there are any.
    const choices = fresh.length ? fresh : base;
    const q = this.ctx.rng.pick(seen.freshest('kingskill', choices, (x) => x.id));
    seen.add('kingskill', [q.id]);
    for (const k of subjectKeys(q)) this.streakKeys.add(k);
    this.used.add(q.id);
    this.asked.add(q.id);
    return q;
  }

  /** Stops while the game is paused: otherwise a pause ate the mob's time to answer. */
  private clock() {
    return this.ctx.now?.() ?? Date.now();
  }

  private ask(diff: Difficulty) {
    const q = inUnits(this.draw(diff), this.ctx.global.units);
    this.q = q;
    this.qSeq++;
    this.answers.clear();
    this.picks.clear();
    this.qStart = this.clock();
    this.results = [];
    this.outcome = null;
    this.qShuffle = q.type === 'closest' && q.kind === 'order' ? this.ctx.rng.shuffle(q.items.map((_, i) => i)) : [];
    this.cancelClose?.();
    this.cancelClose = null;
    this.closeAt = 0;
    const extra = Math.max(0, this.n - 3) * this.s('mobDelay', 300);
    if (q.type === 'closest') {
      this.readMs = 0;
      this.readEst = 0;
      this.windowMs = (this.s('closestTime', 20) + (q.kind === 'hilo' ? (q.items.length - 4) * 4 : 0)) * 1000; // a longer run gets longer
    } else {
      // +1 s on top of the reading estimate, and typed ones a little longer still.
      this.readEst = Math.min(7000, Math.max(2000, 1200 + 40 * q.q.length + (q.type === 'choice' ? 120 * q.options.join(' ').length / 10 : 0))) + 1000 + (q.type === 'typed' ? 1200 : 0);
      if (!this.graceMode) this.readEst += extra;
      // Grace mode: no read lock; the mob's handicap is the time added to their answers instead.
      this.readMs = this.graceMode ? 0 : this.readEst;
      this.windowMs = (q.type === 'choice' ? this.s('choiceWindow', 3) : this.s('typedWindow', 7)) * 1000 + typingMs(q);
    }
    // Choice/typed: the first right answer (king or mob) settles who holds the hill, but the question stays open until
    // the mob has had windowMs after the read and LAST_CALL_MS after that answer. With nobody right it runs to openMs
    // (counted from the end of the lock, so without one it takes in the reading time).
    this.openMs = q.type === 'closest' ? this.windowMs : Math.max(this.windowMs, this.s('openTime', 15) * 1000 + typingMs(q)) + this.readEst - this.readMs;
    this.ctx.narrate(q.type === 'closest' && q.kind === 'hilo' ? `Higher or lower, ${q.items.length - 1} in a row. ${q.q}` : q.q, true);
    this.go('question', Math.ceil((this.readMs + this.openMs) / 1000) + 1, () => this.resolve(), { fixed: true, answers: true, label: this.isDon ? 'Double or nothing' : 'Answer' });
    this.armBots();
  }

  /** Choice/typed: bring the end forward once the outcome is settled (see ask). */
  private checkClose() {
    if (this.phase !== 'question' || this.q?.type === 'closest') return;
    const right = [...this.answers.values()].filter((a) => a.correct);
    if (!right.length) return;
    const first = Math.min(...right.map((a) => a.at)), q = this.q!;
    let at = Math.max(this.qStart + this.readEst + this.windowMs, first + (q.type === 'typed' ? LAST_CALL_TYPED_MS + typingMs(q) : LAST_CALL_MS));
    // King not in yet: with the grace added, a right answer from the mob only wins once the king has had that long too.
    if (this.graceMode && !this.answers.has(this.solo!)) at = Math.max(at, first + this.graceMs + 400);
    this.closeBy(at);
  }

  /** End the question at server time `at` (only ever moves earlier, except when the king answers), plus a moment for answers still on their way. */
  private closeBy(at: number) {
    at = Math.min(at, this.qStart + this.readMs + this.openMs + 1000);
    if (this.closeAt && at >= this.closeAt && !this.answers.get(this.solo!)?.correct) return;
    if (this.closeAt === at) return;
    this.closeAt = at;
    this.cancelClose?.();
    const seq = this.qSeq;
    const wait = Math.max(0, at - this.clock());
    this.cancelClose = this.ctx.after(wait + GRACE_MS, () => {
      if (this.qSeq === seq && this.phase === 'question') this.resolve();
    });
    this.ctx.retime?.(wait / 1000);
  }

  /** Multiple choice: works out when each mob answer really went off, given who froze whom. */
  private thaw() {
    const left = [...this.answers].filter(([id]) => id !== this.solo).map(([id, a]) => ({ id, a, go: (a.raw ??= a.ms), tap: (a.tap ??= a.ms) }));
    const ice: { by: string; from: number }[] = [];
    while (left.length) {
      left.sort((x, y) => x.go - y.go || x.tap - y.tap);
      const x = left[0], thawed = (from: number) => from + FREEZE_MS + THAW_MS + (THAW_MS * (x.tap - from)) / FREEZE_MS;
      const caught = ice.filter((f) => x.tap >= f.from && x.tap < f.from + FREEZE_MS).at(-1);
      if (caught && x.go < Math.floor(thawed(caught.from))) {
        x.go = Math.round(thawed(caught.from));
        continue;
      }
      left.shift();
      x.a.ms = x.go;
      x.a.iced = caught?.by;
      if (!x.a.correct) ice.push({ by: x.id, from: x.go });
    }
  }

  /** Closest questions: the king's error is multiplied by (1 - edge). Off unless the setup turns it on (owner, 2026-12-27): closest is closest,
   *  and the king's advantage is the margin on ties. */
  private edge() {
    if (this.ctx.settings.edge !== true) return 0;
    const e = Math.min(0.5, 0.05 * Math.max(0, this.n - 2) + 0.1);
    return this.isDon ? e / 2 : e;
  }

  /** Closest questions: best first, whoever never answered last. The same order all the way through a reveal. */
  private byCloseness = (a: string, b: string) => {
    const x = this.answers.get(a), y = this.answers.get(b);
    return (x?.err ?? 9) - (y?.err ?? 9) || (x?.ms ?? 0) - (y?.ms ?? 0);
  };

  /** Map questions: when each pin lands, in seconds, furthest first, with a beat before the closest one (owner, 2026-12-27). */
  private drops(): number[] {
    const n = this.answers.size, step = Math.max(0.35, Math.min(0.9, 5.4 / n));
    return [...this.answers.keys()].map((_, i) => 1.5 + i * step + (i === n - 1 ? 0.8 : 0));
  }

  /** The pins land one at a time before anything is decided, so nothing gives away who won. */
  private measure() {
    const q = this.q!;
    if (q.type !== 'closest') return;
    this.cancelClose?.();
    this.cancelClose = null;
    for (const a of this.answers.values()) a.err = closestError(q, a.value);
    const drops = this.drops();
    this.go('measure', drops[drops.length - 1] + 1.6, () => this.resolve(), { fixed: true });
    const seq = this.phaseSeq;
    drops.forEach((s, i) => this.ctx.after(s * 1000, () => { if (this.phaseSeq === seq) this.ctx.sfx(i === drops.length - 1 ? 'reveal' : 'pop'); }));
  }

  private resolve() {
    const q = this.q!;
    if (this.phase === 'question' && q.type === 'closest' && q.kind === 'location' && this.answers.size > 1) return this.measure();
    const solo = this.solo!;
    const sa = this.answers.get(solo);
    const nm = (id: string) => this.ctx.name(id);
    const mob = this.ctx.activeIds().filter((id) => id !== solo);
    this.cancelClose?.();
    this.cancelClose = null;
    const grace = this.graceMs;
    /** The mob had it first, but the added grace kept the king on top. */
    let graceSaved = false;
    /** Closest: somebody in the mob did as well or better, but not by enough to beat the king's edge. */
    let edgeSaved = false;
    let survived: boolean;
    let firstMob: string | undefined, blocked: string | undefined;
    let correctOrder: string[] = [];

    if (q.type === 'closest') {
      // Out of time partway through a run: what they got right still counts, but only a finished run can win on speed.
      if (q.kind === 'hilo') for (const [id, picks] of this.picks) if (!this.answers.has(id)) this.answers.set(id, { value: picks, ms: this.openMs, at: this.clock() });
      for (const [id, a] of this.answers) {
        a.err = closestError(q, a.value);
        if (q.kind === 'location' ? km(q.answer, a.value) <= ACHIEVEMENT_TARGETS.ks_pin_miles * KM_PER_MILE : q.kind !== 'hilo' && q.kind !== 'order' && a.value === q.answer) this.bullseyes.add(id);
      }
      const soloErr = sa ? sa.err! * (1 - this.edge()) : Infinity;
      const mobRank = mob.filter((id) => this.answers.has(id)).sort((a, b) => this.answers.get(a)!.err! - this.answers.get(b)!.err! || this.answers.get(a)!.ms - this.answers.get(b)!.ms);
      const best = mobRank[0];
      const bestErr = best ? this.answers.get(best)!.err! : Infinity;
      // A tie for best (equally close) is a race, with the grace added to the mob's time. mobRank puts the fastest tied player first.
      const tied = sa && bestErr > soloErr - 1e-9 ? mobRank.filter((id) => Math.abs(this.answers.get(id)!.err! - soloErr) < 1e-9) : [];
      if (!sa) survived = false;
      else if (tied.length) {
        survived = this.answers.get(tied[0])!.ms + grace >= sa.ms;
        graceSaved = survived && this.answers.get(tied[0])!.ms < sa.ms;
      } else {
        survived = soloErr < bestErr;
        edgeSaved = survived && bestErr <= sa.err!;
      }
      if (!survived && best) firstMob = best;
      correctOrder = mobRank;
      for (const [id, a] of this.answers) {
        const pts = Math.round(CLOSE_MAX * Math.max(0, 1 - a.err!));
        const r: Result = { id, text: this.show(a.value), miss: describeMiss(q, a.value, this.ctx.global.units), points: pts, marks: q.kind === 'hilo' ? hiloMarks(q, a.value) : undefined };
        // Only a tie shows the race: both times, with the mob's grace added.
        if (tied.length && (id === solo || tied.includes(id))) Object.assign(r, { ms: a.ms, penaltyMs: id === solo ? undefined : grace });
        this.results.push(r);
      }
    } else {
      // Mob answers in phone-time order; on multiple choice a wrong one freezes the rest of the mob for FREEZE_MS.
      if (q.type === 'choice') this.thaw();
      const mobAns = mob.filter((id) => this.answers.has(id)).sort((a, b) => this.answers.get(a)!.ms - this.answers.get(b)!.ms);
      correctOrder = mobAns.filter((id) => this.answers.get(id)!.correct);
      const soloOk = !!sa?.correct;
      firstMob = correctOrder[0];
      const pen = this.graceMode ? grace : 0;
      const beat = firstMob && (!soloOk || this.answers.get(firstMob)!.ms + pen < sa!.ms);
      survived = soloOk && !beat;
      graceSaved = survived && !!firstMob && this.answers.get(firstMob)!.ms < sa!.ms;
      for (const [id, a] of this.answers)
        this.results.push({ id, text: this.show(a.value), correct: !!a.correct, ms: a.ms, points: q.type === 'choice' && id !== solo && !a.correct ? WRONG : 0, penaltyMs: pen && soloOk && id !== solo ? pen : undefined });
      if (q.type === 'choice') for (const r of this.results) if (r.id !== solo && !r.correct) r.tag = 'Froze the mob';
      // Someone would have beaten the king but for the ice: say whose guess did that.
      if (survived) {
        const lost = mobAns.find((id) => { const a = this.answers.get(id)!; return a.correct && a.iced && Math.max(a.tap!, this.readMs) + pen < sa!.ms; });
        if (lost) blocked = `${nm(lost)} was about to take the crown, but ${nm(this.answers.get(lost)!.iced!)}’s wrong guess froze ${nm(lost)} first.`;
      }
      if (!soloOk && !firstMob && !this.isDon && !this.redrawn.has(LADDER[this.step])) {
        // Nobody got it: same level, new question (once per level, never on double-or-nothing).
        this.ctx.playtest?.record('skill-question', { id: q.id, kind: q.type, level: LADDER[this.step], submitted: this.answers.size, outcome: 'redraw', wrong: this.wrongAnswers() });
        this.redrawn.add(LADDER[this.step]);
        this.outcome = { kind: 'redraw', text: 'Nobody got it! Redraw at the same level.' };
        for (const r of this.results) if (r.points) this.ctx.addScore(r.id, r.points);
        this.ctx.sfx('whoosh');
        this.ctx.narrate('Nobody got that one. New question, same level.', false, 'nobody');
        return this.go('reveal', 6, () => this.ask(LADDER[this.step]), { fixed: true });
      }
      // Mob points.
      const afterSolo = correctOrder.filter((id) => soloOk && this.answers.get(id)!.ms + pen >= sa!.ms);
      for (const r of this.results) {
        if (!r.correct || r.id === solo) continue;
        if (!survived && r.id === firstMob) (r.points = BIG), (r.tag = 'Dethroned!');
        else if (r.id === afterSolo[0]) (r.points = MEDIUM), (r.tag = 'First after');
        else r.points = SMALL;
      }
    }
    if (q.type === 'closest' && !survived && firstMob) {
      const r = this.results.find((x) => x.id === firstMob)!;
      r.points += BIG;
      r.tag = 'Dethroned!';
    }

    // Solo points.
    const sr = this.results.find((r) => r.id === solo);
    if (survived && !this.isDon) {
      const pts = SOLO_PTS[LADDER[this.step]];
      this.streakPts += pts;
      if (sr) (sr.points += pts), (sr.tag = 'Survived');
    }
    for (const r of this.results) if (r.points) this.ctx.addScore(r.id, r.points);
    this.ctx.playtest?.record('skill-question', {
      id: q.id, kind: q.type, level: LADDER[this.step], submitted: this.answers.size, mobSize: mob.length, wrong: this.wrongAnswers(),
      outcome: survived ? 'survived' : 'lost', doubleOrNothing: this.isDon,
      answers: [...this.answers.values()].map(({ correct, ms, tap, iced, err }) => ({ correct, ms, tap, frozen: !!iced, error: err })),
    });
    if (!sr) this.results.push({ id: solo, text: '(no answer)', points: 0 });
    if (q.type === 'closest') this.results.sort((a, b) => this.byCloseness(a.id, b.id));
    else this.results.sort((a, b) => (a.id === solo ? -1 : b.id === solo ? 1 : (a.ms ?? 0) - (b.ms ?? 0)));
    const st = this.stats.get(solo);
    if (st && survived && !this.isDon) st.best = Math.max(st.best, this.step + 1);

    // Who goes next if the run ends here: first mob player to get it (closest: closest mob player).
    this.nextUp = null;
    const nextFrom = q.type === 'closest' ? correctOrder : correctOrder;
    const anim = () => {
      const list = ANIMATIONS.filter((a) => a !== 'guillotine' || this.ctx.settings.guillotine !== false);
      return this.ctx.rng.pick(list);
    };

    if (this.isDon) {
      if (survived) {
        this.ctx.addScore(solo, this.streakPts * 2);
        if (this.stats.has(solo) && this.n >= 3) this.stats.get(solo)!.donWins++;
        this.outcome = { kind: 'don-win', text: `${nm(solo)} doubled it! +${this.streakPts * 2}.${graceSaved ? ` Saved by the mob's ${grace / 1000}-second handicap!` : edgeSaved ? ' Close calls go to the king.' : ''}`, note: blocked };
        this.ctx.sfx('win');
      } else {
        this.outcome = { kind: 'don-lose', by: firstMob, anim: anim(), text: `${nm(solo)} lost the jackpot${firstMob ? ` to ${nm(firstMob)}` : ''}.` };
        if (firstMob) this.stats.get(firstMob)!.dethrones++;
        return this.dethrone(nextFrom);
      }
      this.ctx.narrate(this.outcome.text, false, 'win');
      return this.go('reveal', 8, () => this.nextSolo(nextFrom), { fixed: true });
    }
    if (!survived) {
      this.outcome = { kind: 'dethroned', by: firstMob, anim: anim(), text: firstMob ? `${nm(firstMob)} dethroned ${nm(solo)}!` : `${nm(solo)} fell off the hill.` };
      if (firstMob) this.stats.get(firstMob)!.dethrones++;
      return this.dethrone(nextFrom);
    }
    this.outcome = { kind: 'survived', text: `${nm(solo)} survives! ${this.step + 1} in a row.${graceSaved ? ` Saved by the mob's ${grace / 1000}-second handicap!` : edgeSaved ? ' Close calls go to the king.' : ''}`, note: blocked };
    this.ctx.sfx('correct');
    this.ctx.narrate(this.outcome.text, false, 'good');
    this.go('reveal', 7, () => {
      this.step++;
      if (this.step < LADDER.length) return this.ask(LADDER[this.step]);
      this.nextFromJackpot = nextFrom;
      this.ctx.narrate(`Five in a row! ${nm(solo)}, take the jackpot of ${this.streakPts}, or go double or nothing?`, false, 'greed');
      this.go('jackpot', 15, () => this.jackpot('bank'), { label: 'Decide' });
    }, { fixed: true });
  }
  nextFromJackpot: string[] = [];

  /** The king falls: a full-screen scene on the TV (with its own sounds), then the answer and results. */
  private dethrone(nextFrom: string[]) {
    this.go('dethrone', DETHRONE_TIME, () => this.go('reveal', 8, () => this.nextSolo(nextFrom), { fixed: true }), { fixed: true });
    // Named out loud with the title, not before the hit.
    const seq = this.phaseSeq;
    this.ctx.after(2300, () => this.phaseSeq === seq && this.ctx.narrate(this.outcome!.text, false, 'fall'));
  }

  private jackpot(choice: 'bank' | 'double') {
    this.jackpotChoice = choice;
    const solo = this.solo!;
    if (choice === 'bank') {
      this.ctx.addScore(solo, this.streakPts);
      this.outcome = { kind: 'retired', text: `${this.ctx.name(solo)} retires on the throne. +${this.streakPts}` };
      this.ctx.sfx('win');
      this.ctx.narrate(this.outcome.text, false, 'win');
      return this.go('retired', 7, () => this.nextSolo(this.nextFromJackpot), { fixed: true });
    }
    this.isDon = true;
    this.ask('hard');
  }

  /** For the playtest log: what people wrongly picked or typed, with nothing to show who. A right answer that was refused turns up here. */
  private wrongAnswers() {
    const q = this.q!;
    if (q.type === 'closest') return undefined;
    return anonymous([...this.answers].filter(([id, a]) => !a.correct && !this.ctx.isBot(id)).map(([, a]) => this.show(a.value).slice(0, 40)), this.ctx.ids().map((id) => this.ctx.name(id)));
  }

  private show(v: any): string {
    const q = this.q!;
    if (q.type === 'choice') return q.options[v] ?? '?';
    if (q.type === 'typed') return String(v);
    if (q.kind === 'location') return '📍';
    if (q.kind === 'order') return (v as number[]).map((i) => q.items[i]).join(' → ');
    if (q.kind === 'hilo') return describeMiss(q, v);
    return String(v);
  }

  private end() {
    const ids = this.ctx.ids();
    if (!ids.length) return void this.ctx.cancelGame?.();
    const statOf = (id: string) => this.stats.get(id) ?? { best: 0, dethrones: 0, donWins: 0 };
    const ranked = [...ids].sort((a, b) => (this.ctx.scores.get(b) ?? 0) - (this.ctx.scores.get(a) ?? 0));
    const awards = [];
    const streak = [...ids].sort((a, b) => statOf(b).best - statOf(a).best)[0];
    if (streak && statOf(streak).best) awards.push({ title: 'Longest Reign', playerId: streak, detail: `${statOf(streak).best} in a row`, icon: '👑' });
    const slayer = [...ids].sort((a, b) => statOf(b).dethrones - statOf(a).dethrones)[0];
    if (slayer && statOf(slayer).dethrones) awards.push({ title: 'Kingslayer', playerId: slayer, detail: `${statOf(slayer).dethrones} dethroning${statOf(slayer).dethrones === 1 ? '' : 's'}`, icon: '🗡️' });
    this.go('end');
    const stats = Object.fromEntries(ids.map((id) => [id, [
      { label: 'Longest reign', value: statOf(id).best },
      { label: 'Dethronings', value: statOf(id).dethrones },
    ]]));
    const T = ACHIEVEMENT_TARGETS;
    const achievements = Object.fromEntries(
      ids.map((id) => {
        const list: EarnedAchievement[] = [];
        const s = statOf(id);
        if (ids.length >= 3 && s.best >= T.ks_ladder) list.push({ id: 'ks_five', value: s.best });
        if (ids.length >= 3 && s.donWins >= 1) list.push('ks_double');
        if (s.dethrones) list.push('ks_first');
        if (this.bullseyes.has(id)) list.push('ks_exact');
        if (s.dethrones >= T.ks_slayer_dethrones) list.push({ id: 'ks_slayer', value: s.dethrones });
        return [id, list];
      }),
    );
    const { who, tied } = winners(this.ctx);
    this.ctx.finish({ headline: tied ? `${who} share the crown` : `${who} is King of the Skill`, awards, stats, achievements });
  }

  // ---------- input ----------
  action(id: string, type: string, data: any) {
    if (type === 'pick') {
      if (this.phase !== 'pick' || id !== this.solo) throw new GameError('Not your pick.');
      if (!this.offered.includes(data?.cat)) throw new GameError('Pick one of the offered categories.');
      return this.choose(data.cat);
    }
    if (type === 'jackpot') {
      if (this.phase !== 'jackpot' || id !== this.solo) throw new GameError('Not your call.');
      return this.jackpot(data?.choice === 'double' ? 'double' : 'bank');
    }
    if (type !== 'answer' && type !== 'step') throw new GameError('Unknown action.');
    if (this.phase !== 'question') throw new GameError('No question right now.');
    if (data?.seq !== this.qSeq) throw new GameError('That question is over.');
    if (this.answers.has(id)) throw new GameError('You already answered.');
    const q = this.q!;
    const solo = id === this.solo;
    const ms = Number(data?.ms);
    if (!Number.isFinite(ms) || ms < MIN_MS || ms > this.readMs + this.openMs + 2000 + GRACE_MS) throw new GameError('That answer time is not possible.');
    if (!solo && ms < this.readMs - 100) throw new GameError('Wait for the question to finish.');
    const tapped = Number(data?.tap), tap = Number.isFinite(tapped) ? Math.max(MIN_MS, Math.min(ms, tapped)) : ms;
    const v = data?.value;
    let ans: Ans;
    if ((q.type === 'closest' && q.kind === 'hilo') !== (type === 'step')) throw new GameError('That’s not how this one is answered.');
    if (q.type === 'closest' && q.kind === 'hilo') {
      const picks = this.picks.get(id) ?? [];
      if (data.k !== picks.length || typeof data.up !== 'boolean') throw new GameError('You already answered that one.');
      picks.push(data.up);
      this.picks.set(id, picks);
      if (picks.length < q.items.length - 1) return this.ctx.update();
      ans = { value: picks, ms, at: 0 };
    } else if (q.type === 'choice') {
      const k = clampInt(v, 0, q.options.length - 1);
      if (k == null) throw new GameError('Pick an option.');
      ans = { value: k, ms, at: 0, correct: k === q.answer, tap };
    } else if (q.type === 'typed') {
      const t = String(v ?? '').slice(0, 40).trim();
      if (!t) throw new GameError('Type an answer.');
      ans = { value: t, ms, at: 0, correct: typedMatches(q, t) };
    } else if (q.kind === 'location') {
      const lat = Number(v?.lat),
        lng = Number(v?.lng);
      if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) throw new GameError('Drop a pin on the map.');
      ans = { value: { lat, lng }, ms, at: 0 };
    } else if (q.kind === 'order') {
      const arr = Array.isArray(v) ? v.map(Number) : [];
      if (arr.length !== q.items.length || new Set(arr).size !== arr.length || arr.some((i) => !(i >= 0 && i < q.items.length))) throw new GameError('Put every item in order.');
      ans = { value: arr.map((k) => this.qShuffle[k]), ms, at: 0 };
    } else {
      const x = Number(v);
      if (!Number.isFinite(x) || x < q.min || x > q.max) throw new GameError(`Enter ${q.min}–${q.max}.`);
      ans = { value: x, ms, at: 0 };
    }
    ans.at = this.clock();
    this.answers.set(id, ans);
    if (q.type === 'choice') this.thaw();
    this.ctx.sfx(q.type === 'closest' ? 'submit' : 'buzz');
    if (this.allIn(this.answers)) return this.resolve();
    this.checkClose();
    if (this.phase !== 'question') return;
    this.armBots();
    this.ctx.update();
  }

  advance() {
    if (this.phase === 'pick') this.choose(this.ctx.rng.pick(this.offered));
    else if (this.phase === 'question') this.resolve();
    else if (this.phase === 'jackpot') this.jackpot('bank');
  }

  // ---------- views (no answers leak before the reveal) ----------
  private qView(open = false) {
    const q = this.q;
    if (!q) return null;
    const base: any = { seq: this.qSeq, asked: this.clock() - this.qStart, q: q.q, type: q.type, difficulty: q.difficulty, step: this.step, don: this.isDon, readMs: this.readMs, graceMs: (q.type === 'closest' ? q.kind !== 'location' : this.graceMode) ? this.graceMs : 0 };
    if (q.type === 'choice') base.options = q.options;
    if (q.type === 'closest') {
      base.kind = q.kind;
      if (q.kind === 'hilo') Object.assign(base, { up: q.up, down: q.down, run: q.items.map((x, k) => ({ name: x.name, text: k === 0 || open ? x.text : undefined, higher: open && k ? x.value > q.items[k - 1].value : undefined })) });
      else if (q.kind === 'order') base.items = this.qShuffle.map((i, k) => ({ i: k, label: q.items[i] })); // display position only, never the true index
      else if (q.kind !== 'location') Object.assign(base, { min: q.min, max: q.max, unit: q.kind === 'percent' ? '%' : (q as any).unit });
    }
    return base;
  }
  /** Furthest first. */
  private pinView() {
    return { pins: [...this.answers.keys()].sort(this.byCloseness).reverse().map((id) => ({ id, ...this.answers.get(id)!.value })) };
  }
  private measureView() {
    const q = this.q!, ids = [...this.answers.keys()];
    if (!this.answers.has(this.solo!)) ids.push(this.solo!);
    return {
      scene: 'map', drops: this.drops(), answer: answerText(q), answerPt: (q as any).answer, ...this.pinView(),
      results: ids.sort(this.byCloseness).map((id) => this.answers.has(id) ? { id, text: '📍', miss: describeMiss(q as any, this.answers.get(id)!.value, this.ctx.global.units), points: 0 } : { id, text: '(no answer)', points: 0 }),
    };
  }
  private revealView() {
    const q = this.q!;
    const loc = q.type === 'closest' && q.kind === 'location';
    return {
      answer: answerText(q),
      answerPt: loc ? q.answer : undefined,
      ...(loc ? this.pinView() : {}),
      results: this.results,
      outcome: this.outcome,
    };
  }
  /** Still on the map the pins just landed on, with no dethroning in between. */
  private get mapUp() {
    return this.q?.type === 'closest' && this.q.kind === 'location' && this.answers.size > 1 && this.outcome?.kind !== 'dethroned' && this.outcome?.kind !== 'don-lose';
  }
  private common() {
    return { phase: this.phase, round: this.round, rounds: this.rounds, solo: this.solo, cat: this.cat, catName: CATEGORY_NAMES[this.cat], streak: this.step, streakPts: this.streakPts, scores: Object.fromEntries(this.ctx.scores) };
  }

  screenView() {
    const base: any = this.common();
    switch (this.phase) {
      case 'handoff':
        return { ...base, why: this.why };
      case 'pick':
        return { ...base, offered: this.offered };
      case 'question':
        return { ...base, question: this.qView(), answered: [...this.answers.keys()], wrong: this.q?.type === 'choice' ? [...this.answers].filter(([id, a]) => id !== this.solo && !a.correct).map(([id]) => id) : [], freezeMs: FREEZE_MS, cost: WRONG };
      case 'measure':
        return { ...base, question: this.qView(true), ...this.measureView() };
      case 'dethrone':
        return { ...base, outcome: this.outcome };
      case 'reveal':
      case 'retired':
        // The king held on: the map from before stays up, and only the verdict is new.
        return { ...base, question: this.qView(true), ...this.revealView(), ...(this.phase === 'reveal' && this.mapUp ? { scene: 'map', drops: this.drops() } : {}) };
      case 'jackpot':
        return base;
    }
    return base;
  }

  playerView(id: string) {
    const base: any = { ...this.common(), you: id, isSolo: id === this.solo };
    switch (this.phase) {
      case 'pick':
        return { ...base, offered: id === this.solo ? this.offered : undefined };
      case 'question': {
        const mine = this.answers.get(id), question = this.qView();
        // On a run, each phone sees the numbers it has already guessed at, and how it did.
        if (this.q?.type === 'closest' && this.q.kind === 'hilo') {
          const picks = this.picks.get(id) ?? [], q = this.q;
          question.run = question.run.map((x: any, k: number) => ({ ...x, text: k <= picks.length ? q.items[k].text : undefined }));
          question.marks = hiloMarks(q, picks);
        }
        // Freeze windows (phone ms) caused by wrong mob answers so the phone can grey out.
        const freezes = id === this.solo || this.q?.type !== 'choice' ? [] : [...this.answers].filter(([o, a]) => o !== this.solo && o !== id && !a.correct).map(([by, a]) => ({ ms: a.ms, by }));
        return { ...base, question, kingIn: this.answers.has(this.solo!), froze: id !== this.solo && this.q?.type === 'choice' && !!mine && !mine.correct, cost: WRONG, answered: !!mine, mine: mine ? this.show(mine.value) : null, freezes, freezeMs: FREEZE_MS };
      }
      case 'reveal':
      case 'retired': {
        const r = this.results.find((x) => x.id === id);
        return { ...base, answer: this.q && !(this.q.type === 'closest' && this.q.kind === 'hilo') ? answerText(this.q) : '', mineResult: r ?? null, outcome: this.outcome };
      }
    }
    return base;
  }

  botAct(id: string) {
    const rng = this.ctx.rng;
    if (this.phase === 'pick' && id === this.solo) return this.action(id, 'pick', { cat: rng.pick(this.offered) });
    const dumb = botDumb(this.ctx.global);
    if (this.phase === 'jackpot' && id === this.solo) return this.action(id, 'jackpot', { choice: !dumb && rng.next() < 0.4 ? 'double' : 'bank' });
    if (this.phase !== 'question' || this.answers.has(id)) return;
    if (this.clock() - this.qStart >= this.botTime(id)) this.botAnswer(id);
  }

  /** One plan per bot and question: how long it thinks, how close to the buzzer it cuts it, and whether it will be right. */
  private planFor(id: string) {
    let plan = this.botPlan.get(id);
    if (!plan || plan.seq !== this.qSeq) {
      const rng = this.ctx.rng, q = this.q!;
      const dumb = botDumb(this.ctx.global);
      // Smart: a bit under a typical player. Dumb: a random answer.
      const p = dumb ? 0 : { easy: 0.6, medium: 0.45, hard: 0.3 }[q.difficulty];
      const think = dumb ? 2000 + rng.next() * 2000 : q.type === 'closest' ? 3000 + rng.next() * Math.max(0, this.openMs - 5000) : 1500 + rng.next() * 4500;
      this.botPlan.set(id, (plan = { seq: this.qSeq, think, lead: 200 + rng.next() * 700, right: rng.next() < p }));
    }
    return plan;
  }
  /** When a bot answers, in ms after the question appeared. On multiple choice and typed questions bots hold back until the
   *  last second, so they never beat a person to it; once every person is in, they stop stalling. */
  private botTime(id: string) {
    const plan = this.planFor(id);
    const read = Math.max(this.readMs, this.readEst);
    const end = this.closeAt ? this.closeAt - this.qStart : this.readMs + this.openMs;
    const people = this.ctx.activeIds().filter((p) => !this.ctx.isBot(p));
    if (this.q!.type === 'closest' || !people.length) return Math.min(read + plan.think, end - 200);
    if (people.every((p) => this.answers.has(p))) {
      const last = Math.max(read, ...people.map((p) => this.answers.get(p)!.at - this.qStart));
      return Math.max(this.readMs, Math.min(last + 200 + plan.lead, end - 100));
    }
    return Math.max(this.readMs, end - plan.lead);
  }
  /** Bots' usual turns come seconds apart, too coarse for a last-second answer, so choice and typed questions time each one. */
  private armBots() {
    for (const cancel of this.botTimers) cancel();
    this.botTimers = [];
    if (this.phase !== 'question' || this.q!.type === 'closest') return;
    const seq = this.qSeq;
    for (const id of this.ctx.activeIds()) {
      if (!this.ctx.isBot(id) || this.answers.has(id)) continue;
      this.botTimers.push(
        this.ctx.after(Math.max(0, this.qStart + this.botTime(id) - this.clock()), () => {
          if (this.qSeq === seq && this.phase === 'question' && !this.answers.has(id)) this.botAnswer(id);
        }),
      );
    }
  }

  private botAnswer(id: string) {
    const rng = this.ctx.rng;
    const q = this.q!;
    const dumb = botDumb(this.ctx.global);
    const plan = this.planFor(id);
    const ms = Math.round(Math.max(MIN_MS, Math.min(Math.max(this.clock() - this.qStart, this.botTime(id)), this.readMs + this.openMs + 900)));
    const right = plan.right;
    if (q.type === 'closest' && q.kind === 'hilo') return this.botRun(id, q, ms, dumb ? 0.5 : right ? 1 : 0.55);
    let value: any;
    if (dumb && q.type === 'closest' && q.kind === 'location') value = { lat: -60 + rng.next() * 130, lng: -179 + rng.next() * 358 };
    else if (dumb && q.type === 'closest' && 'min' in q) value = Math.round(q.min + rng.next() * (q.max - q.min));
    else if (q.type === 'choice') value = right ? q.answer : (q.answer + 1 + rng.int(q.options.length - 1)) % q.options.length;
    else if (q.type === 'typed') value = right ? q.answers[0] : 'no idea';
    else if (q.kind === 'location') value = { lat: Math.max(-89, Math.min(89, q.answer.lat + (rng.next() - 0.5) * (right ? 10 : 30))), lng: Math.max(-179, Math.min(179, q.answer.lng + (rng.next() - 0.5) * (right ? 14 : 40))) };
    else if (q.kind === 'order') value = right ? q.items.map((_, i) => this.qShuffle.indexOf(i)) : rng.shuffle(q.items.map((_, i) => i));
    else value = Math.max(q.min, Math.min(q.max, Math.round(q.answer + (rng.next() - 0.5) * (q.max - q.min) * (right ? 0.12 : 0.35))));
    if (q.type === 'closest') value = this.nudge(q, value);
    try {
      this.action(id, 'answer', { seq: this.qSeq, ms, value });
    } catch (e) {
      if (!(e instanceof GameError)) throw e; // a rejected bot answer just misses the question
    }
  }

  /** A bot takes the whole run at once. Like every closest question, it never gets a perfect one. */
  private botRun(id: string, q: HiLo, ms: number, p: number) {
    const rng = this.ctx.rng, truth = hiloTruth(q), picks = truth.map((t) => (rng.next() < p ? t : !t));
    if (picks.every((up, k) => up === truth[k])) { const k = rng.int(picks.length); picks[k] = !picks[k]; }
    try {
      for (let k = this.picks.get(id)?.length ?? 0; k < picks.length; k++) this.action(id, 'step', { seq: this.qSeq, k, up: picks[k], ms });
    } catch (e) {
      if (!(e instanceof GameError)) throw e;
    }
  }

  /** Bots never land a closest question exactly: a bullseye is moved just off. */
  private nudge(q: Extract<KQuestion, { type: 'closest' }>, value: any) {
    if (q.kind === 'hilo') return value; // botRun does its own
    if (q.kind === 'location') return km(q.answer, value) < 80 ? { ...value, lat: q.answer.lat + (q.answer.lat > 0 ? -1.5 : 1.5) } : value;
    if (q.kind === 'order') {
      const order = value as number[];
      return order.every((k, i) => this.qShuffle[k] === i) ? [order[1], order[0], ...order.slice(2)] : order;
    }
    const off = Math.max(1, Math.round((q.max - q.min) * 0.01));
    if (Math.abs(value - q.answer) >= off) return value;
    return q.answer + off <= q.max ? q.answer + off : Math.max(q.min, q.answer - off);
  }

  debug() {
    return { phase: this.phase, round: this.round, solo: this.solo && this.ctx.name(this.solo), cat: this.cat, step: this.step, question: this.q?.q, answer: this.q && answerText(this.q), gone: [...this.gone].map((id) => this.ctx.name(id)) };
  }
}

const SUBJECT_STOP = new Set(['Which', 'What', 'Who', 'Whom', 'Whose', 'When', 'Where', 'How', 'Why', 'This', 'That', 'These', 'Those', 'There', 'The', 'Name', 'In', 'On', 'Of', 'And', 'For', 'With', 'From', 'True', 'False']);
/** Rough subject keys: capitalised words of 4+ letters (titles, characters, places), minus question words. */
function subjectKeys(q: KQuestion): string[] {
  const words = q.q.match(/\b[A-Z][a-zA-Z'’]{3,}/g) ?? [];
  return [...new Set(words.filter((w) => !SUBJECT_STOP.has(w)).map((w) => w.replace(/['’]s$/, '').toLowerCase()))];
}

export const kingskill: GameModule = { id: 'kingskill', create: (ctx) => new KingSkill(ctx) };
