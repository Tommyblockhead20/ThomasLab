// Barely Drawn lookalike decoys. Server-only.
//
// Every prompt has one or two decoys pitched at the same difficulty that a sparse drawing of it could also
// pass for: a slug next to a snail, "eavesdropping" next to "hearing a pin drop". In the multiple-choice modes
// each drawn prompt brings one of its lookalikes into the line-up, so you can't spot the real answer by
// which entries look like the easy or hard ones, and a lazy drawing is genuinely ambiguous.
// Format: "prompt|decoy|decoy".

const LIST = `
snail|slug|hermit crab
cactus|aloe plant|saguaro in a pot
umbrella|parasol hat|beach umbrella
lighthouse|water tower|rocket on a pad
anchor|grappling hook|pickaxe
ladder|train tracks|step stool
volcano|geyser|smoking chimney
key|bottle opener|skeleton key ring
mushroom|umbrella stand|jellyfish lamp
igloo|snow fort|dome tent
kite|stingray|diamond sign
octopus|squid|jellyfish
pineapple|hand grenade|pine cone
toothbrush|hairbrush|mascara wand
light bulb|hot air lamp|onion
spider|tick|crab
whale|submarine|walrus
skateboard|surfboard|snowboard
padlock|handbag|kettlebell
hourglass|bow tie|egg timer
tornado|whirlpool|ice cream cone
hot air balloon|blimp|bunch of balloons
cupcake|muffin|jellyfish
tent|teepee|pyramid
saxophone|trumpet|tuba
crab|lobster|scorpion
windmill|ceiling fan|pinwheel
anvil|cash register|bathroom scale
trophy|goblet|vase
hammock|swing|banana
fishbowl|snow globe|crystal ball
scissors|pliers|tweezers
bicycle|unicycle|scooter
bridge|rainbow|dam
castle|sandcastle|chess rook
dice|sugar cube|ice cube
giraffe|llama|ostrich
helicopter|drone|dragonfly
jellyfish|squid|ghost
lollipop|magnifying glass|ping pong paddle
magnet|horseshoe|tuning fork
paperclip|safety pin|spring
parachute|jellyfish|umbrella
penguin|puffin|bowling pin
pyramid|tent|traffic cone
rocket|firework|missile
sailboat|pirate ship|surfboard with a sail
scarecrow|snowman with a hat|cowboy
snowman|stack of plates|bowling pin
spatula|fly swatter|paddle
teapot|watering can|gravy boat
telescope|cannon|periscope
traffic light|abacus|stack of coins
treasure chest|suitcase|mailbox
unicorn|narwhal|pony
waffle|tic-tac-toe grid|window screen
watermelon|beach ball|melon slice smile
wheelbarrow|shopping cart|wagon
wrench|bottle opener|hammer
zipper|train tracks|stitches
bowling pin|baby bottle|vase
stethoscope|headphones|jump rope
fire hydrant|parking meter|robot
mailbox|birdhouse|lunchbox
headphones|earmuffs|stethoscope
microphone|ice cream cone|torch
roller skate|ice skate|boot
alarm clock|stopwatch|compass
campfire|bonfire|fireplace
paper airplane|dart|origami crane
yo-yo|spinning top|pocket watch
mermaid|fish|seal
traffic cone|party hat|carrot
rainbow|bridge|smile
kangaroo|rabbit|dinosaur
piggy bank|watering can|pig
acorn|hazelnut|chestnut
accordion|bellows|folding fan
baseball bat|rolling pin|club
binoculars|opera glasses|goggles
birdcage|lantern|chandelier
boomerang|banana|hockey stick
candle|lipstick|firework
canoe|kayak|banana
carrot|parsnip|traffic cone
cheese grater|lantern|skyscraper
chess knight|seahorse|horse head
clam|taco|seashell
comb|fork|zipper
crutch|slingshot|ski pole
dandelion|cotton candy|firework
doorbell|light switch|intercom
bell pepper|tomato|apple
drum|bucket|cake
dumbbell|bone|barbell
feather|leaf|quill
flashlight|microphone|desk lamp
flamingo|heron|stork
garden rake|fork|comb
golf club|hockey stick|cane
harmonica|sandwich|bar of soap
hedgehog|porcupine|cactus
iron|sailboat|clothes steamer
jigsaw puzzle piece|cookie|map tile
ladybug|beetle|strawberry
lantern|birdcage|jar of fireflies
leaf|feather|fish
mitten|sock|oven glove
mop|broom|wig on a stick
mousetrap|cheese|tripwire
paint roller|lint roller|rolling pin
pretzel|knot|infinity sign
watering can|teapot|kettle
rolling pin|baseball bat|paint roller
rubber duck|swan|chick
safety pin|paperclip|brooch
seashell|fan|clam
seesaw|scale|lever
sieve|tennis racket|colander
slingshot|crutch|tuning fork
snorkel|straw|periscope
squirrel|chipmunk|fox
stapler|hole punch|crocodile
tulip|rose|crown
violin|cello|guitar
wagon|shopping cart|wheelbarrow
melting snowman|melting ice cream|puddle with a carrot
haunted house|cobweb mansion|ghost in an attic
shark fin|dolphin leaping|sail on the water
dog walking a person|horse riding a person|kid flying a kite
traffic jam|car wash queue|parade
sinking ship|iceberg ahead|ship in a storm
birthday cake|wedding cake slice|candle on a muffin
message in a bottle|letter in an envelope|ship in a bottle
desert island|oasis|lonely cactus
flat tire|deflated balloon|punctured beach ball
leaky faucet|dripping icicle|rain cloud indoors
first place|winner's podium|gold medal
broken heart|cracked egg|heart bandage
moon landing|planting a flag on a mountain|astronaut floating
shooting star|comet|falling firework
treehouse|birdhouse|house on stilts
sandcastle|snow fort|sand angel
hammerhead shark|stingray|swordfish
bird nest|basket of eggs|bird on a branch
cat on a laptop|cat in a box|dog on the sofa
bubble bath|hot tub|foam party
ice cream truck|food truck|ice cream cart
roller coaster|water slide|ski jump
juggling|plate spinning|throwing confetti
haircut|shaving|combing hair
sunburn|sun tan lines|fever
quicksand|swamp|sinking in snow
avalanche|landslide|snowball fight
eclipse|full moon|sunset
pillow fight|snowball fight|feather storm
snow globe|fishbowl|crystal ball
crop circle|maze|mowed lawn pattern
ghost in the closet|monster under the bed|skeleton in a wardrobe
tug of war|three-legged race|rope swing
high five|fist bump|handshake
tightrope|balance beam|walking a plank
road trip|camping trip|bus tour
lemonade stand|bake sale|ice cream stand
open book|laptop|map
wedding cake|layer cake|stack of pancakes
spider web|dream catcher|fishing net
ant carrying a leaf|ant carrying a crumb|caterpillar on a leaf
bear in a hammock|sloth in a tree|bear in a bathtub
bird stealing french fries|seagull stealing a sandwich|pigeon eating bread
canoe stuck on a rock|boat on a sandbar|car stuck in mud
book with a bite taken out|apple with a bite taken out|cookie with a bite taken out
cactus in a boot|flower in a teapot|plant in a shoe
car with a trailer|truck towing a boat|bike with a basket
catching a snowflake on your tongue|catching rain in a cup|blowing a bubble
chicken crossing the road|duck crossing the road|turtle crossing the road
crab playing drums|frog playing guitar|lobster playing piano
crocodile using a toothbrush|hippo brushing teeth|shark at the dentist
dog burying a bone|squirrel burying a nut|dog digging a hole
clown dropping popcorn|kid dropping ice cream|waiter dropping a tray
duck in a puddle|pig in mud|frog in a pond
diver finding a pearl|pirate finding treasure|diver meeting a fish
fish jumping over a boat|dolphin jumping through a hoop|salmon jumping a waterfall
empty swing in the rain|empty bench in the snow|swing in the wind
frog with an umbrella|duck in rain boots|cat with an umbrella
fountain full of coins|wishing well|piggy bank overflowing
goat on a seesaw|goat on a rooftop|sheep on a swing
glasses on top of a head|sunglasses on a dog|hat on a snowman
goose carrying a purse|duck wearing a hat|cat carrying a briefcase
hamster on a wheel|mouse in a maze|person on a treadmill
hand reaching into a cookie jar|hand in a candy bowl|paw in a fishbowl
horse in roller skates|cow on skis|pig on a skateboard
kite caught in a tree|balloon caught in a tree|cat stuck in a tree
kangaroo delivering mail|pelican delivering mail|dog delivering a newspaper
lizard using binoculars|owl using a telescope|cat looking through a keyhole
lightning striking a tree|lightning hitting a house|tree on fire
mitten hanging on a clothesline|sock on a clothesline|shirt blowing in the wind
mouse hiding under a teacup|bug under a glass|cat hiding in a box
octopus playing a piano|octopus juggling|spider knitting
piano inside a moving van|sofa stuck in a doorway|fridge on a dolly
owl reading a book|cat reading a newspaper|dog wearing glasses
pizza delivery at the door|mail carrier at the door|trick or treaters at the door
parrot in a chef hat|cat in a chef hat|parrot with a pirate hat
sandwich inside a lunchbox|apple in a lunchbox|cookies in a jar
penguin riding a scooter|penguin on a sled|dog on a skateboard
snake wrapped around a lamppost|vine around a lamppost|snake in a tree
rabbit in a wheelbarrow|dog in a shopping cart|cat in a basket
raccoon opening a trash can|bear raiding a picnic basket|cat knocking over a bin
robot watering a plant|robot walking a dog|robot vacuuming
seal balancing a ball|dog balancing a treat|elephant on a ball
shark in a bathtub|crocodile in a pool|whale in a fishbowl
slug leaving a slime trail|snail on a leaf|worm in an apple
snail carrying a suitcase|turtle with a backpack|snail racing
spider on a typewriter|cat on a keyboard|mouse on a laptop
teddy bear inside a gift box|puppy in a gift box|cat in a shoebox
train crossing a bridge|car crossing a bridge|train in a tunnel
zebra in a sleeping bag|giraffe in a bed|cow in pajamas
cold shoulder|frozen out|giving someone the silent treatment
brain freeze|headache|toothache
butterflies in your stomach|stage nerves|heart racing
writer's block|blank page|running out of ideas
the elephant in the room|skeleton in the closet|awkward silence
couch potato|lazy Sunday|binge watching
piece of cake|easy as pie|a walk in the park
time flies|time is money|running out of time
raining cats and dogs|storm in a teacup|under a cloud
early bird|morning person|rise and shine
night owl|midnight snack|burning the midnight oil
spill the beans|loose lips|let it slip
break the ice|cold feet|thin ice
under the weather|catching a cold|sick day
hot potato|hot seat|too hot to handle
gravity|falling apple|weightlessness
echo|shouting into a canyon|parrot repeating
static electricity|hair standing on end|electric shock
running late|missing the train|oversleeping
low battery|out of fuel|running on empty
power nap|catnap|nodding off
food coma|second helping|eating too much
glass half full|half empty glass|silver lining
tip of the iceberg|iceberg dead ahead|frozen solid
hangry|grumpy|stomach growling
dead end|road closed|going in circles
stage fright|cold feet|forgetting your lines
deep breath|sigh of relief|holding your breath
a needle in a haystack|finding a lost key|looking for a contact lens
barking up the wrong tree|chasing the wrong car|wrong number
backseat driver|lost driver|road rage
biting off more than you can chew|eyes bigger than your stomach|too much on your plate
bridge to nowhere|stairway to nowhere|road to nowhere
checking the back of your head in a mirror|taking a selfie|fixing your hair in a window
chasing your tail|going in circles|running on a treadmill
counting sheep to fall asleep|tossing and turning|snoring loudly
crowded elevator|packed subway|stuck in an elevator
dinner by candlelight|picnic at sunset|romantic dinner
domino effect|house of cards|chain reaction
falling asleep on the bus|falling asleep in class|missing your stop
fighting over the last slice|fighting over the remote|tug of war over a toy
fishing for compliments|showing off|taking a bow
fish out of water|odd one out|new kid at school
forgotten umbrella in a downpour|caught in the rain|soaked by a passing car
getting your sleeve caught in a door|stepping on a rake|tripping on a shoelace
hanging by a thread|on the edge of a cliff|close call
hearing a pin drop|eavesdropping|deafening silence
jumping through hoops|hoop dreams|walking a tightrope
letting the cat out of the bag|opening a can of worms|Pandora's box
light at the end of the tunnel|silver lining|calm after the storm
making a mountain out of a molehill|storm in a teacup|crying over spilled milk
missing the bus|missing the boat|running for a train
out on a limb|up a tree|on thin ice
overstuffed suitcase|overflowing closet|packing for a trip
passing the torch|handing over the keys|relay race
pie in the sky|castle in the air|daydreaming
pulling a rabbit out of a hat|magic trick|ace up your sleeve
putting the cart before the horse|counting your chickens|jumping the gun
reaching for the stars|shooting for the moon|climbing the ladder
seeing a face in the clouds|cloud watching|stargazing
spinning too many plates|juggling too many things|multitasking
square peg in a round hole|odd one out|fish out of water
stuck in a revolving door|going in circles|stuck in traffic
trying to carry all the groceries at once|one trip with all the bags|dropping the groceries
walking on eggshells|tiptoeing|treading carefully
working against the clock|race against time|last-minute rush
water under the bridge|letting it go|bury the hatchet
wearing your heart on your sleeve|heart of gold|open book
hangover|morning after|headache
walk of shame|sneaking out|getting home at dawn
speed dating|blind date|dating app
skinny dipping|midnight swim|streaking
bachelor party|bachelorette party|office party
awkward first date|third wheel|blind date
ghosting|left on read|leaving on seen
beer belly|dad bod|food baby
boobs|butt|pecs
penis|eggplant|banana
butt crack|cleavage|peach
thong|bikini|speedo
condom|balloon|glove
vibrator|electric toothbrush|massager
dildo|cucumber|baton
lingerie|swimsuit|pajamas
hickey|bruise|mosquito bite
whip|lasso|leash
eggplant emoji|cucumber|zucchini
peach emoji|butt|apricot
morning wood|tent pole|alarm clock
strip club|nightclub|casino
stripper pole|fire pole|maypole
lap dance|musical chairs|piggyback
handcuffs on a bed|arrested|chained to a bed
nude beach|sunbathing|naked mole rat
sex swing|hammock|tire swing
dominatrix|lion tamer|catwoman
spanking|swatting a fly|high five
nipple tassels|bottle caps|party poppers
sexting|selfie|texting while driving
strip poker|poker night|truth or dare
body shots|drinking game|beer pong
blow-up doll|inflatable pool toy|mannequin
sixty-nine|yin and yang|cartwheel
doggy style|leapfrog|crawling
missionary position|push-ups|planking
one-night stand|sleepover|camping overnight
booty call|prank call|pizza delivery
threesome|third wheel|group hug
mile high club|airplane bathroom|turbulence
getting walked in on|surprise party|knocking on the door
happy ending massage|spa day|back rub
`;

/** prompt key → its lookalike decoys. */
export const LOOKALIKES: Record<string, string[]> = Object.fromEntries(
  LIST.trim()
    .split('\n')
    .map((line) => {
      const [k, ...rest] = line.split('|').map((s) => s.trim());
      return [k, rest];
    }),
);
