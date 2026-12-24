// Say Less: one player (or a tag team at 7+) describes a secret using only fill-in sentences and offered words;
// everyone else races to type the answer. Original templates and word lists live in sayless-content.ts.
import { adultOk, adultOnly, type Rating } from '../../shared/types';
import { typedMatches } from '../../shared/kingskill-rules';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import { botDumb } from '../framework/bots';
import { BaseGame, GameError, assignTeams, teamSizes, type GameContext, type GameModule } from '../framework/game';
import { BANK, CAT_NAMES, COUNT_WORDS, LENGTH_AFTER, LETTER_AFTER, SECRETS, SPICY_BANK, TEMPLATES, firstLetter, letterCount, slotsOf, tplKind, usesGuess, wordCount, type Cat, type Secret, type Slot, type Template } from './sayless-content';

type Spice = 'clean' | 'mixed' | 'afterdark';
interface Sentence { by: string; text: string }
interface Guess { gid: number; by: string; text: string; warm?: boolean }
interface Turn {
  talkers: string[];
  offered: Secret[];
  secret: Secret | null;
  /** Word choices per blank (word slots plus s, k and l). */
  options: Record<string, string[]>;
  /** The secrets most like this one, best first: the helpful picks for {s}. */
  similar: string[];
  sentences: Sentence[];
  guesses: Guess[];
  /** Guesser id -> ms after talking started when they got it. */
  solved: Map<string, number>;
  /** Sentences on the board when each guesser got it. */
  solvedAt: Map<string, number>;
  points: Map<string, number>;
  warmed: Set<string>;
  close: Set<string>;
  startedAt: number;
}

const OPTIONS = 12;
const MAX_HINTS = 5;
const LETTERS = 'ABCDEFGHIJKLMNOPRSTUVW'.split('');
const SAY_GAP_MS = 1200;
const GUESS_GAP_MS = 700;
const MAX_SENTENCES = 30;
const MAX_GUESSES = 60;
const CLEAN: Cat[] = ['thing', 'place', 'person', 'story'];
const DEFAULT_TALK_SECS = 110;

export class SayLess extends BaseGame {
  private spice: Spice;
  private groups: string[][] = [];
  private tagTeams = false;
  private turnIdx = -1;
  private t: Turn | null = null;
  private seen = new Set<string>();
  private lastSay = new Map<string, number>();
  private lastGuess = new Map<string, number>();
  private gidSeq = 0;
  private stat = new Map<string, { correct: number; heard: number; fastest: number; guessedTurns: number; talkPts: number; warms: number; mind: boolean; crowd: boolean }>();

  constructor(ctx: GameContext) {
    super(ctx);
    const s = ctx.settings;
    const mature = adultOk(ctx.global.rating);
    const want = String(s.spice ?? 'room');
    this.spice = !mature || want === 'clean' ? 'clean' : want === 'afterdark' || (want === 'room' && adultOnly(ctx.global.rating)) ? 'afterdark' : 'mixed';
    const ids = ctx.ids();
    const n = ids.length;
    const mode = String(s.talkers ?? 'auto');
    this.tagTeams = n >= 4 && (mode === 'pairs' || (mode === 'auto' && n >= 7));
    const rounds = Number(s.rounds) || (this.tagTeams ? 1 : n <= 4 ? 2 : 1);
    for (let r = 0; r < rounds; r++) {
      const groups = this.tagTeams
        ? assignTeams(ids, teamSizes(n, 2, 3, Math.floor(n / 2)), ctx.rng, ctx.teamHistory, ctx.forcedTeams)
        : ids.map((id) => [id]);
      this.groups.push(...ctx.rng.shuffle(groups));
    }
    this.go('intro', 8, () => this.nextTurn(), { fixed: true });
    ctx.narrate(this.tagTeams ? 'Say Less! Tag teams describe, everyone else guesses.' : 'Say Less! Describe your secret with the words you are given.');
  }

  private now() {
    return this.ctx.now?.() ?? Date.now();
  }
  private st(id: string) {
    let s = this.stat.get(id);
    if (!s) this.stat.set(id, (s = { correct: 0, heard: 0, fastest: 0, guessedTurns: 0, talkPts: 0, warms: 0, mind: false, crowd: false }));
    return s;
  }
  private isTalker(id: string) {
    return !!this.t?.talkers.includes(id);
  }
  private guessers() {
    return this.ctx.ids().filter((id) => !this.isTalker(id));
  }
  private activeGuessers() {
    const act = new Set(this.ctx.activeIds());
    return this.guessers().filter((id) => act.has(id));
  }

  // ---------- turn flow ----------
  private nextTurn() {
    const act = new Set(this.ctx.activeIds());
    while (++this.turnIdx < this.groups.length) {
      const talkers = this.groups[this.turnIdx].filter((id) => act.has(id));
      if (talkers.length && this.ctx.ids().some((id) => act.has(id) && !talkers.includes(id))) return this.startTurn(talkers);
    }
    this.end();
  }

  private startTurn(talkers: string[]) {
    this.t = {
      talkers,
      offered: this.offer(),
      secret: null,
      options: {},
      similar: [],
      sentences: [],
      guesses: [],
      solved: new Map(),
      solvedAt: new Map(),
      points: new Map(),
      warmed: new Set(),
      close: new Set(),
      startedAt: 0,
    };
    this.go('pick', 20, () => this.choose(this.t!.offered[0].key), { label: 'Pick a secret' });
    this.ctx.sfx('whoosh');
  }

  /** Secrets to choose from, never repeating within the session: three clean ones from different categories;
   *  Mixed adds three After Dark picks to two clean ones, and After Dark offers four. */
  private offer(): Secret[] {
    const used = this.ctx.used('sayless');
    const cats: Cat[] =
      this.spice === 'afterdark'
        ? ['afterdark', 'afterdark', 'afterdark', 'afterdark']
        : this.spice === 'mixed'
          ? [...this.ctx.rng.shuffle(CLEAN).slice(0, 2), 'afterdark', 'afterdark', 'afterdark']
          : this.ctx.rng.shuffle(CLEAN).slice(0, 3);
    const out: Secret[] = [];
    for (const cat of cats) {
      const pool = SECRETS.filter((x) => x.cat === cat && !out.includes(x) && !this.seen.has(x.key));
      const fresh = pool.filter((x) => !used.has(x.key));
      // Once a category runs dry for the session, start it over.
      if (!fresh.length) for (const x of SECRETS) if (x.cat === cat) used.delete(x.key);
      const pick = this.ctx.rng.pick(fresh.length ? fresh : pool.length ? pool : SECRETS.filter((x) => x.cat === cat && !out.includes(x)));
      out.push(pick);
    }
    return out;
  }

  private choose(key: string) {
    const t = this.t!;
    if (this.phase !== 'pick') return;
    const secret = t.offered.find((x) => x.key === key);
    if (!secret) throw new GameError('Pick one of the secrets on offer.');
    t.secret = secret;
    this.seen.add(secret.key);
    this.ctx.used('sayless').add(secret.key);
    this.buildOptions(t, secret);
    t.startedAt = this.now();
    const secs = this.talkSecs();
    this.go('talk', secs, () => this.endTurn(), { label: 'Guess it!' });
    this.ctx.sfx('start');
  }

  /** Each blank's word choices: the secret's helpful words plus decoys, the same for the whole turn. */
  private buildOptions(t: Turn, secret: Secret) {
    const rng = this.ctx.rng;
    const spicy = this.spice !== 'clean';
    const out: Record<string, string[]> = {};
    const others = rng.shuffle(SECRETS.filter((x) => x !== secret && (spicy || x.cat !== 'afterdark'))).slice(0, 8);
    for (const slot of Object.keys(BANK) as Slot[]) {
      const hints = rng.shuffle(secret.hints[slot] ?? []).slice(0, MAX_HINTS);
      const pool = new Set<string>([...BANK[slot], ...(spicy ? SPICY_BANK[slot] ?? [] : []), ...others.flatMap((x) => x.hints[slot] ?? [])]);
      for (const h of hints) pool.delete(h);
      // Words that give the answer away outright never appear.
      const ban = secret.answers.map((a) => a.toLowerCase());
      const decoys = rng.shuffle([...pool].filter((w) => !ban.some((a) => w.toLowerCase().includes(a) || a.includes(w.toLowerCase()) && w.length > 3)));
      out[slot] = rng.shuffle([...hints, ...decoys.slice(0, OPTIONS - hints.length)]);
    }
    // {s}: other secrets ranked by shared hint words (same category breaks ties), topped up with random ones.
    const words = (x: Secret) => new Set(Object.values(x.hints).flat());
    const mine = words(secret);
    const ans = new Set(secret.answers.map((a) => a.toLowerCase()));
    const pool = rng.shuffle(SECRETS.filter((x) => x !== secret && (spicy || x.cat !== 'afterdark') && !x.answers.some((a) => ans.has(a.toLowerCase()))));
    const score = (x: Secret) => [...words(x)].filter((w) => mine.has(w)).length * 2 + (x.cat === secret.cat ? 1 : 0);
    const ranked = pool.map((x) => ({ x, s: score(x) })).sort((a, b) => b.s - a.s);
    t.similar = ranked.filter((r) => r.s >= 3).slice(0, 7).map((r) => r.x.name);
    const rest = pool.filter((x) => !t.similar.includes(x.name)).slice(0, OPTIONS - t.similar.length).map((x) => x.name);
    out.s = rng.shuffle([...t.similar, ...rest]);
    out.k = COUNT_WORDS;
    const first = firstLetter(secret);
    out.l = rng.shuffle([first, ...rng.shuffle(LETTERS.map((c) => `“${c}”`).filter((c) => c !== first)).slice(0, OPTIONS - 1)]);
    const n = letterCount(secret);
    const lo = Math.max(2, n - 3 - rng.int(5));
    out.c = Array.from({ length: OPTIONS }, (_, k) => String(lo + k));
    t.options = out;
  }

  /** Why a sentence can't be used yet, or null. */
  private locked(t: Turn, tpl: Template): string | null {
    if (usesGuess(tpl) && !t.guesses.length) return 'Needs a guess first';
    if (tpl.text.includes('{l}') && t.sentences.length < LETTER_AFTER) return `Unlocks after ${LETTER_AFTER} clues`;
    if (tpl.text.includes('{c}') && t.sentences.length < LENGTH_AFTER) return `Unlocks after ${LENGTH_AFTER} clues`;
    return null;
  }

  private talkSecs() {
    return Number(this.ctx.settings.talkTime) || DEFAULT_TALK_SECS;
  }

  private endTurn() {
    if (this.phase !== 'talk') return;
    const t = this.t!;
    const guessers = this.guessers();
    for (const id of guessers) if (this.ctx.ids().includes(id)) this.st(id).heard++;
    const solvers = [...t.solved.keys()];
    if (solvers.length) {
      const frac = solvers.length / Math.max(1, guessers.length);
      const firstAt = Math.min(...[...t.solvedAt.values()]);
      const quick = firstAt <= 3 ? 150 : firstAt <= 5 ? 75 : 0;
      const pts = 100 + Math.round(400 * frac) + quick;
      for (const id of t.talkers) {
        this.ctx.addScore(id, pts);
        t.points.set(id, (t.points.get(id) ?? 0) + pts);
        const s = this.st(id);
        s.talkPts += pts;
        s.guessedTurns++;
        if (guessers.length >= 3 && solvers.length === guessers.length) s.crowd = true;
      }
    }
    this.go('reveal', 8, () => this.nextTurn(), { fixed: true });
    this.ctx.sfx(solvers.length ? 'reveal' : 'lose');
    this.ctx.narrate(`It was ${t.secret!.name}.`, true);
  }

  // ---------- input ----------
  action(id: string, type: string, data: any) {
    const t = this.t;
    if (type === 'pick') {
      if (this.phase !== 'pick' || !this.isTalker(id)) throw new GameError('Not your pick.');
      return this.choose(String(data?.key));
    }
    if (!t || this.phase !== 'talk') throw new GameError('Not now.');
    if (type === 'say') {
      if (!this.isTalker(id)) throw new GameError('Only the talker can describe.');
      const last = this.lastSay.get(id) ?? 0;
      if (this.now() - last < SAY_GAP_MS) throw new GameError('Give them a second to read it.');
      return this.say(id, String(data?.tpl), Array.isArray(data?.words) ? data.words.map(String) : []);
    }
    if (type === 'guess') {
      if (this.isTalker(id)) throw new GameError('You know it already!');
      if (!this.ctx.ids().includes(id)) throw new GameError('You are watching this one.');
      if (this.now() - (this.lastGuess.get(id) ?? 0) < GUESS_GAP_MS) throw new GameError('Slow down a little.');
      return this.guess(id, String(data?.text ?? ''));
    }
    if (type === 'warm') {
      if (!this.isTalker(id)) throw new GameError('Only the talker can do that.');
      return this.warm(Number(data?.gid));
    }
    throw new GameError('Unknown action.');
  }

  private say(id: string, tplId: string, words: string[]) {
    const t = this.t!;
    const tpl = TEMPLATES.find((x) => x.id === tplId && x.cats.includes(t.secret!.cat));
    if (!tpl) throw new GameError('Pick a sentence.');
    const lock = this.locked(t, tpl);
    if (lock) throw new GameError(`${lock}.`);
    if (t.sentences.length >= MAX_SENTENCES) throw new GameError('That’s plenty of clues!');
    const slots = slotsOf(tpl.text);
    if (words.length !== slots.length) throw new GameError('Fill every blank.');
    slots.forEach((s, i) => {
      if (s === 'g') {
        if (!t.guesses.some((g) => g.text === words[i])) throw new GameError('Pick one of the guesses.');
      } else if (!t.options[s]?.includes(words[i])) throw new GameError('Use the words on offer.');
    });
    let i = 0;
    const text = tpl.text.replace(/\{(\w)\}/g, (_, s) => (s === 'g' ? `“${words[i++]}”` : words[i++]));
    t.sentences.push({ by: id, text: text[0].toUpperCase() + text.slice(1) });
    this.lastSay.set(id, this.now());
    this.ctx.sfx('pop');
    this.ctx.update();
  }

  private guess(id: string, raw: string) {
    const t = this.t!;
    const text = raw.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!text) throw new GameError('Type a guess.');
    if (t.solved.has(id)) throw new GameError('You already got it!');
    if (t.guesses.filter((g) => g.by === id).length >= MAX_GUESSES) throw new GameError('Out of guesses this turn.');
    this.lastGuess.set(id, this.now());
    const secret = t.secret!;
    // Typos are forgiven by typedMatches (1 letter off from 5 letters, 2 from 9); a stray plural "s" is forgiven at any length.
    const plural = /s$/i.test(text) ? text.slice(0, -1) : `${text}s`;
    if (typedMatches({ answers: secret.answers }, text) || typedMatches({ answers: secret.answers, exact: true }, plural)) {
      const ms = Math.max(0, this.now() - t.startedAt);
      const turnMs = this.talkSecs() * 1000;
      const first = t.solved.size === 0;
      const pts = 100 + Math.round(200 * Math.max(0, 1 - ms / turnMs)) + (first ? 50 : 0);
      t.solved.set(id, ms);
      t.solvedAt.set(id, t.sentences.length);
      t.close.delete(id);
      t.points.set(id, (t.points.get(id) ?? 0) + pts);
      this.ctx.addScore(id, pts);
      const s = this.st(id);
      s.correct++;
      s.fastest = s.fastest ? Math.min(s.fastest, ms) : ms || 1;
      if (t.sentences.length <= 1 && this.guessers().length >= 2) s.mind = true;
      this.ctx.sfx('correct');
      if (this.allIn(t.solved, this.activeGuessers())) return this.endTurn();
      return void this.ctx.update();
    }
    // A guess that contains the answer (like "pizza place") stays private, so it can't give it away.
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const g = norm(text);
    if (secret.answers.some((a) => norm(a).length >= 4 && g.includes(norm(a)))) {
      t.close.add(id);
      return void this.ctx.update(id);
    }
    t.close.delete(id);
    t.guesses.push({ gid: ++this.gidSeq, by: id, text });
    // The TV reads guesses aloud. Only the newest waiting line is kept, so a flood of guesses never backs up.
    this.ctx.narrate(`${text}?`);
    this.ctx.update();
  }

  private warm(gid: number) {
    const t = this.t!;
    const g = t.guesses.find((x) => x.gid === gid);
    if (!g) throw new GameError('That guess is gone.');
    if (t.warmed.has(g.by)) throw new GameError('You already warmed them this turn.');
    g.warm = true;
    t.warmed.add(g.by);
    t.points.set(g.by, (t.points.get(g.by) ?? 0) + 25);
    this.ctx.addScore(g.by, 25);
    this.st(g.by).warms++;
    this.ctx.sfx('coin');
    this.ctx.update();
  }

  // ---------- host / leavers / bots ----------
  advance() {
    if (this.phase === 'pick') this.choose(this.t!.offered[0].key);
    else if (this.phase === 'talk') this.endTurn();
    else if (this.phase === 'reveal' || this.phase === 'intro') this.nextTurn();
  }

  onLeave() {
    const t = this.t;
    if (!t || (this.phase !== 'pick' && this.phase !== 'talk')) return;
    const act = new Set(this.ctx.activeIds());
    const talkerLeft = !t.talkers.some((id) => act.has(id));
    const noGuessers = !this.activeGuessers().length;
    if (this.phase === 'talk' && (talkerLeft || noGuessers || this.allIn(t.solved, this.activeGuessers()))) this.endTurn();
    else if (this.phase === 'pick' && (talkerLeft || noGuessers)) this.nextTurn();
  }

  botAct(id: string) {
    const t = this.t;
    const rng = this.ctx.rng;
    if (!t) return;
    if (this.phase === 'pick') {
      if (this.isTalker(id)) this.choose(rng.pick(t.offered).key);
      return;
    }
    if (this.phase !== 'talk') return;
    const secret = t.secret!;
    if (this.isTalker(id)) {
      if (rng.chance(0.3)) {
        const unwarmed = t.guesses.filter((g) => !t.warmed.has(g.by));
        if (unwarmed.length) return this.warm(rng.pick(unwarmed).gid);
      }
      if (!rng.chance(0.6) || t.sentences.length >= MAX_SENTENCES) return;
      const tpls = TEMPLATES.filter((x) => x.cats.includes(secret.cat) && !this.locked(t, x));
      const tpl = rng.pick(tpls);
      const smart = !botDumb(this.ctx.global);
      const words = slotsOf(tpl.text).map((s) => {
        if (s === 'g') return rng.pick(t.guesses.slice(-9)).text;
        if (s === 's') return smart && t.similar.length && rng.chance(0.75) ? rng.pick(t.similar.slice(0, 3)) : rng.pick(t.options.s);
        if (s === 'k') return smart ? COUNT_WORDS[Math.min(wordCount(secret), 5) - 1] : rng.pick(COUNT_WORDS);
        if (s === 'l') return smart ? firstLetter(secret) : rng.pick(t.options.l);
        if (s === 'c') return smart ? String(letterCount(secret)) : rng.pick(t.options.c);
        const helpful = t.options[s].filter((w) => secret.hints[s]?.includes(w));
        return smart && helpful.length && rng.chance(0.75) ? rng.pick(helpful) : rng.pick(t.options[s]);
      });
      return this.say(id, tpl.id, words);
    }
    if (!this.ctx.ids().includes(id) || t.solved.has(id) || !rng.chance(0.5)) return;
    const p = 0.15 + 0.1 * t.sentences.length;
    const wrong = rng.pick(SECRETS.filter((x) => x.cat === secret.cat && x !== secret));
    this.guess(id, rng.chance(p) ? secret.name : wrong.name);
  }

  // ---------- end ----------
  private end() {
    const ids = this.ctx.ids();
    if (!ids.length) return void this.ctx.cancelGame?.();
    this.t = null;
    this.go('end');
    const s = (id: string) => this.st(id);
    const ranked = [...ids].sort((a, b) => (this.ctx.scores.get(b) ?? 0) - (this.ctx.scores.get(a) ?? 0));
    const awards = [];
    const talker = [...ids].sort((a, b) => s(b).talkPts - s(a).talkPts)[0];
    if (talker && s(talker).talkPts) awards.push({ title: 'Smoothest Talker', playerId: talker, detail: `${s(talker).talkPts} points describing`, icon: '🗣️' });
    const reader = [...ids].sort((a, b) => s(b).correct - s(a).correct || (s(a).fastest || 1e9) - (s(b).fastest || 1e9))[0];
    if (reader && s(reader).correct) awards.push({ title: 'Mind Reader', playerId: reader, detail: `${s(reader).correct} guessed`, icon: '🔮' });
    const quick = ids.filter((id) => s(id).fastest).sort((a, b) => s(a).fastest - s(b).fastest)[0];
    if (quick) awards.push({ title: 'Quick Draw', playerId: quick, detail: `Got one in ${(s(quick).fastest / 1000).toFixed(1)}s`, icon: '⚡' });
    const warm = [...ids].sort((a, b) => s(b).warms - s(a).warms)[0];
    if (warm && s(warm).warms >= 2) awards.push({ title: 'Getting Warmer', playerId: warm, detail: `${s(warm).warms} warm guesses`, icon: '🔥' });
    const stats = Object.fromEntries(
      ids.map((id) => [
        id,
        [
          { label: 'Secrets guessed', value: s(id).correct },
          { label: 'Your secrets guessed', value: s(id).guessedTurns },
          ...(s(id).fastest ? [{ label: 'Fastest guess (s)', value: +(s(id).fastest / 1000).toFixed(1), lower: true }] : []),
        ],
      ]),
    );
    const T = ACHIEVEMENT_TARGETS;
    const achievements = Object.fromEntries(
      ids.map((id) => {
        const list: EarnedAchievement[] = [];
        if (s(id).mind) list.push('sl_mindreader');
        if (ids.length >= 4 && s(id).crowd) list.push('sl_crowd');
        if (s(id).heard >= T.sl_sweep_turns && s(id).correct >= s(id).heard) list.push({ id: 'sl_sweep', value: s(id).correct });
        return [id, list];
      }),
    );
    this.ctx.finish({ headline: `${this.ctx.name(ranked[0])} said the most with the least`, awards, stats, achievements });
  }

  // ---------- views ----------
  private board() {
    const t = this.t;
    if (!t) return null;
    const reveal = this.phase === 'reveal';
    return {
      talkers: t.talkers,
      cat: t.secret ? t.secret.cat : null,
      catName: t.secret ? CAT_NAMES[t.secret.cat] : null,
      sentences: t.sentences,
      guesses: t.guesses.slice(-40),
      solved: [...t.solved.keys()],
      guesserCount: this.guessers().length,
      secret: reveal ? t.secret!.name : null,
      results: reveal ? [...t.points.entries()].map(([id, points]) => ({ id, points, ms: t.solved.get(id) ?? null, talker: t.talkers.includes(id) })) : null,
    };
  }

  screenView() {
    return {
      phase: this.phase,
      turn: this.turnIdx + 1,
      turns: this.groups.length,
      tagTeams: this.tagTeams,
      spice: this.spice,
      offeredCats: this.phase === 'pick' ? this.t!.offered.map((x) => x.cat) : null,
      ...this.board(),
    };
  }

  playerView(id: string) {
    const t = this.t;
    const base: any = { ...this.screenView(), me: id };
    if (!t) return base;
    if (this.isTalker(id)) {
      base.role = 'talker';
      base.partners = t.talkers.filter((x) => x !== id);
      if (this.phase === 'pick') base.offered = t.offered.map((x) => ({ key: x.key, name: x.name, cat: x.cat }));
      if (this.phase === 'talk') {
        base.mySecret = t.secret!.name;
        base.templates = TEMPLATES.filter((x) => x.cats.includes(t.secret!.cat)).map((x) => ({ id: x.id, text: x.text, kind: tplKind(x), locked: this.locked(t, x) }));
        base.options = t.options;
        base.gap = SAY_GAP_MS;
        base.warmed = [...t.warmed];
      }
    } else {
      base.role = this.ctx.ids().includes(id) ? 'guesser' : 'watcher';
      base.gotIt = t.solved.has(id);
      base.close = t.close.has(id);
    }
    base.myPoints = t.points.get(id) ?? 0;
    return base;
  }
}

export const sayless: GameModule = { id: 'sayless', create: (ctx) => new SayLess(ctx) };
