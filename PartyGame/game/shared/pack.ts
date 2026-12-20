// The party pack's name, in one place. Change it here and every screen follows
// (index.html <title> is set at runtime from this too).
// History: "Rumpus Room" (first-build placeholder) -> "Phone It In" -> "Thomas Complete Super Pack" -> "Thomas's Complete Super Pack".
export const PACK = {
  name: 'Thomas’s Complete Super Pack',
  /** The three-part logo: a script name, a tag tucked below and to the right, then the big title. */
  logo: { top: 'Thomas’s', mid: 'Complete', main: 'Super Pack' },
  tagline: 'party games for one big screen and everybody’s phones.',
};

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const countWord = (n: number) => WORDS[n] ?? String(n);
