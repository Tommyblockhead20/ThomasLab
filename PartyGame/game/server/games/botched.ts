// Botched — build a robot, lobby for an event, watch the simulation.
//
// Flow: intro → build → [each competition: three candidate events → modify (rounds 2+:
// remove any number of parts plus add or upgrade one, or pass) → reveal → lobby (talk) → vote → run (server-simulated, frames sent
// to the TV) → results]. Robots are fully repaired between events because every simulation starts fresh.
// Event votes are weighted by the standings. The TV shows the raw headcount.
import { botDumb, botGood, botWeighted } from '../framework/bots';
import { BASE_IDS, spotsFor, PLAYED, dealStartingHand, dealTinkerHand, TINKER_HANDS, applyTinker, type Tinker, EVENT_BY_ID, MAX_EXTRAS, START_PART_LIMIT, PART_BY_ID, SLOTS, SLOT_NAME, cannotAdd, cannotBuildAdd, cannotUpgrade, closeBox, extras, openBox, partsOf, pickEventCandidates, simulate, stats, upgradableOn, manualStart, manualStep, manualAutoMove, manualResult, MANUAL, ARENA_EVENTS, liveRun, liveTime, stickToArena, type LiveRun, type ManualMove, type ManualState, validStartingRobot, type EventDef, type EventId, type PartId, type Robot, type SimOpts, type SimResult, type Slot } from '../../shared/botched-rules';
import { Rng } from '../../shared/rng';
import { andList } from '../../shared/text';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import { BaseGame, GameError, clampInt, placementPoints, type GameContext, type GameModule } from '../framework/game';
import * as booth from './botched-booth';

/** 30 s ran out in 10 of 16 rounds people really played. It ends as soon as everyone is ready. */
const MODIFY_TIME = 40;
/** Courses in a Triple Crown. */
const CROWN = 3;
const VOTE_TIME = 20;
/** Seconds to look the robots over, on top of the host's negotiation time: both happen on one screen. */
const LOOK_TIME = 5;
const RESULTS_TIME = 14;
/** Playback is sped up so no event takes longer than this on the TV. */
const MAX_PLAYBACK = 30;
/** The TV counts down this long before the event starts, and lingers on the finish this long. Matches COUNTDOWN in the TV's Stadium. */
const COUNTDOWN = 3;
const LINGER = 3;
/** Then a slow-motion replay of the best moment for this long (not after a heat, and not where nothing sudden happens). Matches REPLAY in the TV's Stadium. */
const REPLAY = 6;
const replayFor = (event: EventId, stage?: Stage) => (stage === 'heat1' || stage === 'heat2' || event === 'tug' || event === 'hill' || event === 'manual' ? 0 : REPLAY);
/** Big fields (9+ robots) race in two heats, then the top QUALIFY from each meet in a final. Each run is shorter so an event still fits. */
const HEATS_FROM = 9;
const QUALIFY = 3;
const HEAT_PLAYBACK = 18;
/** How long the TV shows who got through after a heat. */
const HEAT_TIME = 7;
type Stage = 'heat1' | 'heat2' | 'final';
const STAGE_NAME: Record<Stage, string> = { heat1: 'Heat 1', heat2: 'Heat 2', final: 'Final' };
type Run = SimResult & { ids: string[]; playback: number; speed: number; stage?: Stage; /** Seconds left at the end for a replay. */ replay?: number };
/** Manual Mode, played live: the race state, button presses since the last tick, and recorded frames for the replay. */
interface Live { S: ManualState; ids: string[]; acts: (ManualMove | null)[]; stage?: Stage; frames: number[][][]; started: boolean; rng: Rng }
/** An event played live because somebody brought a remote control. */
interface Fight { A: LiveRun; /** Robot → seconds since anyone last touched its controls. */ idle: number[]; ids: string[]; /** Robot → the players who may steer it (empty: autopilot only). */ drivers: string[][]; /** Drivers who have touched the stick. */ awake: Set<string>; stage?: Stage; frames: number[][][]; started: boolean; event: EventId; /** Session time (ms) the frames so far cover. */ at: number }
/** The TV gets this many of the latest fight frames each tick, so a missed update leaves no hole. */
const FIGHT_TAIL = 12;
/** A remote robot sits still until driven, but after this many seconds untouched the autopilot takes over, so nobody waits on a phone left on the table. */
const HANDS_OFF = 10;
/** Milliseconds between live ticks. */
const LIVE_TICK = 100;

/** A team's tinker this round. `pass` = leave the robot alone. */
type Change = Tinker & { pass?: boolean };

export class Botched extends BaseGame {
  robots = new Map<string, Robot>();
  ready = new Set<string>();
  changes = new Map<string, Change>();
  /** Player → a tinker picked on the phone but not locked in; used if time runs out with nothing locked. */
  drafts = new Map<string, Change>();
  /** Player → what was locked in before "Change my mind"; it stands if time runs out before a new lock-in. */
  unlocked = new Map<string, Change>();
  /** Lead → what changed this round, for the TV ("added Motor, removed 2 parts"). */
  changeLabel = new Map<string, string>();
  votes = new Map<string, EventId>();
  done = new Set<EventId>();
  private eventHistory: EventId[] = [];
  private rejectedCount = new Map<EventId, number>();
  private lastRejectedRound = new Map<EventId, number>();
  private lastPicked = new Map<string, PartId[]>();
  candidates: EventDef[] = [];
  round = 0;
  total: number;
  chaos: number;
  sim: Run | null = null;
  live: Live | null = null;
  fight: Fight | null = null;
  /** Players who won a fight they drove, and who won a Hot Potato. */
  private droveToWin = new Set<string>();
  private potatoWins = new Set<string>();
  /** Triple Crown (a trial finale): everyone votes for two of six courses, and the top three run back to back with the same robots. */
  private crown: { picks: Map<string, EventId[]>; courses: EventDef[] } | null = null;
  /** Heats are on for this game (decided at the start from the robot count and the host's setting). */
  heats: boolean;
  /** This event's two heats (lead ids, seat order), the runs so far, and who got through. */
  heatIds: string[][] = [];
  stageRuns: Run[] = [];
  finalists: string[] = [];
  event: EventDef | null = null;
  results: { id: string; label: string; points: number; place: number; /** Of those points, what the sponsor paid. */ sponsor?: number }[] = [];
  notes: string[] = [];
  tally: Record<string, number> = {};
  stats = new Map<string, { wins: number; disasters: number }>();
  stockWins = new Set<string>();
  /** Player id → the id of their team's lead. Robots, readiness and results are keyed by the lead; solo players lead themselves. */
  lead = new Map<string, string>();
  /** The current crate for each team lead. */
  hands = new Map<string, PartId[]>();

  constructor(ctx: GameContext) {
    super(ctx);
    this.total = clampInt(ctx.settings.events, 3, 8) ?? 5;
    this.chaos = clampInt(ctx.settings.chaos, 0, 2) ?? 1;
    // Everyone builds their own robot (the stadium fits twelve). Pairs only when the host picks it;
    // an odd player out joins the last pair. Old saved 'auto' settings mean solo.
    const ids = ctx.ids();
    // Two or three players would make a single robot with nobody to beat, so pairs need four.
    const teams = String(ctx.settings.teamBuild ?? 'solo') === 'pairs' && ctx.ids().length >= 4;
    const order = teams ? ctx.rng.shuffle(ids.slice()) : ids;
    for (let i = 0; i < order.length; i++) {
      const lead = teams ? order[i - (i % 2)] : order[i];
      this.lead.set(order[i], teams && order.length % 2 === 1 && i === order.length - 1 && i > 0 ? order[i - 2] : lead);
    }
    for (const id of ids) {
      this.stats.set(id, { wins: 0, disasters: 0 });
      if (this.leadOf(id) === id) {
        const robot = { base: ctx.rng.pick(BASE_IDS) };
        this.robots.set(id, robot);
        this.hands.set(id, dealStartingHand(ctx.rng, robot));
      }
    }
    if (ctx.trial === 'crown') {
      this.crown = { picks: new Map(), courses: [] };
      this.total = CROWN;
      this.heats = false;
      this.go('intro', 1, () => this.startBuild(), { fixed: true });
      return;
    }
    this.heats = String(ctx.settings.heats ?? 'auto') !== 'off' && this.leads().length >= HEATS_FROM;
    // Each heated event is three runs, so play fewer events (5 → 3).
    if (this.heats) this.total = Math.max(3, this.total - 2);
    const pairs = this.leads().filter((l) => this.members(l).length > 1);
    // Both hosts say hello here, and explain the rules once everybody has something to do.
    ctx.narrate(`Welcome to Botched.${pairs.length ? ` [rita] Here are your teams: ${pairs.map((l) => this.teamName(l)).join('; ')}. Build a robot together!` : ''}`, true);
    this.go('intro', 12 + (pairs.length ? 3 + 2 * pairs.length : 0), () => this.startBuild(), { fixed: true });
  }

  private leadOf(id: string) {
    return this.lead.get(id) ?? id;
  }
  /** Team leads in seat order. Late joiners (no team yet) are skipped: they have no robot. */
  private leads() {
    return this.ctx.ids().filter((id) => this.lead.get(id) === id);
  }
  private members(lead: string) {
    return this.ctx.ids().filter((id) => this.lead.get(id) === lead);
  }
  private teamName(lead: string) {
    return this.members(lead).map((id) => this.ctx.name(id)).join(' & ');
  }
  private robotOf(id: string) {
    return this.robots.get(this.leadOf(id)) ?? {};
  }
  /** Mark (or clear) a whole team in a per-player store, so either teammate can lock in for both. */
  private markTeam(id: string, on: boolean, store: Set<string>) {
    for (const m of this.members(this.leadOf(id))) on ? store.add(m) : store.delete(m);
  }

  private startBuild() {
    const secs = clampInt(this.ctx.settings.buildTime, 30, 180) ?? 90;
    this.ready.clear();
    this.ctx.narrate(booth.rules(this.ctx.rng, this.heats ? `With ${this.leads().length} robots, every event runs in two heats. The top ${QUALIFY} from each race again in the final. The rest of you can watch.` : undefined), false, 'build');
    this.go('build', secs, () => this.startRound(), { label: 'Build' });
  }

  private startRound(): void {
    if (this.crown?.courses.length) return this.nextCourse();
    this.round++;
    for (const [l, r] of this.robots) this.robots.set(l, closeBox(r));
    this.votes.clear();
    this.changes.clear();
    this.drafts.clear();
    this.unlocked.clear();
    this.changeLabel.clear();
    this.ready.clear();
    this.candidates = pickEventCandidates(this.ctx.rng, {
      round: this.round,
      totalRounds: this.total,
      history: this.eventHistory,
      rejectedCount: this.rejectedCount,
      lastRejectedRound: this.lastRejectedRound,
      players: this.leads().length,
    });
    if (this.crown) {
      this.candidates = this.ctx.rng.sample(PLAYED.filter((e) => !(e.id === 'relay' && this.leads().length < 4)), 6);
      this.ctx.sfx('sting');
      this.ctx.narrate(booth.crownVote, true);
      return this.go('vote', this.scaled(VOTE_TIME + 10, 1), () => this.crownCourses(), { label: 'Pick two' });
    }
    this.ctx.sfx('sting');
    if (this.round === 1) {
      for (const l of this.leads()) this.lastPicked.set(l, partsOf(this.robots.get(l) ?? {}));
      return this.lobby();
    }
    const leads = this.leads();
    const counts = TINKER_HANDS(this.round);
    const deliverable = (l: string) => {
      const upgs = upgradableOn(this.robots.get(l));
      const c = upgs.filter((id) => PART_BY_ID[id].rarity === 'common').length;
      const u = upgs.filter((id) => PART_BY_ID[id].rarity === 'uncommon').length;
      return Math.min(counts.common, c) + Math.min(counts.uncommon, u);
    };
    const targetUpgrades = leads.length > 0 && leads.every((l) => deliverable(l) >= 2) ? 2 : 1;
    for (const l of leads) {
      this.hands.set(
        l,
        dealTinkerHand(this.ctx.rng, counts, this.robots.get(l)!, this.hands.get(l) ?? [], this.lastPicked.get(l) ?? [], targetUpgrades),
      );
    }
    this.overclock();
    this.ctx.narrate(booth.tinker(this.ctx.rng, this.round, this.options()), false, 'build');
    this.go('modify', MODIFY_TIME, () => this.applyChanges(), { label: 'Tinker' });
  }

  /** The three courses with the most votes, then one last tinker to get a robot ready for all of them. */
  private crownCourses() {
    if (this.phase !== 'vote') return;
    const weights = this.voteWeights(), votes = (e: EventId) => [...this.crown!.picks].reduce((n, [id, l]) => n + (l.includes(e) ? (weights.get(id) ?? 1) : 0), 0);
    this.crown!.courses = this.ctx.rng.shuffle([...this.candidates]).sort((a, b) => votes(b.id) - votes(a.id)).slice(0, CROWN);
    this.tally = Object.fromEntries(this.crown!.courses.map((c) => [c.id, [...this.crown!.picks.values()].filter((l) => l.includes(c.id)).length]));
    this.candidates = this.crown!.courses;
    for (const l of this.leads()) this.hands.set(l, dealTinkerHand(this.ctx.rng, TINKER_HANDS(3), this.robots.get(l)!, this.hands.get(l) ?? [], partsOf(this.robots.get(l) ?? {}), 1));
    this.ctx.sfx('reveal');
    this.ctx.narrate(booth.crownLast(this.candidates.map((c) => c.name).join(', then ')), true, 'last');
    this.go('modify', MODIFY_TIME, () => this.applyChanges(), { label: 'Last tinker' });
  }
  private nextCourse() {
    this.round++;
    this.launch(this.crown!.courses[this.round - 1]);
  }

  /** An overclock chip that sat through an event pops off and upgrades a random part. */
  private overclock() {
    for (const l of this.leads()) {
      const r = this.robots.get(l);
      const at = r && SLOTS.find((s) => r[s] === 'overclock');
      if (!r || !at) continue;
      const out: Robot = { ...r, lv: { ...r.lv } };
      delete out[at];
      delete out.lv![at];
      const ups = SLOTS.filter((s) => !cannotUpgrade(out, s));
      const s = ups.length ? this.ctx.rng.pick(ups) : null;
      if (s) out.lv![s] = 2;
      this.robots.set(l, out);
      this.changeLabel.set(l, s ? `overclock upgraded ${PART_BY_ID[out[s]!].name}` : 'overclock fizzled (nothing to upgrade)');
    }
  }

  private applyChanges() {
    for (const id of this.leads()) {
      this.lastPicked.set(id, []);
      const c = this.changes.get(id) ?? this.unlocked.get(id) ?? this.drafts.get(id);
      const r = this.robots.get(id);
      if (!c || !r || c.pass) continue;
      const res = applyTinker(r, c, this.hands.get(id));
      if ('error' in res) continue;
      this.robots.set(id, res.robot);
      if (c.add?.part) this.lastPicked.set(id, [c.add.part]);
      if (res.label) this.changeLabel.set(id, [this.changeLabel.get(id), res.label].filter(Boolean).join(', '));
    }
    if (this.crown) {
      for (const [l, r] of this.robots) if (r.box) this.robots.set(l, openBox(r, this.ctx.rng));
      this.round = 0;
      return this.nextCourse();
    }
    this.lobby();
  }

  /** "Drag Race, Sumo or Mud Bog". */
  private options() {
    const names = this.candidates.map((c) => c.name);
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : names[0];
  }

  /** Robots, the events up for a vote, and the arguing, all at once. */
  private lobby() {
    const secs = clampInt(this.ctx.settings.lobbyTime, 5, 90) ?? 10;
    // Mystery boxes open now, so their owners can argue for an event that suits what they got.
    for (const l of this.leads()) {
      const r = this.robots.get(l), open = r && openBox(r, this.ctx.rng);
      if (!open?.box) continue;
      this.robots.set(l, open);
      this.changeLabel.set(l, [this.changeLabel.get(l), `mystery box: ${PART_BY_ID[open[open.box]!].name}`].filter(Boolean).join(', '));
    }
    this.ctx.narrate(booth.negotiate(this.ctx.rng, this.round === 1 ? this.options() : undefined));
    this.go('lobby', this.scaled(secs + LOOK_TIME, secs / 10), () => this.startVote(), { label: 'Negotiate' });
  }

  private startVote() {
    this.ctx.sfx('drum');
    this.go('vote', this.scaled(VOTE_TIME, 1), () => this.run(), { label: 'Vote' });
  }

  /** Points per place this event: 100 in the first, rising evenly to 200 in the last, so the leader can still be caught. */
  private worth() {
    if (this.crown) return 150;
    const last = Math.min(this.total, PLAYED.length);
    return last <= 1 ? 200 : Math.round(100 + (100 * (Math.min(this.round, last) - 1)) / (last - 1));
  }

  /** What a sponsor pays: three quarters of a place for the top half, double for winning a field of four or more. */
  private sponsorPay(place: number, field: number) {
    if (place > Math.max(1, Math.floor(field / 2))) return 0;
    return Math.round((this.worth() * 0.75) / 5) * 5 * (place === 1 && field >= 4 ? 2 : 1);
  }

  /** Vote weight by current standings: 1.0 for 1st, 2.0 for last, linear by mid-rank in between (1.0 when all tied). */
  private voteWeights(): Map<string, number> {
    const ids = this.ctx.ids();
    const out = new Map<string, number>();
    if (ids.length <= 1) {
      for (const id of ids) out.set(id, 1);
      return out;
    }
    const scores = ids.map((id) => this.ctx.scores.get(this.leadOf(id)) ?? 0);
    const positions = scores.map((sc) => {
      const higher = scores.filter((o) => o > sc + 1e-9).length;
      const same = scores.filter((o) => Math.abs(o - sc) <= 1e-9).length;
      return higher + (same - 1) / 2;
    });
    const minPos = Math.min(...positions);
    const maxPos = Math.max(...positions);
    ids.forEach((id, i) => {
      out.set(id, maxPos > minPos + 1e-9 ? 1 + (positions[i] - minPos) / (maxPos - minPos) : 1);
    });
    return out;
  }

  /** Weight 1 for the leader, 2 for last, with tied robots sharing the same mid-rank weight. TV `tally` keeps raw voter counts. */
  private winner(): { chosen: EventDef; weightedTally: Record<string, number> } {
    const counts = new Map<EventId, number>();
    const weights = new Map<EventId, number>();
    const playerWeights = this.voteWeights();
    for (const [id, event] of this.votes) {
      const weight = playerWeights.get(id) ?? 1;
      counts.set(event, (counts.get(event) ?? 0) + 1);
      weights.set(event, (weights.get(event) ?? 0) + weight);
    }
    this.tally = Object.fromEntries(this.candidates.map((c) => [c.id, counts.get(c.id) ?? 0]));
    const weightedTally = Object.fromEntries(this.candidates.map((c) => [c.id, Math.round((weights.get(c.id) ?? 0) * 100) / 100]));
    const total = this.candidates.reduce((a, c) => a + (weights.get(c.id) ?? 0), 0);
    if (!total) return { chosen: this.ctx.rng.pick(this.candidates), weightedTally };
    let roll = this.ctx.rng.next() * total;
    for (const c of this.candidates) {
      roll -= weights.get(c.id) ?? 0;
      if (roll < 0) return { chosen: c, weightedTally };
    }
    return { chosen: this.candidates[this.candidates.length - 1], weightedTally };
  }

  private run() {
    if (this.crown) return this.crownCourses();
    const { chosen: ev, weightedTally } = this.winner();
    this.done.add(ev.id);
    this.eventHistory.push(ev.id);
    for (const c of this.candidates) {
      if (c.id !== ev.id) {
        this.rejectedCount.set(c.id, (this.rejectedCount.get(c.id) ?? 0) + 1);
        this.lastRejectedRound.set(c.id, this.round);
      }
    }
    this.ctx.playtest?.record('event-vote', { round: this.round, event: ev.id, votes: this.tally, weightedVotes: weightedTally });
    this.launch(ev);
  }

  private launch(ev: EventDef) {
    this.event = ev;
    this.stageRuns = [];
    this.finalists = [];
    const ids = this.leads();
    // Hot Potato knocks robots out one by one, so the whole field runs together.
    if (this.heats && ids.length >= HEATS_FROM && ev.id !== 'potato') {
      // Random, balanced heats (a fresh draw every event), each kept in seat order.
      const sh = this.ctx.rng.shuffle(ids.slice());
      const one = new Set(sh.slice(0, Math.ceil(sh.length / 2)));
      this.heatIds = [ids.filter((id) => one.has(id)), ids.filter((id) => !one.has(id))];
      return this.runStage('heat1', this.heatIds[0]);
    }
    this.heatIds = [];
    this.runStage(undefined, ids);
  }

  private runStage(stage: Stage | undefined, ids: string[]) {
    const ev = this.event!;
    const robots = ids.map((id) => this.robots.get(id)!);
    const seed = this.ctx.rng.int(2 ** 31);
    if (ev.id === 'manual') return this.startLive(stage, ids, robots, seed);
    const opts = ev.id === 'relay' ? { teams: this.relayTeams(ids) } : {};
    if (ids.some((id) => this.driversOf(id).length)) return this.startFight(stage, ids, robots, seed, opts);
    const res = simulate(ev.id, robots, seed, this.chaos, opts);
    const simTime = res.frames.length * res.dt;
    // Hot Potato plays in real time: its fuse and surface changes are meant to be watched.
    const speed = ev.id === 'potato' ? 1 : Math.max(1, simTime / (stage ? HEAT_PLAYBACK : MAX_PLAYBACK));
    const playback = simTime / speed;
    this.sim = { ...res, ids, playback, speed, stage, replay: replayFor(ev.id, stage) };
    const log = this.ctx.playtest;
    if (log) {
      const places = this.places(this.sim);
      log.record('event-run', {
        round: this.round, event: ev.id, stage: stage ?? 'all', seed, simSeconds: simTime, playbackSeconds: playback,
        robots: ids.map((id, i) => ({ seat: log.seat(id), build: robots[i], value: res.value[i], place: places[i] })),
        incidents: res.notes.map(([i, note]) => ({ seat: log.seat(ids[i]), note })),
      });
    }
    this.ctx.sfx('start');
    if (stage === 'heat1') this.ctx.narrate(booth.course(ev.id, ev.name, ', heat one'), true);
    else if (stage === 'heat2') this.ctx.narrate(booth.heatTwo(ev.name), true);
    else if (stage === 'final') this.ctx.narrate(booth.final(ev.name, ids.map((id) => this.teamName(id)).join(', ')), true);
    else this.ctx.narrate(booth.course(ev.id, ev.name), true);
    this.go('run', Math.ceil(playback) + COUNTDOWN + LINGER + replayFor(ev.id, stage), () => this.afterRun(), { fixed: true, label: stage ? `${ev.name} · ${STAGE_NAME[stage]}` : ev.name });
  }

  /** Relay teams by standings: 1st with last, 2nd with second-last… An odd robot out (the middle one) joins the top pair. */
  private relayTeams(ids: string[]) {
    const sc = (id: string) => this.ctx.scores.get(id) ?? 0;
    const order = ids.map((id, i) => i).sort((a, b) => sc(ids[b]) - sc(ids[a]) || a - b);
    const teams: number[][] = [];
    for (let a = 0, b = order.length - 1; a < b; a++, b--) teams.push([order[a], order[b]]);
    if (order.length % 2) {
      const mid = order[(order.length - 1) / 2];
      if (teams.length) teams[0].splice(1, 0, mid);
      else teams.push([mid]);
    }
    return teams;
  }

  /** Manual Mode: a live race steered from the phones. */
  private startLive(stage: Stage | undefined, ids: string[], robots: Robot[], seed: number) {
    const ev = this.event!;
    const S = manualStart(robots, seed);
    this.live = { S, ids, acts: ids.map(() => null), stage, frames: [], started: false, rng: new Rng(seed + 1) };
    this.sim = null;
    this.ctx.sfx('start');
    this.ctx.narrate(booth.course(ev.id, ev.name, `${stage ? `, ${STAGE_NAME[stage].toLowerCase()}` : ''}! Grab your phones`), true);
    this.go('live', COUNTDOWN + MANUAL.time + 2, () => this.endLive(), { fixed: true, label: stage ? `${ev.name} · ${STAGE_NAME[stage]}` : ev.name });
    const seq = this.phaseSeq;
    this.ctx.after(COUNTDOWN * 1000, () => {
      if (this.phaseSeq !== seq || !this.live) return;
      this.live.started = true;
      this.tickLive(seq);
    });
  }

  private tickLive(seq: number) {
    const L = this.live;
    if (this.phaseSeq !== seq || !L) return;
    // Teams with no human on them drive on autopilot.
    L.ids.forEach((lead, i) => {
      if (this.members(lead).every((m) => this.ctx.isBot(m))) L.acts[i] = manualAutoMove(L.S, i, L.rng);
    });
    manualStep(L.S, LIVE_TICK / 1000, L.acts);
    L.acts = L.ids.map(() => null);
    L.frames.push(this.liveFrame());
    this.ctx.update();
    if (L.S.over) {
      this.ctx.after(1500, () => this.phaseSeq === seq && this.endLive());
      return;
    }
    this.ctx.after(LIVE_TICK, () => this.tickLive(seq));
  }

  /** The people who can steer this robot: its team's humans, if it carries a remote control. */
  private driversOf(lead: string) {
    return partsOf(this.robots.get(lead) ?? {}).includes('remote') ? this.members(lead).filter((m) => !this.ctx.isBot(m)) : [];
  }

  private startFight(stage: Stage | undefined, ids: string[], robots: Robot[], seed: number, opts: SimOpts) {
    const ev = this.event!;
    const A = liveRun(ev.id as Exclude<EventId, 'manual'>, robots, seed, this.chaos, opts);
    this.fight = { A, ids, drivers: ids.map((id) => this.driversOf(id)), awake: new Set(), stage, frames: [A.frame()], started: false, event: ev.id, at: 0, idle: ids.map(() => 0) };
    const arena = ARENA_EVENTS.includes(ev.id);
    this.sim = null;
    this.ctx.sfx('start');
    const who = ids.filter((_, i) => this.fight!.drivers[i].length).map((id) => this.teamName(id));
    this.ctx.narrate(booth.remote(ev.name + (stage ? `, ${STAGE_NAME[stage].toLowerCase()}` : ''), andList(who), who.length > 1, arena), true);
    this.go('fight', COUNTDOWN + liveTime(ev.id) + LINGER + 2 + replayFor(ev.id, stage), () => this.endFight(), { fixed: true, label: stage ? `${ev.name} · ${STAGE_NAME[stage]}` : ev.name });
    const seq = this.phaseSeq;
    this.ctx.after(COUNTDOWN * 1000, () => {
      if (this.phaseSeq !== seq || !this.fight) return;
      this.fight.started = true;
      this.fight.at = this.clock();
      this.tickFight(seq);
    });
  }

  private clock() {
    return this.ctx.now?.() ?? Date.now();
  }

  private tickFight(seq: number) {
    const F = this.fight;
    if (this.phaseSeq !== seq || !F) return;
    // Nobody holding the stick (never touched it, or their phone dropped out): the autopilot drives.
    const here = new Set(this.ctx.activeIds());
    const fight = ARENA_EVENTS.includes(F.event), waiting: boolean[] = F.A.extra().waiting ?? [];
    F.drivers.forEach((d, i) => {
      if (!d.length) return;
      if (fight) { if (!d.some((id) => here.has(id) && F.awake.has(id))) F.A.steer[i] = null; return; }
      // Races: let go and it stops. Only a phone that has dropped out, or been left alone for a while, gets the autopilot.
      const h = F.A.hands[i];
      F.idle[i] = h?.go || h?.boost || waiting[i] ? 0 : F.idle[i] + LIVE_TICK / 1000;
      if (!d.some((id) => here.has(id)) || F.idle[i] > HANDS_OFF) F.A.hands[i] = null;
      else F.A.hands[i] ??= { go: false, boost: false };
    });
    // Timers always fire a little late, so play however many ticks have really gone by.
    for (; F.at + LIVE_TICK <= this.clock() && !F.A.done(); F.at += LIVE_TICK) {
      F.A.step(LIVE_TICK / 1000);
      F.frames.push(F.A.frame());
    }
    this.ctx.update();
    if (F.A.done()) {
      this.ctx.after((LINGER + replayFor(F.event, F.stage)) * 1000, () => this.phaseSeq === seq && this.endFight());
      return;
    }
    this.ctx.after(LIVE_TICK, () => this.tickFight(seq));
  }

  private endFight() {
    const F = this.fight;
    if (!F) return;
    this.fight = null;
    // Cut short by the host: play the rest out at once.
    F.A.step(120);
    const res = F.A.done()!;
    this.sim = { ...res, ids: F.ids, playback: 0, speed: 1, stage: F.stage };
    const best = Math.max(...res.value);
    if (F.ids.length >= ACHIEVEMENT_TARGETS.bt_min_field && F.stage !== 'heat1' && F.stage !== 'heat2') res.value.forEach((v, i) => { if (v === best) for (const d of F.drivers[i]) if (F.awake.has(d)) this.droveToWin.add(d); });
    this.ctx.playtest?.record('event-run', { round: this.round, event: F.event, stage: F.stage ?? 'all', live: true, values: res.value });
    this.afterRun();
  }

  private liveFrame() {
    return this.live!.S.bots.map((b) => [Math.round(b.x * 100) / 100, Math.round(b.y * 100) / 100, b.duck > 0 ? 1 : 0, b.doneT != null ? 5 : b.stun > 0 ? 2 : 0, b.hits]);
  }

  private endLive() {
    const L = this.live;
    if (!L) return;
    this.live = null;
    const res = manualResult(L.S);
    this.sim = { ...res, frames: L.frames.length ? L.frames : res.frames, dt: LIVE_TICK / 1000, ids: L.ids, playback: 0, speed: 1, stage: L.stage };
    this.ctx.playtest?.record('event-run', { round: this.round, event: 'manual', stage: L.stage ?? 'all', live: true, values: res.value });
    this.afterRun();
  }

  /** Place of each robot in a run (1 = best; equal values share a place). */
  private places(s: Run) {
    return s.value.map((v) => 1 + s.value.filter((o) => o > v + 1e-9).length);
  }

  private afterRun() {
    const s = this.sim!;
    if (!s.stage || s.stage === 'final') {
      if (s.stage) this.stageRuns.push(s);
      return this.score();
    }
    this.stageRuns.push(s);
    // Top QUALIFY go through; a tie on the line is broken by the run order, so the final stays small.
    const pl = this.places(s);
    const through = s.ids.map((id, i) => ({ id, p: pl[i], i })).sort((a, b) => a.p - b.p || a.i - b.i).slice(0, QUALIFY).map((x) => x.id);
    this.finalists.push(...through);
    this.ctx.sfx('sting');
    this.ctx.narrate(booth.through(this.ctx.rng, through.map((id) => this.teamName(id)).join(', ')));
    this.go('heat', HEAT_TIME, () => this.nextStage(), { fixed: true, label: `${STAGE_NAME[s.stage]} results` });
  }

  private nextStage() {
    const last = this.sim?.stage;
    if (last === 'heat1') return this.runStage('heat2', this.heatIds[1]);
    const order = this.leads();
    this.runStage('final', order.filter((id) => this.finalists.includes(id)));
  }

  /** With heats: one combined field. Finalists rank by the final; everyone else by their heat place, after all finalists. */
  private combined(): Run {
    const fin = this.stageRuns.find((r) => r.stage === 'final')!;
    const ids: string[] = [], value: number[] = [], label: string[] = [], notes: [number, string][] = [];
    const finPl = this.places(fin);
    fin.ids.forEach((id, i) => {
      ids.push(id);
      value.push(1000 - finPl[i]);
      label.push(`${fin.label[i]} (final)`);
    });
    for (const h of this.stageRuns.filter((r) => r.stage !== 'final')) {
      const pl = this.places(h);
      h.ids.forEach((id, i) => {
        if (ids.includes(id)) return;
        ids.push(id);
        value.push(100 - pl[i]);
        label.push(`${h.label[i]} (${STAGE_NAME[h.stage!].toLowerCase()})`);
      });
    }
    for (const r of this.stageRuns) for (const [i, t] of r.notes) notes.push([ids.indexOf(r.ids[i]), t]);
    return { ...fin, ids, value, label, notes };
  }

  private score() {
    const s = this.sim!.stage ? this.combined() : this.sim!;
    const pts = placementPoints(s.ids.map((id, i) => ({ id, value: s.value[i] })), true, this.worth());
    for (const [id, p] of pts) for (const m of this.members(id)) this.ctx.addScore(m, p);
    const sorted = s.ids.map((id, i) => ({ id, i })).sort((a, b) => s.value[b.i] - s.value[a.i]);
    this.results = sorted.map(({ id, i }) => ({ id, label: s.label[i], points: pts.get(id) ?? 0, place: 1 + sorted.filter((o) => s.value[o.i] > s.value[i] + 1e-9).length }));
    for (const res of this.results) {
      const pay = this.sponsorPay(res.place, s.ids.length);
      if (!pay || !partsOf(this.robots.get(res.id)!).includes('sponsor')) continue;
      res.sponsor = pay;
      res.points += res.sponsor;
      for (const m of this.members(res.id)) this.ctx.addScore(m, res.sponsor);
    }
    const log = this.ctx.playtest;
    log?.record('event-score', {
      round: this.round, event: s.event,
      results: this.results.map(({ id, place, points }) => ({ seat: log.seat(id), place, points })),
    });
    const nm = (i: number) => this.teamName(s.ids[i]);
    const credit = (lead: string, k: 'wins' | 'disasters') => this.members(lead).forEach((m) => this.stats.get(m)![k]++);
    const seen = new Set<string>();
    this.notes = [];
    for (const [i, t] of s.notes) {
      const text = t.replace('%', nm(i));
      if (seen.has(text)) continue;
      seen.add(text);
      this.notes.push(text);
      credit(s.ids[i], 'disasters');
    }
    // Photo finish: judged on the deciding run (the final, with heats).
    // Values carry event-specific offsets (finished races are 1000 − time), so compare absolute gaps: seconds or metres.
    const f = this.sim!;
    const fs = f.ids.map((id, i) => ({ id, i })).sort((a, b) => f.value[b.i] - f.value[a.i]);
    const v = fs.map(({ i }) => f.value[i]);
    const close: Partial<Record<string, number>> = { drag: 0.15, obstacle: 0.15, water: 0.15, hill: 0.3, jump: 0.3 };
    const tol = close[s.event];
    if (tol != null && v.length > 1 && v[0] > 0 && v[0] - v[1] < tol) this.notes.unshift(`Photo finish between ${this.teamName(fs[0].id)} and ${this.teamName(fs[1].id)}!`);
    const winners = this.results.filter(result => result.place === 1);
    const tiedEveryone = winners.length > 1 && winners.length === s.ids.length;
    if (s.event === 'potato' && s.ids.length >= ACHIEVEMENT_TARGETS.bt_min_field) for (const { id } of winners) this.members(id).forEach((m) => this.potatoWins.add(m));
    for (const { id } of tiedEveryone ? [] : winners) {
      credit(id, 'wins');
      const parts = extras(this.robots.get(id)!);
      if (parts <= 1) {
        if (s.ids.length >= ACHIEVEMENT_TARGETS.bt_min_field) this.members(id).forEach(m => this.stockWins.add(m));
        this.notes.push(`${this.teamName(id)} took first with ${parts ? 'one part' : 'a stock robot'}.`);
      }
    }
    this.notes = this.notes.slice(0, 5);
    this.ctx.sfx('win');
    const names = andList(winners.map(({ id }) => this.teamName(id)));
    const eventName = EVENT_BY_ID[s.event].name;
    // Why the others didn't win: their mishaps, each once, and never the winner's.
    const first = new Set(winners.map((w) => w.id));
    const failed = [...new Set(s.notes.filter(([i, t]) => !first.has(s.ids[i]) && !booth.WENT_WELL.test(t)).map(([i, t]) => t.replace('%', nm(i))))];
    this.ctx.narrate(tiedEveryone ? booth.allTied(eventName) : booth.result(this.ctx.rng, winners.length > 1 ? `${names} tie for first in the ${eventName}!` : `${names} wins the ${eventName}!`, this.notes.find((t) => /^Photo finish|took first/.test(t)) ?? s.notes.filter(([i, t]) => first.has(s.ids[i]) && booth.WENT_WELL.test(t)).map(([i, t]) => t.replace('%', nm(i)))[0] ?? '', failed), false, 'win');
    this.go('results', RESULTS_TIME, () => (this.round >= this.total || this.done.size >= PLAYED.length ? this.finishGame() : this.startRound()), { fixed: true });
  }

  private finishGame() {
    const ids = this.ctx.ids();
    const ranked = ids.slice().sort((a, b) => (this.ctx.scores.get(b) ?? 0) - (this.ctx.scores.get(a) ?? 0));
    const awards = [];
    const top = (f: (id: string) => number) => {
      const b = ids.slice().sort((x, y) => f(y) - f(x))[0];
      return b && f(b) > 0 ? b : null;
    };
    const champ = top((id) => this.stats.get(id)!.wins);
    if (champ) awards.push({ title: 'Trophy Shelf', playerId: champ, detail: `${this.stats.get(champ)!.wins} event wins`, icon: '🏆' });
    const disaster = top((id) => this.stats.get(id)!.disasters);
    if (disaster) awards.push({ title: 'Spectacular Failure', playerId: disaster, detail: `${this.stats.get(disaster)!.disasters} memorable mishaps`, icon: '💥' });
    const sink = top((id) => extras(this.robotOf(id)));
    if (sink) awards.push({ title: 'Kitchen Sink', playerId: sink, detail: `${extras(this.robotOf(sink))} parts bolted on`, icon: '🚰' });
    const stats = Object.fromEntries(this.ctx.ids().map((id) => [id, [
      { label: 'Event wins', value: this.stats.get(id)!.wins },
      { label: 'Mishaps', value: this.stats.get(id)!.disasters, lower: true },
      { label: 'Parts on the final bot', value: extras(this.robotOf(id)) },
      { label: 'Upgraded parts', value: Object.keys(this.robotOf(id).lv ?? {}).length },
    ]]));
    const T = ACHIEVEMENT_TARGETS;
    const topScore = ranked.length ? (this.ctx.scores.get(ranked[0]) ?? 0) : 0;
    const neededWins = this.heats ? T.bt_heated_wins : T.bt_wins;
    const bigEnoughField = this.leads().length >= T.bt_min_field;
    const achievements = Object.fromEntries(
      ids.map((id) => {
        const list: EarnedAchievement[] = [];
        const w = this.stats.get(id)?.wins ?? 0;
        const d = this.stats.get(id)?.disasters ?? 0;
        if (w >= neededWins) list.push({ id: 'bt_double', value: w });
        if (this.stockWins.has(id)) list.push('bt_stock');
        if (this.droveToWin.has(id)) list.push('bt_driver');
        if (this.potatoWins.has(id)) list.push('bt_potato');
        if (bigEnoughField && topScore > 0 && (this.ctx.scores.get(id) ?? 0) === topScore && d === 0) list.push('bt_clean');
        return [id, list];
      }),
    );
    const winners = ranked.filter(id => (this.ctx.scores.get(id) ?? 0) === topScore);
    const headline = winners.length === 1 ? `${this.ctx.name(winners[0])} wins Botched` : `${andList(winners.map(id => this.ctx.name(id)))} tie for first`;
    this.ctx.finish({ headline, awards, stats, achievements });
  }

  waitsForScreen() {
    return this.phase === 'run';
  }

  // ---------- input ----------
  action(id: string, type: string, data: any): void | 'private' {
    switch (type) {
      case 'build': {
        if (this.phase !== 'build') throw new GameError('Building is over.');
        const lead = this.leadOf(id);
        if (!this.robots.has(lead)) throw new GameError('You joined after the robots were assigned. Cheer for someone!');
        const robot = validStartingRobot(data?.robot, this.hands.get(lead) ?? []);
        if (!robot) throw new GameError('Fit up to three parts from your rack, including at most one uncommon.');
        this.robots.set(lead, robot);
        this.markTeam(id, !!data?.ready, this.ready);
        break;
      }
      case 'modify': {
        if (this.phase !== 'modify') throw new GameError('Too late to tinker.');
        const r = this.robots.get(this.leadOf(id));
        if (!r) throw new GameError('You have no robot this game.');
        const team = this.members(this.leadOf(id));
        const put = (c: Change) => team.forEach((m) => this.changes.set(m, c));
        const op = data?.op;
        if (op === 'pass') { put({ removes: [], pass: true }); team.forEach((m) => this.unlocked.delete(m)); }
        else if (op === 'undo') team.forEach((m) => { const c = this.changes.get(m); if (c) this.unlocked.set(m, c); this.changes.delete(m); });
        else if (op === 'draft') {
          // Not a lock-in: just remembered in case the timer runs out.
          const t: Tinker = { removes: Array.isArray(data?.removes) ? data.removes.slice(0, SLOTS.length) : [], add: data?.add?.part ? { part: data.add.part, slot: data.add.slot } : undefined };
          const res = t.removes.length || t.add ? applyTinker(r, t, this.hands.get(this.leadOf(id)) ?? []) : null;
          team.forEach((m) => (res && !('error' in res) && res.label ? this.drafts.set(m, t) : this.drafts.delete(m)));
          return;
        } else if (op === 'set' || op === 'add' || op === 'remove') {
          // 'set' = { removes: Slot[], add?: {part, slot} }. 'add'/'remove' are the old one-step forms.
          const t: Tinker =
            op === 'set'
              ? { removes: Array.isArray(data?.removes) ? data.removes.slice(0, SLOTS.length) : [], add: data?.add?.part ? { part: data.add.part, slot: data.add.slot } : undefined }
              : op === 'add'
                ? { removes: [], add: { part: data?.part, slot: data?.slot } }
                : { removes: [data?.slot] };
          const res = applyTinker(r, t, this.hands.get(this.leadOf(id)) ?? []);
          if ('error' in res) throw new GameError(res.error);
          put(res.label ? t : { removes: [], pass: true });
          team.forEach((m) => this.unlocked.delete(m));
        } else throw new GameError('Change, pass or undo.');
        break;
      }
      case 'manual': {
        const L = this.live;
        if (this.phase !== 'live' || !L) throw new GameError('Not racing right now.');
        const i = L.ids.indexOf(this.leadOf(id));
        if (i < 0) throw new GameError('Your robot isn’t in this race.');
        if (data?.move !== 'jump' && data?.move !== 'duck') throw new GameError('Jump or duck.');
        L.acts[i] = data.move;
        return;
      }
      case 'steer': {
        const F = this.fight;
        if (this.phase !== 'fight' || !F) throw new GameError('No fight right now.');
        const i = F.ids.indexOf(this.leadOf(id));
        if (i < 0 || !F.drivers[i].includes(id)) throw new GameError('Your robot has no remote control.');
        const right = Number(data?.x), up = Number(data?.y);
        if (!Number.isFinite(right) || !Number.isFinite(up)) throw new GameError('Bad stick position.');
        F.awake.add(id);
        if (!ARENA_EVENTS.includes(F.event)) { // races only have pedals
          F.idle[i] = 0;
          F.A.hands[i] = { go: right > 0.15, boost: !!data?.boost };
          return 'private';
        }
        F.A.steer[i] = { ...stickToArena(Math.max(-1, Math.min(1, right)), Math.max(-1, Math.min(1, up))), boost: !!data?.boost };
        return 'private';
      }
      case 'vote': {
        if (this.phase !== 'vote') throw new GameError('No vote right now.');
        const e = data?.event as EventId;
        if (!this.candidates.some((c) => c.id === e)) throw new GameError('Pick an event from the ballot.');
        if (this.crown) {
          // Tapping one again takes it back; a third replaces the first.
          const mine = this.crown.picks.get(id) ?? [], next = mine.includes(e) ? mine.filter((x) => x !== e) : [...mine, e].slice(-2);
          this.crown.picks.set(id, next);
          if (next.length === 2) this.votes.set(id, e); else this.votes.delete(id);
          break;
        }
        this.votes.set(id, e);
        // A person changed their mind: bots that followed the old pick choose again.
        const backed = this.humanPicks();
        if (backed) for (const [voter, pick] of this.votes) if (this.ctx.isBot(voter) && !backed.has(pick)) this.votes.delete(voter);
        break;
      }
      default:
        throw new GameError('Unknown action.');
    }
    this.ctx.update();
    const store = this.phase === 'build' ? this.ready : this.phase === 'modify' ? this.changes : this.phase === 'vote' ? this.votes : null;
    if (store && this.allIn(store)) {
      const seq = this.phaseSeq;
      this.ctx.after(800, () => {
        if (this.phaseSeq !== seq) return;
        if (this.phase === 'build') this.startRound();
        else if (this.phase === 'modify') this.applyChanges();
        else if (this.phase === 'vote' && this.allIn(this.votes)) this.run();
      });
    }
  }

  advance() {
    switch (this.phase) {
      case 'intro':
        return this.startBuild();
      case 'build':
        return this.startRound();
      case 'modify':
        return this.applyChanges();
      case 'lobby':
        return this.startVote();
      case 'vote':
        return this.run();
      case 'run':
        return this.afterRun();
      case 'live':
        return this.endLive();
      case 'fight':
        return this.endFight();
      case 'heat':
        return this.nextStage();
      case 'results':
        return this.round >= this.total || this.done.size >= PLAYED.length ? this.finishGame() : this.startRound();
    }
  }

  // ---------- views ----------
  private allRobots() {
    return Object.fromEntries(this.leads().map((id) => [id, this.robots.get(id)!]));
  }
  /** Lead id → member ids, only for teams of two or more (the TV names those robots "A & B"). */
  private teamsView() {
    return Object.fromEntries(this.leads().map((l) => [l, this.members(l)]).filter(([, m]) => m.length > 1));
  }
  screenView() {
    const base: any = { phase: this.phase, round: this.round, total: this.total, candidates: this.candidates, done: [...this.done], teams: this.teamsView(), heats: this.heats, worth: this.worth(), crown: this.crown ? this.crown.courses.map((c) => c.id) : undefined };
    switch (this.phase) {
      case 'build':
        return { ...base, ready: [...this.ready] };
      case 'modify':
        return { ...base, ready: [...this.changes.keys()] };
      case 'lobby':
        return { ...base, robots: this.allRobots(), changed: Object.fromEntries(this.changeLabel) };
      case 'vote':
        return { ...base, robots: this.allRobots(), ready: [...this.votes.keys()] };
      case 'run':
        return { ...base, robots: this.allRobots(), sim: this.sim, tally: this.tally };
      case 'live': {
        const L = this.live;
        return { ...base, robots: this.allRobots(), tally: this.tally, live: L && { ids: L.ids, stage: L.stage, started: L.started, t: Math.round(L.S.t * 10) / 10, time: MANUAL.time, length: MANUAL.length, obs: L.S.obs, frame: this.liveFrame() } };
      }
      case 'fight': {
        const F = this.fight;
        const from = F ? Math.max(0, F.frames.length - FIGHT_TAIL) : 0;
        return { ...base, robots: this.allRobots(), tally: this.tally, sim: F && { event: F.event, ids: F.ids, stage: F.stage, dt: LIVE_TICK / 1000, speed: 1, live: true, replay: replayFor(F.event, F.stage), over: !!F.A.done(), from, frames: F.frames.slice(from), extra: F.A.extra(), drivers: F.ids.filter((_, i) => F.drivers[i].length) } };
      }
      case 'heat': {
        const s = this.sim!;
        const pl = this.places(s);
        const rows = s.ids.map((id, i) => ({ id, label: s.label[i], place: pl[i], through: this.finalists.includes(id) })).sort((a, b) => a.place - b.place);
        return { ...base, robots: this.allRobots(), event: s.event, stage: s.stage, rows, next: s.stage === 'heat1' ? 'heat2' : 'final' };
      }
      case 'results':
        return { ...base, robots: this.allRobots(), event: this.sim?.event, results: this.results, notes: this.notes };
      default:
        return base;
    }
  }
  playerView(id: string) {
    const lead = this.leadOf(id);
    const base: any = { phase: this.phase, round: this.round, total: this.total, robot: this.robots.get(lead), candidates: this.candidates, hand: this.hands.get(lead) ?? [], lead, teammates: this.members(lead).filter((m) => m !== id) };
    switch (this.phase) {
      case 'build':
        return { ...base, ready: this.ready.has(id) };
      case 'modify':
        return { ...base, change: this.changes.get(id) ?? null, limit: MAX_EXTRAS };
      case 'vote':
        return { ...base, voted: this.votes.get(id) ?? null, two: this.crown ? (this.crown.picks.get(id) ?? []) : undefined };
      case 'run':
        return { ...base, event: this.sim?.event, stage: this.sim?.stage, racing: !!this.sim?.ids.includes(lead) };
      case 'live': {
        const L = this.live;
        const i = L ? L.ids.indexOf(lead) : -1;
        const b = i >= 0 ? L!.S.bots[i] : null;
        return { ...base, event: 'manual', stage: L?.stage, racing: i >= 0, started: !!L?.started, done: b?.doneT != null, hits: b?.hits ?? 0 };
      }
      case 'fight': {
        const F = this.fight;
        const i = F ? F.ids.indexOf(lead) : -1;
        const now = i >= 0 ? F!.A.frame()[i] : null;
        const st = this.robots.get(lead) ? stats(this.robots.get(lead)!) : null;
        return { ...base, event: F?.event, stage: F?.stage, racing: i >= 0, driving: i >= 0 && F!.drivers[i].includes(id), started: !!F?.started, state: now?.[3] ?? 0, canBoost: !!st?.boost, pedals: !!F && !ARENA_EVENTS.includes(F.event), charge: i >= 0 ? Math.round(F!.A.charge(i) * 20) / 20 : 0, waiting: !!(i >= 0 && F!.A.extra().waiting?.[i]) };
      }
      case 'heat': {
        const s = this.sim!;
        const i = s.ids.indexOf(lead);
        return { ...base, event: s.event, stage: s.stage, ran: i >= 0, place: i >= 0 ? this.places(s)[i] : null, through: this.finalists.includes(lead) };
      }
      case 'results': {
        const r = this.results.find((x) => x.id === lead);
        return { ...base, event: this.sim?.event, mine: r ?? null };
      }
      default:
        return base;
    }
  }

  // ---------- bots ----------
  /** Events people have voted for so far, or null when only bots are playing. Bots may only back one of these. */
  private humanPicks(): Set<EventId> | null {
    const people = this.ctx.activeIds().filter((id) => !this.ctx.isBot(id));
    return people.length ? new Set(people.flatMap((id) => this.votes.get(id) ?? [])) : null;
  }
  botAct(id: string) {
    const rng = this.ctx.rng;
    const g = this.ctx.global;
    const hand = (this.hands.get(this.leadOf(id)) ?? []).map((p) => PART_BY_ID[p]);
    const randomRobot = () => {
      const r: Robot = { base: rng.pick(BASE_IDS) };
      for (const p of rng.shuffle(hand.slice())) {
        if (extras(r) >= START_PART_LIMIT) break;
        const slot = rng.shuffle(spotsFor(r, p.id)).find((s) => !cannotBuildAdd(r, p.id, s));
        if (slot) r[slot] = p.id;
      }
      return r;
    };
    if (this.phase === 'build' && !this.ready.has(id)) {
      if (botDumb(g)) return this.action(id, 'build', { robot: randomRobot(), ready: true });
      // Smart: sketch a few robots and keep the best all-rounder over a handful of events.
      const tries = Array.from({ length: 5 }, randomRobot);
      const evs = rng.sample(PLAYED, Math.min(4, PLAYED.length));
      const rank = tries.map(() => 0);
      for (const ev of evs) {
        const res = simulate(ev.id, tries, rng.int(1e9), 0);
        tries.forEach((_, i) => (rank[i] += res.value.filter((v) => v > res.value[i]).length));
      }
      const pick = botWeighted(g, rng, tries, (t) => 1 / (1 + rank[tries.indexOf(t)]));
      return this.action(id, 'build', { robot: pick, ready: true });
    }
    if (this.phase === 'modify' && !this.changes.has(id)) {
      const r = this.robots.get(this.leadOf(id));
      if (!r) return;
      if (botDumb(g)) return this.action(id, 'modify', { op: 'pass' });
      if (botGood(g, rng, 1.3)) {
        // Smart: try a few tweaks against the current field on the events up for a vote, keep a good one.
        const ids = this.leads();
        const me = ids.indexOf(this.leadOf(id));
        const opts: { op: any; robot: Robot }[] = [{ op: { op: 'pass' }, robot: r }];
        const tryT = (t: Tinker) => {
          const res = applyTinker(r, t, hand.map((p) => p.id));
          if (!('error' in res)) opts.push({ op: { op: 'set', ...t }, robot: res.robot });
        };
        const owned = SLOTS.filter((s) => r[s]);
        for (const s of owned) tryT({ removes: [s] });
        for (const p of rng.sample(hand, Math.min(6, hand.length))) {
          // Upgrade it where it already sits, else add it; if the robot is full, swap out a random part.
          const at = owned.find((s) => r[s] === p.id && !cannotUpgrade(r, s));
          if (at) tryT({ removes: [], add: { part: p.id, slot: at } });
          const slot = spotsFor(r, p.id).find((s) => !cannotAdd(r, p.id, s));
          if (slot) tryT({ removes: [], add: { part: p.id, slot } });
          else if (owned.length) {
            const drop = rng.pick(owned);
            const after = { ...r };
            delete after[drop];
            const s2 = spotsFor(after, p.id).find((s) => !cannotAdd(after, p.id, s));
            if (s2) tryT({ removes: [drop], add: { part: p.id, slot: s2 } });
          }
        }
        const score = new Map<object, number>();
        for (const o of opts) {
          let places = 0;
          for (const c of this.candidates) {
            const field = ids.map((x, i) => (i === me ? o.robot : this.robots.get(x)!));
            const res = simulate(c.id, field, 7, 0);
            places += res.value.filter((v) => v > res.value[me]).length;
          }
          score.set(o, 1 / (1 + places));
        }
        return this.action(id, 'modify', botWeighted(g, rng, opts, (o) => score.get(o)!).op);
      }
      const roll = rng.next();
      if (roll < 0.4 && extras(r) < MAX_EXTRAS) {
        for (const p of rng.shuffle(hand.slice())) {
          const slot = spotsFor(r, p.id).find((s) => !cannotAdd(r, p.id, s));
          if (slot) return this.action(id, 'modify', { op: 'set', removes: [], add: { part: p.id, slot } });
        }
      }
      if (roll < 0.6 && partsOf(r).length) return this.action(id, 'modify', { op: 'set', removes: [rng.pick(SLOTS.filter((s) => r[s]))] });
      return this.action(id, 'modify', { op: 'pass' });
    }
    if (this.phase === 'vote' && !this.votes.has(id)) {
      // Vote for the candidate where this robot would place best against the current field (or at random).
      const backed = this.humanPicks();
      const open = backed ? this.candidates.filter((c) => backed.has(c.id)) : this.candidates;
      if (!open.length) return; // nobody has voted yet: wait for them
      const ids = this.leads();
      const me = ids.indexOf(this.leadOf(id));
      if (this.crown) return this.action(id, 'vote', { event: rng.pick(this.candidates.filter((c) => !this.crown!.picks.get(id)?.includes(c.id))).id });
      let best = open[0],
        bestPlace = Infinity;
      for (const c of open) {
        const res = simulate(c.id, ids.map((x) => this.robots.get(x)!), 7, 0);
        const place = res.value.filter((v) => v > res.value[me]).length;
        if (place < bestPlace) [best, bestPlace] = [c, place];
      }
      return this.action(id, 'vote', { event: botGood(g, rng, 1.4) ? best.id : rng.pick(open).id });
    }
  }

  debug() {
    return {
      phase: this.phase,
      round: `${this.round}/${this.total}`,
      candidates: this.candidates.map((c) => c.name),
      robots: Object.fromEntries(this.leads().map((id) => [this.teamName(id), SLOTS.filter((s) => this.robots.get(id)![s]).map((s) => `${PART_BY_ID[this.robots.get(id)![s]!].name}@${SLOT_NAME[s]}`)])),
      votes: Object.fromEntries([...this.votes].map(([id, e]) => [this.ctx.name(id), e])),
    };
  }
}

export const botched: GameModule = { id: 'botched', create: (ctx) => new Botched(ctx) };