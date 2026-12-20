// Botched — build a robot, lobby for an event, watch the simulation.
//
// Flow: intro → build → [each competition: three candidate events → modify (rounds 2+:
// remove any number of parts plus add or upgrade one, or pass) → reveal → lobby (talk) → vote → run (server-simulated, frames sent
// to the TV) → results]. Robots are fully repaired between events because every simulation starts fresh.
// The event is a weighted roll: each candidate's chance is its share of the votes (even chances if nobody voted).
import { botDumb, botGood, botWeighted } from '../framework/bots';
import { BASE_IDS, EVENTS, dealHand, HAND, TINKER_HANDS, applyTinker, type Tinker, EVENT_BY_ID, MAX_EXTRAS, PARTS, PART_BY_ID, SLOTS, SLOT_NAME, cannotAdd, cannotUpgrade, extras, partsOf, simulate, validRobot, type EventDef, type EventId, type PartId, type Robot, type SimResult, type Slot } from '../../shared/botched-rules';
import { BaseGame, GameError, clampInt, placementPoints, type GameContext, type GameModule } from '../framework/game';

const MODIFY_TIME = 30;
const VOTE_TIME = 20;
const REVEAL_TIME = 7;
const RESULTS_TIME = 12;
/** Playback is sped up so no event takes longer than this on the TV. */
const MAX_PLAYBACK = 30;
/** The TV counts down this long before the event starts, and lingers on the finish this long. Matches COUNTDOWN in the TV's Stadium. */
const COUNTDOWN = 3;
const LINGER = 3;
/** Big fields (9+ robots) race in two heats, then the top QUALIFY from each meet in a final. Each run is shorter so an event still fits. */
const HEATS_FROM = 9;
const QUALIFY = 3;
const HEAT_PLAYBACK = 18;
/** How long the TV shows who got through after a heat. */
const HEAT_TIME = 7;
type Stage = 'heat1' | 'heat2' | 'final';
const STAGE_NAME: Record<Stage, string> = { heat1: 'Heat 1', heat2: 'Heat 2', final: 'Final' };
type Run = SimResult & { ids: string[]; playback: number; speed: number; stage?: Stage };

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
  candidates: EventDef[] = [];
  round = 0;
  total: number;
  chaos: number;
  sim: Run | null = null;
  /** Heats are on for this game (decided at the start from the robot count and the host's setting). */
  heats: boolean;
  /** This event's two heats (lead ids, seat order), the runs so far, and who got through. */
  heatIds: string[][] = [];
  stageRuns: Run[] = [];
  finalists: string[] = [];
  event: EventDef | null = null;
  results: { id: string; label: string; points: number; place: number }[] = [];
  notes: string[] = [];
  tally: Record<string, number> = {};
  stats = new Map<string, { wins: number; disasters: number }>();
  /** Player id → the id of their team's lead. Robots, readiness and results are keyed by the lead; solo players lead themselves. */
  lead = new Map<string, string>();
  /** Team lead → the parts that team may pick from this round (6 common, 2 uncommon, sometimes a rare later on). Server-side, per team. */
  hands = new Map<string, PartId[]>();

  constructor(ctx: GameContext) {
    super(ctx);
    this.total = clampInt(ctx.settings.events, 3, 8) ?? 5;
    this.chaos = clampInt(ctx.settings.chaos, 0, 2) ?? 1;
    // Everyone builds their own robot (the stadium fits twelve). Pairs only when the host picks it;
    // an odd player out joins the last pair. Old saved 'auto' settings mean solo.
    const ids = ctx.ids();
    const teams = String(ctx.settings.teamBuild ?? 'solo') === 'pairs';
    const order = teams ? ctx.rng.shuffle(ids.slice()) : ids;
    for (let i = 0; i < order.length; i++) {
      const lead = teams ? order[i - (i % 2)] : order[i];
      this.lead.set(order[i], teams && order.length % 2 === 1 && i === order.length - 1 && i > 0 ? order[i - 2] : lead);
    }
    for (const id of ids) {
      this.stats.set(id, { wins: 0, disasters: 0 });
      if (this.leadOf(id) === id) {
        this.robots.set(id, { base: ctx.rng.pick(BASE_IDS) });
        this.hands.set(id, dealHand(ctx.rng, HAND, this.robots.get(id)));
      }
    }
    this.heats = String(ctx.settings.heats ?? 'auto') !== 'off' && this.leads().length >= HEATS_FROM;
    // Each heated event is three runs, so play fewer events (5 → 3).
    if (this.heats) this.total = Math.max(3, this.total - 2);
    const pairs = this.leads().filter((l) => this.members(l).length > 1);
    ctx.narrate(
      pairs.length
        ? `Welcome to Botched. You build in teams this time: ${pairs.map((l) => this.teamName(l)).join('; ')}. Bolt up to three parts onto your shared robot. Then talk everyone into the event your robot might survive.`
        : 'Welcome to Botched. Bolt up to three parts onto your robot. Where you put them matters. Then talk everyone into the event your robot might survive.',
      true,
    );
    if (this.heats) ctx.narrate(`With ${this.leads().length} robots, every event runs in two heats. The top ${QUALIFY} from each heat race again in the final.`);
    this.go('intro', 10, () => this.startBuild(), { fixed: true });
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
    this.go('build', secs, () => this.startRound(), { label: 'Build' });
  }

  private startRound() {
    this.round++;
    this.votes.clear();
    this.changes.clear();
    this.drafts.clear();
    this.unlocked.clear();
    this.changeLabel.clear();
    this.ready.clear();
    const left = EVENTS.filter((e) => !this.done.has(e.id));
    this.candidates = this.ctx.rng.sample(left, Math.min(3, left.length));
    this.ctx.sfx('sting');
    if (this.round === 1) {
      this.ctx.narrate(`The robots are ready. Possible events: ${this.candidates.map((c) => c.name).join(', ')}.`);
      return this.reveal();
    }
    // Same rarity counts for every team (TINKER_HANDS); parts you own still show up if you could stack or upgrade them.
    for (const l of this.leads()) this.hands.set(l, dealHand(this.ctx.rng, TINKER_HANDS(this.round), this.robots.get(l)));
    this.ctx.narrate(`Competition ${this.round}. The candidates are ${this.candidates.map((c) => c.name).join(', ')}. Remove as many parts as you like, and add or upgrade one.`);
    this.go('modify', MODIFY_TIME, () => this.applyChanges(), { label: 'Tinker' });
  }

  private applyChanges() {
    for (const id of this.leads()) {
      const c = this.changes.get(id) ?? this.unlocked.get(id) ?? this.drafts.get(id);
      const r = this.robots.get(id);
      if (!c || !r || c.pass) continue;
      const res = applyTinker(r, c);
      if ('error' in res) continue;
      this.robots.set(id, res.robot);
      if (res.label) this.changeLabel.set(id, res.label);
    }
    this.reveal();
  }

  private reveal() {
    this.go('reveal', REVEAL_TIME, () => this.lobby(), { fixed: true });
  }

  private lobby() {
    const secs = clampInt(this.ctx.settings.lobbyTime, 5, 90) ?? 10;
    this.ctx.narrate('Negotiate! Which event should it be?');
    this.go('lobby', this.scaled(secs, secs / 10), () => this.startVote(), { label: 'Negotiate' });
  }

  private startVote() {
    this.ctx.sfx('drum');
    this.go('vote', this.scaled(VOTE_TIME, 1), () => this.run(), { label: 'Vote' });
  }

  /** Points per place this event: 100 in the first, rising evenly to 200 in the last, so the leader can still be caught. */
  private worth() {
    const last = Math.min(this.total, EVENTS.length);
    return last <= 1 ? 200 : Math.round(100 + (100 * (Math.min(this.round, last) - 1)) / (last - 1));
  }

  /** Winning candidate: a roll weighted by votes, so 2 votes to 1 is a 2-in-3 chance, not a sure thing. Even odds if nobody voted. */
  private winner(): EventDef {
    const counts = new Map<EventId, number>();
    for (const v of this.votes.values()) counts.set(v, (counts.get(v) ?? 0) + 1);
    this.tally = Object.fromEntries(this.candidates.map((c) => [c.id, counts.get(c.id) ?? 0]));
    const total = this.candidates.reduce((a, c) => a + (counts.get(c.id) ?? 0), 0);
    if (!total) return this.ctx.rng.pick(this.candidates);
    let roll = this.ctx.rng.next() * total;
    for (const c of this.candidates) {
      roll -= counts.get(c.id) ?? 0;
      if (roll < 0) return c;
    }
    return this.candidates[this.candidates.length - 1];
  }

  private run() {
    const ev = this.winner();
    this.done.add(ev.id);
    this.event = ev;
    this.ctx.playtest?.record('event-vote', { round: this.round, event: ev.id, votes: this.tally });
    this.stageRuns = [];
    this.finalists = [];
    const ids = this.leads();
    if (this.heats && ids.length >= HEATS_FROM) {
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
    const res = simulate(ev.id, robots, seed, this.chaos);
    const simTime = res.frames.length * res.dt;
    const speed = Math.max(1, simTime / (stage ? HEAT_PLAYBACK : MAX_PLAYBACK));
    const playback = simTime / speed;
    this.sim = { ...res, ids, playback, speed, stage };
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
    if (stage === 'heat1') this.ctx.narrate(`${ev.name}, heat one! ${ev.blurb}`, true);
    else if (stage === 'heat2') this.ctx.narrate(`Heat two of the ${ev.name}.`, true);
    else if (stage === 'final') this.ctx.narrate(`The ${ev.name} final! ${ids.map((id) => this.teamName(id)).join(', ')}.`, true);
    else this.ctx.narrate(`${ev.name}! ${ev.blurb}`, true);
    this.go('run', Math.ceil(playback) + COUNTDOWN + LINGER, () => this.afterRun(), { fixed: true, label: stage ? `${ev.name} · ${STAGE_NAME[stage]}` : ev.name });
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
    this.ctx.narrate(`Through to the final: ${through.map((id) => this.teamName(id)).join(', ')}.`);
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
    const best = sorted[0];
    credit(best.id, 'wins');
    if (extras(this.robots.get(best.id)!) <= 1) this.notes.push(`${nm(best.i)} won with ${extras(this.robots.get(best.id)!) ? 'one part' : 'a stock robot'}. Less is more.`);
    this.notes = this.notes.slice(0, 5);
    this.ctx.sfx('win');
    this.ctx.narrate(`${nm(best.i)} wins the ${EVENT_BY_ID[s.event].name}. ${this.notes[0] ?? ''}`);
    this.go('results', RESULTS_TIME, () => (this.round >= this.total || this.done.size >= EVENTS.length ? this.finishGame() : this.startRound()), { fixed: true });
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
    this.ctx.finish({ headline: `${this.ctx.name(ranked[0])} built the best bot`, awards, stats });
  }

  // ---------- input ----------
  action(id: string, type: string, data: any) {
    switch (type) {
      case 'build': {
        if (this.phase !== 'build') throw new GameError('Building is over.');
        const r = validRobot(data?.robot, MAX_EXTRAS, this.hands.get(this.leadOf(id)), this.robots.get(this.leadOf(id)));
        if (!r) throw new GameError('Pick parts from your rack and place each in a slot that fits.');
        if (!this.robots.has(this.leadOf(id))) throw new GameError('You joined after the robots were assigned. Cheer for someone!');
        this.robots.set(this.leadOf(id), r);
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
      case 'vote': {
        if (this.phase !== 'vote') throw new GameError('No vote right now.');
        const e = data?.event as EventId;
        if (!this.candidates.some((c) => c.id === e)) throw new GameError('Pick one of the three events.');
        this.votes.set(id, e);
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
        else if (this.phase === 'vote') this.run();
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
      case 'reveal':
        return this.lobby();
      case 'lobby':
        return this.startVote();
      case 'vote':
        return this.run();
      case 'run':
        return this.afterRun();
      case 'heat':
        return this.nextStage();
      case 'results':
        return this.round >= this.total || this.done.size >= EVENTS.length ? this.finishGame() : this.startRound();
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
    const base: any = { phase: this.phase, round: this.round, total: this.total, candidates: this.candidates, done: [...this.done], teams: this.teamsView(), heats: this.heats, worth: this.worth() };
    switch (this.phase) {
      case 'build':
        return { ...base, ready: [...this.ready] };
      case 'modify':
        return { ...base, ready: [...this.changes.keys()] };
      case 'reveal':
      case 'lobby':
        return { ...base, robots: this.allRobots(), changed: this.round > 1 ? Object.fromEntries(this.changeLabel) : {} };
      case 'vote':
        return { ...base, robots: this.allRobots(), ready: [...this.votes.keys()] };
      case 'run':
        return { ...base, robots: this.allRobots(), sim: this.sim, tally: this.tally };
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
        return { ...base, ready: this.ready.has(id), limit: MAX_EXTRAS };
      case 'modify':
        return { ...base, change: this.changes.get(id) ?? null, limit: MAX_EXTRAS };
      case 'vote':
        return { ...base, voted: this.votes.get(id) ?? null };
      case 'run':
        return { ...base, event: this.sim?.event, stage: this.sim?.stage, racing: !!this.sim?.ids.includes(lead) };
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
  botAct(id: string) {
    const rng = this.ctx.rng;
    const g = this.ctx.global;
    const hand = (this.hands.get(this.leadOf(id)) ?? []).map((p) => PART_BY_ID[p]);
    const randomRobot = () => {
      const r: Robot = { base: rng.pick(BASE_IDS) };
      for (const p of rng.shuffle(hand.slice())) {
        if (extras(r) >= MAX_EXTRAS) break;
        const slot = rng.shuffle(p.slots).find((s) => !cannotAdd(r, p.id, s));
        if (slot) r[slot] = p.id;
      }
      return r;
    };
    if (this.phase === 'build' && !this.ready.has(id)) {
      if (botDumb(g)) return this.action(id, 'build', { robot: randomRobot(), ready: true });
      // Smart: sketch a few robots and keep the best all-rounder over a handful of events.
      const tries = Array.from({ length: 5 }, randomRobot);
      const evs = rng.sample(EVENTS, Math.min(4, EVENTS.length));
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
          const slot = p.slots.find((s) => !cannotAdd(r, p.id, s));
          if (slot) tryT({ removes: [], add: { part: p.id, slot } });
          else if (owned.length) {
            const drop = rng.pick(owned);
            const after = { ...r };
            delete after[drop];
            const s2 = p.slots.find((s) => !cannotAdd(after, p.id, s));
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
          const slot = p.slots.find((s) => !cannotAdd(r, p.id, s));
          if (slot) return this.action(id, 'modify', { op: 'set', removes: [], add: { part: p.id, slot } });
        }
      }
      if (roll < 0.6 && partsOf(r).length) return this.action(id, 'modify', { op: 'set', removes: [rng.pick(SLOTS.filter((s) => r[s]))] });
      return this.action(id, 'modify', { op: 'pass' });
    }
    if (this.phase === 'vote' && !this.votes.has(id)) {
      // Vote for the candidate where this robot would place best against the current field (or at random).
      const ids = this.leads();
      const me = ids.indexOf(this.leadOf(id));
      let best = this.candidates[0],
        bestPlace = Infinity;
      for (const c of this.candidates) {
        const res = simulate(c.id, ids.map((x) => this.robots.get(x)!), 7, 0);
        const place = res.value.filter((v) => v > res.value[me]).length;
        if (place < bestPlace) [best, bestPlace] = [c, place];
      }
      return this.action(id, 'vote', { event: botGood(g, rng, 1.4) ? best.id : rng.pick(this.candidates).id });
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
