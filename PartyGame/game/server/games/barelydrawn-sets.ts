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

  // ---------- 18+ (each stands in for its tier in mixed and 18+ rooms) ----------
  { id: 'x-toys', value: 100, mature: true, list: 'condom|rubber; vibrator|sex toy; handcuffs|cuffs; lingerie|underwear; whip|riding crop; lube|lubricant' },
  { id: 'x-bodies', value: 150, mature: true, list: 'boobs|breasts|tits; butt|bum|ass; penis|dick|willy; nipple slip|wardrobe malfunction; skinny dipping; streaking|streaker' },
  { id: 'x-dating', value: 150, mature: true, list: 'walk of shame; booty call; friends with benefits; one-night stand; sexting|sending nudes; morning after' },
  { id: 'x-positions', value: 200, mature: true, list: 'missionary|missionary position; doggy style|doggystyle; sixty-nine|69; reverse cowgirl|cowgirl; spooning|spoon; the wheelbarrow|wheelbarrow' },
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
