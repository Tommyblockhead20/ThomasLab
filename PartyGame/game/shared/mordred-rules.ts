// Minions of Mordred: the map, the numbers and the words, shared by the server and both screens.
//
// A quest is ridden on one of the maps in mordred-maps.ts: three or four stops, with a few places to choose from at each. The party starts at camp
// and picks one place at a time. Only the next stop has names, the one after that is shapes in the fog, and past that is nothing (see `map` in the server).
//
// To change the balance, pick other maps in mordred-maps.ts or change `level` in the server, then run `npx tsx extras/tools/mordred-balance.ts`.
import type { Shape } from './mordred-maps';

export const CAMP = -1;
/** Traps it takes to lose a quest. Nobody knows who to trust on the first one, so it takes two. */
export const hitsFor = (no: number) => (no === 1 ? 2 : 1);
/** Roads somebody roaming can walk in one go. Everybody else's scout looks at one of the ways straight ahead. */
export const WALK = 2;

export interface Split { good: number; undercover: number; roamers: number }
/** Good always outnumbers the Minions who are on the quest, and never the whole evil team. */
export const SPLIT: Record<number, Split> = {
  5: { good: 2, undercover: 1, roamers: 2 },
  6: { good: 3, undercover: 1, roamers: 2 },
  7: { good: 3, undercover: 2, roamers: 2 },
  8: { good: 4, undercover: 2, roamers: 2 },
  9: { good: 4, undercover: 2, roamers: 3 },
  10: { good: 4, undercover: 3, roamers: 3 },
  11: { good: 5, undercover: 3, roamers: 3 },
};
/** How often a scout gets a place wrong, whichever side sent them. */
export const FOG = 0.25;
/** Up a hill they can see for miles. In a marsh they can hardly see at all. */
export const HILL = 0.1, MARSH = 0.4;

/** Groups this small have two roamers, so each of them does two jobs a turn: a trap, then a costume. */
export const PAIRS_UP_TO = 8;
/** In groups this small one roamer gets a second trap each quest, and the maps are EASIER steps up the scale to make up for it (about even again, by bots). */
export const EXTRA_TRAP_UP_TO = 6, EASIER = 2;
/** Milliseconds the party takes to walk to the next place. Nothing may say what they find there until then. */
export const TRIP = 2600;

/** And how long after a quest is won before the treasure is in Arthur's hands. */
export const HOMECOMING = 7500;

export const LETTER = 42;
/** How long somebody on the TV needs for a line, in milliseconds: saying it a letter at a time, and a moment for it to sink in. */
export const lineTime = (line: string) => 3700 + line.length * LETTER;

export const layerOf = (m: Shape, node: number) => (node === CAMP ? 0 : m.layer[node]);
/** How often scouts get this place wrong, where that isn't the same as everywhere else. */
export const fogOf = (m: Shape, node: number) => (m.hill?.includes(node) || m.clear?.includes(m.layer[node]) ? HILL : m.marsh?.includes(node) || m.mist?.includes(m.layer[node]) ? MARSH : undefined);
/** Where the party can go next from here. Nowhere, from the last stop: that's the end of the road. */
export const exits = (m: Shape, node: number): number[] => (node === CAMP ? m.start : m.to[node]);
/** Every place the party could still come to from here. */
export function ahead(m: Shape, node: number): number[] {
  const out = new Set<number>();
  const visit = (n: number) => { for (const e of exits(m, n)) if (!out.has(e)) { out.add(e); visit(e); } };
  visit(node);
  return [...out].sort((a, b) => a - b);
}
/** Side paths between neighbours, which only somebody roaming takes. */
export const sidePath = (m: Shape, a: number, b: number) => a !== CAMP && b !== CAMP && m.layer[a] === m.layer[b] && Math.abs(m.lane[a] - m.lane[b]) === 1 && !m.wall?.includes(`${Math.min(a, b)}-${Math.max(a, b)}`);
const linked = (m: Shape, a: number, b: number) => exits(m, a).includes(b) || exits(m, b).includes(a) || sidePath(m, a, b);
/** Every place within `roads` of here, itself included. */
export function within(m: Shape, from: number, roads = WALK): number[] {
  const seen = new Set([from]);
  let edge = [from];
  for (let i = 0; i < roads; i++) {
    const next: number[] = [];
    for (const a of edge) for (let b = CAMP; b < m.layer.length; b++) if (!seen.has(b) && linked(m, a, b)) { seen.add(b); next.push(b); }
    edge = next;
  }
  return [...seen];
}
/** Would a trap here still leave the party a safe way on, wherever they are by then? */
export function canTrap(m: Shape, node: number, traps: Iterable<number>, at: number): boolean {
  const t = new Set(traps);
  if (t.has(node) || !ahead(m, at).includes(node)) return false;
  t.add(node);
  return [at, ...ahead(m, at)].every((from) => { const e = exits(m, from); return !e.includes(node) || e.some((x) => !t.has(x)); });
}

/** One place on the chart. `named`: the next stop, and where the party has been. `fog`: the stop after that, with no name yet. `past`: they can't get there any more, so it's nowhere in particular. */
export interface Spot { n: number; layer: number; lane: number; kind: 'named' | 'fog' | 'past'; /** By where it is in the quest's places. */ place?: number; who?: string; land?: 'hill' | 'marsh'; /** What a roamer's phone calls it. */ called?: string }

/** Somebody with something to say about the road. A disguised Minion says the same lines as the real one, so the wording never gives one away. */
export interface Local { name: string; /** To a scout, on the phone. */ hi: string; /** Something about themselves, on the TV, before they get to the point. */ lore: string; clear: string[]; danger: string[]; /** Pointing the party at the end of the road, from the last stop. Only places with one of these turn up there. */ bye?: string }
/** `who`: everybody who might be in, somebody who suits the picture. One of them is, each game. */
export interface Place { name: string; icon: string; who: Local[] }
const at = (name: string, icon: string, ...who: Local[]): Place => ({ name, icon, who });
const by = (name: string, hi: string, lore: string, clear: string[], danger: string[], bye?: string): Local => ({ name, hi, lore, clear, danger, bye });

/** One ride out from Camelot, for one treasure. More places than any one ride goes past, so it isn't always the same road. Whoever ends up with most of them rules Britain. */
export interface Quest { title: string; land: 'coast' | 'lake' | 'hills' | 'waste' | 'peaks'; prize: string; /** Whoever is sending them off. */ ask: string; from: 'King Arthur' | 'Queen Guinevere'; win: string; lose: string; /** Arthur, when it is back in his hands. */ thanks: string; places: Place[] }
/** The order they are ridden in, and so the order of TREASURE_ART. The land and the places go by where a quest is in QUESTS. */
export const ORDER = [1, 3, 0, 2, 4];

export const QUESTS: Quest[] = [
  {
    title: 'The Road to Tintagel', land: 'coast', prize: 'Arthur’s crown', from: 'Queen Guinevere',
    ask: 'They’ve hidden Arthur’s crown at Tintagel, where he was born. Do hurry. He’s wearing a saucepan.',
    win: 'It was in his old cradle, under the blanket. Arthur’s crown is going home!', lose: 'The tide’s in, and the cradle is empty. Mordred has Arthur’s crown now.',
    thanks: 'My crown! Somebody take this saucepan. It’ll want a wash before supper.',
    places: [
      at('the Old Mill', '🌾', by('the miller', 'Flour for the Round Table, is it? Oh. Directions.',
        'I grind the flour for Camelot. A hundred and fifty knights at that table, and every one of them wants toast.',
        ['I carted flour by {place} this morning, for the king’s own table. Didn’t spill a pinch.', 'Plain sailing by {place}, sir knight. And I know my sails.'],
        ['Somebody had forty sacks off me and dragged them to {place}. Empty ones. Man-sized.', 'My donkey won’t go by {place} any more. He used to carry knights through there.']),
      by('the mill cat', 'I let the miller think it’s his mill.',
        'A giant cat once fought King Arthur beside a lake. That was my aunt. She says she won.',
        ['I napped at {place} all morning. Nobody naps near a trap.', 'It’s dull at {place}. Not one mouse, and not one Minion.'],
        ['I followed a rat to {place}. A big one. With a shovel.', 'I always land on my feet, and I still wouldn’t go by {place}.'])),
      at('the Toll Bridge', '🌉', by('Sir Kay', 'Yes, I’m Arthur’s big brother. Yes, I’m on toll duty.',
        'It was my sword Arthur was looking for when he pulled that one out of the stone. He never did find mine.',
        ['Go by {place}. Even you lot can manage that.', 'I checked {place} myself. Nobody else at the Round Table does any work.'],
        ['Go by {place}, if you like falling down holes. Arthur always did.', 'There’s a trap at {place}. I’d have stopped them, but it was my lunch hour.']),
      by('the troll', 'Who’s that clip-clopping over my bridge?',
        'I had three goats over this bridge once, each bigger than the last. I don’t like to talk about it.',
        ['I looked for somebody stuck in a pit at {place}. Nobody. I went to bed hungry.', 'Knights go by {place} all day. Nice fat ones. They all come back.'],
        ['Somebody’s dug a pit at {place}. That’s cheating. I have to catch mine.', 'There’s a trap at {place}, and I’ve been promised the leftovers.'])),
      at('the Hollow Oak', '🌳', by('Merlin', 'Stuck in a tree, since you ask. A lady. A spell. Go on.',
        'I taught a girl called Nimue every spell I know. The last one was how to shut a wizard in a tree. Quick learner.',
        ['I have seen your future, and it goes by {place}. With all its arms and legs on.', 'I remember tomorrow. You went by {place}, and you were fine.'],
        ['I remember tomorrow. You went by {place}. I’m so sorry.', 'I foresaw {place}. There was a great deal of screaming. Do go another way.']),
      by('the owl', 'Who? No, really. Who are you?',
        'Arthur’s men came asking who was the oldest creature in Britain. I said it wasn’t me. It’s a rude question.',
        ['I can see a mouse sneeze at {place}. All I saw there was the mouse.', 'I’ve watched {place} since before Camelot was built. It’s quiet tonight.'],
        ['I saw them digging at {place}, in the dark. They think nobody can see.', 'Who? Who goes by {place} tonight? Nobody with any sense.'])),
      at('the Honey Farm', '🐝', by('the beekeeper', 'Don’t flap. They go for the shiny ones.',
        'I make the mead for the Round Table. That’s why it’s round. Nobody can fall off the end.',
        ['My bees have been to {place} and back, sir knight. They’d have told me.', 'It’s sweet as honey by {place} today. Off you go.'],
        ['My bees came back from {place} furious. Somebody’s been digging up their clover.', 'I’d sooner kiss a wasp than go by {place} today.']),
      by('the queen bee', 'You may approach. Slowly. No flapping.',
        'I have forty thousand knights, and every one of them does as she’s told. Do mention it to Arthur.',
        ['My scouts have danced about {place}. It was a very safe dance.', 'We have flowers at {place}, and nobody with a shovel. You may go.'],
        ['My scouts danced about {place}. It was the dance with the falling down in it.', 'Forty of my daughters stung a man with a rope at {place}. Go another way.'])),
      at('the Tipsy Boar', '🍺', by('the innkeeper', 'What’ll it be, sir knight? We’ve got boar, or boar.',
        'Sir Gawain had his wedding feast here. Nobody said a word about the bride. Then she won the arm wrestling.',
        ['Six pilgrims came in by {place} last night. Thirsty, but all six of them.', 'Go by {place}. And tell Sir Gawain he still owes me for the boar.'],
        ['Some fellows in black were drinking to {place} last night. And giggling.', 'Two regulars went by {place}. Their tankards are still on my bar.']),
      by('the Great Boar', 'Arthur chased me all over Wales for a comb. A comb!',
        'I was a king once, and a wicked one, so I got turned into a pig. I kept the comb. It’s a good comb.',
        ['I’ve rooted all through {place}. If there were a trap, I’d have sat in it.', 'Go by {place}. I’ve left you a nice wide path through the bushes.'],
        ['Arthur’s best men never caught me, and that trap at {place} nearly did.', 'I smelled rope at {place}. Rope and gravy.'])),
      at('the Charcoal Pits', '🔥', by('the raven', 'Caw. Some say I’m a king under a spell. Got any cheese?',
        'They say Arthur won’t die, he’ll just turn into a raven. Well, the job’s taken.',
        ['I flew over {place}. Nobody’s dead there yet. Very disappointing.', 'Caw. It’s clear at {place}. I’d have seen it from up here.'],
        ['There’s a trap at {place}. I’ve booked a branch.', 'All my cousins are waiting round {place}. Ravens don’t wait for nothing.'])),

      at('the Deer Park', '🦌', by('the White Hart', 'Every quest starts with somebody chasing me.',
        'I ran right through Arthur’s wedding feast, with sixty hounds behind me. Best entrance anybody ever made.',
        ['I stepped through {place} at dawn, and the dew hadn’t been touched.'],
        ['I leap over things for a living, and I wouldn’t try {place}.'], 'You’ve chased me all the way to Tintagel. Don’t thank me. It’s what I’m for.')),
      at('the Market Cross', '🧺', by('the goose', 'Honk. That means what do you want.',
        'I’ve been taken to market nine times, and I’ve come home nine times. The farmer’s started calling me sir.',
        ['Honk. I’ve pecked every inch of {place}. Crumbs. Only crumbs.'],
        ['Honk! There’s free corn at {place}! Nobody gives away corn!'], 'Honk. Tintagel’s that way, by the sea. Tell them the goose let you through.')),
      at('the Poachers’ Path', '🍄', by('Sir Tristan', 'Shh. I’m hiding from a king. It’s about a lady.',
        'I was sent to fetch a bride for my uncle, the king. There was a love potion. We thought it was wine.',
        ['I’ve slept rough at {place} all summer. You’ll be quite safe there.'],
        ['I’ve poached here for years. That’s somebody else’s snare at {place}.'], 'Tintagel! I know a window round the back. Don’t ask me how.')),
      at('the Smugglers’ Cove', '🏴', by('King Mark', 'Have you seen my nephew? Or my wife? Or both?',
        'I sent my nephew over the sea to fetch my bride. They were gone a long time, for such a short trip.',
        ['I looked for them at {place} this morning. Nobody. Not even a footprint.', 'I’ve had men watching {place} for a week. All they’ve caught is colds.'],
        ['Somebody’s dug a hole at {place}. It wasn’t me. I’d have put a sign on it.', 'I sent two men to {place} to look for my wife. Now I’m looking for two men.'])),
      at('the Tin Mine', '⛏️', by('the knocker', 'Knock knock. No, that’s it. That’s the whole job.',
        'I knock on the walls when the roof’s about to fall. The miners leave me a bit of pasty. If they don’t, I stop knocking.',
        ['I knocked all over {place}. Solid. You could dance on it.', 'Nobody’s been digging at {place}. I’d have heard, and I’d have complained.'],
        ['There’s fresh digging at {place}, and it isn’t for tin.', 'Knock knock. Who’s there? A hole, at {place}. Mind it.'])),
      at('the Jousting Field', '🏇', by('Sir Gareth', 'You there! Do you want soup? Sorry. Old habits.',
        'I worked in Arthur’s kitchen for a year before anybody asked my name. I told them it was a quest. It was mostly onions.',
        ['I rode through {place} on the way here. Good flat ground. I’d hold a feast there.', 'I took lunch to some shepherds at {place}. Everybody ate, and nobody screamed.'],
        ['I’ve peeled ten thousand onions, and {place} still smells worse to me.', 'They’ve swept the ground at {place}. Nobody sweeps a field unless they’re hiding a hole.'])),
      at('the Sea Beacon', '🔥', by('the beacon keeper', 'Don’t blow on anything.',
        'If the Saxons come, I light the fire. I lit it once for a very big seagull. We don’t talk about that.',
        ['I’ve watched {place} all night. Not one light, and not one seagull.'],
        ['There were lanterns at {place} last night, going up and down like men with shovels.'], 'Tintagel’s the big one on the rock. If you see me light this, run.')),
      at('the Cliff Stair', '🌊', by('Queen Igraine', 'Prove you’re who you say you are.',
        'A man came to my door once, looking exactly like my husband. He wasn’t. So these days, I check.',
        ['I know everybody who’s been to {place} today, and I’ve pulled all their beards.'],
        ['There’s a man at {place} dressed as a hay bale. I know a costume when I see one.'], 'Tintagel’s my old house. Tell Arthur his mother says to wear the crown straight.')),
    ],
  },
  {
    title: 'The Lady of the Lake', land: 'lake', prize: 'Excalibur', from: 'King Arthur',
    ask: 'Excalibur ended up in the lake, and the Lady caught it. Go and fetch it. Do say please.',
    win: 'An arm comes up out of the water, holding a sword. Excalibur is going home to Arthur!', lose: 'The Lady waited, and nobody came. Mordred has Excalibur now.',
    thanks: 'Excalibur! I’ve been knighting people with a wooden spoon.',
    places: [
      at('the Ferry Landing', '⛵', by('the ferryman', 'Crossing to Avalon, or just asking?',
        'Three queens in black have booked me for one trip to Avalon. Years ahead, too. They won’t say who it’s for.',
        ['I took a knight by {place} at dawn. He even tipped me.', 'Smooth water by {place}. Go on, before I charge you.'],
        ['I wouldn’t land at {place}. Not for all Arthur’s gold.', 'A boat with no lantern tied up at {place} last night. I’d steer wide.'])),
      at('the Reed Beds', '🌿', by('the Lady of Shalott', 'Stand where my mirror can see you.',
        'I’m cursed if I look straight at Camelot. I’ve only ever seen Sir Lancelot backwards. Still worth it.',
        ['My mirror shows me {place}, and nobody there but the swans.', 'I wove {place} into my web today. It came out peaceful.'],
        ['There are shadows round {place} in my mirror. I am half sick of shadows.', 'My thread snapped as I was weaving {place}. It’s the curse, or it’s Mordred.'])),
      at('the Eel Weir', '🐟', by('the Old Salmon', 'I am older than this lake. Be quick about it anyway.',
        'I once gave two of Arthur’s knights a ride to Gloucester, one on each shoulder. I haven’t got shoulders. They insisted.',
        ['I swam by {place} this morning. Not one net.', 'I am the oldest creature in Britain, and I got that way by going past {place}.'],
        ['There are nets at {place}. I know about nets.', 'Something splashed by {place}, and it wasn’t a fish. I know all the fish.'])),
      at('the Stilt Village', '🏘️', by('the village elder', 'Sit down, child. I knew Arthur when he was this tall.',
        'I was there the day he pulled out the sword. We’d all had a go before him. I’d loosened it.',
        ['I’ve walked to {place} and back every day since Uther was king. Go on, child.', 'It’s safe at {place}, child. I did my knitting there this morning.'],
        ['I poked my stick at the ground by {place}, child, and the ground ate it.', 'Men came to {place} with ropes. King Uther’s men had better manners.'])),
      at('the Misty Causeway', '🌫️', by('Morgan le Fay', 'One of my brother’s little knights. How dull. Ask.',
        'I threw my brother’s scabbard in a lake once. He’s still cross about it. It was a very good throw.',
        ['Go by {place}. If I meant you harm, little knight, you’d be a newt.', 'There’s no magic at {place}, and no Mordred either. You may go.'],
        ['Go by {place}, and my brother will be needing new knights.', 'Mordred’s people were at {place}. I can smell cheap magic.'])),
      at('the Frog Temple', '🐸', by('the frog priest', 'Blessings upon you. And upon your puddles.',
        'This temple was built by a king who kissed a frog. It stayed a frog. They were very happy.',
        ['The sacred frogs are singing at {place}. They never sing over a trap.', 'The way by {place} is blessed. And damp. But mostly blessed.'],
        ['The sacred frogs have all hopped away from {place}. The frogs know.', 'I saw a dark omen at {place}. It was a man with a shovel.']),
      by('the frog', 'Kiss me or don’t, but make up your mind.',
        'I was a prince once. Taxes, sieges, a very itchy collar. I’m in no hurry to be kissed.',
        ['I hopped all the way round {place}, and nothing went snap.', 'It’s lovely and wet by {place}. That’s the only thing wrong with it.'],
        ['Something at {place} goes snap. I don’t stay for things that go snap.', 'I went to {place} with my brother. I came back with his hat.'])),

      at('the Swan Pool', '🦢', by('the swan', 'I’m enchanted. Obviously. Look at me.',
        'A knight once came down this river in a boat pulled by a swan. Everybody remembers the knight.',
        ['I glided right through {place}, and not one feather out of place.'],
        ['There’s a net at {place}. A net! As if I were a duck!'], 'Go on, the Lady’s expecting you. Do try to look a bit less damp.')),
      at('the Sunken Chapel', '⛪', by('the drowned monk', 'Oooooh! Sorry. Force of habit.',
        'The lake came up one night, in the middle of evening prayers. We’d been praying for rain.',
        ['I float through {place} every night. Nobody there but the fish.'],
        ['Don’t go by {place}. That’s how I got like this.'], 'I’ll ring the bell for you. The Lady likes to know who’s coming.')),
      at('the Leaky Boathouse', '🛶', by('the otter', 'Boats mended, fish eaten. Which is it?',
        'The Lady of the Lake has dropped a ring down here, a crown, and two swords. I give them all back. Mostly.',
        ['I’ve swum under {place} and all round it. Nothing but weed.'],
        ['I know a dam when I see one, and that’s no dam at {place}. It’s a trap.'], 'I’ll row you over. The Lady’s in. You can see her arm from here.')),
      at('the Empty Stone', '🪨', by('Sir Ector', 'I’m the king’s father. Well, I brought him up. Well, I fed him.',
        'I sent the boy to fetch his brother’s sword. He couldn’t find it, so he brought one he’d pulled out of a rock. Kids.',
        ['I took the dogs round {place} before breakfast. They were bored stiff.', 'I’d let my own boys play at {place}. I did, in fact. One of them’s king now.'],
        ['There’s something sharp in the ground at {place}, and this time, don’t pull it.', 'I wouldn’t send a squire to {place}, and I’ve had some squires I’d like to send.'])),
      at('the Rain Fountain', '⛲', by('Lunete', 'Don’t touch the bowl. Everybody touches the bowl.',
        'Pour a cup of water on that stone, and you get a thunderstorm. Knights come from all over to do it. Nobody brings a coat.',
        ['It’s rained on {place} for a week, and there isn’t a boot print in the mud.', 'I hid a knight at {place} once, for days. Nobody goes there. That’s why.'],
        ['My ring makes me invisible. I walked through {place}, and it’s full of men with nets.', 'The rain’s all running into one big hole at {place}. That’s new.'])),
      at('the Eel Pie Shop', '🥧', by('the pie maker', 'Eel pie, eel pie, or the other one. The other one’s eel.',
        'A knight sent a pie back once. He said it moved. I said, that’s how you know it’s fresh.',
        ['I took the cart through {place}, and I didn’t drop a single pie.', 'I sell pies at {place} every Tuesday. The only danger there’s the pies.'],
        ['Somebody at {place} bought forty pies and a very long rope. You tell me.', 'I don’t deliver to {place} any more. The last boy went in a hole, and so did the gravy.'])),
      at('the Weeping Willows', '🌿', by('Sir Pelleas', 'I’m not crying. It’s the trees.',
        'I loved a lady who had me tied under my own horse. Then I met the Lady of the Lake. It’s going much better.',
        ['I wrote a poem at {place} yesterday. It took hours, and nobody came. It’s a good poem.'],
        ['I went to {place} for some peace and quiet, and somebody had strung a wire across it.'], 'She’s just out there on the lake. Tell her I’ll be home for supper.')),
      at('the Moonlit Pier', '🌙', by('Sir Balin', 'Yes, two swords. One’s cursed. I forget which.',
        'I was told the second sword would ruin my life. But it’s such a nice sword.',
        ['I waved both swords all round {place}, and I didn’t hit anybody.'],
        ['I’m the unluckiest knight alive, and even I got out of {place} as fast as I could.'], 'The Lady’s that way. Don’t say I sent you. We’ve had words.')),
    ],
  },
  {
    title: 'The Green Chapel', land: 'hills', prize: 'Excalibur’s scabbard', from: 'King Arthur',
    ask: 'The Green Knight has Excalibur’s scabbard. Whoever wears it never bleeds. Mind your necks. He doesn’t have to.',
    win: 'He gave it up, and every neck is still in one piece. Excalibur’s scabbard is going home to Arthur!', lose: 'The Green Knight got bored of waiting, and gave it away. Mordred has Excalibur’s scabbard now.',
    thanks: 'My scabbard! No more bleeding on the good carpets.',
    places: [
      at('the Sheep Fold', '🐑', by('the shepherd', 'Have you seen a sheep? White. Woolly. Bit like that one.',
        'There’s a giant round here who had a cloak made of kings’ beards. He wrote to Arthur for one more. I offered him wool.',
        ['I took the whole flock by {place}. I tried to count them after, but I nodded off.', 'It’s quiet as a lamb by {place}, sir knight.'],
        ['I’ve lost three sheep at {place} since Sunday. Straight down.', 'My dog won’t go near {place}, and he once bit a giant.']),
      by('the sheep', 'Baa. I’m definitely a sheep.',
        'I’ve been a sheep all my life. I do sheep things. I eat the… green. Ask anyone.',
        ['Baa. All the other sheep went by {place}, so I did too. It was fine.', 'Baa. The grass is lovely at {place}, and nobody’s dug it up.'],
        ['Baa! Not {place}! Something there had a beard, and it wasn’t a goat!', 'Baa. We follow each other everywhere, and nobody will go to {place}.'])),
      at('the Standing Stones', '🗿', by('Sir Gawain', 'I owe the Green Knight one neck. I’m in no hurry.',
        'I cut off the Green Knight’s head. He picked it up, and told me to come round in a year. It’s been a year.',
        ['I came by {place}, and my head’s still on. I check often.', 'Take {place}. I’d swear it on my neck, and I’ve only the one.'],
        ['I’d sooner kneel for that axe again than go by {place}.', 'I’ve a nick on my neck that twinges at traps. It twinged at {place}.'])),
      at('the Holy Well', '⛲', by('Dame Ragnelle', 'Yes, I’m hideous. It’s a curse. What’s your excuse?',
        'A knight once had to find out what women want most, or lose his head. I told him. All I asked for was a husband.',
        ['What a lady wants is to be listened to. It’s safe by {place}. Go.', 'My Gawain went by {place}, and he came home as pretty as ever.'],
        ['What a lady wants is to be listened to. Do not go by {place}.', 'I’m the ugliest thing on this road, love, bar what’s waiting at {place}.'])),
      at('the Windy Pass', '🍃', by('the goat', 'Meh. The goatherd’s out. I’m in charge.',
        'A knight stopped here and told me all about his quest, for an hour. I ate his map.',
        ['I’ve eaten everything at {place}. There’s nothing left to trap you with.', 'Meh. It’s fine by {place}. The thistles are better here.'],
        ['I eat anything, and I wouldn’t eat the rug at {place}. It’s over a hole.', 'Meh-eh-eh! Not {place}! They’ve got my cousin there, as bait!'])),
      at('the Giant’s Chair', '🪑', by('the giant’s aunt', 'Wipe your feet, little ones. Not on each other.',
        'It was our family put up Stonehenge, dears. Merlin took all the credit. He only did the moving.',
        ['I can see {place} from my chair, dears. Nobody there but butterflies.', 'My nephew sat on {place} last week. It’s lovely and flat.'],
        ['There’s little men digging at {place}, dears. I took them for moles.', 'Not {place}, dears. My nephew trod there, and he’s still picking out the spikes.'])),
      at('the Quarry', '⛏️', by('the stonecutter', 'If there’s a sword in it, it isn’t one of my stones.',
        'I cut the stone that sword was in. Grown knights broke their backs on it, and then up walks a lad of fifteen.',
        ['I laid the road by {place} myself. It’ll hold you, your horse, and your armor.', 'Solid as my best stone, the way by {place}. And no swords stuck in it.'],
        ['I heard chisels at {place} last night. None of them were mine.', 'They’ve loosened the stones at {place}. One sneeze, and down she comes.'])),

      at('the Fox Holes', '🦊', by('the fox', 'Me? I was just leaving. What chickens?',
        'They put me on trial once, over a missing hen. It went very well. The judge was a hen, and now she’s missing.',
        ['I’ve been down every hole at {place}. I dug them all myself.'],
        ['They’ve set a trap at {place}. Not for foxes. Foxes can read the sign.'], 'The Green Chapel’s just past my back door. Count your fingers when you get there.')),
      at('the Hanging Garden', '🌼', by('the peacock', 'Yes, yes. You may look.',
        'They serve peacock at Arthur’s feasts, with all the feathers on. A cousin of mine went. He was the talk of the table.',
        ['I strutted all over {place}, and everybody who saw me lived.'],
        ['I lost a tail feather to a snare at {place}. A tail feather! Me!'], 'That’s the Green Chapel. It’s very green. I’d have picked something louder.')),
      at('the Green Ravine', '🍀', by('Lady Bertilak', 'Another knight? My husband does love a game.',
        'Sir Gawain stayed with us at Christmas. I gave him three kisses and a sash. He only owned up to the kisses.',
        ['My husband hasn’t touched {place}. I’d know. He can’t keep a secret.'],
        ['Keep away from {place}. It’s somebody’s game, and it isn’t my husband’s.'], 'He’s expecting you. Here, take a green sash. It worked for the last one.')),
      at('the Grinding Stone', '🪓', by('the knife grinder', 'Knives, scissors, axes. Mostly the one axe.',
        'I’ve one regular. Big fellow. Green. He wants it sharp by New Year, and he never says what for.',
        ['I pushed my cart through {place}. It’s all bumps, but they’re honest bumps.', 'Nobody at {place} wanted anything sharpened. That’s always a good sign.'],
        ['I sharpened sixty stakes for somebody at {place}. I thought it was for a fence.', 'Some men at {place} wanted a very big spring fixed. I don’t do springs.'])),
      at('the Lion’s Den', '🦁', by('Sir Yvain', 'The lion’s friendly. The lion’s mostly friendly.',
        'I saved a lion from a snake, and now he follows me everywhere. I’ve not been asked to dinner since.',
        ['The lion had a nap at {place}. He only naps where it’s safe. And in my bed.', 'We walked right through {place}. The lion was bored, and I count that as a report.'],
        ['The lion won’t go near {place}. He’s a lion. What does that tell you?', 'The lion growled at {place}. He only does that at snakes, traps and my mother.'])),
      at('the Hay Barn', '🌾', by('Sir Dinadan', 'I’m not hiding. I’m resting, where nobody can see me.',
        'Everybody else here loves fighting. I asked what for, once, and they all went very quiet.',
        ['I slept at {place} all afternoon. Any danger, and I’d have been the first to leave.', '{place}? Lovely and dull. I can’t say better than that about anywhere.'],
        ['I ran away from {place} this morning. I run away from a lot of things, but I ran fast.', 'A sensible man wouldn’t go by {place}. I’m the only sensible man in this story.'])),
      at('the Rose Arbor', '🌹', by('Dame Enid', 'Finally! Somebody to talk to!',
        'My husband told me not to say a word for the whole ride. So I’ve got quite a lot saved up. Have you got a chair?',
        ['We rode through {place}, and for once there was nothing I needed to shout about.'],
        ['I told my husband there were bandits at {place}. He said not to talk. They got his horse.'], 'The Green Chapel’s just there. I’d come and talk you through it, but I’ve got the horses.')),
      at('the Mossy Steps', '🕯️', by('the verger', 'Mind the moss. We grow it specially.',
        'I look after the chapel. Dusting, candles, sweeping up on New Year’s Day. There’s always a lot of sweeping, New Year’s Day.',
        ['I sweep {place} every evening. Leaves. Just leaves.'],
        ['I went to sweep {place}, and the floor fell in. I’m not sweeping that.'], 'He’s in. Do keep your head. That isn’t just an expression.')),
    ],
  },
  {
    title: 'The Fisher King', land: 'waste', prize: 'The Holy Grail', from: 'Queen Guinevere',
    ask: 'The Fisher King is keeping the Holy Grail. Cross the Waste Land, and remember to ask him how he is.',
    win: 'Somebody finally asked him how he was feeling. The Holy Grail is going home to Arthur!', lose: 'Nobody came to ask how he was, so he went to bed. Mordred has the Holy Grail now.',
    thanks: 'The Holy Grail! Thank heavens. I’ve been drinking out of a boot.',
    places: [
      at('the Dry Well', '🏺', by('the well digger', 'Mind the hole. There’s always a hole.',
        'I’ve dug here for nine years. The land dried up the day the king got hurt. Nobody likes to tell him.',
        ['I know holes, and there isn’t one at {place}. I looked. I was hoping.', 'The ground’s solid by {place}. Worse luck for me.'],
        ['There’s fresh digging at {place}, and it isn’t mine.', 'Somebody’s dug a pit at {place}. Lovely work. Don’t stand on it.'])),
      at('the Broken Tower', '🏚️', by('Sir Percival', 'I met the Fisher King once. I forgot to ask the important bit.',
        'The Grail went right past me at dinner, and I never asked what it was. My mother told me not to ask questions.',
        ['I always ask questions now. I asked about {place}, and it’s safe.', 'I rode by {place} thinking about the Grail, eyes shut. Not a scratch.'],
        ['I saw men digging at {place}. I didn’t ask why. I never ask in time.', 'Not {place}. I went that way once, and it was five years before I got out.'])),
      at('the Crow Fields', '🌽', by('the scarecrow', 'I don’t get many visitors. I’m told that’s the job.',
        'Some knights asked me the way to the Grail in the spring. I pointed both ways. I always point both ways.',
        ['The crows are having lunch at {place}. They’d never sit near a trap.', 'I’ve watched {place} all day. I hadn’t any choice. It’s fine, sir knight.'],
        ['Every crow has left {place}, and I’m not the one who scared them.', 'Men stuffed something under the straw at {place}. I know straw.'])),
      at('the Salt Caves', '🧂', by('the Questing Beast', 'You’re not hunting me, are you? Everybody’s always hunting me.',
        'My mother was a princess, and my father was a mistake. That’s all I’ll say about the barking.',
        ['King Pellinore chased me right past {place}. Neither of us fell in anything.', 'Woof. Pardon my stomach, it’s full of hounds. It’s safe by {place}.'],
        ['I’ve been hunted all my life. That’s a snare at {place}.', 'I’ve thirty hounds in my belly, and every one of them is barking at {place}.'])),
      at('the Abandoned Abbey', '🕍', by('Sir Galahad', 'I have never told a lie. Do ask me anything.',
        'There’s one chair at the Round Table that kills anybody who sits in it. I found it quite comfortable.',
        ['My heart is pure, and so is the road by {place}.', 'I knelt and prayed at {place} this morning. Nothing fell on me. It never does.'],
        ['There is wickedness at {place}. Also a net.', 'I saw a holy light over {place}. I’m sorry to say it was men with torches.'])),
      at('the Dust Market', '🐪', by('the relic seller', 'Holy Grails! Genuine Holy Grails! Two for a penny!',
        'I’ve sold eleven Holy Grails this month. Sir Bors bought two, in case one was a fake.',
        ['Go by {place}, friend. Dead knights don’t buy relics.', 'I came in by {place} with a cart full of Grails, and I didn’t chip one.'],
        ['I sold some men a hundred feet of holy rope at {place}. I’d go round.', 'Going by {place}? Buy a saint’s finger, for luck. Buy ten. You’ll need them.']),
      by('the camel', 'I’ve been stood here since the Romans left.',
        'A knight rode me home from the Holy Land. He went in for his supper, and said he’d only be a minute.',
        ['I walked to {place} and back. I complained all the way, but not about traps.', 'Go by {place}. I would, if anybody ever asked me what I wanted.'],
        ['I wouldn’t go to {place} for all the dates in Egypt. They did offer.', 'I spat at a man hiding at {place}. I never miss.'])),

      at('the Bone Orchard', '🦴', by('the skeleton', 'Don’t get up. I can’t either.',
        'I was looking for the Grail as well. I was ever so close. Then I sat down for a minute.',
        ['I’ve been lying about near {place} for ninety years. It’s very restful.'],
        ['I went by {place} once. Look at me now.'], 'The Fisher King’s is just ahead. Do ask him how he is. I forgot to.')),
      at('the King’s Jetty', '🐠', by('the Fisher King', 'Nobody ever asks me how I am.',
        'It’s an old wound, in the leg. It won’t heal, so the land won’t either. All I can do is fish. Not that anybody’s asked.',
        ['I’ve had a line in at {place} all day. Nothing biting. Nothing at all.'],
        ['I had a line in at {place}. I pulled up a rope, a net and a shovel.'], 'You found me! Come in, come in. The Grail’s on the table. It’s always on the table.')),
      at('the Thorn Gate', '🥀', by('the hedgehog', 'Careful. I’m a hugger.',
        'I was a princess’s pet once. It was lovely, right up until she picked me up.',
        ['I rolled right through {place}, and the only spikes there were mine.'],
        ['There are spikes at {place}, and I’m not standing there.'], 'Through the gate, mind the thorns, and there’s the Fisher King’s. No hug?')),
      at('the Hermit’s Hole', '🕳️', by('the hermit', 'I came out here to be alone. You’re the ninth today.',
        'Every knight on this quest stops here to have a dream explained. It’s always about sins. They never dream anything nice.',
        ['I moved my hole to {place} for a week. It was lovely. Nobody came at all.'],
        ['I’ve seen a lot of holes. The one at {place} isn’t for living in.'], 'The Fisher King’s is that way. Take your time. Take the others, too.')),
      at('the Sand Kitchen', '🥄', by('the cook', 'Soup? It’s sand soup. It’s mostly the sand you taste.',
        'I came out here to open an inn. They said it was up and coming. It’s been down and going ever since.',
        ['I get my sand from {place}. Nice clean sand, with nothing under it.', 'I had a picnic at {place}. We ate all the sandwiches. They were very sandy.'],
        ['I dug for sand at {place}, and hit a lid. I put it back, and I walked away slowly.', 'Somebody at {place} wanted dinner for thirty, and to keep it quiet.'])),
      at('the Cracked Bell', '🔔', by('Sir Bors', 'Three of us found the Grail. I’m the other one.',
        'Galahad was the pure one, and Percival was the funny one. I held the horses. Somebody has to hold the horses.',
        ['I went through {place} with no trouble. Nobody even noticed me. Nobody ever does.', 'I prayed at {place} till noon. No voices, no visions, no traps. Quiet day.'],
        ['I tried to warn some knights about {place}. They said, sorry, who are you?', 'My horse won’t set foot on {place}, and I know horses. I’ve held a lot of them.'])),
      at('the Dry Fountain', '💧', by('Dame Dindrane', 'Percival’s sister. No, he never mentions me.',
        'I found them the ship, the sword and the map. I made the sword’s belt out of my own hair. The song says “and a maiden”.',
        ['I’ve got a map of every trap out here, and there’s nothing on it for {place}.', 'I sent my brother through {place} first, to be sure. He’s fine. He’s eating a bun.'],
        ['I’ve marked {place} on my map with a skull. I don’t draw skulls for fun.', '{place} looks safe. My brother would walk right in. So don’t.'])),
      at('the Golden Door', '🚪', by('the Grail maiden', 'Is it dinner? I’m only on for dinner.',
        'Every night I carry the Grail right past the guests, glowing. And every night, they say pass the salt.',
        ['I’ve carried the Grail through {place} in the dark, and never tripped once.'],
        ['The Grail goes dim when we pass {place}. It’s a cup, and it knows better.'], 'He’s inside. When I come by with the cup, say something. Anything. Please.')),
    ],
  },
  {
    title: 'The Last Ride to Camlann', land: 'peaks', prize: 'Arthur’s throne', from: 'King Arthur',
    ask: 'This is the last road left. Mordred is at Camlann, sitting on my throne. Ride, my friends, and trust each other. Within reason.',
    win: 'It took all of you to carry it, and Mordred had to be tipped off. Arthur’s throne is going home!', lose: 'Nobody could shift Mordred, and he’s put his feet up. Arthur’s throne is staying at Camlann.',
    thanks: 'My throne! It’s still warm. I’ll give it a minute.',
    places: [
      at('the Frozen Ford', '❄️', by('the trapper', 'Shh. You’ll wake the mountain. You clank.',
        'I’ve caught bear, wolf and lynx on this mountain. And once a knight. He said thank you, so I let him go.',
        ['I know traps. I’ve none at {place}, and nobody else has either.', 'I followed a hare by {place}. Soft snow, sir knight, and no strings.'],
        ['I know traps. That’s a trap at {place}. A good one, too.', 'There’s armored boot prints going in at {place}. None coming out.'])),
      at('the Watchfire', '🏮', by('Sir Bedivere', 'Arthur had me throw his sword in a lake once. I’m not over it.',
        'I’ve been with Arthur since the start. There were three of us, two horses, and no table at all.',
        ['I’ve watched {place} all night from this fire. Nothing stirred.', 'Take {place}. I’d give my right hand on it, but that’s gone already.'],
        ['There were torches at {place} in the night. They weren’t ours.', 'I’ve lost one hand in this war. Go by {place}, and you’ll lose more than that.'])),
      at('the Wolf Trail', '🐺', by('Sir Marrok', 'I was only meant to be a wolf for seven years.',
        'My wife hid my clothes while I was a wolf, so I couldn’t turn back. Seven years, I slept at Arthur’s feet.',
        ['I’ve had a good sniff round {place}. Snow, rabbits, nothing wicked.', 'I ran by {place} at moonrise, on four legs. It’s safe on two.'],
        ['I smell Mordred’s men at {place}. Onions and treachery.', 'Every hair I own stands up at {place}. And I own a lot of hair.'])),
      at('the Rope Bridge', '🧗', by('Sir Lancelot', 'Lancelot. Yes, that Lancelot. Let’s not talk about the queen.',
        'I once rode in a dung cart to rescue the queen. All those battles, and they call me the Knight of the Cart.',
        ['I crossed {place} on my knees, for love. It’s perfectly safe.', 'Go by {place}. It’s safe. And tell the queen… no. Tell her nothing.'],
        ['I’ve fought forty men before breakfast, and I would not go by {place}.', 'They’ve cut the ropes at {place}. Cowards. I’d know that work anywhere.'])),
      at('the Mountain Shrine', '⛩️', by('the pilgrim', 'Bless you, sir knight. Have you any socks?',
        'I’m walking to every holy place in Britain. This is number ninety. All the saints lived up hills.',
        ['I’ve walked here from Rome, and {place} was the easy bit.', 'Angels are watching over {place}. I saw one. It may have been an eagle.'],
        ['I said a prayer at {place}, and somebody under the floor said amen.', 'I walked here from Rome, and I still went the long way round {place}.'])),
      at('the Dragon’s Larder', '🐉', by('the dragon', 'Don’t mind the smoke. Are you visiting, or are you lunch?',
        'There were two of us asleep under a king’s tower, me and a white one. We woke up. He hasn’t got a tower now.',
        ['There were some Minions at {place}. I’ve had my lunch. Go on through.', 'It’s safe by {place}, little tins. Nobody bites there. I’m over here.'],
        ['I like my knights uncrushed, so don’t go by {place}.', 'Somebody’s laid a trap at {place}. How rude. Those were going to be my knights.'])),

      at('the Eagle Stair', '🦅', by('the eagle', 'I can see your house from here. It’s a castle.',
        'When I first sat on this rock, I could reach up and peck the stars. It’s worn down a lot since. So have I.',
        ['I can see all of {place} from up here. Somebody’s dropped a glove. That’s all.'],
        ['I can see all of {place} from up here, and the men hiding in it.'], 'There’s Camlann. I’d fly you over, but you’re wearing all that tin.')),
      at('the Shield Wall', '🛡️', by('Sir Palamedes', 'Have you seen the Questing Beast? Long neck. Barks.',
        'I loved Iseult, and she picked Tristan. So now I chase a monster that barks. It’s going about as well.',
        ['I chased the Beast through {place} at dawn. One of us would have noticed a trap.'],
        ['The Beast swerved all the way round {place}, and I trust that animal.'], 'Camlann’s just over the wall. I’d come with you, but I heard a bark.')),
      at('the Blackwater', '🌑', by('the Afanc', 'I’m the monster. It’s all right. People do say.',
        'I used to flood half of Wales just by rolling over. Then Arthur’s horse dragged me up here. I do miss the lake.',
        ['I’ve had my head up all day, and I’ve not seen a soul at {place}.'],
        ['I’m a monster, and what they’ve put at {place} gives me nightmares.'], 'Climb on my back, I’ll take you over. Camlann’s on the left.')),
      at('the Snowed-In Inn', '🏚️', by('Sir Lucan', 'Butler of the Round Table. Do wipe your feet.',
        'You try serving soup at a round table. There’s no head of it, so nobody knows who to start with. I’ve seen duels.',
        ['I’ve dusted {place} myself. There’s no trap there, and no cobwebs either.', 'I laid out a cold lunch at {place}. The lunch is gone, and all the guests are well.'],
        ['One doesn’t like to gossip. But one does not go to {place}.', 'I counted the spoons at {place}, and then the shovels. That’s far too many shovels.'])),
      at('the Barber’s Cave', '💈', by('the giant’s barber', 'Sit down. I’ve only ever done giants.',
        'The king of the giants had a beard like a hedge. It took a magic comb, a boar’s tusk and a ladder.',
        ['I’ve combed every inch of {place}. It’s what I do.', 'A little off the top, and {place} is fine. I’d go there without a helmet.'],
        ['That was a close shave I had at {place}, and I should know.', 'There’s a rope at {place} as thick as a giant’s eyebrow. Don’t pull it.'])),
      at('the Cold Camp', '🏕️', by('Sir Agravain', 'I know who’s been kissing who. Ask me. Go on.',
        'I don’t spread secrets. I tell them to one person at a time, very loudly, until everybody’s heard.',
        ['I watched {place} all night, hoping for something scandalous. Nothing. What a waste.', 'If somebody had set a trap at {place}, I’d have told everybody by now.'],
        ['You didn’t hear it from me, but there’s a trap at {place}. All right, you did.', 'I followed some men to {place}, and they weren’t there for the kissing.'])),
      at('the Iron Forge', '🔨', by('the blacksmith', 'No, it can’t have a name. It’s a spoon.',
        'Ever since Excalibur, everybody wants a sword with a name on. I made one called Steve. It’s a good sword.',
        ['I tested the ice at {place} with my biggest hammer. It held.'],
        ['I made the bolts for whatever that is at {place}. They told me it was a swing.'], 'Camlann’s down there. You’ll want sharper swords. I can do Thursday.')),
      at('the Last Banner', '🚩', by('the flag bearer', 'I’m holding this until somebody tells me to stop.',
        'They told me to stand here and look important. That was in the spring. My arm went to sleep in June.',
        ['I can see {place} from here, and nothing’s moved there since the snow came.'],
        ['I waved the flag at some men at {place}. They waved back with shovels, and then they hid.'], 'That’s Camlann. If you see a snake down there, leave your sword where it is. Trust me.')),
    ],
  },
];
/** These wander. Now and then one of them turns up instead of whoever is usually there: the king who hunts the Questing Beast, Arthur’s jester, a bard, Arthur’s dog, a witch, and the beagle from her story to talk. */
export const WANDERERS: Local[] = [
  by('King Pellinore', 'Which way did it go? Big neck. Barks from the middle.',
        'My family has always hunted the Questing Beast. None of us has ever worked out what we’d do with it.',
    ['The Questing Beast ran straight through {place}, and so did I. Good ground.', 'I’ve camped at {place} twice this week. Lost the Beast, but I’ve lost no toes.'],
    ['My horse fell in something at {place}. It’s a very big something.', 'I saw tracks at {place}. Not the Beast’s. Boots. Dozens of boots.'], 'You’re nearly there! If anything barks at you, shout.'),
  by('Sir Dagonet', 'I’m King Arthur’s fool. He has plenty, but I’m the one with the hat.',
        'Arthur knighted me for a joke. It was a very good joke. I’ve still got the sword.',
    ['A knight, a monk and a goose went by {place}. That’s it. They were fine.', 'I juggled all the way through {place}, and I never look where I’m going.'],
    ['Why did the knight cross {place}? He didn’t. He’s still down there.', 'I had a good joke about {place}, but some men fell in it.'], 'Nearly there! I’d tell you a joke, but you’ve met your friends.'),
  by('Taliesin', 'I’m writing your song. How do you spell your name?',
        'I drank three drops from a witch’s pot, and knew everything. She turned into a hen and ate me. I got better.',
    ['I’ve a verse about {place}. It’s very short, because nothing happens.', 'By {place} they rode, and none were harmed. It scans, and it’s true.'],
    ['I’ve a verse about {place}. It’s a lament, and it has your names in it.', 'By {place} they rode, and down they fell. It writes itself, sadly.'], 'Last verse, everybody! Do something that rhymes.'),
  by('Cavall', 'Woof! You smell of Arthur! Is Arthur here?',
        'I hunted the Great Boar with Arthur! I ran so hard I left my paw in a stone! You can still see it! That’s my paw!',
    ['I ran to {place} and back! And again! Nothing there! Can we go? Can we go?', 'I buried a bone at {place}! Nobody else has buried anything! Let’s go!'],
    ['Grrr. Bad men at {place}. One said good boy, and he didn’t mean it.', 'I dug at {place}, and somebody had already dug! I don’t like it! Woof!'], 'Woof! Nearly there! And then can we go home to Arthur?'),
  // Friends of the family. Elsewhere in the pack Zion only speaks dog (see narrator-guests.ts), so here it's the collar.
  by('Alexis', 'Oh, hey. Nice helmet. Do you want it to float?',
        'I taught a beagle to talk once. He only uses it to ask for ham. Honestly? Best spell I’ve ever done.',
    ['I flew over {place} this morning. Totally calm. A sheep waved at me.', 'My cards say {place} is fine. They also say you should drink more water.'],
    ['I’d skip {place}. I asked my crystal ball, and it just said “nope”.', 'Somebody’s put a hole at {place}, and it isn’t mine. Mine have better lighting.'], 'You’re basically there. I’d give you a lift, but it’s a one-witch broom.'),
  by('Zion', 'Hello! I’m Zion! I can talk now! Have you got any ham?',
        'A witch put a spell on my collar, and now I can talk! I’d been saving it all up! It was mostly about ham!',
    ['I sniffed all of {place}! Twice! It’s only grass, and one very old sock!', 'I had a nap at {place}, right in the sunny bit! Nobody stepped on me! Ten out of ten!'],
    ['Something smells wrong at {place}. And I like things that smell wrong!', 'There’s free ham at {place}. It’s on a string, under a net. I’m being so brave about it.'], 'It’s right there! I smelled it before you saw it! Is it ham o’clock?'),
];
/** Everybody, by name. */
export const FOLK: Record<string, Local> = Object.fromEntries([...QUESTS.flatMap((q) => q.places.flatMap((p) => p.who)), ...WANDERERS].map((l) => [l.name, l]));
export const TRAP_LINES = ['A pit, with a rug over it.', 'Bandits, and they brought snacks.', 'A net! From above! Classic.', 'The floor is mostly bees.', 'A very convincing cardboard princess.', 'Goats. Trained ones.', 'A fake toll booth, and then a real cage.', 'Somebody has greased the road.', 'A trapdoor marked “not a trapdoor”.', 'Forty angry geese.'];
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const fill = (line: string, place: string) => line.replace('{place}', place);

export interface Alias { name: string; icon: string; color: string }
/** Who everyone rides as. Public, and only for the look of it: votes go by the player's own name. */
export const ALIASES: Alias[] = [
  { name: 'Sir Loin', icon: '🥩', color: '#e4574c' }, { name: 'Lady Bug', icon: '🐞', color: '#ff8fa3' }, { name: 'Sir Render', icon: '🏳️', color: '#cfd8e3' }, { name: 'Dame Judgment', icon: '⚖️', color: '#c9a227' },
  { name: 'Sir Cumference', icon: '⭕', color: '#f08a24' }, { name: 'Lady Luck', icon: '🍀', color: '#3fae5a' }, { name: 'Sir Prise', icon: '🎁', color: '#b36ae2' }, { name: 'Lady Fingers', icon: '🍰', color: '#f7b7d2' },
  { name: 'Sir Vival', icon: '🏕️', color: '#7a9e4e' }, { name: 'Sir Fing', icon: '🏄', color: '#36a9e1' }, { name: 'Sir Tainty', icon: '🎯', color: '#2bbfa8' },
];

/** Who everyone sends ahead, in the same order. */
export const SCOUTS = ['Nosy Nell', 'Peeping Tom', 'Tiptoe Edith', 'Lost Osbert', 'Squinting Wat', 'One-Boot Maud', 'Loud Hubert', 'Mostly Awake Giles', 'Sneezy Agnes', 'Backwards Bert', 'Muddy Joan'];
/** How often to believe a scout, in words. */
export const trust = (fog: number) => (!fog ? 'never wrong' : fog <= HILL ? 'right 9 times in 10' : fog >= MARSH ? 'right 6 times in 10' : fog < 0.2 ? 'right 6 times in 7' : fog > 0.3 ? 'right 2 times in 3' : 'right 3 times in 4');

export type CardId = 'double' | 'both' | 'tiebreak' | 'sharp' | 'raven' | 'ballot' | 'helmet' | 'round';
export interface Card { id: CardId; name: string; icon: string; what: string; /** With a vote, with a scout, or any time while everybody is arguing. */ when: 'vote' | 'scout' | 'talk' }
/** One each, and another halfway for whoever has played theirs. Useful to either side, so having one proves nothing. */
export const CARDS: Record<CardId, Card> = {
  double: { id: 'double', name: 'Double Vote', icon: '✌️', what: 'Your vote counts twice.', when: 'vote' },
  both: { id: 'both', name: 'Both Ways', icon: '🤞', what: 'Vote for two ways. The TV only shows the first.', when: 'vote' },
  tiebreak: { id: 'tiebreak', name: 'Last Word', icon: '☝️', what: 'If the vote is a tie, your pick wins, whatever the leader says.', when: 'vote' },
  raven: { id: 'raven', name: 'Raven’s Eye', icon: '👁️', what: 'Pick a way. The raven tells only you if it’s trapped, and it’s never wrong.', when: 'talk' },
  ballot: { id: 'ballot', name: 'Lost Ballot', icon: '🗳️', what: 'Pick a player. Their vote won’t count, and nobody hears whose it was.', when: 'talk' },
  helmet: { id: 'helmet', name: 'Loose Helmet', icon: '👀', what: 'See which side a player is on. Works once Mordred is one treasure from winning. The TV says whose helmet, but not who looked.', when: 'talk' },
  round: { id: 'round', name: 'Buy a Round', icon: '🍻', what: 'The local tells everybody about another way, too.', when: 'talk' },
  sharp: { id: 'sharp', name: 'Sharp Eyes', icon: '🔍', what: 'Your scout can’t be wrong this turn.', when: 'scout' },
};
/** No use to a roaming Minion, whose vote doesn't count and who knows where the traps are, so they keep theirs for later. */
export const NOT_ROAMING: CardId[] = ['double', 'both', 'tiebreak', 'raven', 'sharp'];
/** The quest (from 1) that starts with new cards, in a long game. */
export const NEW_CARDS = 3;
export const CARD_IDS = Object.keys(CARDS) as CardId[];

/** How it ends, by what came home (numbered in the order they are ridden for). Arthur's side of it, then Mordred's. */
const CAME_HOME: Record<string, string> = {
  '01': 'A sword and a cup. I’ve started kingdoms with less.', '02': 'My sword and my crown. I look the part again, and that’s most of it.', '12': 'A crown to wear and a cup to raise. I’ll do the fighting with a spoon.',
  '012': 'The sword, the Grail and the crown. That’s the full set, on all the paintings.', '013': 'A sword, a sheath and something to drink out of. The saucepan’s growing on me.', '014': 'A sword, a cup and a chair. Nobody look at the saucepan.',
  '023': 'Sword, sheath and crown. I look magnificent. I’m still drinking out of a boot.', '024': 'Sword, crown and throne. Everything a king needs, except a clean cup.', '034': 'A sheathed sword across my knees, on my own throne. Now, who’s laughing at the saucepan?',
  '123': 'The Grail, the crown, and a scabbard with a spoon in it. Fear my spoon.', '124': 'My throne, my crown, and the Grail in my hand. I’ll borrow a sword if anybody’s rude.', '134': 'A cup, a chair, and somewhere to keep my spoon. Songs will be sung.', '234': 'Crowned, seated, and I cannot bleed. Somebody get me a sword, and a cup that isn’t a boot.',
};
const LEFT_WITH: Record<string, string> = {
  '': 'Arthur has a saucepan.', '0': 'Arthur can keep the sword. He’ll need something to chop firewood with.', '1': 'Arthur can keep the Grail. It’ll go nicely with the boot.', '2': 'Arthur can keep the crown. It’ll look lovely in the rain.', '3': 'Arthur can keep the scabbard. It’s a very fancy spoon holder.', '4': 'Arthur can keep the throne. There’s nowhere left to put it.',
};
export function ending(outcomes: boolean[], good: boolean): string {
  const home = outcomes.flatMap((won, i) => (won ? [i] : [])), n = (k: number) => (k === 2 ? 'two' : 'three');
  if (good) return `That’s ${n(home.length)} treasures home, and Britain with them. ${CAME_HOME[home.join('')]}`;
  return `That’s ${n(outcomes.length - home.length)} treasures for Mordred, and Britain with them. ${LEFT_WITH[home.length ? home.at(-1)! : '']}`;
}
