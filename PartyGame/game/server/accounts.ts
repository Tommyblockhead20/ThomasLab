// Group profiles for saving stats and achievements. Only the host has a password: it opens a group, and from then
// on everyone in the room is saved under their name in that group. Players never type a password. A host can make
// more groups (one password each) for different friend groups. Rooms with no group save on each phone only.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { ACHIEVEMENT_BY_ID, ACHIEVEMENT_NUMERIC_TARGET, ACHIEVEMENT_TARGETS, singleGameAchievements, type EarnedAchievement } from '../shared/achievements';
import { cleanLook } from '../shared/cosmetics';
import type { AccountAchievementEntry, AccountGameSummary, AccountHistoryItem, AccountView, GameId, StatRow } from '../shared/types';
import { GameError } from './framework/game';

/**
 * If true (default), players keep achievements they already earned even if ACHIEVEMENT_TARGETS are raised later.
 * Because each numeric unlock also records `value` (what the player actually achieved) and `target` (the threshold
 * when they earned it), flipping this to `false` later will retroactively require `value` to meet the new target.
 */
export const KEEP_GRANDFATHERED_ACHIEVEMENTS = true;

interface StoredAccount {
  /** `<groupId>/<lowercase name>`. Older per-player password accounts (plain name keys) are kept but unused. */
  key: string;
  name: string;
  salt?: string;
  hash?: string;
  avatar?: string;
  /** Cosmetics being worn. */
  look?: string[];
  createdAt: number;
  updatedAt: number;
  gamesPlayed: number;
  wins: number;
  achievements: Record<string, AccountAchievementEntry>;
  perGame: Partial<Record<GameId, AccountGameSummary>>;
  history: AccountHistoryItem[];
}

interface StoredGroup {
  id: string;
  name: string;
  salt: string;
  hash: string;
  createdAt: number;
  /** Prompts and questions this group has already had, per game key, oldest first. Games start a pool over once it runs dry. */
  used?: Record<string, string[]>;
}

interface StoredFile {
  v: 1 | 2;
  accounts: StoredAccount[];
  groups?: StoredGroup[];
}

function cleanPassword(raw: unknown): string {
  const pwd = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f]/g, '') : '';
  if (pwd.length > 128) throw new GameError('Password is too long (max 128 characters).');
  return pwd;
}

function matches(pwd: string, salt: string, hash: string): boolean {
  if (!pwd) return false;
  const actual = hashPassword(pwd, salt);
  const expected = Buffer.from(hash, 'base64');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const MAX_HISTORY = 100;

function hashPassword(password: string, saltBase64: string): Buffer {
  return scryptSync(password, Buffer.from(saltBase64, 'base64'), 32);
}

function isAchievementActive(id: string, entry: AccountAchievementEntry): boolean {
  if (!ACHIEVEMENT_BY_ID[id]) return false;
  if (KEEP_GRANDFATHERED_ACHIEVEMENTS) return true;
  const rule = ACHIEVEMENT_NUMERIC_TARGET[id];
  if (!rule || entry.value === undefined) return true;
  return rule.lowerIsBetter ? entry.value <= rule.target : entry.value >= rule.target;
}

export class AccountStore {
  private accounts = new Map<string, StoredAccount>();
  private groups = new Map<string, StoredGroup>();

  constructor(private filePath?: string) {
    if (filePath && existsSync(filePath)) {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as StoredFile;
      if ((parsed?.v !== 1 && parsed?.v !== 2) || !Array.isArray(parsed.accounts)) throw new Error('Unrecognized accounts file.');
      for (const g of parsed.groups ?? []) if (g && typeof g.id === 'string' && typeof g.salt === 'string' && typeof g.hash === 'string') this.groups.set(g.id, g);
      for (const acc of parsed.accounts) {
        if (!acc || typeof acc.key !== 'string') {
          throw new Error('An account record could not be read.');
        }
        this.accounts.set(acc.key, {
          ...acc,
          gamesPlayed: Number(acc.gamesPlayed) || 0,
          wins: Number(acc.wins) || 0,
          achievements: acc.achievements ?? {},
          perGame: acc.perGame ?? {},
          history: Array.isArray(acc.history) ? acc.history.slice(0, MAX_HISTORY) : [],
        });
      }
      this.giveAwards(filePath + '.awards');
    }
  }

  /** Achievements to hand out for games played before they existed: a list of { name, id }, in a file that goes away once it has been read. */
  private giveAwards(file: string) {
    if (!existsSync(file)) return;
    try {
      for (const { name, id } of JSON.parse(readFileSync(file, 'utf8')) as { name: string; id: string }[]) {
        const acc = [...this.accounts.values()].find((a) => a.name.toLowerCase() === name.toLowerCase());
        if (acc && ACHIEVEMENT_BY_ID[id]) acc.achievements[id] ??= { at: Date.now() };
      }
      this.persist();
      unlinkSync(file);
    } catch (e) {
      console.error('[accounts awards]', e);
    }
  }

  private persist() {
    if (!this.filePath) return;
    try {
      const payload: StoredFile = { v: 2, accounts: [...this.accounts.values()], groups: [...this.groups.values()] };
      const tmp = this.filePath + '.tmp';
      writeFileSync(tmp, JSON.stringify(payload), { mode: 0o600 });
      renameSync(tmp, this.filePath);
    } catch (e) {
      console.error('[accounts save]', e);
    }
  }

  /** Signs a host in to the group whose password this is. Null when no group has it. */
  groupSignIn(rawPassword: unknown): { id: string; name: string } | null {
    const pwd = cleanPassword(rawPassword);
    for (const g of this.groups.values()) if (matches(pwd, g.salt, g.hash)) return { id: g.id, name: g.name };
    return null;
  }

  /** Makes a new group with its own password. Each group needs a password no other group uses. */
  groupCreate(rawName: unknown, rawPassword: unknown): { id: string; name: string } {
    const pwd = cleanPassword(rawPassword);
    if (pwd.length < 4) throw new GameError('Use a password of at least 4 characters.');
    if (this.groupSignIn(pwd)) throw new GameError('Another group already uses that password. Pick a different one.');
    const name = (typeof rawName === 'string' ? rawName.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 30) : '') || `Group ${this.groups.size + 1}`;
    const salt = randomBytes(16).toString('base64');
    const g: StoredGroup = { id: randomBytes(6).toString('hex'), name, salt, hash: hashPassword(pwd, salt).toString('base64'), createdAt: Date.now() };
    this.groups.set(g.id, g);
    this.persist();
    return { id: g.id, name: g.name };
  }

  /** Changes a group's password (the host is already signed in to it). Stats stay with the group. */
  groupSetPassword(id: string, rawPassword: unknown) {
    const g = this.groups.get(id);
    if (!g) throw new GameError('That group no longer exists.');
    const pwd = cleanPassword(rawPassword);
    if (pwd.length < 4) throw new GameError('Use a password of at least 4 characters.');
    const other = this.groupSignIn(pwd);
    if (other && other.id !== id) throw new GameError('Another group already uses that password. Pick a different one.');
    g.salt = randomBytes(16).toString('base64');
    g.hash = hashPassword(pwd, g.salt).toString('base64');
    this.persist();
  }

  groupUsed(id: string): Record<string, string[]> {
    return this.groups.get(id)?.used ?? {};
  }

  setGroupUsed(id: string, used: Record<string, string[]>) {
    const g = this.groups.get(id);
    if (!g || JSON.stringify(g.used ?? {}) === JSON.stringify(used)) return;
    g.used = used;
    this.persist();
  }

  groupName(id: string | null | undefined): string | null {
    return (id && this.groups.get(id)?.name) || null;
  }

  /** The saved profile for this name in this group, made on first use: no password, the name is the key. */
  member(groupId: string, cleanPlayerName: string): { key: string; avatar?: string; look?: string[] } | null {
    if (!this.groups.has(groupId)) return null;
    const key = `${groupId}/${cleanPlayerName.toLowerCase()}`;
    const now = Date.now();
    const acc = this.accounts.get(key);
    if (acc) {
      acc.name = cleanPlayerName;
      return { key, avatar: acc.avatar, look: cleanLook(acc.look, acc.achievements) };
    }
    this.accounts.set(key, { key, name: cleanPlayerName, createdAt: now, updatedAt: now, gamesPlayed: 0, wins: 0, achievements: {}, perGame: {}, history: [] });
    this.persist();
    return { key };
  }

  setAvatar(key: string | null | undefined, avatar: string) {
    const acc = key ? this.accounts.get(key) : undefined;
    if (!acc) return;
    acc.avatar = avatar;
    acc.updatedAt = Date.now();
    this.persist();
  }

  /** Puts on cosmetics (only ones this player has unlocked) and returns what is now worn. */
  setLook(key: string, raw: unknown): string[] {
    const acc = this.accounts.get(key);
    if (!acc) return [];
    acc.look = cleanLook(raw, this.view(key)!.achievements);
    acc.updatedAt = Date.now();
    this.persist();
    return acc.look;
  }

  view(key: string | null | undefined): AccountView | null {
    const acc = key ? this.accounts.get(key) : undefined;
    if (!acc) return null;
    const activeAchievements = Object.fromEntries(
      Object.entries(acc.achievements).filter(([id, entry]) => isAchievementActive(id, entry)),
    );
    return {
      name: acc.name,
      gamesPlayed: acc.gamesPlayed,
      wins: acc.wins,
      achievements: activeAchievements,
      perGame: acc.perGame,
      history: acc.history,
    };
  }

  recordGame(
    key: string,
    entry: {
      gameId: GameId;
      rank: number;
      of: number;
      score: number;
      rows: StatRow[];
      earnedAchievements: EarnedAchievement[];
      /** Nobody finished below them (and somebody finished above). */
      last?: boolean;
    },
  ): { unlocked: string[] } {
    const acc = this.accounts.get(key);
    if (!acc) return { unlocked: [] };

    const now = Date.now();
    const won = entry.rank === 1 && entry.of > 1;
    acc.gamesPlayed++;
    if (won) acc.wins++;
    acc.updatedAt = now;

    const prev = acc.perGame[entry.gameId] ?? { played: 0, wins: 0, bestScore: entry.score };
    prev.played++;
    if (won) prev.wins++;
    if (prev.played === 1 || entry.score > prev.bestScore) prev.bestScore = entry.score;

    const head = entry.rows.find((r) => typeof r.value === 'number') as { label: string; value: number; lower?: boolean } | undefined;
    if (head) {
      if (!prev.bestStat || prev.bestStat.label !== head.label) {
        prev.bestStat = { label: head.label, value: head.value, lower: head.lower };
      } else if (head.lower ? head.value < prev.bestStat.value : head.value > prev.bestStat.value) {
        prev.bestStat = { label: head.label, value: head.value, lower: head.lower };
      }
    }
    acc.perGame[entry.gameId] = prev;

    acc.history = [
      { at: now, game: entry.gameId, rank: entry.rank, of: entry.of, score: entry.score, rows: entry.rows },
      ...acc.history,
    ].slice(0, MAX_HISTORY);

    const candidates: { id: string; value?: number }[] = entry.earnedAchievements.map((item) =>
      typeof item === 'string' ? { id: item } : item,
    );
    const T = ACHIEVEMENT_TARGETS;
    for (const id of singleGameAchievements(entry.rank, entry.of, !!entry.last)) candidates.push({ id });
    if (acc.gamesPlayed >= T.pk_regular_games) candidates.push({ id: 'pk_ten', value: acc.gamesPlayed });
    if (acc.gamesPlayed >= T.pk_veteran_games) candidates.push({ id: 'pk_fifty', value: acc.gamesPlayed });
    if (acc.wins >= T.pk_total_wins) candidates.push({ id: 'pk_ten_wins', value: acc.wins });
    // Unranked co-op nights neither build nor break a streak.
    const ranked = acc.history.filter((h) => h.rank > 0 && h.of > 1).slice(0, T.pk_streak_wins);
    if (won && ranked.length === T.pk_streak_wins && ranked.every((h) => h.rank === 1)) candidates.push({ id: 'pk_streak' });
    const distinctPlayed = Object.keys(acc.perGame).length;
    if (distinctPlayed >= ACHIEVEMENT_TARGETS.pk_explorer_games) {
      candidates.push({ id: 'pk_explorer', value: distinctPlayed });
    }
    const distinctWon = Object.values(acc.perGame).filter((g) => (g?.wins ?? 0) > 0).length;
    if (distinctWon >= ACHIEVEMENT_TARGETS.pk_triple_games) {
      candidates.push({ id: 'pk_triple', value: distinctWon });
    }

    const unlocked: string[] = [];
    const claim = ({ id, value }: { id: string; value?: number }) => {
      const achievement = ACHIEVEMENT_BY_ID[id];
      if (!achievement || (achievement.game !== 'pack' && achievement.game !== entry.gameId)) return;
      const rule = ACHIEVEMENT_NUMERIC_TARGET[id];
      const existing = acc.achievements[id];
      if (!existing) {
        acc.achievements[id] = {
          at: now,
          ...(value !== undefined ? { value } : {}),
          ...(rule ? { target: rule.target } : {}),
        };
        unlocked.push(id);
      } else if (value !== undefined) {
        const wasActive = isAchievementActive(id, existing);
        const better =
          existing.value === undefined ||
          (rule?.lowerIsBetter ? value < existing.value : value > existing.value);
        if (better) {
          existing.value = value;
          if (rule) existing.target = rule.target;
        }
        if (!wasActive && isAchievementActive(id, existing)) {
          existing.at = now;
          unlocked.push(id);
        }
      }
    };
    candidates.forEach(claim);
    // Counted last, so what this very game unlocked is included.
    const others = Object.keys(acc.achievements).filter((id) => id !== 'pk_collector' && ACHIEVEMENT_BY_ID[id]).length;
    if (others >= T.pk_collection) claim({ id: 'pk_collector', value: others });

    this.persist();
    return { unlocked };
  }
}
