// Who Knew? question bank: what players are asked about themselves during the game.
//
// Everyone in a room gets the same questions (answers have to overlap to compare them). A few are asked
// at the start and a few more between rounds. Shared so the phone input and the server validator agree.
//
// Writing rules (from the design review):
// - Quick to answer about yourself, no looking anything up. Counts you would have to check are asked as
//   rough ranges ("ordered" choices) instead.
// - Hard to already know about a friend, but possible to reason out.
// - Ratings are compared as "who RATED X higher", never "who is better at X".
// - Free text is rare: it is slow on phones and hard to compare. It is kept for answers that make a
//   funny reveal and feed Matching and Real-or-fake.
//
// Templates: {name} is a player, {v} the answer, {city} the room's shared city.

export type BankKind = 'num' | 'scale' | 'choice' | 'text';
export type Generation = 'genz' | 'millennial' | 'genx' | 'boomer';

export interface BankQ {
  id: string;
  kind: BankKind;
  /** Asked on the phone, in the second person. */
  ask: string;
  /** Short label for the TV ("Hours before flying"). */
  short: string;
  // num
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  /** Answer with buttons min..cap; the last button means "cap or more" and stores cap. */
  cap?: number;
  /** Comparative for head-to-head: "Who {cmp}: A or B?" */
  cmp?: string;
  /** Superlative for the whole room: "Who {top}?" */
  top?: string;
  /** Opposite superlative, optional. */
  low?: string;
  /** Estimate question about one player. */
  est?: string;
  /** A statement of one player's answer: "{name} would drive {v} hours before flying." */
  say?: string;
  /** Numbers whose ratios matter more than differences (money, big counts). */
  log?: boolean;
  /** Safe to add up across the room. */
  sum?: boolean;
  // scale (1–10)
  /** "Who rated {rate} higher?" */
  rate?: string;
  lo?: string;
  hi?: string;
  // choice
  options?: string[];
  /** Options are ranges in increasing order, so choices compare like numbers. */
  ordered?: boolean;
  // text
  placeholder?: string;
  /** Label for a "doesn't apply to me" button. Different from skipping. */
  na?: string;
  /** Only asked when at least two thirds of the room is one of these generations. */
  gens?: Generation[];
  /** Best when the room spans generations (older vs younger questions). */
  era?: boolean;
  /** Needs a shared city ({city}). */
  city?: boolean;
  /** Only asked when at least half the known ages are this or older ("when did you get your license"). */
  minAge?: number;
  /** Id of another bank question that asks the same thing: never both in one game. */
  same?: string;
  /** Not in the opening set. */
  later?: boolean;
  mature?: boolean;
}

const n = (q: Omit<BankQ, 'kind'>): BankQ => ({ kind: 'num', ...q });
const s = (q: Omit<BankQ, 'kind'>): BankQ => ({ kind: 'scale', lo: 'Not at all', hi: 'Extremely', ...q });
const c = (q: Omit<BankQ, 'kind'>): BankQ => ({ kind: 'choice', ...q });
const t = (q: Omit<BankQ, 'kind'>): BankQ => ({ kind: 'text', ...q });

export const BANK: BankQ[] = [
  // ---------- hypothetical numbers: the backbone (no lookup, wide spread, friends rarely know) ----------
  n({ id: 'drive', ask: 'How many hours would you drive before you would rather fly?', short: 'Hours of driving before flying', unit: 'hours', min: 0, max: 48, cmp: 'would drive longer before giving in and flying', top: 'would drive the longest before flying', low: 'would give up on driving soonest', est: 'How many hours would {name} drive before choosing to fly?', say: '{name} would drive {v} hours before flying.' }),
  n({ id: 'shave', ask: 'What is the least money you would take to shave your head today?', short: 'Price to shave their head', unit: 'dollars', min: 0, max: 10000000, log: true, cmp: 'needs more money to shave their head', top: 'needs the most money to shave their head', low: 'would take the least money to shave their head', est: 'How much money would it take for {name} to shave their head today?', say: '{name} would shave their head for ${v}.' }),
  n({ id: 'silent', ask: 'For $10,000, how many days in a row could you go without saying a single word?', short: 'Days of silence for $10k', unit: 'days', min: 0, max: 365, cmp: 'could stay silent longer for $10,000', top: 'could stay silent the longest for $10,000', low: 'would crack first in a silence challenge', est: 'For $10,000, how many days could {name} go without speaking?', say: '{name} could stay silent for {v} days for $10,000.' }),
  n({ id: 'nophone', ask: 'For $1,000, how many days could you go with no phone at all?', short: 'Phone-free days for $1k', unit: 'days', min: 0, max: 365, cmp: 'could go longer without a phone for $1,000', top: 'could last the longest without a phone', low: 'would grab their phone back first', est: 'For $1,000, how many days could {name} go phone-free?', say: '{name} could go {v} days without a phone for $1,000.' }),
  n({ id: 'hotdogs', ask: 'How many hot dogs could you eat in 10 minutes?', short: 'Hot dogs in 10 minutes', unit: 'hot dogs', min: 0, max: 80, sum: true, cmp: 'thinks they could eat more hot dogs in 10 minutes', top: 'thinks they could eat the most hot dogs', est: 'How many hot dogs does {name} think they could eat in 10 minutes?', say: '{name} thinks they could eat {v} hot dogs in 10 minutes.', cap: 15 }),
  n({ id: 'geese', ask: 'How many angry geese could you fight off at once?', short: 'Geese they could fight', unit: 'geese', min: 0, max: 100, sum: true, cmp: 'thinks they could fight off more geese', top: 'thinks they could fight off the most geese', low: 'thinks they could fight off the fewest geese', est: 'How many angry geese does {name} think they could fight off?', say: '{name} thinks they could fight off {v} angry geese.' }),
  n({ id: 'wild', ask: 'Dropped alone in the wilderness with a knife and a water bottle, how many days would you last?', short: 'Days in the wild', unit: 'days', min: 0, max: 365, cmp: 'thinks they would last longer in the wilderness', top: 'thinks they would last longest in the wilderness', low: 'expects to last the shortest in the wild', est: 'How many days does {name} think they would last alone in the wilderness?', say: '{name} thinks they would last {v} days in the wilderness.' }),
  n({ id: 'moon', ask: 'For $5 million, what is the most years you would live on a Moon base?', short: 'Years on the Moon for $5M', unit: 'years', min: 0, max: 60, cmp: 'would spend more years on the Moon for $5 million', top: 'would stay on the Moon the longest', est: 'For $5 million, how many years would {name} live on the Moon?', say: '{name} would live on the Moon for {v} years for $5 million.' }),
  n({ id: 'quit', ask: 'If you won $20 million tomorrow, how many days until you quit your job (or school)?', short: 'Days before quitting after a jackpot', unit: 'days', min: 0, max: 3650, log: true, cmp: 'would keep working longer after winning $20 million', top: 'would keep working the longest after a jackpot', low: 'would quit the fastest', est: 'After winning $20 million, how many days until {name} quits?', say: '{name} would quit {v} days after winning $20 million.', na: 'No job or school' }),
  n({ id: 'giveaway', ask: 'If you won $20 million, what percent would you give away?', short: 'Percent of a jackpot given away', unit: '%', min: 0, max: 100, cmp: 'would give away a bigger share of $20 million', top: 'would give away the biggest share', low: 'would keep the most for themselves', est: 'What percent of $20 million would {name} give away?', say: '{name} would give away {v}% of a $20 million jackpot.' }),
  n({ id: 'cricket', ask: 'What is the least money you would take to eat a live cricket?', short: 'Price to eat a live cricket', unit: 'dollars', min: 0, max: 1000000, log: true, cmp: 'needs more money to eat a live cricket', top: 'needs the most money to eat a cricket', low: 'would take the least money to eat a cricket', est: 'How much would {name} need to be paid to eat a live cricket?', say: '{name} would eat a live cricket for ${v}.' }),
  n({ id: 'haunted', ask: 'How much would you need to be paid to spend a night alone in a "haunted" house?', short: 'Price for a haunted night', unit: 'dollars', min: 0, max: 1000000, log: true, cmp: 'needs more money to sleep in a haunted house', top: 'needs the most money to spend a night in a haunted house', low: 'would take the least money to stay in a haunted house', est: 'How much money would {name} need to spend a night in a haunted house?', say: '{name} would spend a night in a haunted house for ${v}.' }),
  n({ id: 'line', ask: 'How many minutes would you wait in line for the best burger of your life?', short: 'Minutes in line for a burger', unit: 'minutes', min: 0, max: 600, cmp: 'would wait longer for the perfect burger', top: 'would wait the longest for a burger', low: 'would walk away from the burger line first', est: 'How many minutes would {name} wait in line for the best burger of their life?', say: '{name} would wait {v} minutes for the perfect burger.' }),
  n({ id: 'late', ask: 'How many minutes late still counts as "on time" for a party?', short: '"On time" for a party', unit: 'minutes', min: 0, max: 180, cmp: 'thinks you can show up later and still be on time', top: 'has the most relaxed idea of "on time"', low: 'has the strictest idea of "on time"', est: 'How many minutes late is still "on time" for a party, according to {name}?', say: 'To {name}, {v} minutes late is still on time for a party.' }),
  n({ id: 'airport', ask: 'How many hours before a domestic flight do you get to the airport?', short: 'Hours early at the airport', unit: 'hours', min: 0, max: 8, cmp: 'gets to the airport earlier', top: 'gets to the airport the earliest', low: 'cuts it closest at the airport', est: 'How many hours before a flight does {name} get to the airport?', say: '{name} gets to the airport {v} hours early.' }),
  n({ id: 'walk', ask: 'If you had to, how many miles could you walk in one day?', short: 'Miles walked in a day', unit: 'miles', min: 0, max: 100, sum: true, cmp: 'thinks they could walk farther in a day', top: 'thinks they could walk the farthest in one day', est: 'How many miles does {name} think they could walk in one day?', say: '{name} could walk {v} miles in a day.' }),
  n({ id: 'run', ask: 'How far could you run right now without stopping? (miles)', short: 'Miles they could run', unit: 'miles', min: 0, max: 50, cmp: 'thinks they could run farther right now', top: 'thinks they could run the farthest', est: 'How many miles does {name} think they could run without stopping?', say: '{name} could run {v} miles without stopping.' }),
  n({ id: 'pushups', ask: 'How many push-ups could you do right now without stopping?', short: 'Push-ups', unit: 'push-ups', min: 0, max: 200, sum: true, cmp: 'thinks they could do more push-ups', top: 'thinks they could do the most push-ups', est: 'How many push-ups does {name} think they can do?', say: '{name} could do {v} push-ups right now.' }),
  n({ id: 'breath', ask: 'How many seconds can you hold your breath?', short: 'Seconds holding breath', unit: 'seconds', min: 0, max: 400, cmp: 'can hold their breath longer', top: 'can hold their breath the longest', est: 'How many seconds can {name} hold their breath?', say: '{name} can hold their breath for {v} seconds.' }),
  n({ id: 'pizza', ask: 'How many slices of pizza can you eat in one sitting?', short: 'Pizza slices in one sitting', unit: 'slices', min: 0, max: 40, sum: true, cmp: 'can eat more pizza in one sitting', top: 'can eat the most pizza', est: 'How many slices of pizza can {name} eat in one sitting?', say: '{name} can eat {v} slices of pizza in one sitting.', cap: 15 }),
  n({ id: 'stairs', ask: 'How many flights of stairs could you climb before needing a break?', short: 'Flights of stairs before a break', unit: 'flights', min: 0, max: 150, cmp: 'thinks they could climb more stairs without a break', top: 'could climb the most stairs without a break', est: 'How many flights of stairs could {name} climb before needing a break?', say: '{name} could climb {v} flights of stairs without a break.' }),
  n({ id: 'trivia', ask: 'Out of 10 random pub-trivia questions, how many would you get right?', short: 'Pub trivia score out of 10', unit: 'out of 10', min: 0, max: 10, cmp: 'expects a higher pub-trivia score', top: 'expects the highest trivia score', est: 'How many of 10 trivia questions does {name} think they would get right?', say: '{name} expects to get {v} of 10 trivia questions right.' }),
  n({ id: 'dinners', ask: 'How many different dinners could you cook without a recipe?', short: 'Dinners without a recipe', unit: 'dinners', min: 0, max: 100, sum: true, cmp: 'could cook more dinners without a recipe', top: 'could cook the most dinners without a recipe', est: 'How many different dinners can {name} cook without a recipe?', say: '{name} can cook {v} different dinners without a recipe.' }),
  n({ id: 'numbers', ask: 'How many phone numbers could you dial from memory right now?', short: 'Phone numbers memorized', unit: 'numbers', min: 0, max: 60, sum: true, cmp: 'knows more phone numbers by heart', top: 'knows the most phone numbers by heart', est: 'How many phone numbers does {name} know by heart?', say: '{name} knows {v} phone numbers by heart.' }),
  n({ id: 'coffeeLang', ask: 'In how many languages could you order a coffee?', short: 'Languages to order coffee in', unit: 'languages', min: 0, max: 20, sum: true, cmp: 'could order coffee in more languages', top: 'could order coffee in the most languages', est: 'In how many languages could {name} order a coffee?', say: '{name} could order a coffee in {v} languages.', cap: 15 }),

  // ---------- experiences and habits (easy to count about yourself) ----------
  n({ id: 'countries', ask: 'How many countries have you visited (including your own)?', short: 'Countries visited', unit: 'countries', min: 0, max: 200, sum: true, cmp: 'has visited more countries', top: 'has visited the most countries', est: 'How many countries has {name} visited?', say: '{name} has been to {v} countries.' }),
  n({ id: 'states', ask: 'How many US states have you set foot in?', short: 'US states visited', unit: 'states', min: 0, max: 50, sum: true, cmp: 'has been to more US states', top: 'has been to the most US states', est: 'How many US states has {name} set foot in?', say: '{name} has been to {v} US states.' }),
  n({ id: 'siblings', ask: 'How many siblings do you have?', short: 'Siblings', unit: 'siblings', min: 0, max: 30, cap: 10, sum: true, cmp: 'has more siblings', top: 'has the most siblings', est: 'How many siblings does {name} have?', say: '{name} has {v} siblings.' }),
  n({ id: 'pets', ask: 'How many pets have you had in your life?', short: 'Pets owned', unit: 'pets', min: 0, max: 200, sum: true, cmp: 'has owned more pets', top: 'has owned the most pets', est: 'How many pets has {name} owned in their life?', say: '{name} has owned {v} pets.' }),
  n({ id: 'cities', ask: 'How many different cities or towns have you lived in?', short: 'Cities lived in', unit: 'cities', min: 1, max: 50, sum: true, cmp: 'has lived in more cities', top: 'has lived in the most cities', est: 'How many cities or towns has {name} lived in?', say: '{name} has lived in {v} different cities.' }),
  n({ id: 'jobs', ask: 'How many different jobs have you had? (paid, any kind)', short: 'Jobs held', unit: 'jobs', min: 0, max: 60, sum: true, cmp: 'has had more jobs', top: 'has had the most jobs', est: 'How many different jobs has {name} had?', say: '{name} has had {v} different jobs.' }),
  n({ id: 'bones', ask: 'How many bones have you broken in your life?', short: 'Broken bones', unit: 'bones', min: 0, max: 40, sum: true, cmp: 'has broken more bones', top: 'has broken the most bones', est: 'How many bones has {name} broken?', say: '{name} has broken {v} bones.', cap: 15 }),
  n({ id: 'sleep', ask: 'How many hours do you sleep on a typical night?', short: 'Hours of sleep', unit: 'hours', min: 2, max: 14, cmp: 'sleeps more on a typical night', top: 'sleeps the most', low: 'sleeps the least', est: 'How many hours does {name} sleep on a typical night?', say: '{name} sleeps {v} hours a night.' }),
  n({ id: 'snooze', ask: 'How many times do you hit snooze on a typical morning?', short: 'Snoozes per morning', unit: 'snoozes', min: 0, max: 30, cap: 12, sum: true, cmp: 'hits snooze more often', top: 'hits snooze the most', est: 'How many times does {name} hit snooze on a typical morning?', say: '{name} hits snooze {v} times a morning.' }),
  n({ id: 'shower', ask: 'How many minutes is your typical shower?', short: 'Shower length', unit: 'minutes', min: 1, max: 120, cmp: 'takes longer showers', top: 'takes the longest showers', low: 'takes the shortest showers', est: 'How many minutes is a typical shower for {name}?', say: '{name} showers for {v} minutes.' }),
  n({ id: 'coffee', ask: 'How many cups of coffee or tea do you drink on a typical day?', short: 'Cups of coffee or tea a day', unit: 'cups', min: 0, max: 20, cap: 10, sum: true, cmp: 'drinks more coffee or tea', top: 'drinks the most coffee or tea', est: 'How many cups of coffee or tea does {name} drink a day?', say: '{name} drinks {v} cups of coffee or tea a day.' }),
  n({ id: 'books', ask: 'How many books do you read in a typical year?', short: 'Books a year', unit: 'books', min: 0, max: 300, sum: true, cmp: 'reads more books a year', top: 'reads the most books', est: 'How many books does {name} read in a typical year?', say: '{name} reads {v} books a year.' }),
  n({ id: 'rewatch', ask: 'How many times have you seen your favorite movie?', short: 'Times watching a favorite movie', unit: 'times', min: 1, max: 500, log: true, cmp: 'has rewatched their favorite movie more', top: 'has rewatched their favorite movie the most', est: 'How many times has {name} seen their favorite movie?', say: '{name} has seen their favorite movie {v} times.' }),
  n({ id: 'roadtrip', ask: 'What is the longest road trip you have done, in hours of driving?', short: 'Longest road trip (hours)', unit: 'hours', min: 0, max: 200, cmp: 'has done a longer road trip', top: 'has done the longest road trip', est: 'How many hours of driving was {name}’s longest road trip?', say: '{name}’s longest road trip was {v} hours of driving.' }),
  n({ id: 'games', ask: 'How many hours of video games do you play in a typical week?', short: 'Gaming hours a week', unit: 'hours', min: 0, max: 100, cmp: 'plays more video games', top: 'plays the most video games', est: 'How many hours of video games does {name} play in a week?', say: '{name} plays {v} hours of video games a week.' }),
  n({ id: 'plants', ask: 'How many houseplants do you have (alive)?', short: 'Living houseplants', unit: 'plants', min: 0, max: 200, sum: true, cmp: 'has more houseplants', top: 'has the most houseplants', est: 'How many living houseplants does {name} have?', say: '{name} has {v} houseplants that are still alive.' }),
  n({ id: 'famous', ask: 'Roughly how many famous people have you met in person?', short: 'Celebrities met', unit: 'people', min: 0, max: 200, sum: true, cmp: 'has met more famous people', top: 'has met the most famous people', est: 'How many famous people has {name} met?', say: '{name} has met {v} famous people.' }),
  n({ id: 'memory', ask: 'How old were you in your earliest memory?', short: 'Age of earliest memory', unit: 'years old', min: 0, max: 12, cmp: 'has an earlier first memory', top: 'has the earliest first memory', est: 'How old was {name} in their earliest memory?', say: '{name}’s earliest memory is from age {v}.' }),

  // ---------- era questions: great when the room spans generations ----------
  n({ id: 'firstPhone', ask: 'How old were you when you got your first cell phone?', short: 'Age at first cell phone', unit: 'years old', min: 3, max: 80, era: true, later: true, cmp: 'got their first cell phone at an older age', top: 'was the oldest when they got their first cell phone', low: 'was the youngest when they got their first cell phone', est: 'How old was {name} when they got their first cell phone?', say: '{name} got their first cell phone at {v}.', na: 'Never had one' }),
  n({ id: 'firstNet', ask: 'How old were you the first time you used the internet?', short: 'Age first online', unit: 'years old', min: 1, max: 80, era: true, later: true, cmp: 'got online at an older age', top: 'was the oldest when they first went online', est: 'How old was {name} the first time they used the internet?', say: '{name} first went online at {v}.' }),
  n({ id: 'kidTV', ask: 'As a 10-year-old, how many hours of TV did you watch on a school day?', short: 'Childhood TV hours', unit: 'hours', min: 0, max: 12, era: true, later: true, cmp: 'watched more TV as a kid', top: 'watched the most TV as a kid', est: 'How many hours of TV did {name} watch on a school day at age 10?', say: '{name} watched {v} hours of TV a day as a 10-year-old.' }),
  c({ id: 'music', ask: 'As a teenager, what did you mostly listen to music on?', short: 'Teenage music player', options: ['Records', 'Cassettes', 'CDs', 'An MP3 player', 'Streaming'], era: true, later: true }),
  c({ id: 'firstCar', ask: 'How did you get your first car?', short: 'First car', options: ['Bought it new', 'Bought it used', 'Received it new', 'Received it used', 'Never had one'], era: true, later: true }),
  s({ id: 'oldMusic', ask: 'Which music do you like better, today’s or what you heard as a teen?', short: 'Music was better back then', rate: 'the music of their teenage years', lo: 'Today’s music', hi: 'Music from my teens', era: true, later: true }),

  // ---------- generation-tailored (only when most of the room shares one) ----------
  c({ id: 'chats', ask: 'How many group chats are you in?', short: 'Group chats', options: ['0–3', '4–10', '11–25', 'More than 25'], ordered: true, gens: ['genz', 'millennial'], later: true, cmp: 'is in more group chats', top: 'is in the most group chats' }),
  s({ id: 'oldPosts', ask: 'How embarrassing are your oldest social media posts?', short: 'Old posts cringe', rate: 'how embarrassing their old posts are', lo: 'Totally fine', hi: 'Please delete', gens: ['genz', 'millennial'], later: true }),
  c({ id: 'mixtape', ask: 'Have you ever made someone a mixtape or burned them a CD?', short: 'Made a mixtape', options: ['Many times', 'Once or twice', 'Never'], gens: ['millennial', 'genx', 'boomer'], later: true }),
  n({ id: 'reunion', ask: 'How many people from your high school class do you still talk to?', short: 'High school friends kept', unit: 'people', min: 0, max: 100, sum: true, gens: ['millennial', 'genx', 'boomer'], later: true, cmp: 'still talks to more high school classmates', top: 'keeps up with the most classmates', est: 'How many high school classmates does {name} still talk to?', say: '{name} still talks to {v} people from high school.' }),
  c({ id: 'slang', ask: 'How often do you use slang you learned from people younger than you?', short: 'Borrowed slang', options: ['Never', 'Rarely', 'Often', 'Only as a joke'], gens: ['genx', 'boomer'], later: true }),

  // nostalgia polls: one era's pop culture, only for the generation that grew up with it
  c({ id: 'gxHang', ask: 'Best place to hang out as a teen?', short: 'Teen hangout', options: ['The mall', 'The arcade', 'The roller rink', 'A parking lot', 'Someone’s basement'], gens: ['genx', 'boomer'], later: true }),
  c({ id: 'bmDate', ask: 'Best date night back in the day?', short: 'Classic date night', options: ['Drive-in movie', 'Soda fountain', 'Sock hop', 'Roller rink', 'Bowling alley'], gens: ['boomer'], later: true }),

  // ---------- city (only when most of the room lives in the same city) ----------
  n({ id: 'cityYears', ask: 'How many years have you lived in {city}?', short: 'Years in {city}', unit: 'years', min: 0, max: 90, city: true, later: true, cmp: 'has lived in {city} longer', top: 'has lived in {city} the longest', est: 'How many years has {name} lived in {city}?', say: '{name} has lived in {city} for {v} years.' }),
  s({ id: 'cityFood', ask: 'Rate the food scene in {city}.', short: '{city} food scene', rate: 'the {city} food scene', lo: 'Bleak', hi: 'World class', city: true, later: true }),
  s({ id: 'cityDrivers', ask: 'Rate the drivers in {city}.', short: '{city} drivers', rate: '{city}’s drivers', lo: 'Terrible drivers', hi: 'Excellent drivers', city: true, later: true }),
  n({ id: 'cityDinner', ask: 'How many minutes would you drive across {city} for a great dinner?', short: 'Minutes to drive for dinner', unit: 'minutes', min: 0, max: 240, city: true, later: true, cmp: 'would drive farther across {city} for dinner', top: 'would drive the farthest for dinner', est: 'How many minutes would {name} drive across {city} for a great dinner?', say: '{name} would drive {v} minutes across {city} for dinner.' }),
  c({ id: 'cityLeave', ask: 'What would you do if you got a dream job offer far from {city}?', short: 'Leave {city} for a dream job', options: ['Pack tonight', 'Think about it', 'Negotiate remote', 'Never leaving'], city: true, later: true }),
  c({ id: 'citySeason', ask: 'Best season in {city}?', short: 'Best season in {city}', options: ['Spring', 'Summer', 'Fall', 'Winter'], city: true, later: true }),

  // ---------- 0–10 ratings ("who rated X higher") ----------
  s({ id: 'cook', ask: 'Rate your own cooking.', short: 'Own cooking', rate: 'their own cooking', lo: 'Smoke alarm', hi: 'Chef' }),
  s({ id: 'driving', ask: 'Rate your own driving.', short: 'Own driving', rate: 'their own driving', lo: 'Hazard', hi: 'Flawless' }),
  s({ id: 'singing', ask: 'Rate your own singing voice.', short: 'Own singing', rate: 'their own singing', lo: 'Cats fleeing', hi: 'Record deal' }),
  s({ id: 'dancing', ask: 'Rate your own dancing.', short: 'Own dancing', rate: 'their own dancing', lo: 'Statue', hi: 'Music video' }),
  s({ id: 'direction', ask: 'Rate your sense of direction.', short: 'Sense of direction', rate: 'their sense of direction', lo: 'Lost in a parking lot', hi: 'Human compass' }),
  s({ id: 'spice', ask: 'How much spice can you handle?', short: 'Spice tolerance', rate: 'their spice tolerance', lo: 'Mild only', hi: 'The hottest sauce' }),
  s({ id: 'messy', ask: 'How messy is your bedroom right now?', short: 'Bedroom mess', rate: 'how messy their bedroom is', lo: 'Spotless', hi: 'Disaster zone' }),
  s({ id: 'compete', ask: 'How competitive are you?', short: 'Competitiveness', rate: 'their own competitiveness', lo: 'Just here for snacks', hi: 'Flips the board' }),
  s({ id: 'morning', ask: 'How much of a morning person are you?', short: 'Morning person', rate: 'how much of a morning person they are', lo: 'Do not speak to me', hi: 'Up with the birds' }),
  s({ id: 'patience', ask: 'How patient are you in traffic?', short: 'Patience in traffic', rate: 'their patience in traffic', lo: 'Honking already', hi: 'Zen monk' }),
  s({ id: 'horror', ask: 'How much do you enjoy horror movies?', short: 'Love of horror movies', rate: 'their love of horror movies', lo: 'Hide under a blanket', hi: 'The scarier the better' }),
  s({ id: 'camping', ask: 'How much would you enjoy a week of camping with no electricity?', short: 'Enjoying a no-power camping week', rate: 'a week of camping with no electricity' }),
  s({ id: 'spontan', ask: 'How likely are you to say yes to a surprise trip leaving tomorrow?', short: 'Yes to a surprise trip', rate: 'their odds of saying yes to a surprise trip', lo: 'No chance', hi: 'Already packing' }),
  s({ id: 'ghosts', ask: 'How much do you believe in ghosts?', short: 'Belief in ghosts', rate: 'their belief in ghosts', lo: 'Nonsense', hi: 'Saw one last week' }),
  s({ id: 'aliens', ask: 'How sure are you that aliens have visited Earth?', short: 'Aliens have visited', rate: 'how sure they are aliens have visited', lo: 'Never happened', hi: 'Certain' }),
  s({ id: 'tech', ask: 'How good are you with technology?', short: 'Tech skills', rate: 'their own tech skills', lo: 'Is it plugged in?', hi: 'Family IT desk' }),
  s({ id: 'smalltalk', ask: 'How much do you enjoy small talk with strangers?', short: 'Small talk with strangers', rate: 'small talk with strangers', lo: 'Dread', hi: 'Love it' }),
  s({ id: 'planner', ask: 'How far ahead do you plan your vacations?', short: 'Vacation planning', rate: 'how much they plan vacations', lo: 'Wing it', hi: 'Spreadsheet' }),
  s({ id: 'snow', ask: 'How much do you love snow?', short: 'Love of snow', rate: 'their love of snow', lo: 'Move me south', hi: 'Let it snow' }),
  s({ id: 'hometown', ask: 'How much do you miss the place you grew up?', short: 'Missing their hometown', rate: 'how much they miss their hometown', lo: 'Never miss it', hi: 'Miss it every day', later: true }),
  s({ id: 'gullible', ask: 'How easily could someone convince you of a fake fact?', short: 'Gullibility', rate: 'their own gullibility', lo: 'Almost impossible', hi: 'Very easily' }),
  s({ id: 'pda', ask: 'How awkward are you about public displays of affection?', short: 'PDA awkwardness', rate: 'how awkward PDA makes them', lo: 'Not at all', hi: 'Extremely awkward' }),

  // ---------- multiple choice ----------
  c({ id: 'vacation', ask: 'Pick a vacation.', short: 'Ideal vacation', options: ['Beach', 'Mountains', 'Big city', 'Theme park', 'Road trip', 'Stay home'] }),
  c({ id: 'pineapple', ask: 'Pineapple on pizza?', short: 'Pineapple on pizza', options: ['Yes', 'No', 'Only when nobody is looking'] }),
  c({ id: 'power', ask: 'Pick a superpower.', short: 'Superpower', options: ['Flying', 'Invisibility', 'Reading minds', 'Teleporting', 'Super strength', 'Talking to animals'] }),
  c({ id: 'scared', ask: 'Which of these scares you most?', short: 'Biggest fear', options: ['Heights', 'Deep water', 'Spiders', 'Clowns', 'Public speaking', 'The dark'] }),
  c({ id: 'timeTravel', ask: 'One trip in a time machine:', short: 'Time-machine trip', options: ['See dinosaurs', 'Ancient Rome', 'The 1920s', '100 years ahead', '1,000 years ahead', 'Stay put'] }),
  c({ id: 'party', ask: 'What are you usually doing at a party?', short: 'Party role', options: ['Running the music', 'In the kitchen', 'Petting the host’s pet', 'First to leave', 'Last to leave'] }),
  c({ id: 'zombie', ask: 'Your role in a zombie apocalypse:', short: 'Zombie apocalypse role', options: ['Leader', 'Medic', 'Cook', 'Scout', 'First to go'] }),
  c({ id: 'oddPet', ask: 'You must own one unusual pet:', short: 'Unusual pet', options: ['Goat', 'Owl', 'Snake', 'Pig', 'Tarantula', 'Capybara'] }),
  c({ id: 'lastMeal', ask: 'Pick a last meal.', short: 'Last meal', options: ['Pizza', 'Tacos', 'Sushi', 'Steak', 'Pasta', 'Breakfast food', 'Something else'] }),
  c({ id: 'found100', ask: 'A lost-and-found lets you keep an unclaimed $100. What would you do with it?', short: 'A found $100', options: ['Food', 'Clothes', 'Savings', 'An experience', 'Give it away', 'A novelty buy'] }),
  c({ id: 'concerts', ask: 'Roughly how many concerts have you been to?', short: 'Concerts attended', options: ['None', '1–5', '6–20', '21–50', 'More than 50'], ordered: true, cmp: 'has been to more concerts', top: 'has been to the most concerts' }),
  c({ id: 'unread', ask: 'Unread emails right now? (Guess, no checking!)', short: 'Unread emails', options: ['Zero', '1–50', '51–500', '501–5,000', 'More than 5,000'], ordered: true, cmp: 'has more unread emails', top: 'has the most unread emails' }),
  c({ id: 'photos', ask: 'Photos on your phone? (Guess, no checking!)', short: 'Photos on their phone', options: ['Under 500', '500–1,999', '2,000–9,999', '10,000–30,000', 'More than 30,000'], ordered: true, cmp: 'has more photos on their phone', top: 'has the most photos on their phone' }),
  c({ id: 'tabs', ask: 'Browser tabs open on your phone? (Guess, no checking!)', short: 'Open browser tabs', options: ['0–5', '6–20', '21–100', 'Over 100'], ordered: true, cmp: 'has more tabs open', top: 'has the most tabs open', na: 'I don’t use a phone browser' }),
  c({ id: 'texts', ask: 'Texts you send on a typical day?', short: 'Texts a day', options: ['Under 10', '10–50', '51–150', 'Over 150'], ordered: true, cmp: 'sends more texts', top: 'sends the most texts' }),
  c({ id: 'early', ask: 'Would you rather always be 10 minutes early or 20 minutes late?', short: 'Early or late', options: ['10 minutes early', '20 minutes late'] }),
  c({ id: 'socks', ask: 'Socks with sandals: acceptable?', short: 'Socks with sandals', options: ['Yes', 'No', 'Only at home'] }),
  c({ id: 'hotdog', ask: 'Is a hot dog a sandwich?', short: 'Hot dog a sandwich?', options: ['Yes', 'No', 'It is its own thing'] }),
  c({ id: 'mosquito', ask: 'Fight one bear-sized mosquito or fifty mosquito-sized bears?', short: 'Mosquito or bears', options: ['One giant mosquito', 'Fifty tiny bears'] }),
  c({ id: 'cookie', ask: 'Best cookie?', short: 'Best cookie', options: ['Crunchy', 'Chewy', 'Raw dough'] }),
  c({ id: 'animals', ask: 'Talk to animals or speak every human language?', short: 'Animals or languages', options: ['Talk to animals', 'Every language'] }),
  c({ id: 'tp', ask: 'Toilet paper: over or under?', short: 'Toilet paper', options: ['Over', 'Under', 'Never noticed'] }),
  c({ id: 'milk', ask: 'Cereal first or milk first?', short: 'Cereal or milk first', options: ['Cereal first', 'Milk first', 'No milk at all'] }),
  c({ id: 'space', ask: 'A free seat on a rocket to space tomorrow:', short: 'Free trip to space', options: ['Instantly', 'Maybe', 'Absolutely not'] }),
  c({ id: 'bed', ask: 'Do you make your bed every morning?', short: 'Makes the bed', options: ['Always', 'Sometimes', 'Never'] }),
  c({ id: 'pillows', ask: 'How many pillows belong on a bed?', short: 'Ideal pillows', options: ['One', 'Two', 'Three or four', 'Five or more'], ordered: true, cmp: 'wants more pillows', top: 'wants the most pillows' }),
  c({ id: 'rewind', ask: 'A rewind button or a pause button for your life?', short: 'Rewind or pause', options: ['Rewind', 'Pause'] }),
  c({ id: 'ice', ask: 'Ice in your drinks?', short: 'Ice in drinks', options: ['Lots', 'A little', 'Never'] }),
  c({ id: 'song', ask: 'What do you do when a song you love plays in public?', short: 'Song in public', options: ['Sing along', 'Hum quietly', 'Freeze like a statue'] }),
  c({ id: 'ocean', ask: 'Explore the deep ocean or outer space?', short: 'Ocean or space', options: ['Deep ocean', 'Outer space'] }),
  c({ id: 'soup', ask: 'Is cereal a soup?', short: 'Cereal a soup?', options: ['Yes', 'No', 'Only with milk'] }),
  c({ id: 'surprise', ask: 'Surprise parties thrown for you:', short: 'Surprise parties', options: ['Love them', 'Hate them', 'Depends who comes'] }),
  c({ id: 'fakeCall', ask: 'Have you pretended to be on the phone to avoid someone?', short: 'Fake phone call', options: ['Yes', 'No'] }),
  c({ id: 'season', ask: 'Best season?', short: 'Best season', options: ['Spring', 'Summer', 'Fall', 'Winter'] }),
  c({ id: 'dragon', ask: 'Have a dragon or be a dragon?', short: 'Have or be a dragon', options: ['Have a dragon', 'Be a dragon'] }),
  c({ id: 'clap', ask: 'Clap when the plane lands?', short: 'Clap on landing', options: ['Yes', 'No', 'Only if it was bumpy'] }),
  c({ id: 'treehouse', ask: 'Live in a treehouse or a houseboat?', short: 'Treehouse or houseboat', options: ['Treehouse', 'Houseboat'] }),
  c({ id: 'lastPage', ask: 'Do you read the last page of a book first?', short: 'Reads the ending first', options: ['Never', 'Sometimes', 'Always'] }),
  c({ id: 'senses', ask: 'Lose your sense of taste or smell?', short: 'Taste or smell', options: ['Taste', 'Smell'] }),
  c({ id: 'regift', ask: 'Have you ever regifted a present?', short: 'Regifted', options: ['Yes, on purpose', 'No', 'Yes, by mistake'] }),
  c({ id: 'xBody', ask: 'Your body count?', short: 'Body count', options: ['0', '1 to 3', '4 to 10', '11 to 25', 'More than 25'], mature: true }),
  c({ id: 'xPublic', ask: 'Ever had sex somewhere you could have been caught?', short: 'Risky public hookup', options: ['Never', 'Once', 'A few times', 'That is the whole point'], mature: true }),
  c({ id: 'xNudes', ask: 'Ever sent a nude?', short: 'Sent a nude', options: ['Never', 'Yes', 'Yes, and regretted it'], mature: true }),
  c({ id: 'xThree', ask: 'Ever had a threesome?', short: 'Threesome', options: ['No, never would', 'No, but I would', 'Yes'], mature: true }),
  c({ id: 'xToy', ask: 'How many sex toys do you own?', short: 'Sex toys owned', options: ['None', 'One', '2 to 4', '5 or more', 'I lost count'], mature: true }),
  c({ id: 'xFake', ask: 'Ever faked an orgasm?', short: 'Faked it', options: ['Never', 'Once or twice', 'Regularly'], mature: true }),
  c({ id: 'xTime', ask: 'Favorite time for sex?', short: 'Favorite time for sex', options: ['Morning', 'Afternoon', 'Night', 'Whenever'], mature: true }),
  c({ id: 'xOne', ask: 'Ever had a one-night stand?', short: 'One-night stand', options: ['Never', 'Once', 'More than once'], mature: true }),
  c({ id: 'xWalk', ask: 'Ever been walked in on during sex?', short: 'Walked in on', options: ['No', 'Yes, by a roommate', 'Yes, by family', 'Yes, by a stranger'], mature: true }),
  c({ id: 'xApp', ask: 'Ever hooked up with someone from a dating app?', short: 'Dating app hookup', options: ['Never', 'Once', 'Lots of times'], mature: true }),
  s({ id: 'xKink', ask: 'How kinky are you, honestly?', short: 'Kinkiness', rate: 'how kinky they are', lo: 'Lights off, missionary', hi: 'Bring the whip', mature: true }),
  s({ id: 'xLoud', ask: 'How loud are you in bed?', short: 'Loud in bed', rate: 'how loud they are in bed', lo: 'Silent', hi: 'Neighbors complain', mature: true }),
  c({ id: 'peek', ask: 'What would you do if your partner left their phone unlocked?', short: 'Unlocked phone', options: ['Leave it', 'Glance at the lock screen', 'Look through it'], na: 'No partner' }),
  c({ id: 'search', ask: 'Who would you rather see your search history: your boss or your mom?', short: 'Boss or mom', options: ['My boss', 'My mom'] }),

  // ---------- short answers (rare: one per ask at most) ----------
  t({ id: 'dreamJob', ask: 'Your job if money did not matter:', short: 'Dream job', placeholder: 'e.g. lighthouse keeper' }),
  t({ id: 'snack', ask: 'A snack you could eat every single day:', short: 'Daily snack', placeholder: 'e.g. pickles' }),
  t({ id: 'dragonName', ask: 'Name your pet dragon:', short: 'Pet dragon name', placeholder: 'e.g. Sir Toasty' }),
  t({ id: 'erase', ask: 'One food you would erase from existence:', short: 'Food to erase', placeholder: 'e.g. olives' }),
  t({ id: 'memoir', ask: 'The title of your autobiography:', short: 'Autobiography title', placeholder: 'e.g. Five More Minutes', later: true }),

  // ======================================================================================================
  // Bank expansion (v2): sized so that across ~20 sessions most questions are seen at most once.
  // ======================================================================================================

  // ---------- more hypothetical numbers ----------
  n({ id: 'spiderRoom', ask: 'What is the least money you would take to spend an hour in a room with 1,000 harmless spiders?', short: 'Price for an hour with spiders', unit: 'dollars', min: 0, max: 10000000, log: true, cmp: 'needs more money to sit with 1,000 spiders', top: 'needs the most money to sit with the spiders', low: 'would take the least money to sit with the spiders', est: 'How much would {name} need to be paid to spend an hour with 1,000 spiders?', say: '{name} would spend an hour with 1,000 spiders for ${v}.' }),
  n({ id: 'karaoke', ask: 'What is the least money you would take to sing karaoke alone in front of 200 strangers?', short: 'Price for solo karaoke', unit: 'dollars', min: 0, max: 10000000, log: true, cmp: 'needs more money to sing karaoke for strangers', top: 'needs the most money to sing for strangers', low: 'would take the least money to sing for strangers', est: 'How much would {name} need to sing karaoke in front of 200 strangers?', say: '{name} would sing karaoke for 200 strangers for ${v}.' }),
  n({ id: 'tattoo', ask: 'What is the least money you would take to get a small tattoo picked by this room?', short: 'Price for a tattoo the room picks', unit: 'dollars', min: 0, max: 100000000, log: true, cmp: 'needs more money to get a tattoo the room picks', top: 'needs the most money for a room-picked tattoo', low: 'would take the least money for a tattoo the room picks', est: 'How much would {name} need to get a tattoo this room picks?', say: '{name} would get a tattoo this room picks for ${v}.' }),
  n({ id: 'snake', ask: 'What is the least money you would take to hold a large snake for five minutes?', short: 'Price to hold a snake', unit: 'dollars', min: 0, max: 1000000, log: true, cmp: 'needs more money to hold a snake', top: 'needs the most money to hold a snake', low: 'would take the least money to hold a snake', est: 'How much would {name} need to hold a big snake for five minutes?', say: '{name} would hold a snake for five minutes for ${v}.' }),
  n({ id: 'bungee', ask: 'What is the least money you would take to bungee jump tomorrow?', short: 'Price to bungee jump', unit: 'dollars', min: 0, max: 10000000, log: true, cmp: 'needs more money to bungee jump', top: 'needs the most money to bungee jump', low: 'would take the least money to bungee jump', est: 'How much would {name} need to be paid to bungee jump tomorrow?', say: '{name} would bungee jump for ${v}.' }),
  n({ id: 'celebDinner', ask: 'What is the most you would pay for dinner with your favorite celebrity?', short: 'Price of a celebrity dinner', unit: 'dollars', min: 0, max: 10000000, log: true, cmp: 'would pay more for a celebrity dinner', top: 'would pay the most for a celebrity dinner', est: 'How much would {name} pay for dinner with their favorite celebrity?', say: '{name} would pay ${v} for dinner with their favorite celebrity.' }),
  n({ id: 'ticket', ask: 'What is the most you would pay for a ticket to see your favorite performer?', short: 'Most paid for a concert ticket', unit: 'dollars', min: 0, max: 100000, log: true, cmp: 'would pay more for a concert ticket', top: 'would pay the most for a concert ticket', est: 'How much would {name} pay to see their favorite performer?', say: '{name} would pay ${v} to see their favorite performer.' }),
  n({ id: 'shoesPrice', ask: 'What is the most you would pay for one pair of shoes?', short: 'Most paid for shoes', unit: 'dollars', min: 0, max: 100000, log: true, cmp: 'would pay more for shoes', top: 'would pay the most for shoes', low: 'would pay the least for shoes', est: 'What is the most {name} would pay for a pair of shoes?', say: '{name} would pay up to ${v} for shoes.' }),
  n({ id: 'coffeePrice', ask: 'What is the most you would pay for a single cup of coffee?', short: 'Most paid for a coffee', unit: 'dollars', min: 0, max: 200, step: 0.5, cmp: 'would pay more for one coffee', top: 'would pay the most for a coffee', est: 'What is the most {name} would pay for one cup of coffee?', say: '{name} would pay up to ${v} for a coffee.' }),
  n({ id: 'haircut', ask: 'What is the most you would pay for a haircut?', short: 'Most paid for a haircut', unit: 'dollars', min: 0, max: 10000, log: true, cmp: 'would pay more for a haircut', top: 'would pay the most for a haircut', low: 'would pay the least for a haircut', est: 'What is the most {name} would pay for a haircut?', say: '{name} would pay up to ${v} for a haircut.' }),
  n({ id: 'island', ask: 'With all the supplies you need, how many months could you live alone on a tropical island?', short: 'Months alone on an island', unit: 'months', min: 0, max: 240, cmp: 'could last longer alone on an island', top: 'could last the longest alone on an island', low: 'would want off the island first', est: 'How many months could {name} live alone on a stocked island?', say: '{name} could live alone on an island for {v} months.' }),
  n({ id: 'elevator', ask: 'How many hours could you stay stuck in an elevator before losing it?', short: 'Hours stuck in an elevator', unit: 'hours', min: 0, max: 72, cmp: 'could stay calm longer in a stuck elevator', top: 'would stay calm the longest in a stuck elevator', low: 'would lose it first in an elevator', est: 'How many hours could {name} be stuck in an elevator before losing it?', say: '{name} could be stuck in an elevator for {v} hours.' }),
  n({ id: 'noSugar', ask: 'How many days in a row could you go with no sweets at all?', short: 'Days with no sweets', unit: 'days', min: 0, max: 365, cmp: 'could go longer without sweets', top: 'could go the longest without sweets', low: 'would cave first for sweets', est: 'How many days could {name} go without any sweets?', say: '{name} could go {v} days without sweets.' }),
  n({ id: 'sameMeal', ask: 'How many days in a row could you eat the exact same dinner before cracking?', short: 'Days of the same dinner', unit: 'days', min: 0, max: 365, cmp: 'could eat the same dinner more days in a row', top: 'could eat the same dinner the longest', est: 'How many days in a row could {name} eat the same dinner?', say: '{name} could eat the same dinner {v} days in a row.' }),
  n({ id: 'awake', ask: 'How many hours could you stay awake in a row?', short: 'Hours awake in a row', unit: 'hours', min: 0, max: 120, cmp: 'thinks they could stay awake longer', top: 'thinks they could stay awake the longest', est: 'How many hours in a row could {name} stay awake?', say: '{name} could stay awake {v} hours in a row.' }),
  n({ id: 'iceBath', ask: 'How many seconds could you sit in an ice bath?', short: 'Seconds in an ice bath', unit: 'seconds', min: 0, max: 3600, log: true, cmp: 'thinks they could last longer in an ice bath', top: 'could last the longest in an ice bath', est: 'How many seconds could {name} sit in an ice bath?', say: '{name} could sit in an ice bath for {v} seconds.' }),
  n({ id: 'plank', ask: 'How many seconds could you hold a plank right now?', short: 'Seconds holding a plank', unit: 'seconds', min: 0, max: 1200, cmp: 'thinks they could hold a plank longer', top: 'thinks they could hold a plank the longest', est: 'How many seconds could {name} hold a plank?', say: '{name} could hold a plank for {v} seconds.' }),
  n({ id: 'grapes', ask: 'How many tossed grapes could you catch in your mouth in a row?', short: 'Grapes caught in a row', unit: 'grapes', min: 0, max: 200, sum: true, cmp: 'thinks they could catch more grapes', top: 'thinks they could catch the most grapes', est: 'How many grapes in a row could {name} catch in their mouth?', say: '{name} could catch {v} grapes in a row.' }),
  n({ id: 'throw', ask: 'How far could you throw a baseball, in feet?', short: 'Baseball throw (feet)', unit: 'feet', min: 0, max: 450, cmp: 'thinks they could throw a ball farther', top: 'thinks they could throw a ball the farthest', est: 'How many feet could {name} throw a baseball?', say: '{name} could throw a baseball {v} feet.' }),
  n({ id: 'bags', ask: 'How many grocery bags could you carry from the car in one trip?', short: 'Grocery bags in one trip', unit: 'bags', min: 0, max: 50, sum: true, cmp: 'would carry more grocery bags in one trip', top: 'refuses to make a second trip the most', est: 'How many grocery bags would {name} carry in one trip?', say: '{name} would carry {v} grocery bags in one trip.', cap: 15 }),
  n({ id: 'lost', ask: 'How many minutes would you stay lost before checking a map or asking for help?', short: 'Minutes lost before asking', unit: 'minutes', min: 0, max: 300, cmp: 'would stay lost longer before asking for help', top: 'would stay lost the longest', low: 'would ask for directions the fastest', est: 'How many minutes would {name} stay lost before checking a map?', say: '{name} would stay lost {v} minutes before asking.' }),
  n({ id: 'clones', ask: 'How many clones of yourself would you want?', short: 'Clones wanted', unit: 'clones', min: 0, max: 1000, log: true, sum: true, cmp: 'wants more clones of themselves', top: 'wants the most clones', est: 'How many clones of themselves would {name} want?', say: '{name} would want {v} clones of themselves.', cap: 15 }),
  n({ id: 'cliff', ask: 'What is the highest you would cliff-jump into deep water, in feet?', short: 'Highest cliff jump (feet)', unit: 'feet', min: 0, max: 200, cmp: 'would cliff-jump from higher', top: 'would cliff-jump from the highest', low: 'would stay closest to the water', est: 'How many feet high would {name} cliff-jump from?', say: '{name} would cliff-jump from {v} feet.' }),
  n({ id: 'hold', ask: 'How many minutes would you stay on hold with customer service before hanging up?', short: 'Minutes on hold', unit: 'minutes', min: 0, max: 300, cmp: 'would stay on hold longer', top: 'would stay on hold the longest', low: 'would hang up first', est: 'How many minutes would {name} stay on hold?', say: '{name} would stay on hold for {v} minutes.' }),
  n({ id: 'meeting', ask: 'How many minutes into a meeting do you stop paying attention?', short: 'Minutes of meeting attention', unit: 'minutes', min: 0, max: 180, cmp: 'pays attention longer in meetings', top: 'pays attention the longest in meetings', low: 'zones out of meetings the fastest', est: 'How many minutes into a meeting does {name} stop paying attention?', say: '{name} stops paying attention {v} minutes into a meeting.' }),
  n({ id: 'movieLength', ask: 'What is the ideal length for a movie, in minutes?', short: 'Ideal movie length', unit: 'minutes', min: 20, max: 300, cmp: 'likes longer movies', top: 'likes the longest movies', low: 'likes the shortest movies', est: 'How long is the ideal movie, according to {name}?', say: '{name} thinks the ideal movie is {v} minutes.' }),
  n({ id: 'binge', ask: 'How many episodes of a show can you watch in one sitting?', short: 'Episodes in one sitting', unit: 'episodes', min: 0, max: 60, sum: true, cmp: 'can binge more episodes in one sitting', top: 'can binge the most episodes', est: 'How many episodes can {name} watch in one sitting?', say: '{name} can watch {v} episodes in one sitting.' }),
  n({ id: 'partySize', ask: 'How many people is the ideal party?', short: 'Ideal party size', unit: 'people', min: 2, max: 1000, log: true, cmp: 'likes bigger parties', top: 'likes the biggest parties', low: 'likes the smallest parties', est: 'How many people is the ideal party for {name}?', say: '{name}’s ideal party has {v} people.' }),
  n({ id: 'happyAge', ask: 'If you could stay one age forever, what age would it be?', short: 'Age to stay forever', unit: 'years old', min: 1, max: 100, cmp: 'would pick an older age to stay forever', top: 'would stay at the oldest age', low: 'would stay at the youngest age', est: 'What age would {name} stay forever?', say: '{name} would stay {v} forever.' }),
  n({ id: 'feelAge', ask: 'How old do you feel inside?', short: 'Age they feel inside', unit: 'years old', min: 1, max: 120, cmp: 'feels older inside', top: 'feels the oldest inside', low: 'feels the youngest inside', est: 'How old does {name} feel inside?', say: '{name} feels {v} inside.' }),
  n({ id: 'battery', ask: 'At what phone battery percent do you start to panic?', short: 'Battery panic point', unit: '%', min: 0, max: 100, cmp: 'panics about their battery sooner', top: 'panics about their battery the soonest', low: 'lets their battery run the lowest', est: 'At what battery percent does {name} start to panic?', say: '{name} panics at {v}% battery.' }),
  n({ id: 'thermostat', ask: 'What is the perfect indoor temperature, in °F?', short: 'Perfect room temperature', unit: '°F', min: 50, max: 90, cmp: 'likes it warmer indoors', top: 'likes it the warmest indoors', low: 'likes it the coldest indoors', est: 'What indoor temperature does {name} think is perfect?', say: '{name} likes it {v}°F indoors.' }),
  n({ id: 'tip', ask: 'What percent do you usually tip at a sit-down restaurant?', short: 'Usual restaurant tip', unit: '%', min: 0, max: 60, cmp: 'tips more', top: 'tips the most', low: 'tips the least', est: 'What percent does {name} usually tip?', say: '{name} usually tips {v}%.' }),
  n({ id: 'leftovers', ask: 'How many days old can leftovers be before you will not eat them?', short: 'Oldest leftovers they would eat', unit: 'days', min: 0, max: 60, cmp: 'would eat older leftovers', top: 'would eat the oldest leftovers', low: 'is strictest about leftovers', est: 'How many days old can leftovers be for {name}?', say: '{name} will eat leftovers up to {v} days old.' }),
  n({ id: 'fiveSec', ask: 'How many seconds does the "five-second rule" really allow for dropped food?', short: 'Real five-second rule', unit: 'seconds', min: 0, max: 3600, log: true, cmp: 'is more relaxed about dropped food', top: 'is the most relaxed about dropped food', low: 'is strictest about dropped food', est: 'How many seconds does {name} give dropped food?', say: 'For {name}, the five-second rule is {v} seconds.' }),
  n({ id: 'liveTo', ask: 'How old would you like to live to?', short: 'Age they want to reach', unit: 'years old', min: 1, max: 200, cmp: 'wants to live longer', top: 'wants to live the longest', est: 'How old would {name} like to live to?', say: '{name} would like to live to {v}.' }),
  n({ id: 'sharks', ask: 'For $10,000, how many feet away from a shark would you swim?', short: 'Closest they would swim to a shark', unit: 'feet', min: 0, max: 1000, log: true, cmp: 'would keep a bigger distance from a shark', top: 'would stay the farthest from a shark', low: 'would swim the closest to a shark', est: 'For $10,000, how close (in feet) would {name} swim to a shark?', say: '{name} would swim {v} feet from a shark for $10,000.' }),
  n({ id: 'candles', ask: 'How many birthday candles could you blow out in one breath?', short: 'Candles in one breath', unit: 'candles', min: 0, max: 300, sum: true, cmp: 'thinks they could blow out more candles', top: 'thinks they could blow out the most candles', est: 'How many birthday candles could {name} blow out in one breath?', say: '{name} could blow out {v} candles in one breath.' }),
  n({ id: 'lyrics', ask: 'How many songs could you sing all the words to, start to finish?', short: 'Songs they know by heart', unit: 'songs', min: 0, max: 2000, log: true, sum: true, cmp: 'knows more songs by heart', top: 'knows the most songs by heart', est: 'How many songs does {name} know all the words to?', say: '{name} knows all the words to {v} songs.' }),
  n({ id: 'capitals', ask: 'How many US state capitals could you name right now?', short: 'State capitals they could name', unit: 'capitals', min: 0, max: 50, cmp: 'could name more state capitals', top: 'could name the most state capitals', est: 'How many state capitals could {name} name?', say: '{name} could name {v} state capitals.' }),
  n({ id: 'presidents', ask: 'How many US presidents could you name in two minutes?', short: 'Presidents named in 2 minutes', unit: 'presidents', min: 0, max: 100, cmp: 'could name more presidents', top: 'could name the most presidents', est: 'How many presidents could {name} name in two minutes?', say: '{name} could name {v} presidents in two minutes.' }),
  n({ id: 'bdays', ask: 'How many people’s birthdays do you know by heart?', short: 'Birthdays known by heart', unit: 'birthdays', min: 0, max: 200, sum: true, cmp: 'knows more birthdays by heart', top: 'knows the most birthdays by heart', est: 'How many birthdays does {name} know by heart?', say: '{name} knows {v} birthdays by heart.' }),
  n({ id: 'birds', ask: 'How many kinds of birds could you recognize on sight?', short: 'Birds they could identify', unit: 'kinds', min: 0, max: 1000, log: true, cmp: 'can recognize more birds', top: 'can recognize the most birds', est: 'How many kinds of birds can {name} recognize?', say: '{name} can recognize {v} kinds of birds.' }),
  n({ id: 'stars', ask: 'How many constellations could you point out in the night sky?', short: 'Constellations they know', unit: 'constellations', min: 0, max: 88, sum: true, cmp: 'can find more constellations', top: 'can find the most constellations', est: 'How many constellations could {name} point out?', say: '{name} could point out {v} constellations.' }),
  n({ id: 'pullups', ask: 'How many pull-ups could you do right now?', short: 'Pull-ups', unit: 'pull-ups', min: 0, max: 100, sum: true, cmp: 'thinks they could do more pull-ups', top: 'thinks they could do the most pull-ups', est: 'How many pull-ups does {name} think they can do?', say: '{name} could do {v} pull-ups.' }),
  n({ id: 'laps', ask: 'How many lengths of a pool could you swim right now without stopping?', short: 'Pool lengths without stopping', unit: 'lengths', min: 0, max: 400, cmp: 'thinks they could swim more lengths', top: 'thinks they could swim the most lengths', est: 'How many pool lengths could {name} swim without stopping?', say: '{name} could swim {v} lengths without stopping.' }),
  n({ id: 'jump', ask: 'How far could you jump from a standing start, in feet?', short: 'Standing jump (feet)', unit: 'feet', min: 0, max: 15, cmp: 'thinks they could jump farther', top: 'thinks they could jump the farthest', est: 'How many feet could {name} jump from standing?', say: '{name} could jump {v} feet from standing.' }),
  n({ id: 'eggs', ask: 'How many eggs could you eat in one sitting?', short: 'Eggs in one sitting', unit: 'eggs', min: 0, max: 60, sum: true, cmp: 'could eat more eggs', top: 'could eat the most eggs', est: 'How many eggs could {name} eat in one sitting?', say: '{name} could eat {v} eggs in one sitting.', cap: 15 }),
  n({ id: 'paperPlane', ask: 'How many feet would your best paper airplane fly?', short: 'Paper airplane distance', unit: 'feet', min: 0, max: 300, cmp: 'thinks their paper plane would fly farther', top: 'thinks their paper plane would fly the farthest', est: 'How many feet would {name}’s best paper airplane fly?', say: '{name}’s paper airplane would fly {v} feet.' }),
  n({ id: 'water', ask: 'How many glasses of water do you drink on a typical day?', short: 'Glasses of water a day', unit: 'glasses', min: 0, max: 30, cap: 15, sum: true, cmp: 'drinks more water', top: 'drinks the most water', est: 'How many glasses of water does {name} drink a day?', say: '{name} drinks {v} glasses of water a day.' }),
  n({ id: 'eatOut', ask: 'How many meals a week do you eat out or order in?', short: 'Meals out a week', unit: 'meals', min: 0, max: 21, cap: 14, sum: true, cmp: 'eats out more', top: 'eats out the most', est: 'How many meals a week does {name} eat out or order in?', say: '{name} eats out {v} times a week.' }),
  n({ id: 'cereal', ask: 'How many bowls of cereal do you eat in a typical week?', short: 'Bowls of cereal a week', unit: 'bowls', min: 0, max: 50, sum: true, cmp: 'eats more cereal', top: 'eats the most cereal', est: 'How many bowls of cereal does {name} eat a week?', say: '{name} eats {v} bowls of cereal a week.', cap: 14 }),
  n({ id: 'nightsAway', ask: 'How many nights a year do you sleep somewhere other than home?', short: 'Nights away a year', unit: 'nights', min: 0, max: 365, cmp: 'sleeps away from home more', top: 'sleeps away from home the most', est: 'How many nights a year does {name} sleep away from home?', say: '{name} sleeps away from home {v} nights a year.' }),

  // ---------- more experiences ----------
  n({ id: 'flights', ask: 'Roughly how many flights have you taken in your life?', short: 'Flights taken', unit: 'flights', min: 0, max: 5000, log: true, sum: true, cmp: 'has taken more flights', top: 'has taken the most flights', est: 'How many flights has {name} taken?', say: '{name} has taken about {v} flights.' }),
  n({ id: 'stitches', ask: 'How many times have you needed stitches?', short: 'Times needing stitches', unit: 'times', min: 0, max: 50, sum: true, cmp: 'has needed stitches more often', top: 'has needed the most stitches', est: 'How many times has {name} needed stitches?', say: '{name} has needed stitches {v} times.', cap: 15 }),
  n({ id: 'schools', ask: 'How many different schools have you attended, all levels?', short: 'Schools attended', unit: 'schools', min: 0, max: 30, sum: true, cmp: 'has been to more schools', top: 'has been to the most schools', est: 'How many schools has {name} attended?', say: '{name} has attended {v} schools.' }),
  n({ id: 'teams', ask: 'How many sports teams have you played on?', short: 'Sports teams played on', unit: 'teams', min: 0, max: 80, sum: true, cmp: 'has played on more teams', top: 'has played on the most teams', est: 'How many sports teams has {name} played on?', say: '{name} has played on {v} sports teams.' }),
  n({ id: 'instruments', ask: 'On how many instruments could you play at least one song?', short: 'Instruments they can play', unit: 'instruments', min: 0, max: 20, cap: 10, sum: true, cmp: 'can play more instruments', top: 'can play the most instruments', est: 'How many instruments can {name} play a song on?', say: '{name} can play a song on {v} instruments.' }),
  n({ id: 'cousins', ask: 'Roughly how many first cousins do you have?', short: 'First cousins', unit: 'cousins', min: 0, max: 150, sum: true, cmp: 'has more cousins', top: 'has the most cousins', est: 'How many first cousins does {name} have?', say: '{name} has {v} first cousins.' }),
  n({ id: 'oldFriend', ask: 'How many years have you known your oldest friend?', short: 'Years knowing their oldest friend', unit: 'years', min: 0, max: 90, cmp: 'has known their oldest friend longer', top: 'has the longest friendship', est: 'How many years has {name} known their oldest friend?', say: '{name} has known their oldest friend for {v} years.' }),
  n({ id: 'weddings', ask: 'How many weddings have you been to?', short: 'Weddings attended', unit: 'weddings', min: 0, max: 300, sum: true, cmp: 'has been to more weddings', top: 'has been to the most weddings', est: 'How many weddings has {name} been to?', say: '{name} has been to {v} weddings.' }),
  n({ id: 'continents', ask: 'How many continents have you been to?', short: 'Continents visited', unit: 'continents', min: 1, max: 7, sum: true, cmp: 'has been to more continents', top: 'has been to the most continents', est: 'How many continents has {name} been to?', say: '{name} has been to {v} continents.' }),
  n({ id: 'nationalParks', ask: 'How many national parks have you visited (any country)?', short: 'National parks visited', unit: 'parks', min: 0, max: 300, sum: true, cmp: 'has visited more national parks', top: 'has visited the most national parks', est: 'How many national parks has {name} visited?', say: '{name} has visited {v} national parks.' }),
  n({ id: 'coasters', ask: 'Roughly how many different roller coasters have you ridden?', short: 'Roller coasters ridden', unit: 'coasters', min: 0, max: 1000, log: true, sum: true, cmp: 'has ridden more roller coasters', top: 'has ridden the most roller coasters', est: 'How many roller coasters has {name} ridden?', say: '{name} has ridden {v} roller coasters.' }),
  n({ id: 'nap', ask: 'What is the longest nap you have ever taken, in hours?', short: 'Longest nap (hours)', unit: 'hours', min: 0, max: 24, cap: 12, cmp: 'has taken a longer nap', top: 'has taken the longest nap', est: 'How many hours was {name}’s longest nap?', say: '{name}’s longest nap was {v} hours.' }),
  n({ id: 'hike', ask: 'What is the longest hike you have done in one day, in miles?', short: 'Longest hike (miles)', unit: 'miles', min: 0, max: 100, cmp: 'has done a longer hike', top: 'has done the longest hike', est: 'How many miles was {name}’s longest hike?', say: '{name}’s longest hike was {v} miles.' }),
  n({ id: 'bikeRide', ask: 'What is the longest bike ride you have done in one day, in miles?', short: 'Longest bike ride (miles)', unit: 'miles', min: 0, max: 500, log: true, cmp: 'has done a longer bike ride', top: 'has done the longest bike ride', est: 'How many miles was {name}’s longest bike ride?', say: '{name}’s longest bike ride was {v} miles.' }),
  n({ id: 'audience', ask: 'What is the biggest crowd you have spoken or performed in front of?', short: 'Biggest audience', unit: 'people', min: 0, max: 100000, log: true, cmp: 'has performed for a bigger crowd', top: 'has performed for the biggest crowd', est: 'How big was the biggest crowd {name} has spoken in front of?', say: '{name} has performed for {v} people.' }),
  n({ id: 'lostPhones', ask: 'How many phones have you lost or broken?', short: 'Phones lost or broken', unit: 'phones', min: 0, max: 50, cap: 10, sum: true, cmp: 'has lost or broken more phones', top: 'has lost or broken the most phones', est: 'How many phones has {name} lost or broken?', say: '{name} has lost or broken {v} phones.' }),
  n({ id: 'lockedOut', ask: 'How many times have you locked yourself out of your home or car?', short: 'Times locked out', unit: 'times', min: 0, max: 100, sum: true, cmp: 'has locked themselves out more', top: 'has locked themselves out the most', est: 'How many times has {name} locked themselves out?', say: '{name} has locked themselves out {v} times.', cap: 15 }),
  n({ id: 'allNighters', ask: 'Roughly how many all-nighters have you pulled?', short: 'All-nighters', unit: 'all-nighters', min: 0, max: 1000, log: true, sum: true, cmp: 'has pulled more all-nighters', top: 'has pulled the most all-nighters', est: 'How many all-nighters has {name} pulled?', say: '{name} has pulled {v} all-nighters.' }),
  n({ id: 'hairColors', ask: 'How many different hair colors have you had?', short: 'Hair colors had', unit: 'colors', min: 1, max: 40, cap: 12, sum: true, cmp: 'has had more hair colors', top: 'has had the most hair colors', est: 'How many hair colors has {name} had?', say: '{name} has had {v} hair colors.' }),
  n({ id: 'nicknames', ask: 'How many nicknames have you had?', short: 'Nicknames', unit: 'nicknames', min: 0, max: 40, cap: 10, sum: true, cmp: 'has had more nicknames', top: 'has had the most nicknames', est: 'How many nicknames has {name} had?', say: '{name} has had {v} nicknames.' }),
  n({ id: 'campNights', ask: 'Roughly how many nights have you slept in a tent?', short: 'Nights in a tent', unit: 'nights', min: 0, max: 2000, log: true, sum: true, cmp: 'has slept in a tent more', top: 'has slept in a tent the most', est: 'How many nights has {name} slept in a tent?', say: '{name} has slept {v} nights in a tent.' }),
  n({ id: 'bigBday', ask: 'How many guests came to your biggest birthday party?', short: 'Biggest birthday party', unit: 'guests', min: 0, max: 1000, log: true, cmp: 'has had a bigger birthday party', top: 'has had the biggest birthday party', est: 'How many guests came to {name}’s biggest birthday party?', say: '{name}’s biggest birthday party had {v} guests.' }),
  n({ id: 'puzzle', ask: 'How many pieces was the biggest jigsaw puzzle you have finished?', short: 'Biggest jigsaw finished', unit: 'pieces', min: 0, max: 20000, log: true, cmp: 'has finished a bigger jigsaw', top: 'has finished the biggest jigsaw', est: 'How many pieces was {name}’s biggest finished jigsaw?', say: '{name} has finished a {v}-piece jigsaw.' }),

  // ---------- around the house (no checking!) ----------
  n({ id: 'shoes', ask: 'How many pairs of shoes do you own? (Guess, no checking!)', short: 'Pairs of shoes', unit: 'pairs', min: 0, max: 300, sum: true, cmp: 'owns more shoes', top: 'owns the most shoes', est: 'How many pairs of shoes does {name} own?', say: '{name} owns {v} pairs of shoes.' }),
  n({ id: 'mugs', ask: 'How many mugs are in your kitchen? (Guess, no checking!)', short: 'Mugs in the kitchen', unit: 'mugs', min: 0, max: 150, sum: true, cmp: 'has more mugs', top: 'has the most mugs', est: 'How many mugs does {name} have?', say: '{name} has {v} mugs.' }),
  n({ id: 'tshirts', ask: 'How many T-shirts do you own? (Guess, no checking!)', short: 'T-shirts owned', unit: 'T-shirts', min: 0, max: 400, sum: true, cmp: 'owns more T-shirts', top: 'owns the most T-shirts', est: 'How many T-shirts does {name} own?', say: '{name} owns {v} T-shirts.' }),
  n({ id: 'remotes', ask: 'How many remote controls are in your home?', short: 'Remote controls at home', unit: 'remotes', min: 0, max: 40, cap: 10, sum: true, cmp: 'has more remote controls', top: 'has the most remote controls', est: 'How many remote controls does {name} have at home?', say: '{name} has {v} remote controls.' }),
  n({ id: 'sauces', ask: 'How many sauces and condiments are in your fridge? (Guess, no checking!)', short: 'Sauces in the fridge', unit: 'sauces', min: 0, max: 100, sum: true, cmp: 'has more sauces in the fridge', top: 'has the most sauces in the fridge', est: 'How many sauces are in {name}’s fridge?', say: '{name} has {v} sauces in the fridge.' }),
  n({ id: 'keys', ask: 'How many keys are on your keychain?', short: 'Keys on their keychain', unit: 'keys', min: 0, max: 50, cap: 15, sum: true, cmp: 'carries more keys', top: 'carries the most keys', est: 'How many keys are on {name}’s keychain?', say: '{name} has {v} keys on their keychain.' }),
  n({ id: 'phoneAge', ask: 'How many years old is your current phone?', short: 'Age of their phone', unit: 'years', min: 0, max: 15, cmp: 'has an older phone', top: 'has the oldest phone', low: 'has the newest phone', est: 'How old is {name}’s phone?', say: '{name}’s phone is {v} years old.' }),
  n({ id: 'sockPairs', ask: 'How many pairs of socks do you own? (Guess, no checking!)', short: 'Pairs of socks', unit: 'pairs', min: 0, max: 200, sum: true, cmp: 'owns more socks', top: 'owns the most socks', est: 'How many pairs of socks does {name} own?', say: '{name} owns {v} pairs of socks.' }),

  // ---------- firsts (ages; "doesn't apply" allowed) ----------
  n({ id: 'firstJob', ask: 'How old were you at your first paid job?', short: 'Age at first job', unit: 'years old', min: 4, max: 80, na: 'Never had one', cmp: 'started working at an older age', top: 'was the oldest when they started working', low: 'started working at the youngest age', est: 'How old was {name} at their first paid job?', say: '{name} got their first job at {v}.' }),
  n({ id: 'license', minAge: 17, ask: 'How old were you when you got your driver’s license?', short: 'Age at driver’s license', unit: 'years old', min: 14, max: 90, na: 'No license', cmp: 'got their license at an older age', top: 'was the oldest when they got their license', low: 'was the youngest when they got their license', est: 'How old was {name} when they got their license?', say: '{name} got their license at {v}.' }),
  n({ id: 'firstConcert', ask: 'How old were you at your first concert?', short: 'Age at first concert', unit: 'years old', min: 0, max: 90, na: 'Never been', cmp: 'was older at their first concert', top: 'was the oldest at their first concert', low: 'was the youngest at their first concert', est: 'How old was {name} at their first concert?', say: '{name} went to their first concert at {v}.' }),
  n({ id: 'firstFlight', ask: 'How old were you on your first flight?', short: 'Age at first flight', unit: 'years old', min: 0, max: 90, na: 'Never flown', cmp: 'first flew at an older age', top: 'was the oldest on their first flight', low: 'was the youngest on their first flight', est: 'How old was {name} on their first flight?', say: '{name} first flew at {v}.' }),
  n({ id: 'moveOut', minAge: 18, ask: 'How old were you when you first moved out?', short: 'Age at moving out', unit: 'years old', min: 10, max: 60, na: 'Not yet', cmp: 'moved out at an older age', top: 'was the oldest when they moved out', low: 'was the youngest when they moved out', est: 'How old was {name} when they first moved out?', say: '{name} moved out at {v}.' }),
  n({ id: 'swimAge', ask: 'How old were you when you learned to swim?', short: 'Age learning to swim', unit: 'years old', min: 0, max: 90, na: 'Can’t swim', cmp: 'was older when they learned to swim', top: 'was the oldest when they learned to swim', low: 'was the youngest when they learned to swim', est: 'How old was {name} when they learned to swim?', say: '{name} learned to swim at {v}.' }),
  n({ id: 'bikeAge', ask: 'How old were you when you learned to ride a bike?', short: 'Age learning to ride a bike', unit: 'years old', min: 1, max: 90, na: 'Never learned', cmp: 'was older when they learned to ride a bike', top: 'was the oldest when they learned to ride a bike', low: 'was the youngest when they learned to ride a bike', est: 'How old was {name} when they learned to ride a bike?', say: '{name} learned to ride a bike at {v}.' }),

  // ---------- more 0–10 ratings ----------
  s({ id: 'baking', ask: 'Rate your baking.', short: 'Own baking', rate: 'their own baking', lo: 'Charcoal', hi: 'Bakery' }),
  s({ id: 'parking', ask: 'Rate your parallel parking.', short: 'Parallel parking', rate: 'their parallel parking', lo: 'Drive away', hi: 'One move' }),
  s({ id: 'drawing', ask: 'Rate your drawing skills.', short: 'Drawing skills', rate: 'their drawing skills', lo: 'Stick figures', hi: 'Gallery' }),
  s({ id: 'funny', ask: 'How funny are you?', short: 'How funny they are', rate: 'how funny they are', lo: 'Crickets', hi: 'Comedy special' }),
  s({ id: 'secrets', ask: 'How good are you at keeping secrets?', short: 'Keeping secrets', rate: 'their secret-keeping', lo: 'Leaky faucet', hi: 'Vault' }),
  s({ id: 'poker', ask: 'Rate your poker face.', short: 'Poker face', rate: 'their poker face', lo: 'Open book', hi: 'Unreadable' }),
  s({ id: 'handy', ask: 'How handy are you with tools?', short: 'Handy with tools', rate: 'how handy they are', lo: 'Call someone', hi: 'Built my own deck' }),
  s({ id: 'greenThumb', ask: 'Rate your green thumb.', short: 'Green thumb', rate: 'their green thumb', lo: 'Plant graveyard', hi: 'Jungle' }),
  s({ id: 'names', ask: 'How good are you at remembering names?', short: 'Remembering names', rate: 'their memory for names', lo: 'Forget them immediately', hi: 'Remember every name' }),
  s({ id: 'puns', ask: 'How much do you love puns?', short: 'Love of puns', rate: 'their love of puns', lo: 'Groan', hi: 'Pun-believable' }),
  s({ id: 'desk', ask: 'How tidy is your desk or workspace right now?', short: 'Tidy workspace', rate: 'how tidy their desk is', lo: 'Avalanche', hi: 'Showroom' }),
  s({ id: 'carClean', ask: 'How clean is your car right now?', short: 'Clean car', rate: 'how clean their car is', lo: 'Rolling trash can', hi: 'Fresh from the wash', na: 'No car' }),
  s({ id: 'fridge', ask: 'How full is your fridge right now?', short: 'Full fridge', rate: 'how full their fridge is', lo: 'One lonely lemon', hi: 'Bursting' }),
  s({ id: 'hungry', ask: 'How hungry are you right now?', short: 'Hungry right now', rate: 'how hungry they are right now', lo: 'Stuffed', hi: 'Starving' }),
  s({ id: 'tired', ask: 'How tired are you right now?', short: 'Tired right now', rate: 'how tired they are right now', lo: 'Wide awake', hi: 'Asleep standing up' }),
  s({ id: 'flying', ask: 'How nervous are you on airplanes?', short: 'Nervous flyer', rate: 'how nervous they are flying', lo: 'Asleep before takeoff', hi: 'Gripping the armrest' }),
  s({ id: 'dentist', ask: 'How much do you dread going to the dentist?', short: 'Dentist dread', rate: 'their dread of the dentist', lo: 'No dread at all', hi: 'Pure terror' }),
  s({ id: 'crowds', ask: 'How much do you enjoy big crowds?', short: 'Enjoying crowds', rate: 'big crowds', lo: 'Get me out', hi: 'The more the merrier' }),
  s({ id: 'picky', ask: 'How picky an eater are you?', short: 'Picky eater', rate: 'how picky they are with food', lo: 'Eat anything', hi: 'Plain pasta only' }),
  s({ id: 'sweetTooth', ask: 'How big is your sweet tooth?', short: 'Sweet tooth', rate: 'their sweet tooth', lo: 'Salty forever', hi: 'Dessert first' }),
  s({ id: 'nostalgic', ask: 'How nostalgic are you?', short: 'Nostalgia', rate: 'how nostalgic they are', lo: 'Never look back', hi: 'Lives in the past' }),
  s({ id: 'crier', ask: 'How easily do you cry at movies?', short: 'Crying at movies', rate: 'how easily they cry at movies', lo: 'Stone', hi: 'Sobbing at trailers' }),
  s({ id: 'ticklish', ask: 'How ticklish are you?', short: 'Ticklish', rate: 'how ticklish they are', lo: 'Not at all', hi: 'Very ticklish' }),
  s({ id: 'clumsy', ask: 'How clumsy are you?', short: 'Clumsy', rate: 'how clumsy they are', lo: 'Ninja', hi: 'Walking disaster' }),
  s({ id: 'lucky', ask: 'How lucky are you?', short: 'Lucky', rate: 'their own luck', lo: 'Cursed', hi: 'Four-leaf clover' }),
  s({ id: 'superstitious', ask: 'How superstitious are you?', short: 'Superstitious', rate: 'how superstitious they are', lo: 'Walk under ladders', hi: 'Knock on wood' }),
  s({ id: 'horoscope', ask: 'How much do you trust your horoscope?', short: 'Trust in horoscopes', rate: 'their trust in horoscopes', lo: 'Nonsense', hi: 'Planned my week by it' }),
  s({ id: 'risk', ask: 'How much of a risk-taker are you?', short: 'Risk-taker', rate: 'how much of a risk-taker they are', lo: 'Safety first', hi: 'I take big risks' }),
  s({ id: 'rules', ask: 'How much of a rule-follower are you?', short: 'Rule-follower', rate: 'how much they follow the rules', lo: 'Rules are suggestions', hi: 'Reads the fine print' }),
  s({ id: 'procrastinate', ask: 'How much of a procrastinator are you?', short: 'Procrastinator', rate: 'how much they procrastinate', lo: 'I start right away', hi: 'I leave everything until the last minute' }),
  s({ id: 'extrovert', ask: 'Introvert or extrovert?', short: 'Introvert or extrovert', rate: 'how extroverted they are', lo: 'Introvert', hi: 'Extrovert' }),
  s({ id: 'phoneAttached', ask: 'How attached are you to your phone?', short: 'Attached to their phone', rate: 'how attached they are to their phone', lo: 'Where is it?', hi: 'Surgically attached' }),
  s({ id: 'news', ask: 'How closely do you follow the news?', short: 'Following the news', rate: 'how closely they follow the news', lo: 'What happened?', hi: 'Refresh every hour' }),
  s({ id: 'sports', ask: 'How much do you care about sports?', short: 'Caring about sports', rate: 'how much they care about sports', lo: 'Which ball?', hi: 'Face paint' }),
  s({ id: 'realityTV', ask: 'How much do you enjoy reality TV?', short: 'Love of reality TV', rate: 'their love of reality TV', lo: 'Can’t stand it', hi: 'My favorite TV' }),
  s({ id: 'musicals', ask: 'How much do you enjoy musicals?', short: 'Love of musicals', rate: 'their love of musicals', lo: 'Stop singing', hi: 'Know every word' }),
  s({ id: 'scifi', ask: 'How much do you like science fiction?', short: 'Love of sci-fi', rate: 'their love of science fiction', lo: 'Not for me', hi: 'Favorite genre' }),
  s({ id: 'museums', ask: 'How much do you enjoy museums?', short: 'Enjoying museums', rate: 'museums', lo: 'Would skip the visit', hi: 'Could spend all day' }),
  s({ id: 'thrill', ask: 'How much do you love thrill rides?', short: 'Love of thrill rides', rate: 'thrill rides', lo: 'Carousel only', hi: 'Front row, hands up' }),
  s({ id: 'cleaning', ask: 'How much do you enjoy cleaning?', short: 'Enjoying cleaning', rate: 'cleaning', lo: 'Torture', hi: 'Therapy' }),
  s({ id: 'shopping', ask: 'How much do you enjoy shopping?', short: 'Enjoying shopping', rate: 'shopping', lo: 'I avoid it', hi: 'I could shop all day' }),
  s({ id: 'haggle', ask: 'How good are you at haggling?', short: 'Haggling', rate: 'their haggling', lo: 'Pays double', hi: 'Gets it free' }),
  s({ id: 'gifts', ask: 'How good are you at picking gifts?', short: 'Picking gifts', rate: 'their gift-picking', lo: 'Gift card again', hi: 'Mind reader' }),
  s({ id: 'emoji', ask: 'How often do you use emojis in texts?', short: 'Emoji use', rate: 'their emoji use', lo: 'Never', hi: 'In every text' }),
  s({ id: 'typos', ask: 'How much do typos bother you?', short: 'Bothered by typos', rate: 'how much typos bother them', lo: 'I don’t mind them', hi: 'They drive me up the wall' }),
  s({ id: 'laugh', ask: 'How loud is your laugh?', short: 'Loud laugh', rate: 'how loud their laugh is', lo: 'Silent shake', hi: 'Heard next door' }),
  s({ id: 'outdoorsy', ask: 'How outdoorsy are you?', short: 'Outdoorsy', rate: 'how outdoorsy they are', lo: 'Indoor cat', hi: 'Lives in hiking boots' }),
  s({ id: 'urban', ask: 'Big city or countryside?', short: 'City or countryside', rate: 'city life over the countryside', lo: 'Countryside', hi: 'Big city' }),
  s({ id: 'fashion', ask: 'How fashionable are you?', short: 'Fashion', rate: 'their own fashion sense', lo: 'Whatever was clean', hi: 'Runway ready' }),
  s({ id: 'hairEffort', ask: 'How much effort goes into your hair each day?', short: 'Hair effort', rate: 'the effort they put into their hair', lo: 'Hat', hi: 'Full routine' }),
  s({ id: 'naps', ask: 'How much do you love naps?', short: 'Love of naps', rate: 'naps', lo: 'Never nap', hi: 'Professional napper' }),
  s({ id: 'breakfastLove', ask: 'How important is breakfast to you?', short: 'Breakfast matters', rate: 'how much breakfast matters to them', lo: 'Skip it', hi: 'Best meal of the day' }),
  s({ id: 'veggies', ask: 'How much do you like vegetables?', short: 'Liking vegetables', rate: 'vegetables', lo: 'Hide them', hi: 'More please' }),
  s({ id: 'seafood', ask: 'How much do you like seafood?', short: 'Liking seafood', rate: 'seafood', lo: 'Never', hi: 'Ocean buffet' }),
  s({ id: 'karaokeLove', ask: 'How much do you love karaoke?', short: 'Love of karaoke', rate: 'karaoke', lo: 'Hide the mic', hi: 'Mic hog' }),
  s({ id: 'boardGames', ask: 'How much do you love board games?', short: 'Love of board games', rate: 'board games', lo: 'Boring', hi: 'Game night every night' }),
  s({ id: 'winOdds', ask: 'How sure are you that you will win this game?', short: 'Confidence in winning', rate: 'their chances of winning tonight', lo: 'No chance', hi: 'Already won' }),
  s({ id: 'knowRoom', ask: 'How well do you think you know everyone here?', short: 'Knowing the room', rate: 'how well they know this room', lo: 'Who are you people?', hi: 'Know everything' }),
  s({ id: 'advice', ask: 'How good are you at giving advice?', short: 'Giving advice', rate: 'their advice', lo: 'Don’t ask me', hi: 'Wise owl' }),
  s({ id: 'stubborn', ask: 'How stubborn are you?', short: 'Stubborn', rate: 'how stubborn they are', lo: 'Easily swayed', hi: 'Immovable' }),
  s({ id: 'sickDrama', ask: 'How dramatic are you when you have a cold?', short: 'Drama when sick', rate: 'their drama when sick', lo: 'Business as usual', hi: 'Writing my will' }),
  s({ id: 'hangry', ask: 'How hangry do you get?', short: 'Hangry', rate: 'how hangry they get', lo: 'Calm', hi: 'Monster' }),
  s({ id: 'grudge', ask: 'How long do you hold a grudge?', short: 'Holding grudges', rate: 'how long they hold a grudge', lo: 'Forgotten already', hi: 'Forever' }),
  s({ id: 'bugs', ask: 'How much do bugs bother you?', short: 'Bothered by bugs', rate: 'how much bugs bother them', lo: 'Pick them up', hi: 'Burn the house' }),
  s({ id: 'germs', ask: 'How much do you worry about germs?', short: 'Germaphobe', rate: 'how much they worry about germs', lo: 'Barely think about them', hi: 'Think about them constantly' }),
  s({ id: 'robots', ask: 'How excited are you for robots to do your chores?', short: 'Excited for robot chores', rate: 'robots doing chores', lo: 'Never in my house', hi: 'Sign me up today' }),
  s({ id: 'selfDriving', ask: 'How comfortable would you be in a self-driving car?', short: 'Trusting self-driving cars', rate: 'riding in a self-driving car', lo: 'Never', hi: 'Napping in the back' }),
  s({ id: 'cartoonsNow', ask: 'How much do you still enjoy cartoons?', short: 'Still enjoying cartoons', rate: 'cartoons', lo: 'Grew out of them', hi: 'Every Saturday' }),

  // ---------- more multiple choice ----------
  c({ id: 'cartwheel', ask: 'Could you do a cartwheel right now?', short: 'Cartwheel', options: ['Easily', 'With an awkward landing', 'I might get halfway', 'I can’t do one'], ordered: true, cmp: 'is less confident about doing a cartwheel', top: 'is the least confident about doing a cartwheel' }),
  c({ id: 'whistle', ask: 'Can you whistle?', short: 'Whistling', options: ['Yes, with my lips', 'Yes, with my fingers only', 'Not at all'] }),
  c({ id: 'tongue', ask: 'Can you roll your tongue?', short: 'Tongue rolling', options: ['Yes', 'No'] }),
  c({ id: 'shoesOff', ask: 'Shoes in the house?', short: 'Shoes in the house', options: ['Always off', 'Always on', 'Depends whose house'] }),
  c({ id: 'bedSide', ask: 'Which side of the bed do you sleep on?', short: 'Side of the bed', options: ['Left', 'Right', 'Middle', 'Diagonal'] }),
  c({ id: 'sleepPos', ask: 'How do you sleep?', short: 'Sleeping position', options: ['On my back', 'On my side', 'On my stomach', 'Starfish'] }),
  c({ id: 'blanket', ask: 'A foot out of the blanket?', short: 'Foot out of the blanket', options: ['Always', 'Never', 'Depends on the night'] }),
  c({ id: 'alarms', ask: 'How do you wake up?', short: 'Waking up', options: ['No help needed', 'One alarm', 'More than one alarm', 'Someone has to wake me'], ordered: true, cmp: 'needs more help waking up', top: 'needs the most help waking up' }),
  c({ id: 'callText', ask: 'Call or text?', short: 'Call or text', options: ['Call', 'Text', 'Voice message', 'Neither, leave me alone'] }),
  c({ id: 'voicemail', ask: 'Do you listen to your voicemails?', short: 'Voicemails', options: ['Always', 'I read the transcript', 'Never'] }),
  c({ id: 'readReceipts', ask: 'Read receipts?', short: 'Read receipts', options: ['On', 'Off', 'On for certain people'] }),
  c({ id: 'darkMode', ask: 'Dark mode or light mode?', short: 'Dark or light mode', options: ['Dark mode', 'Light mode', 'Whatever it came with'] }),
  c({ id: 'badges', ask: 'Notification badges on your phone right now?', short: 'Notification badges', options: ['0', '1–9', '10–99', '100 or more'], ordered: true, cmp: 'has more notification badges', top: 'has the most notification badges' }),
  c({ id: 'breakfastPick', ask: 'Pick a breakfast.', short: 'Breakfast pick', options: ['Pancakes', 'Eggs and bacon', 'Cereal', 'Just coffee', 'Leftover pizza', 'Skip it'] }),
  c({ id: 'potato', ask: 'What is your favorite kind of cooked potato?', short: 'Best potato', options: ['Fries', 'Mashed', 'Baked', 'Chips', 'Tots', 'Hash browns'] }),
  c({ id: 'eggStyle', ask: 'How do you like your eggs?', short: 'Eggs', options: ['Scrambled', 'Fried', 'Boiled', 'Poached', 'Omelet', 'No eggs'] }),
  c({ id: 'steak', ask: 'How do you like your steak?', short: 'Steak', options: ['Rare', 'Medium rare', 'Medium', 'Well done', 'No steak'] }),
  c({ id: 'iceCream', ask: 'Pick an ice cream.', short: 'Ice cream flavor', options: ['Chocolate', 'Vanilla', 'Strawberry', 'Mint chip', 'Cookie dough', 'Another flavor'] }),
  c({ id: 'topping', ask: 'Best pizza topping?', short: 'Pizza topping', options: ['Pepperoni', 'Mushroom', 'Sausage', 'Plain cheese', 'Veggies', 'Anchovies'] }),
  c({ id: 'condiment', ask: 'If you could only keep one condiment:', short: 'Only condiment', options: ['Ketchup', 'Mustard', 'Mayo', 'Hot sauce', 'Ranch', 'None'] }),
  c({ id: 'drink', ask: 'Your go-to drink?', short: 'Go-to drink', options: ['Water', 'Soda', 'Coffee', 'Tea', 'Juice', 'Sparkling water'] }),
  c({ id: 'candy', ask: 'Pick a candy.', short: 'Candy', options: ['Chocolate', 'Gummies', 'Sour candy', 'Hard candy', 'Licorice'] }),
  c({ id: 'fruit', ask: 'Best fruit?', short: 'Best fruit', options: ['Strawberry', 'Mango', 'Apple', 'Banana', 'Watermelon', 'Grapes'] }),
  c({ id: 'feast', ask: 'What’s your usual role at a big holiday dinner?', short: 'Holiday dinner role', options: ['Cooking', 'Setting the table', 'Just eating', 'Washing up', 'Hiding'] }),
  c({ id: 'holiday', ask: 'Favorite holiday?', short: 'Favorite holiday', options: ['New Year’s', 'Halloween', 'Thanksgiving', 'Winter holidays', 'My birthday', 'Fourth of July'] }),
  c({ id: 'costume', ask: 'Halloween costumes:', short: 'Halloween costume', options: ['An elaborate costume', 'A simple costume', 'No costume'] }),
  c({ id: 'wrapping', ask: 'How do you wrap a gift?', short: 'Gift wrapping', options: ['Perfect corners', 'Gift bag', 'Newspaper', 'Just hand it over'] }),
  c({ id: 'birthdayWant', ask: 'Your ideal birthday:', short: 'Ideal birthday', options: ['Big party', 'Small dinner', 'A trip', 'Ignore it'] }),
  c({ id: 'movieSnack', ask: 'Movie snack?', short: 'Movie snack', options: ['Popcorn', 'Candy', 'Nachos', 'Nothing', 'A snack from home'] }),
  c({ id: 'movieSeat', ask: 'Where do you sit in a movie theater?', short: 'Movie seat', options: ['Front row', 'Dead center', 'Back row', 'Aisle', 'I watch at home'] }),
  c({ id: 'genre', ask: 'Pick a movie genre.', short: 'Movie genre', options: ['Comedy', 'Action', 'Horror', 'Romance', 'Documentary', 'Sci-fi'] }),
  c({ id: 'spoilers', ask: 'Spoilers:', short: 'Spoilers', options: ['Love them', 'Hate them', 'I spoil things for others'] }),
  c({ id: 'subtitles', ask: 'Subtitles on?', short: 'Subtitles', options: ['Always', 'Only for other languages', 'Never'] }),
  c({ id: 'bookFormat', ask: 'How do you read books?', short: 'Book format', options: ['Paper', 'E-reader', 'Audiobook', 'I don’t'] }),
  c({ id: 'musicGenre', ask: 'Pick a music genre.', short: 'Music genre', options: ['Pop', 'Rock', 'Hip-hop', 'Country', 'Classical', 'Other'] }),
  c({ id: 'carAlone', ask: 'What do you usually listen to when you drive alone?', short: 'Driving alone', options: ['Singing loudly', 'Listening to podcasts', 'In silence', 'On the phone'] }),
  c({ id: 'packing', ask: 'When do you pack for a trip?', short: 'Packing for a trip', options: ['At least two days ahead', 'The day before', 'On departure day', 'After I should already have left'], ordered: true, cmp: 'packs later', top: 'packs the latest' }),
  c({ id: 'luggage', ask: 'How much luggage do you pack for a week away?', short: 'Luggage', options: ['One backpack', 'One carry-on suitcase', 'One large suitcase', 'More than one suitcase'], ordered: true, cmp: 'packs more', top: 'packs the most' }),
  c({ id: 'planeSeat', ask: 'Window or aisle?', short: 'Plane seat', options: ['Window', 'Aisle', 'Middle, somehow', 'I don’t fly'] }),
  c({ id: 'stay', ask: 'Pick where you stay.', short: 'Where to stay', options: ['Fancy hotel', 'Cozy cabin', 'Tent', 'A friend’s couch'] }),
  c({ id: 'getAround', ask: 'Best way to get around?', short: 'Getting around', options: ['Car', 'Bike', 'Walking', 'Bus or train', 'Scooter'] }),
  c({ id: 'weather', ask: 'Favorite weather?', short: 'Favorite weather', options: ['Sunny', 'Rainy', 'Snowy', 'Stormy', 'Foggy', 'Breezy'] }),
  c({ id: 'beAnimal', ask: 'What animal would you be?', short: 'Animal they would be', options: ['Cat', 'Dog', 'Owl', 'Dolphin', 'Sloth', 'Raccoon'] }),
  c({ id: 'mythical', ask: 'Which should be real?', short: 'Mythical creature', options: ['Dragons', 'Unicorns', 'Mermaids', 'Bigfoot', 'Phoenixes', 'Lake monsters'] }),
  c({ id: 'richFamous', ask: 'Rich and unknown, or famous and broke?', short: 'Rich or famous', options: ['Rich and unknown', 'Famous and broke'] }),
  c({ id: 'giveUp', ask: 'Give one up forever:', short: 'Give up forever', options: ['Music', 'Movies and TV', 'Sweets', 'Social media'] }),
  c({ id: 'stairsLift', ask: 'Going up three floors:', short: 'Stairs or elevator', options: ['Stairs', 'Elevator', 'Escalator, walking', 'Escalator, standing'] }),
  c({ id: 'showerTime', ask: 'When do you shower?', short: 'Shower time', options: ['Morning', 'Night', 'Both', 'It varies'] }),
  c({ id: 'toothpaste', ask: 'How do you squeeze toothpaste?', short: 'Toothpaste squeeze', options: ['From the end', 'From the middle', 'From the end and middle'] }),
  c({ id: 'dishes', ask: 'When do you usually wash the dishes?', short: 'Doing dishes', options: ['Right after using them', 'Later that day', 'The next day', 'Two or more days later'], ordered: true, cmp: 'leaves the dishes longer', top: 'leaves the dishes the longest' }),
  c({ id: 'laundry', ask: 'What do you usually do with clean laundry?', short: 'Clean laundry', options: ['Folded right away', 'The chair pile', 'Lived out of the basket'] }),
  c({ id: 'sleepLight', ask: 'How do you sleep best?', short: 'Sleeping light', options: ['Pitch dark', 'A night-light', 'TV on', 'No preference'] }),
  c({ id: 'fan', ask: 'Sleep with a fan on?', short: 'Fan at night', options: ['Always', 'Only in summer', 'Never'] }),
  c({ id: 'pay', ask: 'How do you usually pay?', short: 'Paying', options: ['Card', 'Phone', 'Cash', 'Check'] }),
  c({ id: 'saver', ask: 'Saver or spender?', short: 'Saver or spender', options: ['Usually save', 'Usually spend', 'About half and half'] }),
  c({ id: 'returns', ask: 'What do you do after buying something you don’t like?', short: 'Returning things', options: ['Return it', 'Keep it anyway', 'Give it away', 'Resell it'] }),
  c({ id: 'wrongOrder', ask: 'What do you do if a restaurant brings the wrong dish?', short: 'Wrong order', options: ['Send it back', 'Eat it without saying anything', 'Mention it and eat it', 'Ask about the order before deciding'] }),
  c({ id: 'ordering', ask: 'How do you choose what to order at a restaurant?', short: 'Ordering', options: ['The same thing every time', 'Something new', 'What the server suggests', 'What my friend gets'] }),
  c({ id: 'bill', ask: 'Splitting the bill:', short: 'Splitting the bill', options: ['Split it evenly', 'Pay for what I ordered', 'Pay for everyone', 'Take turns paying'] }),
  c({ id: 'greeting', ask: 'Your default greeting:', short: 'Greeting', options: ['Hug', 'Handshake', 'Wave', 'Just say hi'] }),
  c({ id: 'danceFloor', ask: 'What does it take to get you onto the dance floor?', short: 'Dance floor', options: ['First on', 'As soon as friends start', 'Only if asked', 'Never'], ordered: true, cmp: 'takes more encouragement to start dancing', top: 'takes the most encouragement to start dancing' }),
  c({ id: 'gameNight', ask: 'Pick a game night.', short: 'Game night pick', options: ['Card games', 'Board games', 'Video games', 'Trivia', 'Charades'] }),
  c({ id: 'boardRole', ask: 'During a board game you are.', short: 'Board game role', options: ['The banker', 'The rules lawyer', 'The snack runner', 'The one who flips the board'] }),
  c({ id: 'losing', ask: 'When you lose a game, you.', short: 'Losing a game', options: ['Shake hands', 'Demand a rematch', 'Sulk quietly', 'Blame the rules'] }),
  c({ id: 'sport', ask: 'Pick a sport to play.', short: 'Sport to play', options: ['Basketball', 'Soccer', 'Baseball', 'Tennis', 'Swimming', 'None, thanks'] }),
  c({ id: 'gym', ask: 'How often do you exercise?', short: 'Exercise', options: ['Daily', 'A few times a week', 'Less than once a week', 'Never'], ordered: true, cmp: 'exercises less', top: 'exercises the least' }),
  c({ id: 'subject', ask: 'Best school subject?', short: 'Best school subject', options: ['Math', 'Science', 'English', 'History', 'Art', 'Lunch'] }),
  c({ id: 'classRole', ask: 'How would you describe yourself at school?', short: 'School role', options: ['Teacher’s pet', 'Class clown', 'The quiet one', 'Asleep in the back', 'Always late'] }),
  c({ id: 'homework', ask: 'Homework got done.', short: 'Homework', options: ['The day it was set', 'A few days before', 'The night before', 'On the way to class', 'I left it unfinished'], ordered: true, cmp: 'did homework later', top: 'did homework the latest' }),
  c({ id: 'workStyle', ask: 'What time of day do you do your best work?', short: 'Best work time', options: ['Early morning', 'Midday', 'Afternoon', 'Late at night'] }),
  c({ id: 'signoff', ask: 'Your email sign-off:', short: 'Email sign-off', options: ['Best,', 'Thanks!', 'Cheers', 'No sign-off', 'Sent from my phone'] }),
  c({ id: 'camera', ask: 'Video calls: camera on?', short: 'Camera on', options: ['Always on', 'Always off', 'On only for some calls'] }),
  c({ id: 'phoneNight', ask: 'Where do you keep your phone at night?', short: 'Phone at night', options: ['On the bed', 'Next to the bed', 'Across the room', 'In another room'] }),
  c({ id: 'selfies', ask: 'How often do you take selfies?', short: 'Selfies', options: ['Daily', 'Weekly', 'Rarely', 'Never'] }),
  c({ id: 'groupPhoto', ask: 'Where do you usually end up in a group photo?', short: 'Group photos', options: ['Taking it', 'Front and center', 'Back row', 'Blinking'] }),
  c({ id: 'posting', ask: 'How often do you post online?', short: 'Posting online', options: ['Daily', 'Weekly', 'A few times a year', 'Never'] }),
  c({ id: 'brainChip', ask: 'A free brain chip that makes you smarter:', short: 'Brain chip', options: ['Yes, right away', 'No', 'After it has been tested'] }),
  c({ id: 'aliensLand', ask: 'What’s your first move if aliens land outside?', short: 'Aliens land', options: ['Say hi', 'Hide', 'Livestream it', 'Ask for a ride'] }),
  c({ id: 'ghostHouse', ask: 'What do you do if your home is haunted?', short: 'Haunted home', options: ['Move out', 'Befriend the ghost', 'Tell the ghost to leave', 'Stay and ignore it'] }),
  c({ id: 'islandItem', ask: 'One item on a desert island:', short: 'Desert island item', options: ['Knife', 'Lighter', 'Hammock', 'A good book', 'A tarp', 'Sunscreen'] }),
  c({ id: 'superRole', ask: 'What’s your role in a superhero movie?', short: 'Superhero movie role', options: ['The hero', 'The sidekick', 'The villain', 'A screaming bystander'] }),
  c({ id: 'horrorRole', ask: 'What’s your role in a horror movie?', short: 'Horror movie role', options: ['First to go', 'Last one standing', 'Comic relief', 'Secretly the villain'] }),
  c({ id: 'kangaroo', ask: 'Could you beat a kangaroo in a boxing match?', short: 'Beat a kangaroo', options: ['Yes', 'No', 'Depends on the kangaroo'] }),
  c({ id: 'coffeeTea', ask: 'Coffee or tea?', short: 'Coffee or tea', options: ['Coffee', 'Tea', 'Both', 'Neither'] }),
  c({ id: 'brinner', ask: 'Breakfast for dinner?', short: 'Breakfast for dinner', options: ['Love it', 'It’s fine', 'Wrong'] }),
  c({ id: 'coldPizza', ask: 'Leftover pizza:', short: 'Leftover pizza', options: ['Cold', 'Reheated', 'There’s never any left'] }),
  c({ id: 'crust', ask: 'Pizza crust:', short: 'Pizza crust', options: ['Eat it', 'Leave it', 'Only with dip'] }),
  c({ id: 'sandwichCut', ask: 'Cut a sandwich.', short: 'Sandwich cut', options: ['Diagonally', 'Straight', 'Not at all'] }),
  c({ id: 'waterTemp', ask: 'Drinking water should be.', short: 'Drinking water', options: ['Ice cold', 'Room temperature', 'Warm'] }),
  c({ id: 'pancakes', ask: 'Pancakes, waffles or French toast?', short: 'Pancakes or waffles', options: ['Pancakes', 'Waffles', 'French toast'] }),
  c({ id: 'sneeze', ask: 'How many times do you usually sneeze in a row?', short: 'Sneezes in a row', options: ['Once', 'Twice', 'Three times', 'Four or more'], ordered: true, cmp: 'sneezes more times in a row', top: 'sneezes the most in a row', na: 'No usual number' }),
  c({ id: 'dreams', ask: 'How often do you remember your dreams?', short: 'Remembering dreams', options: ['Every night', 'Sometimes', 'Rarely', 'Never'] }),
  c({ id: 'sleepTalk', ask: 'Do you talk in your sleep?', short: 'Sleep talking', options: ['Yes', 'No', 'Nobody has told me either way'] }),
  c({ id: 'driverType', ask: 'What kind of driver are you?', short: 'Driver type', options: ['Fast', 'Cautious', 'Often lost', 'Mostly a passenger'] }),
  c({ id: 'parkingSpot', ask: 'How do you pick a parking spot?', short: 'Parking spot', options: ['Take the first spot', 'Circle for the closest', 'Park far away on purpose'] }),
  c({ id: 'gas', ask: 'How low do you let your fuel tank get?', short: 'Filling the tank', options: ['Half full', 'A quarter left', 'At the low-fuel light', 'Only when almost empty'], ordered: true, cmp: 'lets the tank get lower', top: 'lets the tank get the lowest', na: 'No car' }),
  c({ id: 'cart', ask: 'Do you return your shopping cart?', short: 'Returning the cart', options: ['Always', 'Usually', 'Never'] }),
  c({ id: 'groceryList', ask: 'Grocery shopping:', short: 'Grocery style', options: ['Strict list', 'Rough list', 'Wander and grab'] }),
  c({ id: 'cakePie', ask: 'Cake or pie?', short: 'Cake or pie', options: ['Layer cake', 'Fruit pie', 'Ice cream cake', 'Cheesecake'] }),
  c({ id: 'collect', ask: 'Do you collect anything?', short: 'Collecting', options: ['Yes, one collection', 'Yes, several collections', 'No'] }),
  c({ id: 'instantSkill', ask: 'Learn one skill instantly:', short: 'Instant skill', options: ['Piano', 'A new language', 'Cooking', 'Coding', 'Surfing', 'Juggling'] }),
  c({ id: 'hand', ask: 'Which hand do you write with?', short: 'Writing hand', options: ['Right', 'Left', 'Both'] }),
  c({ id: 'birthOrder', ask: 'What’s your place in the family birth order?', short: 'Birth order', options: ['Oldest', 'Middle', 'Youngest', 'Only child', 'Same age as my only sibling'] }),
  c({ id: 'nameLove', ask: 'How do you feel about your name?', short: 'Feelings about their name', options: ['Love it', 'It’s fine', 'Would change it'] }),

  // ---------- more short answers ----------
  t({ id: 'motto', ask: 'Your life motto in a few words:', short: 'Life motto', placeholder: 'e.g. Snacks first' }),
  t({ id: 'karaokeSong', ask: 'Your karaoke song:', short: 'Karaoke song', placeholder: 'e.g. a power ballad' }),
  t({ id: 'weirdFood', ask: 'The weirdest thing you have eaten:', short: 'Weirdest food eaten', placeholder: 'e.g. alligator' }),
  t({ id: 'heroName', ask: 'Your superhero name:', short: 'Superhero name', placeholder: 'e.g. Captain Napkin' }),
  t({ id: 'comfortShow', ask: 'A show you could rewatch forever:', short: 'Forever rewatch', placeholder: 'any show' }),
  t({ id: 'petPeeve', ask: 'Your biggest pet peeve:', short: 'Pet peeve', placeholder: 'e.g. loud chewing' }),

  // ---------- more era questions ----------
  n({ id: 'firstEmail', ask: 'How old were you when you got your first email address?', short: 'Age at first email address', unit: 'years old', min: 2, max: 90, na: 'Never had one', era: true, later: true, cmp: 'got email at an older age', top: 'was the oldest when they got their first email address', low: 'was the youngest when they got their first email address', est: 'How old was {name} when they got their first email address?', say: '{name} got their first email address at {v}.' }),
  c({ id: 'videoStore', ask: 'Did you rent movies from a video store?', short: 'Video store rentals', options: ['All the time', 'A few times', 'Never'], era: true, later: true }),
  c({ id: 'encyclopedia', ask: 'Did your home have a printed encyclopedia?', short: 'Printed encyclopedia', options: ['Yes, a full set', 'Yes, a partial set', 'No'], era: true, later: true }),
  c({ id: 'flipPhone', ask: 'What kind of cell phone did you get first?', short: 'First cell phone', options: ['A brick', 'A flip phone', 'A slider or keyboard phone', 'A smartphone', 'Never had one'], era: true, later: true }),
  s({ id: 'cursive', ask: 'How well can you still write in cursive?', short: 'Cursive', rate: 'their cursive', lo: 'Can’t write it', hi: 'Write it fluently', era: true, later: true }),
  s({ id: 'paperMap', ask: 'How well could you navigate with a paper map?', short: 'Paper map skills', rate: 'their paper-map skills', lo: 'Couldn’t find my way', hi: 'Could navigate anywhere', era: true, later: true }),

  // ---------- more generation-tailored ----------
  c({ id: 'unknownCall', ask: 'When did you last answer a call from an unknown number?', short: 'Answering unknown numbers', options: ['In the past week', '8 days to 1 year ago', 'More than a year ago', 'Never'], ordered: true, gens: ['genz', 'millennial'], later: true, cmp: 'went longer without answering an unfamiliar number', top: 'went the longest without answering an unfamiliar number' }),
  c({ id: 'phoneBook', ask: 'Have you ever looked yourself up in a phone book?', short: 'Phone book lookup', options: ['Yes', 'No'], gens: ['millennial', 'genx', 'boomer'], later: true, na: 'I haven’t seen a phone book' }),
  c({ id: 'rotary', ask: 'Could you dial a rotary phone?', short: 'Rotary phone', options: ['Yes, easily', 'Yes, but slowly', 'No'], gens: ['genx', 'boomer'], later: true }),
  s({ id: 'parentsSlang', ask: 'How much of your slang do your parents understand?', short: 'Slang parents get', rate: 'how much slang their parents understand', lo: 'None of it', hi: 'All of it', gens: ['genz'], later: true }),
  c({ id: 'firstSmartphone', ask: 'When did you get your first smartphone?', short: 'First smartphone', options: ['Before middle school', 'In middle school', 'In high school', 'After high school'], ordered: true, gens: ['genz', 'millennial'], later: true, cmp: 'got a smartphone later in life', top: 'was the oldest when they got their first smartphone', na: 'Never had one' }),
  c({ id: 'checks', ask: 'When did you last write a paper check?', short: 'Last paper check', options: ['In the past month', '2 to 12 months ago', 'More than a year ago', 'Never'], ordered: true, gens: ['millennial', 'genx', 'boomer'], later: true, cmp: 'went longer without writing a check', top: 'went the longest without writing a check' }),
  // More generation-tailored questions, so a room of the same age doesn't see the same few every game.
  s({ id: 'gzVoiceNotes', ask: 'How do you feel about getting voice notes?', short: 'Voice notes', rate: 'getting voice notes', lo: 'Just text me', hi: 'Love them', gens: ['genz', 'millennial'], later: true }),
  n({ id: 'gzTabs', same: 'tabs', ask: 'How many browser tabs do you have open on your phone right now?', short: 'Open phone tabs', unit: 'tabs', min: 0, max: 500, log: true, gens: ['genz', 'millennial'], later: true, cmp: 'has more phone tabs open', top: 'has the most phone tabs open', est: 'How many browser tabs does {name} have open on their phone?', say: '{name} has {v} tabs open on their phone.' }),
  c({ id: 'gzCallFirst', ask: 'A friend calls without texting first. What do you do?', short: 'Surprise phone call', options: ['Answer right away', 'Let it ring, then text', 'Assume someone died', 'Ignore it forever'], gens: ['genz', 'millennial'], later: true }),
  c({ id: 'gzFirstConsole', ask: 'What was the first game console in your home?', short: 'First console', options: ['Something Nintendo', 'Something PlayStation', 'Something Xbox', 'Something older', 'We never had one'], gens: ['genz', 'millennial'], later: true }),
  s({ id: 'gzAdulting', ask: 'How much do you feel like a real adult?', short: 'Feeling like an adult', rate: 'how much they feel like a real adult', lo: 'Still a kid', hi: 'Fully grown', gens: ['genz', 'millennial'], later: true }),
  n({ id: 'gzSubs', ask: 'How many streaming or app subscriptions are you paying for?', short: 'Paid subscriptions', unit: 'subscriptions', min: 0, max: 40, gens: ['genz', 'millennial'], later: true, cmp: 'pays for more subscriptions', top: 'pays for the most subscriptions', est: 'How many subscriptions is {name} paying for?', say: '{name} pays for {v} subscriptions.' }),
  c({ id: 'mlRenting', ask: 'Where were you living at 22?', short: 'Home at 22', options: ['With my parents', 'With roommates', 'With a partner', 'On my own', 'Not 22 yet'], gens: ['genz', 'millennial', 'genx'], later: true }),
  s({ id: 'mlNostalgia', ask: 'How often do you rewatch a show you loved as a kid?', short: 'Rewatching childhood shows', rate: 'rewatching childhood shows', lo: 'Never', hi: 'Constantly', gens: ['genz', 'millennial'], later: true }),
  c({ id: 'mlSocial', ask: 'Which was your first social media account?', short: 'First social media', options: ['MySpace or older', 'Facebook', 'Instagram', 'Snapchat', 'TikTok'], gens: ['genz', 'millennial'], later: true }),
  n({ id: 'mlBackyard', ask: 'How many hours a day did you spend playing outside as a kid?', short: 'Hours outside as a kid', unit: 'hours', min: 0, max: 14, gens: ['genz', 'millennial', 'genx'], later: true, cmp: 'played outside more as a kid', top: 'played outside the most as a kid', est: 'How many hours a day did {name} play outside as a kid?', say: '{name} played outside {v} hours a day as a kid.' }),
  c({ id: 'gxLatchkey', ask: 'After school as a kid, who was home?', short: 'Home after school', options: ['A parent', 'A grandparent', 'A sibling', 'Nobody, I had a key', 'I went to after-school care'], gens: ['millennial', 'genx', 'boomer'], later: true }),
  s({ id: 'gxBackPain', ask: 'How often does your back complain?', short: 'Back complaints', rate: 'how often their back complains', lo: 'Never', hi: 'Every morning', gens: ['millennial', 'genx', 'boomer'], later: true }),
  c({ id: 'gxBedtime', ask: 'What time do you usually fall asleep?', short: 'Bedtime', options: ['Before 10', '10 to 11', '11 to midnight', 'After midnight'], ordered: true, gens: ['millennial', 'genx', 'boomer'], later: true, cmp: 'goes to sleep later', top: 'stays up the latest' }),
  n({ id: 'gxPhoneNumbers', same: 'numbers', ask: 'How many phone numbers do you know by heart?', short: 'Numbers known by heart', unit: 'numbers', min: 0, max: 50, gens: ['millennial', 'genx', 'boomer'], later: true, cmp: 'knows more phone numbers by heart', top: 'knows the most phone numbers by heart', est: 'How many phone numbers does {name} know by heart?', say: '{name} knows {v} phone numbers by heart.' }),
  c({ id: 'bmNews', ask: 'Where do you mostly get your news?', short: 'News source', options: ['TV', 'A newspaper', 'News websites', 'Social media', 'I avoid the news'], gens: ['genx', 'boomer'], later: true }),
  // More {city} ones.
  s({ id: 'cityTraffic', ask: 'Rate the traffic in {city}.', short: '{city} traffic', rate: 'the traffic in {city}', lo: 'Gridlock', hi: 'Smooth sailing', city: true, later: true }),
  n({ id: 'cityFriends', ask: 'How many friends do you have living in {city}?', short: 'Friends in {city}', unit: 'friends', min: 0, max: 200, log: true, city: true, later: true, cmp: 'has more friends in {city}', top: 'has the most friends in {city}', est: 'How many friends does {name} have in {city}?', say: '{name} has {v} friends in {city}.' }),
  c({ id: 'cityNeighbors', ask: 'How many of your neighbors in {city} do you know by name?', short: 'Neighbors known by name', options: ['None', '1–2', '3–6', 'More than 6'], ordered: true, city: true, later: true, cmp: 'knows more neighbors by name', top: 'knows the most neighbors by name' }),
  // More era ones.
  c({ id: 'eraPhotos', ask: 'How were most of your childhood photos taken?', short: 'Childhood photos', options: ['Film camera', 'Disposable camera', 'Digital camera', 'Phone'], ordered: true, era: true, later: true }),
  n({ id: 'eraFirstComputer', ask: 'How old were you when your home got its first computer?', short: 'Age at first home computer', unit: 'years old', min: 0, max: 80, era: true, later: true, na: 'We never had one', cmp: 'was older when their home got a computer', top: 'was the oldest when their home got a computer', est: 'How old was {name} when their home got its first computer?', say: '{name} was {v} when their home got its first computer.' }),
  c({ id: 'eraHomework', ask: 'How did you research school projects?', short: 'School research', options: ['Library books', 'An encyclopedia', 'A CD-ROM', 'Google', 'Asking an AI'], ordered: true, era: true, later: true }),

  // ---------- more city ----------
  s({ id: 'cityLive', ask: 'Rate {city} as a place to live.', short: '{city} as a place to live', rate: '{city} as a place to live', lo: 'Get me out', hi: 'Best place on Earth', city: true, later: true }),
  s({ id: 'cityWeather', ask: 'Rate the weather in {city}.', short: '{city} weather', rate: 'the weather in {city}', lo: 'Miserable', hi: 'Perfect', city: true, later: true }),
  s({ id: 'cityTransit', ask: 'Rate getting around {city} without a car.', short: 'Getting around {city} carless', rate: 'getting around {city} without a car', lo: 'Impossible', hi: 'Effortless', city: true, later: true }),
  n({ id: 'cityStay', ask: 'How many more years do you see yourself living in {city}?', short: 'More years in {city}', unit: 'years', min: 0, max: 80, city: true, later: true, cmp: 'plans to stay in {city} longer', top: 'plans to stay in {city} the longest', low: 'plans to leave {city} soonest', est: 'How many more years does {name} see themselves in {city}?', say: '{name} sees themselves in {city} for {v} more years.' }),
  c({ id: 'cityRecommend', ask: 'How strongly would you recommend that a friend move to {city}?', short: 'Recommending {city}', options: ['Strongly recommend it', 'Recommend it with reservations', 'Discourage it', 'Strongly discourage it'], city: true, later: true }),
  c({ id: 'cityVisitor', ask: 'Where would you take a visitor with one day in {city}?', short: 'One day in {city}', options: ['The best food', 'The big sights', 'Somewhere outdoors', 'My couch'], city: true, later: true }),

  // ---------- added 2026-12-13 (round 4) ----------
  n({ id: 'lottery', ask: 'The lottery jackpot needs to be how big (in millions) before you buy a ticket?', short: 'Jackpot before buying a ticket', unit: 'million dollars', min: 0, max: 5000, log: true, cmp: 'needs a bigger jackpot to buy a ticket', top: 'needs the biggest jackpot to play', low: 'would play for the smallest jackpot', est: 'How big does a jackpot need to be (millions) for {name} to buy a ticket?', say: '{name} buys a lottery ticket at ${v} million.', na: 'Never play' }),
  n({ id: 'friendsCall', ask: 'How many people could you call at 3am to come get you, no questions asked?', short: '3am rescue friends', unit: 'people', min: 0, max: 50, sum: true, cmp: 'has more 3am friends', top: 'has the most 3am friends', est: 'How many people would come get {name} at 3am?', say: '{name} has {v} people who would come at 3am.' }),
  c({ id: 'texting', ask: 'How quickly do you usually reply to texts?', short: 'Text reply speed', options: ['Instantly', 'Within the hour', 'Same day', 'Days later', 'Never'], ordered: true, cmp: 'takes longer to reply to texts', top: 'is the slowest texter' }),
  c({ id: 'dessert', ask: 'Last dessert of your life:', short: 'Final dessert', options: ['Ice cream', 'Cake', 'Pie', 'Cookies', 'Fruit'] }),
  c({ id: 'roadTrip', ask: 'On a road trip you are.', short: 'Road trip role', options: ['The driver', 'The DJ', 'The navigator', 'The snack holder', 'Asleep'] }),
  c({ id: 'heist', ask: 'Your role in a heist crew:', short: 'Heist role', options: ['The mastermind', 'The hacker', 'The getaway driver', 'The distraction', 'The one who gets caught'] }),
  t({ id: 'hiddenTalent', ask: 'What is a weird skill you have?', short: 'Weird skill', placeholder: 'I can juggle', later: true }),

  // ---------- new questions ----------
  n({ id: 'badgeDesign', ask: 'How many tries would you give yourself to design a decent flag for this room?', short: 'Tries to design a flag', unit: 'tries', min: 1, max: 15, cmp: 'would spend more tries designing a flag', top: 'would make the most attempts at a flag', est: 'How many tries would {name} take to design a flag for this room?', say: '{name} would give themselves {v} tries to design a flag.' }),
  n({ id: 'libraryWindow', ask: 'How many minutes could you browse a library with nowhere else to be?', short: 'Library browsing time', unit: 'minutes', min: 0, max: 300, cmp: 'would browse the library longer', top: 'would browse the library the longest', est: 'How many minutes would {name} spend browsing a library?', say: '{name} would browse the library for {v} minutes.' }),
  n({ id: 'trayCarry', ask: 'How many full cups could you carry across a room on a tray without spilling?', short: 'Full cups on a tray', unit: 'cups', min: 0, max: 15, cmp: 'thinks they could carry more full cups on a tray', top: 'thinks they could carry the most full cups on a tray', est: 'How many full cups does {name} think they could carry without a spill?', say: '{name} thinks they could carry {v} full cups without a spill.' }),
  n({ id: 'quietVacation', ask: 'How many days into a solo vacation would you start to miss company?', short: 'Days before missing company', unit: 'days', min: 0, max: 90, cmp: 'would go longer before missing company on vacation', top: 'would go the longest before missing company on vacation', est: 'How many days into a solo vacation would {name} miss company?', say: '{name} would miss company after {v} days of solo vacation.' }),
  n({ id: 'deskDrawers', ask: 'How many drawers would your dream desk have?', short: 'Drawers in a dream desk', unit: 'drawers', min: 0, max: 15, cmp: 'would want more drawers in their dream desk', top: 'would want the most drawers in their dream desk', est: 'How many drawers would {name} put in their dream desk?', say: '{name} would put {v} drawers in their dream desk.' }),
  n({ id: 'sofaCushions', ask: 'How many cushions belong on a three-seat sofa?', short: 'Cushions on a sofa', unit: 'cushions', min: 0, max: 15, cmp: 'would put more cushions on a sofa', top: 'would put the most cushions on a sofa', est: 'How many cushions would {name} put on a three-seat sofa?', say: '{name} would put {v} cushions on a three-seat sofa.' }),
  n({ id: 'lostPuzzlePiece', ask: 'How long would you search for the last missing puzzle piece?', short: 'Search for a puzzle piece', unit: 'minutes', min: 0, max: 180, cmp: 'would search longer for a missing puzzle piece', top: 'would search the longest for a missing puzzle piece', est: 'How many minutes would {name} search for the last puzzle piece?', say: '{name} would search {v} minutes for the last puzzle piece.' }),
  n({ id: 'giantBubble', ask: 'How many seconds do you think you could keep a soap bubble in the air?', short: 'Seconds to keep a bubble up', unit: 'seconds', min: 0, max: 120, cmp: 'thinks they could keep a soap bubble up longer', top: 'thinks their soap bubble would stay up the longest', est: 'How many seconds could {name} keep a soap bubble in the air?', say: '{name} thinks they could keep a soap bubble up for {v} seconds.' }),
  n({ id: 'rentalBoxes', ask: 'How many boxes would you need to pack everything in your bedroom?', short: 'Boxes to pack a bedroom', unit: 'boxes', min: 0, max: 100, cmp: 'would need more boxes to pack their bedroom', top: 'would need the most boxes to pack their bedroom', est: 'How many boxes would {name} need to pack their bedroom?', say: '{name} would need {v} boxes to pack their bedroom.' }),
  n({ id: 'buffetRounds', ask: 'How many trips to the buffet do you usually make, including dessert?', short: 'Trips to a buffet', unit: 'trips', min: 0, max: 15, cmp: 'makes more trips to the buffet', top: 'makes the most trips to the buffet', est: 'How many trips to the buffet does {name} usually make?', say: '{name} usually makes {v} trips to the buffet.' }),
  n({ id: 'costumeChange', ask: 'How many times do you change outfits before a big event?', short: 'Outfit changes before an event', unit: 'changes', min: 0, max: 15, cmp: 'changes outfits more before a big event', top: 'changes outfits the most before a big event', est: 'How many times does {name} change outfits before a big event?', say: '{name} changes outfits {v} times before a big event.' }),
  n({ id: 'sandcastleTime', ask: 'How many minutes would you spend building a sandcastle for a contest?', short: 'Sandcastle building time', unit: 'minutes', min: 0, max: 240, cmp: 'would spend longer building a sandcastle', top: 'would spend the longest building a sandcastle', est: 'How many minutes would {name} spend on a contest sandcastle?', say: '{name} would spend {v} minutes on a contest sandcastle.' }),
  n({ id: 'cornMazeTime', ask: 'How many minutes would you give a corn maze before asking for directions?', short: 'Minutes before asking for help', unit: 'minutes', min: 0, max: 180, cmp: 'would go longer before asking for help in a corn maze', top: 'would hold out the longest before asking for help in a corn maze', est: 'How many minutes would {name} go before asking for help in a corn maze?', say: '{name} would ask for help after {v} minutes in a corn maze.' }),
  n({ id: 'dreamRooms', ask: 'How many rooms would you add to your home if space were free?', short: 'Extra rooms at home', unit: 'rooms', min: 0, max: 15, cmp: 'would add more rooms to their home', top: 'would add the most rooms to their home', est: 'How many rooms would {name} add to their home if space were free?', say: '{name} would add {v} rooms to their home.' }),
  c({ id: 'museumAfterDark', ask: 'Which exhibit would you sleep beside in a museum?', short: 'Museum sleepover', options: ['Dinosaur skeleton', 'Model train', 'Giant gemstone', 'Old sailing ship'] }),
  c({ id: 'houseSound', ask: 'What sound would you give your doorbell?', short: 'Doorbell sound', options: ['Owl hoot', 'Three drumbeats', 'Tiny gong', 'Plain chime'] }),
  c({ id: 'publicStatue', ask: 'What should a statue of you be holding?', short: 'Their statue', options: ['A sandwich', 'A paintbrush', 'A book', 'A watering can', 'Nothing'] }),
  c({ id: 'smellCandle', ask: 'Which odd candle scent would you buy?', short: 'Odd candle scent', options: ['New pencil', 'Warm bread', 'Rain on pavement', 'Fresh-cut grass'] }),
  c({ id: 'yardContest', ask: 'Which backyard contest would you enter?', short: 'Backyard contest', options: ['Sack race', 'Water balloon toss', 'Ring toss', 'Longest paper plane flight'] }),
  c({ id: 'pocketTreasure', ask: 'Which object would you keep if you found it on a beach?', short: 'Beach treasure', options: ['Smooth green glass', 'Striped pebble', 'Empty shell', 'Driftwood', 'Leave it all'] }),
  c({ id: 'cafePerk', ask: 'What would bring you back to a café?', short: 'Best café perk', options: ['A quiet corner', 'A sunny patio', 'A big pastry case', 'A shelf of games'] }),
  c({ id: 'museumSouvenir', ask: 'What would you take home from a museum gift shop?', short: 'Museum souvenir', options: ['Postcard', 'Tiny model', 'Poster', 'Book', 'Nothing'] }),
  c({ id: 'repairChoice', ask: 'Which thing would you most enjoy learning to fix?', short: 'Repair to learn', options: ['A wobbly chair', 'A jammed zipper', 'A squeaky bike', 'A broken clock'] }),
  c({ id: 'phonePhoto', ask: 'What shows up most in your camera roll?', short: 'Most common phone photo', options: ['People', 'Animals', 'Food', 'Scenery', 'Screenshots'], na: 'I don’t take photos' }),
  c({ id: 'bakeSale', ask: 'What would you bring to sell at a school bake sale?', short: 'Bake sale contribution', options: ['Brownies', 'Lemon bars', 'Sugar cookies', 'Banana bread', 'Savory rolls'] }),
  c({ id: 'townFestival', ask: 'Which festival would you add to your town?', short: 'New town festival', options: ['Soup cook-off', 'Kite festival', 'Lantern parade', 'Sidewalk chalk contest'] }),
  c({ id: 'movingHelp', ask: 'What job would you volunteer for on moving day?', short: 'Moving-day job', options: ['Label the boxes', 'Carry the boxes', 'Arrange the furniture', 'Bring lunch'] }),
  c({ id: 'rainyPark', ask: 'It starts raining halfway through a picnic. What do you do?', short: 'Rainy picnic plan', options: ['Eat under a shelter', 'Take the food home', 'Stay and get soaked', 'Find a café'] }),
  s({ id: 'puzzleSharing', ask: 'How willing are you to let someone finish a puzzle you started?', short: 'Sharing a puzzle', rate: 'their willingness to share an unfinished puzzle', lo: 'My last piece', hi: 'Take over whenever' }),
  s({ id: 'reread', ask: 'How much do you enjoy rereading the same book?', short: 'Rereading books', rate: 'their enjoyment of rereading books', lo: 'Once is enough', hi: 'Back to page one' }),
  s({ id: 'surpriseMenu', ask: 'How willing are you to order a meal without knowing what it is?', short: 'Surprise meals', rate: 'their willingness to order a surprise meal', lo: 'Need the whole menu', hi: 'Surprise me' }),
  s({ id: 'shoeNoise', ask: 'How much does it bother you when your shoes squeak in a quiet room?', short: 'Squeaky shoes', rate: 'how much squeaky shoes bother them', lo: 'Couldn’t care less', hi: 'Want to take them off' }),
  s({ id: 'jointPlaylist', ask: 'How willing are you to let the whole room pick songs for your playlist?', short: 'Sharing a playlist', rate: 'their willingness to share a playlist', lo: 'I pick every track', hi: 'Hand over the controls' }),
  s({ id: 'stageVolunteer', ask: 'How willing are you to volunteer when a performer needs someone from the crowd?', short: 'Joining a performer', rate: 'their willingness to join a performer onstage', lo: 'Hide in my seat', hi: 'Hand me the mic' }),
  s({ id: 'roadDetour', ask: 'How tempted are you to take a scenic detour on a road trip?', short: 'Scenic detours', rate: 'their temptation to take a scenic detour', lo: 'Straight there', hi: 'Every overlook' }),
  s({ id: 'tinyPrint', ask: 'How much of an instruction manual do you read before starting?', short: 'Reading the manual', rate: 'how much of the manual they read', lo: 'None of it', hi: 'Every page' }),
  s({ id: 'messyArt', ask: 'How much do you enjoy crafts that get paint or glue everywhere?', short: 'Messy crafts', rate: 'their enjoyment of messy crafts', lo: 'Keep it clean', hi: 'Cover the table' }),
  s({ id: 'blindGift', ask: 'How comfortable are you buying a gift without asking what someone wants?', short: 'Surprise gifts', rate: 'their comfort buying a surprise gift', lo: 'Need a wish list', hi: 'I trust my guess' }),
  s({ id: 'sharedPlate', ask: 'How much do you enjoy sharing one plate of food with the table?', short: 'Sharing a plate', rate: 'their enjoyment of sharing a plate', lo: 'My own plate, please', hi: 'Pass it around' }),
  s({ id: 'unfinishedProject', ask: 'How much does an unfinished project bother you?', short: 'Unfinished projects', rate: 'how much unfinished projects bother them', lo: 'I can forget it', hi: 'I have to finish it' }),

  // ---------- third batch (Dec 25 2026): dares, prices and stubbornness ----------
  n({ id: "ducks", ask: "How many ducks would you need before you felt safe from any one human?", short: "Bodyguard ducks", unit: "ducks", min: 1, max: 500, cmp: "needs more ducks to feel safe", top: "needs the biggest duck army", low: "needs the fewest ducks", est: "How many ducks would {name} need to feel safe?", say: "{name} would feel safe with {v} ducks.", log: true }),
  n({ id: "statue", ask: "How many minutes could you stand perfectly still for $500?", short: "Minutes standing still for $500", unit: "minutes", min: 0, max: 600, cmp: "thinks they could stand still longer", top: "thinks they could stand still the longest", est: "How many minutes does {name} think they could stand still for $500?", say: "{name} thinks they could stand still for {v} minutes." }),
  n({ id: "mascot", ask: "What is the least money you would take to wear a chicken costume to work for a day?", short: "Price to be a chicken at work", unit: "dollars", min: 0, max: 100000, cmp: "needs more money to dress as a chicken", top: "needs the most money to dress as a chicken", low: "would do the chicken costume for the least", est: "How many dollars would {name} need to wear a chicken costume to work?", say: "{name} would dress as a chicken at work for ${v}.", log: true }),
  n({ id: "swapPhone", ask: "What is the least money you would take to let this room read your texts for five minutes?", short: "Price of their texts", unit: "dollars", min: 0, max: 10000000, cmp: "wants more money before anyone reads their texts", top: "guards their texts the most", low: "would sell their texts the cheapest", est: "How many dollars would {name} want before we read their texts?", say: "{name} would hand over their texts for ${v}.", log: true }),
  n({ id: "nickname", ask: "What is the least money you would take to legally change your first name to “Pickles”?", short: "Price to become Pickles", unit: "dollars", min: 0, max: 10000000, cmp: "needs more money to become Pickles", top: "needs the most money to become Pickles", low: "would become Pickles for the least", est: "How many dollars would it take for {name} to become Pickles?", say: "{name} would become Pickles for ${v}.", log: true }),
  n({ id: "sameSong", ask: "How many times in a row could you listen to your favorite song before hating it?", short: "Repeats before hating a song", unit: "plays", min: 1, max: 500, cmp: "could hear one song on repeat longer", top: "could hear one song on repeat the longest", est: "How many times in a row could {name} hear their favorite song?", say: "{name} would last {v} plays of their favorite song.", log: true }),
  n({ id: "hideSeek", ask: "Hiding in a big department store overnight, how many hours before staff found you?", short: "Hours hidden in a store", unit: "hours", min: 0, max: 24, cmp: "thinks they would stay hidden longer", top: "thinks they would stay hidden the longest", est: "How many hours does {name} think they could hide in a department store?", say: "{name} thinks they could hide in a store for {v} hours." }),
  n({ id: "robotVac", ask: "How many robot helpers would you want around the house?", short: "Robot helpers wanted", unit: "robots", min: 0, max: 50, cmp: "wants more robots at home", top: "wants the most robots at home", low: "wants the fewest robots", est: "How many robot helpers does {name} want?", say: "{name} wants {v} robots around the house.", cap: 10 }),
  n({ id: "wedding", ask: "What is the most you would spend on a wedding gift for a coworker?", short: "Coworker wedding gift", unit: "dollars", min: 0, max: 2000, cmp: "would spend more on a coworker’s wedding gift", top: "is the most generous coworker", low: "would spend the least on a coworker’s gift", est: "How many dollars would {name} spend on a coworker’s wedding gift?", say: "{name} would spend ${v} on a coworker’s wedding gift.", log: true }),
  n({ id: "sandwichPay", ask: "What is the most you would pay for one truly perfect sandwich?", short: "Price of a perfect sandwich", unit: "dollars", min: 0, max: 1000, cmp: "would pay more for the perfect sandwich", top: "would pay the most for a sandwich", low: "would pay the least for a sandwich", est: "How many dollars would {name} pay for the perfect sandwich?", say: "{name} would pay ${v} for the perfect sandwich.", log: true }),
  n({ id: "parkFar", ask: "How many blocks away would you park to avoid paying for parking?", short: "Blocks walked for free parking", unit: "blocks", min: 0, max: 60, cmp: "would park farther away to park free", top: "would park the farthest away", low: "would pay for parking the soonest", est: "How many blocks would {name} walk to park for free?", say: "{name} would walk {v} blocks for free parking." }),
  n({ id: "apologize", ask: "How many times a day do you say sorry when nothing was your fault?", short: "Needless sorries a day", unit: "sorries", min: 0, max: 50, cmp: "says needless sorries more often", top: "says sorry the most for nothing", est: "How many needless sorries does {name} say a day?", say: "{name} says {v} needless sorries a day.", cap: 15, sum: true }),
  n({ id: "keysHunt", ask: "How many minutes a week do you spend looking for something you just had?", short: "Minutes a week looking for things", unit: "minutes", min: 0, max: 300, cmp: "spends longer looking for lost things", top: "spends the longest looking for lost things", low: "almost never loses anything", est: "How many minutes a week does {name} spend looking for things?", say: "{name} spends {v} minutes a week looking for things." }),
  n({ id: "alarmCount", ask: "How many alarms do you set to get up in the morning?", short: "Morning alarms", unit: "alarms", min: 0, max: 30, cmp: "sets more alarms", top: "sets the most alarms", est: "How many morning alarms does {name} set?", say: "{name} sets {v} alarms to get up.", cap: 10, sum: true }),
  n({ id: "hugs", ask: "How many hugs do you give on a typical day?", short: "Hugs a day", unit: "hugs", min: 0, max: 50, cmp: "gives more hugs a day", top: "gives the most hugs", est: "How many hugs does {name} give on a typical day?", say: "{name} gives {v} hugs a day.", cap: 12, sum: true }),
  n({ id: "sips", ask: "How many cups or glasses are sitting around your home right now, unwashed? (Guess, no checking!)", short: "Dirty cups around the house", unit: "cups", min: 0, max: 40, cmp: "has more dirty cups around the house", top: "has the most dirty cups", est: "How many dirty cups does {name} have around the house?", say: "{name} has {v} dirty cups around the house.", cap: 12, sum: true }),
  n({ id: "chargers", ask: "How many phone chargers do you own? (Guess, no checking!)", short: "Phone chargers owned", unit: "chargers", min: 0, max: 60, cmp: "owns more phone chargers", top: "owns the most phone chargers", est: "How many phone chargers does {name} own?", say: "{name} owns {v} phone chargers.", cap: 15, sum: true }),
  n({ id: "spices", ask: "How many jars of herbs and spices are in your kitchen? (Guess, no checking!)", short: "Spice jars", unit: "jars", min: 0, max: 100, cmp: "owns more spices", top: "owns the most spices", est: "How many jars of spices does {name} have?", say: "{name} has {v} jars of spices.", sum: true }),
  n({ id: "jackets", ask: "How many coats and jackets do you own? (Guess, no checking!)", short: "Coats and jackets", unit: "coats", min: 0, max: 60, cmp: "owns more coats", top: "owns the most coats", est: "How many coats and jackets does {name} own?", say: "{name} owns {v} coats and jackets.", cap: 20, sum: true }),
  n({ id: "hats2", ask: "How many hats do you own? (Guess, no checking!)", short: "Hats owned", unit: "hats", min: 0, max: 200, cmp: "owns more hats", top: "owns the most hats", est: "How many hats does {name} own?", say: "{name} owns {v} hats.", sum: true }),
  n({ id: "blankets", ask: "How many blankets are in your living room?", short: "Living-room blankets", unit: "blankets", min: 0, max: 30, cmp: "keeps more blankets in the living room", top: "keeps the most blankets handy", est: "How many blankets are in {name}’s living room?", say: "{name} has {v} blankets in the living room.", cap: 10, sum: true }),
  n({ id: "museumCount", ask: "How many museums have you been to in the last two years?", short: "Museums in two years", unit: "museums", min: 0, max: 60, cmp: "has been to more museums lately", top: "has been to the most museums lately", est: "How many museums has {name} been to in two years?", say: "{name} has been to {v} museums in two years.", cap: 15, sum: true }),
  n({ id: "beaches", ask: "Roughly how many different beaches have you been to?", short: "Beaches visited", unit: "beaches", min: 0, max: 200, cmp: "has been to more beaches", top: "has been to the most beaches", est: "How many beaches has {name} been to?", say: "{name} has been to {v} beaches.", sum: true }),
  n({ id: "zoos", ask: "How many different zoos and aquariums have you visited?", short: "Zoos and aquariums", unit: "zoos", min: 0, max: 60, cmp: "has visited more zoos and aquariums", top: "has visited the most zoos and aquariums", est: "How many zoos and aquariums has {name} visited?", say: "{name} has visited {v} zoos and aquariums.", sum: true }),
  n({ id: "trainRide", ask: "What is the longest train ride you have taken, in hours?", short: "Longest train ride", unit: "hours", min: 0, max: 100, cmp: "has taken a longer train ride", top: "has taken the longest train ride", est: "How many hours was {name}’s longest train ride?", say: "{name}’s longest train ride was {v} hours." }),
  n({ id: "roommates", ask: "How many roommates have you ever had, not counting family?", short: "Roommates ever", unit: "roommates", min: 0, max: 60, cmp: "has had more roommates", top: "has had the most roommates", est: "How many roommates has {name} had?", say: "{name} has had {v} roommates.", cap: 20, sum: true }),
  n({ id: "haircuts", ask: "How many haircuts do you get in a year?", short: "Haircuts a year", unit: "haircuts", min: 0, max: 60, cmp: "gets more haircuts", top: "gets the most haircuts", low: "gets the fewest haircuts", est: "How many haircuts a year does {name} get?", say: "{name} gets {v} haircuts a year.", cap: 26, sum: true }),
  n({ id: "teeth", ask: "How many times have you had a tooth pulled or fall out, not counting baby teeth?", short: "Adult teeth lost", unit: "teeth", min: 0, max: 32, cmp: "has lost more adult teeth", top: "has lost the most adult teeth", est: "How many adult teeth has {name} lost?", say: "{name} has lost {v} adult teeth.", cap: 8, sum: true }),
  n({ id: "cards", ask: "How many cards are in your wallet? (Any kind. Guess, no checking!)", short: "Cards in the wallet", unit: "cards", min: 0, max: 60, cmp: "carries more cards", top: "carries the most cards", est: "How many cards are in {name}’s wallet?", say: "{name} carries {v} cards.", cap: 20, sum: true }),
  n({ id: "passwords", ask: "How many different passwords do you really use?", short: "Different passwords", unit: "passwords", min: 1, max: 500, cmp: "uses more passwords", top: "uses the most passwords", low: "uses the fewest passwords", est: "How many different passwords does {name} use?", say: "{name} uses {v} passwords.", log: true }),
  n({ id: "typing", ask: "How many fingers do you type with on a keyboard?", short: "Typing fingers", unit: "fingers", min: 1, max: 10, cmp: "types with more fingers", top: "types with the most fingers", low: "types with the fewest fingers", est: "How many fingers does {name} type with?", say: "{name} types with {v} fingers.", cap: 10 }),
  n({ id: "bookPile", ask: "How many books do you own that you have never read?", short: "Unread books", unit: "books", min: 0, max: 1000, cmp: "owns more unread books", top: "owns the most unread books", est: "How many unread books does {name} own?", say: "{name} owns {v} unread books.", log: true }),
  n({ id: "movieWalk", ask: "How many movies have you walked out of?", short: "Movies walked out of", unit: "movies", min: 0, max: 30, cmp: "has walked out of more movies", top: "has walked out of the most movies", est: "How many movies has {name} walked out of?", say: "{name} has walked out of {v} movies.", cap: 10, sum: true }),
  n({ id: "sleepover", ask: "At what age did you last build a blanket fort?", short: "Last blanket fort", unit: "years old", min: 3, max: 90, cmp: "built a blanket fort more recently in life", top: "was the oldest fort builder", est: "How old was {name} at their last blanket fort?", say: "{name} was {v} at their last blanket fort.", na: "Never built one" }),
  n({ id: "believeSanta", ask: "How old were you when you stopped believing in something magical, like the Tooth Fairy?", short: "Age the magic stopped", unit: "years old", min: 2, max: 25, cmp: "believed for longer", top: "believed the longest", low: "stopped believing the youngest", est: "How old was {name} when the magic stopped?", say: "{name} stopped believing at {v}.", na: "Never did" }),
  n({ id: "wake", ask: "On a day off with no alarm, how many hours past midnight do you wake up?", short: "Natural wake-up time", unit: "o’clock", min: 3, max: 16, cmp: "sleeps in later on a day off", top: "sleeps in the latest", low: "is up the earliest on a day off", est: "What time does {name} wake up on a day off?", say: "{name} wakes up at {v} o’clock on a day off." }),
  n({ id: "spaceTrip", ask: "What is the most you would pay for ten minutes in space?", short: "Price of ten minutes in space", unit: "dollars", min: 0, max: 1000000, cmp: "would pay more for ten minutes in space", top: "would pay the most to visit space", low: "would pay the least to visit space", est: "How many dollars would {name} pay for ten minutes in space?", say: "{name} would pay ${v} for ten minutes in space.", log: true }),
  n({ id: "lemons", ask: "How many slices of raw lemon could you eat in a row?", short: "Raw lemon slices", unit: "slices", min: 0, max: 60, cmp: "could eat more raw lemon", top: "could eat the most raw lemon", est: "How many lemon slices does {name} think they could eat?", say: "{name} thinks they could eat {v} slices of raw lemon.", cap: 20, sum: true }),
  n({ id: "joust", ask: "How many kids at once could you beat at tug-of-war?", short: "Kids beaten at tug-of-war", unit: "kids", min: 0, max: 60, cmp: "thinks they could out-pull more kids", top: "thinks they could out-pull the most kids", est: "How many kids does {name} think they could beat at tug-of-war?", say: "{name} thinks they could beat {v} kids at tug-of-war.", cap: 20, sum: true }),
  n({ id: "storyTime", ask: "How many minutes could you talk about your favorite subject with no notes?", short: "Minutes on a favorite subject", unit: "minutes", min: 0, max: 600, cmp: "could talk about their favorite subject longer", top: "could talk the longest about one thing", est: "How many minutes could {name} talk about their favorite subject?", say: "{name} could talk for {v} minutes about their favorite subject.", log: true }),
  n({ id: "xDates", ask: "How many first dates have you been on in your life?", short: "First dates", unit: "dates", min: 0, max: 500, cmp: "has been on more first dates", top: "has been on the most first dates", est: "How many first dates has {name} been on?", say: "{name} has been on {v} first dates.", log: true, mature: true }),
  n({ id: "xDry", ask: "What is the longest you have gone without sex as an adult, in months?", short: "Longest dry spell", unit: "months", min: 0, max: 600, cmp: "has had a longer dry spell", top: "has had the longest dry spell", est: "How many months was {name}’s longest dry spell?", say: "{name}’s longest dry spell was {v} months.", log: true, mature: true }),

  // ---------- third batch: pick one ----------
  c({ id: "floorSeat", ask: "No seats left at the party. Where do you go?", short: "No seats left", options: ["The floor", "The arm of a couch", "Stand by the snacks", "Someone’s lap", "Home"] }),
  c({ id: "genie", ask: "A genie offers one of these:", short: "One wish", options: ["Never be tired", "Never be hungry", "Never wait in line", "Never be cold", "Always find parking"] }),
  c({ id: "raceVehicle", ask: "Pick your vehicle for a race across the country.", short: "Cross-country race", options: ["Motorcycle", "Camper van", "Train", "Ice cream truck", "Horse"] }),
  c({ id: "museumNight", ask: "Locked in overnight. Where would you rather be?", short: "Locked in overnight", options: ["A library", "A toy store", "A supermarket", "An aquarium", "A furniture store"] }),
  c({ id: "roboChore", ask: "A robot will do one chore for life:", short: "Chore for the robot", options: ["Dishes", "Laundry", "Cooking", "Cleaning the bathroom", "Shopping for food"] }),
  c({ id: "invisibleHour", ask: "You are invisible for one hour. First stop?", short: "An invisible hour", options: ["Sneak into a movie", "Prank a friend", "Listen in on my friends", "A bakery", "Do nothing, just enjoy it"] }),
  c({ id: "bandRole", ask: "Your job in a band:", short: "Role in the band", options: ["Singer", "Guitar", "Drums", "Tambourine", "Manager"] }),
  c({ id: "bakeOff", ask: "You go home first in a baking contest because of:", short: "Baking contest downfall", options: ["Raw middle", "Burnt bottom", "It fell on the floor", "I forgot the sugar", "I would win"] }),
  c({ id: "elevatorTalk", ask: "Alone in an elevator with a celebrity. You:", short: "Elevator with a celebrity", options: ["Say nothing", "Tell them I’m a fan", "Ask for a photo", "Pretend not to know them", "Text everyone I know"] }),
  c({ id: "lostPet", ask: "You find a lost dog with no tag. You:", short: "Finding a lost dog", options: ["Look for the owner all day", "Call a shelter", "Post it online", "I have a dog now"] }),
  c({ id: "smallTalk", ask: "Your go-to small talk topic:", short: "Small talk topic", options: ["The weather", "Weekend plans", "Food", "Work", "I avoid small talk"] }),
  c({ id: "lateFriend", ask: "A friend is 30 minutes late. You:", short: "A friend is 30 minutes late", options: ["Didn’t notice", "Already ordered", "Text every five minutes", "Leave", "I’m later than they are"] }),
  c({ id: "oneCard", ask: "Pick a card from the magician.", short: "Pick a card", options: ["Ace of spades", "Queen of hearts", "Seven of diamonds", "The joker"] }),
  c({ id: "dreamBoat", ask: "Best way to cross an ocean:", short: "Crossing an ocean", options: ["Cruise ship", "Sailboat", "Submarine", "Plane, obviously", "I’m staying here"] }),
  c({ id: "fence", ask: "A ball goes over the neighbor’s fence. You:", short: "Ball over the fence", options: ["Climb over", "Ring the bell", "Send someone else", "Buy a new ball"] }),
  c({ id: "menuSwap", ask: "Your friend’s food looks better than yours. You:", short: "Food envy", options: ["Ask to swap", "Steal a bite", "Order it too", "Suffer in silence"] }),
  c({ id: "microwave", ask: "The microwave has 1 second left. You:", short: "Microwave manners", options: ["Open it early", "Let it beep", "Hit clear after opening", "I leave the seconds on"] }),
  c({ id: "stuckSong", ask: "A song is stuck in your head. The cure?", short: "Song stuck in the head", options: ["Listen to it", "Listen to something else", "Sing it at everyone", "There is no cure"] }),
  c({ id: "beachDo", ask: "What do you mostly do at the beach?", short: "At the beach", options: ["Swim", "Read", "Sleep", "Build something", "Complain about the sand"] }),
  c({ id: "snowDay", ask: "A surprise snow day. First thing?", short: "Snow day", options: ["Snowball fight", "Build a snowman", "Back to bed", "Hot chocolate", "Shovel, like an adult"] }),
  c({ id: "campJob", ask: "Setting up camp, you are on:", short: "Campsite job", options: ["The tent", "The fire", "Dinner", "Finding firewood", "The chair"] }),
  c({ id: "jarMoney", ask: "You find $20 in an old coat. You:", short: "$20 in an old coat", options: ["Buy a treat", "Save it", "Put it back for next year", "Tell everyone about it"] }),
  c({ id: "partyExit", ask: "Best way to leave a party:", short: "Leaving a party", options: ["Say bye to everyone", "Say bye to the host", "Vanish", "Never leave"] }),
  c({ id: "sockHole", ask: "Your sock has a hole in it. You:", short: "A hole in a sock", options: ["Throw it out", "Wear it anyway", "Fix it", "Turn it to the other foot"] }),
  c({ id: "trafficJam", ask: "Stuck in traffic. You mostly:", short: "Stuck in traffic", options: ["Sing", "Listen to something", "Make up new swear words", "Plan another route", "Stay weirdly calm"] }),
  c({ id: "fridgeStare", ask: "You open the fridge and nothing looks good. You:", short: "Nothing in the fridge", options: ["Close it and check again", "Eat cheese standing up", "Order in", "Actually cook"] }),
  c({ id: "phoneFace", ask: "How do you hold your phone in bed?", short: "Phone in bed", options: ["On my side", "On my back, above my face", "On my stomach", "I don’t"] }),
  c({ id: "plantDead", ask: "Your plant is dying. You:", short: "A dying plant", options: ["Research everything", "Water it more", "Say goodbye", "It was plastic all along"] }),
  c({ id: "icebreaker", ask: "Worst thing to hear at a meeting:", short: "Worst meeting words", options: ["“Let’s share a fun fact”", "“Quick question”", "“Let’s go around the room”", "“Can everyone see my screen?”"] }),
  c({ id: "quietTrain", ask: "Someone is on speakerphone on the train. You:", short: "Speakerphone on a train", options: ["Say something", "Glare", "Move seats", "Join the conversation"] }),
  c({ id: "birthdaySong", ask: "While people sing you “Happy Birthday,” you:", short: "During “Happy Birthday”", options: ["Smile and wait", "Sing along", "Stare at the cake", "Conduct", "Hide"] }),
  c({ id: "oldToy", ask: "Which old toy would you want back?", short: "Toy to have back", options: ["A stuffed animal", "Building bricks", "A doll or action figure", "A handheld game", "A bike"] }),
  c({ id: "mapFold", ask: "Someone hands you a paper map. You:", short: "A paper map", options: ["Take charge", "Turn it around a few times", "Hand it to someone else", "Use it as a hat"] }),
  c({ id: "gymTime", ask: "Best time to exercise:", short: "Best time to exercise", options: ["Morning", "Lunch", "Evening", "Tomorrow"] }),
  c({ id: "raffle", ask: "Which raffle prize would you want?", short: "Raffle prize", options: ["Fancy cheese basket", "Spa day", "Power drill", "Giant teddy bear", "Mystery box"] }),
  c({ id: "puddle", ask: "A big puddle on the sidewalk. You:", short: "A big puddle", options: ["Step around it", "Jump over it", "Jump in it", "Cross the street"] }),
  c({ id: "soupSeason", ask: "Pick a soup.", short: "Soup", options: ["Tomato", "Chicken noodle", "Ramen", "Chili", "None, soup is a drink"] }),
  c({ id: "doughnut", ask: "Pick a donut.", short: "Donut", options: ["Glazed", "Chocolate", "Jelly", "Sprinkles", "Boston cream"] }),
  c({ id: "chipFlavor", ask: "Pick a chip.", short: "Chip flavor", options: ["Plain salted", "Sour cream and onion", "Barbecue", "Salt and vinegar", "Something spicy"] }),
  c({ id: "sandwichPick", ask: "Pick a sandwich.", short: "Sandwich", options: ["Grilled cheese", "BLT", "Turkey club", "Peanut butter and jelly", "Something with an egg"] }),
  c({ id: "pastaShape", ask: "Best pasta shape?", short: "Pasta shape", options: ["Spaghetti", "Penne", "Macaroni", "Bow ties", "Ravioli"] }),
  c({ id: "cheesePick", ask: "Best cheese?", short: "Cheese", options: ["Cheddar", "Mozzarella", "Parmesan", "Brie", "The orange square kind"] }),
  c({ id: "cookout", ask: "Your job at a cookout:", short: "At a cookout", options: ["At the grill", "Bringing a side", "Setting up games", "Guarding the dessert", "Eating"] }),
  c({ id: "popcornStyle", ask: "Popcorn should be:", short: "Popcorn", options: ["Buttered", "Salted", "Caramel", "Cheesy", "Shared with nobody"] }),
  c({ id: "pickleTake", ask: "Pickles on a burger?", short: "Pickles on a burger", options: ["Yes", "Extra", "No", "I take them off and give them away"] }),
  c({ id: "coldPillow", ask: "How often do you flip the pillow to the cold side?", short: "Flipping the pillow", options: ["Every night", "Sometimes", "Never"] }),
  c({ id: "closetDoor", ask: "Closet door at night:", short: "Closet door at night", options: ["Closed, always", "Open, who cares", "I check it first"] }),
  c({ id: "stepCount", ask: "Do you know how many steps you took today?", short: "Step counting", options: ["Exactly", "Roughly", "No idea"] }),
  c({ id: "waveBack", ask: "You waved back at someone who wasn’t waving at you. Now what?", short: "Waved at the wrong time", options: ["Pretend to stretch", "Laugh it off", "Keep waving", "Move to a new town"] }),
  c({ id: "nameForget", ask: "You forgot someone’s name mid-conversation. You:", short: "Forgot a name", options: ["Ask them", "Get someone else to say it", "Avoid saying it forever", "Guess"] }),
  c({ id: "spiderSee", ask: "A spider is in the bathroom. You:", short: "Spider in the bathroom", options: ["Carry it outside", "Call for help", "It lives here now", "Use the other bathroom", "Squash it"] }),
  c({ id: "oddJob", ask: "Pick an odd job for one summer.", short: "Odd summer job", options: ["Ice cream truck driver", "Lighthouse keeper", "Dog walker", "Theme park mascot", "Golf ball diver"] }),
  c({ id: "ghostDeal", ask: "Your new house has a polite ghost. Rent is half price.", short: "House with a polite ghost", options: ["Sign me up", "Only if it does chores", "No chance", "I’d pay extra"] }),
  c({ id: "timeSkip", ask: "Skip one part of every day:", short: "Skip part of the day", options: ["Getting ready", "The commute", "Chores", "Falling asleep", "Nothing"] }),
  c({ id: "bestSmell", ask: "Best smell?", short: "Best smell", options: ["Fresh bread", "Rain", "Coffee", "Cut grass", "Gasoline, sorry"] }),
  c({ id: "worstSound", ask: "Worst sound?", short: "Worst sound", options: ["Fork on a plate", "Loud chewing", "Alarm clock", "Mosquito in the dark", "A baby on a plane"] }),
  c({ id: "fortuneTell", ask: "Would you want to know the date you will die?", short: "Knowing the date", options: ["Yes", "No", "Just the season"] }),
  c({ id: "twinSwap", ask: "If you had an identical twin, you would mostly use them for:", short: "Uses for a twin", options: ["Going to work", "Alibis", "Pranks", "Company"] }),
  c({ id: "mainSide", ask: "In a movie about this group you are:", short: "Role in our movie", options: ["The main character", "The best friend", "Comic relief", "The villain", "The narrator"] }),
  c({ id: "escapeRoom", ask: "In an escape room you:", short: "In an escape room", options: ["Search everything", "Solve the puzzles", "Boss people around", "Ask for hints", "Touch what you’re not supposed to"] }),
  c({ id: "danceMove", ask: "Your one dance move:", short: "Signature dance move", options: ["Side step", "Fist pump", "The robot", "Jumping", "I hold the drinks"] }),
  c({ id: "hotelTake", ask: "What do you take home from a hotel?", short: "Taken from a hotel", options: ["Nothing", "The little shampoos", "A pen", "Everything that isn’t bolted down"] }),
  c({ id: "giftCard", ask: "A gift card you never use up:", short: "Leftover gift cards", options: ["I use every cent", "A few dollars left on many", "I’ve lost most of them", "I give them away"] }),
  c({ id: "grocList", ask: "At the grocery store with a list, you:", short: "Shopping with a list", options: ["Stick to it", "Add a few things", "Forget the list", "Buy everything but the list"] }),
  c({ id: "selfCheck", ask: "Self-checkout or a cashier?", short: "Checkout", options: ["Self-checkout", "Cashier", "Whichever is shorter"] }),
  c({ id: "walkSpeed", ask: "How fast do you walk compared with most people?", short: "Walking speed", options: ["Slower", "About the same", "Faster", "Like I’m late for a flight"], ordered: true, cmp: "walks faster", top: "walks the fastest" }),
  c({ id: "worryNight", ask: "What keeps you up at night?", short: "Up at night", options: ["Work or school", "Something I said in 2014", "My phone", "Snacks", "Nothing, I sleep great"] }),
  c({ id: "lastLaugh", ask: "When did you last laugh until you cried?", short: "Laughed until crying", options: ["This week", "This month", "This year", "Too long ago"], ordered: true, cmp: "has gone longer since laughing until they cried", top: "has gone the longest since laughing until they cried" }),
  c({ id: "photoWall", ask: "What is mostly on your walls?", short: "On the walls", options: ["Photos", "Posters", "Art", "Shelves", "Nothing at all"] }),
  c({ id: "xText", ask: "Ever sent a flirty text to the wrong person?", short: "Flirty text, wrong person", options: ["Never", "Yes, and I owned it", "Yes, and I moved away"], mature: true }),
  c({ id: "xWork", ask: "Ever hooked up with a coworker?", short: "Hooked up with a coworker", options: ["Never", "Once", "More than once", "They’re my boss now"], mature: true }),
  c({ id: "xLights", ask: "Lights on or off?", short: "Lights during sex", options: ["On", "Off", "Dim", "Whatever is quickest"], mature: true }),
  c({ id: "xEx", ask: "Your ex texts “you up?” You:", short: "An ex texts at midnight", options: ["Ignore it", "Reply “who’s this?”", "Say yes", "Screenshot it for the group"], mature: true }),
  c({ id: "xSkinny", ask: "Ever been skinny dipping?", short: "Skinny dipping", options: ["Never", "Once", "Several times", "I brought friends"], mature: true }),
  c({ id: "xTattoo", ask: "A tattoo only a few people have seen?", short: "Secret tattoo", options: ["Yes", "No", "Not yet"], mature: true }),

  // ---------- third batch: rate it ----------
  s({ id: "mapless", ask: "How lost would you get in a brand-new city with no phone?", short: "Lost with no phone", rate: "how lost they would get with no phone", lo: "I’d be fine", hi: "Never seen again" }),
  s({ id: "waiting", ask: "How good are you at waiting?", short: "Good at waiting", rate: "their own patience", lo: "Terrible", hi: "Like a statue" }),
  s({ id: "hosting", ask: "How much do you enjoy having people over?", short: "Having people over", rate: "having people over", lo: "Please leave", hi: "Stay the week" }),
  s({ id: "leftoverLove", ask: "How do you feel about leftovers?", short: "Leftovers", rate: "leftovers", lo: "Never", hi: "Better the next day" }),
  s({ id: "birthdayCare", ask: "How big a deal is your own birthday?", short: "Own birthday", rate: "how big a deal their birthday is", lo: "Just another day", hi: "It’s a whole month" }),
  s({ id: "singShower", ask: "How loudly do you sing in the shower?", short: "Shower singing", rate: "how loudly they sing in the shower", lo: "Silent", hi: "The neighbors know the words" }),
  s({ id: "photoSmile", ask: "How comfortable are you having your photo taken?", short: "Being photographed", rate: "having their photo taken", lo: "I hide", hi: "I have a pose" }),
  s({ id: "compliment", ask: "How well do you take a compliment?", short: "Taking a compliment", rate: "how well they take a compliment", lo: "I argue with it", hi: "I agree completely" }),
  s({ id: "phoneCalls", ask: "How much do you dread making a phone call?", short: "Dreading phone calls", rate: "how much they dread phone calls", lo: "Not at all", hi: "I’d rather drive there" }),
  s({ id: "gossip", ask: "How much do you enjoy a good piece of gossip?", short: "Gossip", rate: "gossip", lo: "Not for me", hi: "Tell me everything" }),
  s({ id: "rain", ask: "How much do you like rainy days?", short: "Rainy days", rate: "rainy days", lo: "Awful", hi: "Perfect" }),
  s({ id: "coldWater", ask: "How quickly do you get into a cold pool?", short: "Getting into a cold pool", rate: "how fast they get into a cold pool", lo: "One toe an hour", hi: "Straight in" }),
  s({ id: "decide", ask: "How fast can you pick what to watch?", short: "Picking what to watch", rate: "how fast they pick something to watch", lo: "We’ll be here all night", hi: "Ten seconds" }),
  s({ id: "packLight", ask: "How light do you pack?", short: "Packing light", rate: "how light they pack", lo: "Three suitcases", hi: "A toothbrush" }),
  s({ id: "diySkill", ask: "How brave are you about fixing things at home?", short: "Home repairs", rate: "their bravery about home repairs", lo: "I call someone", hi: "I own a sledgehammer" }),
  s({ id: "danceWedding", ask: "How soon are you dancing at a wedding?", short: "Dancing at weddings", rate: "how soon they dance at a wedding", lo: "Never", hi: "Before the food" }),
  s({ id: "loudMovie", ask: "How much does talking during a movie bother you?", short: "Talking in movies", rate: "how much movie talkers bother them", lo: "Not at all", hi: "I will turn around" }),
  s({ id: "mornTalk", ask: "How ready are you to talk in the morning?", short: "Talking in the morning", rate: "how ready they are to talk in the morning", lo: "Do not speak to me", hi: "Good MORNING!" }),
  s({ id: "tidyGuests", ask: "How much do you clean before guests come?", short: "Cleaning for guests", rate: "how much they clean before guests", lo: "They get what they get", hi: "I repaint" }),
  s({ id: "softHeart", ask: "How hard is it for you to throw away a card someone gave you?", short: "Throwing out cards", rate: "how hard it is to throw away a card", lo: "Straight in the bin", hi: "I have them all" }),
  s({ id: "gadget", ask: "How badly do you want the newest gadgets?", short: "New gadgets", rate: "the newest gadgets", lo: "My toaster is fine", hi: "I was in line at 5am" }),
  s({ id: "dadJoke", ask: "How good are your dad jokes?", short: "Dad jokes", rate: "their own dad jokes", lo: "I don’t", hi: "Groans every time" }),
  s({ id: "sharkWater", ask: "How often do you think about sharks when you swim in the sea?", short: "Thinking about sharks", rate: "how much they think about sharks", lo: "Never", hi: "Even in the pool" }),
  s({ id: "nerveDark", ask: "How do you feel about the dark?", short: "The dark", rate: "being in the dark", lo: "Fine", hi: "There’s something in the corner" }),
  s({ id: "xFlirt", ask: "How good are you at flirting?", short: "Flirting", rate: "their own flirting", lo: "I say “you too” to waiters", hi: "Dangerous", mature: true }),
  s({ id: "xConfess", ask: "How many things could ruin you if this room found out?", short: "Secrets that could ruin them", rate: "how ruinous their secrets are", lo: "I’m an open book", hi: "Burn my phone", mature: true }),

  // ---------- third batch: in your own words ----------
  t({ id: "bandName", ask: "Name your band:", short: "Band name", placeholder: "e.g. Damp Towel" }),
  t({ id: "shopName", ask: "You open a shop. What does it sell?", short: "What their shop sells", placeholder: "e.g. only left gloves" }),
  t({ id: "sidekick", ask: "Name your superhero sidekick:", short: "Sidekick name", placeholder: "e.g. Captain Crumbs" }),
  t({ id: "sandwichName", ask: "A sandwich named after you has what in it?", short: "Their own sandwich", placeholder: "e.g. brie and chips" }),
  t({ id: "holidayNew", ask: "Invent a holiday:", short: "A new holiday", placeholder: "e.g. National Nap Day" }),
  t({ id: "wrongWord", ask: "A word you can never spell:", short: "Hard word to spell", placeholder: "e.g. rhythm" }),
  t({ id: "planetName", ask: "You discover a planet. Its name?", short: "Their planet", placeholder: "e.g. Kevin" }),
  t({ id: "oddFear", ask: "A tiny thing you are oddly scared of:", short: "Odd little fear", placeholder: "e.g. balloons" }),
  t({ id: "bestSmellT", ask: "A smell that takes you straight back to childhood:", short: "Childhood smell", placeholder: "e.g. crayons" }),
  t({ id: "robotName", ask: "Name your robot vacuum:", short: "Robot vacuum name", placeholder: "e.g. Dustin" }),
];

// ---------- what kind of truth a question is after ----------
/** fact: something that really happened or that they really do. taste: what they like, or how they see themselves. whatIf: pure imagination. */
export type Nature = 'fact' | 'taste' | 'whatIf';
const WHAT_IF = new Set(`drive shave silent nophone hotdogs geese wild moon quit giveaway cricket haunted line walk run pushups breath pizza stairs trivia
  spiderRoom karaoke tattoo snake bungee celebDinner ticket shoesPrice coffeePrice haircut island elevator noSugar sameMeal awake iceBath plank grapes throw bags lost
  clones cliff hold happyAge liveTo sharks candles lyrics capitals presidents pullups laps jump eggs paperPlane lottery friendsCall badgeDesign libraryWindow trayCarry
  quietVacation deskDrawers sofaCushions lostPuzzlePiece giantBubble rentalBoxes sandcastleTime cornMazeTime dreamRooms ducks statue mascot swapPhone nickname sameSong
  hideSeek robotVac wedding sandwichPay parkFar spaceTrip lemons joust storyTime cityDinner cityStay cityLeave
  power timeTravel zombie oddPet lastMeal found100 mosquito animals space rewind ocean dragon treehouse senses beAnimal mythical richFamous giveUp brainChip aliensLand
  ghostHouse islandItem superRole horrorRole kangaroo instantSkill dessert roadTrip heist museumAfterDark houseSound publicStatue smellCandle yardContest pocketTreasure
  townFestival floorSeat genie raceVehicle museumNight roboChore invisibleHour bandRole bakeOff elevatorTalk lostPet oneCard dreamBoat fence raffle oddJob ghostDeal
  timeSkip fortuneTell twinSwap mainSide escapeRoom search peek snowDay jarMoney early bakeSale campJob condiment xEx
  dreamJob dragonName erase memoir heroName bandName shopName sidekick sandwichName holidayNew planetName robotName`.split(/\s+/));
const TASTE = new Set('late movieLength partySize feelAge battery thermostat leftovers fiveSec'.split(' '));
const FACT = new Set(`music firstCar chats mixtape slang concerts unread photos tabs texts bed fakeCall lastPage regift xBody xPublic xNudes xThree xToy xFake xOne xWalk xApp xText
  xWork xSkinny xTattoo messy oldPosts cartwheel whistle tongue bedSide sleepPos alarms voicemail readReceipts darkMode badges showerTime toothpaste dishes laundry sleepLight
  fan pay gym homework classRole workStyle camera phoneNight selfies posting packing luggage bookFormat carAlone subtitles movieSeat wrapping costume feast sneeze dreams
  sleepTalk driverType gas cart groceryList collect hand birthOrder videoStore encyclopedia flipPhone unknownCall phoneBook rotary firstSmartphone checks gzFirstConsole
  mlRenting mlSocial gxLatchkey gxBedtime bmNews cityNeighbors eraPhotos eraHomework texting phonePhoto coldPillow closetDoor stepCount hotelTake lastLaugh photoWall phoneFace
  grocList selfCheck walkSpeed beachDo stairsLift callText groupPhoto signoff desk carClean fridge hungry tired gxBackPain singShower weirdFood hiddenTalent`.split(/\s+/));
export const natureOf = (q: BankQ): Nature => (WHAT_IF.has(q.id) ? 'whatIf' : TASTE.has(q.id) ? 'taste' : FACT.has(q.id) || q.kind === 'num' ? 'fact' : 'taste');

export const BANK_BY_ID: Record<string, BankQ> = Object.fromEntries(BANK.map((q) => [q.id, q]));

/** Profile key a bank answer is stored under. */
export const bankKey = (id: string) => `b:${id}`;
export const NA = 'n/a';
export const SKIP = 'skip';

export function generationOf(year: number): Generation {
  return year >= 1997 ? 'genz' : year >= 1981 ? 'millennial' : year >= 1965 ? 'genx' : 'boomer';
}

/** Fills {city} in any bank string. */
export const fillCity = (text: string | undefined, city: string | null) => (text ?? '').replace(/\{city\}/g, city ?? 'town');

/** What the phone needs to show one bank question. */
export function bankForPhone(q: BankQ, city: string | null) {
  return {
    id: q.id,
    kind: q.kind,
    ask: fillCity(q.ask, city),
    unit: q.unit,
    min: q.min,
    max: q.max,
    step: q.step,
    cap: q.cap,
    lo: q.lo,
    hi: q.hi,
    options: q.options,
    placeholder: q.placeholder,
    na: q.na,
  };
}
