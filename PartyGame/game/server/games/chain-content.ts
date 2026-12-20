// Chain of Custody content: suspect details and names. Every detail is something you can draw quickly
// and describe in a few words, and every category has six options so suspects overlap a lot.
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
}

const o = (key: string, label: string, emoji: string): AttrOption => ({ key, label, emoji });

export const CATEGORIES: AttrCategory[] = [
  {
    key: 'hat',
    name: 'Hat',
    clue: '{Who} was wearing {v}.',
    options: [o('tophat', 'a top hat', '🎩'), o('cap', 'a baseball cap', '🧢'), o('crown', 'a crown', '👑'), o('sunhat', 'a floppy sun hat', '👒'), o('mortarboard', 'a graduation cap', '🎓'), o('partycone', 'a cone party hat', '🎉')],
  },
  {
    key: 'eyes',
    name: 'Eyes',
    clue: '{Who} had {v}.',
    options: [o('glasses', 'round glasses', '👓'), o('shades', 'square sunglasses', '🕶️'), o('goggles', 'ski goggles', '🥽'), o('monocle', 'a monocle', '🧐'), o('patch', 'an eye patch', '🏴‍☠️'), o('lashes', 'huge eyelashes', '👁️')],
  },
  {
    key: 'carry',
    name: 'Carrying',
    clue: '{Who} was carrying {v}.',
    options: [o('umbrella', 'an umbrella', '☂️'), o('briefcase', 'a briefcase', '💼'), o('guitar', 'a guitar', '🎸'), o('magnifier', 'a magnifying glass', '🔍'), o('teapot', 'a teapot', '🫖'), o('rod', 'a fishing rod', '🎣')],
  },
  {
    key: 'pet',
    name: 'Pet',
    clue: '{Who} had {v} along.',
    options: [o('cat', 'a cat', '🐈'), o('goldfish', 'a goldfish in a bowl', '🐠'), o('parrot', 'a parrot', '🦜'), o('snake', 'a snake', '🐍'), o('turtle', 'a turtle', '🐢'), o('rabbit', 'a rabbit', '🐇')],
  },
  {
    key: 'shoes',
    name: 'Shoes',
    clue: '{Who} was wearing {v}.',
    options: [o('boots', 'cowboy boots', '👢'), o('sneakers', 'sneakers', '👟'), o('heels', 'high heels', '👠'), o('sandals', 'strappy sandals', '👡'), o('skates', 'ice skates', '⛸️'), o('flippers', 'swim flippers', '🤿')],
  },
  {
    key: 'face',
    name: 'Face',
    clue: '{Who} had {v}.',
    options: [o('clown', 'a red clown nose', '🔴'), o('beard', 'a long beard', '🧔'), o('cheekstar', 'a star painted on one cheek', '⭐'), o('mask', 'a face mask', '😷'), o('freckles', 'lots of freckles', '🟤'), o('grin', 'a huge grin', '😁')],
  },
  {
    key: 'ride',
    name: 'Ride',
    clue: '{Who} got away on {v}.',
    options: [o('bike', 'a bicycle', '🚲'), o('scooter', 'a kick scooter', '🛴'), o('skateboard', 'a skateboard', '🛹'), o('unicycle', 'a unicycle', '🎪'), o('sled', 'a sled', '🛷'), o('canoe', 'a canoe', '🛶')],
  },
  {
    key: 'snack',
    name: 'Snack',
    clue: '{Who} was eating {v}.',
    options: [o('banana', 'a banana', '🍌'), o('icecream', 'an ice cream cone', '🍦'), o('pizza', 'a slice of pizza', '🍕'), o('donut', 'a donut', '🍩'), o('hotdog', 'a hot dog', '🌭'), o('popcorn', 'a tub of popcorn', '🍿')],
  },
];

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
