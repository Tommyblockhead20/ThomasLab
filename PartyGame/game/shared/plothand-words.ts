// Plot Hand word cards: the free function-word dictionary, the content-word card pool, inflection
// rules and the validator. Shared so the phone can highlight words live and the server can enforce
// exactly the same rules.

export type Pos = 'n' | 'v' | 'a' | 'r'; // noun, verb, adjective, adverb

const w = (s: string) => s.trim().split(/\s+/);

/** Always free: articles, pronouns, prepositions, conjunctions, auxiliaries, determiners and similar glue. */
export const FUNCTION_WORDS = new Set(
  w(`
  a an the this that these those some any every each all both either neither no none
  another other others such much many more most few fewer less least several enough own same
  i me my mine myself you your yours yourself yourselves he him his himself she her hers herself
  it its itself we us our ours ourselves they them their theirs themselves one ones someone somebody
  something anyone anybody anything everyone everybody everything nobody nothing whoever whatever
  who whom whose what which when where why how whenever wherever
  and but or nor so yet for because although though while if unless until since than as whether
  once then also too either instead otherwise however therefore meanwhile
  of in on at to from by with without about above below over under into onto out off up down
  through across along around behind beside besides between beyond near inside outside past toward
  towards upon within against among during before after despite except like unlike via per throughout
  be am is are was were been being have has had having do does did done doing
  will would shall should can could may might must ought
  go goes going gone went
  not never very quite rather just only even still again ever already soon now here there
  almost always often sometimes usually maybe perhaps really also away back
  yes no oh ah hey okay ok well please thanks hello goodbye wow uh um
  zero two three four five six seven eight nine ten hundred thousand million first second third last next
  mr mrs ms dr
  `),
);

/** Contractions are free when both halves are function words. */
const CONTRACTIONS = new Set(
  w(`i'm i've i'd i'll you're you've you'd you'll he's he'd he'll she's she'd she'll it's it'd it'll
  we're we've we'd we'll they're they've they'd they'll that's there's here's what's who's where's how's
  let's isn't aren't wasn't weren't hasn't haven't hadn't doesn't don't didn't won't wouldn't can't
  couldn't shouldn't mustn't mightn't shan't ain't y'all`),
);

// ---------- Card pool ----------

const NOUNS = w(`
  raccoon grandma grandpa president basement underwear pirate wizard llama goat penguin octopus
  dinosaur robot ghost vampire zombie mermaid unicorn dragon alien astronaut clown mime ninja knight
  princess janitor dentist plumber lawyer accountant toddler teenager neighbor landlord uncle aunt
  cousin baby twin tourist detective spy chef waiter lifeguard mayor sheriff senator scientist
  hamster pigeon squirrel moose badger walrus goose ferret crab lobster shark seagull turtle snail
  chicken cow horse pony donkey bear wolf fox owl bat worm mosquito cockroach
  banana pickle sandwich burrito spaghetti pancake waffle cheese meatball cupcake donut pizza
  taco soup cereal broccoli potato onion lasagna casserole jelly mustard ketchup gravy
  toaster blender microwave fridge bathtub toilet couch trampoline wheelbarrow canoe minivan bus
  helicopter submarine rocket tractor bicycle skateboard elevator escalator ladder umbrella suitcase
  sock shoe hat wig mustache beard tuxedo pajamas sweater crown cape helmet glove
  cake balloon trumpet tuba kazoo accordion violin drum guitar karaoke disco
  wedding funeral birthday vacation picnic parade festival barbecue sleepover reunion meeting
  kitchen attic garage swamp volcano island jungle desert castle dungeon library museum
  airport hospital supermarket mall gym prison church zoo farm moon planet galaxy ocean lake
  sewer tunnel bridge highway rooftop forest cave beach mountain village
  explosion disaster tornado earthquake flood blizzard storm fire smoke lightning
  secret lie rumor scandal prophecy curse treasure map diary letter contract recipe
  trophy medal crime heist mystery conspiracy plan
  phone laptop computer television remote password selfie podcast
  spoon fork knife bucket mop broom hammer shovel glue tape magnet candle mirror lamp
  pillow blanket mattress sofa chair table door window wall roof floor
  goldfish poodle chihuahua kitten puppy parrot
  heart brain stomach elbow nose toe finger tooth tongue belly armpit
  tears sweat scream whisper song dance kiss hug slap
  monday weekend midnight morning tuesday century
  husband wife boyfriend girlfriend stranger enemy friend boss intern minion
  apron avalanche banner beehive bib bonnet boulder breadcrumb cactus catapult
  chandelier chimney clothespin colander compass confetti cork crayon doormat earmuffs
  easel eggplant faucet flagpole fountain harmonica haystack igloo jellybean lampshade
  lunchbox marionette megaphone mitten mousetrap napkin origami oar paperclip pelican
  pinwheel porcupine pothole puppet radish raincoat rowboat saxophone shoelace slingshot
  spatula stapler stilts thimble
  `);

const VERBS = w(`
  explode marry eat devour sneeze burp sing yell cry laugh giggle sob
  run sprint crawl jump hop skip fall trip slip stumble tumble fly swim float sink
  steal rob betray lie cheat confess apologize forgive blame accuse arrest escape hide
  punch kick bite lick sniff smell taste chew swallow spit
  break smash crush destroy build fix invent discover explore wander chase follow
  love hate fear adore worship envy admire ignore insult compliment flirt propose
  cook bake fry boil burn melt freeze shake stir pour spill drop throw catch juggle
  sleep wake dream snore yawn faint collapse die vanish appear reappear
  win lose buy sell pay owe borrow lend
  climb ride drive crash park honk
  sneak tiptoe stomp waddle strut moonwalk
  wear dress shave tickle scratch itch
  pray summon haunt bless
  text call email post livestream
  ruin save rescue protect attack defeat conquer
  shout mumble sniffle hiccup gargle
  sip slurp gulp
  forget remember panic celebrate
  applaud barter blink blurt bounce chomp clatter collide cram cringe
  crumple curtsy dodge doodle duck eavesdrop flap flick fling flinch
  fumble gallop gobble inflate jiggle knead lasso lurch nibble ooze
  peel perch pluck pounce prance rattle rummage salute scurry shiver
  slither snatch squirm topple twirl untangle
  `);

const ADJECTIVES = w(`
  suspicious invisible sticky slimy greasy soggy crispy fluffy hairy sweaty smelly
  enormous tiny ancient elderly young
  furious angry grumpy jealous nervous terrified brave cowardly sneaky
  beautiful handsome hideous adorable creepy magical
  clever brilliant confused dramatic emotional romantic
  loud quiet silent noisy rich poor broke famous infamous royal fancy cheap expensive
  wet dry radioactive glowing explosive poisonous
  delicious disgusting rotten moldy spicy sour salty sweet bitter
  sleepy lazy hungry thirsty sick dizzy
  wild weird normal boring tragic magnificent legendary
  sparkly shiny golden purple pink orange
  illegal forbidden mysterious wicked innocent guilty
  wobbly crooked lumpy squishy
  awkward embarrassing majestic heroic
  `);

const ADVERBS = w(`
  suddenly secretly slowly quickly loudly quietly angrily happily sadly gently
  awkwardly dramatically accidentally deliberately mysteriously proudly nervously desperately
  passionately politely rudely sneakily bravely wildly gracefully clumsily
  absolutely totally completely barely nearly furiously
  `);

const MATURE = {
  n: w('hangover tequila vodka bartender mistress ex butt boobs dick condom vibrator dildo lube nipple thong lingerie handcuffs whip stripper threesome orgy hookup nudes boner orgasm sex porn booty shit bitch bastard ass asshole crap piss dumbass bullshit badass'),
  v: w('seduce strip undress spank lick moan grind hook fondle fuck bang sext straddle grope cheat climax suck ride piss fart puke'),
  a: w('drunk sexy shameless filthy naked horny kinky slutty sweaty steamy naughty sticky fucking goddamn shitty pissed bitchy damn'),
  r: w('shamelessly drunkenly naughtily passionately'),
};

export interface Card {
  word: string;
  pos: Pos;
}

function dedupe(words: string[]) {
  return [...new Set(words)];
}

export function cardPool(mature: boolean): Card[] {
  const out: Card[] = [];
  const add = (list: string[], pos: Pos) => {
    for (const word of dedupe(list)) if (!FUNCTION_WORDS.has(word)) out.push({ word, pos });
  };
  add(NOUNS, 'n');
  add(VERBS, 'v');
  add(ADJECTIVES, 'a');
  add(ADVERBS, 'r');
  if (mature) {
    add(MATURE.n, 'n');
    add(MATURE.v, 'v');
    add(MATURE.a, 'a');
    add(MATURE.r, 'r');
  }
  // A word listed under two parts of speech keeps the first; the inflections cover both uses anyway.
  const seen = new Set<string>();
  return out.filter((c) => (seen.has(c.word) ? false : (seen.add(c.word), true)));
}

/** Words that are also generally usable as more than one part of speech get the forms of both. */
const ALSO_VERB = new Set(w('kiss hug slap dance scream whisper laugh dream crash fire smoke storm flood curse love hate fear bet text call email post park sweat lie plan mop hammer shovel glue tape mirror'));
const ALSO_NOUN = new Set(w('kiss hug slap dance scream whisper laugh dream crash bet text call email post sneeze burp yell cry fall trip slip float escape attack win sob divorce rattle peel doodle bounce'));

const IRREGULAR: Record<string, string[]> = {
  eat: ['ate', 'eaten'], run: ['ran'], fall: ['fell', 'fallen'], fly: ['flew', 'flown', 'flies'], swim: ['swam', 'swum'],
  sink: ['sank', 'sunk'], steal: ['stole', 'stolen'], lie: ['lay', 'lain', 'lying', 'lied'], break: ['broke', 'broken'],
  build: ['built'], bite: ['bit', 'bitten'], spit: ['spat'], freeze: ['froze', 'frozen'], shake: ['shook', 'shaken'],
  throw: ['threw', 'thrown'], catch: ['caught'], sleep: ['slept'], wake: ['woke', 'woken'], dream: ['dreamt'],
  die: ['dying', 'died'], win: ['won'], lose: ['lost'], buy: ['bought'], sell: ['sold'], pay: ['paid'], lend: ['lent'],
  ride: ['rode', 'ridden'], drive: ['drove', 'driven'], wear: ['wore', 'worn'], forget: ['forgot', 'forgotten'],
  hide: ['hid', 'hidden'], swallow: [], sing: ['sang', 'sung'], fight: ['fought'], seek: ['sought'],
  bet: ['bet'], hit: ['hit'], burn: ['burnt'], spill: ['spilt'], swing: ['swung'], fry: ['fried', 'fries'],
  slay: ['slew', 'slain'], undress: [], kidnap: ['kidnapped', 'kidnapping'], forgive: ['forgave', 'forgiven'],
  stink: ['stank', 'stunk'], cheat: [], strip: ['stripped', 'stripping'], stab: ['stabbed', 'stabbing'],
  rob: ['robbed', 'robbing'], climb: [], sneak: ['snuck'], dive: ['dove'], tiptoe: ['tiptoed', 'tiptoeing'],
  fling: ['flung'],
  child: ['children'], tooth: ['teeth'], goose: ['geese'], mouse: ['mice'], foot: ['feet'], knife: ['knives'],
  wolf: ['wolves'], wife: ['wives'], person: ['people'], cactus: ['cacti'], octopus: ['octopi', 'octopuses'],
  fish: ['fish'], moose: ['moose'], sheep: ['sheep'], deer: ['deer'], man: ['men'], woman: ['women'],
  good: ['better', 'best'], bad: ['worse', 'worst'],
};


function plurals(x: string): string[] {
  if (/(s|x|z|ch|sh)$/.test(x)) return [x + 'es'];
  if (/[^aeiou]y$/.test(x)) return [x.slice(0, -1) + 'ies'];
  if (/[^aeiou]o$/.test(x)) return [x + 's', x + 'es'];
  if (/fe?$/.test(x)) return [x + 's', x.replace(/fe?$/, 'ves')];
  return [x + 's'];
}

function cvc(x: string) {
  return /[^aeiou][aeiou][bdgklmnprtvz]$/.test(x) && !/[wxy]$/.test(x);
}

function verbForms(x: string): string[] {
  const out = [...plurals(x)];
  if (x.endsWith('e')) out.push(x + 'd', x.slice(0, -1) + 'ing');
  else if (/[^aeiou]y$/.test(x)) out.push(x.slice(0, -1) + 'ied', x + 'ing');
  else {
    out.push(x + 'ed', x + 'ing');
    if (cvc(x)) out.push(x + x.at(-1) + 'ed', x + x.at(-1) + 'ing');
  }
  if (x.endsWith('ie')) out.push(x.slice(0, -2) + 'ying');
  // Agent nouns ("dancer", "explorer") read naturally and are hard to build otherwise.
  out.push(x.endsWith('e') ? x + 'r' : x + 'er', x.endsWith('e') ? x + 'rs' : x + 'ers');
  return out;
}

function adjForms(x: string): string[] {
  const out: string[] = [];
  if (x.endsWith('e')) out.push(x + 'r', x + 'st', x.slice(0, -1) + 'ely', x + 'ly');
  else if (/[^aeiou]y$/.test(x)) out.push(x.slice(0, -1) + 'ier', x.slice(0, -1) + 'iest', x.slice(0, -1) + 'ily');
  else if (x.endsWith('ic')) out.push(x + 'ally');
  else if (x.endsWith('le')) out.push(x.slice(0, -1) + 'y');
  else {
    out.push(x + 'er', x + 'est', x + 'ly');
    if (cvc(x)) out.push(x + x.at(-1) + 'er', x + x.at(-1) + 'est');
  }
  out.push(x + 'ness');
  return out;
}

const formCache = new Map<string, Set<string>>();

/** Every accepted spelling of a card: plurals, verb tenses, comparatives, -ly adverbs, possessives. */
export function forms(word: string, pos: Pos | 'any'): Set<string> {
  const key = `${word}|${pos}`;
  const hit = formCache.get(key);
  if (hit) return hit;
  const x = word.toLowerCase();
  const out = new Set<string>([x, ...(IRREGULAR[x] ?? [])]);
  const nounish = pos === 'n' || pos === 'any' || ALSO_NOUN.has(x);
  const verbish = pos === 'v' || pos === 'any' || ALSO_VERB.has(x);
  if (nounish) for (const f of plurals(x)) out.add(f);
  if (verbish) for (const f of verbForms(x)) out.add(f);
  if (pos === 'a' || pos === 'any') for (const f of adjForms(x)) out.add(f);
  if (pos === 'r' && x.endsWith('ly')) out.add(x.slice(0, -2));
  formCache.set(key, out);
  return out;
}

// ---------- Validation ----------

export type TokenKind = 'free' | 'card' | 'custom' | 'bad' | 'punct';
export interface Token {
  text: string;
  kind: TokenKind;
  card?: string;
}

const TOKEN_RE = /[A-Za-z]+(?:['’][A-Za-z]+)*['’]?|\d+(?:[.,]\d+)?|[^\sA-Za-z\d]+/g;

/** Lowercases, normalises apostrophes, strips possessive 's. */
export function baseOf(raw: string): string {
  let t = raw.toLowerCase().replace(/’/g, "'");
  if (CONTRACTIONS.has(t)) return t;
  t = t.replace(/'s$/, '').replace(/s'$/, 's').replace(/'$/, '');
  return t;
}

export function isFree(raw: string): boolean {
  const t = raw.toLowerCase().replace(/’/g, "'");
  if (CONTRACTIONS.has(t) || FUNCTION_WORDS.has(t)) return true;
  const b = baseOf(raw);
  return FUNCTION_WORDS.has(b);
}

export interface HandCard {
  word: string;
  pos: Pos;
}

export function tokenize(text: string, hand: HandCard[], custom: string | null): Token[] {
  const out: Token[] = [];
  for (const m of text.matchAll(TOKEN_RE)) {
    const raw = m[0];
    if (!/[A-Za-z\d]/.test(raw)) {
      out.push({ text: raw, kind: 'punct' });
      continue;
    }
    if (/^\d/.test(raw)) {
      out.push({ text: raw, kind: 'free' });
      continue;
    }
    if (isFree(raw)) {
      out.push({ text: raw, kind: 'free' });
      continue;
    }
    const b = baseOf(raw);
    if (custom && forms(custom, 'any').has(b)) {
      out.push({ text: raw, kind: 'custom', card: custom });
      continue;
    }
    const card = hand.find((c) => forms(c.word, c.pos).has(b));
    out.push(card ? { text: raw, kind: 'card', card: card.word } : { text: raw, kind: 'bad' });
  }
  return out;
}

export const MAX_TURN_WORDS = 14;
/** Extra words allowed per extra card, so two-card turns have room to breathe. */
export const EXTRA_WORDS_PER_CARD = 4;
export const MAX_TURN_CHARS = 160;

export interface TurnCheck {
  ok: boolean;
  error?: string;
  tokens: Token[];
  /** The first hand card spent this turn (null when only the custom word was used). Kept for older callers. */
  card: string | null;
  /** Every hand card spent this turn, in story order. */
  cards: string[];
  usedCustom: boolean;
  words: number;
}

/**
 * `maxContent` has no default on purpose: the phone once left it out, fell back to 1, and refused every two-card turn.
 * A turn adds 1..maxContent content words (hand cards and/or your plot word), plus any free words and punctuation.
 */
export function checkTurn(text: string, hand: HandCard[], custom: string | null, maxContent: number): TurnCheck {
  const tokens = tokenize(text, hand, custom);
  const words = tokens.filter((t) => t.kind !== 'punct').length;
  const res: TurnCheck = { ok: false, tokens, card: null, cards: [], usedCustom: false, words };
  const maxWords = MAX_TURN_WORDS + EXTRA_WORDS_PER_CARD * Math.max(0, maxContent - 1);
  if (!text.trim()) return { ...res, error: 'Write something first.' };
  if (text.length > MAX_TURN_CHARS) return { ...res, error: 'That turn is too long.' };
  if (words > maxWords) return { ...res, error: `At most ${maxWords} words per turn.` };
  const bad = tokens.filter((t) => t.kind === 'bad');
  if (bad.length) return { ...res, error: `Not in your hand: ${bad.map((t) => t.text).join(', ')}` };
  const content = [...new Set(tokens.filter((t) => t.kind === 'card' || t.kind === 'custom').map((t) => `${t.kind}:${t.card}`))];
  if (content.length === 0) return { ...res, error: 'Small words need a card to go with them. Add one of your words.' };
  if (content.length > maxContent) return { ...res, error: maxContent === 1 ? 'Only one card per turn.' : `Up to ${maxContent} cards per turn.` };
  const cards = content.filter((c) => c.startsWith('card:')).map((c) => c.slice(5));
  return { ...res, ok: true, card: cards[0] ?? null, cards, usedCustom: content.some((c) => c.startsWith('custom:')) };
}

/** Joins a fragment onto a story with sensible spacing. */
export function joinText(story: string, frag: string): string {
  const f = frag.trim();
  if (!story) return capitalizeStart(f);
  const needsCap = /[.!?]["')\]]?\s*$/.test(story);
  const glue = /^[,.;:!?)\]'"’]/.test(f) ? '' : ' ';
  return story + glue + (needsCap ? capitalizeStart(f) : f);
}

function capitalizeStart(s: string) {
  return s.replace(/^([^A-Za-z]*)([a-z])/, (_, p, c) => p + c.toUpperCase());
}

export function wordCount(s: string) {
  return (s.match(/[A-Za-z\d]+(?:['’][A-Za-z]+)*/g) ?? []).length;
}

export const POS_LABEL: Record<Pos, string> = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb' };

/** Used only by the custom-word check: any 2-16 letter word (names and made-up words welcome). */
export function looksLikeWord(s: string) {
  return /^[a-z]{2,16}$/.test(s);
}

// Small built-in blocklist for the free-form plot word. Stored ROT13 so the source file reads clean.
// "slur" entries are blocked at every rating; "rude" entries only when the room isn't set to Mature.
const rot = (w: string) => w.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
const SLUR_SUB = 'avtt snttbg xvxr ergneq jrgonpx'.split(' ').map(rot);
const SLUR_EXACT = new Set('snt sntf fcvp puvax genaal qlxr pbba tbbx anmv'.split(' ').map(rot));
const RUDE_SUB = 'shpx fuvg phag jnax qvyqb cbea ovgpu juber fyhg'.split(' ').map(rot);
const RUDE_EXACT = new Set('nff nefr nffubyr pbpx qvpx qvpxf chffl gjng cvff gvgf gvggl phz encr cravf obbof obbo nany onfgneq wvmm ubeal frk frkl ahqr anxrq'.split(' ').map(rot));

/** 'slur' | 'rude' | null. Rude words are allowed when mature is true. */
export function blockedWord(w: string, mature: boolean): 'slur' | 'rude' | null {
  const s = w.toLowerCase();
  const stem = s.replace(/(es|s)$/, '');
  if (SLUR_EXACT.has(s) || SLUR_EXACT.has(stem) || SLUR_SUB.some((b) => s.includes(b))) return 'slur';
  if (mature) return null;
  if (RUDE_EXACT.has(s) || RUDE_EXACT.has(stem) || RUDE_SUB.some((b) => s.includes(b))) return 'rude';
  return null;
}
