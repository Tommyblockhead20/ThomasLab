// Silent Witness suspect traits. Every player is a suspect with one value per category, drawn as a
// simple portrait on the TV. Values overlap between players, so no single clue names anyone.

export type TraitCat = 'hair' | 'eyes' | 'top' | 'hat';

export interface TraitValue {
  key: string;
  /** Short label for chips and prompts ("red hair"). */
  label: string;
  /** Verified evidence ruling this value out; {who} = murderer/culprit. */
  not: string;
}

export const CATS: Record<TraitCat, { label: string; emoji: string; values: TraitValue[] }> = {
  hair: {
    label: 'Hair',
    emoji: '💇',
    values: [
      { key: 'black', label: 'black hair', not: 'The photo rules out black hair for the {who}.' },
      { key: 'blonde', label: 'blonde hair', not: 'The photo rules out blonde hair for the {who}.' },
      { key: 'red', label: 'red hair', not: 'The photo rules out red hair for the {who}.' },
      { key: 'brown', label: 'brown hair', not: 'The photo rules out brown hair for the {who}.' },
      { key: 'gray', label: 'gray hair', not: 'The photo rules out gray hair for the {who}.' },
      { key: 'purple', label: 'purple hair', not: 'The photo rules out purple hair for the {who}.' },
    ],
  },
  eyes: {
    label: 'Eyewear',
    emoji: '👓',
    values: [
      { key: 'none', label: 'no eyewear', not: 'The witness saw the {who} wearing something over at least one eye.' },
      { key: 'glasses', label: 'round glasses', not: 'The witness rules out round glasses for the {who}.' },
      { key: 'shades', label: 'sunglasses', not: 'The witness rules out sunglasses for the {who}.' },
      { key: 'monocle', label: 'a monocle', not: 'The witness rules out a monocle for the {who}.' },
      { key: 'goggles', label: 'ski goggles', not: 'The witness rules out ski goggles for the {who}.' },
      { key: 'patch', label: 'an eye patch', not: 'The witness rules out an eye patch for the {who}.' },
    ],
  },
  top: {
    label: 'Shirt',
    emoji: '👕',
    values: [
      { key: 'red', label: 'a plain red shirt', not: 'The footage rules out a plain red shirt for the {who}.' },
      { key: 'blue', label: 'a plain blue shirt', not: 'The footage rules out a plain blue shirt for the {who}.' },
      { key: 'green', label: 'a plain green shirt', not: 'The footage rules out a plain green shirt for the {who}.' },
      { key: 'yellow', label: 'a plain yellow shirt', not: 'The footage rules out a plain yellow shirt for the {who}.' },
      { key: 'striped', label: 'a black-and-white striped shirt', not: 'The footage rules out a striped shirt for the {who}.' },
      { key: 'star', label: 'a white shirt with a star', not: 'The footage rules out a shirt with a star for the {who}.' },
    ],
  },
  hat: {
    label: 'Headwear',
    emoji: '🧢',
    values: [
      { key: 'none', label: 'no hat', not: 'The photo shows the {who} in a hat.' },
      { key: 'cap', label: 'a baseball cap', not: 'The photo rules out a baseball cap for the {who}.' },
      { key: 'tophat', label: 'a top hat', not: 'The photo rules out a top hat for the {who}.' },
      { key: 'beanie', label: 'a beanie', not: 'The photo rules out a beanie for the {who}.' },
      { key: 'sunhat', label: 'a wide sun hat', not: 'The photo rules out a sun hat for the {who}.' },
      { key: 'partyhat', label: 'a cone party hat', not: 'The photo rules out a party hat for the {who}.' },
    ],
  },
};

export const CAT_KEYS = Object.keys(CATS) as TraitCat[];

export type Traits = Record<TraitCat, string>;

export const valueOf = (cat: TraitCat, key: string) => CATS[cat].values.find((v) => v.key === key)!;

export const CRIMES = {
  mature: [
    'The mayor was found poisoned at the charity dinner.',
    'A night watchman was found at the bottom of the museum stairs.',
    'The hotel manager was found in the walk-in freezer.',
    'A famous chef was found face-down in the soup.',
    'The bank manager was found locked inside the vault.',
  ],
  family: [
    'The prize-winning pie was stolen from the county fair.',
    "The museum's golden egg has vanished.",
    "Someone swapped the town's lucky goldfish for a carrot.",
    'The mayor\'s giant novelty scissors are missing, an hour before the ribbon cutting.',
    'Every left shoe in the bowling alley has been stolen.',
  ],
};
