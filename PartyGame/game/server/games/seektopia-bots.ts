// Seektopia "smart" bots, shared by the in-game bot seats and the headless sim (extras/tools/seektopia-sim.ts).
// Seekers read only what every seeker can see: the public clue log, the map, the current curse and their own position.
// The hider knows its own spot and hand, and models the seekers with the same public tracker.
import { blockDistance, hexDistance, isLand, makeTown, MODES, settlementRhyme, type Atlas, type Hex, type Mode, type Route, type Site, type Town } from '../../shared/seektopia-atlas';
import { answerOptions, LOCAL_QUESTIONS, photoMatches, RHYME_WORD_COUNT, settlementRhymes, type Distance, type Question, type RhymeOffer } from '../../shared/seektopia-clues';
import { CARD_SPECS, cardFloor, cardValue, CURSES, type Card, type CurseDef } from '../../shared/seektopia-cards';
import type { Decision, Phase, RecordClue } from '../../shared/seektopia-view';

const MODE_LIST = Object.keys(MODES) as Mode[];
/** A survey takes a trip before it answers anything, so it must split a little better than an instant question to win. */
const SURVEY_PENALTY = 1.15;
const PHOTO_BONUS = 0.85;
/** Rough seconds per hex of a typical onward trip at travel speed 1, mixing walks and rides. */
const HEX_SECONDS = 3.6;
const HUB_TAGS = ['station', 'coach', 'dock', 'port'];
const meanDistance = (g: BotHost, from: number, to: number[]) => {
  const sites = g.sites;
  let total = 0;
  for (const c of to) total += g.distance(sites[from], sites[c]);
  return to.length ? total / to.length : 0;
};

/** The parts of the Seektopia game the bots read. Seeker logic only touches the public ones. */
export interface BotHost {
  phase: Phase; phaseSeq: number;
  atlas: Atlas; start: number; position: number; sites: Site[]; distance: Distance; local: boolean;
  pool: Question[]; regionalPool: Question[]; clues: RecordClue[];
  pending: { question: Question; origin: number; walking: boolean; expires: number; rhyme?: RhymeOffer } | null;
  journey: { route: Route; next: number; stopping: boolean } | null;
  visit: Town | null; visitCell: number | null; inspected: Set<number>;
  questionLock: number; gateLock: number; errand: { done: number; back: number } | null;
  /** The errand curse in force (only one at a time), and every curse in force. */
  activeCurse: { def: CurseDef; targets: number[]; completed: Set<number> } | null;
  curses: { def: CurseDef }[];
  objectiveGate: string | null;
  questionAllowed(q: Question, ignoreLock?: boolean): boolean;
  townCheck(now: number): string | null;
  objectiveHere(): boolean;
  transportRepair(mode: Mode): unknown;
  seekRoute(to: number, mode: Mode, now: number): Route | null;
  // Hider-only knowledge.
  hand: Card[]; draw: { cards: Card[]; keep: number } | null; handLimit: number;
  town: Town | null; exploring: number; visited: Set<number>; entered: number | null; localJourney: unknown; chosen: number | null;
  settlement: number | null; hiddenAt: number; hidingJourney: unknown; reachable: number[]; timerEnd: number | null; townSpeed: number; schedule: number;
  routes(origin: number, mode: Mode): (to: number, now: number, schedule?: number) => Route | null;
  canHide(id: number): boolean;
  playable(card: Card, now: number): string | null;
  answerChoices(): string[];
  hiderAction(type: string, data: unknown, now: number): void;
  ctx: { rng: { int(n: number): number } };
  seekerBrain: SeekerBrain;
  /** Where the other search parties are, or are heading. */
  elsewhere(): number[];
}

export interface SeekerStats {
  asked: number; sequence: string[]; useless: string[]; splits: string[]; waits: number[]; trips: number[]; townChecks: number; rejected: number; stuck: string | null;
}
/** Sim hooks: force the Nth question to an id; wander = never ask just to confirm a town. */
export interface SeekerOptions { force?: { at: number; id: string }; wander?: boolean; /** Easy-mode marks: photos narrow nothing. */ ignorePhotos?: boolean }

/** Greedy split score: the expected number of candidates left after the answer (lower is better). */
function splitScore(q: Question, sites: Site[], at: Site, cands: number[], d: Distance, later?: Site) {
  const buckets = new Map<string, number>();
  // A candidate that fits several answers survives each of them, so it counts in every bucket it fits.
  for (const c of cands) for (const k of answerOptions(q, sites, at, sites[c], d, later)) buckets.set(k, (buckets.get(k) ?? 0) + 1);
  let total = 0, squares = 0;
  for (const n of buckets.values()) { total += n; squares += n * n; }
  return total ? squares / total : cands.length;
}

function rhymeCounts(g: BotHost, candidates: number[]) {
  const byEnding = new Map<string, number>();
  for (const id of candidates) {
    const word = settlementRhyme(g.atlas.cells[id].name);
    if (word) byEnding.set(word, (byEnding.get(word) ?? 0) + 1);
  }
  return byEnding;
}

function rhymeScore(g: BotHost, candidates: number[]) {
  const byEnding = rhymeCounts(g, candidates);
  const possible = settlementRhymes(g.atlas.cells.filter(cell => cell.eligible && cell.id !== g.start)).size;
  if (possible <= RHYME_WORD_COUNT || !candidates.length) return candidates.length;
  const sameEnding = [...byEnding.values()].reduce((sum, count) => sum + count * count, 0) / candidates.length;
  // The true ending always survives. Each other ending can be one of the four distractors.
  return sameEnding + (candidates.length - sameEnding) * (RHYME_WORD_COUNT - 1) / (possible - 1);
}

/**
 * The seeker team's shared reasoning. Candidates come only from public clues (with the spot they were asked from).
 * Asks the question that splits the remaining candidates best, also while riding; heads for the soonest-reachable candidate;
 * waits out a stuck gate or a hold instead of wandering off; runs curse errands by the fastest transport.
 */
export class SeekerBrain {
  towns: number[];
  blocks: number[] = [];
  confirmed = false;
  stats: SeekerStats = { asked: 0, sequence: [], useless: [], splits: [], waits: [], trips: [], townChecks: 0, rejected: 0, stuck: null };
  options: SeekerOptions = {};
  private seen = 0;
  private askedAt = new Set<string>();
  private blocksByTown = new Map<number, number[]>();
  private photoTowns = new Map<number, Town>();
  private phaseSeq = -1;
  private target: number | null = null;
  /** Where a distance survey is being walked to. */
  private surveyTo: number | null = null;
  private surveyTrips = 0;
  private idle = 0;
  private uselessKey = '';

  constructor(private g: BotHost) {
    this.towns = g.atlas.cells.filter(c => c.eligible && c.id !== g.start).map(c => c.id);
  }
  cands() { return this.g.local ? this.blocks : this.towns; }
  get mustConfirm() { return this.g.phase === 'local' && !this.confirmed && !this.options.wander; }

  /** Catch up on phase changes and new clues. Safe to call any number of times. */
  sync() {
    const g = this.g;
    if (g.phaseSeq !== this.phaseSeq) {
      this.phaseSeq = g.phaseSeq;
      this.target = null;
      this.surveyTo = null;
      this.askedAt.clear();
      if (g.phase === 'local' && g.visit) {
        this.blocks = !this.towns.includes(g.visit.hexId) ? [] : this.blocksByTown.get(g.visit.hexId) ?? g.visit.blocks.filter(b => b.hiding).map(b => b.id);
        this.confirmed = this.towns.length === 1 && this.towns[0] === g.visitCell;
      }
    }
    for (const clue of g.clues.filter(c => c.id > this.seen).reverse()) { this.seen = clue.id; this.read(clue); }
    if (g.phase === 'local' && g.visit) {
      this.blocks = this.towns.includes(g.visit.hexId) ? this.blocks.filter(b => !g.inspected.has(b)) : [];
      this.blocksByTown.set(g.visit.hexId, this.blocks);
    }
  }
  private read(clue: RecordClue) {
    const g = this.g;
    if (clue.rejected) {
      this.stats.rejected++;
      this.towns = this.towns.filter(c => c !== clue.town);
      if (g.visitCell === clue.town) this.blocks = [];
      return;
    }
    const regional = clue.town === null;
    if (!regional && (!g.local || g.visitCell !== clue.town)) return;
    this.askedAt.add(clue.questionId + '@' + clue.origin);
    // Any local reply that is not a rejection proves this is the hiding town, even a sealed one.
    if (!regional) { this.confirmed = true; this.towns = [clue.town!]; }
    const q = (regional ? g.regionalPool : g.pool).find(q => q.id === clue.questionId);
    if (!q) return;
    if (clue.photo && this.options.ignorePhotos) return;
    const sites = regional ? g.atlas.cells : g.visit!.blocks;
    // A survey compares the start with where the seekers ended up; an abandoned one has no end point.
    if (q.rule === 'warmer' && clue.later === undefined) return;
    const later = clue.later === undefined ? undefined : sites[clue.later];
    const d = regional ? hexDistance : blockDistance;
    const list = regional ? this.towns : this.blocks;
    const next = list.filter(c => {
      if (clue.photo) {
        if (!regional) return photoMatches(g.visit!, clue.photo, c);
        let town = this.photoTowns.get(c);
        if (!town) { town = makeTown(g.atlas, g.atlas.cells[c]); this.photoTowns.set(c, town); }
        return photoMatches(town, clue.photo);
      }
      if (clue.rhymeWords) {
        const word = settlementRhyme(sites[c].name);
        return word !== undefined && clue.rhymeWords.includes(word);
      }
      return answerOptions(q, sites, sites[clue.origin], sites[c], d, later, regional ? undefined : g.visit!).includes(clue.text);
    });
    // Sealed, shuffled or abandoned questions match nothing: they carry no information.
    if (!next.length) return;
    if (next.length < list.length) this.stats.splits.push(q.id);
    if (regional) this.towns = next; else this.blocks = next;
  }

  /** The best question to ask from here, ignoring the question timer when `anyTime` is set (the hider uses that to predict). */
  bestQuestion(now: number, anyTime = false): { q: Question; score: number } | null {
    // Every bot seat asks within the same moment: reuse the answer while nothing it depends on has changed.
    const g = this.g;
    const key = [now, anyTime, g.position, this.seen, this.phaseSeq, !!g.pending, g.questionLock, g.curses.map(c => c.def.id).join(','), this.stats.asked].join('|');
    if (key === this.memoKey) return this.memo;
    this.memoKey = key;
    return this.memo = this.computeBest(now, anyTime);
  }
  private memoKey = '';
  private memo: { q: Question; score: number } | null = null;
  private computeBest(now: number, anyTime: boolean): { q: Question; score: number } | null {
    const g = this.g;
    if (g.pending || g.objectiveGate === 'question' || (!anyTime && now < g.questionLock)) return null;
    const cands = this.cands();
    if (cands.length <= 1 && !this.mustConfirm) return null;
    if (g.phase === 'local' && !this.blocks.length) return null;
    const sites = g.sites, at = sites[g.position];
    const forced = this.options.force && this.options.force.at === this.stats.asked ? this.options.force.id : null;
    let best: Question | null = null, bestScore = Infinity;
    for (const q of g.pool) {
      if (this.askedAt.has(q.id + '@' + g.position)) continue;
      if (!g.questionAllowed(q, anyTime)) continue;
      if (forced) { if (q.id === forced) { best = q; bestScore = 0; } continue; }
      // A survey needs a trip first: score it by the best spot to finish it, with a little extra for the time it takes.
      let score = q.rule === 'warmer' ? (this.surveyPlan(q, now)?.score ?? Infinity) * SURVEY_PENALTY :
        q.rule === 'name-rhyme' ? rhymeScore(g, cands) : splitScore(q, sites, at, cands, g.distance);
      // The first photo also pays off later: each wrong town it rules out on arrival saves a rejected question.
      if (q.rule === 'photo' && !g.clues.some(c => c.photo)) score *= PHOTO_BONUS;
      if (score < bestScore) { bestScore = score; best = q; }
    }
    if (forced && !best) this.stats.stuck = 'forced question unavailable';
    return best ? { q: best, score: bestScore } : null;
  }
  /**
   * The best place to finish a distance survey from here: a spot at least the survey distance away that the party can
   * reach, scored by how well the answer would split the candidates (ties go to the spot closer to the candidates).
   */
  private surveyPlan(q: Question, now: number): { to: number; score: number } | null {
    // A survey measures from where it was asked, which may be behind the party if it was asked on the move.
    const g = this.g, sites = g.sites, at = sites[g.pending?.walking ? g.pending.origin : g.position], cands = this.cands(), range = q.range!;
    const ring = sites.filter(s => { const d = g.distance(at, s); return d >= range && d <= range + 1 && (g.local || isLand(s as Hex)); });
    const scored = ring.map(s => ({ to: s.id, score: splitScore(q, sites, at, cands, g.distance, s) + 0.001 * meanDistance(g, s.id, cands) }))
      .sort((a, b) => a.score - b.score);
    // Only the best few need a route check.
    for (const pick of scored.slice(0, 6)) if (this.soonest([pick.to], now, g.local ? ['walk'] : MODE_LIST)) return pick;
    return null;
  }
  private chooseQuestion(now: number): Question | null {
    const best = this.bestQuestion(now);
    if (!best) return null;
    // Each answer feeds the hider's hand, so only ask when it rules something out (or proves the town).
    if (best.score < this.cands().length - 0.01 || this.mustConfirm || this.options.force?.at === this.stats.asked) return best.q;
    const key = this.g.position + '/' + this.cands().length;
    if (key !== this.uselessKey) { this.uselessKey = key; this.stats.useless.push(best.q.id); }
    return null;
  }

  /** Arrival for a route, counting a pending breakdown on that kind of vehicle. */
  private arrival(r: Route) {
    const effect = this.g.curses.map(c => c.def.effect).find(e => e.type === 'breakdown' && e.mode === r.mode);
    return r.arrive + (effect?.type === 'breakdown' && r.legs.length > 1 ? effect.stall : 0);
  }
  private soonest(targets: number[], now: number, modes: Mode[]) {
    let pick: Route | null = null;
    for (const c of targets) for (const m of modes) {
      if (c === this.g.position) continue;
      const r = this.g.seekRoute(c, m, now);
      if (r && (!pick || this.arrival(r) < this.arrival(pick))) pick = r;
    }
    return pick;
  }
  /**
   * With many candidates left the nearest one is rarely the best next step. Weigh every candidate and every stop
   * (station, coach stop, wharf, port) by arrival time plus how far the remaining candidates would then be on average,
   * so a fast train toward the middle of the field beats a slow walk to the next village. A stop that is not itself a
   * candidate must bring the field at least a hex closer than here, so the bots never shuttle between hubs.
   */
  private bestTrip(now: number): Route | null {
    const g = this.g, perHex = HEX_SECONDS / Math.max(0.1, g.townSpeed);
    const here = meanDistance(g, g.position, this.towns), taken = g.elsewhere();
    let pick: Route | null = null, best = Infinity;
    for (const c of g.atlas.cells) {
      if (c.id === g.position) continue;
      const candidate = this.towns.includes(c.id);
      if (!candidate && !HUB_TAGS.some(t => c.tags.includes(t))) continue;
      const spread = meanDistance(g, c.id, this.towns);
      if (!candidate && spread > here - 1) continue;
      for (const m of MODE_LIST) {
        const r = g.seekRoute(c.id, m, now);
        if (!r) continue;
        // Two parties cover more ground apart: somewhere near the other one is worth less.
        const crowd = taken.reduce((t, o) => t + Math.max(0, 1 - hexDistance(g.atlas.cells[o], c) / 8), 0);
        const cost = this.arrival(r) - now + perHex * (spread + 5 * crowd);
        if (cost < best) { best = cost; pick = r; }
      }
    }
    return pick;
  }
  private wait(reason: string) {
    // A hold curse or a stuck gate is a reason to wait, not to give up.
    const hold = this.g.curses.some(c => c.def.effect.type === 'hold');
    if (!hold && ++this.idle > 240) this.stats.stuck = reason;
    return null;
  }

  /** The team's next move, or null to wait. Every bot seat votes for the same thing. */
  decide(now: number): Decision | null {
    const g = this.g;
    this.sync();
    if (g.phase !== 'regional' && g.phase !== 'local') return null;
    if (g.objectiveHere()) return { kind: 'objective' };
    const repair = MODE_LIST.find(mode => g.transportRepair(mode));
    if (repair) return { kind: 'repair', mode: repair };
    const q = this.chooseQuestion(now);
    if (q) return { kind: 'ask', id: q.id };
    return this.move(now);
  }
  private move(now: number): Decision | null {
    const g = this.g;
    if (g.journey) {
      // The answer that came in on the way ruled the destination out: get off at the next stop.
      if (g.phase === 'regional' && this.target !== null && !this.towns.includes(this.target) && !g.journey.stopping) return { kind: 'stop' };
      return null;
    }
    // A distance survey: head for the planned finishing spot (a reroll can start one unplanned).
    if (g.pending?.walking) {
      if (this.surveyTo === null || this.surveyTo === g.position) { this.surveyTo = this.surveyPlan(g.pending.question, now)?.to ?? null; this.surveyTrips++; }
      const pick = this.surveyTo === null || this.surveyTrips > 3 ? null : this.soonest([this.surveyTo], now, g.local ? ['walk'] : MODE_LIST);
      if (!pick) { this.surveyTo = null; this.surveyTrips = 0; return { kind: 'cancel' }; }
      // This trip is for the survey: an older destination that has since been ruled out is no reason to get off.
      this.target = null;
      return { kind: 'travel', to: pick.to, mode: pick.mode };
    }
    this.surveyTo = null;
    this.surveyTrips = 0;
    // Out on a regional errand walk: nothing to do until back at the gate.
    if (g.errand) return null;
    // Wait for an answer before setting off: it may change where to go.
    if (g.pending) return null;
    const curse = g.activeCurse;
    const objective = curse && g.objectiveGate === 'question' ? curse.targets.filter(c => !curse.completed.has(c)) : [];
    if (objective.length) {
      const pick = this.soonest(objective, now, g.local ? ['walk'] : MODE_LIST);
      this.target = null;
      return pick ? { kind: 'travel', to: pick.to, mode: pick.mode } : this.wait('no route to the curse objective');
    }
    if (g.phase === 'regional') {
      if (this.towns.includes(g.position)) {
        // Entering is a bet: a question in the wrong town costs 30 seconds. While a regional question could still
        // cut the field by a third or more, wait here for it instead.
        const next = this.towns.length > 2 ? this.bestQuestion(now, true) : null;
        if (next && next.score <= this.towns.length * 0.67) return null;
        if (!g.townCheck(now)) return { kind: 'enter' };
        if (now < g.gateLock) return null; // Stuck Gate: try again shortly rather than leave.
      }
      const taken = g.elsewhere(), free = this.towns.filter(c => !taken.includes(c));
      const pick = this.towns.length > 3 ? this.bestTrip(now) : this.soonest(free.length ? free : this.towns, now, MODE_LIST);
      if (!pick) return this.wait('no route to any candidate (' + this.towns.length + ' left)');
      this.idle = 0;
      // Only a candidate town is worth jumping off for when it gets ruled out; a hub stays the plan.
      this.target = this.towns.includes(pick.to) ? pick.to : null;
      return { kind: 'travel', to: pick.to, mode: pick.mode };
    }
    // Local. Leave a town that is ruled out or swept clean.
    if (!this.blocks.length) this.towns = this.towns.filter(c => c !== g.visitCell);
    if (!this.blocks.length) return g.townCheck(now) ? null : { kind: 'leave' };
    // Confirm the town with a question as soon as the timer allows; sweep blocks while it runs (a sweep can find them outright).
    const lockLeft = g.questionLock - now;
    if (this.mustConfirm && lockLeft <= 0 && g.pool.some(q => q.rule !== 'warmer' && g.questionAllowed(q))) return null;
    if (this.mustConfirm && lockLeft > 0 && lockLeft <= 3) return null;
    const pick = this.soonest(this.blocks, now, ['walk']);
    return pick ? { kind: 'travel', to: pick.to, mode: 'walk' } : this.wait('no walking route (' + this.blocks.length + ' blocks left)');
  }
  /** Called by the game whenever a seeker decision runs (human or bot), for sim stats. */
  executed(d: Decision, now: number, route?: Route) {
    if (d.kind === 'ask') { this.stats.asked++; this.stats.sequence.push(d.id); }
    else if (d.kind === 'enter') this.stats.townChecks++;
    else if (d.kind === 'travel' && route) {
      if (this.g.phase === 'regional') this.stats.waits.push(route.depart - now);
      this.stats.trips.push(route.arrive - now);
    }
  }
}

/**
 * Rough worth of holding each non-time card, in seconds of hider score, when the bot plays it at good moments.
 * Used to choose what to keep and what a casting cost may be paid with. Starting points from the one-card A/B.
 */
export const BOT_VALUE: Record<string, number> = {
  veto: 28, reroll: 40, copy: 12, limit: 30, trade1: 0, trade2: 0, trade3: 0,
  train: 14, coach: 10, ferry: 12, canal: 10, signal: 12, coachhouse: 8, drained: 8, embargo: 8, horse: 8, row: 6, bridge: 3,
  rain: 8, cobbles: 8, boots: 10, platform: 14, hold: 22, gate: 10,
  match: 14, measure: 14, radar: 14, thermo: 14, tentacles: 14, sketch: 10,
  bells: 35, post: 30, market: 30, tavern: 25, square: 18, smith: 32, climb: 28, water: 18, return: 10, fog: 2, ledger: 2,
};
export const keepValue = (c: Pick<Card, 'kind' | 'key' | 'seconds'>) => c.kind === 'time' ? cardValue(c) : BOT_VALUE[c.key] ?? 0;
const curseOf = (c: Card) => CURSES.find(d => d.id === c.key);
/** What a fresh draw from a full deck is worth on average, by the same values. */
const DRAW_VALUE = (() => {
  const copies = { time: 6, power: 3, curse: 2 };
  const deck = CARD_SPECS.flatMap(spec => Array(spec.key === 'limit' ? 2 : copies[spec.kind]).fill(spec));
  return deck.reduce((s, c) => s + keepValue(c), 0) / deck.length;
})();

/**
 * The hider bot: hides farther out, walks its town to prepare curses and settle on a spot far from the entrance,
 * keeps the cards worth most, gives the least telling true answer, seals or reshuffles questions that would narrow
 * the search a lot, and casts each curse at a moment it actually costs the seekers time.
 */
export class HiderBrain {
  private dest: number | null = null;
  constructor(private g: BotHost) {}
  /** The reasoning of whichever party the game is looking at. */
  private get seekers() { return this.g.seekerBrain; }

  act(now: number) {
    const g = this.g;
    if (g.phase === 'hiding') { this.hide(now); return; }
    if (g.phase !== 'regional' && g.phase !== 'local') return;
    this.seekers.sync();
    if (g.draw) { this.keep(now); return; }
    if (g.entered === null && !g.localJourney && this.explore(now)) return;
    this.playCard(now);
  }

  private hide(now: number) {
    const g = this.g;
    if (g.settlement !== null || g.hidingJourney) return;
    if (this.dest === null || (!g.reachable.includes(this.dest) && g.hiddenAt !== this.dest)) {
      // The farther half of what can still be reached in time, picked at random.
      const r = g.reachable;
      if (!r.length) { if (g.canHide(g.hiddenAt)) g.hiderAction('hideLock', null, now); return; }
      const low = Math.floor(r.length / 2);
      this.dest = r[low + g.ctx.rng.int(r.length - low)];
    }
    if (g.hiddenAt === this.dest) { g.hiderAction('hideLock', null, now); return; }
    const route = MODE_LIST.map(m => g.routes(g.hiddenAt, m)(this.dest!, now, g.schedule)).filter((r): r is Route => !!r && r.arrive <= g.timerEnd!)
      .sort((a, b) => a.arrive - b.arrive)[0];
    if (route) g.hiderAction('hideTravel', { to: route.to, mode: route.mode }, now);
    else this.dest = null;
  }

  /**
   * A hard-to-find block, picked at random: each hiding block is scored by how many other hiding blocks give the same answers
   * to the town questions asked from the gate (a block that blends in survives more questions), and the spot is drawn from the better half.
   */
  private spot() {
    if (this.spotPick !== null && this.spotTown === this.g.town!.hexId) return this.spotPick;
    const town = this.g.town!;
    const gate = town.blocks[town.entrance];
    const hiding = town.blocks.filter(b => b.hiding);
    const blend = new Map(hiding.map(b => [b.id, 0]));
    for (const q of LOCAL_QUESTIONS) {
      if (q.rule === 'warmer') continue;
      const buckets = new Map<string, number[]>();
      for (const b of hiding) {
        const key = answerOptions(q, town.blocks, gate, b, blockDistance)[0];
        buckets.set(key, [...(buckets.get(key) ?? []), b.id]);
      }
      for (const ids of buckets.values()) for (const id of ids) blend.set(id, blend.get(id)! + ids.length);
    }
    const ranked = [...hiding].sort((a, b) => blend.get(b.id)! - blend.get(a.id)! || a.id - b.id);
    const better = ranked.slice(0, Math.max(1, Math.ceil(ranked.length / 2)));
    this.spotTown = town.hexId;
    return this.spotPick = better[this.g.ctx.rng.int(better.length)].id;
  }
  private spotPick: number | null = null;
  private spotTown = -1;
  private explore(now: number): boolean {
    const g = this.g, town = g.town!;
    const here = town.blocks[g.exploring];
    // Prepare curses in hand first (visit the place they name), then settle on the spot.
    const needs = g.hand.map(curseOf).filter((d): d is CurseDef => !!d?.prepare && ![...g.visited].some(id => town.blocks[id].tags.includes(d.prepare!)));
    const prep = needs.flatMap(d => town.blocks.filter(b => b.tags.includes(d.prepare!))).sort((a, b) => blockDistance(a, here) - blockDistance(b, here))[0];
    const to = prep ? prep.id : this.spot();
    if (to !== g.exploring) { g.hiderAction('explore', { to }, now); return true; }
    if (g.chosen !== to && town.blocks[to].hiding) { g.hiderAction('spot', null, now); return true; }
    return false;
  }

  private keep(now: number) {
    const g = this.g, draw = g.draw!;
    const wants = draw.cards.slice().sort((a, b) => keepValue(b) - keepValue(a)).slice(0, draw.keep);
    const spent = g.hand.slice().sort((a, b) => keepValue(a) - keepValue(b)).slice(0, Math.max(0, g.hand.length + wants.length - g.handLimit));
    g.hiderAction('keep', { keep: wants.map(c => c.uid), discard: spent.map(c => c.uid) }, now);
  }

  /** How many of the seekers' candidates survive an answer to the pending question. */
  private survivors(text: string) {
    const g = this.g, p = g.pending!;
    const cands = this.seekers.cands();
    if (p.rhyme) {
      const allowed = new Set([p.rhyme.word, ...this.rhymeDecoys(p.rhyme.decoys)]);
      return cands.filter(id => allowed.has(settlementRhyme(g.atlas.cells[id].name) ?? '')).length;
    }
    return cands.filter(c => answerOptions(p.question, g.sites, g.sites[p.origin], g.sites[c], g.distance).includes(text)).length;
  }
  rhymeDecoys(decoys: string[]) {
    const counts = rhymeCounts(this.g, this.seekers.cands());
    return [...decoys].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0)).slice(0, RHYME_WORD_COUNT - 1);
  }
  /** The true answer that leaves the seekers the most candidates. */
  answer(): string | undefined {
    const choices = this.g.answerChoices();
    if (choices.length < 2) return choices[0];
    return choices.map(text => ({ text, n: this.survivors(text) })).sort((a, b) => b.n - a.n)[0].text;
  }

  private play(card: Card, pay: Card[], now: number) {
    this.g.hiderAction('play', { uid: card.uid, pay: pay.map(c => c.uid) }, now);
  }
  /** The cheapest way to pay a curse's cost from the rest of the hand, or null when it can't be paid. */
  private payment(card: Card, def: CurseDef) {
    const others = this.g.hand.filter(c => c !== card).sort((a, b) => keepValue(a) - keepValue(b));
    const time = def.timeCost ? others.find(c => c.kind === 'time' && cardFloor(c) >= def.timeCost!) : undefined;
    if (def.timeCost && !time) return null;
    const rest = others.filter(c => c !== time).slice(0, def.cost ?? 0);
    if (rest.length < (def.cost ?? 0)) return null;
    return [...(time ? [time] : []), ...rest];
  }

  private playCard(now: number) {
    const g = this.g;
    const hand = g.hand;
    const ready = (c: Card) => !g.playable(c, now);
    const limit = hand.find(c => c.key === 'limit' && ready(c));
    if (limit) return this.play(limit, [], now);
    // A question waiting for an answer that would narrow the search a lot: seal it or shuffle it.
    if (g.pending && !g.pending.walking) {
      const cands = this.seekers.cands().length;
      const answer = this.answer();
      const left = answer === undefined || cands <= 1 ? cands : this.survivors(answer);
      const ratio = cands ? left / cands : 1;
      const veto = hand.find(c => c.key === 'veto' && ready(c));
      const reroll = hand.find(c => c.key === 'reroll' && ready(c));
      if (veto && ratio <= (reroll ? 0.3 : 0.5)) return this.play(veto, [], now);
      if (reroll && ratio <= 0.6) return this.play(reroll, [], now);
    }
    const copy = hand.find(c => c.key === 'copy' && ready(c));
    if (copy) {
      const best = hand.filter(c => c !== copy && c.key !== 'copy' && c.key !== 'limit').sort((a, b) => keepValue(b) - keepValue(a))[0];
      if (best && keepValue(best) >= 20) return this.play(copy, [best], now);
    }
    for (const trade of hand.filter(c => c.key.startsWith('trade') && ready(c))) {
      // Trade the cheapest cards when the extra draw is worth more on average than what goes.
      const n = Number(trade.key.slice(-1));
      const junk = hand.filter(c => c !== trade && !c.key.startsWith('trade')).sort((a, b) => keepValue(a) - keepValue(b)).slice(0, n);
      if (junk.length === n && junk.reduce((s, c) => s + keepValue(c), 0) + 5 < (n + 1) * DRAW_VALUE) return this.play(trade, junk, now);
    }
    const curses = hand.filter(c => c.kind === 'curse').sort((a, b) => keepValue(b) - keepValue(a));
    for (const card of curses) {
      const def = curseOf(card)!;
      if (def.effect.type === 'fog' && curses.some(c => curseOf(c)!.effect.type !== 'fog')) continue;
      if (!ready(card) || !this.moment(def, now)) continue;
      const pay = this.payment(card, def);
      if (!pay || pay.reduce((s, c) => s + keepValue(c), 0) > keepValue(card)) continue;
      return this.play(card, pay, now);
    }
  }

  /** Whether casting this curse now would actually cost the seekers time. */
  private moment(def: CurseDef, now: number): boolean {
    const g = this.g, s = this.seekers, e = def.effect;
    const j = g.journey;
    const regional = g.phase === 'regional';
    const stopped = !j && !g.pending;
    // The seekers will want to ask soon (objectives and question blocks only bite then).
    const wantsToAsk = (s.cands().length > 1 || s.mustConfirm) && g.questionLock - now < 6;
    switch (e.type) {
      case 'breakdown': return !!j && j.route.mode === e.mode && j.route.legs.length - j.next >= 2;
      case 'disembark': return !!j && j.route.mode !== 'walk' && !j.stopping && j.route.arrive - now >= 30;
      case 'block-mode': return regional && stopped && !s.towns.includes(g.position) && this.modeDelay(e.mode, now) >= 15;
      case 'bridge': return regional && stopped && !s.towns.includes(g.position);
      case 'dice-speed': return stopped && (e.settlements ? regional : true) && !(regional && s.towns.includes(g.position));
      case 'dice-turn': return g.phase === 'local' && stopped && s.blocks.length > 0;
      // Only while the seekers mean to travel: not when a question is about due, nor while they wait at a candidate town.
      case 'hold': return g.questionLock - now < 8 && !g.objectiveGate; // freezes questions too: best just before the next one opens
      case 'jammed': return regional && (j ? s.towns.includes(j.route.to) : s.towns.includes(g.position));
      case 'block-category': case 'block-clue': {
        if (!wantsToAsk || g.pending) return false;
        const best = s.bestQuestion(now, true);
        return !!best && (e.type === 'block-category' ? best.q.category === e.category :
          e.clue === 'photo' ? best.q.rule === 'photo' : ['warmer', 'closer', 'higher', 'closer-than-gate'].includes(best.q.rule));
      }
      case 'visit': {
        if (!stopped || !wantsToAsk) return false;
        // In the hiding town an errand walks the seekers past blocks: never send them toward the spot.
        if (!regional && g.visitCell === g.settlement && g.chosen !== null && g.visit) {
          const spot = g.visit.blocks[g.chosen], here = g.visit.blocks[g.position];
          const near = g.visit.blocks.filter(b => b.tags.includes(e.tag)).sort((a, b) => blockDistance(a, here) - blockDistance(b, here)).slice(0, 3);
          if (near.some(b => blockDistance(b, spot) <= 2)) return false;
        }
        return true;
      }
      case 'climb': case 'water': case 'return': return stopped && wantsToAsk;
      case 'fog': return true;
    }
    return false;
  }
  /** Seconds the seekers lose reaching their soonest candidate town if this kind of transport is shut. */
  private modeDelay(mode: Mode, now: number) {
    const g = this.g;
    let all = Infinity, without = Infinity;
    for (const c of this.seekers.towns) for (const m of MODE_LIST) {
      const r = g.seekRoute(c, m, now);
      if (!r) continue;
      all = Math.min(all, r.arrive);
      if (m !== mode) without = Math.min(without, r.arrive);
    }
    return all === Infinity ? 0 : without - all;
  }
}
