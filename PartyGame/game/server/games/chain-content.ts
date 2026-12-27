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
    [o('cap', 'a baseball cap', '🧢'), o('beanie', 'a bobble beanie', '🧶'), o('beret', 'a beret', '🎨'), o('buckethat', 'a bucket hat', '👒'), o('helmet', 'a bike helmet', '⛑️')],
    [o('partycone', 'a cone party hat', '🎉'), o('wizardhat', 'a wizard hat', '🧙'), o('witchhat', 'a witch hat', '🧹'), o('gnomehat', 'a floppy gnome hat', '🍄')],
    [o('crown', "a king’s crown", '👑'), o('jester', "a jester hat with bells", '🃏'), o('viking', "a horned viking helmet", '🐂'), o('antlers', "a pair of antlers", '🦌'), o('bunnyears', "a headband with bunny ears", '🐰')],
    [o('chefhat', "a tall chef’s hat", '👨‍🍳'), o('gradcap', "a square graduation cap", '🎓'), o('hardhat', "a hard hat with a lamp", '👷'), o('nightcap', "a droopy nightcap", '😴')],
  ]),
  cat('eyes', 'Eyes', '{Who} had {v}.', [
    [o('glasses', 'round glasses', '👓'), o('squareglasses', 'square glasses', '🤓'), o('heartglasses', 'heart-shaped glasses', '😍'), o('starglasses', 'star-shaped glasses', '🤩')],
    [o('shades', 'dark sunglasses', '🕶️'), o('goggles', 'ski goggles', '🥽'), o('swimgoggles', 'swimming goggles', '🏊'), o('heromask', 'a superhero eye mask', '🦸')],
    [o('patch', 'an eye patch', '🏴‍☠️'), o('monocle', 'a monocle', '🧐'), o('wink', 'one eye winking shut', '😉'), o('blackeye', 'a black eye', '🤕')],
    [o('threed', "red and blue 3D glasses", '🎬'), o('cateye', "pointy cat-eye glasses", '😼'), o('halfmoon', "half-moon reading glasses", '🌙'), o('nosepiece', "joke glasses with a big fake nose", '👃')],
  ]),
  cat('carry', 'Carrying', '{Who} was carrying {v}.', [
    [o('guitar', 'a guitar', '🎸'), o('violin', 'a violin', '🎻'), o('ukulele', 'a ukulele', '🪕'), o('banjo', 'a banjo', '🪕')],
    [o('trumpet', 'a trumpet', '🎺'), o('saxophone', 'a saxophone', '🎷'), o('trombone', 'a trombone', '🎺'), o('tuba', 'a tuba', '📯')],
    [o('umbrella', 'an umbrella', '☂️'), o('cane', 'a walking cane', '🦯'), o('broom', 'a broom', '🧹'), o('rod', 'a fishing rod', '🎣'), o('mop', 'a mop', '🧽')],
    [o('hammer', 'a hammer', '🔨'), o('wrench', 'a wrench', '🔧'), o('saw', 'a saw', '⚙️'), o('axe', 'an axe', '🪓')],
    [o('suitcase', "a suitcase", '🧳'), o('bucket', "a bucket", '🛢️'), o('basket', "a picnic basket", '🧺'), o('birdcage', "a birdcage", '🐦'), o('lantern', "a lantern", '🏮')],
    [o('racket', "a tennis racket", '🎾'), o('bat', "a baseball bat", '⚾'), o('golfclub', "a golf club", '⛳'), o('hockeystick', "a hockey stick", '🏒'), o('pan', "a frying pan", '🍳')],
  ]),
  cat('pet', 'Pet', '{Who} had {v} along.', [
    [o('cat', 'a cat', '🐈'), o('dog', 'a dog', '🐕'), o('fox', 'a fox', '🦊'), o('rabbit', 'a rabbit', '🐇')],
    [o('mouse', 'a mouse', '🐁'), o('hamster', 'a hamster', '🐹'), o('hedgehog', 'a hedgehog', '🦔'), o('squirrel', 'a squirrel', '🐿️')],
    [o('parrot', 'a parrot', '🦜'), o('chicken', 'a chicken', '🐔'), o('duck', 'a duck', '🦆'), o('owl', 'an owl', '🦉')],
    [o('snake', 'a snake', '🐍'), o('lizard', 'a lizard', '🦎'), o('turtle', 'a turtle', '🐢'), o('frog', 'a frog', '🐸')],
    [o('pig', "a pig", '🐖'), o('sheep', "a sheep", '🐑'), o('goat', "a goat", '🐐'), o('cow', "a small cow", '🐄')],
    [o('crab', "a crab", '🦀'), o('spider', "a big spider", '🕷️'), o('snail', "a snail", '🐌'), o('octopus', "an octopus", '🐙')],
  ]),
  cat('shoes', 'Shoes', '{Who} was wearing {v}.', [
    [o('boots', 'cowboy boots', '👢'), o('rainboots', 'rain boots', '🥾'), o('hikingboots', 'hiking boots', '🥾'), o('kneeboots', 'knee-high boots', '👢')],
    [o('sneakers', 'sneakers', '👟'), o('heels', 'high heels', '👠'), o('sandals', 'strappy sandals', '👡'), o('flipflops', 'flip-flops', '🏖️')],
    [o('skates', 'ice skates', '⛸️'), o('rollers', 'roller skates', '🛹'), o('flippers', 'swim flippers', '🤿'), o('clownshoes', 'giant clown shoes', '🤡'), o('slippers', 'bunny slippers', '🐰')],
    [o('barefeet', "no shoes at all", '🦶'), o('stripedsocks', "striped socks and no shoes", '🧦'), o('ballet', "ballet slippers with ribbons", '🩰'), o('clogs', "wooden clogs", '👞')],
  ]),
  cat('face', 'Face', '{Who} had {v}.', [
    [o('beard', 'a long beard', '🧔'), o('mustache', 'a curly mustache', '👨'), o('goatee', 'a pointy goatee', '🐐'), o('stubble', 'scruffy stubble', '🧔'), o('sideburns', 'bushy sideburns', '🦁')],
    [o('clown', 'a red clown nose', '🔴'), o('cheekstar', 'a star painted on one cheek', '⭐'), o('freckles', 'lots of freckles', '🟤'), o('mole', 'a big mole on the chin', '⚫'), o('scar', 'a scar across one cheek', '🩹')],
    [o('fangs', "vampire fangs", '🧛'), o('tongue', "their tongue sticking out", '😛'), o('gaptooth', "a missing front tooth", '🦷'), o('bubblegum', "a big bubble of gum", '🍬')],
  ]),
  cat('ride', 'Ride', '{Who} got away on {v}.', [
    [o('bike', 'a bicycle', '🚲'), o('tricycle', 'a tricycle', '🚲'), o('unicycle', 'a unicycle', '🎪'), o('tandem', 'a tandem bike', '🚴')],
    [o('scooter', 'a kick scooter', '🛴'), o('skateboard', 'a skateboard', '🛹'), o('pogo', 'a pogo stick', '🦘'), o('hoverboard', 'a hoverboard', '🛹')],
    [o('sled', 'a sled', '🛷'), o('skis', 'a pair of skis', '🎿'), o('snowboard', 'a snowboard', '🏂'), o('snowmobile', 'a snowmobile', '❄️')],
    [o('canoe', 'a canoe', '🛶'), o('rowboat', 'a rowing boat', '🚣'), o('surfboard', 'a surfboard', '🏄'), o('kayak', 'a kayak', '🛶')],
    [o('hotair', "a hot air balloon", '🎈'), o('carpet', "a flying carpet", '🧞'), o('rocket', "a rocket", '🚀'), o('witchbroom', "a flying broomstick", '🧹')],
    [o('cart', "a shopping cart", '🛒'), o('wheelbarrow', "a wheelbarrow", '🌱'), o('stroller', "a baby stroller", '👶'), o('wagon', "a little red wagon", '🔴')],
  ]),
  cat('snack', 'Snack', '{Who} was eating {v}.', [
    [o('icecream', 'an ice cream cone', '🍦'), o('donut', 'a donut', '🍩'), o('cupcake', 'a cupcake', '🧁'), o('lollipop', 'a swirly lollipop', '🍭'), o('cookie', 'a cookie', '🍪')],
    [o('pizza', 'a slice of pizza', '🍕'), o('hotdog', 'a hot dog', '🌭'), o('burger', 'a burger', '🍔'), o('taco', 'a taco', '🌮'), o('pretzel', 'a pretzel', '🥨')],
    [o('banana', 'a banana', '🍌'), o('apple', 'an apple', '🍎'), o('watermelon', 'a slice of watermelon', '🍉'), o('pear', 'a pear', '🍐')],
    [o('popcorn', "a bucket of popcorn", '🍿'), o('fries', "a box of fries", '🍟'), o('noodles', "a box of noodles", '🥡'), o('soda', "a soda with a straw", '🥤')],
    [o('carrot', "a carrot", '🥕'), o('corn', "corn on the cob", '🌽'), o('kebab', "a kebab on a stick", '🍢'), o('icepop', "an ice pop", '🧊')],
  ]),
  cat('neck', 'Neck', '{Who} was wearing {v}.', [
    [o('scarf', "a long scarf", '🧣'), o('bowtie', "a big bow tie", '🎀'), o('necktie', "a necktie", '👔'), o('bandana', "a bandana", '🤠')],
    [o('pearls', "a pearl necklace", '📿'), o('medal', "a medal on a ribbon", '🏅'), o('camera', "a camera on a strap", '📷'), o('whistle', "a whistle on a string", '😗'), o('cowbell', "a cowbell", '🔔')],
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
  'Agnes Thorn',
  'Basil Crook',
  'Clementine Hush',
  'Dmitri Lake',
  'Edie Marlow',
  'Fergus Bright',
  'Goldie Plum',
  'Horatio Fern',
  'Isla Quick',
  'Jasper Knott',
  'Kit Larkspur',
  'Lionel Drizzle',
  'Mabel Storm',
  'Nadia Winterbourne',
  'Otis Pennyworth',
  'Prudence Vane',
  'Quentin Ash',
  'Rhoda Silk',
  'Sebastian Crumb',
  'Tallulah Reef',
  'Ursula Pike',
  'Vincent Hollow',
  'Winnie Tuck',
  'Yusuf Rain',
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
    "The wedding planner was found dead inside the biggest cake.",
    "The night clerk was found dead at Hotel Marlow. All the keys were missing.",
    "A film star was found dead in her own trailer, in full costume.",
    "The clockmaker was found dead at exactly midnight.",
    "A gardener was found dead in the middle of the hedge maze.",
    "The auctioneer was found dead just after “going, going”.",
    "The hypnotist was found dead. Nobody in the audience remembers a thing.",
    "The ferry captain was found dead halfway across the lake.",
    "A mattress salesman was found dead. For an hour, everyone thought he was demonstrating.",
    "The organist was found dead, still leaning on one very low note.",
    "A birdwatcher was found dead in the wrong bird hide.",
    "The ice sculptor was found dead, and the weapon has melted.",
    "The opera singer was found dead during the applause. It took a while to notice.",
    "A beekeeper was found dead, and the bees have hired a lawyer.",
    "The puppet show’s narrator was found dead behind the curtain.",
    "The hotel pianist was found dead under the piano. The tip jar was empty.",
    "A taxidermist was found dead, and very well preserved.",
    "The lottery host was found dead before the last number was drawn.",
    "A mime was found dead inside a box nobody else can see.",
    "The town historian was found dead. It’s all in the past now.",
    "The cheese judge was found dead between the brie and the blue.",
    "A stuntman was found dead on the one day he wasn’t doing a stunt.",
    "The museum guide was found dead on her own tour. It got five stars.",
    "A fortune teller was found dead. She had cancelled her afternoon.",
    "The elevator operator was found dead between floors.",
    "A romance novelist was found dead two pages from the end.",
    "The bowling champion was found dead in lane seven.",
    "A weather presenter was found dead under a very small cloud.",
    "The sommelier was found dead in the cellar. Notes of almond.",
    "The model railway club’s chairman was found dead, and the trains are still running.",
    "A perfume maker was found dead, and it smells like a cover-up.",
    "The zookeeper was found dead. The parrot keeps repeating one name.",
    "A yoga teacher was found dead in corpse pose. The class waited politely.",
    "The quiz host was found dead. The answer was on the card.",
    "A deep-sea diver was found dead in a dry bathtub.",
    "The candle maker was found dead at both ends of the day.",
    "A librarian was found dead in the silent section. Nobody said a word.",
    "The tailor was found dead, and the suit doesn’t fit the story.",
    "A sword swallower was found dead. It was not the sword.",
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
    "Somebody ate the wedding cake from the inside out.",
    "The school’s giant calculator is missing. It doesn’t add up.",
    "All the piano’s black keys were stolen before the concert.",
    "Someone replaced the statue in the square with a very patient mime.",
    "The bakery’s sourdough starter, aged 100, has been kidnapped.",
    "The zoo’s penguins are fine, but all of their fish are gone.",
    "The town’s only roundabout has been rolled away.",
    "Someone stole the last page of every book in the shop.",
    "The snow globe museum has been robbed, and it’s still snowing.",
    "The mayor’s portrait now has a mustache, and the pen is missing.",
    "The bouncy castle was let down, and the plug is gone.",
    "Every garden gnome on Elm Street vanished overnight.",
    "The town’s biggest pumpkin has rolled off somewhere, and nobody heard a thing.",
    "Someone let all the air out of the parade balloons.",
    "The school play’s only donkey costume is missing its front half.",
    "Someone has eaten every purple candy in the shop.",
    "The ice rink’s ice has been stolen, one cube at a time.",
    "The orchestra’s triangle is missing, and it was their best player.",
    "Somebody painted the town’s white fence, but only one side.",
    "The spelling bee trophy has vanished. So has the person who engraved it.",
    "The pirate museum’s parrot has been swapped for a very quiet chicken.",
    "All the left shoes are gone from the bowling alley.",
    "Someone switched every sign in the maze.",
    "The magician’s rabbit has checked itself into a hotel.",
    "The village scarecrow has a new hat, and the mayor doesn’t.",
    "Someone took the bell out of the ice cream truck on the hottest day of the year.",
    "The puzzle shop’s 5,000-piece jigsaw is missing exactly one piece.",
    "Every rubber duck in the duck race finished at the same time.",
    "The lighthouse bulb has been replaced with a disco ball.",
    "Somebody taught the parrot at the bank everyone’s passwords.",
    "The king’s crown at the wax museum is now made of cheese.",
    "Someone untied every shoelace at the marathon.",
    "The giant marshmallow has gone from the campfire festival, and so has the campfire.",
    "The dog show’s winner turned out to be two cats in a coat.",
    "Someone has been moving the finish line.",
    "The town’s oldest tree is wearing a very suspicious sweater.",
    "All the socks at the laundromat have been paired. Nobody does that.",
    "The merry-go-round is missing a horse, and there are hoofprints.",
    "Somebody swapped the salt and the sugar at the pancake breakfast.",
  ],
};
