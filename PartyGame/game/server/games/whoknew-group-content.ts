// Ways to say something true about the whole room, for Missing Letters and The Big Board: everyone knows only their own
// part of it, so nobody has to sit a question out. Plus the prompts for Room Survey.
import type { BankQ } from '../../shared/whoknew-bank';
import type { Rng } from '../../shared/rng';
import { rawAnswer } from './whoknew-bankgen';
import type { Person } from './whoknew';

/** Follows "Three of us": one form if it never changes ("would fly"), or [three of us …, one of us …]. */
type Phrase = string | [string, string];
interface Topic {
  /** The clue shown over the puzzle. */
  topic: string;
  /** "Our favorite superpower is {x}", for questions where the most picked answer makes sense as a favorite. */
  fav?: string;
  say: Record<string, Phrase>;
}
const would = (list: Record<string, string>): Record<string, Phrase> => Object.fromEntries(Object.entries(list).map(([k, v]) => [k, `would ${v}`]));

/** Bank question id -> how to say each of its answers. Answers left out are never used. */
export const GROUP: Record<string, Topic> = {
  power: { topic: 'Superpowers', fav: 'Our favorite superpower is {x}', say: would({ Flying: 'pick flying', Invisibility: 'turn invisible', 'Reading minds': 'read minds', Teleporting: 'pick teleporting', 'Super strength': 'pick super strength', 'Talking to animals': 'talk to animals' }) },
  scared: { topic: 'Fears', fav: 'Our biggest fear is {x}', say: { Heights: ['are scared of heights', 'is scared of heights'], 'Deep water': ['are scared of deep water', 'is scared of deep water'], Spiders: ['are scared of spiders', 'is scared of spiders'], Clowns: ['are scared of clowns', 'is scared of clowns'], 'Public speaking': ['are scared of public speaking', 'is scared of public speaking'], 'The dark': ['are scared of the dark', 'is scared of the dark'] } },
  timeTravel: { topic: 'Time travel', say: would({ 'See dinosaurs': 'go back to see dinosaurs', 'Ancient Rome': 'visit ancient Rome', 'The 1920s': 'party in the twenties', '100 years ahead': 'jump a hundred years ahead', '1,000 years ahead': 'jump a thousand years ahead', 'Stay put': 'waste a time machine' }) },
  party: { topic: 'At a party', say: { 'Running the music': ['take over the music at parties', 'takes over the music at parties'], 'In the kitchen': ['hide in the kitchen at parties', 'hides in the kitchen at parties'], 'Petting the host’s pet': ['go to parties for the pets', 'goes to parties for the pets'], 'First to leave': ['leave the party first', 'leaves the party first'], 'Last to leave': ['are always last to leave a party', 'is always last to leave a party'] } },
  zombie: { topic: 'Zombie apocalypse', say: would({ Leader: 'take charge of a zombie apocalypse', Medic: 'be the medic when zombies attack', Cook: 'cook dinner during a zombie attack', Scout: 'go scouting for zombies', 'First to go': 'be eaten by zombies first' }) },
  oddPet: { topic: 'Strange pets', fav: 'Our favorite strange pet is a {x}', say: would({ Goat: 'adopt a pet goat', Owl: 'keep an owl at home', Snake: 'adopt a pet snake', Pig: 'live with a pig', Tarantula: 'keep a pet tarantula', Capybara: 'adopt a capybara' }) },
  lastMeal: { topic: 'Last meals', fav: 'Our favorite last meal is {x}', say: would({ Pizza: 'have pizza as a last meal', Tacos: 'have tacos as a last meal', Sushi: 'have sushi as a last meal', Steak: 'have steak as a last meal', Pasta: 'have pasta as a last meal', 'Breakfast food': 'have breakfast as a last meal' }) },
  hotdog: { topic: 'Big debates', say: { Yes: ['call a hot dog a sandwich', 'calls a hot dog a sandwich'], No: ['say a hot dog is not a sandwich', 'says a hot dog is not a sandwich'] } },
  mosquito: { topic: 'Animal fights', say: would({ 'One giant mosquito': 'fight one giant mosquito', 'Fifty tiny bears': 'fight fifty tiny bears' }) },
  milk: { topic: 'Breakfast crimes', say: { 'Cereal first': ['pour the cereal first', 'pours the cereal first'], 'Milk first': ['pour the milk before the cereal', 'pours the milk before the cereal'], 'No milk at all': ['eat cereal dry', 'eats cereal dry'] } },
  space: { topic: 'A free rocket ride', say: would({ Instantly: 'leave for space tomorrow', Maybe: 'think about going to space', 'Absolutely not': 'turn down a trip to space' }) },
  song: { topic: 'When a song you love comes on', say: { 'Sing along': ['sing along in public', 'sings along in public'], 'Hum quietly': ['hum along quietly', 'hums along quietly'], 'Freeze like a statue': ['freeze when a good song comes on', 'freezes when a good song comes on'] } },
  fakeCall: { topic: 'Avoiding people', say: { Yes: ['have faked a phone call to dodge someone', 'has faked a phone call to dodge someone'] } },
  dragon: { topic: 'Dragons', say: would({ 'Have a dragon': 'rather own a dragon', 'Be a dragon': 'rather be a dragon' }) },
  clap: { topic: 'Airplanes', say: { Yes: ['clap when the plane lands', 'claps when the plane lands'] } },
  treehouse: { topic: 'Dream homes', say: would({ Treehouse: 'rather live in a treehouse', Houseboat: 'rather live on a houseboat' }) },
  regift: { topic: 'Presents', say: { 'Yes, on purpose': ['have given away a present on purpose', 'has given away a present on purpose'], 'Yes, by mistake': ['have given a present back by mistake', 'has given a present back by mistake'] } },
  cartwheel: { topic: 'Party tricks', say: { Easily: 'could do a cartwheel right now', 'With an awkward landing': 'would crash a cartwheel', 'I might get halfway': 'could do half a cartwheel' } },
  callText: { topic: 'Phones', say: would({ Call: 'rather call than text', Text: 'rather text than call', 'Voice message': 'rather send a voice message', 'Neither, leave me alone': 'rather be left alone' }) },
  breakfastPick: { topic: 'Breakfast', fav: 'Our favorite breakfast is {x}', say: would({ Pancakes: 'pick pancakes for breakfast', 'Eggs and bacon': 'pick eggs and bacon', Cereal: 'pick cereal for breakfast', 'Just coffee': 'have only coffee for breakfast', 'Leftover pizza': 'eat cold pizza for breakfast', 'Skip it': 'skip breakfast' }) },
  potato: { topic: 'Potatoes', say: would({ Fries: 'pick french fries', Mashed: 'pick mashed potatoes', Baked: 'pick a baked potato', Chips: 'pick potato chips', Tots: 'pick tater tots', 'Hash browns': 'pick hash browns' }) },
  topping: { topic: 'Pizza', fav: 'Our favorite pizza topping is {x}', say: would({ Pepperoni: 'put pepperoni on a pizza', Mushroom: 'put mushrooms on a pizza', Sausage: 'put sausage on a pizza', 'Plain cheese': 'order a plain cheese pizza', Veggies: 'put veggies on a pizza', Anchovies: 'put anchovies on a pizza' }) },
  iceCream: { topic: 'Ice cream', fav: 'Our favorite ice cream is {x}', say: would({ Chocolate: 'order chocolate ice cream', Vanilla: 'order vanilla ice cream', Strawberry: 'order strawberry ice cream', 'Mint chip': 'order mint ice cream', 'Cookie dough': 'order cookie dough ice cream' }) },
  condiment: { topic: 'Condiments', fav: 'The condiment we need most is {x}', say: would({ Ketchup: 'give up everything but ketchup', Mustard: 'give up everything but mustard', Mayo: 'give up everything but mayo', 'Hot sauce': 'give up everything but hot sauce', Ranch: 'give up everything but ranch' }) },
  vacation: { topic: 'Vacations', say: would({ Beach: 'pick a beach vacation', Mountains: 'pick a week in the mountains', 'Big city': 'pick a trip to a big city', 'Theme park': 'spend a vacation at a theme park', 'Road trip': 'pick a long road trip', 'Stay home': 'spend a vacation at home' }) },
  beAnimal: { topic: 'If we were animals', say: would({ Cat: 'rather be a cat', Dog: 'rather be a dog', Owl: 'rather be an owl', Dolphin: 'rather be a dolphin', Sloth: 'rather be a sloth', Raccoon: 'rather be a raccoon' }) },
  mythical: { topic: 'Creatures', say: { Dragons: ['wish dragons were real', 'wishes dragons were real'], Unicorns: ['wish unicorns were real', 'wishes unicorns were real'], Mermaids: ['wish mermaids were real', 'wishes mermaids were real'], Bigfoot: ['wish bigfoot was real', 'wishes bigfoot was real'], 'Lake monsters': ['wish lake monsters were real', 'wishes lake monsters were real'] } },
  giveUp: { topic: 'Giving things up', say: would({ Music: 'give up music forever', 'Movies and TV': 'give up movies forever', Sweets: 'give up sweets forever', 'Social media': 'give up social media forever' }) },
  stay: { topic: 'A night away', say: would({ 'Fancy hotel': 'stay in a fancy hotel', 'Cozy cabin': 'stay in a cozy cabin', Tent: 'happily sleep in a tent', 'A friend’s couch': 'crash on the couch' }) },
  richFamous: { topic: 'Money or fame', say: would({ 'Rich and unknown': 'rather be rich than famous', 'Famous and broke': 'rather be famous than rich' }) },
  toothpaste: { topic: 'In the bathroom', say: { 'From the end': ['squeeze toothpaste from the end', 'squeezes toothpaste from the end'], 'From the middle': ['squeeze toothpaste from the middle', 'squeezes toothpaste from the middle'] } },
};

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'];
const plural = (p: Phrase) => (Array.isArray(p) ? p[0] : p), single = (p: Phrase) => (Array.isArray(p) ? p[1] : p);

export interface Split { q: BankQ; topic: Topic; n: number; counts: Map<string, number>; top: string | null }
/** How the room answered one question. Null when too few of them did. */
export function splitOf(people: Person[], q: BankQ): Split | null {
  const topic = GROUP[q.id], said = people.map((x) => rawAnswer(x, q)).filter((v) => v !== undefined).map(String);
  if (!topic || said.length < 3 || said.length < people.length * 0.6) return null;
  const counts = new Map(q.options!.map((o) => [o, said.filter((v) => v === o).length])), order = [...counts].sort((a, b) => b[1] - a[1]);
  return { q, topic, n: said.length, counts, top: order[0][1] >= 2 && order[0][1] > order[1][1] ? order[0][0] : null };
}
export const howMany = (s: Split, option: string) => `How many of us ${plural(s.topic.say[option])}?`;
/** One true sentence about the whole room. */
export function groupLine(s: Split, everyone: number, r: Rng): string | null {
  if (s.topic.fav && s.top && !/another|something|skip/i.test(s.top) && r.chance(0.45)) return s.topic.fav.replace('{x}', s.top.toLowerCase()).replace(/\ba (?=[aeiou])/, 'an ');
  const full = s.n === everyone, open = [...s.counts].filter(([o, k]) => s.topic.say[o] && (k > 0 || full));
  // Now and then, something nobody said.
  const some = open.filter(([, k]) => k > 0), pick = open.length && r.pick(some.length && !(open.length > some.length && r.chance(0.2)) ? some : open);
  if (!pick) return null;
  const [option, k] = pick, p = s.topic.say[option];
  if (!k) return `Nobody here ${single(p)}`;
  if (k === s.n) return full ? `Every one of us ${single(p)}` : null;
  if (k === 1) return `Only one of us ${single(p)}`;
  return k > s.n / 2 ? `Most of us ${plural(p)}` : `${WORDS[k][0].toUpperCase()}${WORDS[k].slice(1)} of us ${plural(p)}`;
}

/** Room Survey: narrow questions, so people land on the same answers. The list is what bots say. */
export const SURVEYS: { id: string; text: string; bots: string[] }[] = [
  { id: 'late', text: 'Name an excuse for being late', bots: ['traffic', 'overslept', 'alarm', 'the bus', 'lost my keys', 'the kids'] },
  { id: 'fire', text: 'Name something you’d grab in a fire', bots: ['phone', 'pet', 'wallet', 'photos', 'laptop', 'keys'] },
  { id: 'pizza', text: 'Name a pizza topping', bots: ['pepperoni', 'mushrooms', 'cheese', 'sausage', 'pineapple', 'olives'] },
  { id: 'purse', text: 'Name something you’d find at the bottom of a bag', bots: ['gum', 'receipts', 'coins', 'pens', 'crumbs', 'keys'] },
  { id: 'desert', text: 'Name something you’d want on a desert island', bots: ['water', 'knife', 'boat', 'food', 'matches', 'sunscreen'] },
  { id: 'annoy', text: 'Name something annoying people do at the movies', bots: ['talk', 'phone', 'chew loudly', 'kick the seat', 'arrive late', 'snore'] },
  { id: 'fridge', text: 'Name something that’s always in your fridge', bots: ['milk', 'eggs', 'cheese', 'ketchup', 'butter', 'leftovers'] },
  { id: 'baby', text: 'Name something babies do that adults would get in trouble for', bots: ['cry', 'scream', 'poop', 'nap', 'drool', 'bite'] },
  { id: 'wedding', text: 'Name something that could ruin a wedding', bots: ['rain', 'the ex', 'drunk uncle', 'cake falls', 'no show', 'fight'] },
  { id: 'dog', text: 'Name something a dog would say if it could talk', bots: ['feed me', 'walk', 'love you', 'squirrel', 'ball', 'who’s there'] },
  { id: 'shower', text: 'Name something people do in the shower besides wash', bots: ['sing', 'think', 'cry', 'shave', 'pee', 'drink'] },
  { id: 'million', text: 'Name the first thing you’d buy if you won the lottery', bots: ['house', 'car', 'vacation', 'boat', 'shoes', 'island'] },
  { id: 'camp', text: 'Name something you’d hate to forget on a camping trip', bots: ['tent', 'bug spray', 'water', 'food', 'toilet paper', 'flashlight'] },
  { id: 'elevator', text: 'Name the worst thing to do in a crowded elevator', bots: ['fart', 'talk', 'sing', 'sneeze', 'jump', 'eat'] },
  { id: 'school', text: 'Name a school subject', bots: ['math', 'science', 'history', 'english', 'art', 'gym'] },
  { id: 'scary', text: 'Name something scary to find in your house', bots: ['spider', 'burglar', 'ghost', 'snake', 'rat', 'clown'] },
  { id: 'coffee', text: 'Name something people can’t start the day without', bots: ['coffee', 'phone', 'shower', 'breakfast', 'snooze', 'music'] },
  { id: 'roommate', text: 'Name a reason to kick out a roommate', bots: ['messy', 'loud', 'rent', 'stealing food', 'smells', 'parties'] },
  { id: 'superhero', text: 'Name a superhero', bots: ['batman', 'superman', 'spiderman', 'wonder woman', 'iron man', 'hulk'] },
  { id: 'car', text: 'Name something people do in the car alone', bots: ['sing', 'eat', 'cry', 'yell', 'pick their nose', 'talk to themselves'] },
  { id: 'date', text: 'Name a sign a first date is going badly', bots: ['on their phone', 'silence', 'talks about the ex', 'leaves early', 'yawning', 'late'] },
  { id: 'round', text: 'Name something round', bots: ['ball', 'wheel', 'the sun', 'orange', 'pizza', 'plate'] },
  { id: 'kid', text: 'Name something kids are scared of', bots: ['the dark', 'monsters', 'clowns', 'the dentist', 'thunder', 'spiders'] },
  { id: 'sick', text: 'Name something you want when you’re sick', bots: ['soup', 'sleep', 'mom', 'tea', 'medicine', 'blanket'] },
];
