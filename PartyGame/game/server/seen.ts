// What every group on this computer has been asked lately, newest last. A group's own history (see Room.used_) decides what it can't get
// again; this only moves questions down the list for everyone else, and survives a restart so a fresh room doesn't start over.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

const CAP = 5000;
let lists: Record<string, string[]> = {}, file: string | undefined;
export const seen = {
  load(path?: string) {
    file = path;
    lists = {};
    if (!path || !existsSync(path)) return;
    try {
      for (const [key, ids] of Object.entries(JSON.parse(readFileSync(path, 'utf8')) ?? {})) if (Array.isArray(ids)) lists[key] = ids.filter((x) => typeof x === 'string').slice(-CAP);
    } catch {
      console.warn('Could not read which questions have been asked, so that starts over.');
    }
  },
  add(key: string, ids: string[]) {
    if (!ids.length) return;
    const now = new Set(ids);
    lists[key] = [...(lists[key] ?? []).filter((x) => !now.has(x)), ...now].slice(-CAP);
    if (!file) return;
    try {
      writeFileSync(file + '.tmp', JSON.stringify(lists));
      renameSync(file + '.tmp', file);
    } catch (e) {
      console.warn('Could not save which questions have been asked:', (e as Error).message);
    }
  },
  /** How recently each was asked: missing = never, higher = more recent. */
  order: (key: string) => new Map((lists[key] ?? []).map((id, i) => [id, i])),
  /** The ones to pick from: those never used on this computer, or else the third it has been longest since. */
  freshest<T>(key: string, list: T[], id: (x: T) => string): T[] {
    const at = seen.order(key), never = list.filter((x) => !at.has(id(x)));
    return never.length ? never : list.slice().sort((a, b) => at.get(id(a))! - at.get(id(b))!).slice(0, Math.ceil(list.length / 3));
  },
};
