// Barely Drawn prompts. Server-only: prompts are secret until each reveal.
//
// Format: one prompt per line, "answer|alias|alias". Aliases are other names a fair guesser might use.
// Easy (100): one recognisable thing. Medium (150): a thing doing something, or two things together.
// Hard (200): an idea, expression or situation you have to be clever to draw with little ink.

export interface Prompt {
  key: string;
  text: string;
  aliases: string[];
  value: 100 | 150 | 200;
  mature?: boolean;
}

const EASY = `
snail
cactus
umbrella|parasol
lighthouse
anchor
ladder
volcano
key
mushroom|toadstool
igloo
kite
octopus|octopuses
pineapple
toothbrush
light bulb|lightbulb|bulb
spider
whale
skateboard
padlock|pad lock
hourglass|sand timer
tornado|twister
hot air balloon|hot-air balloon
cupcake|fairy cake
tent
saxophone|sax
crab
windmill
anvil
trophy|trophy cup
hammock
fishbowl|fish bowl|goldfish bowl
scissors
bicycle|bike
bridge
castle
dice|die
giraffe
helicopter|chopper
jellyfish
lollipop|sucker
magnet
paperclip|paper clip
parachute
penguin
pyramid
rocket|spaceship|rocket ship
sailboat|sailing boat
scarecrow
snowman
spatula
teapot|tea pot
telescope
traffic light|stoplight|stop light
treasure chest|treasure box
unicorn
waffle
watermelon
wheelbarrow
wrench|spanner
zipper|zip
bowling pin|skittle
stethoscope
fire hydrant|hydrant
mailbox|letterbox|postbox
headphones|head phones
microphone|mic
roller skate|rollerskate|quad skate
alarm clock|clock with bells
campfire|camp fire
paper airplane|paper plane
yo-yo|yoyo
mermaid
traffic cone|road cone
rainbow
kangaroo
piggy bank|coin bank
acorn
accordion
baseball bat|bat
binoculars|field glasses
birdcage|bird cage
boomerang
candle
canoe
carrot
cheese grater|grater
chess knight|knight chess piece
clam
comb
crutch
dandelion
doorbell|door bell
bell pepper|sweet pepper|capsicum
drum
dumbbell|hand weight
feather
flashlight|torch
flamingo
garden rake|rake
golf club
harmonica|mouth organ
hedgehog
iron|clothes iron
jigsaw puzzle piece|puzzle piece|jigsaw piece
ladybug|ladybird|lady beetle
lantern
leaf
mitten
mop
mousetrap|mouse trap
paint roller
pretzel
watering can|wateringcan
rolling pin
rubber duck|rubber ducky|rubber duckie
safety pin
seashell|sea shell
seesaw|see saw|teeter totter
sieve|strainer
slingshot|catapult
snorkel
squirrel
stapler
tulip
violin|fiddle
wagon|pull wagon
`;

const MEDIUM = `
melting snowman|snowman melting|snowman that is melting
haunted house|ghost house
shark fin|shark's fin
dog walking a person|dog walking human|dog walking its owner
traffic jam|gridlock
sinking ship|ship sinking|sinking boat
birthday cake|birthday cakes
message in a bottle|bottle message|letter in a bottle
desert island|deserted island
flat tire|flat tyre|puncture
leaky faucet|leaky tap|dripping tap|dripping faucet
first place|first prize
broken heart|heartbreak
moon landing|man on the moon|astronaut on the moon
shooting star|falling star|meteor
treehouse|tree house
sandcastle|sand castle
hammerhead shark|hammerhead
bird nest|bird's nest
cat on a laptop|cat on a computer
bubble bath|foamy bath
ice cream truck|ice cream van
roller coaster|rollercoaster
juggling|juggler
haircut|getting a haircut
sunburn|sunburnt
quicksand
avalanche
eclipse|solar eclipse
pillow fight
snow globe|snowglobe
crop circle|crop circles
ghost in the closet|ghost in the wardrobe
tug of war
high five|high-five|high fiving
tightrope|tightrope walker|tightrope walking|tightrope walk
road trip
lemonade stand
open book|opened book
wedding cake
spider web|cobweb|spiderweb
ant carrying a leaf|ant with a leaf
bear in a hammock|bear lying in a hammock
bird stealing french fries|seagull stealing chips|seagull stealing fries
canoe stuck on a rock|canoe stranded on a rock
book with a bite taken out|book with a bite mark
cactus in a boot|cactus growing in a boot
car with a trailer|car towing a trailer
catching a snowflake on your tongue|catching a snowflake with your tongue
chicken crossing the road|chicken crossing a street
crab playing drums|crab drumming
crocodile using a toothbrush|crocodile brushing its teeth
dog burying a bone|dog digging up a bone
clown dropping popcorn|clown spilling popcorn
duck in a puddle|duck splashing in a puddle
diver finding a pearl|scuba diver finding a pearl
fish jumping over a boat|fish leaping over a boat
empty swing in the rain|empty swing in a downpour
frog with an umbrella|frog holding an umbrella
fountain full of coins|coins in a fountain
goat on a seesaw|goat riding a teeter totter
glasses on top of a head|glasses on someone's head
goose carrying a purse|goose with a handbag
hamster on a wheel|hamster running in a wheel
hand reaching into a cookie jar|taking a cookie from a cookie jar
horse in roller skates|roller skating horse
kite caught in a tree|kite stuck in a tree
kangaroo delivering mail|kangaroo mail carrier
lizard using binoculars|lizard looking through binoculars
lightning striking a tree|lightning hitting a tree
mitten hanging on a clothesline|mitten on a clothesline
mouse hiding under a teacup|mouse under a teacup
octopus playing a piano|octopus pianist
piano inside a moving van|piano in a moving truck
owl reading a book|owl with a book
pizza delivery at the door|pizza delivery at a front door
parrot in a chef hat|parrot wearing a chef's hat
sandwich inside a lunchbox|sandwich in a lunch box
penguin riding a scooter|penguin on a scooter
snake wrapped around a lamppost|snake coiled around a street lamp
rabbit in a wheelbarrow|bunny riding in a wheelbarrow
raccoon opening a trash can|raccoon in a rubbish bin
robot watering a plant|robot gardening
seal balancing a ball|seal with a ball
shark in a bathtub|shark in the bath
slug leaving a slime trail|slug with a slime trail
snail carrying a suitcase|snail with luggage
spider on a typewriter|spider typing
teddy bear inside a gift box|teddy bear in a present
train crossing a bridge|train on a bridge
zebra in a sleeping bag|zebra inside a sleeping bag
`;

const HARD = `
cold shoulder|giving the cold shoulder
brain freeze|ice cream headache
butterflies in your stomach|butterflies in stomach|butterflies in my stomach
writer's block|writers block
the elephant in the room|elephant in the room
couch potato
piece of cake|slice of cake
time flies
raining cats and dogs
early bird|early bird gets the worm
night owl
spill the beans|spilled the beans
break the ice|ice breaker|icebreaker
under the weather|sick
hot potato
gravity
echo
static electricity|static
running late|being late
low battery|battery low|dying battery|phone dying|almost dead battery
power nap|nap
food coma
glass half full|half full
tip of the iceberg|iceberg tip
hangry
dead end
stage fright|fear of performing
deep breath
a needle in a haystack|needle in haystack
barking up the wrong tree|bark up the wrong tree
backseat driver|back seat driver
biting off more than you can chew|bite off more than you can chew
bridge to nowhere|bridge that goes nowhere
checking the back of your head in a mirror|using two mirrors to see your hair
chasing your tail|chasing its tail|tail chasing
counting sheep to fall asleep|counting sheep
crowded elevator|packed elevator|crowded lift
dinner by candlelight|candlelit dinner|candlelight dinner
domino effect|falling dominoes|domino chain
falling asleep on the bus|sleeping on a bus
fighting over the last slice|arguing over the last slice
fishing for compliments|fish for compliments
fish out of water|fish on dry land
forgotten umbrella in a downpour|caught in the rain without an umbrella
getting your sleeve caught in a door|sleeve stuck in a door
hanging by a thread|dangling by a thread
hearing a pin drop|you could hear a pin drop
jumping through hoops|jump through hoops
letting the cat out of the bag|let the cat out of the bag
light at the end of the tunnel|light at the tunnel's end
making a mountain out of a molehill|mountain out of a molehill
missing the bus|missed the bus
out on a limb|going out on a limb
overstuffed suitcase|suitcase that won't close
passing the torch|handing over a torch
pie in the sky|pie in the clouds
pulling a rabbit out of a hat|rabbit from a hat|rabbit out of a hat
putting the cart before the horse|cart before the horse
reaching for the stars|reach for the stars
seeing a face in the clouds|face in a cloud
spinning too many plates|spinning plates|plate spinning
square peg in a round hole|square peg round hole
stuck in a revolving door|trapped in a revolving door
trying to carry all the groceries at once|carrying too many grocery bags
walking on eggshells|walk on eggshells
working against the clock|racing against the clock
water under the bridge|water under a bridge
wearing your heart on your sleeve|heart on your sleeve
`;

const MATURE = `
boobs|breasts|tits|100
penis|dick|cock|100
butt crack|plumber's crack|100
thong|g-string|100
condom|100
vibrator|100
dildo|100
lingerie|100
hickey|love bite|100
whip|riding crop|100
eggplant emoji|eggplant|100
peach emoji|100
morning wood|150
strip club|150
stripper pole|pole dancing|150
lap dance|150
handcuffs on a bed|fuzzy handcuffs|150
skinny dipping|150
nude beach|nudist beach|150
sex swing|150
dominatrix|150
spanking|150
nipple tassels|pasties|150
sexting|150
strip poker|150
body shots|150
blow-up doll|sex doll|150
walk of shame|200
sixty-nine|69|200
doggy style|200
missionary position|200
one-night stand|200
booty call|200
threesome|200
mile high club|200
getting walked in on|caught in the act|200
happy ending massage|happy ending|200
`;

function parse(block: string, value: Prompt['value'], mature = false): Prompt[] {
  return block
    .trim()
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|');
      let v = value;
      if (mature && /^\d+$/.test(parts[parts.length - 1])) v = Number(parts.pop()) as Prompt['value'];
      const [text, ...aliases] = parts;
      return { key: text, text, aliases, value: v, mature: mature || undefined };
    });
}

export const PROMPTS: Prompt[] = [
  ...parse(EASY, 100),
  ...parse(MEDIUM, 150),
  ...parse(HARD, 200),
  ...parse(MATURE, 150, true),
];

