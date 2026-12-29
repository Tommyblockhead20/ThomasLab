// Say Less: one player (or a tag team at 7+) describes a secret using only fill-in sentences and offered words;
// everyone else races to type the answer for what is left in the pot. Whoever gets it joins in with clues of their own, and
// afterwards everyone votes on whose clues helped most. It ends in the Hot Seat: everyone describes a secret of
// their own at once, to whoever is furthest behind. With two teams, a talker from each side describes the same secret and the
// first right answer takes the pot for its team. Templates and word lists live in sayless-content.ts, scoring in shared/.
import { adultOk, adultOnly, type Rating } from '../../shared/types';
import { typedMatches } from '../../shared/kingskill-rules';
import { FIRST_BONUS, HOT, TALKER_SHARE, THANKS_BONUS, WARM_BONUS, HEART_BONUS, hotSeats, hotSecs, potAt, type Bit } from '../../shared/sayless-rules';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import { botDumb } from '../framework/bots';
import { BaseGame, GameError, assignTeams, teamSizes, winners, type GameContext, type GameModule } from '../framework/game';
import { seen } from '../seen';
import { BANK, CAT_NAMES, COUNT_WORDS, LENGTH_AFTER, LETTER_AFTER, SECRETS, SPICY_BANK, TEMPLATES, firstLetter, letterCount, slotsOf, tplKind, usesGuess, wordCount, type Cat, type Secret, type Slot, type Template } from './sayless-content';

type Spice = 'clean' | 'mixed' | 'afterdark';
/** `n`: counts up over the whole game, so lines from different people can be put in order. */
interface Sentence { n: number; by: string; text: string; bits: Bit[]; /** Who tapped the heart on it. */ likes: string[] }
interface Guess { gid: number; by: string; text: string; warm?: boolean }
/** What one describer (or tag team) has to work with. */
interface Desk {
  offered: Secret[];
  secret: Secret | null;
  /** Word choices per blank (word slots plus s, k and l). */
  options: Record<string, string[]>;
  /** The secrets most like this one, best first: the helpful picks for {s}. */
  similar: string[];
  sentences: Sentence[];
  /** The sentence each describer is in the middle of. The TV shows it word by word. */
  drafts: Map<string, { tpl: string; words: string[] }>;
}
interface Turn extends Desk {
  talkers: string[];
  /** Players who got it and now give clues too, each with their own hand of words. */
  helpers: Map<string, Desk>;
  /** Player -> who they said helped most, or null while they are still choosing. Absent if they had nobody to choose between. */
  thanks: Map<string, string | null>;
  guesses: Guess[];
  /** Guesser id -> ms after talking started when they got it. */
  solved: Map<string, number>;
  /** What each guesser took from the pot. */
  won: Map<string, number>;
  points: Map<string, number>;
  warmed: Set<string>;
  close: Set<string>;
  startedAt: number;
}
interface HotSeat {
  seats: string[];
  desks: Map<string, Desk & { solved: { by: string; ms: number } | null }>;
  guesses: Guess[];
  points: Map<string, number>;
  close: Set<string>;
  startedAt: number;
}

const OPTIONS = 12;
const MAX_HINTS = 5;
/** Blanks that can be dealt again. */
const WORD_SLOTS = Object.keys(BANK) as Slot[];
const FRESH_GAP_MS = 4000;
const HOT_WRITE_SECS = 50;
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
  /** Two teams for the whole game, or empty. Everything one of them wins, the whole team gets. */
  private sides: string[][] = [];
  /** The turn is over as soon as anyone gets it. */
  private firstWins = false;
  private turnIdx = -1;
  private t: Turn | null = null;
  private hot: HotSeat | null = null;
  private lastFresh = new Map<string, number>();
  private seen = new Set<string>();
  private lastSay = new Map<string, number>();
  private lastGuess = new Map<string, number>();
  private gidSeq = 0;
  private lineSeq = 0;
  private stat = new Map<string, { correct: number; hot: number; thanked: number; heard: number; fastest: number; guessedTurns: number; talkPts: number; warms: number; likes: number; /** The most people to pick their clues as best on one secret. */ picked: number; mind: boolean; crowd: boolean }>();

  constructor(ctx: GameContext) {
    super(ctx);
    const s = ctx.settings;
    const mature = adultOk(ctx.global.rating);
    const want = String(s.spice ?? 'room');
    this.spice = !mature || want === 'clean' ? 'clean' : want === 'afterdark' || (want === 'room' && adultOnly(ctx.global.rating)) ? 'afterdark' : 'mixed';
    const ids = ctx.ids();
    const n = ids.length;
    const mode = String(s.talkers ?? 'auto');
    if (mode === 'teams' && n >= 4) this.sides = assignTeams(ids, teamSizes(n, 2, 99, 2), ctx.rng, ctx.teamHistory, ctx.forcedTeams);
    const teams = this.sides.length > 0;
    this.firstWins = s.ends === 'first' || (teams && s.ends !== 'all');
    this.tagTeams = n >= 4 && (mode === 'pairs' || (mode === 'auto' && n >= 7));
    const rounds = Number(s.rounds) || (teams ? 2 : this.tagTeams ? 1 : n <= (this.firstWins ? 8 : 4) ? 2 : 1);
    if (teams) {
      // One talker from each side a turn. The smaller team goes round again sooner.
      const [a, b] = this.sides;
      this.groups = Array.from({ length: Math.max(a.length, b.length) * rounds }, (_, i) => [a[i % a.length], b[i % b.length]]);
    } else for (let r = 0; r < rounds; r++) {
      const groups = this.tagTeams
        ? assignTeams(ids, teamSizes(n, 2, 3, Math.floor(n / 2)), ctx.rng, ctx.teamHistory, ctx.forcedTeams)
        : ids.map((id) => [id]);
      this.groups.push(...ctx.rng.shuffle(groups));
    }
    if (ctx.trial) {
      this.go('intro', 1, () => this.startHot(), { fixed: true });
      return;
    }
    this.go('intro', 8, () => this.nextTurn(), { fixed: true });
    ctx.narrate(teams ? 'Say Less, in teams! Both talkers have the same secret. Get your own team to say it first.' : this.tagTeams ? 'Say Less! Tag teams describe, everyone else guesses.' : 'Say Less! Describe your secret with the words you are given.');
  }

  private now() {
    return this.ctx.now?.() ?? Date.now();
  }
  private st(id: string) {
    let s = this.stat.get(id);
    if (!s) this.stat.set(id, (s = { correct: 0, hot: 0, thanked: 0, heard: 0, fastest: 0, guessedTurns: 0, talkPts: 0, warms: 0, likes: 0, picked: 0, mind: false, crowd: false }));
    return s;
  }
  private sideOf(id: string) {
    return this.sides.findIndex((x) => x.includes(id));
  }
  /** Points for a player, or for their whole team. */
  private pay(id: string, pts: number, tally: Map<string, number>) {
    const side = this.sides[this.sideOf(id)];
    for (const x of side ? side.filter((y) => this.ctx.ids().includes(y)) : [id]) {
      tally.set(x, (tally.get(x) ?? 0) + pts);
      this.ctx.addScore(x, pts);
    }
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
    this.startHot();
  }

  /** With two teams, the side that is behind chooses the secret. */
  private picker() {
    const t = this.t!, score = (id: string) => this.ctx.scores.get(id) ?? 0;
    return this.sides.length ? [...t.talkers].sort((a, b) => score(a) - score(b))[0] : null;
  }
  private newDesk(offered: Secret[]): Desk {
    return { offered, secret: null, options: {}, similar: [], sentences: [], drafts: new Map() };
  }
  private startTurn(talkers: string[]) {
    this.t = {
      ...this.newDesk(this.offer()),
      talkers,
      helpers: new Map(),
      thanks: new Map(),
      guesses: [],
      solved: new Map(),
      won: new Map(),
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
  private offer(not: Secret[] = []): Secret[] {
    const used = this.ctx.used('sayless');
    const cats: Cat[] =
      this.spice === 'afterdark'
        ? ['afterdark', 'afterdark', 'afterdark', 'afterdark']
        : this.spice === 'mixed'
          ? [...this.ctx.rng.shuffle(CLEAN).slice(0, 2), 'afterdark', 'afterdark', 'afterdark']
          : this.ctx.rng.shuffle(CLEAN).slice(0, 3);
    const out: Secret[] = [];
    for (const cat of cats) {
      const pool = SECRETS.filter((x) => x.cat === cat && !out.includes(x) && !not.includes(x) && !this.seen.has(x.key));
      const fresh = pool.filter((x) => !used.has(x.key));
      // Once a category runs dry for the session, start it over.
      if (!fresh.length) for (const x of SECRETS) if (x.cat === cat) used.delete(x.key);
      const pick = this.ctx.rng.pick(seen.freshest('sayless', fresh.length ? fresh : pool.length ? pool : SECRETS.filter((x) => x.cat === cat && !out.includes(x) && !not.includes(x)), (x) => x.key));
      out.push(pick);
    }
    return out;
  }

  private choose(key: string) {
    const t = this.t!;
    if (this.phase !== 'pick') return;
    this.take(t, key);
    t.startedAt = this.now();
    const secs = this.talkSecs();
    this.go('talk', secs, () => this.endTurn(), { label: 'Guess it!' });
    this.ctx.sfx('start');
  }

  private take(d: Desk, key: string) {
    const secret = d.offered.find((x) => x.key === key);
    if (!secret) throw new GameError('Pick one of the secrets on offer.');
    d.secret = secret;
    this.seen.add(secret.key);
    this.ctx.used('sayless').add(secret.key);
    seen.add('sayless', [secret.key]);
    this.buildOptions(d, secret);
  }

  /** Each blank's word choices: the secret's helpful words plus decoys, the same for the whole turn. */
  private buildOptions(t: Desk, secret: Secret) {
    const rng = this.ctx.rng;
    const spicy = this.spice !== 'clean';
    const out: Record<string, string[]> = {};
    for (const slot of WORD_SLOTS) out[slot] = this.deal(secret, slot);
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

  /** Up to five helpful words for this blank, hidden among decoys. */
  private deal(secret: Secret, slot: Slot): string[] {
    const rng = this.ctx.rng, spicy = this.spice !== 'clean';
    const others = rng.shuffle(SECRETS.filter((x) => x !== secret && (spicy || x.cat !== 'afterdark'))).slice(0, 8);
    const hints = rng.shuffle(secret.hints[slot] ?? []).slice(0, MAX_HINTS);
    const pool = new Set<string>([...BANK[slot], ...(spicy ? SPICY_BANK[slot] ?? [] : []), ...others.flatMap((x) => x.hints[slot] ?? [])]);
    for (const h of hints) pool.delete(h);
    // Words that give the answer away outright never appear.
    const ban = secret.answers.map((a) => a.toLowerCase());
    const decoys = rng.shuffle([...pool].filter((w) => !ban.some((a) => w.toLowerCase().includes(a) || (a.includes(w.toLowerCase()) && w.length > 3))));
    return rng.shuffle([...hints, ...decoys.slice(0, OPTIONS - hints.length)]);
  }

  private guessList() {
    return this.hot?.guesses ?? this.t?.guesses ?? [];
  }
  /** Why a sentence can't be used yet, or null. In the Hot Seat there is no time to wait. */
  private locked(t: Desk, tpl: Template, by: string): string | null {
    const hot = !!this.hot, letter = hot ? 3 : LETTER_AFTER, length = hot ? 2 : LENGTH_AFTER;
    // What the room has heard so far: helpers pick up where the talker is.
    const heard = this.t ? this.t.sentences.length : t.sentences.length;
    // Every talker opens for themselves; helpers never do.
    const fresh = this.t ? this.isTalker(by) && !this.t.sentences.some((x) => x.by === by) : !heard;
    if (tplKind(tpl) === 'open') return fresh ? null : 'Only to start with';
    if (fresh) return 'Start with an opener';
    if (usesGuess(tpl) && !this.guessList().length) return 'Needs a guess first';
    if (tpl.text.includes('{l}') && heard < letter) return `Unlocks after ${letter} sentences`;
    if (tpl.text.includes('{c}') && heard < length) return `Unlocks after ${length} sentences`;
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
    // A team has its pot already. Alone, whoever got through first shares it with the talker.
    if (solvers.length && !this.sides.length) {
      const pts = this.firstWins ? t.won.get(solvers[0])! : Math.round((TALKER_SHARE * [...t.won.values()].reduce((a, b) => a + b, 0)) / Math.max(1, guessers.length) / 5) * 5;
      for (const id of t.talkers) {
        this.ctx.addScore(id, pts);
        t.points.set(id, (t.points.get(id) ?? 0) + pts);
        const s = this.st(id);
        s.talkPts += pts;
        s.guessedTurns++;
        if (guessers.length >= 3 && solvers.length === guessers.length) s.crowd = true;
      }
    }
    this.go('reveal', 9, () => this.askThanks(), { fixed: true });
    this.ctx.sfx(solvers.length ? 'reveal' : 'lose');
    this.ctx.narrate(this.firstWins && solvers[0] ? `${this.ctx.name(solvers[0])} got it! ${t.secret!.name}.` : `It was ${t.secret!.name}.`, true, solvers.length ? 'good' : 'nobody');
  }

  /** Now that every clue is out, everyone says whose helped most, whether they got it or not. */
  private askThanks() {
    const t = this.t!;
    if (!this.sides.length) for (const id of this.ctx.activeIds()) if (this.voices(t, id).length > 1) t.thanks.set(id, null);
    if (!t.thanks.size) return this.nextTurn();
    this.go('thanks', 25, () => this.showThanks(), { label: 'Best clues' });
    this.ctx.sfx('whoosh');
    this.ctx.narrate('Whose clues helped the most? Vote on your phones.', false, 'vote');
  }
  private showThanks() {
    if (this.phase !== 'thanks') return;
    if (![...this.t!.thanks.values()].some((x) => x)) return this.nextTurn();
    this.go('thanked', 7, () => this.nextTurn(), { fixed: true });
    this.ctx.sfx('coin');
  }

  // ---------- the Hot Seat ----------
  /** Everyone but the players furthest behind picks a secret and writes an opening line. */
  private startHot() {
    this.t = null;
    const ids = this.ctx.activeIds();
    if (this.ctx.settings.finale === false || ids.length < (this.sides.length ? 4 : 3)) return this.end();
    // Last place goes in the seat: it is the biggest chance to catch up.
    const order = this.ctx.rng.shuffle([...ids]).sort((a, b) => (this.ctx.scores.get(a) ?? 0) - (this.ctx.scores.get(b) ?? 0));
    // In teams, one from each side: any secret is anyone's to take.
    const seats = this.sides.length ? this.sides.flatMap((side) => order.find((id) => side.includes(id)) ?? []) : order.slice(0, hotSeats(ids.length)), taken: Secret[] = [];
    this.hot = { seats, desks: new Map(), guesses: [], points: new Map(), close: new Set(), startedAt: 0 };
    for (const id of ids) if (!seats.includes(id)) {
      const offered = this.offer(taken).slice(0, 3);
      taken.push(...offered);
      this.hot.desks.set(id, { ...this.newDesk(offered), solved: null });
    }
    this.go('hotwrite', HOT_WRITE_SECS, () => this.runHot(), { label: 'Opening lines' });
    this.ctx.sfx('sting');
    this.ctx.narrate(`The Hot Seat! ${seats.map((id) => this.ctx.name(id)).join(' and ')}, everyone has a secret for you. Get as many as you can.`, true, 'last');
  }
  private runHot() {
    if (this.phase !== 'hotwrite') return;
    const h = this.hot!;
    for (const [id, d] of h.desks) {
      if (!d.secret) this.take(d, d.offered[0].key);
      if (!d.sentences.length) this.utter(id, d, ...this.autoLine(id, d, true));
      d.drafts.clear();
    }
    h.startedAt = this.now();
    this.go('hot', this.hotTime(), () => this.endHot(), { label: 'Hot Seat' });
    this.ctx.sfx('start');
  }
  private hotTime() {
    return hotSecs(this.hot!.desks.size);
  }
  private endHot() {
    if (this.phase !== 'hot') return;
    const got = [...this.hot!.desks.values()].filter((d) => d.solved).length, of = this.hot!.desks.size;
    this.go('hotreveal', 11, () => this.end(), { fixed: true });
    this.ctx.sfx(got ? 'win' : 'lose');
    this.ctx.narrate(got === of ? `All ${of}! A perfect Hot Seat.` : `${got} out of ${of}. Here is what got away.`, true, got === of ? 'win' : undefined);
  }
  private hotGuess(id: string, text: string) {
    const h = this.hot!;
    h.close.delete(id);
    for (const [owner, d] of h.desks) {
      if (d.solved || !this.matches(d.secret!, text)) continue;
      const ms = Math.max(0, this.now() - h.startedAt);
      const told = HOT.told + Math.round((HOT.quick * Math.max(0, 1 - ms / (this.hotTime() * 1000))) / 5) * 5;
      d.solved = { by: id, ms };
      d.drafts.clear();
      this.pay(id, HOT.seat, h.points);
      // Taken by the other team: their points, not yours.
      if (this.sideOf(id) === this.sideOf(owner) || !this.sides.length) this.pay(owner, told, h.points);
      this.st(id).hot++;
      this.st(owner).guessedTurns++;
      this.st(owner).talkPts += told;
      this.ctx.sfx('correct');
      this.ctx.narrate(`${d.secret!.name}!`, true);
      if ([...h.desks.values()].every((x) => x.solved)) return this.endHot();
      return void this.ctx.update();
    }
    if ([...h.desks.values()].some((d) => !d.solved && this.contains(d.secret!, text))) {
      h.close.add(id);
      return void this.ctx.update(id);
    }
    h.guesses.push({ gid: ++this.gidSeq, by: id, text });
    this.ctx.update();
  }

  // ---------- input ----------
  /** The desk this player is describing from right now. */
  private deskOf(id: string): Desk | null {
    if (this.phase === 'talk') return this.isTalker(id) ? this.t : (this.t!.helpers.get(id) ?? null);
    if (this.phase !== 'hotwrite' && this.phase !== 'hot') return null;
    const d = this.hot!.desks.get(id);
    return d?.secret && !d.solved ? d : null;
  }
  action(id: string, type: string, data: any) {
    const t = this.t;
    if (type === 'pick') {
      if (this.phase === 'hotwrite') {
        const d = this.hot!.desks.get(id);
        if (!d || d.secret) throw new GameError('Not your pick.');
        this.take(d, String(data?.key));
        return void this.ctx.update();
      }
      if (this.phase !== 'pick' || !this.isTalker(id) || (this.picker() ?? id) !== id) throw new GameError('Not your pick.');
      return this.choose(String(data?.key));
    }
    if (type === 'draft' || type === 'say' || type === 'fresh') {
      const d = this.deskOf(id);
      if (!d) throw new GameError(this.phase === 'talk' ? 'Guess it first.' : 'Not now.');
      if (type === 'fresh') return this.fresh(id, d, String(data?.slot) as Slot);
      const words = Array.isArray(data?.words) ? data.words.map(String) : [];
      if (type === 'draft') return this.draft(id, d, data?.tpl == null ? null : String(data.tpl), words);
      if (this.phase === 'hotwrite' && d.sentences.length) throw new GameError('Locked in. Say more once the clock starts.');
      if (this.now() - (this.lastSay.get(id) ?? 0) < SAY_GAP_MS) throw new GameError('Give them a second to read it.');
      return this.say(id, d, String(data?.tpl), words);
    }
    if (type === 'guess') {
      const hot = this.phase === 'hot';
      if (!hot && (!t || this.phase !== 'talk')) throw new GameError('Not now.');
      if (hot && !this.hot!.seats.includes(id)) throw new GameError('Only the Hot Seat guesses now.');
      if (!hot && this.isTalker(id)) throw new GameError('You know it already!');
      if (!this.ctx.ids().includes(id)) throw new GameError('You are watching this one.');
      if (this.now() - (this.lastGuess.get(id) ?? 0) < GUESS_GAP_MS) throw new GameError('Slow down a little.');
      const text = String(data?.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!text) throw new GameError('Type a guess.');
      if (!hot) return this.guess(id, text);
      this.lastGuess.set(id, this.now());
      return this.hotGuess(id, text);
    }
    if (type === 'thank') return this.thank(id, String(data?.id));
    if (type === 'like') return this.like(id, Number(data?.n));
    if (!t || this.phase !== 'talk') throw new GameError('Not now.');
    if (type === 'warm') {
      if (!this.isTalker(id)) throw new GameError('Only the talker can do that.');
      return this.warm(Number(data?.gid));
    }
    throw new GameError('Unknown action.');
  }

  /** The sentence, checked: `words` may stop short of the last blank unless `whole`. */
  private check(by: string, d: Desk, tplId: string, words: string[], whole: boolean): Template {
    const tpl = TEMPLATES.find((x) => x.id === tplId && x.cats.includes(d.secret!.cat));
    if (!tpl) throw new GameError('Pick a sentence.');
    const lock = this.locked(d, tpl, by);
    if (lock) throw new GameError(`${lock}.`);
    const slots = slotsOf(tpl.text);
    if (whole ? words.length !== slots.length : words.length > slots.length) throw new GameError('Fill every blank.');
    words.forEach((w, i) => {
      if (slots[i] === 'g') {
        if (!this.guessList().some((g) => g.text === w)) throw new GameError('Pick one of the guesses.');
      } else if (!d.options[slots[i]]?.includes(w)) throw new GameError('Use the words on offer.');
    });
    return tpl;
  }
  private bits(tpl: Template, words: string[]): Bit[] {
    const slots = slotsOf(tpl.text), out: Bit[] = [];
    tpl.text.split(/\{\w\}/).forEach((text, i) => {
      if (text) out.push({ t: text, k: 'text' });
      if (i >= slots.length) return;
      const w = words[i];
      if (w === undefined) out.push({ t: '', k: 'gap' });
      else out.push({ t: slots[i] === 'g' ? `“${w}”` : w, k: 'blank' });
    });
    const first = out[0];
    if (first?.t) first.t = first.t[0].toUpperCase() + first.t.slice(1);
    return out;
  }
  private draft(id: string, d: Desk, tplId: string | null, words: string[]) {
    if (tplId === null) d.drafts.delete(id);
    else d.drafts.set(id, { tpl: this.check(id, d, tplId, words, false).id, words });
    this.ctx.update();
  }
  private say(id: string, d: Desk, tplId: string, words: string[]) {
    if (d.sentences.length >= MAX_SENTENCES) throw new GameError('That’s plenty of sentences!');
    this.utter(id, d, this.check(id, d, tplId, words, true), words);
    this.lastSay.set(id, this.now());
    this.ctx.sfx('pop');
    if (this.phase === 'hotwrite' && this.allWritten()) {
      const seq = this.phaseSeq;
      this.ctx.after(900, () => this.phaseSeq === seq && this.runHot());
    }
    this.ctx.update();
  }
  private allWritten() {
    const here = new Set(this.ctx.activeIds());
    return [...this.hot!.desks].every(([id, d]) => d.sentences.length > 0 || !here.has(id));
  }
  private utter(id: string, d: Desk, tpl: Template, words: string[]) {
    const bits = this.bits(tpl, words), text = bits.map((b) => b.t).join('');
    d.sentences.push({ n: ++this.lineSeq, by: id, text, bits, likes: [] });
    d.drafts.delete(id);
    // The talker is read aloud. Helpers only take their turn if nothing else is waiting.
    if (this.t) this.ctx.narrate(text, d === this.t);
  }
  /** Another hand of words for one blank. */
  private fresh(id: string, d: Desk, slot: Slot) {
    if (!WORD_SLOTS.includes(slot)) throw new GameError('Those can’t be swapped.');
    if (this.now() - (this.lastFresh.get(id) ?? -1e9) < FRESH_GAP_MS) throw new GameError('One moment, still shuffling.');
    this.lastFresh.set(id, this.now());
    // Words in a half-written sentence stay on offer.
    const keep: string[] = [];
    for (const { tpl, words } of d.drafts.values())
      slotsOf(TEMPLATES.find((x) => x.id === tpl)!.text).forEach((s, i) => { if (s === slot && words[i] && !keep.includes(words[i])) keep.push(words[i]); });
    d.options[slot] = [...keep, ...this.deal(d.secret!, slot).filter((w) => !keep.includes(w))];
    this.ctx.update();
  }
  /** Everyone who has said something the room could have learned from. */
  private voices(t: Turn, not: string) {
    return [...new Set([...t.sentences, ...[...t.helpers.values()].flatMap((d) => d.sentences)].map((x) => x.by))].filter((x) => x !== not);
  }
  private thank(id: string, who: string) {
    const t = this.t;
    if (!t || this.phase !== 'thanks' || !t.thanks.has(id)) throw new GameError('Not now.');
    if (t.thanks.get(id)) throw new GameError('You already picked.');
    if (who === id || !this.voices(t, id).includes(who)) throw new GameError('Pick someone who gave a clue.');
    t.thanks.set(id, who);
    t.points.set(who, (t.points.get(who) ?? 0) + THANKS_BONUS);
    this.ctx.addScore(who, THANKS_BONUS);
    this.st(who).thanked++;
    this.st(who).picked = Math.max(this.st(who).picked, [...t.thanks.values()].filter((x) => x === who).length);
    this.ctx.sfx('blip');
    this.ctx.update();
    this.thanksIn();
  }
  private thanksIn() {
    const t = this.t!, seq = this.phaseSeq;
    if (!this.ctx.activeIds().some((x) => t.thanks.get(x) === null)) this.ctx.after(500, () => this.phaseSeq === seq && this.showThanks());
  }
  private lines(t: Turn) {
    return [...t.sentences, ...[...t.helpers.values()].flatMap((d) => d.sentences)].sort((a, b) => a.n - b.n);
  }
  /** A heart for a clue, or taken back. It pays the author, but only once a secret from each person, so hearting everything they say is no use. */
  private like(id: string, n: number) {
    const t = this.t;
    if (!t || this.phase !== 'talk' || !this.ctx.ids().includes(id)) throw new GameError('Not now.');
    const line = this.lines(t).find((x) => x.n === n);
    if (!line) throw new GameError('That line is gone.');
    if (line.by === id) throw new GameError('You said that one.');
    const on = !line.likes.includes(id), hearts = () => this.lines(t).some((x) => x.by === line.by && x.likes.includes(id)), had = hearts();
    line.likes = on ? [...line.likes, id] : line.likes.filter((x) => x !== id);
    this.st(line.by).likes += on ? 1 : -1;
    if (!this.sides.length && hearts() !== had) this.pay(line.by, had ? -HEART_BONUS : HEART_BONUS, t.points);
    if (on) this.ctx.sfx('blip');
    this.ctx.update();
  }
  private matches(secret: Secret, text: string) {
    // Typos are forgiven by typedMatches (1 letter off from 5 letters, 2 from 9); a stray plural "s" is forgiven at any length.
    const plural = /s$/i.test(text) ? text.slice(0, -1) : `${text}s`;
    return typedMatches({ answers: secret.answers }, text) || typedMatches({ answers: secret.answers, exact: true }, plural);
  }
  /** A guess with the answer inside it, like "pizza place". */
  private contains(secret: Secret, text: string) {
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    return secret.answers.some((a) => norm(a).length >= 4 && norm(text).includes(norm(a)));
  }

  private guess(id: string, text: string) {
    const t = this.t!;
    if (t.solved.has(id)) throw new GameError('You already got it!');
    if (t.guesses.filter((g) => g.by === id).length >= MAX_GUESSES) throw new GameError('Out of guesses this turn.');
    this.lastGuess.set(id, this.now());
    if (this.matches(t.secret!, text)) {
      const ms = Math.max(0, this.now() - t.startedAt), first = t.solved.size === 0;
      // In teams everyone's answer counts for the same share, whatever the size of the team.
      const teams = this.sides.length > 0, mates = teams ? this.guessers().filter((x) => this.sideOf(x) === this.sideOf(id)).length : 1;
      const pot = Math.round(potAt(t.sentences.length, ms, this.talkSecs() * 1000) / (this.firstWins ? 1 : mates) / 5) * 5, pts = pot + (first && !this.firstWins && !teams ? FIRST_BONUS : 0);
      t.solved.set(id, ms);
      t.won.set(id, pot);
      t.close.delete(id);
      this.pay(id, pts, t.points);
      const s = this.st(id);
      s.correct++;
      s.fastest = s.fastest ? Math.min(s.fastest, ms) : ms || 1;
      if (t.sentences.length <= 1 && this.guessers().length >= 2) s.mind = true;
      this.ctx.sfx('correct');
      if (this.firstWins) return this.endTurn();
      const desk = this.newDesk([]);
      desk.secret = t.secret;
      this.buildOptions(desk, t.secret!);
      t.helpers.set(id, desk);
      if (this.allIn(t.solved, this.activeGuessers())) return this.endTurn();
      return void this.ctx.update();
    }
    // A guess that contains the answer stays private, so it can't give it away.
    if (this.contains(t.secret!, text)) {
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
    if (g.warm) return;
    g.warm = true;
    if (this.sides.length) return void this.ctx.update();
    // As many as they like, but it only pays once per player and secret.
    if (!t.warmed.has(g.by)) {
      t.warmed.add(g.by);
      t.points.set(g.by, (t.points.get(g.by) ?? 0) + WARM_BONUS);
      this.ctx.addScore(g.by, WARM_BONUS);
      this.st(g.by).warms++;
    }
    this.ctx.sfx('coin');
    this.ctx.update();
  }

  // ---------- host / leavers / bots ----------
  advance() {
    if (this.phase === 'pick') this.choose(this.t!.offered[0].key);
    else if (this.phase === 'talk') this.endTurn();
    else if (this.phase === 'reveal') this.askThanks();
    else if (this.phase === 'thanks') this.showThanks();
    else if (this.phase === 'thanked' || this.phase === 'intro') this.nextTurn();
    else if (this.phase === 'hotwrite') this.runHot();
    else if (this.phase === 'hot') this.endHot();
    else if (this.phase === 'hotreveal') this.end();
  }

  onLeave() {
    const h = this.hot;
    if (h) {
      if (this.phase !== 'hotwrite' && this.phase !== 'hot') return;
      const here = new Set(this.ctx.activeIds());
      if (!h.seats.some((id) => here.has(id))) return this.phase === 'hot' ? this.endHot() : this.end();
      if (this.phase === 'hotwrite' && this.allWritten()) this.runHot();
      return;
    }
    const t = this.t;
    if (t && this.phase === 'thanks') return this.thanksIn();
    if (!t || (this.phase !== 'pick' && this.phase !== 'talk')) return;
    const act = new Set(this.ctx.activeIds());
    const talkerLeft = !t.talkers.some((id) => act.has(id));
    const noGuessers = !this.activeGuessers().length;
    if (this.phase === 'talk' && (talkerLeft || noGuessers || this.allIn(t.solved, this.activeGuessers()))) this.endTurn();
    else if (this.phase === 'pick' && (talkerLeft || noGuessers)) this.nextTurn();
  }

  /** A sentence that makes sense for the secret: bots talk with it, and it fills in for anyone who ran out of time. */
  private autoLine(id: string, d: Desk, smart: boolean): [Template, string[]] {
    const rng = this.ctx.rng, secret = d.secret!;
    const tpl = rng.pick(TEMPLATES.filter((x) => x.cats.includes(secret.cat) && !this.locked(d, x, id)));
    const said = new Set<string>();
    const words = slotsOf(tpl.text).map((s) => {
      if (s === 'g') return rng.pick(this.guessList().slice(-9)).text;
      if (s === 's') return smart && d.similar.length && rng.chance(0.75) ? rng.pick(d.similar.slice(0, 3)) : rng.pick(d.options.s);
      if (s === 'k') return smart ? COUNT_WORDS[Math.min(wordCount(secret), 5) - 1] : rng.pick(COUNT_WORDS);
      if (s === 'l') return smart ? firstLetter(secret) : rng.pick(d.options.l);
      if (s === 'c') return smart ? String(letterCount(secret)) : rng.pick(d.options.c);
      const left = d.options[s].filter((w) => !said.has(w));
      const helpful = left.filter((w) => secret.hints[s]?.includes(w));
      const w = smart && helpful.length && rng.chance(0.85) ? rng.pick(helpful) : rng.pick(left);
      said.add(w);
      return w;
    });
    return [tpl, words];
  }

  botAct(id: string) {
    const rng = this.ctx.rng, smart = !botDumb(this.ctx.global), t = this.t;
    if (this.hot) return this.botHot(id, smart);
    if (!t) return;
    if (this.phase === 'pick') {
      if (this.isTalker(id) && (this.picker() ?? id) === id) this.choose(rng.pick(t.offered).key);
      return;
    }
    if (this.phase === 'thanks' && t.thanks.get(id) === null) return this.thank(id, rng.pick(this.voices(t, id)));
    if (this.phase !== 'talk') return;
    const secret = t.secret!;
    if (this.isTalker(id)) {
      if (rng.chance(0.3)) {
        const unwarmed = t.guesses.filter((g) => !t.warmed.has(g.by));
        if (unwarmed.length) return this.warm(rng.pick(unwarmed).gid);
      }
      if (!rng.chance(0.6) || t.sentences.length >= MAX_SENTENCES) return;
      const [tpl, words] = this.autoLine(id, t, smart);
      return this.say(id, t, tpl.id, words);
    }
    if (!this.ctx.ids().includes(id)) return;
    if (t.solved.has(id)) {
      const mine = t.helpers.get(id)!;
      if (!rng.chance(0.25) || mine.sentences.length >= 6) return;
      const [tpl, words] = this.autoLine(id, mine, smart);
      return this.say(id, mine, tpl.id, words);
    }
    if (!t.sentences.length || !rng.chance(0.5)) return;
    const p = 0.15 + 0.1 * t.sentences.length;
    const wrong = rng.pick(SECRETS.filter((x) => x.cat === secret.cat && x !== secret));
    this.guess(id, rng.chance(p) ? secret.name : wrong.name);
  }
  private botHot(id: string, smart: boolean) {
    const rng = this.ctx.rng, h = this.hot!, d = h.desks.get(id);
    if (d && !d.secret && this.phase === 'hotwrite') return this.action(id, 'pick', { key: rng.pick(d.offered).key });
    const mine = this.deskOf(id);
    if (mine) {
      if (this.phase === 'hotwrite' ? mine.sentences.length : !rng.chance(0.4)) return;
      const [tpl, words] = this.autoLine(id, mine, smart);
      return this.say(id, mine, tpl.id, words);
    }
    if (this.phase !== 'hot' || !h.seats.includes(id) || !rng.chance(0.7)) return;
    const left = [...h.desks.values()].filter((x) => !x.solved);
    if (!left.length) return;
    const target = rng.pick(left).secret!, wrong = rng.pick(SECRETS.filter((x) => x.cat === target.cat && x !== target));
    this.action(id, 'guess', { text: rng.chance(0.4) ? target.name : wrong.name });
  }

  // ---------- end ----------
  private end() {
    const ids = this.ctx.ids();
    if (!ids.length) return void this.ctx.cancelGame?.();
    this.t = null;
    this.hot = null;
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
    const helper = [...ids].sort((a, b) => s(b).thanked - s(a).thanked)[0];
    if (helper && s(helper).thanked) awards.push({ title: 'Best Supporting Role', playerId: helper, detail: `Thanked ${s(helper).thanked} time${s(helper).thanked > 1 ? 's' : ''}`, icon: '💛' });
    const warm = [...ids].sort((a, b) => s(b).warms - s(a).warms)[0];
    const loved = [...ids].sort((a, b) => s(b).likes - s(a).likes)[0];
    if (loved && s(loved).likes >= 2) awards.push({ title: 'Crowd Pleaser', playerId: loved, detail: `${s(loved).likes} hearts for their lines`, icon: '❤️' });
    if (warm && s(warm).warms >= 2) awards.push({ title: 'Getting Warmer', playerId: warm, detail: `${s(warm).warms} warm guesses`, icon: '🔥' });
    const stats = Object.fromEntries(
      ids.map((id) => [
        id,
        [
          { label: 'Secrets guessed', value: s(id).correct + s(id).hot },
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
        if (s(id).likes >= T.sl_hearts) list.push({ id: 'sl_hearts', value: s(id).likes });
        if (s(id).picked >= T.sl_thanks) list.push({ id: 'sl_thanked', value: s(id).picked });
        return [id, list];
      }),
    );
    this.ctx.finish({ headline: this.sides.length ? this.teamHeadline() : `${winners(this.ctx).who} said the most with the least`, awards, stats, achievements });
  }

  private teamHeadline() {
    const [a, b] = this.sides.map((side) => ({ side, n: Math.max(0, ...side.map((id) => this.ctx.scores.get(id) ?? 0)) }));
    if (a.n === b.n) return 'A dead heat between the teams';
    return `${(a.n > b.n ? a : b).side.map((id) => this.ctx.name(id)).join(', ')} win it for the team`;
  }

  // ---------- views ----------
  private draftBits(d: Desk) {
    return [...d.drafts].map(([by, x]) => ({ by, bits: this.bits(TEMPLATES.find((y) => y.id === x.tpl)!, x.words) }));
  }
  private board() {
    const t = this.t;
    if (!t) return null;
    const reveal = this.phase === 'reveal', votes = this.phase === 'thanks' || this.phase === 'thanked', over = reveal || votes;
    return {
      talkers: t.talkers,
      cat: t.secret ? t.secret.cat : null,
      catName: t.secret ? CAT_NAMES[t.secret.cat] : null,
      sentences: t.sentences,
      drafts: this.draftBits(t),
      // Each helper's newest lines, and the one they are writing.
      helpers: [...t.helpers].map(([id, d]) => ({ id, lines: d.sentences.slice(-3), draft: this.draftBits(d)[0]?.bits ?? null })),
      // Who gave clues, and what they were, to vote on.
      voices: votes ? this.voices(t, '').map((id) => ({ id, lines: this.lines(t).filter((x) => x.by === id) })) : null,
      voted: votes ? [...t.thanks].filter(([, to]) => to).map(([from]) => from) : null,
      voters: t.thanks.size,
      thanks: this.phase === 'thanked' ? [...t.thanks].flatMap(([from, to]) => (to ? [{ from, to }] : [])) : null,
      guesses: t.guesses.slice(-40),
      solved: [...t.solved.keys()],
      won: Object.fromEntries(t.won),
      guesserCount: this.guessers().length,
      turnMs: this.talkSecs() * 1000,
      secret: over ? t.secret!.name : null,
      loved: reveal ? (this.lines(t).filter((x) => x.likes.length).sort((a, b) => b.likes.length - a.likes.length)[0] ?? null) : null,
      results: reveal ? [...t.points.entries()].map(([id, points]) => ({ id, points, ms: t.solved.get(id) ?? null, talker: t.talkers.includes(id) })) : null,
    };
  }
  private hotBoard() {
    const h = this.hot;
    if (!h) return null;
    const over = this.phase === 'hotreveal';
    return {
      seats: h.seats,
      guesses: h.guesses.slice(-20),
      desks: [...h.desks].map(([id, d]) => ({
        id,
        cat: d.secret?.cat ?? null,
        ready: d.sentences.length > 0,
        // Opening lines stay back until the clock starts, so the seat gets no head start.
        sentences: this.phase === 'hotwrite' ? [] : d.sentences.slice(-2),
        drafts: this.phase === 'hot' ? this.draftBits(d) : [],
        solved: d.solved,
        secret: d.solved || over ? (d.secret?.name ?? null) : null,
        points: h.points.get(id) ?? 0,
      })),
      points: Object.fromEntries(h.points),
    };
  }

  screenView() {
    return {
      phase: this.phase,
      turn: this.turnIdx + 1,
      turns: this.groups.length,
      tagTeams: this.tagTeams,
      sides: this.sides,
      firstWins: this.firstWins,
      picker: this.phase === 'pick' ? this.picker() : null,
      spice: this.spice,
      finale: this.ctx.settings.finale !== false,
      offeredCats: this.phase === 'pick' ? this.t!.offered.map((x) => x.cat) : null,
      ...this.board(),
      ...this.hotBoard(),
    };
  }

  debug() {
    return { phase: this.phase, secret: this.t?.secret?.name, talkers: this.t?.talkers, hot: this.hot && Object.fromEntries([...this.hot.desks].map(([id, d]) => [this.ctx.name(id), d.secret?.name])) };
  }
  private deskView(id: string, d: Desk) {
    return {
      mySecret: d.secret!.name,
      myCat: d.secret!.cat,
      templates: TEMPLATES.filter((x) => x.cats.includes(d.secret!.cat)).map((x) => ({ id: x.id, text: x.text, kind: tplKind(x), locked: this.locked(d, x, id) })),
      options: d.options,
      said: d === this.t ? d.sentences.filter((x) => x.by === id).length : this.hot ? d.sentences.length : 1,
      myDraft: d.drafts.get(id) ?? null,
      canSwap: WORD_SLOTS,
    };
  }
  playerView(id: string) {
    const t = this.t, h = this.hot;
    const base: any = { ...this.screenView(), me: id };
    if (t && this.phase === 'talk') base.feed = this.lines(t).slice(-60);
    if (h) {
      const d = h.desks.get(id);
      base.role = h.seats.includes(id) ? 'seat' : d ? 'describer' : 'watcher';
      base.myPoints = h.points.get(id) ?? 0;
      base.close = h.close.has(id);
      if (d) {
        base.offered = d.secret ? null : d.offered.map((x) => ({ key: x.key, name: x.name, cat: x.cat }));
        base.mine = d.solved;
        if (d.secret && this.phase !== 'hotreveal') Object.assign(base, this.deskView(id, d));
      }
      return base;
    }
    if (!t) return base;
    if (this.isTalker(id)) {
      base.role = 'talker';
      base.partners = t.talkers.filter((x) => x !== id);
      if (this.phase === 'pick' && (this.picker() ?? id) === id) base.offered = t.offered.map((x) => ({ key: x.key, name: x.name, cat: x.cat }));
      if (this.phase === 'talk') Object.assign(base, this.deskView(id, t));
    } else {
      base.role = this.ctx.ids().includes(id) ? 'guesser' : 'watcher';
      base.gotIt = t.solved.has(id);
      base.close = t.close.has(id);
      const helper = t.helpers.get(id);
      if (helper && this.phase === 'talk') Object.assign(base, this.deskView(id, helper));
    }
    if (this.phase === 'thanks' && t.thanks.get(id) === null) base.thankWho = this.voices(t, id);
    base.myPoints = t.points.get(id) ?? 0;
    return base;
  }
}

export const sayless: GameModule = { id: 'sayless', create: (ctx) => new SayLess(ctx) };
