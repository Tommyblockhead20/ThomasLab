// How many chapters of each host's story this TV's crowd has heard. Kept on the server because the online link, and with it the
// browser's own storage, is new every time the pack starts.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

export type Heard = Record<string, number>;
export class StoryStore {
  private heard: Heard = {};
  constructor(private file?: string) {
    if (!file || !existsSync(file)) return;
    try {
      for (const [id, n] of Object.entries(JSON.parse(readFileSync(file, 'utf8')) ?? {})) if (this.ok(id, n)) this.heard[id] = n as number;
    } catch {
      console.warn('The hosts have lost their place in their stories, so they will start over.');
    }
  }
  private ok = (id: unknown, n: unknown) => typeof id === 'string' && /^[a-z]{2,10}$/.test(id) && Number.isInteger(n) && (n as number) > 0 && (n as number) <= 99;
  view = (): Heard => ({ ...this.heard });
  /** The first `n` chapters have been heard. Stories only move forwards. */
  hear(id: unknown, n: unknown) {
    if (!this.ok(id, n) || (this.heard[id as string] ?? 0) >= (n as number)) return;
    if (!(String(id) in this.heard) && Object.keys(this.heard).length >= 40) return;
    this.heard[String(id)] = n as number;
    if (!this.file) return;
    try {
      writeFileSync(this.file + '.tmp', JSON.stringify(this.heard));
      renameSync(this.file + '.tmp', this.file);
    } catch (e) {
      console.warn('Could not save the hosts\' stories:', (e as Error).message);
    }
  }
}
