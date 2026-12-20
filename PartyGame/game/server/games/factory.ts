import { journey } from '../../shared/factory/travel';
import { checkWork } from '../../shared/factory/work';
import { randomUUID } from 'node:crypto';
import { BaseGame, GameError, type GameContext } from '../framework/game';
import {
  arrive,
  award,
  botChoice,
  choices,
  depart,
  floor,
  nextDay,
  lanes,
  layoutKey,
  readLayout,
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
export class Factory extends BaseGame {
  private ids: string[];
  private points: Record<string, number> = {};
  private floors: Floor[] = [];
  private plans = new Map<number, Record<string, Plan & { label: string; mistake: boolean }>>();
  private cancel?: () => void;
  private start = 0;
  private get days() {
    return this.ctx.settings.mode === 'days';
  }
  private drafts = new Map<string, { key: string; revision: number }>();
  private votes = new Map<string, { key: string; revision: number }>();
  private results = new Map<Floor, { winner: string; tie: boolean }>();
  private proposals(f: Floor) {
    const unique = new Map<string, string>();
    for (const id of f.ids) {
      if (this.ctx.isBot(id)) continue;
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
        Object.assign(f, readLayout(choice.key));
        if (options.length > 1) this.results.set(f, { winner: choice.owner, tie: leaders.length > 1 });
      }
      this.drafts.clear();
      this.votes.clear();
      next();
    };
    if (!this.floors.some((f) => this.proposals(f).length > 1)) return finish();
    this.start = this.now() + 10000;
    this.go('vote', 10, finish, { fixed: true, label: 'Choose a layout' });
  }
  private slot = -2;
  private round = 0;
  private match = '';
  private seed: number;
  private count: number;
  private limit: number;
  constructor(ctx: GameContext) {
    super(ctx);
    this.ids = ctx.ids();
    this.seed = ctx.rng.int(1000000);
    this.count = ctx.settings.matches;
    this.limit = ctx.settings.minutes * 10;
    this.reset();
  }
  private now() {
    return this.ctx.now!();
  }
  private teams(round: number) {
    return lanes(this.ids, 2, this.ctx.settings.mode === 'rotate', round);
  }
  private reset() {
    this.match = randomUUID();
    this.plans.clear();
    if (this.days && this.round > 0) {
      for (const f of this.floors) nextDay(f, this.limit, this.round);
    } else this.floors = this.teams(this.round).map((ids) => floor(ids, this.seed + this.round * 100, this.round));
    this.slot = -2;
    if (this.days && this.round > 0) this.begin();
    else {
      this.start = this.now() + 18000;
      this.results.clear();
      this.go('layout', 18, () => this.decide(() => this.begin()), { fixed: true, label: 'Arrange workshop' });
    }
  }
  private begin() {
    this.start = this.now() + step * 2;
    this.go('shift');
    this.arm();
  }
  private arm() {
    this.cancel = this.ctx.after(Math.max(0, this.start + (this.slot + 1) * step - this.now()), () => {
      this.advanceDue();
      if (this.phase === 'shift') this.arm();
    });
  }
  // Bots yield to human plans and use the same stock, travel and capacity rules.
  private resolve(f: Floor, slot: number) {
    const keys: Record<string, string> = {};
    const plans = this.plans.get(slot);
    for (const id of f.ids) if (plans?.[id] && !plans[id].mistake) keys[id] = plans[id].key;
    depart(f, slot, keys);
    for (const id of f.ids) if (plans?.[id]?.mistake) f.notes[id] = 'Misfit · retry the blueprint';
    for (const id of f.ids)
      if (this.ctx.isBot(id) && !f.trips[id]) {
        const job = botChoice(f, slot);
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
          arrive(f, this.slot);
          if (this.slot < this.limit) this.resolve(f, this.slot);
        }
      this.plans.delete(this.slot);
      if (this.slot === this.limit) {
        this.cancel?.();
        if (this.days) {
          for (const f of this.floors) {
            for (const id of f.ids) this.points[id] = f.score;
            if (f.driver === null && this.round + 1 < this.count) f.driver = 0;
          }
        } else award(this.floors, this.points);
        const overnight = this.days && this.round + 1 < this.count;
        this.results.clear();
        const next = () => {
          if (++this.round < this.count) this.reset();
          else this.finish();
        };
        if (overnight) this.start = this.now() + 24000;
        this.go('break', overnight ? 24 : 12, () => (overnight ? this.decide(next) : next()), { fixed: true });
      }
      this.ctx.update();
    }
  }
  private finish() {
    this.phase = 'done';
    for (const id of this.ids) this.ctx.addScore(id, this.points[id]);
    this.ctx.finish({
      headline: 'Factory standings',
      awards: [],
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
  action(id: string, type: string, data: Plan) {
    this.advanceDue();
    const f = this.floors.find((t) => t.ids.includes(id));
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
      } else if (!(overnight ? /^[01]{5}[012]{2}$/ : /^[01]{4}-[012]{2}$/).test(key))
        throw new GameError('Invalid layout.');
      const changes = voting ? this.votes : this.drafts;
      if (!Number.isSafeInteger(revision) || revision < 1 || revision <= (changes.get(id)?.revision ?? 0))
        throw new GameError('Choice superseded.');
      changes.set(id, { key, revision });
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
      data.slot > this.slot + 2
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
    const job = choices(projected, slot).find((j) => j.key === key);
    if (job && journey(projected, id, job, slot).arrival > this.limit && !(this.days && this.round + 1 < this.count))
      throw new GameError('Too far before closing.');
    if (key && !job) throw new GameError('That job changed. Pick again.');
    const result = checkWork(key, this.round + 1, data.work);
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
    const next = this.slot + 2;
    const projected =
      id && floors.length && this.phase === 'shift' && next < this.limit ? this.project(floors[0], next) : null;
    const busyUntil = projected && id ? projected.trips[id]?.arrival : undefined;
    const options =
      projected && id && !busyUntil
        ? choices(projected, next)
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
      seats: this.ids,
      draft: id ? this.drafts.get(id) : undefined,
      vote: id ? this.votes.get(id) : undefined,
      ballots: floors.map((f) => (this.phase === 'vote' ? this.proposals(f) : [])),
      decisions: floors.map((f) => this.results.get(f)),
      crewIndex: id ? this.floors.indexOf(floors[0]) : undefined,
      points: this.points,
      surfaces: projected?.bays,
      busyUntil,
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
    this.phase = 'done';
    this.plans.clear();
  }
}
export type FactoryView = ReturnType<Factory['screenView']>;
