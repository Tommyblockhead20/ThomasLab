// Say Less numbers the server scores with and the TV counts down.

/** What a right guess is worth: the pot starts full and shrinks with every extra sentence of the talker's (helpers talk for free), and slowly with the clock. */
export const POT = { full: 500, line: 45, clock: 150, least: 100 };
export function potAt(sentences: number, ms: number, turnMs: number): number {
  const v = POT.full - POT.line * Math.max(0, sentences - 1) - POT.clock * Math.min(1, Math.max(0, ms / turnMs));
  return Math.max(POT.least, Math.round(v / 5) * 5);
}
/** Talkers earn the average of what each guesser won (nothing for a miss), times this. */
export const TALKER_SHARE = 1.5;
export const FIRST_BONUS = 50;
export const WARM_BONUS = 25;
/** For a clue's author when someone hearts it: once per secret from each person. */
export const HEART_BONUS = 25;
/** From each player to whoever's clues they say helped most. */
export const THANKS_BONUS = 75;

/** Hot Seat, the final round. */
export const HOT = {
  /** To whoever is in the seat, for each secret they get. */
  seat: 150,
  /** To the describer: this much, plus up to `quick` more the sooner it was guessed. */
  told: 100,
  quick: 200,
};
/** One in the seat, or two from six players up. */
export const hotSeats = (players: number) => (players >= 6 ? 2 : 1);
/** 45 seconds, and a little more for each secret past the fourth. */
export const hotSecs = (secrets: number) => 45 + Math.max(0, secrets - 4) * 5;

/** One bit of a sentence on the TV. `blank`: a word they chose. `gap`: still to come. */
export interface Bit { t: string; k: 'text' | 'blank' | 'gap' }
