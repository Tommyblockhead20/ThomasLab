import { GameError, sayLimit, sayThen, type Game, type GameContext, type GameModule } from '../framework/game';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import { blockDistance, boardingTag, canDisembark, hexDistance, isLand, makeAtlas, makeTown, MODES, routeTable, targetTimes, townRoute,
  laterStops, walkingLeg, continueWalk, regionalModeSpeed, type Atlas, type Link, type Mode, type Route, type Site, type Town } from '../../shared/seektopia-atlas';
import { answer, answerOptions, LOCAL_QUESTIONS, makePhoto, makePool, makeRhymeOffer, makeRhymeWords, makeSketch, quietCrop, validCrop, type Crop, questionAvailable, questionDraw, questionReference, REGIONAL_QUESTIONS, RHYME_WORD_COUNT,
  type Distance, type Question, type RhymeOffer } from '../../shared/seektopia-clues';
import { CARD_SPECS, cardFloor, cardValue, CHECK_IN, CLIMB, CURSES, DICE_STEP, WALK_ROLL_SPEEDS, type Card, type CardSpec, type CurseDef, type CurseEffect } from '../../shared/seektopia-cards';
import { botDumb } from '../framework/bots';
import { HiderBrain, SeekerBrain, type BotHost } from './seektopia-bots';
import { seektopiaTour, type TourStep } from '../../shared/seektopia-tour';
import type { NarrationCue } from '../../shared/types';
import type { Annotation, Channel, Decision, HiderView, Phase, Proposal, PublicView, RecordClue, RoundResult, SeektopiaView, TourView } from '../../shared/seektopia-view';
import { UNOPPOSED } from '../../shared/seektopia-view';

const channels: Channel[] = ['move', 'question', 'investigate'];
const modes = Object.keys(MODES) as Mode[];
/** Most card ids one selection may carry (hand size has no hard cap; Double-Lined Coat is rare instead). */
const maxHand = 12;
/** Seconds of travel an errand curse aims for at least, so it is not finished in a couple of steps. */
const ERRAND_MIN = 15;
/** Question rules that compare the hider's spot with the seekers' own (blocked by Quicksilver Shortage). */
const COMPARE = new Set(['warmer', 'closer', 'higher', 'closer-than-gate', 'farther-from-start']);
function check(condition: unknown, message: string): asserts condition { if (!condition) throw new GameError(message); }
/** Carbon Copy may duplicate any card but itself or an extra hand slot. */
const copyable = (c: Card) => c.key !== 'copy' && c.key !== 'limit';
function count(source: Record<string, number>, key: string) { source[key] = (source[key] ?? 0) + 1; }

interface Pending { /** Which search party asked. */ party: number; question: Question; origin: number; later?: number; expires: number; walking: boolean; reward: number; rerolled?: boolean; rhyme?: RhymeOffer & { picked: string[] } }
interface Journey { route: Route; next: number; stopping: boolean; settlementWalk?: boolean }
interface ActiveCurse { def: CurseDef; expires: number; targets: number[]; completed: Set<number>; bridge: Link | null }
interface CurseWalk { def: CurseDef; journey: Journey; steps: number }
/** Curses that send the seekers on an errand before they may ask again: only one runs at a time. */
const OBJECTIVES = ['visit', 'climb', 'water', 'return'];
const HOLD_CONFLICTS = [...OBJECTIVES, 'block-category', 'block-clue', 'jammed', 'dice-turn'];
type Effect<T extends CurseEffect['type']> = Extract<CurseEffect, { type: T }>;
/** Seconds a lone proposal waits for objections before it passes without a majority, so one idle phone can't stop the party. */
/** With two parties: points for everyone in the one that makes the find. */
const FINDER_BONUS = 60;
/** What a hide usually scores between people (head start, search and bonuses), by how many rounds are played. */
const PAR = [1500, 1500, 1400, 1300, 1200, 1050];
/**
 * What belongs to one search party. Every rule below speaks of "the" party; with two of them, `as` loads one party's values,
 * runs the rule and puts them back. Clues, the question in play and the question timer are shared.
 */
const PARTY = ['phase', 'phaseSeq', 'stageStart', 'position', 'previous', 'journey', 'seekArrival', 'visit', 'visitCell', 'inspected', 'inspectedTowns', 'votes', 'pool',
  'gateLock', 'curses', 'errand', 'annotations', 'notesBy', 'notesAt', 'lastDecision', 'botVisited', 'botTowns', 'botAsked', 'seekerBrain', 'easyBrain',
  'lastNeeded', 'lastSeekerKey', 'members'] as const;
interface Draw { cards: Card[]; keep: number; until: number; pausedAt?: number }
interface Metrics {
  questions: Record<string, number>; transport: Record<string, number>; cards: Record<string, number>;
  curses: Record<string, number>; votingDelays: number[]; settlements: number;
}

/** The same journey on a different clock. */
function squeeze(route: Route, start: number, seconds: number): Route {
  const from = route.legs[0]?.start ?? route.depart, k = seconds / Math.max(.01, route.arrive - from), at = (t: number) => start + Math.max(0, t - from) * k;
  return { ...route, depart: start, arrive: start + seconds, legs: route.legs.map(l => ({ ...l, start: at(l.start), end: at(l.end) })) };
}

export class Seektopia implements Game {
  phase: Phase = 'planning';
  phaseSeq = 0;
  /** Who hides, in turn. Everyone, or the few the host picked. */
  private order: string[];
  /** Some players only seek, so seeking has to score too. */
  private someSeek: boolean;
  /** The seekers of the party whose values are loaded. */
  private members: string[] = [];
  /** The other parties' values while they aren't loaded; empty with a single party. */
  private parties: Record<string, unknown>[] = [];
  private at = 0;
  /** Changes when the parties are dealt again or joined, so nothing stale is loaded back. */
  private deal = 0;
  private counted = 0;
  private atlas: Atlas;
  private topology: number;
  private density: number;
  private clockStart: number;
  private clockOffset = 0;
  private rate: number;
  private timerEnd: number | null = null;
  private stageStart = 0;
  private roundStart = 0;
  private searchStart = 0;
  private cap: number | null = null;
  private tickCancel?: () => void;
  private townSpeed: number;
  private get speed() { return regionalModeSpeed('walk', this.townSpeed); }
  private schedule = 1;
  private round = 0;
  private start: number;
  private position: number;
  private previous: number | null = null;
  private journey: Journey | null = null;
  private seekArrival: Mode = 'walk';
  private settlement: number | null = null;
  private hiddenAt: number;
  private hideArrival: Mode = 'walk';
  private hiddenReached: { id: number; mode: Mode }[] = [];
  private trail: RoundResult['trail'] = [];
  private reachable: number[] = [];
  private reachChecked = 0;
  private hidingJourney: Journey | null = null;
  private town: Town | null = null;
  /** The town the seekers are standing in (any settlement), its atlas cell, and when they first entered the hider's town. */
  private visit: Town | null = null;
  private visitCell: number | null = null;
  private entered: number | null = null;
  private regionalPool: Question[] = [];
  private exploring = 0;
  private visited = new Set<number>();
  private localJourney: Journey | null = null;
  private chosen: number | null = null;
  private rotation = 0;
  private pool: Question[] = [];
  private pending: Pending | null = null;
  private clues: RecordClue[] = [];
  private uses: Record<string, number> = {};
  private votes = { move: new Map<string, Proposal>(), question: new Map<string, Proposal>(), investigate: new Map<string, Proposal>() };
  /** Blocks the seekers have walked through during this town visit. */
  private inspected = new Set<number>();
  private inspectedTowns = new Map<number, Set<number>>();
  /** Towns where the seekers asked a local question and learned the hider wasn't there. */
  private rejectedTowns = new Set<number>();
  private questionLock = 0;
  private lockReason = '';
  /** A Stuck Gate roll failed: no entering or leaving town until then. */
  private gateLock = 0;
  private curses: ActiveCurse[] = [];
  /** Questions already asked this round, keyed by question and town (or 'map'); each may be asked once per place. */
  private asked = new Set<string>();
  private answeredShared = new Set<string>();
  /** What the hider last tapped, used when a timer runs out instead of a default. */
  private tentative: { answer?: string; crop?: Crop; keep?: number[]; discard?: number[] } = {};
  /** A regional errand: the seekers walk from the town gate to the building and back. The objective counts on arrival (done); they can travel again once back. */
  private errand: { done: number; back: number; place: string; counted: boolean } | null = null;
  private errandWalks = new Map<string, { seconds: number; place: string }>();
  private curseWalk: CurseWalk | null = null;
  private annotations: Annotation[] = [];
  /** Map markings are kept per map (the open atlas, each town) and come back when the seekers return. */
  private notesBy = new Map<string, Annotation[]>();
  private notesAt = 'map';
  private serial = 0;
  private cardSerial = 0;
  private news: string[] = [];
  private lastDecision = '';
  private result: RoundResult | null = null;
  private deck: CardSpec[] = [];
  private discard: CardSpec[] = [];
  private hand: Card[] = [];
  private handLimit = 6;
  private draws: number[] = [];
  private draw: Draw | null = null;
  private metrics!: Metrics;
  private readonly roundsLog: { result: RoundResult; metrics: Metrics; duration: number; seekers: string[] }[] = [];
  /** Seeking points handed out so far. They are worked out again after every round. */
  private paid = new Map<string, number>();
  private botVisited = new Set<number>();
  /** Smart bot reasoning for this round (public clues only for the seekers). */
  private seekerBrain!: SeekerBrain;
  /** Tracks what easy mode crosses out: like the bot brain, but photos never rule anything out. */
  private easyBrain!: SeekerBrain;
  private hiderBrain!: HiderBrain;
  private botTowns = new Set<number>();
  private botAsked = false;
  private regionalTables = new Map<string, ReturnType<typeof routeTable>>();
  private lastNeeded = 0;
  private lastSeekerKey = '';
  private dead = false;

  constructor(private ctx: GameContext) {
    const ids = ctx.ids();
    const first = ids.find(id => ctx.forcedRoles[id] === 'hider');
    const picked = (ctx.hiders ?? []).filter(id => ids.includes(id)), want = ctx.settings.hiderCount ?? 'auto';
    const many = want === 'all' ? ids.length : Number(want) || (ids.length <= 6 ? ids.length : 4);
    this.order = picked.length ? picked : (first ? [first, ...ids.filter(id => id !== first)] : ctx.rng.shuffle(ids)).slice(0, many);
    this.someSeek = this.order.length < ids.length;
    this.clockStart = this.clock();
    this.rate = 1 / ctx.global.timerScale;
    this.townSpeed = Number(ctx.settings.travel ?? 1);
    this.topology = Number(ctx.settings.regionSize ?? 0);
    this.density = Number(ctx.settings.density ?? 30);
    this.atlas = makeAtlas(Number(ctx.settings.atlasSeed) || ctx.rng.int(2 ** 31), this.scale, this.topology, this.density);
    this.start = this.position = this.hiddenAt = this.atlas.start;
    this.begin();
    this.tourSteps = seektopiaTour(this.atlas.name);
    const seconds = ctx.introSeconds?.(this.tourSteps.reduce((a, s) => a + s.secs, 0)) ?? 0;
    if (seconds) this.startTour(seconds);
    else { this.open(); this.arm(); }
  }

  // ---------- the opening tour ----------
  private tourSteps: TourStep[];
  private tour: TourView | null = null;
  private startTour(seconds: number) {
    this.phase = 'intro';
    this.timerEnd = null;
    this.ctx.fixedTimer(seconds <= 1 ? seconds : this.tourSteps.reduce((a, s, i) => a + sayLimit(s.secs, !i), 1), () => this.endTour());
    // The narrator waits for the game to exist.
    queueMicrotask(() => this.tourStep(0));
  }
  private endTour() {
    if (this.phase !== 'intro' || this.dead) return;
    this.tour = null;
    this.begin();
    this.open();
    this.arm();
    this.ctx.update();
  }
  private tourStep(k: number) {
    if (this.phase !== 'intro' || this.dead) return;
    const { say, at, title, secs } = this.tourSteps[k], now = this.time(), real = secs * this.rate;
    const ride = at === 'hide' || at === 'seek' ? this.exampleRide(at === 'hide' ? 0 : 1, now, real) : null;
    this.tour = { step: k, steps: this.tourSteps.length, at, title, say, route: ride, radius: 5 };
    this.stageStart = now;
    if (at === 'town') {
      const cell = this.atlas.cells.filter(c => c.eligible).sort((a, b) => (a.settlement === 'large town' ? 0 : 1) - (b.settlement === 'large town' ? 0 : 1))[0];
      const town = makeTown(this.atlas, cell), from = town.entrance;
      const spots = town.blocks.filter(b => b.hiding).map(b => ({ b, route: townRoute(town, from, b.id, now, this.townSpeed) })).filter(x => x.route);
      const pick = spots.sort((a, b) => Math.abs(a.route!.legs.length - 5) - Math.abs(b.route!.legs.length - 5))[0];
      if (pick) this.tour = { ...this.tour, town, block: pick.b.id, route: squeeze(pick.route!, now + real * .15, real * .65) };
    }
    // Each step stays up until the voice is done with it.
    sayThen(this.ctx, () => this.phase === 'intro' && !this.dead && this.tour?.step === k, k ? say : 'Welcome to Seektopia. ' + say, secs, k === 0, () => {
      if (k + 1 < this.tourSteps.length) return this.tourStep(k + 1);
      this.ctx.clearTimer();
      this.endTour();
    });
    this.ctx.update();
  }
  /** Somewhere a few stops away on a train, boat or coach, with the timetable hurried up to fit the telling. */
  private exampleRide(nth: number, now: number, seconds: number): Route | null {
    const rides = (['train', 'canal', 'coach', 'ferry'] as Mode[]).flatMap(mode => this.atlas.cells.filter(c => c.eligible)
      .map(c => this.routes(this.start, mode)(c.id, now, this.schedule)).filter((r): r is Route => !!r && r.legs.length >= 3 && r.legs.length <= 9)
      .sort((a, b) => b.legs.length - a.legs.length).slice(0, 1));
    const ride = rides[nth] ?? rides[0];
    return ride ? squeeze(ride, now + seconds * .12, seconds * .7) : null;
  }

  // ---------- commentary ----------
  private quietUntil = 0;
  private late = false;
  private say(text: string, cue?: NarrationCue, quiet = 0) {
    if (this.clock() < this.quietUntil) return;
    this.ctx.narrate(text, false, cue);
    this.quietUntil = this.clock() + quiet * 1000;
  }
  private open() {
    this.late = false;
    this.quietUntil = 0;
    this.say(this.round ? `Round ${this.round + 1}! ${this.ctx.name(this.hider)}, it’s your turn to hide.` : `${this.ctx.name(this.hider)} hides first. Have a look at the map while you can!`, this.round && this.round + 1 === this.order.length ? 'last' : undefined);
  }

  private clock() { return this.ctx.now?.() ?? Date.now(); }
  private time() { return this.clockOffset + (this.clock() - this.clockStart) * this.rate / 1000; }
  private get hider() { return this.order[this.round]; }
  /** The map and the target times go by how many rounds there are. */
  private get scale() { return Math.max(2, Math.min(6, this.order.length)); }
  private get seekers() { return this.ctx.activeIds().filter(id => this.members.includes(id)); }
  private get teams() { return Math.max(1, this.parties.length); }
  private load(i: number) {
    const mine = this as unknown as Record<string, unknown>;
    this.parties[this.at] = Object.fromEntries(PARTY.map(k => [k, mine[k]]));
    Object.assign(mine, this.parties[i]);
    this.at = i;
  }
  /** Runs something for one search party. */
  private as<T>(i: number, run: () => T): T {
    const from = this.at, deal = this.deal;
    if (i === from || i >= this.teams) return run();
    this.load(i);
    try { return run(); } finally { if (deal === this.deal) this.load(from); }
  }
  private each<T>(run: (i: number) => T): T[] {
    const done: T[] = [], deal = this.deal;
    for (let i = 0; i < this.teams && deal === this.deal; i++) done.push(this.as(i, () => run(i)));
    return done;
  }
  private partyOf(id: string) { return Math.max(0, this.each(() => this.members.includes(id)).indexOf(true)); }
  /** Two parties need at least two people each. Left to itself, the game splits a crowd of six or more. */
  private split(): string[][] {
    const all = this.ctx.ids().filter(id => id !== this.hider), want = Number(this.ctx.settings.parties ?? 0);
    if (all.length < 4 || want === 1 || (!want && all.length < 6)) return [all];
    const mixed = this.ctx.rng.shuffle(all), half = Math.ceil(mixed.length / 2);
    return [mixed.slice(0, half), mixed.slice(half)];
  }
  private dealParties() {
    const [mine, ...rest] = this.split(), host = this as unknown as BotHost;
    this.deal++;
    this.at = 0;
    this.members = mine;
    const same = this as unknown as Record<string, unknown>;
    this.parties = !rest.length ? [] : [{}, ...rest.map(members => {
      const easyBrain = new SeekerBrain(host);
      easyBrain.options.ignorePhotos = true;
      return { ...Object.fromEntries(PARTY.map(k => [k, same[k]])), members, inspected: new Set(), inspectedTowns: new Map(), curses: [], annotations: [], notesBy: new Map(),
        votes: { move: new Map(), question: new Map(), investigate: new Map() }, botVisited: new Set(), botTowns: new Set(), seekerBrain: new SeekerBrain(host), easyBrain };
    })];
  }
  /** Everyone back in one party, on the screen of whoever is loaded. */
  private joinParties() {
    if (this.parties.length) {
      this.members = [...this.members, ...this.parties.flatMap((p, i) => (i === this.at ? [] : p.members as string[]))];
      this.parties = [];
      this.at = 0;
    }
    this.deal++;
  }
  private get needed() { return Math.floor(this.seekers.length / 2) + 1; }
  private get local() { return this.phase === 'local' || this.phase === 'reveal'; }
  private get sites(): Site[] { return this.local && this.visit ? this.visit.blocks : this.atlas.cells; }
  private get inHidingTown() { return this.local && this.visitCell === this.settlement; }
  private get distance(): Distance { return this.local ? blockDistance : hexDistance; }
  private get strength() { return Number(this.ctx.settings.curseStrength ?? 1); }
  /** Easy mode marks all places that cannot be the hiding spot. */
  private get easy() { return Number(this.ctx.settings.easy ?? 0) === 1; }
  private ruledOut(): number[] {
    if (this.phase !== 'regional' && this.phase !== 'local') return [];
    this.easyBrain.sync();
    const left = new Set(this.easyBrain.cands());
    // Only hiding spots get crossed out: fields and the entrance were never candidates and already lack the spot dot.
    return this.local ? this.visit!.blocks.filter(b => b.hiding && !left.has(b.id)).map(b => b.id) :
      this.atlas.cells.filter(c => c.settlement && !left.has(c.id)).map(c => c.id);
  }
  private get roundLimit() { return Number(this.ctx.settings.searchCap ?? 0) * 60; }
  private get fast() { return this.ctx.settings.pace === 'fast'; }
  private hideFits = new Map<number, number>();
  /** The head start. "Fit the map" (0) gives just long enough to reach about 40% of hiding towns from where the round starts. */
  private get hidingSeconds() {
    const set = Number(this.ctx.settings.hidingTime ?? 0);
    if (set > 0) return set;
    let fit = this.hideFits.get(this.start);
    if (fit === undefined) {
      const tables = modes.map(mode => this.routes(this.start, mode));
      const times = this.atlas.cells.filter(c => this.canHide(c.id))
        .map(c => Math.min(...tables.map(table => table(c.id, 0, this.schedule)?.arrive ?? Infinity))).filter(Number.isFinite).sort((a, b) => a - b);
      fit = Math.max(45, Math.min(300, Math.round((times[Math.floor(times.length * .4)] ?? 120) / 15) * 15));
      this.hideFits.set(this.start, fit);
    }
    return fit;
  }
  private get searching() { return this.phase === 'regional' || this.phase === 'local'; }
  private answerSeconds(q: Question) {
    if (q.rule === 'photo' || q.rule === 'name-rhyme') return this.fast ? 14 : 20;
    return this.fast ? 7 : 10;
  }

  private begin() {
    const now = this.time();
    this.phase = 'planning';
    this.phaseSeq++;
    this.stageStart = this.roundStart = now;
    this.timerEnd = now + (this.fast ? 15 : 30);
    this.cap = null;
    this.position = this.hiddenAt = this.start;
    this.seekArrival = this.hideArrival = 'walk';
    this.hiddenReached = [];
    this.trail = [];
    this.previous = this.settlement = this.chosen = null;
    this.journey = this.hidingJourney = this.localJourney = null;
    this.town = this.visit = null;
    this.visitCell = this.entered = null;
    this.visited.clear();
    this.rotation = 0;
    this.pool = this.regionalPool = makePool(REGIONAL_QUESTIONS, this.atlas.cells, this.atlas.cells.filter(c => c.eligible && c.id !== this.start), this.atlas.cells[this.start], hexDistance, Number(this.ctx.settings.pool ?? 28), this.ctx.rng);
    this.ctx.playtest?.record('question-pool', { round: this.round + 1, scope: 'regional', pool: this.pool.map(q => q.id) });
    this.pending = this.errand = null;
    this.curseWalk = null;
    this.curses = [];
    this.asked.clear();
    this.answeredShared.clear();
    this.tentative = {};
    this.errandWalks.clear();
    this.questionLock = this.gateLock = 0;
    this.lockReason = '';
    this.rejectedTowns.clear();
    this.clues = [];
    this.uses = {};
    this.inspected = new Set();
    this.inspectedTowns.clear();
    this.clearVotes();
    this.annotations = [];
    this.notesBy.clear();
    this.notesAt = 'map';
    this.news = [];
    this.lastDecision = '';
    this.result = null;
    this.hand = [];
    this.handLimit = 6;
    this.draw = null;
    this.draws = [];
    this.discard = [];
    this.deck = this.makeDeck();
    this.regionalTables.clear();
    this.reachable = this.reachFrom(this.start, this.timerEnd, this.timerEnd + this.hidingSeconds);
    this.reachChecked = now;
    this.botVisited.clear();
    this.botTowns.clear();
    this.metrics = { questions: {}, transport: {}, cards: {}, curses: {}, votingDelays: [], settlements: this.atlas.cells.filter(c => c.eligible).length };
    const host = this as unknown as BotHost;
    this.seekerBrain = new SeekerBrain(host);
    this.easyBrain = new SeekerBrain(host);
    this.easyBrain.options.ignorePhotos = true;
    this.hiderBrain = new HiderBrain(host);
    this.dealParties();
    this.note(this.ctx.name(this.hider) + ' is planning a route from ' + this.atlas.cells[this.start].name + '.');
  }

  private startHiding(now: number) {
    this.each(() => { this.phase = 'hiding'; this.phaseSeq++; this.stageStart = now; });
    this.roundStart = now;
    this.timerEnd = now + this.hidingSeconds;
    this.reachable = this.reachFrom(this.start, now);
    this.reachChecked = now;
    this.note('The head start has begun.');
    this.ctx.sfx('whoosh');
    this.ctx.narrate(this.ctx.name(this.hider) + ' is off! The head start has begun.', true, 'start');
  }

  private canHide(id: number) { return id !== this.start && !!this.atlas.cells[id]?.eligible; }
  private lock(id: number, mode: Mode = id === this.hiddenAt ? this.hideArrival : 'walk') {
    this.settlement = id;
    this.hiddenAt = id;
    this.hidingJourney = null;
    this.town = makeTown(this.atlas, this.atlas.cells[id]);
    this.exploring = this.town.arrivals[mode] ?? this.town.entrance;
    this.visited = new Set([this.exploring]);
  }
  private startRegional(now: number) {
    if (this.settlement === null) {
      const reached = this.hiddenReached.at(-1);
      const fallback = reached?.id ?? this.ctx.rng.pick(this.reachFrom(this.start, this.roundStart).slice(0, 8)) ??
        this.atlas.cells.filter(c => this.canHide(c.id)).sort((a, b) => hexDistance(a, this.atlas.cells[this.start]) - hexDistance(b, this.atlas.cells[this.start]))[0].id;
      this.lock(fallback, reached?.mode ?? 'walk');
    }
    this.each(() => { this.phase = 'regional'; this.phaseSeq++; this.stageStart = now; });
    this.searchStart = now;
    this.timerEnd = null;
    this.cap = this.roundLimit ? now + this.roundLimit : null;
    this.note('The search is on. The dispatch desk is open.');
    this.ctx.sfx('start');
    this.ctx.narrate('The search is on!', true, 'search');
    this.each(() => this.checkVotes(now));
  }
  private freezeHider() {
    if (this.chosen !== null && this.town!.blocks[this.chosen]?.hiding) return;
    const choices = this.town!.blocks.filter(b => b.hiding);
    const origin = this.town!.blocks[this.exploring];
    choices.sort((a, b) => blockDistance(a, origin) - blockDistance(b, origin) || a.id - b.id);
    // People hide where they are standing (or the nearest hiding place to it); a bot that never moved picks at random.
    this.chosen = (this.visited.size > 1 || !this.ctx.isBot(this.hider) ? choices[0] : this.ctx.rng.pick(choices)).id;
  }
  /** Curses tied to the search phase being left (or to places on the old map) end when the seekers enter or leave a town. */
  private shiftCurses(now: number) {
    for (const c of this.curses.filter(c => c.def.scope !== 'both' || c.targets.length || c.bridge)) this.endCurse(c, now, 'phase ended');
  }
  /** The first active curse with this kind of effect. */
  private fx<T extends CurseEffect['type']>(type: T): Effect<T> | undefined {
    return this.curses.find(c => c.def.effect.type === type)?.def.effect as Effect<T> | undefined;
  }
  /** The errand curse in force, if any (the bots read this too). */
  get activeCurse(): ActiveCurse | null { return this.curses.find(c => OBJECTIVES.includes(c.def.effect.type)) ?? null; }
  /** A new location can change a comparison. The rhyme list is a single clue for the whole round. */
  private askKey(q: Question, origin = this.position) { return q.rule === 'name-rhyme' ? q.id : q.id + '@' + (this.local ? this.visitCell + '/' : '') + origin; }
  private swapNotes(key: string) {
    this.notesBy.set(this.notesAt, this.annotations);
    this.notesAt = key;
    this.annotations = this.notesBy.get(key) ?? [];
  }
  /** The party enters at the facility it used to arrive. A question or a lucky find confirms the hiding town. */
  private enterTown(now: number) {
    const cell = this.position;
    this.phase = 'local';
    this.phaseSeq++;
    this.stageStart = now;
    this.visit = makeTown(this.atlas, this.atlas.cells[cell]);
    this.visitCell = cell;
    this.position = this.visit.arrivals[this.seekArrival] ?? this.visit.entrance;
    this.inspected = this.inspectedTowns.get(cell) ?? new Set();
    this.inspected.add(this.position);
    this.inspectedTowns.set(cell, this.inspected);
    this.travelReset();
    this.clearVotes();
    this.shiftCurses(now);
    this.swapNotes('town' + cell);
    this.botVisited.clear();
    this.botAsked = false;
    const carried = new Set(this.regionalPool.filter(q => q.shared).map(q => q.id));
    this.pool = makePool(LOCAL_QUESTIONS, this.visit.blocks, this.visit.blocks.filter(b => b.hiding), this.visit.blocks[this.position], blockDistance, Number(this.ctx.settings.pool ?? 28), this.ctx.rng, this.atlas.cells, carried);
    this.ctx.playtest?.record('question-pool', { round: this.round + 1, scope: 'local', town: cell, pool: this.pool.map(q => q.id) });
    if (cell === this.settlement && this.entered === null) {
      // As in the show, the hider must stay put once the seekers are inside the hiding zone.
      this.freezeHider();
      this.localJourney = null;
      this.entered = now;
    }
    this.note('Entered ' + this.visit.name + ' at ' + this.visit.blocks[this.position].name + '.');
    this.ctx.sfx('open');
    this.say(`They’re going into ${this.visit.name}. Is this the one?`, 'talk');
    if (this.inHidingTown && this.position === this.chosen) this.reveal(now, true);
  }
  private leaveTown(now: number) {
    this.phase = 'regional';
    this.phaseSeq++;
    this.stageStart = now;
    this.position = this.visitCell!;
    this.visit = null;
    this.visitCell = null;
    this.inspected = new Set();
    this.travelReset();
    this.clearVotes();
    this.shiftCurses(now);
    this.swapNotes('map');
    this.botVisited.clear();
    this.pool = this.regionalPool;
    this.note('Left town for the open map.');
    this.say('Back out on the road.', undefined, 4);
  }
  private reveal(now: number, found: boolean) {
    this.freezeHider();
    const finders = this.members, party = this.at, split = this.teams > 1, everyone = this.each(() => this.members).flat();
    if (!this.inHidingTown) {
      this.visit = this.town;
      this.visitCell = this.settlement;
      this.position = this.town!.entrance;
      this.swapNotes('town' + this.settlement);
    }
    // The head start counts toward the hider's time.
    const hiding = Math.round(this.searchStart - this.roundStart);
    const total = Math.round(now - this.searchStart);
    const local = this.entered === null ? 0 : Math.round(now - this.entered);
    this.phase = 'reveal';
    this.phaseSeq++;
    this.stageStart = now;
    this.cap = null;
    this.timerEnd = now + 22;
    this.pending = null;
    // An unanswered question cannot confer a last-second reward. Already-earned draws can still be kept.
    this.finalizeReward(now);
    this.travelReset();
    this.clearVotes();
    for (const c of [...this.curses]) this.endCurse(c, now, 'round ended');
    // Dice time cards are rolled now.
    const bonus = this.hand.filter(c => c.kind === 'time').map(c => c.seconds === undefined ? { ...c, seconds: DICE_STEP * (this.ctx.rng.int(6) + 1) } : c);
    const score = hiding + total + bonus.reduce((sum, c) => sum + c.seconds!, 0);
    this.result = { hider: this.hider, settlement: this.town!.name, spot: this.town!.blocks[this.chosen!].name, spotId: this.chosen!,
      hiding, regional: total - local, local, total, bonus, score, found, trail: this.trail,
      ...(split && found ? { party, finders, finderBonus: FINDER_BONUS } : {}),
    };
    this.joinParties();
    this.roundsLog.push({ result: this.result, metrics: this.metrics, duration: now - this.roundStart, seekers: everyone });
    const log = this.ctx.playtest;
    log?.record('hiding-round', {
      round: this.round + 1, hiderSeat: log.seat(this.hider), atlasSeed: this.atlas.seed,
      settlement: this.settlement, settlementSize: this.atlas.cells[this.settlement!].settlement,
      biome: this.atlas.cells[this.settlement!].biome, blockKind: this.town!.blocks[this.chosen!].kind,
      hidingSeconds: hiding, regionalSeconds: total - local, localSeconds: local,
      bonusSeconds: score - hiding - total, score, found, metrics: this.metrics,
    });
    this.ctx.addScore(this.hider, score);
    this.payFinders();
    this.ctx.sfx(found ? 'win' : 'lose');
    this.ctx.narrate(found ? 'Found! ' + this.ctx.name(this.hider) + ' was hiding at ' + this.result.spot + ', in ' + this.result.settlement + '.' :
      'Nobody found ' + this.ctx.name(this.hider) + '! So, where were they?', true, found ? 'caught' : undefined);
    // The TV plays the hider's journey back first, so where it ends is not given away.
    const seq = this.phaseSeq, there = `At ${this.result.spot}, in ${this.result.settlement}!`;
    if (!found) this.ctx.after(7800 / Math.min(4, this.rate), () => { if (this.phase === 'reveal' && this.phaseSeq === seq && !this.dead) this.ctx.narrate(there, false, 'escaped'); });
    this.note(found ? 'Found at ' + this.result.spot + '!' : 'Time ran out. The hider slipped the net.');
  }
  /**
   * When some players only seek, a round pays its seekers as far above the usual hide as its hider fell below it (and the other way
   * round), so a turn at either is worth about the same. "Usual" is what this match's other hiders managed, helped along by PAR.
   */
  private payFinders() {
    const rounds = this.roundsLog, finds = rounds.filter(r => r.result.found), sum = finds.reduce((t, r) => t + r.result.score, 0), due = new Map<string, number>();
    const prior = PAR[Math.min(PAR.length, this.order.length) - 1], weight = 0.5;
    for (const { result, seekers } of rounds) {
      if (this.someSeek && result.found) {
        const usual = (prior * weight + sum - result.score) / (weight + finds.length - 1);
        result.seekerPoints = Math.max(0, Math.round(2 * usual - result.score));
      }
      for (const id of seekers) due.set(id, (due.get(id) ?? 0) + (result.seekerPoints ?? 0) + (result.finders?.includes(id) ? FINDER_BONUS : 0));
    }
    for (const [id, points] of due) {
      const more = points - (this.paid.get(id) ?? 0);
      if (more) this.ctx.addScore(id, more);
      this.paid.set(id, points);
    }
  }
  private nextRound() {
    if (this.settlement !== null) this.start = this.settlement;
    const present = new Set(this.ctx.ids());
    const next = this.order.findIndex((id, index) => index > this.round && present.has(id));
    if (next >= 0) {
      this.round = next;
      this.begin();
      this.open();
      return;
    }
    this.finishMatch();
  }
  private finishMatch() {
    this.dispose();
    const completed = this.roundsLog.filter(({ result }) => this.ctx.ids().includes(result.hider));
    if (!completed.length) return void this.ctx.cancelGame?.();
    const totals = this.ctx.ids().map(id => ({ id, score: this.ctx.scores.get(id) ?? 0 }));
    const best = Math.max(...totals.map(t => t.score));
    const winners = totals.filter(t => t.score === best).map(t => t.id);
    const found = (id: string) => completed.filter(({ result }) => result.hider !== id && result.found).length;
    const achievements = Object.fromEntries(this.ctx.ids().map(id => {
      const earned: EarnedAchievement[] = [];
      if (this.roundsLog.length > 1 && winners.includes(id)) earned.push('sk_win');
      for (const { result, metrics } of this.roundsLog) {
        const cast = Object.entries(metrics.curses).reduce((n, [key, k]) => n + (key.endsWith(':cast') ? k : 0), 0);
        if (result.hider === id && cast >= ACHIEVEMENT_TARGETS.sk_curses) earned.push({ id: 'sk_curse', value: cast });
        if (result.hider === id && result.score >= ACHIEVEMENT_TARGETS.sk_long_hide_score) earned.push({ id: 'sk_long_hide', value: result.score });
        if (result.hider !== id && result.found && result.total <= ACHIEVEMENT_TARGETS.sk_fast_find_mins * 60) earned.push({ id: 'sk_fast_find', value: result.total });
      }
      return [id, earned];
    }));
    this.ctx.finish({
      headline: winners.map(id => this.ctx.name(id)).join(' & ') + (winners.length === 1 ? ' wins Seektopia!' : ' share the win!'),
      verdict: this.someSeek ? 'Hiders score a point for every second they lasted. Seekers score more the sooner they find someone.' :
        'Scores count one point per second from the head start to the find, plus retained time bonuses.',
      awards: [],
      achievements,
      stats: Object.fromEntries([...this.ctx.ids().filter(id => !this.roundsLog.some(r => r.result.hider === id)).map(id =>
        [id, [{ label: 'Hiders found', value: found(id) }, { label: 'Rounds spent seeking', value: completed.length }]]), ...this.roundsLog.map(({ result }) => [result.hider, [
        { label: 'Hiding score', value: result.score }, { label: 'Head start seconds', value: result.hiding }, { label: 'Regional seconds', value: result.regional },
        { label: 'Local seconds', value: result.local }, { label: 'Hiding place', value: result.spot + ', ' + result.settlement },
      ]])]),
    });
  }

  private note(text: string) { this.news = [text, ...this.news].slice(0, 8); }
  private clearVotes(channel?: Channel) { for (const key of channel ? [channel] : channels) this.votes[key].clear(); }
  private travelReset() { this.journey = null; this.previous = null; }
  private makeDeck() {
    const copies = { time: 6, power: 3, curse: this.strength ? 2 : 0 };
    // Extra hand slots have no cap, so the deck holds only two.
    return this.ctx.rng.shuffle(CARD_SPECS.flatMap(spec => Array<CardSpec>(spec.key === 'limit' ? 2 : copies[spec.kind]).fill(spec)));
  }
  private take(countCards: number): Card[] {
    const result: Card[] = [];
    for (let i = 0; i < countCards; i++) {
      if (!this.deck.length) {
        this.deck = this.ctx.rng.shuffle(this.discard);
        this.discard = [];
      }
      // A curse already in hand (or in this draw) is not dealt again until it has left the hand.
      const held = new Set([...this.hand, ...result, ...(this.draw?.cards ?? [])].filter(c => c.kind === 'curse').map(c => c.key));
      let at = this.deck.length - 1;
      while (at >= 0 && this.deck[at].kind === 'curse' && held.has(this.deck[at].key)) at--;
      if (at < 0) break;
      const [spec] = this.deck.splice(at, 1);
      result.push({ ...spec, uid: ++this.cardSerial });
      count(this.metrics.cards, 'draw:' + spec.kind);
    }
    return result;
  }
  private bin(cards: Card[]) {
    for (const { uid: _uid, ...spec } of cards) this.discard.push(spec);
  }
  private nextDraw(now: number) {
    // Draws wait until the question window is over, so the hider is never answering and choosing cards at once.
    if (this.draw || this.pending || !this.draws.length) return;
    const cards = this.take(this.draws.shift()!);
    const seconds = this.fast ? 7 + 10 * (cards.length - 1) : 10 + 15 * (cards.length - 1);
    this.draw = cards.length ? { cards, keep: 1, until: now + seconds } : null;
    this.tentative.keep = this.tentative.discard = undefined;
  }
  /** Keeping fewer than offered (even none) is allowed only when the hand has no room for them all. */
  private keepOk(ids: number[]) {
    const draw = this.draw!;
    return ids.length === draw.keep || (ids.length < draw.keep && this.hand.length + draw.keep > this.handLimit);
  }
  private keep(ids: number[], discard: number[], now: number) {
    const draw = this.draw!;
    const wants = draw.cards.filter(c => ids.includes(c.uid));
    const spent = this.hand.filter(c => discard.includes(c.uid));
    check(this.keepOk(ids) && wants.length === ids.length && spent.length === discard.length, 'Select the required number of cards to keep.');
    check(this.hand.length - spent.length + wants.length <= this.handLimit, 'Discard enough cards to make room in your hand.');
    this.bin([...spent, ...draw.cards.filter(c => !ids.includes(c.uid))]);
    this.hand = [...this.hand.filter(c => !discard.includes(c.uid)), ...wants];
    for (const c of wants) count(this.metrics.cards, 'keep:' + c.kind);
    this.draw = null;
    this.nextDraw(now);
  }
  private autoKeep(now: number) {
    if (!this.draw) { this.nextDraw(now); return; }
    // Out of time: the hider's last taps stand if they add up to a legal keep.
    const t = this.tentative, picked = t.keep?.filter(uid => this.draw!.cards.some(c => c.uid === uid)) ?? [];
    if (picked.length && this.keepOk(picked)) {
      const marked = (t.discard ?? []).filter(uid => this.hand.some(c => c.uid === uid));
      if (this.hand.length - marked.length + picked.length <= this.handLimit) { this.keep(picked, marked, now); return; }
    }
    const wants = (t.keep && picked.length ? this.draw.cards.filter(c => picked.includes(c.uid)) : this.draw.cards.slice().sort((a, b) => cardValue(b) - cardValue(a))).slice(0, this.draw.keep);
    // Out of time: drop the smallest time bonuses first, then random other cards.
    const bonus = (c: Card) => c.kind !== 'time' ? Infinity : c.seconds ?? DICE_STEP * 3.5;
    const marked = new Set(t.discard ?? []);
    const shuffled = this.hand.map(c => ({ c, r: Math.random() })).sort((a, b) => +marked.has(b.c.uid) - +marked.has(a.c.uid) || bonus(a.c) - bonus(b.c) || a.r - b.r).map(x => x.c);
    const spent = shuffled.slice(0, Math.max(0, this.hand.length + wants.length - this.handLimit));
    this.keep(wants.map(c => c.uid), spent.map(c => c.uid), now);
  }
  private finalizeReward(now: number) {
    while (this.draw || this.draws.length) this.autoKeep(now);
  }
  private startAnswer(now: number) {
    if (this.draw && this.draw.pausedAt === undefined) this.draw.pausedAt = now;
  }
  private resumeDraw(now: number) {
    if (this.draw?.pausedAt !== undefined) {
      this.draw.until += now - this.draw.pausedAt;
      delete this.draw.pausedAt;
    }
  }
  private startQuestion(question: Question, origin: number, now: number, reward: number, rerolled = false) {
    const walking = question.rule === 'warmer';
    this.pending = { party: this.at, question, origin, expires: walking ? Infinity : now + this.answerSeconds(question), walking, reward, rerolled };
    if (!walking) this.startAnswer(now);
    else this.resumeDraw(now);
    this.ctx.sfx('select');
    this.say(rerolled ? `Swapped! Now it’s: ${question.text}` : question.text);
    if (!walking) this.ctx.sfx('open', this.hider);
    if (question.rule === 'name-rhyme') {
      const candidates = this.atlas.cells.filter(cell => cell.eligible && cell.id !== this.start);
      const offer = makeRhymeOffer(this.hiddenSite(), candidates, this.ctx.rng);
      if (offer) this.pending.rhyme = { ...offer, picked: [] };
    }
  }
  private coolDown(now: number, reward: number, rejected = false) {
    this.questionLock = now + (reward === 3 ? 35 : 20);
    this.lockReason = rejected ? 'Rejected' : 'Next question';
  }
  private askedLocation(origin: number) {
    const name = this.sites[origin].name;
    return this.local ? name + ', ' + this.visit!.name : name;
  }
  private addClue(question: Pick<Question, 'id' | 'text'>, origin: number, clue: Omit<RecordClue, 'id' | 'questionId' | 'question' | 'at' | 'origin' | 'town'>) {
    const town = this.local ? this.visitCell : null;
    this.clues = [{ ...clue, id: ++this.serial, questionId: question.id, question: question.text, at: this.askedLocation(origin), origin, town }, ...this.clues].slice(0, 80);
  }
  private hiddenSite() { return this.local ? this.town!.blocks[this.chosen!] : this.atlas.cells[this.settlement!]; }
  /** Every answer the hider may truthfully give; the first is the one sent automatically when the window closes. */
  private answerChoices() {
    const p = this.pending;
    if (!p || p.walking) return [];
    return answerOptions(p.question, this.sites, this.sites[p.origin], this.hiddenSite(), this.distance, p.later === undefined ? undefined : this.sites[p.later], this.town ?? undefined);
  }
  private finishPending(message: string | null, now: number, choice?: string, crop?: Crop, vetoed = false) {
    const pending = this.pending;
    if (!pending) return;
    const q = pending.question;
    this.ctx.playtest?.record('question-result', {
      round: this.round + 1, question: q.id, outcome: vetoed ? 'vetoed' : message ? 'closed' : 'answered',
    });
    const from = this.sites[pending.origin];
    const hidden = this.hiddenSite();
    if (message) this.addClue(q, pending.origin, { text: message });
    else {
      if (q.shared) this.answeredShared.add(q.id);
      const later = pending.later === undefined ? undefined : this.sites[pending.later];
      const clue = answer(q, this.sites, from, hidden, this.distance, later, this.town ?? undefined);
      if (choice) clue.text = choice;
      if (q.rule === 'name-rhyme') {
        const rhyme = pending.rhyme;
        if (rhyme) {
          const bot = this.ctx.isBot(this.hider) && !botDumb(this.ctx.global);
          const picked = bot ? this.hiderBrain.rhymeDecoys(rhyme.decoys) : rhyme.picked;
          clue.rhymeWords = makeRhymeWords(rhyme, picked, this.ctx.rng);
        } else clue.text = 'No rhyme clue for this map.';
      }
      if (q.sketch) {
        const anchor = this.local ? this.chosen! : this.town!.entrance;
        clue.sketch = makeSketch(q, this.town!, this.town!.blocks[anchor], this.rotation);
      }
      if (q.rule === 'photo' && clue.text === 'Photo sent.') {
        // A hider who lets the clock run out (and every bot) sends the least telling crop.
        const frame = crop ?? quietCrop(this.town!, q.feature!, this.ctx.rng, this.chosen);
        if (frame) clue.photo = makePhoto(this.town!, q.feature!, frame);
      }
      this.addClue(q, pending.origin, { ...clue, later: pending.later, reference: questionReference(q, this.sites, from, this.distance, later) });
    }
    if (!vetoed) this.draws.push(pending.reward);
    const said = this.clues[0];
    if (vetoed) this.say('Vetoed! No answer for you.', 'nobody');
    else if (!message) this.say(said.photo ? 'There’s a photo in. Have a good look!' : said.rhymeWords ? `It rhymes with one of these: ${said.rhymeWords.join(', ')}.` : said.sketch ? 'A sketch, straight from the hider.' : said.text, 'good');
    this.pending = null;
    this.ctx.sfx(vetoed ? 'buzz' : 'correct');
    this.tentative.answer = this.tentative.crop = undefined;
    this.resumeDraw(now);
    this.nextDraw(now);
    this.coolDown(now, pending.reward);
  }

  private routes(origin: number, mode: Mode, bridge: Link | null = null) {
    const speed = regionalModeSpeed(mode, this.townSpeed);
    const key = [origin, mode, speed, bridge?.a, bridge?.b].join('/');
    let route = this.regionalTables.get(key);
    if (!route) {
      if (this.regionalTables.size > 65) this.regionalTables.clear();
      route = routeTable(this.atlas, origin, mode, speed, bridge);
      this.regionalTables.set(key, route);
    }
    return route;
  }
  private reachFrom(origin: number, now: number, deadline = this.timerEnd!) {
    const tables = modes.map(mode => this.routes(origin, mode));
    return this.atlas.cells.filter(c => this.canHide(c.id)).map(c => ({ id: c.id, arrival: Math.min(...tables.map(table => table(c.id, now, this.schedule)?.arrive ?? Infinity)) }))
      .filter(c => c.arrival <= deadline).sort((a, b) => a.arrival - b.arrival || a.id - b.id).map(c => c.id);
  }
  /** A walk underway can be redirected: the new route starts where the current step ends. */
  private redirect() {
    const j = this.journey;
    return j && !j.stopping ? walkingLeg(j.route, this.time()) : undefined;
  }
  private seekRoute(to: number, mode: Mode, now: number): Route | null {
    if (this.fx('hold')) return null;
    const leg = this.redirect();
    if (leg) {
      if (mode !== 'walk') return null;
      const route = leg.to === to ? null : this.local ? townRoute(this.visit!, leg.to, to, leg.end, this.townSpeed) :
        this.routes(leg.to, 'walk', this.curses.find(c => c.bridge)?.bridge ?? null)(to, leg.end, this.schedule);
      return leg.to !== to && !route ? null : continueWalk(this.journey!.route, now, route);
    }
    const effects = this.curses.map(c => c.def.effect);
    if (effects.some(e => e.type === 'block-mode' && e.mode === mode)) return null;
    return this.routeFrom(this.position, to, mode, now, this.curses.find(c => c.bridge)?.bridge ?? null);
  }
  private routeFrom(from: number, to: number, mode: Mode, now: number, bridge: Link | null = null) {
    if (this.local) return mode === 'walk' ? townRoute(this.visit!, from, to, now, this.townSpeed) : null;
    return this.routes(from, mode, bridge)(to, now, this.schedule);
  }
  private rollWalkSpeed(journey: Journey) {
    if (journey.route.mode !== 'walk' || !this.curses.some(c => c.def.effect.type === 'dice-speed' && (!c.def.effect.settlements || journey.settlementWalk))) return;
    const leg = journey.route.legs[journey.next];
    const roll = this.ctx.rng.int(6);
    const duration = leg.end - leg.start;
    const delay = duration / WALK_ROLL_SPEEDS[roll] - duration;
    leg.end += delay;
    for (const next of journey.route.legs.slice(journey.next + 1)) { next.start += delay; next.end += delay; }
    journey.route.arrive += delay;
    this.note('Walking roll ' + (roll + 1) + ' · ' + Math.round(100 * WALK_ROLL_SPEEDS[roll]) + '% speed.');
  }
  private rollTownTurn(journey: Journey, incoming: Route['legs'][number]) {
    const town = this.visit;
    if (!town || !this.fx('dice-turn') || journey.route.mode !== 'walk') return;
    const from = town.blocks[incoming.from], at = town.blocks[incoming.to];
    const exits = town.links.flatMap(link => link.a === at.id ? [link.b] : link.b === at.id ? [link.a] : []).filter(id => id !== from.id);
    if (exits.length < 2) return;
    const dx = at.x - from.x, dy = at.y - from.y;
    const roll = this.ctx.rng.int(6);
    const [x, y] = [[dx, dy], [dy, -dx], [-dy, dx]][Math.floor(roll / 2)];
    const next = exits.find(id => town.blocks[id].x === at.x + x && town.blocks[id].y === at.y + y);
    const first = next === undefined ? null : townRoute(town, at.id, next, incoming.end, this.townSpeed);
    if (first && next !== journey.route.legs[journey.next].to) {
      const rest = next === journey.route.to ? null : townRoute(town, next!, journey.route.to, first.arrive, this.townSpeed);
      journey.route.legs.splice(journey.next, Infinity, ...first.legs, ...(rest?.legs ?? []));
      journey.route.arrive = rest?.arrive ?? first.arrive;
      this.note('Fresh Cobbles · rolled ' + (roll + 1) + ' and went ' + ['straight', 'left', 'right'][Math.floor(roll / 2)] + '.');
    } else {
      this.note('Fresh Cobbles · rolled ' + (roll + 1) + ' and stayed on the planned route.');
    }
  }
  private validSite(at: unknown): at is number {
    return typeof at === 'number' && Number.isInteger(at) && at >= 0 && at < this.sites.length && (this.local || isLand(this.atlas.cells[at]));
  }
  private get objectiveGate(): Channel | null {
    return this.activeCurse ? 'question' : null;
  }
  private questionAllowed(q: Question, ignoreLock = false) { return !this.questionBlock(q, ignoreLock); }
  private questionUnavailable(q: Question, origin = this.position): string | null {
    if (this.local && this.rejectedTowns.has(this.visitCell!)) return 'Hider isn’t in this town';
    if (this.answeredShared.has(q.id)) return 'Already answered this round';
    if (this.asked.has(this.askKey(q, origin))) return q.rule === 'name-rhyme' ? 'Already asked this round' : 'Asked here already: move first';
    if (!questionAvailable(q, this.sites, this.sites[origin], this.distance)) return 'Can’t be answered from here';
    return null;
  }
  /** Why this question can't be asked right now (shown on the tile), or null. */
  private questionBlock(q: Question, ignoreLock = false): string | null {
    const unavailable = this.questionUnavailable(q);
    if (unavailable) return unavailable;
    if (this.objectiveGate === 'question') return 'Finish the curse errand first';
    if (this.fx('hold')) return 'Questions on hold (curse)';
    const restriction = this.curses.find(c => this.blocksQuestion(c.def.effect, q));
    if (restriction) return 'Blocked by ' + restriction.def.name;
    if (!ignoreLock && this.time() < this.questionLock) return this.lockReason === 'Rejected' ? 'Paused after a rejection' : 'Waiting after the last question';
    return null;
  }
  private blocksQuestion(effect: CurseEffect, q: Question) {
    return effect.type === 'block-category' ? effect.category === q.category :
      effect.type === 'block-clue' && (effect.clue === 'photo' ? q.rule === 'photo' : COMPARE.has(q.rule));
  }
  /** Why the seekers can't enter (regional) or leave (local) the town here, or null when they can. */
  private townCheck(now: number): string | null {
    if (this.phase !== 'regional' && this.phase !== 'local') return 'Only during the search.';
    try { this.validate({ kind: this.phase === 'local' ? 'leave' : 'enter' }, now); return null; }
    catch (e) { if (e instanceof GameError) return e.message; throw e; }
  }
 /** One-way walk from a settlement's gate to its nearest building with the tag (regional errands happen in the real street). */
  private errandWalk(cell: number, tag: string) {
    const key = cell + '/' + tag + '/' + this.townSpeed;
    let walk = this.errandWalks.get(key);
    if (!walk) {
      const town = makeTown(this.atlas, this.atlas.cells[cell]);
      const best = town.blocks.filter(b => b.kind === tag || b.tags.includes(tag))
        .map(b => ({ b, seconds: b.id === town.entrance ? 0 : townRoute(town, town.entrance, b.id, 0, this.townSpeed)?.arrive ?? Infinity }))
        .sort((a, b) => a.seconds - b.seconds)[0];
      walk = best && Number.isFinite(best.seconds) ? { seconds: best.seconds, place: best.b.name } : { seconds: 0, place: 'the ' + tag };
      this.errandWalks.set(key, walk);
    }
    return walk;
  }
  private laterStop(at: number, now: number) {
    const route = this.journey!.route;
    return laterStops(this.atlas, route, now).find(i => route.legs[i].to === at) ?? -1;
  }
  private objectiveHere() {
    return !this.journey && !this.errand && !!this.activeCurse?.targets.includes(this.position) && !this.activeCurse.completed.has(this.position);
  }
  transportRepair(mode: Mode) {
    if (this.phase !== 'regional' || this.journey || this.errand) return;
    return this.curses.find(c => c.def.effect.type === 'block-mode' && c.def.effect.mode === mode && c.targets.includes(this.position));
  }
  private validate(decision: Decision, now: number, early = false): string {
    switch (decision.kind) {
      case 'travel': {
        check(this.validSite(decision.to) && modes.includes(decision.mode), 'Choose a reachable destination.');
        const ready = this.searching && (!this.journey || this.redirect()) && !this.errand && this.seekRoute(decision.to, decision.mode, now);
        const end = this.journey?.route.to ?? this.position;
        const future = Math.max(now, this.journey?.route.arrive ?? 0, this.errand?.back ?? 0);
        check(ready || early && this.routeFrom(end, decision.to, decision.mode, future), 'This transport cannot reach that stop right now.');
        return MODES[decision.mode].name + ' to ' + this.sites[decision.to].name;
      }
      case 'stop':
        check(this.journey && !this.journey.stopping, 'No journey to stop.');
        if (decision.at === undefined) return 'Stop at the next permitted stop';
        check(this.local ? this.journey.route.legs.some((l, i) => i < this.journey!.route.legs.length - 1 && l.to === decision.at && l.end > now) :
          this.laterStop(decision.at, now) >= 0, 'The journey does not stop there.');
        return 'Get off at ' + this.sites[decision.at].name;
      case 'ask': {
        const q = this.pool.find(q => q.id === decision.id);
        check(q, 'Choose a question from this map.');
        check(early || this.searching && !this.pending, 'Wait until the search starts and the current question ends.');
        const reason = early ? this.questionUnavailable(q) : this.questionBlock(q);
        check(!reason, reason ?? 'That question is unavailable from here.');
        return q.text;
      }
      case 'cancel':
        check(this.pending?.walking && this.pending.party === this.at, 'There is no distance survey to abandon.');
        return 'Abandon the distance survey';
      case 'enter': {
        const here = this.atlas.cells[early ? this.journey?.route.to ?? this.position : this.position];
        check(!this.local && here?.eligible && (early || this.phase === 'regional' && !this.journey), 'Stop in a settlement that could hide someone first.');
        if (early) return 'Enter ' + here.name;
        check(this.pending?.party !== this.at, 'Finish the current question first.');
        check(!this.errand, 'Finish the errand walk first.');
        check(now >= this.gateLock, 'The gate is stuck. Try again shortly.');
        return 'Enter ' + here.name;
      }
      case 'leave':
        check(this.phase === 'local' && (early || !this.journey), 'Stop walking first.');
        if (early) return 'Leave ' + this.visit!.name;
        check(this.pending?.party !== this.at, 'Finish the current question first.');
        check(now >= this.gateLock, 'The gate is stuck. Try again shortly.');
        return 'Leave ' + this.visit!.name;
      case 'objective':
        check(this.objectiveHere(), 'Reach an outstanding objective while stopped.');
        return 'Complete the curse objective at ' + this.sites[this.position].name;
      case 'repair':
        check(this.transportRepair(decision.mode), 'Stop at a marked repair stop first.');
        return 'Reopen ' + MODES[decision.mode].name.toLowerCase() + ' at ' + this.sites[this.position].name;
      default: throw new GameError('Unknown decision.');
    }
  }
  private channel(d: Decision): Channel {
    if (d.kind === 'travel' || d.kind === 'stop' || d.kind === 'enter' || d.kind === 'leave') return 'move';
    if (d.kind === 'ask' || d.kind === 'cancel') return 'question';
    return d.kind === 'objective' ? this.objectiveGate ?? 'investigate' : 'investigate';
  }
  private logTrip(route: Route, now: number, phase: 'hiding' | 'regional' | 'local') {
    this.ctx.playtest?.record('transport', {
      round: this.round + 1, phase, mode: route.mode, from: route.legs[0]?.from, to: route.to,
      town: phase === 'local' ? this.visitCell : undefined,
      waitSeconds: Math.max(0, route.depart - now), plannedSeconds: route.arrive - now, legs: route.legs.length,
    });
  }

  private execute(d: Decision, now: number) {
    this.seekerBrain.executed(d, now, d.kind === 'travel' ? this.seekRoute(d.to, d.mode, now) ?? undefined : undefined);
    if (d.kind === 'travel') {
      const continuing = !!this.redirect();
      const route = this.seekRoute(d.to, d.mode, now)!;
      const settlementWalk = !this.local && !!(this.atlas.cells[this.position].settlement || this.atlas.cells[d.to].settlement);
      this.journey = { route, next: 0, stopping: false, settlementWalk };
      if (!continuing) this.rollWalkSpeed(this.journey);
      count(this.metrics.transport, route.mode);
      this.logTrip(route, now, this.local ? 'local' : 'regional');
      if (!this.local && !continuing) this.say(`Off to ${this.atlas.cells[d.to].name} by ${MODES[route.mode].name.toLowerCase()}.`.replace('by walk.', 'on foot.').replace('by horseback', 'on horseback'), undefined, 8);
    } else if (d.kind === 'stop' && d.at !== undefined) {
      const route = this.journey!.route;
      const i = this.local ? route.legs.findIndex(l => l.to === d.at && l.end > now) : this.laterStop(d.at, now);
      route.legs = route.legs.slice(0, i + 1);
      route.to = d.at;
      route.arrive = route.legs[i].end;
    } else if (d.kind === 'stop') {
      if (now < this.journey!.route.depart) this.journey = null;
      else this.journey!.stopping = true;
    } else if (d.kind === 'ask') {
      const q = this.pool.find(q => q.id === d.id)!;
      this.asked.add(this.askKey(q));
      this.uses[q.id] = (this.uses[q.id] ?? 0) + 1;
      const reward = questionDraw(q);
      this.ctx.playtest?.record('question', {
        round: this.round + 1, question: q.id, category: q.category, origin: this.position,
        town: this.local ? this.visitCell : undefined, draw: reward, rejected: this.local && !this.inHidingTown,
      });
      if (this.local && !this.inHidingTown) {
        // As in the show, a local question asked outside the hiding zone is rejected unanswered and the time is lost.
        // The hider still draws, so asking in every town on spec is costly.
        this.rejectedTowns.add(this.visitCell!);
        this.ctx.sfx('wrong');
        this.coolDown(now, reward, true);
        count(this.metrics.questions, 'rejected');
        this.draws.push(reward);
        this.nextDraw(now);
        this.addClue(q, this.position, { rejected: true, text: 'The hider isn’t in ' + this.visit!.name + '.' });
        this.say(`Wrong town! ${this.ctx.name(this.hider)} isn’t in ${this.visit!.name}.`, 'nobody');
        return;
      }
      this.startQuestion(q, this.position, now, reward);
      count(this.metrics.questions, q.category);
    } else if (d.kind === 'repair') {
      this.endCurse(this.transportRepair(d.mode)!, now, 'service reopened');
    } else if ((d.kind === 'enter' || d.kind === 'leave') && this.fx('jammed') && this.ctx.rng.int(6) < 3) {
      this.gateLock = now + this.fx('jammed')!.lockout;
      this.note('Stuck Gate · the roll failed. Try again in ' + this.fx('jammed')!.lockout + 's.');
    } else if (d.kind === 'enter') this.enterTown(now);
    else if (d.kind === 'leave') this.leaveTown(now);
    else if (d.kind === 'cancel') this.finishPending('The seekers abandoned this survey.', now);
    else if (d.kind === 'objective') {
      const active = this.activeCurse!;
      const effect = active.def.effect;
      if (effect.type === 'visit' && !this.local) {
        const walk = this.errandWalk(this.position, effect.tag);
        if (walk.seconds > 0) {
          this.errand = { done: now + walk.seconds, back: now + walk.seconds * 2, place: walk.place + ' in ' + this.sites[this.position].name, counted: false };
          this.note('Walking to ' + this.errand.place + ': there in ' + Math.round(walk.seconds) + 's, back at the gate in ' + Math.round(walk.seconds * 2) + 's.');
          return;
        }
      }
      // Everything else takes a check-in on the spot: signing the ledger, filing the reading, paying the toll.
      this.errand = { done: now + CHECK_IN, back: now + CHECK_IN, place: this.sites[this.position].name, counted: false };
      this.note('Checking in at ' + this.errand.place + ': done in ' + CHECK_IN + 's.');
    }
  }
  private checkVotes(now: number) {
    const seekers = this.seekers;
    for (const channel of channels) for (const [key, p] of this.votes[channel]) {
      p.voters = p.voters.filter(id => seekers.includes(id));
      if (!p.voters.length) { this.votes[channel].delete(key); continue; }
      try { p.label = this.validate(p.decision, now, true); }
      catch (e) {
        if (!(e instanceof GameError)) throw e;
        this.votes[channel].delete(key);
        continue;
      }
      p.waiting = !this.searching;
      if (p.waiting) { delete p.passAt; continue; }
      try { this.validate(p.decision, now); }
      catch (e) {
        if (!(e instanceof GameError)) throw e;
        p.waiting = true;
        delete p.passAt;
        continue;
      }
      if (p.voters.length < this.needed) {
        if ([...this.votes[channel].values()].some(o => o !== p && o.voters.some(id => seekers.includes(id)))) { delete p.passAt; continue; }
        p.passAt ??= now + UNOPPOSED;
        if (now < p.passAt) continue;
      }
      if (p.decision.kind === 'ask') this.ctx.playtest?.record('question-choice', {
        round: this.round + 1, town: this.visitCell, origin: this.position, selected: p.decision.id,
        available: this.pool.filter(q => this.questionAllowed(q)).map(q => q.id),
        proposals: [...this.votes.question.values()].flatMap(v => v.decision.kind === 'ask' && v.voters.length
          ? [{ question: v.decision.id, votes: v.voters.filter(id => seekers.includes(id)).length }] : []),
      });
      this.clearVotes(channel);
      this.lastDecision = p.label;
      this.metrics.votingDelays.push(now - p.started);
      this.execute(p.decision, now);
      break;
    }
  }
  private vote(id: string, raw: unknown, now: number) {
    check(raw && typeof raw === 'object', 'Choose a team action.');
    const input = raw as Decision;
    let decision: Decision;
    switch (input.kind) {
      case 'travel': decision = { kind: 'travel', to: input.to, mode: input.mode }; break;
      case 'ask': decision = { kind: 'ask', id: input.id }; break;
      case 'repair': decision = { kind: 'repair', mode: input.mode }; break;
      case 'stop': decision = input.at === undefined ? { kind: 'stop' } : { kind: 'stop', at: Number(input.at) }; break;
      case 'objective': case 'cancel': case 'enter': case 'leave': decision = { kind: input.kind }; break;
      default: throw new GameError('Choose a team action.');
    }
    const label = this.validate(decision, now, true);
    const channel = this.channel(decision);
    const key = JSON.stringify(decision);
    for (const p of this.votes[channel].values()) p.voters = p.voters.filter(voter => voter !== id);
    const proposal = this.votes[channel].get(key) ?? { key, decision, label, voters: [], started: now };
    proposal.voters.push(id);
    this.votes[channel].set(key, proposal);
    this.checkVotes(now);
  }

  private curseTargets(def: CurseDef, now: number, duration: number) {
    const effect = def.effect;
    const origin = this.position;
    const at = this.sites[origin];
    let candidates: Site[];
    if (effect.type === 'visit') candidates = this.sites.filter(c => c.tags.includes(effect.tag));
    else if (effect.type === 'climb') candidates = this.sites.filter(c => c.elevation >= at.elevation + CLIMB);
    else if (effect.type === 'water') candidates = this.sites.filter(c => c.id !== origin && c.tags.some(tag => tag === 'river' || tag === 'dock'));
    else if (effect.type === 'return') candidates = this.previous === null ? [] : [this.sites[this.previous]];
    else return [];
    // Regionally the party may ride anything to an objective, so feasibility uses the fastest mode, not just walking.
    const ways: Mode[] = this.local ? ['walk'] : modes;
    const reachable = candidates.filter(c => this.validSite(c.id)).map(c => {
      const reach = c.id === origin ? now : Math.min(...ways.map(m => this.seekRoute(c.id, m, now)?.arrive ?? Infinity));
      const arrival = reach + (effect.type === 'visit' && !this.local ? this.errandWalk(c.id, effect.tag).seconds : 0);
      return { id: c.id, arrival };
    }).filter(c => c.arrival + 5 + (effect.type === 'visit' && !this.local ? 0 : CHECK_IN) < now + (effect.type === 'visit' && effect.count > 1 ? duration * 0.5 : duration * 0.72))
      .sort((a, b) => a.arrival - b.arrival);
    // An errand the party can finish in a few steps costs them nothing: skip those when a farther one still fits.
    const far = reachable.filter(c => c.arrival >= now + ERRAND_MIN);
    return (effect.type !== 'return' && far.length ? far : reachable).slice(0, 8).map(c => c.id);
  }
  private cursePlan(def: CurseDef, now: number): { problem?: string; targets: number[]; bridge: Link | null; duration: number } {
    const duration = def.duration * this.strength;
    const base = { targets: [] as number[], bridge: null as Link | null, duration };
    const problem = (message: string) => ({ ...base, problem: message });
    if (this.phase !== 'regional' && this.phase !== 'local') return problem('Play during the search.');
    if (!duration) return problem('Curses are off.');
    if (this.curses.some(c => c.def.id === def.id)) return problem('This curse is already in effect.');
    if (OBJECTIVES.includes(def.effect.type) && (this.activeCurse || this.fx('dice-turn')) || def.effect.type === 'dice-turn' && this.activeCurse) {
      return problem('Keep the seekers’ errand reachable.');
    }
    if (def.effect.type === 'hold' && this.curses.some(c => HOLD_CONFLICTS.includes(c.def.effect.type)) ||
      this.fx('hold') && HOLD_CONFLICTS.includes(def.effect.type)) return problem('Wait for the other restriction to clear.');
    if (def.effect.type === 'bridge' && this.curses.some(c => c.bridge)) return problem('A bridge is already closed.');
    if (def.scope !== 'both' && def.scope !== this.phase) return problem(def.scope === 'local' ? 'Local search only: play this once the seekers are inside a town.' : 'Regional search only: play this while the seekers are out on the open map.');
    if (def.prepare && ![...this.visited].some(id => this.town!.blocks[id].tags.includes(def.prepare!))) return problem('Visit a ' + def.prepare + ' in the hiding town first.');
    if (def.cost && this.hand.length < def.cost + 1) return problem('Needs another card to discard.');
    if (def.timeCost && !this.hand.some(c => c.kind === 'time' && cardFloor(c) >= def.timeCost!)) return problem('Needs a time card to sacrifice.');
    const effect = def.effect;
    if (effect.type === 'block-category' || effect.type === 'block-clue') {
      const unblocked = this.pool.filter(q => !this.curses.some(c => this.blocksQuestion(c.def.effect, q)));
      if (!unblocked.some(q => this.blocksQuestion(effect, q))) return problem('Those questions aren’t in play here.');
      if (!unblocked.some(q => !this.blocksQuestion(effect, q))) return problem('Leave another question open.');
    }
    if ((effect.type === 'breakdown' || effect.type === 'block-mode') && !this.atlas.links.some(l => l.modes.includes(effect.mode))) return problem('This service is absent.');
    if (effect.type === 'block-mode') {
      const tag = boardingTag(effect.mode);
      const origin = this.atlas.cells[this.position];
      const targets = this.atlas.cells.filter(c => tag && c.tags.includes(tag) &&
        (effect.mode !== 'row' || c.services?.some(service => service.mode === 'row')) &&
        (effect.mode !== 'canal' || c.services?.some(service => service.mode === 'canal')))
        .sort((a, b) => hexDistance(a, origin) - hexDistance(b, origin)).slice(0, 3).map(c => c.id);
      return targets.length ? { ...base, targets } : problem('No repair stop for this service.');
    }
    if (effect.type === 'disembark' && (!this.journey || this.journey.route.mode === 'walk' || this.journey.stopping)) return problem('Cast while the seekers are on a continuing ride.');
    if (['visit', 'climb', 'water', 'return'].includes(effect.type)) {
      if (this.journey) return problem('Cast this objective while the party is stopped.');
      const targets = this.curseTargets(def, now, duration);
      const need = effect.type === 'visit' ? effect.count : 1;
      if (targets.length < need) return problem('No feasible objective from the current stop.');
      if (need > 1) {
        const first = targets[0];
        const arrival = first === this.position ? now : this.seekRoute(first, 'walk', now)!.arrive;
        const connected = targets.slice(1).some(id => {
          const route = this.local ? townRoute(this.visit!, first, id, arrival, this.townSpeed) : this.routes(first, 'walk')(id, arrival);
          return !!route && route.arrive + 8 < now + duration;
        });
        if (!connected) return problem('The two stops are too far apart.');
      }
      return { ...base, targets };
    }
    if (effect.type === 'bridge') {
      const at = this.atlas.cells[this.position];
      const distance = (l: Link) => Math.min(hexDistance(at, this.atlas.cells[l.a]), hexDistance(at, this.atlas.cells[l.b]));
      const bridge = this.atlas.links.filter(l => l.bridge && distance(l) <= 3).sort((a, b) => distance(a) - distance(b)).find(l => {
        const open = this.routes(l.a, 'walk')(l.b, now);
        const detour = this.routes(l.a, 'walk', l)(l.b, now);
        return open && detour && detour.arrive > open.arrive;
      });
      if (!bridge) return problem('No nearby bridge with a walking detour.');
      return { ...base, bridge };
    }
    return base;
  }
  private endCurse(curse: ActiveCurse, _now: number, outcome: string) {
    if (!this.curses.includes(curse)) return;
    count(this.metrics.curses, curse.def.id + ':' + outcome);
    this.note(curse.def.name + ' · ' + outcome + '.');
    this.curses = this.curses.filter(c => c !== curse);
  }

  private alternative(q: Question) {
    const origin = this.pending!.origin;
    return this.pool.filter(other => other.id !== q.id && other.category === q.category && !this.questionUnavailable(other, origin) &&
      !this.curses.some(c => this.blocksQuestion(c.def.effect, other)));
  }
  private playable(card: Card, now: number): string | null {
    if (card.kind === 'time') return 'Retain for bonus time.';
    if (card.kind === 'curse') {
      const def = CURSES.find(c => c.id === card.key)!;
      if (def.effect.type === 'dice-speed' && (this.curseWalk || this.localJourney)) return 'Finish your current walk first.';
      return this.curseProblem(def, now);
    }
    if (this.phase !== 'regional' && this.phase !== 'local') return 'Play during the search.';
    if (card.key === 'veto') return this.pending && !this.pending.walking ? null : 'Wait for a question response window.';
    if (card.key === 'reroll') return this.pending && !this.pending.walking && !this.pending.rerolled && this.alternative(this.pending.question).length ?
      null : 'Needs a different eligible question in the same category.';
    if (card.key === 'copy') return this.hand.some(copyable) ? null : 'Needs another card to copy.';
    if (card.key.startsWith('trade') && this.hand.length <= Number(card.key.slice(-1))) return 'Not enough cards to trade.';
    return null;
  }
  private play(uid: number, selected: number[], now: number) {
    const card = this.hand.find(c => c.uid === uid);
    check(card, 'That card is no longer in your hand.');
    const reason = this.playable(card, now);
    check(!reason, reason ?? 'Cannot play that card.');
    const costs = this.hand.filter(c => c.uid !== uid && selected.includes(c.uid));
    let pay = [card];
    let add: Card[] = [];
    if (card.kind === 'curse') {
      const def = CURSES.find(c => c.id === card.key)!;
      check(costs.length === (def.cost ?? 0) + (def.timeCost ? 1 : 0), 'Select the requested casting cost.');
      check(!def.timeCost || costs.some(c => c.kind === 'time' && cardFloor(c) >= def.timeCost!), 'Select a sufficient time bonus.');
      pay = [...pay, ...costs];
      if (def.effect.type === 'dice-speed') {
        this.startCurseWalk(def, now);
      } else if (def.gamble && this.ctx.rng.int(6) < 2) {
        count(this.metrics.curses, def.id + ':fizzled');
        this.note(def.name + ' · the roll failed and the curse fizzled.');
      } else this.cast(def, now);
    } else if (card.key === 'copy') {
      check(costs.length === 1 && copyable(costs[0]), 'Select one other card to copy.');
      add = [{ ...costs[0], uid: ++this.cardSerial }];
    } else if (card.key.startsWith('trade')) {
      const needed = Number(card.key.slice(-1));
      check(costs.length === needed, 'Select ' + needed + ' cards to discard.');
      pay = [...pay, ...costs];
      add = this.take(needed + 1);
    } else if (card.key === 'veto') this.finishPending('Vetoed. No cards drawn.', now, undefined, undefined, true);
    else if (card.key === 'reroll') {
      const previous = this.pending!;
      const alternatives = this.alternative(previous.question);
      const selected = this.ctx.rng.pick(alternatives);
      this.ctx.playtest?.record('question-randomized', { round: this.round + 1, from: previous.question.id, to: selected.id, draw: previous.reward, available: alternatives.map(q => q.id) });
      this.addClue(previous.question, previous.origin, { text: 'Randomized to: ' + selected.text });
      this.asked.add(this.askKey(selected, previous.origin));
      this.tentative.answer = this.tentative.crop = undefined;
      this.startQuestion(selected, previous.origin, now, previous.reward, true);
      this.completeSurvey(now);
    } else if (card.key === 'limit') { this.handLimit++; add = this.take(1); }
    this.hand = [...this.hand.filter(c => !pay.some(p => p.uid === c.uid)), ...add];
    this.bin(pay);
    count(this.metrics.cards, 'play:' + card.key);
    this.checkVotes(now);
  }

  /** A curse lands on every party it can. It is only refused when it could touch none of them. */
  private curseProblem(def: CurseDef, now: number): string | null {
    const problems = this.each(() => this.cursePlan(def, now).problem);
    return problems.some(p => !p) ? null : problems[0]!;
  }
  private cast(def: CurseDef, now: number) {
    const hit = this.each(() => { const plan = this.cursePlan(def, now); if (!plan.problem) this.activateCurse(def, plan, now); return !plan.problem; });
    if (!hit.includes(true)) return;
    count(this.metrics.curses, def.id + ':cast');
    this.note('Curse cast · ' + def.name + '.');
    this.say(`A curse! ${def.name}. ${def.text}`, 'lose');
    this.ctx.sfx('sting');
  }
  private activateCurse(def: CurseDef, plan: ReturnType<Seektopia['cursePlan']>, now: number) {
    if (def.effect.type === 'disembark') {
      if (now < this.journey!.route.depart) this.journey = null;
      else this.journey!.stopping = true;
    } else {
      this.curses.push({ def, expires: now + plan.duration, targets: plan.targets, completed: new Set(), bridge: plan.bridge });
    }
  }

  private startCurseWalk(def: CurseDef, now: number) {
    const town = this.town!;
    const origin = this.entered !== null ? this.chosen! : this.exploring;
    const steps = this.ctx.rng.int(6) + 1;
    const from = town.blocks[origin];
    const far = [...town.blocks].sort((a, b) => blockDistance(from, b) - blockDistance(from, a))[0];
    const walk = townRoute(town, origin, far.id, now, this.townSpeed * 1.8)!;
    const legs = walk.legs.slice(0, steps);
    const last = legs.at(-1)!;
    const route = { ...walk, legs, to: last.to, arrive: last.end };
    this.curseWalk = { def, steps, journey: { route, next: 0, stopping: false } };
  }

  private arm() {
    this.tickCancel = this.ctx.after(180, () => {
      if (this.dead) return;
      // Re-arm even if a tick throws: one bad tick must not stop the game clock for the rest of the game.
      try {
        const changed = this.tick(this.time());
        if (changed && !this.dead) this.ctx.update();
      } finally { if (!this.dead) this.arm(); }
    });
  }
  private completeSurvey(now: number) {
    const p = this.pending;
    if (!p?.walking || p.party !== this.at || this.distance(this.sites[this.position], this.sites[p.origin]) < p.question.range!) return;
    p.walking = false;
    p.later = this.position;
    p.expires = now + this.answerSeconds(p.question);
    this.startAnswer(now);
    this.ctx.sfx('open', this.hider);
  }
  private tick(now: number) {
    if (this.phase === 'intro') return false;
    if (this.phase === 'planning') {
      if (now < this.timerEnd!) return false;
      this.startHiding(this.timerEnd!);
      if (now >= this.timerEnd!) this.startRegional(now);
      return true;
    }
    let changed = this.questionLock > 0 && now >= this.questionLock;
    if (changed) { this.questionLock = 0; this.lockReason = ''; }
    let privateChanged = false;
    // The last few seconds of the head start tick down out loud.
    if (this.phase === 'hiding') {
      const left = Math.ceil(this.timerEnd! - now);
      if (left <= 5 && left > 0 && left !== this.counted) this.ctx.sfx(left <= 3 ? 'tock' : 'tick');
      this.counted = left;
      if (left <= 30 && !this.late && this.hidingSeconds > 45) { this.late = true; this.say(`Thirty seconds, ${this.ctx.name(this.hider)}! Find a bed!`); }
    }
    const deal = this.deal;
    for (let i = 0; i < this.teams; i++) {
      changed = this.as(i, () => this.partyChanges(now)) || changed;
      if (deal !== this.deal) return true;
    }
    if (this.hidingJourney) {
      const j = this.hidingJourney;
      while (j.route.legs[j.next]?.end <= Math.min(now, this.timerEnd!)) {
        this.hiddenAt = j.route.legs[j.next++].to;
        const leg = j.route.legs[j.next - 1];
        this.trail.push({ mode: j.route.mode, from: leg.from, to: leg.to, ...(leg.line ? { line: leg.line } : {}) });
        const stop = leg.stop ?? canDisembark(this.atlas.cells[this.hiddenAt], j.route.mode);
        if (stop && this.canHide(this.hiddenAt)) this.hiddenReached.push({ id: this.hiddenAt, mode: j.route.mode });
        privateChanged = true;
        if ((j.stopping && stop) || j.next === j.route.legs.length) {
          this.hideArrival = j.route.mode;
          this.ctx.playtest?.record('arrival', { round: this.round + 1, phase: 'hiding', mode: j.route.mode, at: this.hiddenAt, legs: j.next });
          this.hidingJourney = null;
          this.reachable = this.reachFrom(this.hiddenAt, now);
          this.reachChecked = now;
          break;
        }
      }
    }
    if (this.phase === 'hiding' && !this.hidingJourney && this.settlement === null && now - this.reachChecked >= 4) {
      const reachable = this.reachFrom(this.hiddenAt, now);
      if (reachable.join('/') !== this.reachable.join('/')) privateChanged = true;
      this.reachable = reachable;
      this.reachChecked = now;
    }
    if (this.localJourney && this.entered === null) {
      const j = this.localJourney;
      while (j.route.legs[j.next]?.end <= now) {
        this.exploring = j.route.legs[j.next++].to;
        this.visited.add(this.exploring);
        privateChanged = true;
      }
      if (j.next >= j.route.legs.length) this.localJourney = null;
    }
    if (this.curseWalk) {
      const { def, journey } = this.curseWalk;
      while (journey.route.legs[journey.next]?.end <= now) {
        const at = journey.route.legs[journey.next++].to;
        if (this.entered === null) { this.exploring = at; this.visited.add(at); }
        privateChanged = true;
      }
      if (journey.next === journey.route.legs.length) {
        this.curseWalk = null;
        if (this.cap === null || now < this.cap) {
          this.cast(def, now);
          changed = true;
        }
      }
    }
    this.each(() => { for (const c of this.curses.filter(c => now >= c.expires)) { this.endCurse(c, now, 'expired'); changed = true; } });
    if (this.draw && this.draw.pausedAt === undefined && now >= this.draw.until) { this.autoKeep(now); privateChanged = true; }
    else if (!this.draw && !this.pending && this.draws.length) { this.nextDraw(now); privateChanged = true; }
    if (this.phase === 'hiding' && now >= this.timerEnd!) { this.startRegional(now); return true; }
    if (this.phase === 'reveal' && now >= this.timerEnd!) { this.nextRound(); return true; }
    for (let i = 0; i < this.teams; i++) {
      changed = this.as(i, () => this.partyMoves(now)) || changed;
      if (deal !== this.deal) return true;
    }
    if (this.cap !== null && now >= this.cap) { this.reveal(this.cap, false); return true; }
    // Arriving at an outstanding objective checks in automatically: no vote needed.
    this.each(() => {
      if ((this.phase === 'regional' || this.phase === 'local') && this.objectiveHere()) {
        this.execute({ kind: 'objective' }, now);
        changed = true;
      }
    });
    if (this.pending && now >= this.pending.expires) this.as(this.pending.party, () => {
      // A smart hider bot gives the least telling true answer; people who let the window run out send the first.
      const bot = this.ctx.isBot(this.hider) && !botDumb(this.ctx.global);
      const options = this.answerChoices();
      const picked = this.tentative.answer && options.includes(this.tentative.answer) ? this.tentative.answer : undefined;
      this.finishPending(null, now, (bot ? this.hiderBrain.answer() : picked) ?? options[0], bot ? undefined : this.tentative.crop);
      changed = true;
    });
    if (changed) for (let i = 0; i < this.teams; i++) {
      this.as(i, () => this.checkVotes(now));
      if (deal !== this.deal) return true;
    }
    if (!changed && privateChanged) this.ctx.update(this.hider);
    return changed;
  }
  /** Things that run out or finish for one party while it stands still. */
  private partyChanges(now: number) {
    let changed = false;
    if (this.gateLock > 0 && now >= this.gateLock) { this.gateLock = 0; changed = true; }
    const key = this.seekers.join('/');
    if (this.lastNeeded !== this.needed || this.lastSeekerKey !== key) {
      this.lastNeeded = this.needed;
      this.lastSeekerKey = key;
      this.checkVotes(now);
      changed = true;
    } else if (channels.some(c => [...this.votes[c].values()].some(p => p.passAt !== undefined && now >= p.passAt))) changed = true;
    if (this.errand && !this.errand.counted && now >= this.errand.done) {
      this.errand.counted = true;
      const active = this.activeCurse;
      if (active) {
        active.completed.add(this.position);
        const need = active.def.effect.type === 'visit' ? active.def.effect.count : 1;
        if (active.completed.size >= need) this.endCurse(active, now, 'objective completed');
      }
      changed = true;
    }
    if (this.errand && now >= this.errand.back) {
      if (this.errand.back > this.errand.done) this.note('Back at the gate.');
      this.errand = null;
      changed = true;
    }
    return changed;
  }
  /** One party travels on. Walking onto the hider's block ends the round. */
  private partyMoves(now: number) {
    let changed = false;
    if (this.journey) {
      const j = this.journey;
      while (j.route.legs[j.next]?.end <= Math.min(now, this.cap ?? Infinity)) {
        const leg = j.route.legs[j.next++];
        this.previous = this.position;
        this.position = leg.to;
        changed = true;
        const stop = this.local || (leg.stop ?? canDisembark(this.atlas.cells[this.position], j.route.mode));
        if (this.local) {
          this.inspected.add(this.position);
          // Standing on (or walking through) the hider's block finds them.
          if (this.inHidingTown && this.position === this.chosen) { this.reveal(now, true); return true; }
        }
        const broken = this.curses.find(c => c.def.effect.type === 'breakdown' && c.def.effect.mode === j.route.mode);
        if (broken && j.next < j.route.legs.length) {
          // The vehicle stands still here: every remaining leg runs later.
          const stall = (broken.def.effect as Effect<'breakdown'>).stall;
          for (const later of j.route.legs.slice(j.next)) { later.start += stall; later.end += stall; }
          j.route.arrive += stall;
          this.endCurse(broken, now, 'broke down');
        }
        this.completeSurvey(now);
        if ((j.stopping && stop) || j.next === j.route.legs.length) {
          if (!this.local) this.seekArrival = j.route.mode;
          this.ctx.playtest?.record('arrival', {
            round: this.round + 1, phase: this.local ? 'local' : 'regional', mode: j.route.mode,
            at: this.position, town: this.local ? this.visitCell : undefined, legs: j.next,
          });
          this.journey = null;
          this.note('Arrived at ' + this.sites[this.position].name + '.');
          this.ctx.sfx('pop');
          break;
        }
        this.rollTownTurn(j, leg);
        this.rollWalkSpeed(j);
      }
    }
    return changed;
  }

  private inputIds(value: unknown): number[] {
    check(Array.isArray(value) && value.length <= maxHand && value.every(n => Number.isSafeInteger(n)), 'Invalid card selection.');
    return [...new Set(value)];
  }
  private pickRhymeDecoys(value: unknown, sending = false) {
    const rhyme = this.pending?.rhyme;
    const count = RHYME_WORD_COUNT - 1;
    check(rhyme && Array.isArray(value) && value.length <= count && (!sending || value.length === count) &&
      new Set(value).size === value.length && value.every(word => rhyme.decoys.includes(word)), 'Choose four different decoys from the list.');
    rhyme.picked = [...value];
  }
  private annotate(id: string, data: any) {
    if (data?.remove !== undefined) { this.annotations = this.annotations.filter(n => !(n.id === data.remove && n.by === id)); return; }
    check(['pin', 'exclude', 'radius', 'line'].includes(data?.kind) && this.validSite(data.at), 'Choose a valid map location.');
    check(data.kind !== 'line' || this.validSite(data.to), 'Choose a second map location.');
    const radius = [1, 2, 3, 4, 5, 6, 8, 10].includes(data.radius) ? data.radius : 3;
    const existing = this.annotations.find(a => a.by === id && a.kind === data.kind && a.at === data.at && (a.kind !== 'line' || a.to === data.to));
    const exclusion = data.exclusion === 'confirmed' && !this.easy ? 'confirmed' : 'suspected';
    if (existing?.kind === 'exclude' && data.set === true) {
      existing.exclusion = exclusion;
      return;
    }
    // `set` (paintbrush) adds or removes without toggling; plain taps toggle.
    if (existing ? data.set === true : data.set === false) return;
    if (existing) this.annotations = this.annotations.filter(a => a !== existing);
    else {
      const mine = this.annotations.filter(a => a.by === id && (a.kind === 'exclude') === (data.kind === 'exclude'));
      if (mine.length >= (data.kind === 'exclude' ? 400 : 24)) this.annotations.splice(this.annotations.indexOf(mine[0]), 1);
      this.annotations.push({ id: ++this.serial, kind: data.kind, at: data.at, by: id, ...(data.kind === 'radius' ? { radius } : {}),
        ...(data.kind === 'line' ? { to: data.to } : {}), ...(data.kind === 'exclude' ? { exclusion } : {}) });
    }
  }
  action(id: string, type: string, data: any) {
    check(this.ctx.ids().includes(id) && !this.dead, 'The game is over.');
    check(this.phase !== 'intro', 'Not yet. Watch the TV.');
    const now = this.time();
    if (this.tick(now)) this.ctx.update();
    check(!this.dead && this.phase !== 'reveal', 'The round is over.');
    if (id === this.hider) {
      this.as(this.pending?.party ?? 0, () => this.hiderAction(type, data, now));
      return ['play', 'sendSketch', 'sendAnswer', 'sendPhoto', 'hideReady'].includes(type) ? undefined : 'private';
    }
    return this.as(this.partyOf(id), () => this.seekerAction(id, type, data, now));
  }
  private seekerAction(id: string, type: string, data: any, now: number) {
    if (type === 'annotate') { this.annotate(id, data); return; }
    if (type === 'vote') {
      this.vote(id, data, now);
      // What one party just did (asking a question, say) can settle what the other was voting on.
      if (this.teams > 1) this.each(() => this.checkVotes(now));
    }
    else if (type === 'withdraw') {
      const channel = channels.find(c => c === data?.channel);
      check(channel, 'Unknown decision channel.');
      for (const p of this.votes[channel].values()) p.voters = p.voters.filter(v => v !== id);
      this.checkVotes(now);
    } else throw new GameError('That action belongs to the hider.');
  }
  private hiderAction(type: string, data: any, now: number) {
    check(this.phase !== 'planning' && this.phase !== 'intro', 'Travel opens when the head start begins.');
    if (type === 'hideReady') {
      // Settled in with time to spare: the search can start now.
      check(this.phase === 'hiding' && this.settlement !== null, 'Pick your hiding town first.');
      this.startRegional(now);
      return;
    }
    if (type === 'hideLeave') {
      check(this.phase === 'hiding' && this.town && this.timerEnd !== null && now < this.timerEnd, 'The head start is over.');
      this.settlement = this.town = this.localJourney = this.chosen = null;
      this.visited.clear();
      this.reachable = this.reachFrom(this.hiddenAt, now);
      this.reachChecked = now;
      return;
    }
    if (this.phase === 'hiding' && this.settlement === null) {
      if (type === 'hideTravel') {
        const leg = walkingLeg(this.hidingJourney?.route, now);
        check((!this.hidingJourney || (leg && data?.mode === 'walk')) && this.validSite(data?.to) && modes.includes(data?.mode), 'Choose a destination while stopped or walking.');
        const fresh = leg && leg.to === data.to ? null : this.routes(leg ? leg.to : this.hiddenAt, data.mode)(data.to, leg ? leg.end : now, this.schedule);
        const route = leg && (fresh || leg.to === data.to) ? continueWalk(this.hidingJourney!.route, now, fresh) : fresh;
        check(route && route.arrive <= this.timerEnd!, 'You cannot reach that stop before time expires.');
        this.hidingJourney = { route, next: 0, stopping: false };
        this.logTrip(route, now, 'hiding');
      } else if (type === 'hideStop') {
        check(this.hidingJourney, 'No journey to stop.');
        const route = this.hidingJourney.route;
        if (data?.at !== undefined) {
          // Get off at a chosen stop later on the line.
          const i = laterStops(this.atlas, route, now).find(i => route.legs[i].to === data.at);
          check(i !== undefined, 'The journey does not stop there.');
          route.legs = route.legs.slice(0, i + 1);
          route.to = data.at;
          route.arrive = route.legs[i].end;
        } else if (now < route.depart) this.hidingJourney = null;
        else this.hidingJourney.stopping = true;
      } else if (type === 'hideLock') {
        check(!this.hidingJourney && this.canHide(this.hiddenAt), 'Stop inside an eligible hiding settlement.');
        this.lock(this.hiddenAt);
      } else throw new GameError('That action is unavailable while hiding.');
      return;
    }
    if (type === 'explore') {
      check(!this.curseWalk, 'Finish the curse walk first.');
      check(this.entered === null && Number.isInteger(data?.to) && this.town!.blocks[data.to], 'Choose a town block.');
      const leg = walkingLeg(this.localJourney?.route, now);
      const fresh = leg && leg.to === data.to ? null : townRoute(this.town!, leg ? leg.to : this.exploring, data.to, leg ? leg.end : now, this.townSpeed * 1.8);
      const route = leg && (fresh || leg.to === data.to) ? continueWalk(this.localJourney!.route, now, fresh) : fresh;
      check(route, 'You are already there.');
      this.localJourney = { route, next: 0, stopping: false };
    } else if (type === 'spot') {
      check(this.entered === null && !this.localJourney && !this.curseWalk && this.town!.blocks[this.exploring].hiding, 'Reach a valid hiding place while stopped.');
      this.chosen = this.exploring;
    } else if (type === 'keep') {
      check(this.draw, 'There is no pending draw.');
      this.keep(this.inputIds(data?.keep), this.inputIds(data?.discard ?? []), now);
    } else if (type === 'drawPick') {
      // Taps in the draw popup, remembered for when its timer runs out.
      check(this.draw, 'There is no pending draw.');
      this.tentative.keep = this.inputIds(data?.keep ?? []);
      this.tentative.discard = this.inputIds(data?.discard ?? []);
    } else if (type === 'answerPick') {
      check(this.pending && !this.pending.walking, 'There is no question waiting for your answer.');
      if (data?.choice !== undefined) { check(this.answerChoices().includes(data.choice), 'That answer is not true for your hiding place.'); this.tentative.answer = data.choice; }
      if (data?.rhyme !== undefined) this.pickRhymeDecoys(data.rhyme);
      if (data?.crop) {
        const c = data.crop, crop: Crop | null = ['x', 'y', 'width', 'height'].every(k => Number.isInteger(c[k])) ? { x: c.x, y: c.y, width: c.width, height: c.height } : null;
        if (this.pending.question.rule === 'photo' && crop && validCrop(this.town!, this.pending.question.feature!, crop, this.chosen)) this.tentative.crop = crop;
      }
    } else if (type === 'play') this.play(data?.uid, this.inputIds(data?.pay ?? []), now);
    else if (type === 'frame') {
      check(Number.isInteger(data?.rotation) && data.rotation >= 0 && data.rotation <= 3, 'Choose a sketch orientation.');
      this.rotation = data.rotation;
    } else if (type === 'sendSketch' || type === 'sendAnswer') {
      check(this.pending && !this.pending.walking, 'There is no question waiting for your answer.');
      const options = this.answerChoices();
      const choice = type === 'sendSketch' ? options[0] : data?.choice;
      check(options.includes(choice), 'That answer is not true for your hiding place.');
      if (this.pending.rhyme) this.pickRhymeDecoys(data?.rhyme, true);
      this.finishPending(null, now, choice);
    } else if (type === 'sendPhoto') {
      const q = this.pending?.question;
      check(q?.rule === 'photo' && !this.pending!.walking, 'There is no photo to send.');
      const crop: Crop | null = data && ['x', 'y', 'width', 'height'].every(k => Number.isInteger(data[k])) ? { x: data.x, y: data.y, width: data.width, height: data.height } : null;
      check(validCrop(this.town!, q!.feature!, crop, this.chosen), 'Choose a frame that fits the photo request.');
      this.finishPending(null, now, 'Photo sent.', crop!);
    } else throw new GameError('The hider cannot vote or change settlements during the search.');
  }

  /** The TV follows every party. */
  screenView(): PublicView {
    const [view, ...split] = this.each(() => this.partyView());
    return split.length ? { ...view, split } : view;
  }
  /** Where the other parties are, for the map: in a town, that's the town. */
  private otherParties() {
    const mine = this.at, all = this.each(party => ({ party, seekers: this.seekers, position: this.visitCell ?? this.position, travel: this.local ? null : this.journey?.route ?? null }));
    return all.filter((_, i) => i !== mine);
  }
  private partyView(): PublicView {
    const fog = this.curses.map(c => c.def.effect).find((e): e is Effect<'fog'> => e.type === 'fog');
    const walkingEffect = this.curses.map(c => c.def.effect).find((e): e is Effect<'dice-speed' | 'dice-turn'> => e.type === 'dice-speed' || e.type === 'dice-turn');
    const times = targetTimes[this.scale - 2];
    const now = this.time();
    return {
      ...(this.tour ? { tour: this.tour } : {}),
      phase: this.phase, phaseSeq: this.phaseSeq, round: this.round + 1, rounds: this.order.length, hider: this.hider, seekers: this.seekers, needed: this.needed,
      ...(this.teams > 1 ? { party: this.at, others: this.otherParties() } : {}),
      atlas: this.atlas, ...(this.local && this.visit ? { town: this.visit } : {}), position: this.position, travel: this.journey?.route ?? null,
      stopping: !!this.journey?.stopping, now, rate: this.rate, phaseStarted: this.stageStart, deadline: this.timerEnd, cap: this.cap,
      ...(this.phase === 'planning' ? { hidingDeadline: this.timerEnd! + this.hidingSeconds } : {}),
      target: times[this.local ? 1 : 0] * 60, speed: this.speed, townSpeed: this.townSpeed, schedule: this.schedule, inspected: [...this.inspected],
      started: this.roundStart, pool: this.pool, townCheck: this.townCheck(now), rejectedTowns: [...this.rejectedTowns], questionLock: this.questionLock, lockReason: this.lockReason, questionsBlocked: this.pool.filter(q => !this.questionAllowed(q)).map(q => q.id), uses: this.uses,
      blockReasons: Object.fromEntries(this.pool.map(q => [q.id, this.questionBlock(q)]).filter(([, r]) => r)),
      queuedQuestions: this.pool.filter(q => !this.questionUnavailable(q) && (!this.searching || !!this.pending || !this.questionAllowed(q))).map(q => q.id),
      ...(this.easy ? { ruledOut: this.ruledOut() } : {}),
      askedHere: this.pool.filter(q => this.answeredShared.has(q.id) || this.asked.has(this.askKey(q))).map(q => q.id),
      pending: this.pending ? {
        question: this.pending.question, until: Number.isFinite(this.pending.expires) ? this.pending.expires : null,
        walking: this.pending.walking, at: this.as(this.pending.party, () => this.askedLocation(this.pending!.origin)), ...(this.pending.party !== this.at ? { other: true } : {}),
      } : null,
      clues: this.clues, proposals: { move: [...this.votes.move.values()], question: [...this.votes.question.values()], investigate: [...this.votes.investigate.values()] },
      curses: this.curses.map(c => ({ name: c.def.name, text: c.def.text, expires: c.expires, targets: c.targets, completed: [...c.completed], bridge: c.bridge,
        ...(c.def.effect.type === 'block-mode' ? { repairMode: c.def.effect.mode, canRepair: !!this.transportRepair(c.def.effect.mode) } : {}),
        fog: c.def.effect.type === 'fog' ? c.def.effect.layer : undefined })),
      fog: fog?.layer,
      annotations: this.annotations, news: this.news, lastDecision: this.lastDecision, result: this.result, scores: Object.fromEntries(this.ctx.scores),
      errand: this.errand ? { place: this.errand.place, done: this.errand.done, back: this.errand.back } : null,
      availableModes: this.fx('hold') ? [] : (this.local ? ['walk'] as Mode[] : modes).filter(m => !this.curses.some(c => c.def.effect.type === 'block-mode' && c.def.effect.mode === m)), objectiveHere: this.objectiveHere(),
      transportEffect: walkingEffect,
    };
  }
  playerView(id: string): SeektopiaView {
    return this.as(id === this.hider ? this.pending?.party ?? 0 : this.partyOf(id), () => this.viewFor(id));
  }
  private viewFor(id: string): SeektopiaView {
    const view = this.partyView();
    if (id !== this.hider || this.phase === 'reveal') return view;
    const now = view.now;
    const personal: HiderView = {
      hiddenAt: this.hiddenAt, settlement: this.settlement, secretTravel: this.hidingJourney?.route ?? null, locked: this.settlement !== null,
      reachable: this.reachable, town: this.town, exploring: this.exploring, visited: [...this.visited], localTravel: this.curseWalk?.journey.route ?? this.localJourney?.route ?? null,
      ...(this.curseWalk ? { curseWalk: { name: this.curseWalk.def.name, steps: this.curseWalk.steps, done: this.curseWalk.journey.route.arrive } } : {}),
      chosen: this.chosen, spotFixed: this.entered !== null,
      hand: this.hand, handLimit: this.handLimit, draw: this.draw, batches: this.draws.length,
      playable: Object.fromEntries(this.hand.map(card => [card.uid, this.playable(card, now)])), rotation: this.rotation,
      ...(this.pending?.rhyme ? { rhyme: this.pending.rhyme } : {}),
      ...(this.pending && !this.pending.walking ? { answers: this.answerChoices() } : {}),
    };
    return { ...view, private: personal };
  }

  /** Host "Skip ahead": straight to whatever comes next. During a search that ends the round, with the hider safe. */
  advance() {
    const now = this.time();
    if (this.phase === 'intro') { this.ctx.clearTimer(); this.endTour(); }
    else if (this.phase === 'reveal') this.nextRound();
    else if (this.phase === 'planning') this.startHiding(now);
    else if (this.phase === 'hiding') this.startRegional(now);
    else this.reveal(now, false);
    if (!this.dead) this.ctx.update();
  }
  extendTime(seconds: number) {
    const now = this.time();
    if (this.phase === 'hiding' && this.timerEnd !== null && now < this.timerEnd) {
      this.timerEnd += seconds;
      if (!this.hidingJourney && this.settlement === null) {
        this.reachable = this.reachFrom(this.hiddenAt, now);
        this.reachChecked = now;
      }
    } else if (this.cap !== null && now < this.cap) this.cap += seconds;
  }
  dispose() { this.dead = true; this.tickCancel?.(); }
  onLeave(id: string) {
    if (this.dead) return;
    if (this.phase === 'intro') { this.ctx.clearTimer(); this.endTour(); }
    if (this.ctx.ids().length < 2) this.finishMatch();
    else if (id === this.hider && this.phase !== 'reveal') {
      this.nextRound();
      if (!this.dead) this.note('The hider left. The next round has started.');
    } else {
      // A party whose last member has gone leaves the search to the other.
      if (this.teams > 1) {
        this.each(() => { this.members = this.members.filter(m => m !== id); });
        const empty = this.each(() => this.members.length).indexOf(0);
        if (empty >= 0) this.dropParty(empty);
      }
      this.each(() => this.checkVotes(this.time()));
    }
  }
  private dropParty(gone: number) {
    if (this.pending?.party === gone) this.as(gone, () => this.finishPending('The party that asked has left.', this.time()));
    const stay = gone === 0 ? 1 : 0;
    if (this.at !== stay) this.load(stay);
    this.parties = [];
    this.at = 0;
    this.deal++;
    if (this.pending) this.pending.party = 0;
    this.note('The other party has left the search.');
  }
  botAct(id: string) {
    if (botDumb(this.ctx.global)) { this.dumbBotAct(id); return; }
    const now = this.time();
    if (this.phase === 'reveal' || this.phase === 'planning' || this.phase === 'intro') return;
    if (id === this.hider) {
      try { this.as(this.pending?.party ?? this.nearest(), () => this.hiderBrain.act(now)); } catch (e) { if (!(e instanceof GameError)) throw e; }
      return;
    }
    if (this.phase !== 'hiding') this.as(this.partyOf(id), () => this.botSeek(id, now));
  }
  elsewhere() { return this.teams < 2 ? [] : this.otherParties().map(o => o.travel?.to ?? o.position); }
  /** The party a hider would worry about: one already in the hiding town, or whichever is closest. */
  private nearest() {
    if (this.teams < 2 || this.settlement === null) return 0;
    const far = this.each(() => (this.inHidingTown ? -1 : hexDistance(this.atlas.cells[this.visitCell ?? this.position], this.atlas.cells[this.settlement!])));
    return far.indexOf(Math.min(...far));
  }
  private botSeek(id: string, now: number) {
    // Back a proposal a teammate already made; otherwise vote for the team plan.
    const agreed = channels.flatMap(c => [...this.votes[c].values()]).filter(p => p.voters.length && !p.voters.includes(id)).sort((a, b) => b.voters.length - a.voters.length)[0];
    if (agreed) { try { this.vote(id, agreed.decision, now); } catch (e) { if (!(e instanceof GameError)) throw e; } return; }
    const decision = this.seekerBrain.decide(now);
    if (decision && !channels.some(c => [...this.votes[c].values()].some(p => p.voters.includes(id) && p.key === JSON.stringify(decision)))) {
      try { this.vote(id, decision, now); } catch (e) { if (!(e instanceof GameError)) throw e; }
    }
  }
  /** The original seat-filler bots, kept for the "dumb" bot setting. */
  private dumbBotAct(id: string) { this.as(id === this.hider ? 0 : this.partyOf(id), () => this.dumbBot(id)); }
  private dumbBot(id: string) {
    const now = this.time();
    if (this.phase === 'planning' || this.phase === 'intro') return;
    if (this.phase === 'hiding') {
      if (id === this.hider && this.settlement === null && !this.hidingJourney) {
        if (this.canHide(this.hiddenAt)) this.hiderAction('hideLock', null, now);
        else {
          const to = this.reachable[Math.min(this.reachable.length - 1, 3)];
          if (to !== undefined) {
            const options = modes.map(mode => this.routes(this.hiddenAt, mode)(to, now, this.schedule)).filter((r): r is Route => !!r).sort((a, b) => a.arrive - b.arrive);
            if (options[0] && options[0].arrive <= this.timerEnd!) this.hiderAction('hideTravel', options[0], now);
          }
        }
      }
      return;
    }
    if (this.phase === 'reveal') return;
    if (id === this.hider) { if (this.draw) this.autoKeep(now); return; }
    if (this.objectiveHere()) { this.vote(id, { kind: 'objective' }, now); return; }
    const agreed = channels.flatMap(c => [...this.votes[c].values()]).filter(p => p.voters.length).sort((a, b) => b.voters.length - a.voters.length)[0];
    if (agreed) { this.vote(id, agreed.decision, now); return; }
    if (this.journey) return;
    this.botVisited.add(this.position);
    const targets = this.activeCurse?.targets.filter(target => !this.activeCurse!.completed.has(target));
    if (this.phase === 'regional') {
      // Simple house bot: enter each plausible settlement once and ask there.
      if (!targets?.length && !this.botTowns.has(this.position) && !this.rejectedTowns.has(this.position) && !this.townCheck(now)) {
        this.botTowns.add(this.position);
        this.vote(id, { kind: 'enter' }, now);
        return;
      }
    } else {
      if (this.rejectedTowns.has(this.visitCell!) && !this.townCheck(now)) { this.vote(id, { kind: 'leave' }, now); return; }
      const ask = !this.pending && this.pool.find(q => q.rule !== 'warmer' && this.questionAllowed(q) && !this.uses[q.id]);
      if (ask && !this.botAsked) { this.botAsked = true; this.vote(id, { kind: 'ask', id: ask.id }, now); return; }
    }
    const candidates = targets?.length ? targets : this.sites.filter(s => !this.botVisited.has(s.id) &&
      (this.local ? this.visit!.blocks[s.id].hiding && !this.inspected.has(s.id) : this.atlas.cells[s.id].eligible && !this.botTowns.has(s.id) && !this.rejectedTowns.has(s.id))).map(s => s.id);
    const sorted = candidates.filter(to => to !== this.position).map(to => this.seekRoute(to, 'walk', now))
      .filter((r): r is Route => !!r).sort((a, b) => a.arrive - b.arrive);
    if (sorted[0]) this.vote(id, { kind: 'travel', to: sorted[0].to, mode: 'walk' }, now);
    else if (this.local && !this.townCheck(now)) this.vote(id, { kind: 'leave' }, now);
  }

  devAction(command: string, data: any) {
    const now = this.time();
    if (command === 'rate') {
      check([1, 2, 5, 10, 30, 60].includes(data), 'Choose a supported clock speed.');
      this.clockOffset = now; this.clockStart = this.clock(); this.rate = data;
    } else if (command === 'hiding' && this.phase === 'planning') this.startHiding(now);
    else if (command === 'regional' && (this.phase === 'planning' || this.phase === 'hiding')) {
      if (this.phase === 'planning') this.startHiding(now);
      this.startRegional(now);
    } else if (command === 'local' && (this.phase === 'planning' || this.phase === 'hiding' || this.phase === 'regional')) {
      if (this.phase === 'planning') this.startHiding(now);
      if (this.phase === 'hiding') this.startRegional(now);
      this.finishPending('The survey was closed by the playtest jump.', now);
      this.position = this.settlement!;
      this.seekArrival = 'walk';
      this.travelReset();
      this.enterTown(now);
    } else if (command === 'restart') this.begin();
    else if (command === 'seed') {
      check(Number.isSafeInteger(data), 'Enter an integer seed.');
      this.atlas = makeAtlas(data, this.scale, this.topology, this.density);
      this.start = this.atlas.start;
      this.begin();
    } else if (command === 'card') {
      const spec = CARD_SPECS.find(s => s.key === data);
      check(spec && this.hand.length < this.handLimit, 'Enter a valid card key and leave room in hand.');
      this.hand.push({ ...spec, uid: ++this.cardSerial });
    } else if (command === 'schedule') {
      check([0.25, 0.5, 1, 2].includes(data), 'Choose a supported schedule multiplier.');
      this.schedule = data;
    } else if (command === 'travel') {
      check([0.7, 1, 1.6, 3].includes(data), 'Choose a supported transport speed multiplier.');
      this.townSpeed = data;
    } else if (command === 'act') {
      check(this.ctx.isBot(data?.id), 'Only bot seats can be operated from this panel.');
      this.action(data.id, String(data.type ?? ''), data.data);
    } else throw new GameError('That playtest command is unavailable.');
  }
  debug() {
    return { seed: this.atlas.seed, hider: this.hider, secret: this.playerView(this.hider).private, metrics: this.metrics, rounds: this.roundsLog };
  }
}
export const seektopia: GameModule = { id: 'seektopia', create: ctx => new Seektopia(ctx) };
