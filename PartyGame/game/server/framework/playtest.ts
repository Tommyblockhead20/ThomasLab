import { randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { GameId } from '../../shared/types';

export interface PlaytestContext {
  seat(id: string): number;
  record(event: string, data: Record<string, unknown>): void;
}

const trackedActions = new Set([
  'accuse', 'annotate', 'approve', 'bid', 'build', 'cat', 'choice', 'done', 'draw', 'fold', 'goal', 'guess', 'handoff', 'hideLeave',
  'hideLock', 'hideTravel', 'hunt', 'keep', 'match', 'mg', 'mga', 'mgx', 'modify', 'pad:stroke', 'pad:undo', 'pad:clear', 'pick',
  'answer', 'step', 'drawPick', 'place', 'play', 'ready', 'runoff', 'sendAnswer', 'sendPhoto', 'spot', 'trust', 'vote', 'withdraw', 'write',
]);

/** One append-only journal per game. Only explicitly selected game metrics go here. */
export class PlaytestLog implements PlaytestContext {
  private readonly seats = new Map<string, number>();
  private readonly path: string;
  private failed = false;
  private actions: Record<string, number> = {};
  private rejected = 0;
  private botDecisions = 0;

  constructor(directory: string, game: GameId, startedAt: number) {
    const timestamp = new Date(startedAt).toISOString().replace(/[:.]/g, '-');
    this.path = join(directory, `${timestamp}-${game}-${randomUUID()}.jsonl`);
  }

  seat(id: string) {
    if (!this.seats.has(id)) this.seats.set(id, this.seats.size + 1);
    return this.seats.get(id)!;
  }

  action(type: string) {
    const key = trackedActions.has(type) ? type : 'other';
    this.actions[key] = (this.actions[key] ?? 0) + 1;
  }
  reject() { this.rejected++; }
  refused(type: string, data: Record<string, unknown>) { this.record('refused', { action: trackedActions.has(type) ? type : 'other', ...data }); }
  botDecision() { this.botDecisions++; }

  checkpoint(event: string, data: Record<string, unknown>) {
    this.record(event, { ...data, actions: this.actions, rejected: this.rejected, botDecisions: this.botDecisions });
    this.actions = {};
    this.rejected = this.botDecisions = 0;
  }

  record(event: string, data: Record<string, unknown>) {
    if (this.failed) return;
    try {
      appendFileSync(this.path, JSON.stringify({ at: new Date().toISOString(), event, data }) + '\n', { mode: 0o600 });
    } catch (error) {
      this.failed = true;
      console.warn('Could not save playtest log:', this.path, error);
    }
  }
}

export function playtestFactory(directory: string) {
  mkdirSync(directory, { recursive: true });
  return (game: GameId, startedAt: number) => new PlaytestLog(directory, game, startedAt);
}
