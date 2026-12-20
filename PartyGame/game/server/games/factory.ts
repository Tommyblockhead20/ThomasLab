import { randomUUID } from 'node:crypto';
import { BaseGame, GameError, type GameContext } from '../framework/game';
import { arrive, award, botChoice, choices, depart, floor, lanes, type Floor } from '../../shared/factory/sim';

export interface Plan {
  match: string;
  slot: number;
  revision: number;
  key: string;
}
const step = 6000;
export class Factory extends BaseGame {
  private ids: string[];
  private points: Record<string, number> = {};
  private floors: Floor[] = [];
  private plans = new Map<number, Record<string, Plan & { label: string }>>();
  private cancel?: () => void;
  private start = 0;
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
    return lanes(this.ids, 2, this.ctx.settings.rotate, round);
  }
  private reset() {
    this.match = randomUUID();
    this.plans.clear();
    this.floors = this.teams(this.round).map((ids) => floor(ids, this.seed + this.round * 100));
    this.slot = -2;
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
    for (const id of f.ids) if (plans?.[id]) keys[id] = plans[id].key;
    depart(f, slot, keys);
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
        award(this.floors, this.points);
        this.go(
          'break',
          12,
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
            { label: 'Series points', value: this.points[id] },
            { label: 'Matches', value: this.count },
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
      (prev && (revision < prev.revision || (revision === prev.revision && key !== prev.key)))
    )
      throw new GameError('Plan superseded.');
    if (prev?.revision === revision) return;
    const job = choices(this.project(f, slot), slot).find((j) => j.key === key);
    if (key && !job) throw new GameError('That job changed. Pick again.');
    records[id] = { slot, key, revision, match, label: job?.label ?? 'Cancelled' };
    this.plans.set(slot, records);
  }
  private view(id?: string) {
    const floors = this.floors.filter((f) => !id || f.ids.includes(id));
    const next = this.slot + 2;
    const options =
      id && floors.length && this.phase === 'shift' && next < this.limit
        ? choices(this.project(floors[0], next), next)
        : [];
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
      remaining: this.start + this.limit * step - this.now(),
      floors,
      crewIndex: id ? this.floors.indexOf(floors[0]) : undefined,
      points: this.points,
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
