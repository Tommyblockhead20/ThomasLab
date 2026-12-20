// King of the Skill — one player on the hill, everyone else trying to knock them off.
//
// Flow: intro → [per solo turn: handoff → pick (category) → question → reveal → … up to 5 questions →
// jackpot choice (bank or double-or-nothing) → dethroned/retired] × every player × rounds → end.
//
// Timing is measured on each phone (ms from the question appearing to the tap) so network lag does not
// matter. The server rejects impossible times. Assumptions (documented, tweakable here):
//  - Solo points per question survived: easy 100, medium 200, hard 300. The jackpot is the sum of
//    what the streak earned; banking pays it again, double-or-nothing pays double or nothing.
//  - Mob points: Dethroned (first correct and faster than the solo) 400, first correct after the solo 200,
//    any other correct 100. Closest questions pay everyone up to 100 by closeness instead.
//  - Each player answers once per question. On multiple choice, a wrong mob answer freezes the rest of the mob for
//    FREEZE_MS: a frozen player can still lock in, but that answer can't knock the king off (a right one still scores SMALL).
import { botDumb } from '../framework/bots';
import { BANK, CATEGORIES, CATEGORY_NAMES, answerText, closestError, describeMiss, typedMatches, type Difficulty, type KQuestion } from '../../shared/kingskill-rules';
import { BaseGame, GameError, clampInt, type GameContext, type GameModule } from '../framework/game';

const LADDER: Difficulty[] = ['easy', 'easy', 'medium', 'medium', 'hard'];
const SOLO_PTS: Record<Difficulty, number> = { easy: 100, medium: 200, hard: 300 };
const BIG = 400,
  MEDIUM = 200,
  SMALL = 100,
  CLOSE_MAX = 100;
const FREEZE_MS = 1500;
const MIN_MS = 150;
export const ANIMATIONS = ['crown', 'pushed', 'guillotine', 'trapdoor', 'catapult', 'thief'] as const;

type Ans = { value: any; ms: number; correct?: boolean; err?: number; void?: boolean };
type Result = { id: string; text: string; correct?: boolean; ms?: number; miss?: string; points: number; tag?: string; void?: boolean };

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
  private botPlan = new Map<string, { seq: number; at: number; right: boolean }>();
  cat = '';
  step = 0; // index into LADDER
  redrawn = new Set<Difficulty>();
  q: KQuestion | null = null;
  qSeq = 0;
  qShuffle: number[] = []; // order items as shown
  isDon = false;
  readMs = 0;
  windowMs = 0;
  /** Choice/typed: how long the question stays open after the read if nobody is right yet. */
  openMs = 0;
  /** True once the mob's window after the read has passed. */
  windowOver = false;
  answers = new Map<string, Ans>();
  results: Result[] = [];
  outcome: { kind: 'survived' | 'dethroned' | 'redraw' | 'retired' | 'don-win' | 'don-lose'; by?: string; anim?: string; text: string } | null = null;
  streakPts = 0;
  nextUp: string | null = null;
  jackpotChoice: 'bank' | 'double' | null = null;
  used: Set<string>;
  stats = new Map<string, { best: number; dethrones: number }>();

  constructor(ctx: GameContext) {
    super(ctx);
    const n0 = ctx.activeIds().length;
    this.rounds = (Number(ctx.settings.rounds) ? clampInt(ctx.settings.rounds, 1, 3) : null) ?? (n0 <= 5 ? 3 : n0 <= 8 ? 2 : 1);
    this.used = ctx.used('kingskill');
    for (const id of ctx.ids()) this.stats.set(id, { best: 0, dethrones: 0 });
    ctx.narrate('Welcome to King of the Skill. One of you takes the hill and picks a category. Everyone else tries to knock them off.', true);
    this.go('intro', 9, () => this.nextSolo(null), { fixed: true });
  }

  private s(key: string, def: number) {
    const v = Number(this.ctx.settings[key]);
    return Number.isFinite(v) ? v : def;
  }
  private get n() {
    return this.ctx.activeIds().length;
  }

  // ---------- turn order ----------
  private nextSolo(fromCorrect: string[] | null) {
    let left = this.ctx.activeIds().filter((id) => !this.gone.has(id));
    if (!left.length) {
      if (this.round >= this.rounds) return this.end();
      this.round++;
      this.gone.clear();
      left = this.ctx.activeIds();
      fromCorrect = null;
    }
    const worst = this.round > 1 && this.ctx.settings.round2Order === 'worst';
    let pick: string | undefined;
    if (worst) {
      pick = [...left].sort((a, b) => (this.ctx.scores.get(a) ?? 0) - (this.ctx.scores.get(b) ?? 0))[0];
      this.why = `Round ${this.round}: lowest score goes first, so ${this.ctx.name(pick)} is up.`;
    } else {
      pick = fromCorrect?.find((id) => left.includes(id));
      if (pick) this.why = `${this.ctx.name(pick)} got it first, so ${this.ctx.name(pick)}'s up.`;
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
    this.ctx.narrate(this.why);
    this.go('handoff', 5, () => this.startPick(), { fixed: true });
  }

  private startPick() {
    const id = this.solo!;
    const want = this.round === 1 ? 10 : 7;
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
    this.ctx.narrate(`${this.ctx.name(this.solo!)} takes the hill in ${CATEGORY_NAMES[cat]}.`);
    this.ask(LADDER[0]);
  }

  // ---------- questions ----------
  private draw(diff: Difficulty): KQuestion {
    const pool = BANK[this.cat].filter((q) => q.difficulty === diff && !this.used.has(q.id));
    const all = BANK[this.cat].filter((q) => q.difficulty === diff && !this.used.has(`g:${q.id}`));
    const base = pool.length ? pool : all.length ? all : BANK[this.cat].filter((x) => x.difficulty === diff);
    const fresh = base.filter((x) => !subjectKeys(x).some((k) => this.streakKeys.has(k)));
    const q = this.ctx.rng.pick(fresh.length ? fresh : base);
    for (const k of subjectKeys(q)) this.streakKeys.add(k);
    this.used.add(q.id);
    this.used.add(`g:${q.id}`); // g: = this game (pool above can recycle across games but not within one)
    return q;
  }

  private ask(diff: Difficulty) {
    const q = this.draw(diff);
    this.q = q;
    this.qSeq++;
    this.answers.clear();
    this.qStart = Date.now();
    this.results = [];
    this.outcome = null;
    this.qShuffle = q.type === 'closest' && q.kind === 'order' ? this.ctx.rng.shuffle(q.items.map((_, i) => i)) : [];
    const extra = Math.max(0, this.n - 3) * this.s('mobDelay', 300);
    if (q.type === 'closest') {
      this.readMs = 0;
      this.windowMs = this.s('closestTime', 20) * 1000;
    } else {
      // +1 s on top of the reading estimate before the mob can answer.
      this.readMs = Math.min(7000, Math.max(2000, 1200 + 40 * q.q.length + (q.type === 'choice' ? 120 * q.options.join(' ').length / 10 : 0))) + 1000 + extra;
      this.windowMs = (q.type === 'choice' ? this.s('choiceWindow', 2) : this.s('typedWindow', 5)) * 1000;
    }
    // Choice/typed: the mob gets windowMs after the read. If the king has already answered correctly by then, the
    // question closes. Otherwise it stays open and the first correct answer (king or mob) ends it, up to openMs.
    this.openMs = q.type === 'closest' ? this.windowMs : Math.max(this.windowMs, this.s('openTime', 15) * 1000);
    this.windowOver = false;
    const seq = this.qSeq;
    if (q.type !== 'closest')
      this.ctx.after(this.readMs + this.windowMs, () => {
        if (this.qSeq !== seq || this.phase !== 'question') return;
        this.windowOver = true;
        this.checkClose();
      });
    this.ctx.narrate(q.q, true);
    this.go('question', Math.ceil((this.readMs + this.openMs) / 1000) + 1, () => this.resolve(), { fixed: true, label: this.isDon ? 'Double or nothing' : 'Answer' });
  }

  /** Choice/typed: close early once the outcome is settled (see ask). */
  private checkClose() {
    if (this.phase !== 'question' || this.q?.type === 'closest') return;
    const sa = this.answers.get(this.solo!);
    if (sa?.correct) {
      if (this.windowOver) this.resolve();
      return;
    }
    // King wrong or not in yet: the first correct mob answer ends it.
    for (const [id, a] of this.answers) if (id !== this.solo && a.correct && !a.void) return this.resolve();
  }

  /** The solo player's tolerance edge on closest questions: their error is multiplied by (1 - edge). */
  private edge() {
    const e = Math.min(0.5, 0.05 * Math.max(0, this.n - 2) + 0.1);
    return this.isDon ? e / 2 : e;
  }

  private resolve() {
    const q = this.q!;
    const solo = this.solo!;
    const sa = this.answers.get(solo);
    const nm = (id: string) => this.ctx.name(id);
    const mob = this.ctx.activeIds().filter((id) => id !== solo);
    let survived: boolean;
    let firstMob: string | undefined;
    let correctOrder: string[] = [];

    if (q.type === 'closest') {
      for (const a of this.answers.values()) a.err = closestError(q, a.value);
      const soloErr = sa ? sa.err! * (1 - this.edge()) : Infinity;
      const mobRank = mob.filter((id) => this.answers.has(id)).sort((a, b) => this.answers.get(a)!.err! - this.answers.get(b)!.err! || this.answers.get(a)!.ms - this.answers.get(b)!.ms);
      const best = mobRank[0];
      survived = !!sa && (!best || soloErr <= this.answers.get(best)!.err!);
      if (!survived && best) firstMob = best;
      correctOrder = mobRank;
      for (const [id, a] of this.answers) {
        const pts = Math.round(CLOSE_MAX * Math.max(0, 1 - a.err!));
        this.results.push({ id, text: this.show(a.value), miss: describeMiss(q, a.value), points: pts });
      }
    } else {
      // Mob answers in phone-time order; on multiple choice a wrong one freezes the rest of the mob for FREEZE_MS.
      const mobAns = mob.filter((id) => this.answers.has(id)).sort((a, b) => this.answers.get(a)!.ms - this.answers.get(b)!.ms);
      let frozenUntil = -1;
      if (q.type === 'choice') for (const id of mobAns) {
        const a = this.answers.get(id)!;
        if (a.ms < frozenUntil) {
          a.void = true;
          continue;
        }
        if (!a.correct) frozenUntil = a.ms + FREEZE_MS;
      }
      correctOrder = mobAns.filter((id) => this.answers.get(id)!.correct && !this.answers.get(id)!.void);
      const soloOk = !!sa?.correct;
      firstMob = correctOrder[0];
      const beat = firstMob && (!soloOk || this.answers.get(firstMob)!.ms < sa!.ms);
      survived = soloOk && !beat;
      for (const [id, a] of this.answers) this.results.push({ id, text: this.show(a.value), correct: !!a.correct, ms: a.ms, void: a.void, points: 0 });
      if (!soloOk && !firstMob && !this.isDon && !this.redrawn.has(LADDER[this.step])) {
        // Nobody got it: same level, new question (once per level, never on double-or-nothing).
        this.ctx.playtest?.record('skill-question', { kind: q.type, level: LADDER[this.step], submitted: this.answers.size, outcome: 'redraw' });
        this.redrawn.add(LADDER[this.step]);
        this.outcome = { kind: 'redraw', text: 'Nobody got it! Redraw at the same level.' };
        this.ctx.sfx('whoosh');
        this.ctx.narrate('Nobody got that one. New question, same level.');
        return this.go('reveal', 6, () => this.ask(LADDER[this.step]), { fixed: true });
      }
      // Mob points.
      const afterSolo = correctOrder.filter((id) => soloOk && this.answers.get(id)!.ms >= sa!.ms);
      for (const r of this.results) {
        if (!r.correct || r.id === solo) continue;
        if (r.void) (r.points = SMALL), (r.tag = 'Frozen');
        else if (!survived && r.id === firstMob) (r.points = BIG), (r.tag = 'Dethroned!');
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
      kind: q.type, level: LADDER[this.step], submitted: this.answers.size, mobSize: mob.length,
      outcome: survived ? 'survived' : 'lost', doubleOrNothing: this.isDon,
      answers: [...this.answers.values()].map(({ correct, ms, void: frozen, err }) => ({ correct, ms, frozen, error: err })),
    });
    if (!sr) this.results.push({ id: solo, text: '(no answer)', points: 0 });
    this.results.sort((a, b) => (a.id === solo ? -1 : b.id === solo ? 1 : (a.ms ?? 0) - (b.ms ?? 0)));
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
        this.outcome = { kind: 'don-win', text: `${nm(solo)} doubled it! +${this.streakPts * 2}` };
        this.ctx.sfx('win');
      } else {
        this.outcome = { kind: 'don-lose', by: firstMob, anim: anim(), text: `${nm(solo)} lost the jackpot${firstMob ? ` to ${nm(firstMob)}` : ''}.` };
        if (firstMob) this.stats.get(firstMob)!.dethrones++;
        this.ctx.sfx('crash');
      }
      this.ctx.narrate(this.outcome.text);
      return this.go('reveal', 8, () => this.nextSolo(nextFrom), { fixed: true });
    }
    if (!survived) {
      this.outcome = { kind: 'dethroned', by: firstMob, anim: anim(), text: firstMob ? `${nm(firstMob)} dethroned ${nm(solo)}!` : `${nm(solo)} fell off the hill.` };
      if (firstMob) this.stats.get(firstMob)!.dethrones++;
      this.ctx.sfx('crash');
      this.ctx.narrate(this.outcome.text);
      return this.go('reveal', 8, () => this.nextSolo(nextFrom), { fixed: true });
    }
    this.outcome = { kind: 'survived', text: `${nm(solo)} survives! ${this.step + 1} in a row.` };
    this.ctx.sfx('correct');
    this.ctx.narrate(this.outcome.text);
    this.go('reveal', 7, () => {
      this.step++;
      if (this.step < LADDER.length) return this.ask(LADDER[this.step]);
      this.nextFromJackpot = nextFrom;
      this.ctx.narrate(`Five in a row! ${nm(solo)}, take the jackpot of ${this.streakPts}, or go double or nothing?`);
      this.go('jackpot', 15, () => this.jackpot('bank'), { label: 'Decide' });
    }, { fixed: true });
  }
  nextFromJackpot: string[] = [];

  private jackpot(choice: 'bank' | 'double') {
    this.jackpotChoice = choice;
    const solo = this.solo!;
    if (choice === 'bank') {
      this.ctx.addScore(solo, this.streakPts);
      this.outcome = { kind: 'retired', text: `${this.ctx.name(solo)} retires on the throne. +${this.streakPts}` };
      this.ctx.sfx('win');
      this.ctx.narrate(this.outcome.text);
      return this.go('retired', 7, () => this.nextSolo(this.nextFromJackpot), { fixed: true });
    }
    this.isDon = true;
    this.ask('hard');
  }

  private show(v: any): string {
    const q = this.q!;
    if (q.type === 'choice') return q.options[v] ?? '?';
    if (q.type === 'typed') return String(v);
    if (q.kind === 'location') return `${(+v.lat).toFixed(1)}, ${(+v.lng).toFixed(1)}`;
    if (q.kind === 'order') return (v as number[]).map((i) => q.items[i]).join(' → ');
    return String(v);
  }

  private end() {
    const ids = this.ctx.ids();
    const ranked = [...ids].sort((a, b) => (this.ctx.scores.get(b) ?? 0) - (this.ctx.scores.get(a) ?? 0));
    const awards = [];
    const streak = [...ids].sort((a, b) => this.stats.get(b)!.best - this.stats.get(a)!.best)[0];
    if (streak && this.stats.get(streak)!.best) awards.push({ title: 'Longest Reign', playerId: streak, detail: `${this.stats.get(streak)!.best} in a row`, icon: '👑' });
    const slayer = [...ids].sort((a, b) => this.stats.get(b)!.dethrones - this.stats.get(a)!.dethrones)[0];
    if (slayer && this.stats.get(slayer)!.dethrones) awards.push({ title: 'Kingslayer', playerId: slayer, detail: `${this.stats.get(slayer)!.dethrones} dethroning${this.stats.get(slayer)!.dethrones === 1 ? '' : 's'}`, icon: '🗡️' });
    this.go('end');
    const stats = Object.fromEntries(this.ctx.ids().map((id) => [id, [
      { label: 'Longest reign', value: this.stats.get(id)!.best },
      { label: 'Dethronings', value: this.stats.get(id)!.dethrones },
    ]]));
    this.ctx.finish({ headline: `${this.ctx.name(ranked[0])} is King of the Skill`, awards, stats });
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
    if (type !== 'answer') throw new GameError('Unknown action.');
    if (this.phase !== 'question') throw new GameError('No question right now.');
    if (data?.seq !== this.qSeq) throw new GameError('That question is over.');
    if (this.answers.has(id)) throw new GameError('You already answered.');
    const q = this.q!;
    const solo = id === this.solo;
    const ms = Number(data?.ms);
    if (!Number.isFinite(ms) || ms < MIN_MS || ms > this.readMs + this.openMs + 1000) throw new GameError('That answer time is not possible.');
    if (!solo && ms < this.readMs - 100) throw new GameError('Wait for the question to finish.');
    // Frozen by an earlier wrong mob answer (multiple choice only)? The answer still counts for points, not for the knock-off.
    const frozen = !solo && q.type === 'choice' && [...this.answers].some(([oid, a]) => oid !== this.solo && !a.correct && ms >= a.ms && ms < a.ms + FREEZE_MS);
    const v = data?.value;
    let ans: Ans;
    if (q.type === 'choice') {
      const k = clampInt(v, 0, q.options.length - 1);
      if (k == null) throw new GameError('Pick an option.');
      ans = { value: k, ms, correct: k === q.answer, void: frozen || undefined };
    } else if (q.type === 'typed') {
      const t = String(v ?? '').slice(0, 40).trim();
      if (!t) throw new GameError('Type an answer.');
      ans = { value: t, ms, correct: typedMatches(q, t) };
    } else if (q.kind === 'location') {
      const lat = Number(v?.lat),
        lng = Number(v?.lng);
      if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) throw new GameError('Drop a pin on the map.');
      ans = { value: { lat, lng }, ms };
    } else if (q.kind === 'order') {
      const arr = Array.isArray(v) ? v.map(Number) : [];
      if (arr.length !== q.items.length || new Set(arr).size !== arr.length || arr.some((i) => !(i >= 0 && i < q.items.length))) throw new GameError('Put every item in order.');
      ans = { value: arr.map((k) => this.qShuffle[k]), ms };
    } else {
      const x = Number(v);
      if (!Number.isFinite(x) || x < q.min || x > q.max) throw new GameError(`Enter ${q.min}–${q.max}.`);
      ans = { value: x, ms };
    }
    this.answers.set(id, ans);
    this.ctx.sfx(q.type === 'closest' ? 'submit' : 'buzz');
    if (this.allIn(this.answers)) return this.resolve();
    this.checkClose();
    if (this.phase === 'question') this.ctx.update();
  }

  advance() {
    if (this.phase === 'pick') this.choose(this.ctx.rng.pick(this.offered));
    else if (this.phase === 'question') this.resolve();
    else if (this.phase === 'jackpot') this.jackpot('bank');
  }

  // ---------- views (no answers leak before the reveal) ----------
  private qView() {
    const q = this.q;
    if (!q) return null;
    const base: any = { seq: this.qSeq, q: q.q, type: q.type, difficulty: q.difficulty, step: this.step, don: this.isDon, readMs: this.readMs, windowMs: this.windowMs, openMs: this.openMs };
    if (q.type === 'choice') base.options = q.options;
    if (q.type === 'closest') {
      base.kind = q.kind;
      if (q.kind === 'order') base.items = this.qShuffle.map((i, k) => ({ i: k, label: q.items[i] })); // display position only, never the true index
      else if (q.kind !== 'location') Object.assign(base, { min: q.min, max: q.max, unit: q.kind === 'percent' ? '%' : (q as any).unit });
    }
    return base;
  }
  private revealView() {
    const q = this.q!;
    const loc = q.type === 'closest' && q.kind === 'location';
    return {
      answer: answerText(q),
      answerPt: loc ? q.answer : undefined,
      pins: loc ? [...this.answers].map(([id, a]) => ({ id, ...a.value })) : undefined,
      results: this.results,
      outcome: this.outcome,
    };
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
        return { ...base, question: this.qView(), answered: [...this.answers.keys()] };
      case 'reveal':
      case 'retired':
        return { ...base, question: this.qView(), ...this.revealView() };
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
        const mine = this.answers.get(id);
        // Freeze windows (phone ms) caused by wrong mob answers so the phone can grey out.
        const freezes = id === this.solo || this.q?.type !== 'choice' ? [] : [...this.answers].filter(([o, a]) => o !== this.solo && o !== id && !a.correct).map(([, a]) => a.ms);
        return { ...base, question: this.qView(), answered: !!mine, mine: mine ? this.show(mine.value) : null, freezes, freezeMs: FREEZE_MS };
      }
      case 'reveal':
      case 'retired': {
        const r = this.results.find((x) => x.id === id);
        return { ...base, answer: this.q ? answerText(this.q) : '', mineResult: r ?? null, outcome: this.outcome };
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
    const q = this.q!;
    // Bots plan once per question: when they'll "know" it (after reading plus 1.5-6 s of thinking) and whether
    // they'll be right. They only act once that much real time has passed, so the king can't be out-buzzed instantly.
    let plan = this.botPlan.get(id);
    if (!plan || plan.seq !== this.qSeq) {
      // Smart: a bit under a typical player. Dumb: a quick random answer, just so nobody waits on them.
      const p = dumb ? 0 : { easy: 0.6, medium: 0.45, hard: 0.3 }[q.difficulty];
      const think = dumb ? 2000 + rng.next() * 2000 : q.type === 'closest' ? 3000 + rng.next() * Math.max(0, this.openMs - 5000) : 1500 + rng.next() * 4500;
      plan = { seq: this.qSeq, at: Math.min(this.readMs + think, this.readMs + this.openMs - 500), right: rng.next() < p };
      this.botPlan.set(id, plan);
    }
    const elapsed = Date.now() - this.qStart;
    if (elapsed < plan.at) return;
    const ms = Math.max(MIN_MS, Math.min(Math.round(elapsed), this.readMs + this.openMs));
    const right = plan.right;
    let value: any;
    if (dumb && q.type === 'closest' && q.kind === 'location') value = { lat: -60 + rng.next() * 130, lng: -179 + rng.next() * 358 };
    else if (dumb && q.type === 'closest' && 'min' in q) value = Math.round(q.min + rng.next() * (q.max - q.min));
    else if (q.type === 'choice') value = right ? q.answer : (q.answer + 1 + rng.int(q.options.length - 1)) % q.options.length;
    else if (q.type === 'typed') value = right ? q.answers[0] : 'no idea';
    else if (q.kind === 'location') value = { lat: Math.max(-89, Math.min(89, q.answer.lat + (rng.next() - 0.5) * (right ? 10 : 30))), lng: Math.max(-179, Math.min(179, q.answer.lng + (rng.next() - 0.5) * (right ? 14 : 40))) };
    else if (q.kind === 'order') value = right ? q.items.map((_, i) => this.qShuffle.indexOf(i)) : rng.shuffle(q.items.map((_, i) => i));
    else value = Math.max(q.min, Math.min(q.max, Math.round(q.answer + (rng.next() - 0.5) * (q.max - q.min) * (right ? 0.12 : 0.35))));
    try {
      this.action(id, 'answer', { seq: this.qSeq, ms, value });
    } catch (e) {
      if (!(e instanceof GameError)) throw e; // a rejected bot answer just misses the question
    }
  }

  debug() {
    return { phase: this.phase, round: this.round, solo: this.solo && this.ctx.name(this.solo), cat: this.cat, step: this.step, question: this.q?.q, answer: this.q && answerText(this.q), gone: [...this.gone].map((id) => this.ctx.name(id)) };
  }
}

const SUBJECT_STOP = new Set(['Which', 'What', 'Who', 'Whom', 'Whose', 'When', 'Where', 'How', 'Why', 'This', 'That', 'These', 'Those', 'There', 'The', 'Name', 'In', 'On', 'Of', 'And', 'For', 'With', 'From', 'True', 'False']);
/** Rough subject keys: capitalised words of 4+ letters (titles, characters, places), minus question words. */
function subjectKeys(q: KQuestion): string[] {
  const words = q.q.match(/[A-Z][a-zA-Z'’]{3,}/g) ?? [];
  return [...new Set(words.filter((w) => !SUBJECT_STOP.has(w)).map((w) => w.replace(/['’]s$/, '').toLowerCase()))];
}

export const kingskill: GameModule = { id: 'kingskill', create: (ctx) => new KingSkill(ctx) };
