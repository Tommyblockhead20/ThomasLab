// Chain of Custody content: suspect details and names. Every detail is something you can draw quickly
// and describe in a few words. Each category has small families of close look-alikes (string instruments,
// brimmed hats, small rodents...); a case uses one family per category, so the decoys resemble the real detail
// and a careless drawing or description really can point at the wrong suspect.
// Cut for being too easy to read or too hard to draw: coat colours (obvious at a glance, impossible in
// black and white), binoculars held up to the eyes, a balloon, a horse.

export interface AttrOption {
  key: string;
  /** Short noun phrase used in clues and descriptions ("a top hat"). */
  label: string;
  emoji: string;
}
export interface AttrCategory {
  key: string;
  /** Category name shown on suspect cards. */
  name: string;
  /** Clue sentence; {v} is replaced by the option label. {who} by "the murderer"/"the culprit". */
  clue: string;
  options: AttrOption[];
  /** Groups of look-alike option keys; one group is used per case. */
  families?: string[][];
}

const o = (key: string, label: string, emoji: string): AttrOption => ({ key, label, emoji });
/** Builds a category from families of look-alike options. Each case uses one family per category, so the
 *  decoys resemble the real detail (a guitar clue means everyone carries an instrument). */
const cat = (key: string, name: string, clue: string, families: AttrOption[][]): AttrCategory => ({ key, name, clue, options: families.flat(), families: families.map((f) => f.map((x) => x.key)) });

export const CATEGORIES: AttrCategory[] = [
  cat('hat', 'Hat', '{Who} was wearing {v}.', [
    [o('tophat', 'a top hat', '🎩'), o('bowler', 'a round bowler hat', '🎩'), o('cowboy', 'a cowboy hat', '🤠'), o('sunhat', 'a floppy sun hat', '👒'), o('fedora', 'a fedora', '🕵️')],
    [o('cap', 'a baseball cap', '🧢'), o('beanie', 'a bobble beanie', '🧶'), o('beret', 'a beret', '🎨'), o('buckethat', 'a bucket hat', '🪣'), o('helmet', 'a bike helmet', '⛑️')],
    [o('partycone', 'a cone party hat', '🎉'), o('wizardhat', 'a wizard hat', '🧙'), o('witchhat', 'a witch hat', '🧹'), o('gnomehat', 'a floppy gnome hat', '🍄')],
  ]),
  cat('eyes', 'Eyes', '{Who} had {v}.', [
    [o('glasses', 'round glasses', '👓'), o('squareglasses', 'square glasses', '🤓'), o('heartglasses', 'heart-shaped glasses', '😍'), o('starglasses', 'star-shaped glasses', '🤩')],
    [o('shades', 'dark sunglasses', '🕶️'), o('goggles', 'ski goggles', '🥽'), o('swimgoggles', 'swimming goggles', '🏊'), o('heromask', 'a superhero eye mask', '🦸')],
    [o('patch', 'an eye patch', '🏴‍☠️'), o('monocle', 'a monocle', '🧐'), o('wink', 'one eye winking shut', '😉'), o('blackeye', 'a black eye', '🤕')],
  ]),
  cat('carry', 'Carrying', '{Who} was carrying {v}.', [
    [o('guitar', 'a guitar', '🎸'), o('violin', 'a violin', '🎻'), o('ukulele', 'a ukulele', '🪕'), o('banjo', 'a banjo', '🪕')],
    [o('trumpet', 'a trumpet', '🎺'), o('saxophone', 'a saxophone', '🎷'), o('trombone', 'a trombone', '🎺'), o('tuba', 'a tuba', '📯')],
    [o('umbrella', 'an umbrella', '☂️'), o('cane', 'a walking cane', '🦯'), o('broom', 'a broom', '🧹'), o('rod', 'a fishing rod', '🎣'), o('mop', 'a mop', '🧽')],
    [o('hammer', 'a hammer', '🔨'), o('wrench', 'a wrench', '🔧'), o('saw', 'a saw', '🪚'), o('axe', 'an axe', '🪓')],
  ]),
  cat('pet', 'Pet', '{Who} had {v} along.', [
    [o('cat', 'a cat', '🐈'), o('dog', 'a dog', '🐕'), o('fox', 'a fox', '🦊'), o('rabbit', 'a rabbit', '🐇')],
    [o('mouse', 'a mouse', '🐁'), o('hamster', 'a hamster', '🐹'), o('hedgehog', 'a hedgehog', '🦔'), o('squirrel', 'a squirrel', '🐿️')],
    [o('parrot', 'a parrot', '🦜'), o('chicken', 'a chicken', '🐔'), o('duck', 'a duck', '🦆'), o('owl', 'an owl', '🦉')],
    [o('snake', 'a snake', '🐍'), o('lizard', 'a lizard', '🦎'), o('turtle', 'a turtle', '🐢'), o('frog', 'a frog', '🐸')],
  ]),
  cat('shoes', 'Shoes', '{Who} was wearing {v}.', [
    [o('boots', 'cowboy boots', '👢'), o('rainboots', 'rain boots', '🥾'), o('hikingboots', 'hiking boots', '🥾'), o('kneeboots', 'knee-high boots', '👢')],
    [o('sneakers', 'sneakers', '👟'), o('heels', 'high heels', '👠'), o('sandals', 'strappy sandals', '👡'), o('flipflops', 'flip-flops', '🩴')],
    [o('skates', 'ice skates', '⛸️'), o('rollers', 'roller skates', '🛼'), o('flippers', 'swim flippers', '🤿'), o('clownshoes', 'giant clown shoes', '🤡'), o('slippers', 'bunny slippers', '🐰')],
  ]),
  cat('face', 'Face', '{Who} had {v}.', [
    [o('beard', 'a long beard', '🧔'), o('mustache', 'a curly mustache', '🥸'), o('goatee', 'a pointy goatee', '🐐'), o('stubble', 'scruffy stubble', '🧔'), o('sideburns', 'bushy sideburns', '🦁')],
    [o('clown', 'a red clown nose', '🔴'), o('cheekstar', 'a star painted on one cheek', '⭐'), o('freckles', 'lots of freckles', '🟤'), o('mole', 'a big mole on the chin', '⚫'), o('scar', 'a scar across one cheek', '🩹')],
  ]),
  cat('ride', 'Ride', '{Who} got away on {v}.', [
    [o('bike', 'a bicycle', '🚲'), o('tricycle', 'a tricycle', '🚲'), o('unicycle', 'a unicycle', '🎪'), o('tandem', 'a tandem bike', '🚴')],
    [o('scooter', 'a kick scooter', '🛴'), o('skateboard', 'a skateboard', '🛹'), o('pogo', 'a pogo stick', '🦘'), o('hoverboard', 'a hoverboard', '🛹')],
    [o('sled', 'a sled', '🛷'), o('skis', 'a pair of skis', '🎿'), o('snowboard', 'a snowboard', '🏂'), o('snowmobile', 'a snowmobile', '❄️')],
    [o('canoe', 'a canoe', '🛶'), o('rowboat', 'a rowing boat', '🚣'), o('surfboard', 'a surfboard', '🏄'), o('kayak', 'a kayak', '🛶')],
  ]),
  cat('snack', 'Snack', '{Who} was eating {v}.', [
    [o('icecream', 'an ice cream cone', '🍦'), o('donut', 'a donut', '🍩'), o('cupcake', 'a cupcake', '🧁'), o('lollipop', 'a swirly lollipop', '🍭'), o('cookie', 'a cookie', '🍪')],
    [o('pizza', 'a slice of pizza', '🍕'), o('hotdog', 'a hot dog', '🌭'), o('burger', 'a burger', '🍔'), o('taco', 'a taco', '🌮'), o('pretzel', 'a pretzel', '🥨')],
    [o('banana', 'a banana', '🍌'), o('apple', 'an apple', '🍎'), o('watermelon', 'a slice of watermelon', '🍉'), o('pear', 'a pear', '🍐')],
  ]),
];

/** The category narrowed to one family of look-alike options, for one case. */
export function narrowCategory(c: AttrCategory, pick: <T>(xs: T[]) => T): AttrCategory {
  const fam = pick(c.families ?? [c.options.map((x) => x.key)]);
  return { ...c, options: c.options.filter((x) => fam.includes(x.key)) };
}

export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<string, AttrCategory>;

export const SUSPECT_NAMES = [
  'Barnaby Quill',
  'Odessa Finch',
  'Rufus Lumen',
  'Pearl Ashby',
  'Cornelius Bramble',
  'Ivy Thistle',
  'Mortimer Gale',
  'Juniper Vale',
  'Desmond Rook',
  'Hattie Marsh',
  'Felix Ormond',
  'Greta Sorrel',
  'Ambrose Tate',
  'Lottie Penhallow',
  'Silas Wren',
  'Margo Fennimore',
  'Augustin Pell',
  'Wilhelmina Dart',
  'Ada Pike',
  'Amir Voss',
  'Anya Bell',
  'Bea Harrow',
  'Cal Moss',
  'Celia Frost',
  'Dara Birch',
  'Dax Rowan',
  'Elias Holt',
  'Emi Crane',
  'Farah Flint',
  'Finn Sable',
  'Gia Hush',
  'Inez Clay',
  'Jules Dune',
  'Kai Brook',
  'Lena Rill',
  'Lin Barlow',
  'Mina Slate',
  'Nico Starling',
  'Noor Mallow',
  'Omar Reed',
  'Pia Lark',
  'Ravi Snow',
  'Remy Shore',
  'Rosa Pippin',
  'Sana Valez',
  'Tess Day',
  'Willa Fern',
  'Zane Cobb',
];

/** The crime differs by content rating: a murder for mature rooms, a heist for family rooms. */
export const CRIMES = {
  mature: [
    'Lord Ashcombe was found dead in the conservatory, his tea still warm.',
    'The famous chef was poisoned halfway through her own tasting menu.',
    'A ventriloquist was found dead backstage. The puppet is not talking.',
    'The lighthouse keeper fell from the lamp room. He did not trip.',
    'The magician vanished mid-trick and turned up in the lake.',
    'A chess referee was found dead beside an unfinished match.',
    'The bell ringer was found dead on the morning of the parade.',
    'The portrait painter was found dead beside a half-finished canvas.',
    'A pastry critic was found dead beside the bakery’s display window.',
    'The train announcer was found dead in the waiting room.',
    'A crossword editor was found dead at the puzzle club’s meeting table.',
  ],
  family: [
    'The prize-winning pie vanished from the county fair.',
    "Someone stole the mayor's golden rubber duck.",
    'The museum’s dinosaur egg has disappeared.',
    'Every cookie in the bake sale was swiped in under a minute.',
    'The town clock’s hands were stolen at midnight.',
    'The library’s giant bookworm mascot vanished before story hour.',
    'Someone pinched the roller rink’s glitter ball during a slow song.',
    'All the miniature trees vanished from the model railway.',
    'Someone swapped the choir’s sheet music for takeout menus.',
    'The beach festival’s enormous sandcastle flag went missing.',
    'The pet show’s biggest blue ribbon turned up on an empty leash.',
  ],
};
