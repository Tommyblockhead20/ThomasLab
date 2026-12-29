import type { Rng } from '../../shared/rng';
import type { EarnedAchievement } from '../../shared/achievements';
import type { Award, ResultsRecap, StatRow, GameId, GlobalSettings, NarrationCue, SfxName } from '../../shared/types';
import { andList } from '../../shared/text';
import type { Pads } from './pads';
import type { PlaytestContext } from './playtest';

/** A user-facing rejection. Its message is shown to the player. */
export class GameError extends Error {}

/** How long the TV's spotlight hunts along a lineup before it finds the accused (HUNT in src/ui/three/lineup.ts). Say nothing that gives it away before then. */
export const FOUND_MS = 2000;

export interface FinishInfo {
  headline: string;
  awards: Award[];
  unranked?: boolean;
  verdict?: string;
  /** Per-player stat rows for their phone (id -> rows). The first numeric row is tracked as the personal best. */
  stats?: Record<string, StatRow[]>;
  /** Per-player achievements earned in this game (saved for signed-in accounts). */
  achievements?: Record<string, EarnedAchievement[]>;
  recap?: ResultsRecap;
}

/** Everything a game may use from the room. Games never touch sockets directly. */
export interface GameContext {
  rng: Rng;
  settings: Record<string, any>;
  global: GlobalSettings;
  /** Players taking part in this game, in seating order. */
  ids(): string[];
  /** Participating players whose phones are currently connected (or reconnecting within the grace period). */
  activeIds(): string[];
  name(id: string): string;
  isBot(id: string): boolean;
  scores: Map<string, number>;
  addScore(id: string, points: number): void;
  /** The visible phase timer. Seconds are multiplied by the accessibility timer scale. At zero it waits a moment longer for answers on their way. */
  timer(seconds: number, onExpire: () => void, label?: string): void;
  /** A visible timer that is not scaled (animations, reveals). */
  fixedTimer(seconds: number, onExpire: () => void, label?: string, /** People answer against it, so it waits for late ones as `timer` does. */ answers?: boolean): void;
  clearTimer(): void;
  /** How long a game's opening rules screen stays up: long enough to read them, or 0 to skip it (already played this session). */
  introSeconds?(seconds: number): number;
  /** Brings the current phase's end forward to `seconds` from now, so the countdown shows the real time left. */
  retime?(seconds: number): void;
  /** Pausable background callback (not shown). */
  after(ms: number, fn: () => void): () => void;
  /** Session time in milliseconds, excluding host pauses. */
  now?(): number;
  update(playerId?: string): void;
  /** `cue`: what just happened, for the host's own remark after the line. */
  narrate(text: string, interrupt?: boolean, cue?: NarrationCue): void;
  /** Calls back once the TV has read the last narrated line to the end. It may never happen (no TV, no voice), so don't wait for it alone. */
  spoken?(fn: () => void): void;
  sfx(name: SfxName, to?: string): void;
  pads: Pads;
  finish(info: FinishInfo): void;
  /** End an unplayable lineup without awarding wins. */
  cancelGame?(): void;
  /** Local balance measurements. Pass seat numbers, catalog IDs and counts only. */
  playtest?: PlaytestContext;
  /** Who Knew? answers (in memory only). */
  profiles: Map<string, Record<string, any>>;
  /** Content already used this session, per key, so prompts do not repeat between games. */
  used(key: string): Set<string>;
  /** Seektopia: the players the host picked to hide, in turn. Empty: go by the settings. */
  hiders?: string[];
  /** Developer-forced roles by player id. Empty in production. */
  forcedRoles: Record<string, string>;
  /** Developer tool: player id -> team index (0-based) for team games. Empty outside dev rooms. */
  forcedTeams: Record<string, number>;
  /** Developer tool: play only this final round (an id from shared/trials.ts). */
  trial?: string;
  /** Teammate pair counts shared across games so teams rotate. */
  teamHistory: Map<string, number>;
}

export interface Game {
  screenView(): unknown;
  playerView(id: string): unknown;
  action(id: string, type: string, data: any): void | 'private';
  /** Host "skip": skip the current question/prompt where that makes sense. Defaults to advance. */
  skip?(): void;
  /** Called when a host forces the current phase to end and no timer is running. */
  advance?(): void;
  /** True while the TV plays back something timed: if it stalls, the phase waits for it. */
  waitsForScreen?(): boolean;
  /** Runs whatever this phase was going to lead to: the way on when its clock was lost. */
  carryOn?(): void;
  /** Extend a game-managed countdown when the shared scheduler has no phase timer. */
  extendTime?(seconds: number): void;
  onPadChange?(padId: string, owner: string): void;
  onLeave?(id: string): void;
  /** Developer bots: make a plausible move for this player in the current phase. */
  botAct?(id: string): void;
  /** Developer inspection. */
  debug?(): unknown;
  devAction?(command: string, data: unknown): void;
  dispose?(): void;
}

export interface GameModule {
  id: GameId;
  create(ctx: GameContext): Game;
}

export const sayLimit = (secs: number, first: boolean) => secs * 1.7 + (first ? 18 : 3);
/** See BaseGame.sayThen. */
export function sayThen(ctx: GameContext, still: () => boolean, text: string, secs: number, first: boolean, then: () => void) {
  let early = true, said = !ctx.spoken, moved = false;
  const go = () => {
    if (moved || !still()) return;
    moved = true;
    then();
  };
  ctx.narrate?.(text, first);
  ctx.spoken?.(() => { said = true; if (!early) ctx.after(350, go); });
  ctx.after(secs * 1000, () => { early = false; if (said) go(); });
  ctx.after(sayLimit(secs, first) * 1000, go);
}

/** Convenience base with a phase field and a helper for timed phases. */
export abstract class BaseGame implements Game {
  phase = 'intro';
  /** Changes on every phase change so bots and clients can tell phases apart. */
  phaseSeq = 0;
  constructor(protected ctx: GameContext) {}
  abstract screenView(): unknown;
  abstract playerView(id: string): unknown;
  abstract action(id: string, type: string, data: any): void;

  private onward?: () => void;
  carryOn() {
    this.onward?.();
  }

  protected go(phase: string, seconds?: number, next?: () => void, opts: { fixed?: boolean; label?: string; answers?: boolean } = {}) {
    this.onward = next;
    this.phase = phase;
    this.phaseSeq++;
    this.ctx.clearTimer();
    if (phase === 'intro' && seconds && this.ctx.introSeconds) {
      seconds = this.ctx.introSeconds(seconds);
      if (!seconds && next) {
        // Seen it before tonight: move on before the screens are ever sent the rules (publishing waits a tick).
        const seq = this.phaseSeq;
        queueMicrotask(() => {
          if (this.phaseSeq !== seq) return;
          try {
            next();
          } catch (e) {
            console.error(e);
          }
        });
        this.ctx.update();
        return;
      }
    }
    if (seconds && next) (opts.fixed ? this.ctx.fixedTimer : this.ctx.timer)(seconds, next, opts.label, opts.answers);
    this.ctx.update();
  }

  /**
   * Has a line read out, and moves on when the TV is done with it, so pictures and voice stay together: after `secs` at the
   * soonest. A slow voice gets about twice that, and the first line of a game some more, because the host says hello first.
   */
  protected sayThen(text: string, secs: number, first: boolean, then: () => void) {
    const seq = this.phaseSeq;
    sayThen(this.ctx, () => this.phaseSeq === seq, text, secs, first, then);
  }
  protected static sayLimit = sayLimit;

  /** True when every active player is in `done`. Used to end phases early. */
  /**
   * A timer that grows with the players still in the game (ctx.activeIds, so leavers shrink it):
   * `base` covers up to `from` players, each extra player adds `each` seconds. Used for talk and vote phases,
   * where a bigger room genuinely needs longer. Smaller rooms keep `base`; set-up phases aren't scaled.
   */
  protected scaled(base: number, each: number, from = 6) {
    return Math.round(base + Math.max(0, this.ctx.activeIds().length - from) * each);
  }
  protected allIn(done: { has(id: string): boolean }, ids = this.ctx.activeIds()) {
    return ids.length > 0 && ids.every((id) => done.has(id));
  }
}

// ---------- Reusable helpers ----------

/** Tallies votes. Returns options sorted by count, with ties grouped. */
export function tally<T extends string | number>(votes: Iterable<T>): { option: T; count: number }[] {
  const counts = new Map<T, number>();
  for (const v of votes) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].map(([option, count]) => ({ option, count })).sort((a, b) => b.count - a.count);
}

/** The options tied for the most votes (empty when nobody voted). */
export function leaders<T extends string | number>(votes: Iterable<T>): T[] {
  const t = tally(votes);
  if (!t.length) return [];
  return t.filter((x) => x.count === t[0].count).map((x) => x.option);
}

/** Whoever has the top score, for a headline: "Ann", or "Ann and Bob" when they tie. More than three is a count. */
export function winners(ctx: { ids(): string[]; name(id: string): string; scores: Map<string, number> }) {
  const at = (id: string) => ctx.scores.get(id) ?? 0, best = Math.max(...ctx.ids().map(at)), top = ctx.ids().filter((id) => at(id) === best);
  return { who: top.length > 3 ? `${top.length} people` : andList(top.map((id) => ctx.name(id))), tied: top.length > 1 };
}

/**
 * Splits players into `teamCount` teams, minimising how often pairs have already been teammates.
 * `history` counts previous pairings and is updated.
 */
export function assignTeams(ids: string[], sizes: number[], rng: Rng, history: Map<string, number>, pinned: Record<string, number> = {}): string[][] {
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const cost = (teams: string[][]) => {
    let c = 0;
    for (const t of teams) for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) c += (history.get(key(t[i], t[j])) ?? 0) ** 2;
    return c;
  };
  // Pinned players (developer tool) go to their team first; everyone else fills the remaining seats.
  const pins = new Map<string, number>();
  const room = [...sizes];
  for (const id of ids) {
    const t = pinned[id];
    if (typeof t === 'number' && t >= 0 && t < sizes.length && room[t] > 0) pins.set(id, t), room[t]--;
  }
  const build = (order: string[]) => {
    const teams: string[][] = sizes.map(() => []);
    for (const [id, t] of pins) teams[t].push(id);
    const rest = order.filter((id) => !pins.has(id));
    let k = 0;
    for (let t = 0; t < sizes.length; t++) while (teams[t].length < sizes[t] && k < rest.length) teams[t].push(rest[k++]);
    return teams;
  };
  let best = build(rng.shuffle(ids)),
    bestCost = cost(best);
  for (let attempt = 0; attempt < 400 && bestCost > 0; attempt++) {
    const cand = build(rng.shuffle(ids)),
      c = cost(cand);
    if (c < bestCost) [best, bestCost] = [cand, c];
  }
  for (const t of best) for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) history.set(key(t[i], t[j]), (history.get(key(t[i], t[j])) ?? 0) + 1);
  return best;
}

/** Team sizes that keep every team between `min` and `max` and use as many teams as `preferTeams` allows. */
export function teamSizes(n: number, min: number, max: number, preferTeams?: number): number[] {
  let teams = preferTeams ?? Math.ceil(n / max);
  teams = Math.max(Math.ceil(n / max), Math.min(teams, Math.floor(n / min)));
  teams = Math.max(1, teams);
  const base = Math.floor(n / teams),
    extra = n % teams;
  return Array.from({ length: teams }, (_, i) => base + (i < extra ? 1 : 0));
}

/** Assigns hidden roles. `forced` (developer tool) pins specific players to roles. */
export function assignRoles<R extends string>(ids: string[], counts: [R, number][], filler: R, rng: Rng, forced: Record<string, R> = {}): Map<string, R> {
  const roles = new Map<string, R>();
  const remaining = new Map(counts);
  for (const [id, r] of Object.entries(forced)) if (ids.includes(id) && (remaining.get(r) ?? 0) > 0) {
    roles.set(id, r);
    remaining.set(r, remaining.get(r)! - 1);
  }
  const pool = rng.shuffle(ids.filter((id) => !roles.has(id)));
  for (const [r, n] of remaining) for (let i = 0; i < n && pool.length; i++) roles.set(pool.shift()!, r);
  for (const id of pool) roles.set(id, filler);
  return roles;
}

/** Placement points: 100 per opponent finished ahead of; tied players share their combined placements. */
export function placementPoints(results: { id: string; value: number }[], higherIsBetter = true, perPlace = 100): Map<string, number> {
  const sorted = results.slice().sort((a, b) => (higherIsBetter ? b.value - a.value : a.value - b.value));
  const n = sorted.length,
    out = new Map<string, number>();
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && Math.abs(sorted[j + 1].value - sorted[i].value) < 1e-9) j++;
    let pts = 0;
    for (let k = i; k <= j; k++) pts += (n - 1 - k) * perPlace;
    for (let k = i; k <= j; k++) out.set(sorted[k].id, pts / (j - i + 1));
    i = j + 1;
  }
  return out;
}

export function clampInt(v: unknown, min: number, max: number): number | null {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, Math.round(n)));
}
