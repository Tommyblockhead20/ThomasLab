// Barely Drawn matched sets (the default Line-up). Server-only.
//
// Each set is six prompts on one topic at about the same difficulty. An artist is offered one prompt from an easy,
// a medium and a hard set; whichever they draw, the line-up for that drawing is just its own set, so the other five
// are decoys tailored to it ("horse" sits beside "rocking horse" and "seahorse", not beside "umbrella").
// Format per prompt: "answer|alias|alias", as in barelydrawn-prompts.ts. Keys must be unique across all sets.

import type { Prompt } from './barelydrawn-prompts';

export interface PromptSet {
  id: string;
  value: Prompt['value'];
  mature?: boolean;
  prompts: Prompt[];
}

const RAW: { id: string; value: Prompt['value']; mature?: boolean; list: string }[] = [
  // ---------- easy (100): one recognisable thing ----------
  { id: 'horses', value: 100, list: 'horse|pony; rocking horse; seahorse|sea horse; horseshoe|horse shoe; carousel|merry-go-round; unicorn' },
  { id: 'cats', value: 100, list: 'cat|kitten; lion; tiger; litter box|litter tray; scratching post; cat toy|ball of yarn' },
  { id: 'weather', value: 100, list: 'sun|sunshine; cloud; rain|raindrops; snowflake; rainbow; lightning|lightning bolt' },
  { id: 'fruit', value: 100, list: 'apple; banana; cherry|cherries; pear; grapes; watermelon' },
  { id: 'wheels', value: 100, list: 'car; bus; truck|lorry; motorcycle|motorbike; bicycle|bike; tractor' },
  { id: 'sea', value: 100, list: 'fish; shark; whale; crab; octopus; jellyfish' },
  { id: 'kitchen', value: 100, list: 'fork; spoon; knife; frying pan|pan|skillet; teapot|kettle; rolling pin' },
  { id: 'buildings', value: 100, list: 'house|home; castle; church; lighthouse; barn; skyscraper' },
  { id: 'space', value: 100, list: 'rocket|spaceship; moon; planet|saturn; star; satellite; alien' },
  { id: 'music', value: 100, list: 'guitar; drum|drums; piano; trumpet; violin|fiddle; microphone|mic' },

  { id: 'birds-easy', value: 100, list: 'duck; penguin; owl; flamingo; parrot; peacock' },
  { id: 'farm', value: 100, list: 'cow; pig; sheep; chicken|hen; goat; donkey' },
  { id: 'bugs', value: 100, list: 'bee; butterfly; spider; ant; snail; ladybug|ladybird' },
  { id: 'zoo', value: 100, list: 'elephant; giraffe; monkey; zebra; hippo|hippopotamus; kangaroo' },
  { id: 'reptiles', value: 100, list: 'snake; turtle|tortoise; crocodile|alligator; frog; lizard; dinosaur' },
  { id: 'desserts', value: 100, list: 'ice cream cone|ice cream; cupcake; donut|doughnut; lollipop; pie; cookie' },
  { id: 'fast-food', value: 100, list: 'pizza; hamburger|burger|cheeseburger; hot dog; french fries|fries|chips; taco; soda|soft drink' },
  { id: 'vegetables', value: 100, list: 'carrot; corn|corn on the cob; mushroom; broccoli; pumpkin; pea pod|peas' },
  { id: 'drinks', value: 100, list: 'coffee mug|coffee cup|mug; wine glass; milk carton; water bottle; martini glass|martini|cocktail; juice box' },
  { id: 'clothes', value: 100, list: 'shirt|t-shirt; pants|trousers; dress; sock|socks; scarf; mitten|mittens|glove' },
  { id: 'hats', value: 100, list: 'top hat; baseball cap|cap; cowboy hat; crown; chef’s hat|chef hat; wizard hat' },
  { id: 'shoes', value: 100, list: 'high heel|high heels; flip-flop|flip flops|sandal; boot|boots; sneaker|sneakers|trainers; ballet slipper|ballet shoe; ice skate|ice skates' },
  { id: 'tools', value: 100, list: 'hammer; saw; screwdriver; wrench|spanner; ladder; shovel|spade' },
  { id: 'furniture', value: 100, list: 'chair; table; bed; couch|sofa; lamp; bookshelf|bookcase' },
  { id: 'bathroom', value: 100, list: 'toothbrush; toilet; bathtub|bath; mirror; hairdryer|hair dryer; bar of soap|soap' },
  { id: 'flying', value: 100, list: 'airplane|plane|aeroplane; helicopter; hot air balloon; kite; parachute; paper airplane|paper plane' },
  { id: 'boats', value: 100, list: 'sailboat|sailing boat; submarine; canoe|kayak; pirate ship; cruise ship; anchor' },
  { id: 'plants', value: 100, list: 'tree; flower|daisy; cactus; leaf; palm tree; rose' },
  { id: 'face', value: 100, list: 'eye; nose; mouth|lips; ear; mustache|moustache; beard' },
  { id: 'body', value: 100, list: 'hand; foot; tooth; brain; skull; bicep|muscle' },
  { id: 'sports-gear', value: 100, list: 'soccer ball|football; basketball; baseball bat|bat; tennis racket; bowling ball; golf club' },
  { id: 'games', value: 100, list: 'dice|die; playing card|ace of spades; chess piece|chess pawn|pawn; puzzle piece|jigsaw piece; dartboard; yo-yo|yoyo' },
  { id: 'office', value: 100, list: 'pencil; scissors; paper clip|paperclip; envelope|letter; stapler; calculator' },
  { id: 'gadgets', value: 100, list: 'phone|smartphone; laptop|computer; camera; headphones; light bulb|lightbulb; battery' },
  { id: 'monsters', value: 100, list: 'ghost; vampire; zombie; mummy; werewolf; cyclops' },
  { id: 'toys', value: 100, list: 'teddy bear; robot; doll; toy blocks|blocks|building blocks; spinning top; jack-in-the-box|jack in the box' },
  { id: 'signs', value: 100, list: 'stop sign; arrow; traffic light|stoplight; recycling symbol|recycling; question mark; hashtag' },
  { id: 'landmarks', value: 100, list: 'eiffel tower; pyramid|pyramids; statue of liberty; great wall of china; stonehenge; leaning tower of pisa' },
  { id: 'outdoors', value: 100, list: 'mountain; volcano; desert island|island; waterfall; bridge; cave' },

  // ---------- medium (150): something happening ----------
  { id: 'dog-day', value: 150, list: 'dog chasing its tail; dog fetching a stick|fetch; dog walking its owner; dog digging a hole; dog begging for food|begging dog; dog in a bath|washing the dog' },
  { id: 'beach', value: 150, list: 'building a sandcastle|sandcastle; surfing|surfer; sunbathing|sunbather; beach volleyball; buried in sand; crab pinching a toe' },
  { id: 'winter', value: 150, list: 'building a snowman|snowman; snowball fight; ice skating|skating; sledding|sledging|sled; skiing|skier; snow angel|making a snow angel' },
  { id: 'cooking', value: 150, list: 'flipping a pancake|pancake flip; burnt toast; chopping onions|crying over onions; cracking an egg; roasting marshmallows; spilling coffee|spilled coffee' },
  { id: 'birthday', value: 150, list: 'blowing out candles; opening a present|unwrapping a gift; popping a balloon; birthday cake; party hat; piñata|pinata' },
  { id: 'big-moment', value: 150, list: 'scoring a goal|goal; slam dunk; hole in one; home run; knockout punch|knockout; photo finish' },
  { id: 'magic', value: 150, list: 'wizard casting a spell|casting a spell; witch on a broomstick|witch flying; genie in a lamp|genie; rabbit out of a hat; fairy godmother; dragon breathing fire|fire-breathing dragon' },
  { id: 'morning', value: 150, list: 'alarm clock ringing|alarm going off; brushing teeth; making coffee; taking a shower|shower; missing the bus|missed the bus; yawning|yawn' },
  { id: 'camping', value: 150, list: 'pitching a tent; campfire story|ghost story; fishing off a dock|fishing; bear raiding a cooler|bear stealing food; mosquito bite; hiking up a mountain|hiking' },
  { id: 'show', value: 150, list: 'rock concert|concert; orchestra conductor|conductor; karaoke; mosh pit; air guitar; standing ovation' },

  { id: 'restaurant', value: 150, list: 'waiter dropping plates|dropping plates; splitting the bill; hair in your soup|hair in the soup; eating spaghetti; using chopsticks; sending back a steak' },
  { id: 'school', value: 150, list: 'raising your hand; falling asleep in class; food fight; passing a note; writing on a chalkboard; carrying too many books' },
  { id: 'gym', value: 150, list: 'lifting weights|weightlifting; running on a treadmill|treadmill; push-ups|doing push-ups|pushups; jumping rope|skipping rope; yoga pose|yoga; stretching' },
  { id: 'pool-day', value: 150, list: 'belly flop; cannonball; high dive|diving off a board; swimming laps; floating on an inflatable|pool float; lifeguard' },
  { id: 'halloween', value: 150, list: 'trick-or-treating|trick or treating; carving a pumpkin; bobbing for apples; haunted house; toilet papering a house; ghost made of a sheet|sheet ghost' },
  { id: 'christmas', value: 150, list: 'santa stuck in a chimney|santa in a chimney; hanging stockings; decorating the tree|decorating a christmas tree; reindeer pulling a sleigh|santa’s sleigh; kissing under mistletoe|mistletoe; gingerbread house' },
  { id: 'work', value: 150, list: 'stuck in an elevator|stuck elevator; boring meeting; photocopying your face; asleep at your desk; paper jam; getting fired' },
  { id: 'travel', value: 150, list: 'lost luggage; stuck in the middle seat|middle seat; airport security; sunburn; taking a selfie|selfie; reading a map upside down' },
  { id: 'driving', value: 150, list: 'traffic jam; flat tire|flat tyre; parallel parking; hitchhiking|hitchhiker; getting pulled over|speeding ticket; running out of gas|out of gas' },
  { id: 'wedding', value: 150, list: 'cutting the cake|cutting the wedding cake; throwing the bouquet|bouquet toss; first dance; marriage proposal|proposing; crying at a wedding; carrying the bride over the threshold' },
  { id: 'baby', value: 150, list: 'changing a diaper|changing a nappy; first steps|baby’s first steps; pushing a stroller|pushing a pram; rocking a cradle; baby throwing food; crying baby' },
  { id: 'doctor', value: 150, list: 'arm in a cast|broken arm; getting a shot|getting an injection; brain surgery; taking a temperature; eye test|eye exam; crutches|on crutches' },
  { id: 'circus', value: 150, list: 'walking a tightrope|tightrope; juggling; lion tamer; human cannonball; riding a unicycle|unicycle; clown car' },
  { id: 'pirates', value: 150, list: 'walking the plank; burying treasure|buried treasure; message in a bottle; sword fight; parrot on a shoulder; spotting land|land ho' },
  { id: 'outer-space', value: 150, list: 'walking on the moon|moon landing; alien abduction; rocket launch|rocket blasting off; floating in zero gravity|zero gravity; looking through a telescope; meteor shower' },
  { id: 'wild-west', value: 150, list: 'bank robbery; duel at high noon|duel|showdown; riding a bull|bull riding; lassoing a cow|lasso; swinging saloon doors|saloon doors; tumbleweed' },
  { id: 'garden', value: 150, list: 'watering plants; mowing the lawn; raking leaves; planting a seed; climbing a tree; stepping on a rake' },
  { id: 'chores', value: 150, list: 'vacuuming; washing dishes|doing the dishes; ironing a shirt|ironing; folding laundry; taking out the trash|taking out the bins; plunging a toilet|clogged toilet' },
  { id: 'at-sea', value: 150, list: 'sinking ship; rowing a boat; seasick|being seasick; catching an old boot; man overboard; whale watching' },
  { id: 'crime', value: 150, list: 'prison escape|breaking out of jail; picking a lock; getaway car; fingerprints; pickpocket; hiding behind a curtain' },
  { id: 'bedtime', value: 150, list: 'counting sheep; snoring; sleepwalking; nightmare|bad dream; falling out of bed; hogging the blanket|stealing the blanket' },
  { id: 'dancing', value: 150, list: 'ballet; breakdancing; limbo; conga line; tap dancing; slow dance' },
  { id: 'disasters', value: 150, list: 'tornado; earthquake; volcano erupting|volcanic eruption; avalanche; flood; tidal wave|tsunami' },
  { id: 'playground', value: 150, list: 'swinging on a swing|swing; going down a slide|slide; seesaw|teeter-totter; hopscotch; tug of war; hide and seek' },

  // ---------- hard (200): sayings and ideas ----------
  { id: 'horse-sayings', value: 200, list: 'cart before the horse|putting the cart before the horse; hold your horses; straight from the horse’s mouth|from the horse’s mouth; dark horse; beating a dead horse|flogging a dead horse; trojan horse' },
  { id: 'cat-sayings', value: 200, list: 'let the cat out of the bag|cat out of the bag; curiosity killed the cat; raining cats and dogs; copycat; cat got your tongue; nine lives' },
  { id: 'time', value: 200, list: 'time flies; killing time; running late; racing the clock|beat the clock; the eleventh hour|eleventh hour; time is money' },
  { id: 'feelings', value: 200, list: 'cold feet; butterflies in your stomach|butterflies; heartbreak|broken heart; head in the clouds; green with envy; seeing red' },
  { id: 'cold', value: 200, list: 'break the ice|breaking the ice; tip of the iceberg; cold shoulder|giving the cold shoulder; on thin ice|skating on thin ice; chill out|chilling; brain freeze' },
  { id: 'money', value: 200, list: 'money doesn’t grow on trees|money grows on trees; break the bank; cash cow; money down the drain; nest egg; bring home the bacon' },
  { id: 'birds', value: 200, list: 'early bird gets the worm|early bird; kill two birds with one stone|two birds one stone; bird’s eye view; a little bird told me; night owl; ugly duckling' },
  { id: 'fire', value: 200, list: 'burning the midnight oil; playing with fire; light at the end of the tunnel; bright idea; burning bridges; where there’s smoke there’s fire' },
  { id: 'food-sayings', value: 200, list: 'piece of cake; spill the beans|spilling the beans; couch potato; big cheese; in a pickle; bad apple|one bad apple' },
  { id: 'dog-sayings', value: 200, list: 'let sleeping dogs lie; barking up the wrong tree; underdog; dog days of summer|dog days; puppy love; sick as a dog' },

  { id: 'fish-sayings', value: 200, list: 'fish out of water; plenty of fish in the sea; something smells fishy|fishy; big fish in a small pond; drink like a fish; shooting fish in a barrel|like shooting fish in a barrel' },
  { id: 'animal-sayings', value: 200, list: 'elephant in the room; monkey business; bull in a china shop; wolf in sheep’s clothing; when pigs fly|pigs might fly; black sheep' },
  { id: 'bug-sayings', value: 200, list: 'bee in your bonnet; ants in your pants; busy bee; can of worms|opening a can of worms; the bee’s knees; fly on the wall' },
  { id: 'mouse-sayings', value: 200, list: 'rat race; cat and mouse|game of cat and mouse; guinea pig; smell a rat; quiet as a mouse; pack rat' },
  { id: 'head-sayings', value: 200, list: 'lose your head|losing your head; head over heels; heads will roll; bite your tongue; turn the other cheek; face the music' },
  { id: 'hand-sayings', value: 200, list: 'lend a hand; cross your fingers|fingers crossed; all thumbs; rule of thumb; my hands are tied|hands tied; slap on the wrist' },
  { id: 'leg-sayings', value: 200, list: 'break a leg; pulling your leg|pull someone’s leg; costs an arm and a leg|an arm and a leg; one foot in the grave; put your foot down; toe the line' },
  { id: 'sky-sayings', value: 200, list: 'on cloud nine|cloud nine; once in a blue moon|blue moon; reach for the stars; the sky’s the limit; every cloud has a silver lining|silver lining; over the moon' },
  { id: 'water-sayings', value: 200, list: 'in hot water; water under the bridge; all in the same boat|in the same boat; rock the boat|don’t rock the boat; up the creek without a paddle|up a creek; make a splash' },
  { id: 'tree-sayings', value: 200, list: 'beat around the bush|beating around the bush; turn over a new leaf; low-hanging fruit; family tree; can’t see the forest for the trees|can’t see the wood for the trees; out on a limb' },
  { id: 'clothes-sayings', value: 200, list: 'heart on your sleeve|wear your heart on your sleeve; walk a mile in my shoes|in someone else’s shoes; hat trick; tighten your belt; big shoes to fill; ace up your sleeve' },
  { id: 'game-sayings', value: 200, list: 'house of cards; poker face; the ball is in your court|ball is in your court; throw in the towel; missing piece of the puzzle|missing piece; luck of the draw' },
  { id: 'kitchen-sayings', value: 200, list: 'too many cooks|too many cooks in the kitchen; out of the frying pan into the fire; the pot calling the kettle black|pot calling the kettle black; crying over spilled milk|cry over spilled milk; have your cake and eat it too|have your cake and eat it; walking on eggshells' },
  { id: 'house-sayings', value: 200, list: 'skeleton in the closet|skeletons in the closet; sweep it under the rug|swept under the rug; hit the roof|hit the ceiling; foot in the door; sitting on the fence|on the fence; the writing on the wall|writing on the wall' },
  { id: 'road-sayings', value: 200, list: 'hit the road; fork in the road; backseat driver|back seat driver; road rage; bump in the road; highway robbery' },
  { id: 'book-sayings', value: 200, list: 'judge a book by its cover|don’t judge a book by its cover; read between the lines|reading between the lines; bookworm; by the book; turn the page; happily ever after' },
  { id: 'tool-sayings', value: 200, list: 'hit the nail on the head; bury the hatchet; throw a wrench in the works|spanner in the works; jump through hoops|jumping through hoops; cutting corners|cut corners; loose cannon' },
  { id: 'big-ideas', value: 200, list: 'gravity; democracy; evolution; karma; déjà vu|deja vu; peer pressure' },
  { id: 'moods', value: 200, list: 'jealousy; loneliness; embarrassment; stage fright; guilty conscience|guilt; love at first sight' },
  { id: 'online', value: 200, list: 'going viral|viral; catfishing|catfish; clickbait; doomscrolling; internet troll|troll; social butterfly' },
  { id: 'myths', value: 200, list: 'pandora’s box; achilles heel|achilles’ heel; the midas touch|midas touch; medusa’s stare|medusa; flying too close to the sun|icarus; sword in the stone|excalibur' },
  { id: 'stories', value: 200, list: 'plot twist; cliffhanger; love triangle; damsel in distress; jump scare; spoiler alert|spoiler' },

  // ---------- 18+ (each stands in for its tier in mixed and 18+ rooms) ----------
  { id: 'x-toys', value: 100, mature: true, list: 'condom|rubber; vibrator|sex toy; handcuffs|cuffs; lingerie|underwear; whip|riding crop; lube|lubricant' },
  { id: 'x-bodies', value: 150, mature: true, list: 'boobs|breasts|tits; butt|bum|ass; penis|dick|willy; nipple slip|wardrobe malfunction; skinny dipping; streaking|streaker' },
  { id: 'x-dating', value: 150, mature: true, list: 'walk of shame; booty call; friends with benefits; one-night stand; sexting|sending nudes; morning after' },
  { id: 'x-positions', value: 200, mature: true, list: 'missionary|missionary position; doggy style|doggystyle; sixty-nine|69; reverse cowgirl|cowgirl; spooning|spoon; the wheelbarrow|wheelbarrow' },
  { id: 'x-undies', value: 100, mature: true, list: 'thong; bra; garter belt|garters|suspenders; corset; boxers|boxer shorts; nipple tassels|pasties' },
  { id: 'x-party', value: 100, mature: true, list: 'beer bong; keg stand|keg; shot glass|shot; stripper pole|pole; joint|blunt; bong' },
  { id: 'x-night', value: 150, mature: true, list: 'hangover; throwing up|vomiting|puking; drunk texting|drunk dialing; bar fight; lap dance; body shots|body shot' },
  { id: 'x-caught', value: 150, mature: true, list: 'walking in on your parents; mooning; peeing in the pool; neighbors banging on the wall|loud neighbors; strip poker; hickey|love bite' },
  { id: 'x-ideas', value: 200, mature: true, list: 'mile high club; netflix and chill; blue balls; beer goggles; threesome; safe word' },
  { id: 'x-sayings', value: 200, mature: true, list: 'the birds and the bees|birds and the bees; sleeping your way to the top|sleep your way to the top; love handles; morning wood; getting lucky|get lucky; sugar daddy' },
];

export const SETS: PromptSet[] = RAW.map(({ id, value, mature, list }) => ({
  id,
  value,
  mature,
  prompts: list.split(';').map((line) => {
    const [text, ...aliases] = line.trim().split('|').map((s) => s.trim());
    return { key: text, text, aliases, value, mature: mature || undefined };
  }),
}));

/** Every set prompt, for typed-guess checks. */
export const SET_PROMPTS: Prompt[] = SETS.flatMap((s) => s.prompts);
