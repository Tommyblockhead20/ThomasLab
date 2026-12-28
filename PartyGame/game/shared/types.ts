// Wire protocol shared by the server and both client roles (presentation screen and phone).

export type GameId =
  | 'factory'
  | 'whoknew'
  | 'barelydrawn'
  | 'chain'
  | 'sketchyalibi'
  | 'silentwitness'
  | 'plothand'
  | 'zoning'
  | 'botched'
  | 'kingskill'
  | 'seektopia'
  | 'sayless'
  | 'mordred';

export type Role = 'screen' | 'player';

export interface PlayerInfo {
  id: string;
  name: string;
  avatar: string;
  color: string;
  connected: boolean;
  score: number;
  /** false while waiting to join the next game (joined mid-game). */
  inGame: boolean;
  vip: boolean;
  bot?: boolean;
  /** Games won tonight; present only while the host's win tracker is on. */
  wins?: number;
  /** True when signed into a password-protected account that saves stats and achievements. */
  account?: boolean;
  /** Cosmetics their character is wearing (ids from cosmetics.ts). */
  look?: string[];
}

/** Content rating: family = clean only, mature = mixed (18+ alongside clean, the default), adult = 18+ only where a game has it. */
export type Rating = 'family' | 'mature' | 'adult';
/** May this room see 18+ content? */
export const adultOk = (r: string | undefined): boolean => r !== 'family';
/** Should this room see only 18+ content where a game has enough of it? */
export const adultOnly = (r: string | undefined): boolean => r === 'adult';

export interface GlobalSettings {
  rating: Rating;
  /** Multiplies every timed phase. 1 = normal, 1.5 / 2 = extended timers for accessibility. */
  timerScale: number;
  /** How quickly developer bots act: fast is the old pace, normal and slow are easier to follow. */
  botSpeed: 'slow' | 'normal' | 'fast';
  /** How well bots play: easy mostly guesses, smart mostly plays well. */
  botSkill?: 'dumb' | 'smart';
  /** When a game's opening rules are shown: every time, only its first time tonight (default), or never. */
  rules?: 'always' | 'first' | 'never';
  /** What distances, heights, weights and temperatures are shown in. Imperial unless chosen otherwise. */
  units?: 'imperial' | 'metric';
  /** The host's sound level, which every phone follows (0..1). */
  volume?: number;
  /** The host's mute switch; mutes phones too. */
  muted?: boolean;
}

export interface TimerView {
  endsAt: number;
  total: number;
  /** Set while the game is paused. */
  remaining: number | null;
  label?: string;
  /** Paced to the show (reveals, intros) rather than to players answering: the host can't add time. */
  fixed?: boolean;
}

export interface Award {
  title: string;
  playerId: string | null;
  detail: string;
  icon?: string;
}

export interface Results {
  gameId: GameId;
  /** Unranked games use rank 0 and still include personal stats. */
  standings: { id: string; score: number; rank: number }[];
  awards: Award[];
  headline: string;
  /** Optional team verdict for team games, shown above the standings. */
  verdict?: string;
  /** Server-side only: every player's rows. Stripped from snapshots. */
  stats?: Record<string, StatRow[]>;
  /** This phone's own stat rows. */
  myStats?: StatRow[];
  /** A list the TV scrolls through after the awards (Who Knew?: everyone's answers). */
  recap?: ResultsRecap;
  /** Achievements newly unlocked by signed-in players in this match. */
  unlocked?: UnlockedAchievement[];
}

export interface UnlockedAchievement {
  playerId: string;
  achievementId: string;
  /** Unset: newly unlocked and saved. 'again': the account already had it. 'guest': earned, but not saved (no account). */
  note?: 'again' | 'guest';
}

export interface AccountAchievementEntry {
  at: number;
  /** Best qualifying value recorded when unlocking (preserved for future rebalancing). */
  value?: number;
  /** Threshold active when unlocked. */
  target?: number;
}

export interface AccountGameSummary {
  played: number;
  wins: number;
  bestScore: number;
  bestStat?: { label: string; value: number; lower?: boolean };
}

export interface AccountHistoryItem {
  at: number;
  game: GameId;
  rank: number;
  of: number;
  score: number;
  rows: StatRow[];
}

export interface AccountView {
  name: string;
  gamesPlayed: number;
  wins: number;
  achievements: Record<string, AccountAchievementEntry>;
  perGame: Partial<Record<GameId, AccountGameSummary>>;
  history: AccountHistoryItem[];
}
export interface ResultsRecap {
  title: string;
  rows: { label: string; answers: { id: string; text: string }[] }[];
}
/** One line of a player's end-of-game stats card. */
export interface StatRow {
  label: string;
  value: string | number;
  /** Higher is better (default) or lower; used for the personal best. */
  lower?: boolean;
}

export interface Snapshot {
  code: string;
  role: Role;
  serverNow: number;
  you: PlayerInfo | null;
  players: PlayerInfo[];
  stage: 'lobby' | 'playing' | 'results';
  gameId: GameId;
  settings: Record<string, unknown>;
  /** Seektopia: who the host picked to hide, in turn. Empty: go by the settings. */
  hiders?: string[];
  global: GlobalSettings;
  paused: boolean;
  locked: boolean;
  maxPlayers: number;
  trackWins: boolean;
  timer: TimerView | null;
  /** Game-specific view. Screens receive only public information. */
  view: any;
  results: Results | null;
  /** Can this client use host controls (presentation screen or VIP phone)? */
  canHost: boolean;
  profileComplete?: boolean;
  /** Name of a game a server restart cut short (shown once in the lobby). */
  interrupted?: string | null;
  dev: boolean;
  /** The TV only: how many chapters of each host's story have been heard. */
  stories?: Record<string, number>;
  /** The host may add bots (developer tools, or ALLOW_BOTS=1 on the server). */
  botsAllowed?: boolean;
  /** During a game's rules screen: how many people tapped "Got it" (it moves on once everyone has). */
  introReady?: { count: number; need: number; mine: boolean };
  /** Incremented every time a game starts so clients can reset local state. */
  gameSeq: number;
  /** Lobby votes for what to play next. Counts only; who voted for what stays private. */
  pick: PickState;
  /** This phone's signed-in account stats & achievements, or null when playing as a guest. */
  account?: AccountView | null;
  /** TV only: can the host open a group profile here, and which one is open. */
  group?: { available: boolean; name: string | null };
}

export interface PickState {
  votes: Partial<Record<GameId, number>>;
  vetoes: Partial<Record<GameId, number>>;
  /** This phone's own vote/veto (null on the TV). */
  myVote: GameId | null;
  myVeto: GameId | null;
  /** Games still to come in "play every game once", in order. Empty when off. */
  playlist: GameId[];
}

export interface Reply<T = Record<string, unknown>> {
  ok: boolean;
  error?: string;
  data?: T;
}

/** Moments the hosts have something to say about (their lines are in src/narrators.ts). */
export type NarrationCue =
  | 'start' | 'build' | 'search' | 'talk' | 'vote' | 'tie' | 'last' | 'over'
  | 'good' | 'nobody' | 'win' | 'lose' | 'caught' | 'escaped'
  // King of the Skill: its host loses his crown to the first player, others fall later, and the jackpot tempts.
  | 'usurped' | 'fall' | 'greed';

export interface NarrationEvent {
  id: number;
  /** Whose host is talking. A game's first line gets to the TV before its first screen does. */
  game: GameId;
  text: string;
  /** Interrupt anything currently being read. */
  interrupt?: boolean;
  /** The first line of a game: the narrator says who they are if they haven't yet. */
  hello?: boolean;
  /** What just happened, so the host can add a word of their own afterwards. */
  cue?: NarrationCue;
  /** Host or VIP asked the TV to stop talking now. */
  skip?: boolean;
}

export type SfxName =
  | 'join'
  | 'start'
  | 'tick'
  | 'submit'
  | 'reveal'
  | 'correct'
  | 'wrong'
  | 'drum'
  | 'win'
  | 'lose'
  | 'whoosh'
  | 'coin'
  | 'build'
  | 'crash'
  | 'buzz'
  | 'pop'
  | 'sting'
  | 'select'
  | 'open'
  | 'tock'
  | 'timeup'
  | 'cheer'
  | 'swoosh'
  | 'blip';

export type HostCommand =
  | 'skipNarration'
  /** The TV has finished reading a line out: `id` is the narration it was. */
  | 'spoken'
  | 'storyHeard'
  | 'pickNext'
  | 'playlist'
  | 'setPace'
  | 'selectGame'
  | 'setSettings'
  | 'setHiders'
  | 'resetSettings'
  | 'setGlobal'
  | 'groupSignIn'
  | 'groupSignOut'
  | 'groupPassword'
  | 'start'
  | 'pause'
  | 'resume'
  | 'advance'
  | 'extend'
  | 'skip'
  | 'kick'
  | 'lobby'
  | 'restart'
  | 'lock'
  | 'setRoom'
  | 'vip';
