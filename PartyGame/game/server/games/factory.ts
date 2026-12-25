import { journey } from '../../shared/factory/travel';
import { checkWork } from '../../shared/factory/work';
import { randomUUID } from 'node:crypto';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import { BaseGame, GameError, type GameContext } from '../framework/game';
import {
  arrive,
  destinations,
  localChoices,
  performLocal,
  startWalk,
  finishWalk,
  type Job,
  rotationFor,
  closeOrders,
  manualChoices,
  manualBotChoice,
  award,
  botChoice,
  choices,
  depart,
  floor,
  nextDay,
  lanes,
  layoutKey,
  readLayout,
  layoutPattern,
  applyLayout,
  perkOffers,
  applyPerk,
  type Floor,
} from '../../shared/factory/sim';

export interface Plan {
  match: string;
  slot: number;
  revision: number;
  work?: string;
  key: string;
}
const step = 6000;
const reliefBot = 'factory-relief';

export class Factory extends BaseGame {
  private ids: string[];
  private points: Record<string, number> = {};
  private floors: Floor[] = [];
  private plans = new Map<number, Record<string, Plan & { label: string; mistake: boolean }>>();
  private cancel?: () => void;
  private motion?: () => void;
  private botTargets = new Map<string, Job>();
  /** When each person last did something, so an idle phone can't hold a station forever. */
  private touched = new Map<string, number>();
  private active(id: string, seconds: number) {
    return this.now() - (this.touched.get(id) ?? -1e9) < seconds * 1000;
  }
  /** Stations a person in this crew is working at: bots leave their jobs alone. */
  private leave(f: Floor) {
    return f.ids.flatMap((id) => (!this.isBot(id) && f.locations[id] && (f.using[id] || this.active(id, 15)) ? [f.locations[id]] : []));
  }
  /** What each crew did in the shift that just ended. */
  private shift = new Map<Floor, { gained: number; missed: number }>();
  private start = 0;
  private get days() {
    return this.ctx.settings.mode === 'days';
  }
  private drafts = new Map<string, { key: string; revision: number }>();
  private votes = new Map<string, { key: string; revision: number }>();
  private results = new Map<Floor, { winner: string; tie: boolean }>();
  private floorSnap = new Map<Floor, { score: number; missed: number }>();
  // Next day mode: tonight's upgrade cards per crew, each player's pick, and what each crew got last night.
  private offers = new Map<Floor, string[]>();
  private perkVotes = new Map<string, string>();
  private chosen = new Map<Floor, { key: string; tie: boolean }>();
  private dealPerks() {
    this.offers.clear();
    this.perkVotes.clear();
    this.chosen.clear();
    const day = rotationFor(this.round + 1, this.ctx.settings.difficulty);
    this.floors.forEach((f, i) => this.offers.set(f, perkOffers(f, day, this.seed + this.round * 977 + i * 131)));
  }
  private settlePerks() {
    for (const f of this.floors) {
      const cards = this.offers.get(f);
      if (!cards?.length) continue;
      const counts = cards.map((k) => f.ids.filter((id) => this.perkVotes.get(id) === k).length);
      const best = Math.max(...counts);
      const leaders = cards.filter((_, i) => counts[i] === best);
      // Bots and absent players don't vote; with no votes at all the crew gets a random card.
      const key = leaders.length === 1 ? leaders[0] : this.ctx.rng.pick(leaders);
      applyPerk(f, key);
      this.chosen.set(f, { key, tie: best > 0 && leaders.length > 1 });
    }
    this.offers.clear();
    this.perkVotes.clear();
  }
  private cleanShifts = new Map<string, number>();
  private bestShiftRev = new Map<string, number>();
  private proposals(f: Floor) {
    const unique = new Map<string, string>();
    for (const id of f.ids) {
      if (this.isBot(id)) continue;
      const key = this.drafts.get(id)?.key ?? layoutKey(f);
      if (!unique.has(key)) unique.set(key, id);
    }
    return [...unique].map(([key, owner]) => ({ key, owner }));
  }
  private decide(next: () => void) {
    const finish = () => {
      for (const f of this.floors) {
        const options = this.proposals(f);
        if (!options.length) continue;
        const scored = options.map((o) => ({
          ...o,
          count: f.ids.filter((id) => this.votes.get(id)?.key === o.key).length,
        }));
        const best = Math.max(...scored.map((o) => o.count));
        const leaders = scored.filter((o) => o.count === best);
        const choice = leaders.length === 1 ? leaders[0] : this.ctx.rng.pick(leaders);
        applyLayout(f, readLayout(choice.key));
        if (options.length > 1) this.results.set(f, { winner: choice.owner, tie: leaders.length > 1 });
      }
      this.drafts.clear();
      this.votes.clear();
      next();
    };
    if (!this.floors.some((f) => this.proposals(f).length > 1)) return finish();
    this.start = this.now() + 10000;
    this.timed('vote', 10, finish, 'Choose a layout');
  }
  // Setup, vote and break phases end early once every human player taps Ready.
  private ready = new Set<string>();
  private skipTo?: () => void;
  private timed(phase: string, seconds: number, next: () => void, label?: string) {
    this.ready.clear();
    let done = false;
    const once = () => {
      if (done) return;
      done = true;
      this.skipTo = undefined;
      next();
    };
    this.skipTo = once;
    this.go(phase, seconds, once, { fixed: true, label });
  }
  private humans() {
    const active = new Set(this.ctx.activeIds());
    return this.ids.filter((id) => !this.isBot(id) && active.has(id));
  }
  private slot = -2;
  private round = 0;
  private match = '';
  private seed: number;
  private count: number;
  private limit: number;
  constructor(
    ctx: GameContext,
    private readonly manual = true,
  ) {
    super(ctx);
    this.ids = ctx.ids();
    this.seed = ctx.rng.int(1000000);
    this.count = ctx.settings.matches;
    this.limit = ctx.settings.minutes * 10;
    ctx.narrate?.('Two crews, two workshops. Ship the most toys!', true);
    this.reset();
  }
  private now() {
    return this.ctx.now!();
  }
  private isBot(id: string) {
    return id === reliefBot || this.ctx.isBot(id);
  }
  private teams(round: number) {
    const roster = this.ids.length === 5 ? [...this.ids, reliefBot] : this.ids;
    return lanes(roster, roster.length / 2, this.ctx.settings.mode === 'rotate', round);
  }
  private reset() {
    this.match = randomUUID();
    this.plans.clear();
    this.botTargets.clear();
    const workshop = this.manual ? rotationFor(this.round, this.ctx.settings.difficulty) : this.round;
    if (this.days && this.round > 0) {
      for (const f of this.floors) nextDay(f, this.limit, workshop);
    } else
      this.floors = this.teams(this.round).map((ids) =>
        floor(ids, this.seed + this.round * 100, workshop, this.manual, this.limit),
      );
    this.slot = -2;
    if (this.days && this.round > 0) this.begin();
    else {
      this.start = this.now() + 18000;
      this.results.clear();
      this.timed('layout', 18, () => this.decide(() => this.begin()), 'Arrange workshop');
    }
  }
  private begin() {
    this.start = this.now() + (this.manual ? 0 : step * 2);
    if (this.manual) this.slot = -1;
    this.go('shift');
    if (this.manual) {
      this.advanceDue();
      this.pulse();
    }
    this.arm();
  }
  private arm() {
    this.cancel = this.ctx.after(Math.max(0, this.start + (this.slot + 1) * step - this.now()), () => {
      this.advanceDue();
      if (this.phase === 'shift') this.arm();
    });
  }
  private shiftTime() {
    return (this.now() - this.start) / step;
  }
  private settleWalks() {
    const time = this.shiftTime();
    for (const f of this.floors)
      for (const [id, trip] of Object.entries(f.trips))
        if (trip.op === 'walk' && trip.arrival <= time) finishWalk(f, id);
  }
  private pulse() {
    if (this.phase !== 'shift') return;
    this.advanceDue();
    if (this.phase !== 'shift') return;
    const previous = this.floors.map((f) => f.version);
    this.settleWalks();
    for (const f of this.floors) {
      for (const id of Object.keys(f.using)) if (!this.active(id, 30)) (delete f.using[id], f.version++);
      const leave = this.leave(f);
      for (const id of f.ids) {
        if (!this.isBot(id) || f.trips[id]) continue;
        const eligible = manualChoices(f, id, this.slot);
        const intent = this.botTargets.get(id);
        const job =
          (intent && !(leave.includes(intent.from) && /^(run|build):/.test(intent.key)) && eligible.find((j) => j.key === intent.key)) ||
          manualBotChoice(
            f,
            id,
            this.slot,
            f.ids.flatMap((seat) => (seat !== id && this.botTargets.has(seat) ? [this.botTargets.get(seat)!] : [])),
            leave,
          );
        if (!job) {
          this.botTargets.delete(id);
          continue;
        }
        if (f.locations[id] !== job.from) {
          this.botTargets.set(id, job);
          startWalk(f, id, job.from, this.shiftTime());
        } else {
          this.botTargets.delete(id);
          performLocal(f, id, job, this.slot);
        }
      }
    }
    if (this.floors.some((f, i) => f.version !== previous[i])) this.ctx.update();
    this.motion = this.ctx.after(350, () => this.pulse());
  }
  // Bots yield to human plans and use the same stock, travel and capacity rules.
  private resolve(f: Floor, slot: number) {
    const keys: Record<string, string> = {};
    const plans = this.plans.get(slot);
    for (const id of f.ids) if (plans?.[id] && !plans[id].mistake) keys[id] = plans[id].key;
    depart(f, slot, keys);
    for (const id of f.ids) if (plans?.[id]?.mistake) f.notes[id] = 'Misfit · retry the blueprint';
    for (const id of f.ids)
      if (this.isBot(id) && !f.trips[id]) {
        const job = f.manual ? manualBotChoice(f, id, slot) : botChoice(f, slot);
        if (job) {
          const notes = f.notes;
          depart(f, slot, { [id]: job.key });
          f.notes = notes;
        }
      }
  }
  private advanceDue() {
    while (this.phase === 'shift' && this.now() >= this.start + (this.slot + 1) * step) {
      this.slot++;
      if (this.slot >= 0)
        for (const f of this.floors) {
          if (this.manual)
            for (const [id, trip] of Object.entries(f.trips)) if (trip.arrival <= this.slot) finishWalk(f, id);
          arrive(f, this.slot);
          if (!this.manual && this.slot < this.limit) this.resolve(f, this.slot);
        }
      this.plans.delete(this.slot);
      if (this.slot === this.limit) {
        this.cancel?.();
        this.motion?.();
        const overnight = this.days && this.round + 1 < this.count;
        if (!overnight) for (const f of this.floors) closeOrders(f);
        for (const f of this.floors) {
          const prev = this.floorSnap.get(f) ?? { score: 0, missed: 0 };
          const gained = f.score - prev.score;
          const missed = f.missed - prev.missed;
          for (const id of f.ids) {
            if (gained > 0 && missed === 0) this.cleanShifts.set(id, (this.cleanShifts.get(id) ?? 0) + 1);
            this.bestShiftRev.set(id, Math.max(this.bestShiftRev.get(id) ?? 0, gained));
          }
          this.shift.set(f, { gained, missed });
          f.using = {};
          this.floorSnap.set(f, { score: f.score, missed: f.missed });
        }
        if (this.days) {
          for (const f of this.floors) {
            for (const id of f.ids) this.points[id] = f.score;
            if (f.driver === null && this.round + 1 < this.count) f.driver = 0;
          }
        } else award(this.floors, this.points);
        this.results.clear();
        const next = () => {
          if (++this.round < this.count) this.reset();
          else this.finish();
        };
        if (overnight) {
          this.start = this.now() + 30000;
          this.dealPerks();
        }
        this.timed('break', overnight ? 30 : 12, () => {
          if (!overnight) return next();
          this.settlePerks();
          this.decide(next);
        });
      }
      this.ctx.update();
    }
  }
  private finish() {
    this.phase = 'done';
    for (const id of this.ids) this.ctx.addScore(id, this.points[id]);
    const T = ACHIEVEMENT_TARGETS;
    const vals = this.ids.map((id) => this.points[id] ?? 0);
    const topPts = Math.max(0, ...vals);
    const minPts = Math.min(...vals);
    const achievements = Object.fromEntries(
      this.ids.map((id) => {
        const list: EarnedAchievement[] = [];
        if (topPts > minPts && (this.points[id] ?? 0) === topPts) list.push('fc_foreman');
        if (this.count >= T.fc_min_shifts && (this.cleanShifts.get(id) ?? 0) >= this.count) list.push('fc_clean');
        const peak = this.bestShiftRev.get(id) ?? 0;
        if (peak >= T.fc_rush_revenue) list.push({ id: 'fc_rush', value: peak });
        return [id, list];
      }),
    );
    this.ctx.finish({
      headline: 'Toy Works standings',
      awards: [],
      achievements,
      stats: Object.fromEntries(
        this.ids.map((id) => [
          id,
          [
            { label: this.days ? 'Total revenue' : 'Series points', value: this.points[id] },
            { label: this.days ? 'Days' : 'Matches', value: this.count },
          ],
        ]),
      ),
    });
  }
  private project(f: Floor, target: number) {
    const copy = structuredClone(f);
    for (let s = Math.max(0, this.slot + 1); s <= target; s++) {
      arrive(copy, s);
      if (s < target) this.resolve(copy, s);
    }
    return copy;
  }
  // During long trips expose the first free departure without opening arbitrary future slots.
  private planning(f: Floor, id: string) {
    const target = this.slot + 2;
    const projected = this.project(f, target);
    const next = projected.trips[id]?.arrival ?? target;
    return { next, projected: next === target ? projected : next < this.limit ? this.project(f, next) : null };
  }
  action(id: string, type: string, data: Plan) {
    this.advanceDue();
    const f = this.floors.find((t) => t.ids.includes(id));
    if (type === 'factory:skip') {
      if (!this.skipTo || data?.match !== this.match || this.isBot(id)) throw new GameError('Nothing to skip.');
      if (this.ready.has(id)) this.ready.delete(id);
      else this.ready.add(id);
      if (this.allIn(this.ready, this.humans())) {
        this.ctx.clearTimer();
        this.skipTo();
      }
      return;
    }
    if (type === 'factory:perk') {
      const cards = f && this.offers.get(f);
      if (!f || this.isBot(id) || this.phase !== 'break' || data?.match !== this.match || !cards?.includes(data.key))
        throw new GameError('Upgrades are closed.');
      this.perkVotes.set(id, data.key);
      return;
    }
    if (type === 'factory:refit' || type === 'factory:vote') {
      const voting = type === 'factory:vote';
      const overnight = this.days && this.phase === 'break' && this.round + 1 < this.count;
      if (
        !f ||
        this.ctx.isBot(id) ||
        data?.match !== this.match ||
        typeof data.key !== 'string' ||
        (voting ? this.phase !== 'vote' : !overnight && this.phase !== 'layout')
      )
        throw new GameError('The workshop is closed.');
      const { key, revision } = data;
      if (voting) {
        const options = this.proposals(f);
        if (options.length < 2 || !options.some((o) => o.key === key)) throw new GameError('Choose a crew layout.');
      } else if (!layoutPattern.test(key) || (key.at(-1) === '-') === overnight)
        throw new GameError('Invalid layout.');
      const changes = voting ? this.votes : this.drafts;
      if (!Number.isSafeInteger(revision) || revision < 1 || revision <= (changes.get(id)?.revision ?? 0))
        throw new GameError('Choice superseded.');
      changes.set(id, { key, revision });
      return;
    }
    if (this.manual) {
      if (!f || this.phase !== 'shift' || data?.match !== this.match || typeof data.key !== 'string')
        throw new GameError('The workshop is closed.');
      this.settleWalks();
      this.touched.set(id, this.now());
      if (type === 'factory:use') {
        // Opening a tool claims the station's job until it is finished, closed or walked away from.
        const job = data.key ? localChoices(f, id, this.slot).find((j) => j.key === data.key) : undefined;
        if (data.key && !job) throw new GameError('A teammate got there first.');
        if (job) f.using[id] = job.from;
        else delete f.using[id];
        return;
      }
      if (type === 'factory:walk') {
        if (!destinations(f).includes(data.key)) throw new GameError('Unknown destination.');
        // Walks can be redirected mid-stride: the new walk starts from where the worker is now.
        if (f.trips[id] ? f.trips[id].to !== data.key : f.locations[id] !== data.key)
          startWalk(f, id, data.key, this.shiftTime());
        return;
      }
      if (f.trips[id]) throw new GameError('Finish walking first.');
      if (type !== 'factory:interact') throw new GameError('Choose a station first.');
      const job = localChoices(f, id, this.slot).find((j) => j.key === data.key);
      if (!job) throw new GameError('That action is unavailable at this station.');
      const result = checkWork(job.key, this.round + 1, data.work, f.set === 0);
      if (result === 'invalid') throw new GameError('Complete the tool steps first.');
      if (result === 'mistake') {
        f.feedback[id] = 'Misfit · check the tool settings';
        delete f.using[id];
        return;
      }
      performLocal(f, id, job, this.slot);
      return;
    }
    if (
      type !== 'factory:plan' ||
      !f ||
      this.phase !== 'shift' ||
      data?.match !== this.match ||
      !Number.isInteger(data.slot) ||
      data.slot < 0 ||
      data.slot >= this.limit ||
      data.slot <= this.slot ||
      (data.slot > this.slot + 2 && data.slot !== this.planning(f, id).next)
    )
      throw new GameError('That departure has closed.');
    const { slot, key, revision, match } = data;
    const records = this.plans.get(slot) ?? {};
    const prev = records[id];
    if (
      !Number.isSafeInteger(revision) ||
      revision < 1 ||
      typeof key !== 'string' ||
      key.length > 60 ||
      (prev &&
        (revision < prev.revision || (revision === prev.revision && (key !== prev.key || data.work !== prev.work))))
    )
      throw new GameError('Plan superseded.');
    if (prev?.revision === revision) return;
    const projected = this.project(f, slot);
    if (key && projected.trips[id]) throw new GameError('Still walking on that trip.');
    const job = (projected.manual ? manualChoices(projected, id, slot) : choices(projected, slot)).find(
      (j) => j.key === key,
    );
    if (job && journey(projected, id, job, slot).arrival > this.limit && !(this.days && this.round + 1 < this.count))
      throw new GameError('Too far before closing.');
    if (key && !job) throw new GameError('That job changed. Pick again.');
    const result = checkWork(key, this.round + 1, data.work, f.manual && f.set === 0);
    if (result === 'invalid') throw new GameError('Complete the blueprint first.');
    records[id] = {
      slot,
      key,
      revision,
      match,
      work: data.work,
      mistake: result === 'mistake',
      label: job?.label ?? 'Cancelled',
    };
    this.plans.set(slot, records);
  }
  private view(id?: string) {
    const floors = this.floors.filter((f) => !id || f.ids.includes(id));
    const { next, projected } =
      !this.manual && id && floors.length && this.phase === 'shift' && this.slot + 2 < this.limit
        ? this.planning(floors[0], id)
        : { next: this.slot + 2, projected: null };
    const options =
      this.manual && id && floors[0] && this.phase === 'shift'
        ? localChoices(floors[0], id, this.slot)
        : projected && id
          ? (projected.manual ? manualChoices(projected, id, next) : choices(projected, next))
              .map((j) => ({ ...j, duration: journey(projected, id, j, next).arrival - next }))
              .filter((j) => next + j.duration <= this.limit || (this.days && this.round + 1 < this.count))
          : [];

    const plans = Array.from(this.plans.values()).flatMap((group) =>
      Object.entries(group)
        .filter(([seat]) => !id || floors[0]?.ids.includes(seat))
        .map(([seat, plan]) => ({
          slot: plan.slot,
          key: plan.key,
          revision: plan.revision,
          label: plan.label,
          id: seat,
        })),
    );
    return {
      phase: this.phase,
      match: this.match,
      round: this.round + 1,
      count: this.count,
      limit: this.limit,
      slot: this.slot,
      layoutMs: this.start - this.now(),
      remaining: this.start + this.limit * step - this.now(),
      floors,
      days: this.days,
      shift: this.phase === 'break' || this.phase === 'vote' ? floors.map((f) => this.shift.get(f)) : [],
      tomorrow: this.phase === 'break' && this.round + 1 < this.count ? rotationFor(this.round + 1, this.ctx.settings.difficulty) : undefined,
      seats: this.ids.length === 5 ? [...this.ids, reliefBot] : this.ids,
      held: id ? (this.manual ? floors[0]?.held[id] : projected?.held[id]) : undefined,
      location: id ? floors[0]?.locations[id] : undefined,
      destinations: id && floors[0] ? destinations(floors[0]) : [],
      draft: id ? this.drafts.get(id) : undefined,
      vote: id ? this.votes.get(id) : undefined,
      ballots: floors.map((f) => (this.phase === 'vote' ? this.proposals(f) : [])),
      decisions: floors.map((f) => this.results.get(f)),
      crewIndex: id ? this.floors.indexOf(floors[0]) : undefined,
      points: this.points,
      ready: [...this.ready],
      perkOffers: floors.map((f) => this.offers.get(f) ?? []),
      perkVotes: floors.map((f) =>
        Object.fromEntries(f.ids.flatMap((seat) => (this.perkVotes.has(seat) ? [[seat, this.perkVotes.get(seat)!]] : []))),
      ),
      perkChosen: floors.map((f) => this.chosen.get(f)),
      readyNeed: this.humans().length,
      next,
      options,

      nextTeams: this.round + 1 < this.count ? this.teams(this.round + 1) : [],
      plans,
    };
  }
  screenView() {
    return this.view();
  }
  playerView(id: string) {
    return this.view(id);
  }
  onLeave(id: string) {
    if (this.phase !== 'done' && this.ids.includes(id)) this.ctx.cancelGame?.();
  }
  dispose() {
    this.cancel?.();
    this.motion?.();
    this.phase = 'done';
    this.plans.clear();
  }
}
export type FactoryView = ReturnType<Factory['screenView']>;
