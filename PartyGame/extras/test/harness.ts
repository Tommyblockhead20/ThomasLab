// Drives a whole game on the real Room with bot players and no network or real waiting.
//
// Each step: every bot acts (botAct), pending non-blocking timers run, all views are built (so view
// code runs and can be inspected for leaks), and if the phase did not move on, the host presses
// "advance" — exactly what the host button does when a timer is cut short.
import { GameError } from '../../game/server/framework/game';
import { Room, type PlayerRec } from '../../game/server/framework/room';
import { Rng } from '../../game/shared/rng';
import type { GameId, Snapshot } from '../../game/shared/types';

export interface RunOptions {
  game: GameId;
  players: number;
  seed?: number;
  settings?: Record<string, unknown>;
  rating?: 'family' | 'mature';
  /** Called before the game starts (e.g. to fill profiles). */
  setup?: (room: Room, players: PlayerRec[]) => void;
  /** Called every step with fresh views. Throw to fail the test. */
  inspect?: (s: StepInfo) => void;
  /** Probability a bot acts in a given step (lets timers expire on some players). */
  actRate?: number;
  maxSteps?: number;
  /** Rounds of bot moves a phase gets before the host moves it on. 0: at once, unless the bots end it themselves. */
  patience?: number;
  /** Bot ids or names (Bot1, Bot2…) that never act at all (simulates idle players). */
  idle?: string[];
  /** Phones drop and come back: each step a player may lose connection (then sits out 3–30 steps and resumes), and one late joiner arrives mid-game. */
  churn?: boolean;
}

export interface StepInfo {
  step: number;
  room: Room;
  phase: string;
  screen: Snapshot;
  players: Map<string, Snapshot>;
}

export interface RunResult {
  room: Room;
  steps: number;
  phases: string[];
  errors: string[];
  results: NonNullable<Room['results']>;
}

const silentIO = { emitTo() {} };

export function makeRoom(n: number, seed = 1, game: GameId = 'whoknew') {
  const room = new Room('TEST', silentIO, false, seed);
  room.gameId = game;
  const players: PlayerRec[] = [];
  for (let i = 0; i < n; i++) players.push(room.addPlayer(`Bot${i + 1}`, null, true));
  return { room, players };
}

export function runGame(o: RunOptions): RunResult {
  const { room, players } = makeRoom(o.players, o.seed ?? 1, o.game);
  const errors: string[] = [];
  const origError = console.error;
  // Errors inside timers are caught by the scheduler and logged; collect them as failures.
  (room.scheduler as any).onError = (e: unknown) => errors.push(String((e as Error)?.stack ?? e));
  if (o.settings) room.host('setSettings', o.settings);
  if (o.rating) room.global.rating = o.rating;
  o.setup?.(room, players);
  room.start();
  const phases: string[] = [];
  const shuffle = new Rng((o.seed ?? 1) + 99);
  const rate = o.actRate ?? 1;
  const idle = new Set(o.idle ?? []);
  const max = o.maxSteps ?? 3000;
  let step = 0;
  let stuck = 0, waited = 0;
  const away = new Map<string, number>(); // player id -> step they come back
  let lateJoined = false;
  console.error = (...a: unknown[]) => errors.push(a.map(String).join(' '));
  try {
    for (; step < max && room.stage === 'playing'; step++) {
      const game = room.game as any;
      const seq = game.phaseSeq;
      if (phases[phases.length - 1] !== game.phase) phases.push(game.phase);
      if (o.churn) {
        for (const [id, back] of away)
          if (step >= back) {
            const p = room.players.get(id)!;
            room.resume(id, p.token, `sock-${id}-${step}`);
            p.bot = true;
            away.delete(id);
          }
        if (room.rng.next() < 0.08) {
          const p = room.rng.pick(players.filter((x) => x.inGame && !away.has(x.id)));
          if (p) {
            p.bot = false; // a real phone: connection state matters
            p.socketId = `sock-${p.id}`;
            room.disconnect(p.socketId);
            away.set(p.id, step + 3 + room.rng.int(28));
          }
        }
        if (!lateJoined && step === 20 && room.players.size < 12) {
          lateJoined = true;
          players.push(room.addPlayer('Latecomer', null, true));
        }
      }
      // In a new order each time: always starting with the same seat would hand it every race.
      for (const p of shuffle.shuffle(players)) {
        if (away.has(p.id) || !room.players.has(p.id)) continue;
        if (!p.inGame || idle.has(p.id) || idle.has(p.name) || room.rng.next() > rate) continue;
        try {
          game.botAct?.(p.id);
        } catch (e) {
          if (!(e instanceof GameError)) errors.push(`botAct ${p.id} in ${game.phase}: ${(e as Error).stack}`);
        }
        if (room.stage !== 'playing') break;
      }
      room.scheduler.runPending();
      if (room.stage !== 'playing') break;
      const screen = room.snapshot(null);
      const views = new Map(players.map((p) => [p.id, room.snapshot(p)]));
      for (const s of [screen, ...views.values()]) if (s.view?.phase === 'error') errors.push(`view error in phase ${game.phase}`);
      o.inspect?.({ step, room, phase: (room.game as any)?.phase, screen, players: views });
      if ((room.game as any)?.phaseSeq === seq && room.stage === 'playing' && ++waited <= (o.patience ?? 0)) continue;
      waited = 0;
      if ((room.game as any)?.phaseSeq === seq && room.stage === 'playing') {
        room.host('advance', {});
        room.scheduler.runPending();
        if ((room.game as any)?.phaseSeq === seq && room.stage === 'playing') {
          if (++stuck > 5) throw new Error(`Stuck in phase "${game.phase}"`);
        } else stuck = 0;
      } else stuck = 0;
    }
  } finally {
    console.error = origError;
  }
  if (room.stage !== 'results') errors.push(`Game did not finish after ${step} steps (stage ${room.stage}, phase ${(room.game as any)?.phase})`);
  const results = room.results!;
  room.dispose();
  return { room, steps: step, phases, errors, results };
}

/** Deep search for a key anywhere in a value. */
export function findKey(v: unknown, key: string, depth = 0): boolean {
  if (depth > 14 || v == null || typeof v !== 'object') return false;
  if (Array.isArray(v)) return v.some((x) => findKey(x, key, depth + 1));
  return Object.entries(v as object).some(([k, x]) => k === key || findKey(x, key, depth + 1));
}
