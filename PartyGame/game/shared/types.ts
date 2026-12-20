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
  | 'seektopia';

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
}

export interface GlobalSettings {
  rating: 'family' | 'mature';
  /** Multiplies every timed phase. 1 = normal, 1.5 / 2 = extended timers for accessibility. */
  timerScale: number;
  /** How quickly developer bots act: fast is the old pace, normal and slow are easier to follow. */
  botSpeed: 'slow' | 'normal' | 'fast';
  /** How well bots play: easy mostly guesses, smart mostly plays well. */
  botSkill?: 'dumb' | 'smart';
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
  /** The host may add bots (developer tools, or ALLOW_BOTS=1 on the server). */
  botsAllowed?: boolean;
  /** Incremented every time a game starts so clients can reset local state. */
  gameSeq: number;
  /** Lobby votes for what to play next. Counts only; who voted for what stays private. */
  pick: PickState;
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

export interface NarrationEvent {
  id: number;
  text: string;
  /** Interrupt anything currently being read. */
  interrupt?: boolean;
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
  | 'pickNext'
  | 'playlist'
  | 'setPace'
  | 'selectGame'
  | 'setSettings'
  | 'resetSettings'
  | 'setGlobal'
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
