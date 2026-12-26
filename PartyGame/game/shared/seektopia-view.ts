import type { Atlas, Link, Mode, Route, Town } from './seektopia-atlas';
import type { Card, CurseEffect } from './seektopia-cards';
import type { Clue, Question, RhymeOffer } from './seektopia-clues';
import type { TourSpot } from './seektopia-tour';

export type Phase = 'intro' | 'planning' | 'hiding' | 'regional' | 'local' | 'reveal';
export type Channel = 'move' | 'question' | 'investigate';
export type Decision =
  | { kind: 'travel'; to: number; mode: Mode }
  | { kind: 'stop'; at?: number }
  | { kind: 'ask'; id: string }
  | { kind: 'objective' }
  | { kind: 'repair'; mode: Mode }
  | { kind: 'cancel' }
  | { kind: 'enter' }
  | { kind: 'leave' };
/** Seconds before a vote nobody has argued with goes ahead without a majority. */
export const UNOPPOSED = 15;
export interface Proposal { key: string; decision: Decision; label: string; voters: string[]; started: number; waiting?: boolean;
  /** Nobody has suggested anything else: it goes ahead at this time without a majority. */
  passAt?: number }
/** origin: the site index it was asked from; town: the atlas cell of the town it was asked in (null on the open map). */
export interface RecordClue extends Clue { id: number; questionId: string; question: string; at: string; origin: number; town: number | null; reference?: string;
  /** The question was asked outside the hiding town. */
  rejected?: boolean;
  /** Where the seekers stood when a distance survey finished. */
  later?: number }
export interface PublicCurse {
  name: string; text: string; expires: number; targets: number[]; completed: number[]; bridge: Link | null; fog?: 'names' | 'landmarks';
  repairMode?: Mode; canRepair?: boolean;
}
export type Exclusion = 'suspected' | 'confirmed';
export interface Annotation { id: number; kind: 'pin' | 'exclude' | 'radius' | 'line'; at: number; to?: number; radius?: number; by: string; exclusion?: Exclusion }
export interface RoundResult {
  hider: string; settlement: string; spot: string; hiding: number; regional: number; local: number; total: number; bonus: Card[];
  score: number; found: boolean; spotId: number;
  /** Every step of the hider's secret journey, for the TV to play back. */
  trail: { mode: Mode; from: number; to: number; line?: string }[];
  /** With two parties: which one made the find, who was in it, and what it was worth. */
  party?: number; finders?: string[]; finderBonus?: number;
  /** What each seeker scored, when some players never hide. */
  seekerPoints?: number;
}
/** Another search party, as the map shows it. */
export interface OtherParty { party: number; seekers: string[]; position: number; travel: Route | null }
/** The opening tour: the step being explained and the example it plays out on the map. */
export interface TourView {
  step: number; steps: number; at: TourSpot; title: string; say: string;
  /** A made-up journey, a made-up answer (within `radius` of the start: no) and a made-up hiding spot. */
  route: Route | null; radius: number; town?: Town; block?: number;
}
export interface PublicView {
  tour?: TourView;
  phase: Phase; phaseSeq: number; round: number; rounds: number; hider: string; seekers: string[]; needed: number;
  /** Which search party this is, when there are two. */
  party?: number;
  others?: OtherParty[];
  /** TV only: the second party's own view. */
  split?: PublicView[];
  atlas: Atlas; town?: Town; position: number; travel: Route | null; stopping: boolean; now: number; rate: number; phaseStarted: number;
  deadline: number | null; cap: number | null; target: number; speed: number; townSpeed: number; schedule: number; inspected: number[];
  /** The projected end of the head start while the round is still in planning. */
  hidingDeadline?: number;
  pool: Question[]; /** Why the party can't enter (regional) or leave (local) a town right now; null when it can. */
  townCheck: string | null; rejectedTowns: number[]; questionLock: number; lockReason: string; questionsBlocked: string[]; uses: Record<string, number>;
  /** Why each blocked question is blocked. */
  blockReasons: Record<string, string>;
  /** Questions that can take votes now but must wait before being asked. */
  queuedQuestions: string[];
  /** Easy mode: places the public clues rule out. */
  ruledOut?: number[];
  /** Questions already used here, plus clues that are limited to once per round. */
  askedHere: string[];
  pending: { question: Question; at: string; until: number | null; walking: boolean; /** The other party asked it. */ other?: boolean } | null;
  clues: RecordClue[]; proposals: Record<Channel, Proposal[]>; curses: PublicCurse[]; fog?: 'names' | 'landmarks'; annotations: Annotation[];
  /** When this round's head start began, for the overall round clock. */
  started: number;
  news: string[]; lastDecision: string; result: RoundResult | null; scores: Record<string, number>;
  /** A regional errand walk to a building and back: questions reopen at done, travel at back. */
  errand: { place: string; done: number; back: number } | null;
  availableModes: Mode[]; objectiveHere: boolean; transportEffect?: Extract<CurseEffect, { type: 'dice-speed' | 'dice-turn' }>;
}
export interface HiderView {
  hiddenAt: number; settlement: number | null; secretTravel: Route | null; locked: boolean; reachable: number[];
  town: Town | null; exploring: number; visited: number[]; localTravel: Route | null; chosen: number | null; spotFixed: boolean;
  hand: Card[]; handLimit: number; draw: { cards: Card[]; keep: number; until: number } | null; batches: number;
  playable: Record<number, string | null>; rotation: number;
  curseWalk?: { name: string; steps: number; done: number };
  rhyme?: RhymeOffer & { picked: string[] };
  /** Truthful answers to the question in its response window; more than one only on an exact tie. */
  answers?: string[];
}
export type SeektopiaView = PublicView & { private?: HiderView };
