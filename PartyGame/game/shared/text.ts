// Text cleaning and conservative answer matching.

/** Removes control characters, collapses whitespace and limits length. React escapes on render; this keeps data tidy. */
export function cleanText(input: unknown, max = 200): string {
  if (typeof input !== 'string') return '';
  return input
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function cleanName(input: unknown): string {
  return cleanText(input, 16);
}

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const ARTICLES = new Set(['a', 'an', 'the', 'some', 'my', 'his', 'her', 'their', 'one']);
/** Harmless descriptive words a guesser may add ("a big red apple"). */
const MODIFIERS = new Set([
  'big', 'small', 'little', 'tiny', 'giant', 'huge', 'large', 'cute', 'old', 'new', 'red', 'blue', 'green', 'yellow',
  'orange', 'purple', 'pink', 'black', 'white', 'brown', 'grey', 'gray', 'happy', 'sad', 'angry', 'scary', 'funny',
  'cartoon', 'drawing', 'picture', 'of', 'tall', 'short', 'fat', 'thin', 'long', 'round', 'baby', 'mini', 'very',
  'like', 'kind', 'sort', 'is', 'it', 's', 'its', 'this', 'that', 'single', 'flying', 'shiny',
  'two', 'three', 'four', 'few', 'many', 'lots', 'lot', 'bunch',
]);

const IRREGULAR_PLURALS: Record<string, string> = {
  mice: 'mouse', geese: 'goose', teeth: 'tooth', feet: 'foot', children: 'child', men: 'man', women: 'woman',
  people: 'person', knives: 'knife', wolves: 'wolf', leaves: 'leaf', loaves: 'loaf', wives: 'wife', lives: 'life',
  cacti: 'cactus', fungi: 'fungus', octopi: 'octopus', dice: 'die', oxen: 'ox', shelves: 'shelf', halves: 'half',
  scarves: 'scarf', calves: 'calf', thieves: 'thief', elves: 'elf', dwarves: 'dwarf', hooves: 'hoof', sheep: 'sheep',
  fish: 'fish', deer: 'deer', moose: 'moose', series: 'series', species: 'species', glasses: 'glasses', pants: 'pants',
  scissors: 'scissors', jeans: 'jeans', shorts: 'shorts', binoculars: 'binoculars', tongs: 'tongs', news: 'news',
};

export function singular(word: string): string {
  if (IRREGULAR_PLURALS[word]) return IRREGULAR_PLURALS[word];
  if (word.length <= 3) return word;
  if (/(ss|us|is|ous)$/.test(word)) return word;
  if (/ies$/.test(word) && word.length > 4) return word.slice(0, -3) + 'y';
  if (/(ches|shes|sses|xes|zes|oes)$/.test(word)) return word.slice(0, -2);
  if (/s$/.test(word)) return word.slice(0, -1);
  return word;
}

const ONE: Record<string, string> = { people: 'person', glasses: 'glass', movies: 'movie', 'sports teams': 'sports team', geese: 'goose', feet: 'foot', teeth: 'tooth', 'zoos and aquariums': 'zoo or aquarium', 'coats and jackets': 'coat or jacket' };
/** "1 different cities" → "1 different city". Looks at the few words after a lone 1 and leaves everything else as it was. */
export function countOne(text: string): string {
  return text.replace(/(^|[^\d.,$])1 (?!of\b)((?:[\w’'-]+ ?){1,3})/g, (all, before: string, after: string) => {
    for (const [many, one] of Object.entries(ONE)) if (` ${after} `.includes(` ${many} `)) return `${before}1 ${after.replace(many, one)}`;
    const word = after.split(' ').find((w) => w && singular(w) !== w);
    return word ? `${before}1 ${after.replace(word, singular(word))}` : all;
  }).replace(/(\b1 \S+) that are /, '$1 that is ');
}

/** "Ann", "Ann and Bob", "Ann, Bob and Cy". */
export const andList = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** Crude verb stem used only as a secondary comparison (running/ran -> run is handled by aliases). */
export function stem(word: string): string {
  let w = singular(word);
  if (w.length > 5 && w.endsWith('ing')) {
    w = w.slice(0, -3);
    if (/([bcdfgklmnprstvz])\1$/.test(w)) w = w.slice(0, -1);
  } else if (w.length > 4 && w.endsWith('ied')) w = w.slice(0, -3) + 'y';
  else if (w.length > 4 && w.endsWith('ed')) {
    w = w.slice(0, -2);
    if (/([bcdfgklmnprstvz])\1$/.test(w)) w = w.slice(0, -1);
  }
  if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

export function tokens(s: string): string[] {
  return stripAccents(s.toLowerCase())
    .replace(/&/g, ' and ')
    .replace(/['’]s\b/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(' ')
    .filter(Boolean);
}

export function normalizeAnswer(s: string): string {
  const t = tokens(s).filter((w) => !ARTICLES.has(w));
  return t.map(singular).join(' ');
}

/** Optimal string alignment distance (Damerau-Levenshtein with adjacent transpositions). */
export function editDistance(a: string, b: string): number {
  const m = a.length,
    n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[m][n];
}

function allowedTypos(len: number): number {
  if (len < 5) return 0;
  if (len < 9) return 1;
  return 2;
}

export interface MatchOptions {
  /** Words that are valid answers to *other* prompts; a guess that exactly equals one is never fuzzy-accepted. */
  knownWords?: Set<string>;
}

/**
 * Returns true when `guess` names the same thing as one of `answers`.
 * Accepts: case/punctuation/spacing/hyphen differences, articles, plurals, simple verb tenses,
 * aliases, harmless adjectives, and small typos (same first letter, not another known word).
 */
export function matchesAnswer(guess: string, answers: string[], opts: MatchOptions = {}): boolean {
  const g = normalizeAnswer(guess);
  if (!g) return false;
  const gJoined = g.replace(/ /g, '');
  const gTokens = g.split(' ');
  const gStem = gTokens.map(stem).join('');
  for (const raw of answers) {
    const a = normalizeAnswer(raw);
    if (!a) continue;
    const aJoined = a.replace(/ /g, '');
    if (gJoined === aJoined) return true;
    if (gStem === a.split(' ').map(stem).join('')) return true;
    // "a big red apple" contains "apple" with only harmless extra words.
    const aTokens = a.split(' ');
    for (let i = 0; i + aTokens.length <= gTokens.length; i++) {
      if (aTokens.every((t, k) => gTokens[i + k] === t || stem(gTokens[i + k]) === stem(t))) {
        const extra = [...gTokens.slice(0, i), ...gTokens.slice(i + aTokens.length)];
        if (extra.length <= 3 && extra.every((w) => MODIFIERS.has(w))) return true;
      }
    }
    // Conservative typo tolerance.
    if (gJoined[0] === aJoined[0] && !(opts.knownWords?.has(g) && g !== a)) {
      const allowed = allowedTypos(aJoined.length);
      if (allowed > 0 && editDistance(gJoined, aJoined) <= allowed) return true;
    }
  }
  return false;
}
