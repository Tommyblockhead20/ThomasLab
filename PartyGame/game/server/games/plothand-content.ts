// Plot Hand content: story prompts and minigame word lists. All original.

export const PROMPTS_FAMILY = [
  'The worst wedding in recorded history',
  "The president's first day, which did not go well",
  'A family vacation that ended up on the evening news',
  "The world's least qualified superhero",
  'How humanity accidentally lost the moon',
  'The science fair project that got out of hand',
  'A job interview at a very strange company',
  'The night the zoo animals unionised',
  'Grandma’s secret life, finally revealed',
  'The cooking show where everything went wrong',
  'A pirate joins a choir and keeps singing directions to buried treasure',
  'The haunted house that was mostly just rude',
  'The school play that changed the town forever',
  "A robot's first day as a substitute teacher",
  'The great office birthday cake disaster',
  'Why the neighbors moved out in the middle of the night',
  'An ordinary Tuesday at the supermarket, until it wasn’t',
  'The detective who solved the wrong crime',
  'The world championship of competitive napping',
  'A dragon tries to return something without a receipt',
  'The time the town mascot went missing',
  'The museum heist planned by toddlers',
  'Two rival food trucks get booked for the same tiny wedding',
  'Camping, as told by the bear',
  "The wizard's apprentice has one job",
  'The first alien to visit a timeshare presentation',
  'The fire drill nobody will ever talk about',
  'The prophecy turned out to be a typo',
  'A town elects a scarecrow mayor and has to follow its first rule',
  'A baker reads a note hidden inside a loaf and closes the shop for the day',
  'The library’s return slot starts sending books back with handwritten replies',
  'A marching band follows the wrong car and ends up at a llama show',
  'An airport snow globe shakes itself every time a suitcase goes missing',
  'A babysitter must return a borrowed goat before the doorbell rings',
  'A janitor finds a key that only works when nobody is watching',
  'The school’s lost-and-found starts lending out things nobody has lost yet',
  'A gardener enters a flower show with a plant that keeps changing pots',
  'A ferry captain has to get a parade float across before the tide turns',
  'A dentist discovers a tooth that squeaks a different note every day',
  'A toy train brings a tiny passenger who demands a real ticket',
  'Two kids build a lemonade stand across the only path a parade can take',
  'A drummer loses a drumstick and borrows the conductor’s baton',
  'The first person to finish a jigsaw puzzle finds tomorrow’s newspaper in it',
  'A recipe swap leaves a soup contest with six bowls of pudding',
  'The town hires an owl to wake everyone up and forgets it sleeps all day',
  'A tap dancer has to deliver a message without waking the museum guard',
  'A store mannequin pulls the fire alarm every time someone dresses it in plaid',
  'An amateur magician must explain why every envelope opens onto the same room',
  'A school bus arrives at a spelling bee with a duck in the driver’s seat',
  'A mountain guide follows footprints that get smaller with each step',
  'A house painter opens a can that changes color when someone whistles',
  'A new crossing guard has to guide a parade of turtles across town',
  'A baker’s bread rises so high that the bakery can’t open its door',
  'A fisherman pulls up a lunchbox with a note asking for dessert',
  'A neighborhood puts up a fence and discovers it has trapped the mail carrier',
  'A sled race begins on the one hill where snow refuses to stick',
  'A puppet asks the audience to help it get its puppeteer back',
  'A repair shop can fix anything except the bell above its own door',
];

export const PROMPTS_MATURE = [
  'The bachelor party stripper turns out to be the groom’s high school teacher',
  'A one-night stand that accidentally becomes a cross-country road trip',
  'Two exes hook up at their own divorce party',
  'The sex shop’s worst customer service call',
  'A swingers’ party where every couple brought the same casserole',
  'A honeymoon suite with paper-thin walls and very loud neighbors',
  'The OnlyFans account a whole small town secretly subscribes to',
  'A booty call that shows up at the wrong apartment',
  'Someone has to explain the sex toy in their luggage to airport security',
  'A strip club’s employee of the month speech',
  'A couple’s safe word is accidentally the name of their boss',
  'The morning after a threesome, nobody remembers whose apartment it is',
  'A nude beach hosts its first formal wedding',
  'A sexting mix-up reaches the family group chat',
  'A wildly overconfident man’s first time trying to find the G-spot',
  'The motel where every room has a mirror on the ceiling',
  'A dominatrix running a parent-teacher conference',
  'Getting caught hooking up in a dressing room',
  'A kinky roleplay goes wrong when the pizza guy actually arrives',
  'The walk of shame through the entire wedding brunch',
];

/** Category lists for odd-one-out. */
export const CATEGORIES: Record<string, string[]> = {
  animals: w('goat llama otter badger walrus pigeon ferret moose hamster lobster penguin koala'),
  foods: w('pickle waffle burrito lasagna pancake pretzel noodle muffin taco omelet bagel nacho'),
  colors: w('crimson teal violet amber maroon indigo scarlet beige magenta turquoise'),
  weather: w('drizzle blizzard tornado hail fog sleet monsoon heatwave thunder breeze'),
  vehicles: w('tractor canoe scooter tram minivan yacht glider bulldozer limo kayak'),
  instruments: w('tuba kazoo banjo cello harp flute oboe ukulele trombone bagpipes'),
  furniture: w('sofa dresser stool bookcase ottoman futon wardrobe recliner bench desk'),
  body: w('elbow ankle knuckle eyebrow nostril shin earlobe kneecap chin wrist'),
  jobs: w('plumber dentist janitor pilot florist barber lawyer baker chef tailor'),
};

/** Extra common words for the word-building and word-search puzzles. */
export const EXTRA_WORDS = w(`
  able acid aged also area army away baby back bake ball band bank barn base bath bead beam bean bear
  beat beef beer bell belt bend best bike bird bite blue boat body bold bolt bone book boot born boss
  bowl bread brick bride brush cage cake calm camp cane card care cart case cash cast cave chalk chain
  chair charm cheek chest chin chip city clam clap claw clay clip clock cloud club coal coat code coin
  cold cone cook cool cord corn cost crab crew crib crop crow cube cups cure dare dark dart date dawn
  deal dear deck deer desk dial dice dime dine dirt dish dive dock doll dome door dose dove down drag
  draw drip drop drum duck dust each earn east easy edge face fact fade fail fair fake fame farm fast
  fate fear feet fern file film find fine fire firm fish fist flag flap flat flea flip flop foam fold
  folk food fool foot fork form fort fowl frog fuel full fund game gate gear gift girl glad glow glue
  goal goat gold golf gown grab gram grin grip grow gull hair half hall hand harp hate hawk head heal
  heap heat herb hero hide hill hint hive hold hole home hood hook hoop horn hose host hour hump hunt
  idea iron item jail jazz jest joke jump junk keen kick kids kind king kiss kite knee knot lace lady
  lake lamb lamp land lane lark lawn lead leaf leak lean leap lens lime line lint lion list load loaf
  lock loft long loop lord lost loud luck lump lung mail main mane mask mast meal meat melt mild milk
  mill mind mine mint mist mitt moat mold mole moon moss moth mule nail name neck nest news nose note
  oath oven pace pack page pail pain pair palm park part path peak pear peel pest pet pick pier pile
  pine pink pipe plan plot plum poem pole pond pony pool pork pose post pout pump race rack raft rage
  rail rain rake ramp rate reef rest rice ride ring riot road roar robe rock role roof room root rope
  rose ruby rule rust sack safe sage sail salt sand seal seat seed shed ship shoe shop shot side sign
  silk sink site skin skip slab sled slug snow soap sock sofa soil song soup spot star stem step stew
  suit swan tail tale tank tape team tent tide tile time tire toad toast tone tool tour town trap tray
  tree trip tube tuna twig vase vest vine vote wade wage wand ward warm wave weed well whip wick wife
  wind wine wing wire wise wolf wood wool word worm yard yarn year yell yoga zone
  apple beach bench blade blank bloom board brain brand brave candy chalk charm cheap cider climb clown
  cocoa coral crane crate cream crown dance diner donut dream drink eagle fable feast field flame float
  flute frost fruit ghost giant glass glove grape grass heart honey horse house jelly juice knife lemon
  light llama lunch magic mango march melon metal money motel mouse music night ocean onion opera otter
  panda paint party pasta peach pearl piano pilot pizza plane plant plate queen quilt radio ranch river
  robot roast salad scarf shark sheep shell skate skirt slime smile snack snake space spoon squid stage
  steak stone storm sugar sushi table tiger toast towel tower train truck tulip uncle vapor whale wheat
  witch world zebra
`);

function w(s: string) {
  return s.trim().split(/\s+/);
}
