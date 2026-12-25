// Every final round built so far, for the developer panel's test menu: each one starts straight away, without the game before it.
// Who Knew's are kept out of real games until they've been tried: see READY in server/games/whoknew-specials.ts.
import type { GameId } from './types';

export interface Trial { id: string; game: GameId; name: string; what: string; min: number }
const t = (game: GameId, id: string, name: string, min: number, what: string): Trial => ({ id, game, name, what, min });

export const TRIALS: Trial[] = [
  t('whoknew', 'letters', 'Missing Letters', 3, 'Wheel of Fortune style: true sentences about the whole room'),
  t('whoknew', 'board', 'The Big Board', 3, 'Jeopardy style: nine squares, a hidden wager, one last puzzle'),
  t('whoknew', 'survey', 'Room Survey', 4, 'Family Feud style: guess what the other team said'),
  t('whoknew', 'doors', 'Two Doors', 3, 'Will these two say the same thing?'),
  t('whoknew', 'line', 'The Lineup', 4, 'Where does each person fit in the line?'),
  t('whoknew', 'split', 'Down the middle', 4, 'Write a yes or no question that splits the room'),
  t('whoknew', 'seats', 'Seating plan', 4, 'A logic puzzle about who sits where'),
  t('whoknew', 'prove', 'Prove it', 3, 'Live dares, and bets on them'),
  t('whoknew', 'dollhouse', 'Dollhouse', 3, 'Everyone’s day, played out in shadows'),
  t('whoknew', 'map', 'Social map', 4, 'Name the lights'),
  t('whoknew', 'forgery', 'Forgery', 3, 'Spot the real answer among the fakes'),
  t('whoknew', 'bets', 'Place your bets', 3, 'Wits and Wagers style: bet on the closest guess'),
  t('whoknew', 'capsule', 'Time capsule', 3, 'Guess what they’ll say, then they say it'),
  t('sayless', 'hot', 'Hot Seat', 3, 'Everyone’s secrets at once, against the clock'),
  t('botched', 'crown', 'Triple Crown', 2, 'Vote for two of six courses. The top three run back to back'),
  t('barelydrawn', 'oneline', 'One-Line', 3, 'Your finger goes down once'),
  t('barelydrawn', 'blind', 'Blind Draw', 3, 'You can’t see what you’re drawing'),
];
export const trialOf = (game: unknown, id: unknown) => TRIALS.find((x) => x.game === game && x.id === id);
