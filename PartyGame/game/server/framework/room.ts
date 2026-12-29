import type { Trial } from '../../shared/trials';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { applyPace, AVATARS, COLORS, defaultSettings, estMinutes, GAME_BY_ID, GAMES, sanitizeSettings } from '../../shared/games';
import { Rng } from '../../shared/rng';
import { cleanName } from '../../shared/text';
import type { StoryStore } from '../stories';
import type { GameId, GlobalSettings, HostCommand, NarrationCue, PlayerInfo, Results, SfxName, Snapshot, UnlockedAchievement } from '../../shared/types';
import { GameError, type Game, type GameContext, type FinishInfo } from './game';
import { Pads } from './pads';
import { GRACE_MS, Scheduler } from './scheduler';
import type { PlaytestLog } from './playtest';
import type { AccountStore } from '../accounts';
import { ACHIEVEMENT_BY_ID, ACHIEVEMENT_TARGETS, singleGameAchievements, WIN_ACHIEVEMENT, type EarnedAchievement } from '../../shared/achievements';
import { cleanLook, COSMETIC_SLOTS, COSMETICS } from '../../shared/cosmetics';
import { MODULES } from '../games';
import { botProfile, cleanProfile, type Profile } from '../games/whoknew-profile';

export const MAX_PLAYERS = 16;
const DISCONNECT_GRACE_MS = 20_000;

export interface PlayerRec {
  id: string;
  token: string;
  name: string;
  avatar: string;
  color: string;
  socketId: string | null;
  connected: boolean;
  lastSeen: number;
  inGame: boolean;
  vip: boolean;
  bot: boolean;
  accountKey?: string | null;
  /** Cosmetics being worn. */
  look?: string[];
}

export interface RoomIO {
  emitTo(socketId: string, event: string, data: unknown): void;
  playtest?(game: GameId, startedAt: number): PlaytestLog;
  accounts?: AccountStore;
  stories?: StoryStore;
}

const token = () => randomBytes(18).toString('base64url');

/** One finished game, for checking the time estimates against reality. */
export interface GameTiming {
  at: string;
  gameId: GameId;
  players: number;
  bots: number;
  settings: Record<string, unknown>;
  minutes: number;
  pausedMinutes: number;
  expected?: number;
}

export class Room {
  /** Called when a game reaches its results screen (set by server/index.ts to write the timing log). */
  static onGameEnd?: (t: GameTiming) => void;
  private startedAt = 0;
  private pausedMs = 0;
  private pauseAt = 0;
  private playtest?: PlaytestLog;
  private loggedPhase = '';
  hostToken = token();
  screens = new Set<string>();
  players = new Map<string, PlayerRec>();
  order: string[] = [];
  gameId: GameId = 'whoknew';
  /** Lobby "what next" votes: one vote and one veto per player. */
  votes = new Map<string, GameId>();
  vetoes = new Map<string, GameId>();
  /** "Play every game once": games still to come, front = next. */
  playlist: GameId[] = [];
  settings = new Map<GameId, Record<string, unknown>>(GAMES.map((g) => [g.id, defaultSettings(g.id)]));
  global: GlobalSettings = { rating: 'mature', timerScale: 1, botSpeed: 'normal', botSkill: 'smart', rules: 'first', units: 'imperial' };
  /** Bots without the other developer tools (ALLOW_BOTS=1). */
  allowBots = false;
  get botsAllowed() {
    return this.dev || this.allowBots;
  }
  stage: 'lobby' | 'playing' | 'results' = 'lobby';
  locked = false;
  /** Host-set cap, 2..MAX_PLAYERS. */
  maxPlayers = MAX_PLAYERS;
  /** Running tally of game wins across the night. The host can turn it off. */
  trackWins = true;
  wins = new Map<string, number>();
  game: Game | null = null;
  gameSeq = 0;
  /** The game whose opening rules have had their full reading time (later intros, like Chain's next case, stay short). */
  private introSeq = -1;
  /** Games whose rules were already shown this session: playing one again skips straight in. */
  private introsSeen = new Set<GameId>();
  /** Phones that tapped "Got it" on the current intro, and which intro that was. */
  private introReady = new Set<string>();
  private introPhase = '';
  scores = new Map<string, number>();
  results: Results | null = null;
  /** Personal trivia answers. Lives only in memory and dies with the room. */
  profiles = new Map<string, Profile>();
  /** Teammate history used to rotate teams across rounds and games. */
  teamHistory = new Map<string, number>();
  /** Things already used this session (prompts, questions) so they do not repeat. */
  used = new Map<string, Set<string>>();
  scheduler: Scheduler;
  pads: Pads;
  rng: Rng;
  lastActivity = Date.now();
  private publishQueued = false;
  private grants = new Map<string, Set<string>>();
  private narrationSeq = 0;
  /** The next line is the first of a new game. */
  private helloNext = false;
  /** Developer tool: the final round being tried out on its own. Playing it again keeps it; the lobby clears it. */
  trial: Trial | null = null;
  /** Seektopia: who the host picked to hide, in turn. Only people still here count. */
  private hiders: string[] = [];
  /** Forced roles for developer testing, keyed by player id. */
  forcedRoles: Record<string, string> = {};
  forcedTeams: Record<string, number> = {};
  /** Bots in one room share an age bracket, like a real friend group. */
  private botBaseYear?: number;
  /** Bots' outfits have their own dice, so dressing them never changes how a seeded game plays out. */
  private dressRng = new Rng();
  private botTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    public code: string,
    private io: RoomIO,
    public dev = false,
    seed?: number,
  ) {
    this.rng = new Rng(seed);
    this.scheduler = new Scheduler((e) => this.crashed(e));
    this.scheduler.talking = () => this.screens.size > 0 && this.heardSeq < this.narrationSeq;
    this.pads = new Pads((id, owner) => {
      this.game?.onPadChange?.(id, owner);
      const update = { id, v: this.pads.get(id)!.v };
      if (this.canSee('screen', id)) for (const screen of this.screens) this.io.emitTo(screen, 'drawing:changed', update);
      for (const player of this.players.values()) {
        if (player.connected && player.socketId && this.canSee(player.id, id)) this.io.emitTo(player.socketId, 'drawing:changed', update);
      }
    });
  }

  // ---------- players ----------
  checkHost(t: unknown) {
    const a = Buffer.from(String(t ?? '')),
      b = Buffer.from(this.hostToken);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  /** Group profile the host signed in to: every human here is saved by name under it. Null = nothing is saved on the server. */
  groupId: string | null = null;
  private groupFails: number[] = [];

  private setGroup(id: string | null) {
    this.saveUsed();
    // Moving between groups: the other group's history is not this one's. (Guests who then open a group bring tonight's along.)
    // The sets are changed in place, because a running game holds on to them.
    if (this.groupId && id !== this.groupId) for (const set of this.used.values()) set.clear();
    this.groupId = id;
    if (id) for (const [key, list] of Object.entries(this.io.accounts?.groupUsed(id) ?? {})) {
      const tonight = [...this.used_(key)];
      const set = this.used_(key);
      set.clear();
      for (const x of [...list, ...tonight]) set.delete(x), set.add(x);
    }
    for (const p of this.players.values()) {
      if (p.bot) continue;
      const saved = id ? (this.io.accounts?.member(id, p.name) ?? null) : null;
      p.accountKey = saved?.key ?? null;
      // Their saved outfit; or, the first time, whatever they have on that this profile has unlocked.
      if (saved) p.look = saved.look?.length ? saved.look : this.io.accounts!.setLook(saved.key, p.look);
    }
  }

  addPlayer(rawName: unknown, socketId: string | null, bot = false, rawPassword?: unknown): PlayerRec {
    const name = cleanName(rawName);
    if (!name) throw new GameError('Enter a name.');
    if (this.locked) throw new GameError('This room is locked.');
    if (this.players.size >= this.maxPlayers) throw new GameError(`This room is full (${this.maxPlayers} players).`);
    if ([...this.players.values()].some((p) => p.name.toLowerCase() === name.toLowerCase()))
      throw new GameError('Someone already has that name.');
    void rawPassword; // Players no longer have passwords: the host's group profile saves everyone by name.
    const auth = !bot && this.groupId ? (this.io.accounts?.member(this.groupId, name) ?? null) : null;
    const usedAvatars = new Set([...this.players.values()].map((p) => p.avatar));
    const usedColors = new Set([...this.players.values()].map((p) => p.color));
    const avatar = this.rng.pick(AVATARS.filter((a) => !usedAvatars.has(a)));
    const p: PlayerRec = {
      id: 'p' + randomBytes(5).toString('hex'),
      token: token(),
      name,
      avatar: auth?.avatar && AVATARS.includes(auth.avatar) && !usedAvatars.has(auth.avatar) ? auth.avatar : avatar,
      color: COLORS.find((c) => !usedColors.has(c)) ?? COLORS[0],
      socketId,
      connected: !!socketId || bot,
      lastSeen: Date.now(),
      inGame: this.stage === 'lobby',
      vip: !bot && ![...this.players.values()].some((x) => x.vip && !x.bot),
      bot,
      accountKey: auth?.key ?? null,
      // Bots dress up at random, which also shows off what there is to unlock.
      look: bot ? cleanLook(this.dressRng.sample(COSMETICS, 2).map((c) => c.id)) : (auth?.look ?? []),
    };
    this.players.set(p.id, p);
    this.order.push(p.id);
    const log = this.playtest;
    log?.record('player-presence', { seat: log.seat(p.id), bot: p.bot, status: 'joined', participant: p.inGame });
    if (bot) this.profiles.set(p.id, botProfile(this.rng, (this.botBaseYear ??= 1960 + this.rng.int(40))));
    this.touch();
    this.sfx('join');
    this.publish();
    return p;
  }

  resume(id: unknown, tok: unknown, socketId: string): PlayerRec {
    const p = this.players.get(String(id));
    const a = Buffer.from(String(tok ?? ''));
    if (!p || a.length !== p.token.length || !timingSafeEqual(a, Buffer.from(p.token))) throw new GameError('That session has ended.');
    const log = this.playtest;
    if (!p.connected) log?.record('player-presence', { seat: log.seat(p.id), bot: p.bot, status: 'reconnected', participant: p.inGame });
    if (p.socketId && p.socketId !== socketId) this.io.emitTo(p.socketId, 'kicked', { reason: 'replaced' });
    p.socketId = socketId;
    p.connected = true;
    p.lastSeen = Date.now();
    this.touch();
    this.publish();
    return p;
  }

  setAvatar(p: PlayerRec, avatar: unknown) {
    if (typeof avatar !== 'string' || !AVATARS.includes(avatar)) throw new GameError('Pick one of the avatars.');
    if ([...this.players.values()].some((x) => x !== p && x.avatar === avatar)) throw new GameError('Someone already picked that one.');
    p.avatar = avatar;
    if (p.accountKey) this.io.accounts?.setAvatar(p.accountKey, avatar);
    this.publish();
  }

  setLook(p: PlayerRec, raw: unknown) {
    // Guests' achievements live on their own phone, so theirs can't be checked here; saved players' can.
    p.look = p.accountKey && this.io.accounts ? this.io.accounts.setLook(p.accountKey, raw) : cleanLook(raw);
    this.publish();
  }

  disconnect(socketId: string, keepPlayer?: string) {
    this.screens.delete(socketId);
    for (const p of this.players.values())
      if (p.socketId === socketId && p.id !== keepPlayer) {
        p.connected = false;
        p.socketId = null;
        p.lastSeen = Date.now();
        const log = this.playtest;
        log?.record('player-presence', { seat: log.seat(p.id), bot: p.bot, status: 'disconnected', participant: p.inGame });
        // Re-evaluate "everyone has answered" once the grace period lapses.
        this.scheduler.after(DISCONNECT_GRACE_MS + 50, () => this.publish());
      }
    this.touch();
    this.publish();
  }

  removePlayer(id: string, reason?: string) {
    const p = this.players.get(id);
    if (!p) return;
    const log = this.playtest;
    log?.record('player-presence', { seat: log.seat(id), bot: p.bot, status: 'left', participant: p.inGame });
    if (p.socketId) this.io.emitTo(p.socketId, 'kicked', reason ? { reason } : {});
    this.players.delete(id);
    this.order = this.order.filter((x) => x !== id);
    this.profiles.delete(id);
    this.game?.onLeave?.(id);
    if (p.vip) {
      const next = this.order.map((x) => this.players.get(x)!).find((x) => !x.bot);
      if (next) next.vip = true;
    }
    this.publish();
  }

  touch() {
    this.lastActivity = Date.now();
  }

  /** No joins, answers or host input for maxIdleMs. Open screens and idle phones don't keep a room alive. */
  isIdle(maxIdleMs: number) {
    return Date.now() - this.lastActivity > maxIdleMs;
  }

  /** Send everyone (screens included) away before the room is disposed. */
  closeAll(reason: string) {
    for (const s of this.screens) this.io.emitTo(s, 'kicked', { reason, screen: true });
    for (const p of this.players.values()) if (p.socketId && !p.bot) this.io.emitTo(p.socketId, 'kicked', { reason });
  }

  info(p: PlayerRec): PlayerInfo {
    return { id: p.id, name: p.name, avatar: p.avatar, color: p.color, connected: p.connected, score: Math.round(this.scores.get(p.id) ?? 0), inGame: p.inGame, vip: p.vip, bot: p.bot || undefined, wins: this.trackWins ? (this.wins.get(p.id) ?? 0) : undefined, account: p.accountKey ? true : undefined, look: p.look?.length ? p.look : undefined };
  }

  // ---------- game lifecycle ----------
  private participants() {
    return this.order.filter((id) => this.players.get(id)?.inGame);
  }

  private makeContext(): GameContext {
    const room = this;
    const settings = { ...this.settings.get(this.gameId)! };
    return {
      rng: this.rng,
      settings,
      global: { ...this.global },
      ids: () => room.participants(),
      activeIds: () =>
        room.participants().filter((id) => {
          const p = room.players.get(id)!;
          return p.connected || Date.now() - p.lastSeen < DISCONNECT_GRACE_MS;
        }),
      name: (id) => room.players.get(id)?.name ?? 'Someone',
      isBot: (id) => !!room.players.get(id)?.bot,
      scores: this.scores,
      addScore: (id, pts) => {
        if (!Number.isFinite(pts)) return;
        room.scores.set(id, (room.scores.get(id) ?? 0) + pts);
      },
      timer: (s, fn, label) => room.scheduler.setPhase(s * 1000 * room.global.timerScale, fn, label, false, GRACE_MS),
      fixedTimer: (s, fn, label, answers) => room.scheduler.setPhase(s * 1000, fn, label, true, answers ? GRACE_MS : 0, answers),
      clearTimer: () => room.scheduler.clearPhase(),
      introSeconds: (s) => {
        if (room.trial) return Math.min(s, 1);
        if (room.introSeq === room.gameSeq) return s;
        room.introSeq = room.gameSeq;
        const show = room.global.rules ?? 'first';
        if (show === 'never' || (show === 'first' && room.introsSeen.has(room.gameId))) return 0;
        room.introsSeen.add(room.gameId);
        return Math.round(Math.max(s, readSeconds(GAME_BY_ID[room.gameId].rules)) * room.global.timerScale);
      },
      retime: (s) => {
        room.scheduler.retimePhase(s * 1000);
        room.publish();
      },
      after: (ms, fn) => room.scheduler.after(ms, fn),
      now: () => (room.pauseAt || Date.now()) - room.pausedMs,
      update: (id) => id === undefined ? room.publish() : room.publishPlayer(id),
      narrate: (text, interrupt, cue) => room.narrate(text, interrupt, cue),
      spoken: (fn) => { room.awaited = { id: room.narrationSeq, fn }; },
      sfx: (name, to) => room.sfx(name, to),
      pads: this.pads,
      finish: (info) => room.finish(info),
      cancelGame: () => room.toLobby(),
      playtest: this.playtest,
      profiles: room.profiles,
      used: (key) => room.used_(key),
      hiders: room.hidersHere(),
      forcedRoles: room.dev ? { ...room.forcedRoles } : {},
      forcedTeams: room.dev ? { ...room.forcedTeams } : {},
      trial: room.dev && room.trial?.game === room.gameId ? room.trial.id : undefined,
      teamHistory: room.teamHistory,
    };
  }

  private hidersHere() {
    return this.hiders.filter((id) => this.players.has(id));
  }

  /** Remember what this group has been asked, so it doesn't come up again on another night. */
  private saveUsed() {
    if (!this.groupId || !this.io.accounts) return;
    // Who Knew's finished questions are keyed by tonight's player ids, so they mean nothing later.
    const kept = [...this.used].filter(([key, set]) => key !== 'whoknew-q' && set.size);
    this.io.accounts.setGroupUsed(this.groupId, Object.fromEntries(kept.map(([key, set]) => [key, [...set]])));
  }

  used_(key: string) {
    if (!this.used.has(key)) this.used.set(key, new Set());
    return this.used.get(key)!;
  }

  start() {
    const meta = GAME_BY_ID[this.gameId];
    for (const p of this.players.values()) p.inGame = true;
    const n = this.participants().length;
    if (n < meta.players[0]) throw new GameError(`${meta.title} needs at least ${meta.players[0]} players.`);
    if (n > meta.players[1]) throw new GameError(`${meta.title} allows at most ${meta.players[1]} players.`);
    this.stopGame('restarted');
    this.interrupted = null;
    this.scores = new Map(this.participants().map((id) => [id, 0]));
    this.results = null;
    this.stage = 'playing';
    this.gameSeq++;
    this.startedAt = Date.now();
    this.pausedMs = 0;
    this.pauseAt = 0;
    this.playtest = this.io.playtest?.(this.gameId, this.startedAt);
    this.loggedPhase = '';
    this.playtest?.record('start', {
      schema: 1, game: this.gameId, settings: this.settings.get(this.gameId) ?? {},
      timerScale: this.global.timerScale, rating: this.global.rating, units: this.global.units, botSkill: this.global.botSkill, botSpeed: this.global.botSpeed,
      devTools: this.dev, players: this.playtestPlayers(),
    });
    this.votes.clear();
    this.vetoes.clear();
    if (this.playlist[0] === this.gameId) this.playlist.shift();
    this.helloNext = true;
    const ctx = this.makeContext();
    this.game = MODULES[this.gameId].create(ctx);
    this.sfx('start');
    this.publish();
  }

  stopGame(reason = 'stopped') {
    this.saveUsed();
    if (this.playtest) {
      this.checkpointPlaytest('interrupted', { reason });
      this.playtest = undefined;
    }
    this.game?.dispose?.();
    this.game = null;
    this.scheduler.clearAll();
    if (this.scheduler.paused) this.scheduler.resume();
    this.pads.clearAll();
    this.grants.clear();
  }

  finish(info: FinishInfo) {
    const sorted = this.participants().map((id) => ({ id, score: Math.round(this.scores.get(id) ?? 0) })).sort((a, b) => b.score - a.score);
    let rank = 0,
      prev = Infinity;
    const standings = sorted.map((s, i) => {
      if (s.score !== prev) rank = i + 1;
      prev = s.score;
      return { ...s, rank: info.unranked ? 0 : rank };
    });
    if (this.trackWins) for (const s of standings) if (s.rank === 1 && sorted.length > 1) this.wins.set(s.id, (this.wins.get(s.id) ?? 0) + 1);
    // Every human who earned an achievement this game gets a popup: new unlocks for accounts, "earned again" for
    // ones they already have, and "sign in to save" for guests (who used to see nothing at all).
    const unlocked: UnlockedAchievement[] = [];
    for (const s of standings) {
      const p = this.players.get(s.id);
      if (!p || p.bot) continue;
      const earned: EarnedAchievement[] = [...(info.achievements?.[s.id] ?? [])];
      const winId = WIN_ACHIEVEMENT[this.gameId];
      if (winId && s.rank === 1 && standings.length >= ACHIEVEMENT_TARGETS.win_min_players && standings.some((o) => o.rank > 1)) earned.push(winId);
      if ((p.look?.length ?? 0) >= COSMETIC_SLOTS.length) earned.push('pk_dressed');
      const [first, second] = standings;
      if (s === first && first.rank === 1 && second?.rank === 2 && standings.length >= ACHIEVEMENT_TARGETS.pk_photo_room && first.score > 0 && second.score >= (first.score * ACHIEVEMENT_TARGETS.pk_photo_pct) / 100) earned.push('pk_photo');
      const ids = [...new Set(earned.map((e) => (typeof e === 'string' ? e : e.id)))].filter((id) => {
        const def = ACHIEVEMENT_BY_ID[id];
        return def && (def.game === this.gameId || def.game === 'pack');
      });
      const last = s.rank > 1 && s.rank === Math.max(...standings.map((o) => o.rank));
      if (!p.accountKey || !this.io.accounts) {
        for (const achievementId of [...ids, ...singleGameAchievements(s.rank, standings.length, last)]) unlocked.push({ playerId: s.id, achievementId, note: 'guest' });
        continue;
      }
      {
        const res = this.io.accounts.recordGame(p.accountKey, {
          gameId: this.gameId,
          rank: s.rank,
          of: standings.length,
          score: s.score,
          rows: info.stats?.[s.id] ?? [],
          earnedAchievements: earned,
          last,
        });
        for (const achievementId of res.unlocked) unlocked.push({ playerId: s.id, achievementId });
        for (const achievementId of ids) if (!res.unlocked.includes(achievementId)) unlocked.push({ playerId: s.id, achievementId, note: 'again' });
      }
    }
    this.results = { gameId: this.gameId, standings, awards: info.awards, headline: info.headline, verdict: info.verdict, stats: info.stats, recap: info.recap, ...(unlocked.length ? { unlocked } : {}) };
    if (this.playtest) {
      this.checkpointPlaytest('finish', {
        standings: standings.map(({ id, score, rank }) => ({ seat: this.playtest!.seat(id), rank, score,
          stats: (info.stats?.[id] ?? []).filter(row => typeof row.value === 'number') })),
      });
      this.playtest = undefined;
    }
    this.saveUsed();
    this.stage = 'results';
    this.scheduler.clearAll();
    if (this.startedAt && Room.onGameEnd) {
      const now = Date.now();
      const paused = this.pausedMs + (this.pauseAt ? now - this.pauseAt : 0);
      const ids = this.participants();
      const bots = ids.filter((id) => this.players.get(id)?.bot).length;
      const r1 = (x: number) => Math.round(x * 10) / 10;
      try {
        Room.onGameEnd({ at: new Date(now).toISOString(), gameId: this.gameId, players: ids.length, bots, settings: { ...(this.settings.get(this.gameId) ?? {}) }, minutes: r1((now - this.startedAt - paused) / 60000), pausedMinutes: r1(paused / 60000), expected: estMinutes(GAME_BY_ID[this.gameId], ids.length, this.settings.get(this.gameId)) });
      } catch {
        /* logging must never break a game */
      }
    }
    this.startedAt = 0;
    // The podium comes up third, second, first: the fanfare is the winner's.
    const shown = this.results;
    if (standings.filter((s) => s.rank > 0).length > 1) {
      this.sfx('drum');
      this.scheduler.after(2300, () => { if (this.stage === 'results' && this.results === shown) this.sfx('win'); });
    } else this.sfx('win');
    this.publish();
  }

  /** Developer tool: play one final round, without the game before it. */
  startTrial(trial: Trial) {
    if (this.participants().length < trial.min) throw new GameError(`${trial.name} needs at least ${trial.min} players. Add some bots.`);
    this.stopGame('trial');
    this.stage = 'lobby';
    this.gameId = trial.game;
    this.trial = trial;
    this.start();
  }

  toLobby() {
    this.trial = null;
    this.stopGame('returned-to-lobby');
    this.stage = 'lobby';
    for (const p of this.players.values()) p.inGame = true;
    // Playlist: queue up the next game that fits the people here now.
    const n = this.participants().length;
    while (this.playlist.length && !this.fits(this.playlist[0], n)) this.playlist.shift();
    if (this.playlist.length) this.gameId = this.playlist[0];
    this.publish();
  }

  // ---------- host controls ----------
  host(cmd: HostCommand, data: any) {
    if (cmd === 'spoken') {
      this.heardSeq = Math.max(this.heardSeq, Number(data?.id) || 0);
      const w = this.awaited;
      if (w && this.stage === 'playing' && Number(data?.id) === w.id) { this.awaited = undefined; w.fn(); }
      return;
    }
    this.touch();
    if (this.stage === 'playing' && ['pause', 'resume', 'advance', 'skip', 'extend'].includes(cmd)) {
      this.playtest?.record('host-control', { command: cmd });
    }
    switch (cmd) {
      case 'selectGame': {
        if (this.stage === 'playing') throw new GameError('Return to the lobby first.');
        if (!GAME_BY_ID[data?.gameId as GameId]) throw new GameError('Unknown game.');
        this.gameId = data.gameId;
        this.trial = null;
        if (this.stage === 'results') this.stage = 'lobby';
        break;
      }
      case 'setSettings':
        if (this.stage === 'playing') throw new GameError('Change settings in the lobby.');
        this.settings.set(this.gameId, sanitizeSettings(this.gameId, data, this.settings.get(this.gameId)));
        break;
      case 'setHiders': {
        if (this.stage === 'playing') throw new GameError('Change settings in the lobby.');
        const ids: unknown[] = Array.isArray(data?.ids) ? data.ids : [];
        this.hiders = [...new Set(ids)].filter((id): id is string => typeof id === 'string' && this.players.has(id));
        break;
      }
      case 'resetSettings':
        this.settings.set(this.gameId, defaultSettings(this.gameId));
        if (this.gameId === 'seektopia') this.hiders = [];
        // Sound belongs to the TV, not the game settings: a reset keeps the host's volume and mute.
        this.global = { rating: 'mature', timerScale: 1, botSpeed: 'normal', botSkill: 'smart', rules: 'first', units: 'imperial', volume: this.global.volume, muted: this.global.muted };
        break;
      case 'groupSignIn': {
        const acc = this.io.accounts;
        if (!acc) throw new GameError('Saving profiles is turned off on this server.');
        if ((this.groupFails = this.groupFails.filter((t) => Date.now() - t < 10 * 60_000)).length >= 8) throw new GameError('Too many wrong passwords. Try again in a few minutes.');
        const g = data?.create ? acc.groupCreate(data?.name, data?.password) : acc.groupSignIn(data?.password);
        if (!g) {
          this.groupFails.push(Date.now());
          throw new GameError('No group has that password. Check it, or make a new group.');
        }
        this.setGroup(g.id);
        break;
      }
      case 'groupPassword':
        if (!this.io.accounts || !this.groupId) throw new GameError('Open a group first.');
        this.io.accounts.groupSetPassword(this.groupId, data?.password);
        break;
      case 'storyHeard':
        this.io.stories?.hear(data?.host, data?.chapters);
        break;
      case 'groupSignOut':
        this.setGroup(null);
        break;
      case 'setGlobal':
        if (data?.rating === 'family' || data?.rating === 'mature' || data?.rating === 'adult') this.global.rating = data.rating;
        if ([1, 1.5, 2].includes(Number(data?.timerScale))) this.global.timerScale = Number(data.timerScale);
        if (data?.botSpeed === 'slow' || data?.botSpeed === 'normal' || data?.botSpeed === 'fast') this.global.botSpeed = data.botSpeed;
        if (data?.rules === 'always' || data?.rules === 'first' || data?.rules === 'never') this.global.rules = data.rules;
        if (data?.units === 'imperial' || data?.units === 'metric') this.global.units = data.units;
        if (data?.botSkill === 'dumb' || data?.botSkill === 'smart') this.global.botSkill = data.botSkill;
        if (typeof data?.volume === 'number' && Number.isFinite(data.volume)) this.global.volume = Math.max(0, Math.min(1, data.volume));
        if (typeof data?.muted === 'boolean') this.global.muted = data.muted;
        break;
      case 'start':
        if (this.stage === 'playing') throw new GameError('A game is already running.');
        this.start();
        return;
      case 'restart':
        this.stopGame('restarted');
        this.stage = 'lobby';
        this.start();
        return;
      case 'pause':
        if (!this.scheduler.paused) this.pauseAt = Date.now();
        this.scheduler.pause();
        break;
      case 'resume':
        if (this.pauseAt) this.pausedMs += Date.now() - this.pauseAt;
        this.pauseAt = 0;
        this.scheduler.resume();
        break;
      case 'advance':
        if (this.stage !== 'playing' || this.scheduler.paused) break;
        if (!this.scheduler.firePhase()) this.game?.advance?.();
        break;
      case 'skip':
        if (this.stage !== 'playing' || this.scheduler.paused) break;
        if (this.game?.skip) this.game.skip();
        else if (!this.scheduler.firePhase()) this.game?.advance?.();
        break;
      case 'setPace': {
        if (this.stage === 'playing') throw new GameError('Change settings in the lobby.');
        const pace = data?.pace;
        if (pace !== 'fast' && pace !== 'normal' && pace !== 'slow') throw new GameError('Unknown pace.');
        // Every game, so the preset carries over when the next game is picked.
        for (const g of GAMES) this.settings.set(g.id, applyPace(g.id, pace, this.settings.get(g.id)));
        break;
      }
      case 'pickNext': {
        if (this.stage === 'playing') throw new GameError('Return to the lobby first.');
        const how = data?.how === 'weighted' || data?.how === 'random' ? data.how : 'top';
        const id = this.pickNext(how);
        if (!id) throw new GameError(how === 'random' ? 'No game fits this many players.' : 'No votes yet for a game that fits this many players.');
        this.gameId = id;
        if (this.stage === 'results') this.stage = 'lobby';
        break;
      }
      case 'playlist': {
        if (this.stage === 'playing') throw new GameError('Return to the lobby first.');
        if (!data?.on) {
          this.playlist = [];
          break;
        }
        const n = this.participants().length;
        const ids = GAMES.filter((g) => !g.hidden).map((g) => g.id).filter((id) => this.fits(id, n));
        if (!ids.length) throw new GameError('No game fits this many players.');
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
        this.playlist = ids;
        this.gameId = ids[0];
        if (this.stage === 'results') this.stage = 'lobby';
        break;
      }
      case 'skipNarration': {
        this.heardSeq = this.narrationSeq + this.screens.size;
        for (const s of this.screens) this.io.emitTo(s, 'narrate', { id: ++this.narrationSeq, game: this.gameId, text: '', skip: true });
        // An intro is only the narrator talking, so cutting the talk also moves on.
        const ph = (this.game as { phase?: string } | null)?.phase;
        if (this.stage === 'playing' && !this.scheduler.paused && ph === 'intro') this.scheduler.firePhase();
        break;
      }
      case 'extend': {
        // Answering timers only: fixed ones (reveals, intros, scoreboards) are paced to the narration.
        if (this.stage !== 'playing' || this.scheduler.paused || this.scheduler.phase?.fixed) break;
        const seconds = Math.min(60, Math.max(5, Number(data?.seconds) || 15));
        if (this.scheduler.phase) this.scheduler.extendPhase(seconds * 1000);
        else this.game?.extendTime?.(seconds);
        break;
      }
      case 'kick':
        if (typeof data?.id === 'string') this.removePlayer(data.id);
        break;
      case 'lobby':
        this.toLobby();
        return;
      case 'lock':
        this.locked = !!data?.locked;
        break;
      case 'setRoom': {
        const m = Number(data?.maxPlayers);
        if (Number.isFinite(m)) this.maxPlayers = Math.max(2, Math.min(MAX_PLAYERS, Math.round(m)));
        if (typeof data?.trackWins === 'boolean') this.trackWins = data.trackWins;
        if (data?.resetWins) this.wins.clear();
        break;
      }
      case 'vip': {
        const p = this.players.get(String(data?.id));
        if (p && !p.bot) for (const x of this.players.values()) x.vip = x === p;
        break;
      }
      default:
        throw new GameError('Unknown command.');
    }
    this.publish();
  }

  /** Commands a VIP phone may use (no kicking, no settings while hidden roles exist). */
  static VIP_COMMANDS = new Set<HostCommand>(['selectGame', 'setSettings', 'setHiders', 'start', 'pause', 'resume', 'advance', 'skipNarration', 'lobby', 'restart', 'pickNext', 'playlist', 'setPace', 'extend']);

  action(p: PlayerRec, type: string, data: any) {
    this.touch();
    p.lastSeen = Date.now();
    // Lobby game-pick votes carry a gameId; in-game votes (Botched, Plot Hand, Zoning...) must reach the game.
    if ((type === 'vote' || type === 'veto') && data && typeof data === 'object' && 'gameId' in data) {
      const map = type === 'vote' ? this.votes : this.vetoes;
      const id = data?.gameId as GameId | null;
      if (id == null || map.get(p.id) === id) map.delete(p.id); // tap again to take it back
      else if (GAME_BY_ID[id]) {
        map.set(p.id, id);
        // A vote and a veto on the same game cancel out, so picking one clears the other.
        const other = type === 'vote' ? this.vetoes : this.votes;
        if (other.get(p.id) === id) other.delete(p.id);
      } else throw new GameError('Unknown game.');
      this.publish();
      return;
    }
    if (type === 'avatar') return this.setAvatar(p, data?.avatar);
    if (type === 'look') return this.setLook(p, data?.look);
    if (type === 'intro:ready') return this.readyIntro(p);
    if (type === 'profile') {
      this.profiles.set(p.id, cleanProfile(data, this.profiles.get(p.id)));
      this.publish();
      return;
    }
    if (this.stage !== 'playing' || !this.game) throw new GameError('No game is running.');
    const playtest = this.playtest;
    playtest?.action(type);
    try {
      if (!p.inGame) throw new GameError("You'll join the next game.");
      if (this.scheduler.paused) throw new GameError('The game is paused.');
      if (type === 'pad:stroke') {
        const strokeId = typeof data?.strokeId === 'string' && /^[\w-]{1,60}$/.test(data.strokeId) ? data.strokeId : undefined;
        return this.pads.saveStroke(p.id, data?.pad, data?.stroke, strokeId);
      }
      if (type === 'pad:undo') return void this.pads.undo(p.id, data?.pad);
      if (type === 'pad:clear') return void this.pads.clear(p.id, data?.pad);
      if (this.game.action(p.id, type, data) === 'private') this.publishPlayer(p.id);
      else this.publish();
    } catch (error) {
      playtest?.reject();
      if (!p.bot && error instanceof GameError) {
        // Which taps were turned away, and how long after the screen had moved on. The message is left out: it can quote what was typed.
        playtest?.refused(type, { phase: (this.game as { phase?: string }).phase, afterChangeMs: Date.now() - this.phaseAt });
      }
      throw error;
    }
  }

  // ---------- output ----------
  /** Whoever wants to know when the last line has been read out. */
  awaited?: { id: number; fn: () => void };
  /** The newest line a TV has said it finished. */
  private heardSeq = 0;
  narrate(text: string, interrupt = false, cue?: NarrationCue) {
    const ev = { id: ++this.narrationSeq, game: this.gameId, text, interrupt, cue, hello: this.helloNext || undefined };
    this.helloNext = false;
    if (!this.screens.size) this.heardSeq = this.narrationSeq;
    for (const s of this.screens) this.io.emitTo(s, 'narrate', ev);
  }

  sfx(name: SfxName, to?: string) {
    if (to) {
      const p = this.players.get(to);
      if (p?.socketId) this.io.emitTo(p.socketId, 'sfx', { name });
      return;
    }
    for (const s of this.screens) this.io.emitTo(s, 'sfx', { name });
  }

  publish() {
    if (this.publishQueued) return;
    this.publishQueued = true;
    setImmediate(() => {
      this.publishQueued = false;
      try { this.flush(); } catch (e) { this.crashed(e); }
    });
  }

  private grantFrom(key: string, view: unknown) {
    const set = this.grants.get(key) ?? new Set<string>();
    const walk = (v: unknown, depth: number) => {
      if (depth > 12 || v == null) return;
      if (typeof v === 'string') {
        if (v.startsWith('dw_')) set.add(v);
      } else if (Array.isArray(v)) for (const x of v) walk(x, depth + 1);
      else if (typeof v === 'object') for (const x of Object.values(v as object)) walk(x, depth + 1);
    };
    walk(view, 0);
    this.grants.set(key, set);
  }

  canSee(key: string, drawingId: string) {
    return this.grants.get(key)?.has(drawingId) ?? false;
  }

  fits(id: GameId, n: number) {
    const g = GAME_BY_ID[id];
    return !!g && n >= g.players[0] && n <= g.players[1];
  }

  /** Count votes/vetoes from players still in the room. */
  tally() {
    const votes: Partial<Record<GameId, number>> = {},
      vetoes: Partial<Record<GameId, number>> = {};
    for (const [pid, id] of this.votes) if (this.players.has(pid)) votes[id] = (votes[id] ?? 0) + 1;
    for (const [pid, id] of this.vetoes) if (this.players.has(pid)) vetoes[id] = (vetoes[id] ?? 0) + 1;
    return { votes, vetoes };
  }

  /**
   * top: most votes (ties broken at random). weighted: random, odds proportional to votes.
   * random: any game. Vetoed games and games that don't fit the head count are never picked.
   */
  pickNext(how: 'top' | 'weighted' | 'random'): GameId | null {
    const n = this.participants().length;
    const { votes, vetoes } = this.tally();
    const ok = GAMES.filter((g) => !g.hidden || votes[g.id]).map((g) => g.id).filter((id) => this.fits(id, n) && !vetoes[id]);
    const rnd = <T,>(a: T[]) => (a.length ? a[Math.floor(Math.random() * a.length)] : null);
    if (how === 'random') return rnd(ok.filter((id) => id !== this.gameId)) ?? rnd(ok);
    const voted = ok.filter((id) => (votes[id] ?? 0) > 0);
    if (!voted.length) return null;
    if (how === 'top') {
      const best = Math.max(...voted.map((id) => votes[id]!));
      return rnd(voted.filter((id) => votes[id] === best));
    }
    let r = Math.random() * voted.reduce((s, id) => s + votes[id]!, 0);
    for (const id of voted) if ((r -= votes[id]!) < 0) return id;
    return voted[voted.length - 1];
  }

  snapshot(forPlayer: PlayerRec | null): Snapshot {
    let view: unknown = null;
    if (this.stage === 'playing' && this.game) {
      try {
        view = forPlayer ? (forPlayer.inGame ? this.game.playerView(forPlayer.id) : { phase: 'waiting' }) : this.game.screenView();
      } catch (e) {
        const text = `view: ${(e as Error)?.message ?? e} ${((e as Error)?.stack ?? '').split('\n')[1]?.trim() ?? ''}`;
        // It is asked for again with every update, so once is enough.
        if (!this.troubles.at(-1)?.endsWith(text)) console.error(`[room ${this.code}] view error`, e), this.trouble(text);
        view = { phase: 'error' };
      }
      this.grantFrom(forPlayer ? forPlayer.id : 'screen', view);
    }
    return {
      code: this.code,
      role: forPlayer ? 'player' : 'screen',
      serverNow: Date.now(),
      you: forPlayer ? this.info(forPlayer) : null,
      players: this.order.map((id) => this.info(this.players.get(id)!)),
      stage: this.stage,
      gameId: this.gameId,
      settings: this.gameId === 'seektopia' && this.hidersHere().length ? { ...this.settings.get(this.gameId)!, hiderPicks: this.hidersHere().length } : this.settings.get(this.gameId)!,
      hiders: this.gameId === 'seektopia' ? this.hidersHere() : undefined,
      global: this.global,
      paused: this.scheduler.paused,
      locked: this.locked,
      maxPlayers: this.maxPlayers,
      trackWins: this.trackWins,
      timer: this.stage === 'playing' ? this.scheduler.phaseView() : null,
      view,
      // Each phone sees only its own stat rows; the TV sees none.
      results: this.results && { ...this.results, stats: undefined, myStats: forPlayer ? this.results.stats?.[forPlayer.id] : undefined },
      canHost: forPlayer ? forPlayer.vip : true,
      profileComplete: forPlayer ? this.profiles.has(forPlayer.id) : undefined,
      interrupted: this.interrupted,
      dev: this.dev,
      botsAllowed: this.botsAllowed,
      introReady: this.introView(forPlayer),
      stories: forPlayer ? undefined : this.io.stories?.view(),
      gameSeq: this.gameSeq,
      pick: {
        ...this.tally(),
        myVote: forPlayer ? (this.votes.get(forPlayer.id) ?? null) : null,
        myVeto: forPlayer ? (this.vetoes.get(forPlayer.id) ?? null) : null,
        playlist: this.playlist,
      },
      account: forPlayer?.accountKey ? (this.io.accounts?.view(forPlayer.accountKey) ?? null) : null,
      // The TV sees which group is saving; phones just see their own profile above.
      group: forPlayer ? undefined : { available: !!this.io.accounts, name: this.io.accounts?.groupName(this.groupId) ?? null },
    };
  }

  /** The intro phase the room is on, or null. Keyed by game and phase count, so a restart or Chain's next case starts fresh. */
  private introNow(): string | null {
    const g = this.game as (Game & { phase?: string; phaseSeq?: number }) | null;
    if (this.stage !== 'playing' || !g || g.phase !== 'intro') return null;
    return `${this.gameSeq}:${g.phaseSeq ?? 0}`;
  }

  /** Humans who need to tap "Got it" before the rules screen moves on early. */
  private introNeed() {
    return this.participants().filter((id) => {
      const q = this.players.get(id)!;
      return !q.bot && q.inGame && q.connected;
    });
  }

  private readyIntro(p: PlayerRec) {
    const seq = this.introNow();
    if (seq === null || !p.inGame || this.scheduler.paused) return;
    if (seq !== this.introPhase) (this.introPhase = seq), this.introReady.clear();
    this.introReady.add(p.id);
    const need = this.introNeed();
    if (need.length && need.every((id) => this.introReady.has(id))) this.scheduler.firePhase();
    this.publish();
  }

  private introView(forPlayer: PlayerRec | null) {
    const seq = this.introNow();
    if (seq === null) return undefined;
    const ready = seq === this.introPhase ? this.introReady : new Set<string>();
    const need = this.introNeed();
    return { count: need.filter((id) => ready.has(id)).length, need: need.length, mine: !!forPlayer && ready.has(forPlayer.id) };
  }

  private phaseAt = 0;
  private seenPhase = '';
  private flush() {
    const current = this.game as (Game & { phase?: string; phaseSeq?: number }) | null;
    const step = `${this.gameSeq}/${current?.phaseSeq}`;
    if (step !== this.seenPhase) (this.seenPhase = step), (this.phaseAt = Date.now());
    if (this.playtest && current) {
      const phase = `${current.phase ?? ''}/${current.phaseSeq ?? ''}`;
      if (phase !== this.loggedPhase) {
        this.checkpointPlaytest('phase');
        this.loggedPhase = phase;
      }
    }
    for (const s of this.screens) this.io.emitTo(s, 'snapshot', this.snapshot(null));
    for (const p of this.players.values()) {
      if (p.socketId && p.connected) this.io.emitTo(p.socketId, 'snapshot', this.snapshot(p));
      else if (p.bot && this.stage === 'playing') this.snapshot(p); // keep drawing grants current for bots
    }
    if (this.botsAllowed) this.scheduleBots();
  }

  /** A screen hit an error: kept in the playtest log, and shown in the server window. */
  problem(what: { on: string; kind: string; detail: string; device: string }) {
    console.warn(`[${this.code}] ${what.on}: ${what.kind}: ${what.detail}`);
    this.playtest?.record('screen-problem', { ...what, phase: (this.game as { phase?: string } | null)?.phase });
  }
  /** The last things that went wrong, for the Fix it panel's report. */
  private troubles: string[] = [];
  private trouble(detail: string) {
    const g = this.game as { phase?: string } | null;
    this.troubles = [...this.troubles, `${new Date().toISOString()} ${this.gameId} ${g?.phase ?? ''}: ${detail}`].slice(-20);
    this.playtest?.record('server-problem', { phase: g?.phase, detail });
  }
  /**
   * A step of the game threw an error, which usually means the clock that would have moved it on is gone. Give it a moment, then push it to the
   * next step; if even that goes nowhere, stop the game where it stands and keep the scores.
   */
  private crashed(e: unknown) {
    console.error(`[room ${this.code}]`, e);
    const err = e as Error, game = this.game as (Game & { phaseSeq?: number }) | null, seq = game?.phaseSeq;
    this.trouble(`${err?.message ?? e} | ${(err?.stack ?? '').split('\n').slice(1, 4).map((x) => x.trim()).join(' | ')}`.slice(0, 600));
    if (this.stage !== 'playing' || !game) return;
    const stuck = () => this.stage === 'playing' && this.game === game && game.phaseSeq === seq && !this.scheduler.phase && !this.scheduler.paused;
    setTimeout(() => {
      if (!stuck()) return;
      for (const way of [() => (game.skip ? game.skip() : game.advance?.()), () => game.carryOn?.()]) if (stuck()) try { way(); } catch (again) { console.error(`[room ${this.code}] could not move on`, again); }
      this.publish();
      setTimeout(() => {
        if (!stuck()) return;
        this.narrate('That one broke. Here’s how it stood.', true);
        this.finish({ headline: 'That game broke, so it ends here', awards: [], unranked: true });
      }, 1500).unref();
    }, 1500).unref();
  }
  fixScreens(what: string) {
    this.playtest?.record('fix-used', { what, phase: (this.game as { phase?: string } | null)?.phase });
    for (const s of this.screens) this.io.emitTo(s, 'fix', { what });
  }
  /** What the server knows about this room, without names or answers. */
  diagnose() {
    const g = this.game as (Game & { phase?: string; phaseSeq?: number }) | null, t = this.scheduler.phaseView();
    return {
      stage: this.stage, game: this.gameId, phase: g?.phase, phaseSeq: g?.phaseSeq, settings: this.settings.get(this.gameId), paused: this.scheduler.paused,
      timer: t && { secondsLeft: Math.round((t.endsAt - Date.now()) / 1000), label: t.label }, screens: this.screens.size,
      players: [...this.players.values()].map((p, i) => ({ seat: i + 1, bot: p.bot, inGame: p.inGame, connected: p.connected, quietSeconds: Math.round((Date.now() - p.lastSeen) / 1000) })), troubles: this.troubles,
    };
  }
  private late = { seq: -1, given: 0 };
  /** The TV has lost `seconds` of this playback so far: end it that much later, 40 s at most. */
  screenLate(seconds: number) {
    if (this.stage !== 'playing' || !this.game?.waitsForScreen?.() || !Number.isFinite(seconds)) return;
    const seq = (this.game as unknown as { phaseSeq: number }).phaseSeq + this.gameSeq * 1e6;
    if (this.late.seq !== seq) this.late = { seq, given: 0 };
    const more = Math.min(40, seconds) - this.late.given;
    if (more <= 0) return;
    this.late.given += more;
    this.scheduler.extendPhase(more * 1000);
    this.playtest?.record('screen-late', { seconds: Math.round(this.late.given * 10) / 10 });
    this.publish();
  }

  private playtestPlayers() {
    return this.participants().map(id => ({ seat: this.playtest!.seat(id), bot: !!this.players.get(id)?.bot,
      connected: !!this.players.get(id)?.connected, score: this.scores.get(id) ?? 0 }));
  }

  checkpointPlaytest(event = 'checkpoint', data?: Record<string, unknown>) {
    if (!this.playtest) return;
    const now = Date.now();
    const pausedMs = this.pausedMs + (this.pauseAt ? now - this.pauseAt : 0);
    const current = this.game as (Game & { phase?: string; phaseSeq?: number }) | null;
    const timer = this.scheduler.phaseView();
    this.playtest.checkpoint(event, {
      ...data, phase: current?.phase, phaseSequence: current?.phaseSeq, players: this.playtestPlayers(),
      elapsedSeconds: (now - this.startedAt - pausedMs) / 1000, pausedSeconds: pausedMs / 1000,
      scheduledSecondsLeft: timer ? Math.max(0, (timer.endsAt - now) / 1000) : undefined,
    });
  }

  private publishPlayer(id: string) {
    const p = this.players.get(id);
    if (p?.socketId && p.connected) this.io.emitTo(p.socketId, 'snapshot', this.snapshot(p));
  }

  // ---------- developer bots ----------
  autoplayAll = false;
  private scheduleBots() {
    if (this.stage !== 'playing' || !this.game?.botAct || this.scheduler.paused) return;
    for (const p of this.players.values()) {
      if (!p.inGame || !(p.bot || this.autoplayAll)) continue;
      if (this.botTimers.has(p.id)) continue;
      // Milliseconds between a bot's moves: [minimum, random extra].
      const [base, spread] = { fast: [150, 600], normal: [900, 1800], slow: [2200, 3500] }[this.global.botSpeed ?? 'normal'];
      const delay = base + this.rng.int(spread);
      this.botTimers.set(
        p.id,
        setTimeout(() => {
          this.botTimers.delete(p.id);
          if (this.stage !== 'playing' || !this.game || this.scheduler.paused) return;
          try {
            this.playtest?.botDecision();
            this.game.botAct?.(p.id);
          } catch (e) {
            if (!(e instanceof GameError)) console.error('[bot]', e);
          }
          this.publish();
        }, delay),
      );
    }
  }

  // ---------- saving across a server restart ----------
  /** Everything needed to bring the room back after a restart. A game in progress is not saved: the room comes back in the lobby with its players, scores and answers.
   *  This is the one place answers may be written with who gave them (owner's rule), and only to survive a crash: the file is deleted as soon as it is read back. */
  save() {
    return {
      v: 1,
      code: this.code,
      hostToken: this.hostToken,
      players: [...this.players.values()].map((p) => ({ ...p, socketId: null, connected: p.bot })),
      order: this.order,
      gameId: this.gameId,
      settings: [...this.settings],
      global: this.global,
      stage: this.stage === 'playing' ? 'lobby' : this.stage,
      locked: this.locked,
      maxPlayers: this.maxPlayers,
      trackWins: this.trackWins,
      wins: [...this.wins],
      gameSeq: this.gameSeq,
      scores: [...this.scores],
      results: this.stage === 'results' ? this.results : null,
      profiles: [...this.profiles],
      teamHistory: [...this.teamHistory],
      used: [...this.used].map(([k, v]) => [k, [...v]] as const),
      lastActivity: this.lastActivity,
      botBaseYear: this.botBaseYear,
      interrupted: this.stage === 'playing' ? GAME_BY_ID[this.gameId].title : null,
      groupId: this.groupId,
    };
  }

  static restore(d: ReturnType<Room['save']>, io: RoomIO, dev: boolean, seed?: number): Room {
    const r = new Room(d.code, io, dev, seed);
    r.hostToken = d.hostToken;
    for (const p of d.players) r.players.set(p.id, { ...p, lastSeen: Date.now() });
    r.order = d.order.filter((id) => r.players.has(id));
    r.gameId = d.gameId;
    for (const [k, v] of d.settings) if (GAME_BY_ID[k]) r.settings.set(k, sanitizeSettings(k, v));
    r.global = { ...d.global, botSpeed: d.global?.botSpeed ?? 'normal', botSkill: d.global?.botSkill === 'dumb' ? 'dumb' : 'smart' };
    r.stage = d.stage as Room['stage'];
    r.locked = d.locked;
    r.maxPlayers = d.maxPlayers ?? MAX_PLAYERS;
    r.trackWins = d.trackWins !== false;
    r.wins = new Map(d.wins ?? []);
    r.gameSeq = d.gameSeq;
    r.scores = new Map(d.scores);
    r.results = d.results;
    r.profiles = new Map(d.profiles);
    r.teamHistory = new Map(d.teamHistory);
    r.used = new Map(d.used.map(([k, v]) => [k, new Set(v)]));
    r.groupId = d.groupId && io.accounts?.groupName(d.groupId) ? d.groupId : null;
    r.lastActivity = d.lastActivity;
    r.botBaseYear = d.botBaseYear;
    r.interrupted = d.interrupted;
    return r;
  }

  /** Set when a restart cut a game short, so the lobby can say so. Cleared when the next game starts. */
  interrupted: string | null = null;

  dispose(reason = 'room-closed') {
    this.stopGame(reason);
    for (const t of this.botTimers.values()) clearTimeout(t);
    this.profiles.clear();
  }
}

/** Reading time for a rules list: about 2.5 words a second plus a few seconds to look up, capped so nobody waits forever. */
export function readSeconds(rules: readonly string[] | undefined) {
  const words = (rules ?? []).join(' ').split(/\s+/).filter(Boolean).length;
  return Math.min(45, Math.round(words / 2.5 + 6));
}
