import { checkWork } from '../../shared/factory/work';
import { randomUUID } from 'node:crypto';
import { BaseGame, GameError, type GameContext } from '../framework/game';
import {
  arrive,
  award,
  botChoice,
  choices,
  depart,
  demand,
  floor,
  nextDay,
  lanes,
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
  private canRefit(f: Floor, id: string, part: number) {
    return f.ids[part] === id || this.ctx.isBot(f.ids[part]);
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
      this.go('layout', 18, () => this.begin(), { fixed: true, label: 'Arrange workshop' });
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
      if (this.ctx.isBot(id)) {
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
        this.go(
          'break',
          this.days && this.round + 1 < this.count ? 24 : 12,
          () => {
            if (++this.round < this.count) this.reset();
            else this.finish();
          },
          { fixed: true },
        );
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
    if (type === 'factory:refit') {
      const overnight = this.days && this.phase === 'break' && this.round + 1 < this.count;
      if (!f || (!overnight && this.phase !== 'layout') || data?.match !== this.match || typeof data.key !== 'string')
        throw new GameError('The workshop is closed.');
      if (this.canRefit(f, id, 0) && ['normal', 'swap'].includes(data.key)) f.swapped = data.key === 'swap';
      else if (/^[AB]:(in|out)$/.test(data.key) && this.canRefit(f, id, data.key.startsWith('A') ? 0 : 1))
        f.reversed[data.key.startsWith('A') ? 0 : 1] = data.key.endsWith('out');
      else if (this.canRefit(f, id, 1) && ['rackLeft', 'rackRight'].includes(data.key))
        f.rackLeft = data.key === 'rackLeft';
      else if (overnight && this.canRefit(f, id, 1) && ['A', 'B'].includes(data.key))
        f.driver = data.key === 'A' ? 0 : 1;
      else throw new GameError('That tool belongs to your partner.');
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
    const job = choices(this.project(f, slot), slot).find((j) => j.key === key);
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
      label: result === 'mistake' ? 'Misfit · correct the pattern' : (job?.label ?? 'Cancelled'),
    };
    this.plans.set(slot, records);
  }
  private view(id?: string) {
    const floors = this.floors.filter((f) => !id || f.ids.includes(id));
    const next = this.slot + 2;
    const projected =
      id && floors.length && this.phase === 'shift' && next < this.limit ? this.project(floors[0], next) : null;
    const options = projected ? choices(projected, next) : [];
    const plans = Array.from(this.plans.values()).flatMap((group) =>
      Object.entries(group)
        .filter(([seat]) => !id || floors[0]?.ids.includes(seat))
        .map(([seat, plan]) => ({ ...plan, id: seat })),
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
      refit: id && floors[0] ? [0, 1].map((n) => this.canRefit(floors[0], id, n)) : [],
      crewIndex: id ? this.floors.indexOf(floors[0]) : undefined,
      points: this.points,
      options,
      needed: projected ? demand(projected) : [],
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
