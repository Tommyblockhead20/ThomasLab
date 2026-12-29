// Writes extras/spoken-lines.md: everything the hosts say, game by game, each line numbered so it can be asked about.
//   npx tsx extras/tools/spoken-lines.ts
// The hosts' own lines come straight from the code. The fixed lines are copied by hand from each game's narrate calls, so update
// them here when one changes.
import { writeFileSync } from 'node:fs';
import * as booth from '../../game/server/games/botched-booth';
import { FINALES } from '../../game/server/games/whoknew-specials';
import { EVENTS } from '../../game/shared/botched-rules';
import { factoryTour } from '../../game/shared/factory/tour';
import { ending, FOLK, ORDER, QUESTS, TRAP_LINES } from '../../game/shared/mordred-rules';
import { plotTour } from '../../game/shared/plothand-tour';
import { seektopiaTour } from '../../game/shared/seektopia-tour';
import type { GameId, NarrationCue } from '../../game/shared/types';
import { CAMEOS, CO_HOST, speakerName, type Exchange } from '../../game/src/narrator-guests';
import { STORIES } from '../../game/src/narrator-stories';
import { GAME_HOST, NARRATORS, type NarratorId } from '../../game/src/narrators';
import { AFTER_DARK, BOLD, NOT_FAMILY } from '../../game/src/narrators-rated';

type Row = [string, string];
const WHEN: Record<NarrationCue, string> = {
  start: 'a round gets going', build: 'building or shopping', search: 'the search begins', talk: 'time to talk it over', vote: 'a vote', tie: 'a tie', last: 'the last round or question',
  over: 'the very end, once their story is all told', good: 'most people got it', nobody: 'nobody got it', win: 'somebody wins', lose: 'it goes badly', caught: 'somebody is caught', escaped: 'somebody gets away',
  usurped: 'the first player takes his hill', fall: 'somebody falls off the hill', greed: 'the double-or-nothing offer',
};
/** "When: what" on each line. */
const list = (s: string): Row[] => s.trim().split('\n').map((l) => { const at = l.indexOf(' | '); return [l.slice(0, at).trim(), l.slice(at + 3).trim()]; });

/** Every way a night at Camelot can end, best of five and best of three. */
function endings(): Row[] {
  const rows = new Map<string, Row>();
  const go = (sofar: boolean[]) => {
    const good = sofar.filter(Boolean).length, bad = sofar.length - good;
    for (const need of [2, 3]) if ((good === need && bad < need && sofar.at(-1)) || (bad === need && good < need && !sofar.at(-1))) {
      const line = ending(sofar, good === need).replace(/^.*?Britain with them\. /, '');
      rows.set(line, [good === need ? 'Ending, Arthur' : 'Ending, Mordred', line]);
    }
    if (sofar.length < 5) for (const x of [true, false]) go([...sofar, x]);
  };
  go([]);
  return [...rows.values()].sort((a, b) => a[0].localeCompare(b[0]));
}

function botched(): Row[] {
  const rows: Row[] = [['Welcome', 'Welcome to Botched.'], ['Welcome, in teams', '[rita] Here are your teams: {teams}. Build a robot together!']];
  const gap = '{one of the next few}';
  // A dice roll that keeps everything it could have picked.
  const all = (when: string, say: (r: any) => string) => {
    const picks: string[][] = [];
    const whole = say({ pick: (from: string[]) => (picks.push(from), gap) });
    const framed = !!whole.split(gap).join('').trim();
    if (framed) rows.push([when, whole]);
    picks.forEach((from, i) => from.forEach((l) => rows.push([`${when}${framed ? ', choice' : ''}${picks.length > 1 ? ` ${i + 1}` : ''}`, l])));
  };
  all('First build, part', (r) => booth.rules(r));
  rows.push(['First build, with lots of robots', '[bob] With {number} robots, every event runs in two heats. The top {number} from each race again in the final. The rest of you can watch.']);
  all('First negotiation', (r) => booth.negotiate(r, '{the events}'));
  all('Later negotiations', (r) => booth.negotiate(r));
  all('Changing your robot', (r) => booth.tinker(r, '{2}' as any, '{the events}'));
  rows.push(['Triple Crown vote', booth.crownVote], ['Triple Crown, last change', booth.crownLast('{the three events}')]);
  for (const e of EVENTS) rows.push([`Course: ${e.name}`, booth.course(e.id, e.name)]);
  rows.push(['Heat two', booth.heatTwo('{event}')], ['The final', booth.final('{event}', '{names}')]);
  all('Who made the final', (r) => booth.through(r, '{names}'));
  rows.push(['Remote controls', booth.remote('{event}', '{name}', false, false)]);
  all('Result, nothing went wrong', (r) => booth.result(r, '{name} wins the {event}!', '', []));
  all('Result, somebody crashed', (r) => booth.result(r, '{name} wins the {event}!', '{what went well}', ['{what went wrong}']));
  rows.push(['Everybody tied', booth.allTied('{event}')]);
  return rows;
}

const GAMES: { id: GameId | 'zoning'; title: string; code: string; note?: string; fixed: Row[] }[] = [
  { id: 'botched', title: 'Botched', code: 'B', note: 'Rita and Bob share these.', fixed: botched() },
  { id: 'kingskill', title: 'King of the Skill', code: 'K', fixed: list(`
Welcome | Welcome to King of the Skill. One of you takes the hill and picks a category. Everyone else tries to knock them off.
Who goes first | {name} was picked at random to go first.
Who goes next | {name} got it first, so {name}’s up.
Who goes next, new round | Round {2}: {name} got it first, so {name} starts.
Who goes next, nobody new got it | Nobody new got it, so it’s random: {name}.
Who goes next, lowest first | Round {2}: lowest score goes first, so {name} is up.
Pick | {name}, pick your category.
Picked | {name} takes the hill in {category}.
Higher or lower | Higher or lower, {4} in a row. {question}
Nobody got it | Nobody got that one. New question, same level.
Survived | {name} survives! {3} in a row.
Survived thanks to the mob’s wrong guesses | Saved by the mob’s {2}-second handicap!
Jackpot offer | Five in a row! {name}, take the jackpot of {points}, or go double or nothing?
Double or nothing, won | {name} doubled it! +{points}
Double or nothing, lost | {name} lost the jackpot to {name}.
Took the jackpot | {name} retires on the throne. +{points}
Knocked off | {name} dethroned {name}!
Fell off alone | {name} fell off the hill.`) },
  { id: 'whoknew', title: 'Who Knew?', code: 'W', note: 'The questions themselves aren’t here: they’re read out as written. The finales are still trials, so they’re only heard from the developer menu.', fixed: [...list(`
Welcome | Welcome to Who Knew? Every answer is somebody in this room.
First questions about you | First, a few quick questions about you. Answer on your phone. Skip anything you like.
More questions about you | A few more questions about you before the next round.
Round | Round {1}: {8} questions.
Last round | Round {3}, the last one: {8} questions, points worth {2} times.
Skipped | Skipping that one.
Answer, a number | The answer is {number}. Closest: {names}.
Answer, a person | It’s {name}! {the fact}
Answer, spot the true one | The true one: {the fact}
Opinion | The room has spoken: {names}.
Opinion, no votes | Nobody voted! Shy room.
Two players, same pick | In sync! You both said {name}. +50 each.
Two players, different picks | Split decision: you each picked someone different.
Two players, one vote | Only one of you voted, so no sync bonus.
Team of two, same pick | In sync! You both said {name}. +{points} for the team.
Team of two, different picks | Out of sync: you each picked someone different.
Team of two, one vote | Only one of you voted, so no sync points.
Team of two, both right | Both right! +{points} for the team.
Team of two, none right | No team points.
Round over | That’s round {1}. Let’s check the scores.
Before the finale | That’s the last question. But there’s still the finale!
Team score | Team score: {points} out of {points} possible.
Team verdict, 75% or more | Practically telepathic.
Team verdict, 55% or more | You know each other well.
Team verdict, 35% or more | Room to grow.
Team verdict, under 35% | Strangers on a train.`),
  ...Object.values(FINALES).map((f): Row => [`Finale: ${f.name}`, `The finale: ${f.name}! ${f.rules}`]), ...list(`
Dollhouse | Tell your phone about a typical day. Nobody sees it until it is in the house.
Dollhouse | Five in the morning. Watch the shadows, and name them on your phone.
Dollhouse | Lights on! Here is who was who.
Social map | {question} each person here? Your answers are averaged with theirs, and never shown.
Social map | The closer two lights are, {the reason}. Your own letter is on your phone. First: who is light {A}?
Social map | Who is light {B}?
Social map | {name}! {3} of {5} knew.
Social map, nobody | {name}! Nobody saw it.
Social map | And here is everyone.
Forgery | Check your phone. Be honest when it is about you, and somebody else when it is not.
Forgery | {question} One of these is the truth.
Forgery | {name} really said: {answer}. {2} of {5} knew.
Forgery, nobody | {name} really said: {answer}. Nobody spotted it!
The Lineup | Two quick questions about you, on your phone. Then we find out where you stand.
The Lineup | {question} {name} said {answer}. Where does {name} go in the line?
The Lineup | Next up: {name}.
The Lineup | {answer}! {2} of {5} had it.
The Lineup, nobody | {answer}! Nobody had that.
Down the middle | Write a yes or no question for everyone else. You want exactly half of them to say yes.
Down the middle | Now answer everyone else’s. Be honest: nobody sees who said what.
Down the middle | Before we count: which one do you think split the room best?
Down the middle | {question} {3} yes, {5} no.
Down the middle, last | And the best split of all. {question} {4} yes, {4} no.
Seating plan | From left to right: {names}. {2} of you got the whole table.
Seating plan, nobody | From left to right: {names}. Nobody got the whole table.
Prove it | {name}, pick a dare. How far do you dare to go?
Prove it | {name} says: {dare}. {20} {times} in {30} seconds. Will they do it?
Prove it | {name} is counting. {name}, get ready!
Prove it | Go!
Prove it, done | {20}! {name} did it!
Prove it, not done | {14} out of {20}. Not quite!
Place your bets | Place your chips. The closest guess that isn’t too high wins.
Place your bets, last | The last one, for up to a third of your points. {question}
Place your bets | The answer is {number}. {names} had it closest. {name} makes {points}.
Place your bets, nobody | The answer is {number}. Every guess was too high!
Missing Letters | First, four quick questions. The puzzles are about all of you.
Missing Letters | {topic}. Solve it on your phone any time you like.
Missing Letters | {the answer}. {name} had it first.
Missing Letters, nobody | {the answer}. Nobody got it in time.
The Big Board | Ten quick taps first. Your answers are what’s on the board.
The Big Board | {name}, pick a square.
The Big Board | It’s the hidden wager! Everyone can risk up to a third of their points.
The Big Board | {answer}. {name} was quickest.
The Big Board, nobody | {answer}. Nobody had it.
Room Survey | Three survey questions, two answers each. Be obvious! You score when the other team guesses what you said.
Room Survey | {question}. What did the other team say?
Room Survey | {4} of {8} found. Here’s the rest.
Two Doors | {name} and {name}, step behind the doors. No talking! The rest of you: where will they say the same thing?
Two Doors | {question} {name} said… {answer}.
Two Doors, same | {name} said the same!
Two Doors, different | {name} said {answer}.
Time capsule | {name}, don’t say a word yet. Everyone else: {question} What will {name} say?
Time capsule | Sealed! {name}, say it out loud, tell us why, then tap it.
Time capsule | {answer}! {2} of {5} called it.
Time capsule, nobody | {answer}! Nobody saw that coming.
Time capsule, no answer | {name} is keeping that one to themselves.`)] },
  { id: 'barelydrawn', title: 'Barely Drawn', code: 'D', fixed: list(`
Welcome | Welcome to Barely Drawn! Draw your prompt with as little ink as you dare. Every drop you save is worth points, if anyone can still tell what it is.
First pick | Pick a prompt. Harder ones are worth more, if people get them.
First pick, classic | Pick a prompt to draw.
Later picks | Round {2}. Pick your next prompt.
Round 2, when ink adapts | Heads up: the more people got your last drawing, the less ink you get now.
Draw, round 1 | Draw! Erasing is free, but it won’t give ink back.
Draw, later | Draw!
Draw, one-line twist | One line! Once your finger lifts, that’s your drawing.
Draw, blind twist | Draw! You can’t see your lines, and nobody can until the end.
First drawing | First up: a drawing by {name}. What is it?
Next drawing | Next, from {name}.
Two at once | {name} and {name} are up, side by side. Pick your prompts.
One to match | {name} is up. Pick a prompt.
Speed guessing | Guess as fast as you can!
Line-up, six choices | Line-up time. One drawing at a time: which of these six did they draw?
Line-up, from a list | Line-up time. One drawing at a time: pick its prompt from the list.
All at once | Every drawing is up at once. Tap a prompt onto each one, then lock in.
Fakes in the list | {2} of them were never drawn!
Before the answers | Let’s see how you did.
Answer | It was {prompt}! {3} of {5} got it.
Answer, nobody | It was {prompt}! Nobody got it.
Answer, several drawings | They were {prompts}!`) },
  { id: 'chain', title: 'Chain of Custody', code: 'C', fixed: list(`
Welcome | Welcome to Chain of Custody. {the crime} Everyone has one true clue. Pass it along carefully. Some of you won’t.
Welcome, two cases | Two cases tonight. Case one.
Case two | Case {2}. New roles, new clues. {the crime}
Roles | Check your phone, secretly. You have a role and one true clue.
First drawing | Draw your clue. No letters or numbers!
Later drawings | Draw what you were handed.
Describing | Describe the drawing in a few words.
First vote | Here is the evidence, and here are the suspects. In total silence, pick the {murderer}.
Votes in | The votes are in.
Right | Most of the good team picked {name}, and that’s right! Case closed.
Wrong | The {murderer} was {name}. Not enough of the good team saw it.
Wrong, with a second chance | Someone bent the evidence. Time to find out who.
Chains, after a right answer | Here are the full chains. See who tried to bend the evidence.
Chains, after a wrong one | Now the full chains. Watch where the evidence changed, and who changed it.
Talk | Talk it over. There are {2} evil players. Who bent the evidence?
Second vote | Pick exactly {2} players: the whole evil team.
Tie | It’s a tie. {3} players are tied for {1} spot. Runoff!
Accusing | You’re accusing {names}.
Good wins | Case closed! The {murderer} was {name}.
Evil wins | The evil team gets away with it! {name} was the {murderer} all along.`) },
  { id: 'sketchyalibi', title: 'Sketchy Alibi', code: 'A', fixed: list(`
Welcome | Welcome to Sketchy Alibi. Everyone was at the same event except one of you, who has no idea where it was. Draw your alibi.
Roles | Mystery {1} of {2}. Here is who everyone is. Check your phone in secret: one of you does not know where you all were.
First drawing | Draw what you were doing when the lights went out.
Second drawing | One more drawing. {the second prompt}
The crime | The lights went out, and something was stolen. One of you doesn’t know where we all were. Explain your drawings, but don’t name the place: at the end, the {thief} gets one guess at it.
The crime, 18+ | The lights went out, and someone was murdered. (The rest is the same.)
One explains | {name}, explain your drawing.
One explains, with a question | {name}, explain your drawing. Then {name} gets one question.
Several explain | {names}, explain your drawings, one after the other.
Side by side | Here is everyone, side by side. Talk it over.
Vote | Time to vote, in secret. Who is the {thief}?
Votes in | The votes are in.
Accused | The room accuses {name}.
Tie | A tie between {names}. Runoff!
No votes | Nobody voted!
Runoff | Runoff vote. Pick one of the tied players. Tie again, and nobody is arrested.
The guess | Before the reveal, the {thief} makes one secret guess. Where were we all? If they’re right, they get away.
Caught, guessed wrong | {name} was the {thief}, and guessed wrong. Caught red-handed.
Caught, guessed right | {name} was caught, but guessed where we were and slipped away.
Wrong person | {name} was innocent. The real {thief} was {name}, and they got away with it.
Wrong person, and guessed right | …and they got away with it, and even guessed the place.
Still tied | The runoff was still tied, so nobody was arrested.
Nobody voted | Nobody voted, so the trail went cold.`) },
  { id: 'plothand', title: 'Plotpourri', code: 'P', fixed: [['Welcome', 'Welcome to Plotpourri. (Then the tour.)'], ...plotTour({ mode: 'classic', free: false, plotUses: 2, turnCards: 2 }).map((s): Row => ['Tour', s.text]), ...list(`
Tour, teams | This is your team’s story. You write it together, taking turns.
Tour, teams | You get {30} seconds, then your turn passes on. Your draft is saved for next time.
Tour, teams | Vote for your favorite. More cards played and more votes mean more points.
Tour, secret owners | Stories pass around the room, and one of them is secretly yours.
Tour, secret owners | Your secret story scores for its votes, and the funniest sentences score too.
Tour, no scores | No votes and no scores. Just enjoy them.
New round | Round {1}. Write about anything you like. Pick your plot card.
Writing | Start writing! Add up to {two cards} to the story in front of you, and as many small words as you like.
Writing, teams | Start writing! Up to {two cards} a turn, and as many small words as you like.
A player reads | {name}, read this one out loud!
Read aloud, teams | By {name} and {name}. {their story}
Read aloud | Story {2}. {the story}
Vote | Vote for your favorite story, and up to two of the funniest lines.
Vote, simple | Vote for your favorite!
Vote, two teams | Rate the other team’s story.
Vote, more teams | Vote for your favorite story, as long as it isn’t yours!`)] },
  { id: 'factory', title: 'Toy Works', code: 'T', fixed: [['Welcome', 'Welcome to Toy Works. (Then the tour.)'], ...factoryTour(false).map((s): Row => [`Tour: ${s.title}`, s.say]), ['Tour, shop between days', factoryTour(true).at(-1)!.say], ['Tour, three crews or more', factoryTour(false, 3).at(-1)!.say], ...list(`
Arranging | Move your machines around on your phone, or leave them. This one works.
Arranging, later | A bigger workshop! Move things around if you like.
Open | Doors open! Get building!
Later days | Day {2}! {crew} bought {upgrades}.
First sale | First sale of the day! A {sled} for {crew}.
Big sale | {crew} sells a {sled} for {12}!
Missed order | {crew} lost a customer. That’s {2} off.
New leader | {crew} takes the lead, {20} to {16}!
One minute left | One minute left!
Day over | Closing time! {crew} made {20}, {crew} {16}. Now the shop is open. Spend your gears!
All over | Closing time! {crew} made {20}, {crew} {16}.
Over, level | Closing time! Every crew made {20}.`)] },
  { id: 'seektopia', title: 'Seektopia', code: 'S', fixed: [['Welcome', 'Welcome to Seektopia. (Then the tour.)'], ...seektopiaTour('{region}').map((s): Row => [`Tour: ${s.title}`, s.say]), ...list(`
First hider | {name} hides first. Have a look at the map while you can!
Next hider | Round {2}! {name}, it’s your turn to hide.
Head start | {name} is off! The head start has begun.
Search | The search is on!
Setting off | Off to {town} by {train}.
Entering a town | They’re going into {town}. Is this the one?
Wrong town | Wrong town! {name} isn’t in {town}.
Leaving | Back out on the road.
Question swapped | Swapped! Now it’s: {question}
Question vetoed | Vetoed! No answer for you.
Photo answer | There’s a photo in. Have a good look!
Rhyme answer | It rhymes with one of these: {words}.
Sketch answer | A sketch, straight from the hider.
Curse | A curse! {its name}. {what it does}
Hider short of time | Thirty seconds, {name}! Find a bed!
Found | Found! {name} was hiding at {spot}, in {town}.
Not found | Nobody found {name}! So, where were they?
Not found, the answer | At {spot}, in {town}!`)] },
  { id: 'sayless', title: 'Say Less', code: 'L', note: 'Everything the talkers build, and every guess, is read aloud too.', fixed: list(`
Welcome | Say Less! Describe your secret with the words you are given.
Welcome, tag teams | Say Less! Tag teams describe, everyone else guesses.
Welcome, teams | Say Less, in teams! Both talkers have the same secret. Get your own team to say it first.
Answer, first one wins | {name} got it! {secret}.
Answer | It was {secret}.
Vote | Whose clues helped the most? Vote on your phones.
Hot Seat | The Hot Seat! {name}, everyone has a secret for you. Get as many as you can.
Hot Seat, all solved | All {8}! A perfect Hot Seat.
Hot Seat, some missed | {5} out of {8}. Here is what got away.`) },
  { id: 'mordred', title: 'Minions of Mordred', code: 'M', note: 'What the locals say on the road is at the very end of this file.', fixed: [...list(`
Welcome | Minions of Mordred. Camelot has been robbed! Five treasures are gone, and whoever ends up with three of them rules Britain. King Arthur’s knights are riding out to fetch them back. More than half of those knights are nothing of the kind.
Roles | Your phone says whose side you’re on, and what to call yourself. Keep the first part quiet.`),
  ...ORDER.map((i) => QUESTS[i]).flatMap((q): Row[] => [[`${q.title}, setting off`, `Quest {1}. ${q.from} says: ${q.ask}`], [`${q.title}, won`, q.win], [`${q.title}, lost`, q.lose], [`${q.title}, thanks`, `King Arthur says: ${q.thanks}`]]), ...list(`
Scouts | Send out your scouts. Everybody. {name} leads first, and breaks the tie if there is one.
Scouts, later | Scouts out again. {name} leads.
Scouts back | Your scouts are back. Talk it over, then vote.
Votes in | The votes are in. The party is going by {place}.
A ballot stolen | Well, most of them. A ballot has gone missing, and nobody knows whose.
Safe | {place}, safe and sound.
Trap | It’s a trap! {one of the traps below}
Trap, with one to spare | One more of those and the quest is over.`), ...TRAP_LINES.map((t): Row => ['A trap', t]), ...list(`
A round of drinks | Somebody buys {local} a drink. {another tip}
A peek | Somebody has had a look under {name}’s helmet.
Arthur wins | Camelot stands! {ending} Now, helmets off.
Mordred wins | Camelot falls. {ending} Now, helmets off.`), ...endings()] },
  { id: 'silentwitness', title: 'Silent Witness', code: 'H', fixed: list(`
Welcome | Welcome to Silent Witness. {the crime} Two witnesses saw everything, but they won’t say a word. They’ll draw. One of them is lying.
Roles | Check your phone in secret. Everyone is a suspect, and everyone will draw.
Round | Round {1}. Which detail should the witnesses sketch? Vote in secret.
Sketch | Everybody sketch: the {thief}’s {hair}. No words.
Sketches | Here is what our witnesses saw.
Evidence | Verified evidence. {the clue}
No evidence | The lab found nothing new this round.
Questions | Questioning time. {name}, ask {name} which witness they trust and why. Then the next pair.
Talk | Talk it over. Which witness do you believe?
Trust vote | Public vote: do you trust Witness A or Witness B?
Accusation | Final accusation, in secret. Who is the {thief}? A tie means nobody is arrested.
Votes in | The votes are in.
Last chance | Caught! But the {thief} gets one last chance. Find the true witness, and you still win.
Escaped | The {thief} was {name}, and they got away with it.
Found the witness | {name} was caught, but found the true witness, {name}. The {thief}’s side wins!
Solved | {name} was caught, and the true witness, {name}, stayed hidden. Justice!`) },
  { id: 'zoning', title: 'Zoning Out', code: 'Z', note: 'It has no host of its own, so Rita reads these. Her extras are under Toy Works.', fixed: list(`
Welcome | Welcome to Zoning Out. One at a time, buy a plot and build. Want someone else’s plot? Fight them for it.
Goals | Everyone gets a secret goal. Pick one. Nobody else will know until the very end.
News | Extra, extra! {the news}
Vote | Town Hall vote. {law}, or {law}?
Law | The law passes: {law}. {what it does}
Challenge | {name} challenges {name} for that plot! Secret bids, now!
Challenge, open bids | {name} challenges {name} for that plot! {$200}!
Bid won | {name} gets it for {$300}!
Special building | {name} built the {building}! {what it does}
Upgrade | {name} upgraded to a {building}.
Building | Construction complete. Nobody checked the permits.
Building | New buildings are up. The neighbors have opinions.
Building | The town grows. Mostly sideways.
Payday | Payday! {name} earns the most this round: {$400}.
Payday, lottery | Payday! And {name} wins the lottery: {$500}!
Payday, tax | Payday! And the wealth tax hits {names}.
Goals shown | Secret goals revealed! {2} of you pulled it off, for {$500} each.`) },
];

const out: string[] = [], tally: string[] = [];
const say = (s: string) => out.push(s);
const voices = (s: string) => s.replace(/\[(rita|bob)\] ?/g, (_, w) => `**${w === 'rita' ? 'Rita' : 'Bob'}:** `);
say(`# What the hosts say

Every line has a number, so you can say “change K12 to …” or “cut D40”. The numbers belong to this copy of the list.

- **{Curly brackets}** are filled in during the game.
- **Fixed lines** are always said at that moment. **Extras** are the host’s own flavor: a random one follows a fixed line, if there’s time. The most common moments often pass without one.
- 🧸 = left out of family-friendly rooms. 🌶️ = only in mixed and 18+ rooms. 🔞 = only in 18+ rooms.
- When somebody wins, it’s always “{name} wins!”, or “That’s the game!” if more than three tie.

## Games
`);
const index = out.push('') - 1;
for (const g of GAMES) {
  let n = 0;
  const id = () => `**${g.code}${++n}**`, line = (text: string) => say(`- ${id()} ${voices(text)}`);
  say(`\n---\n\n## ${g.title}\n`);
  if (g.note) say(`${g.note}\n`);
  say('### Fixed lines\n');
  for (const [when, text] of g.fixed) say(`- ${id()} *${when}:* ${voices(text)}`);
  const fixed = n, game = g.id as GameId, duo = CO_HOST[game], main: NarratorId = GAME_HOST[game] ?? 'rita';
  const talk = (x: Exchange, mark = '') => line(`${x.map(([w, t]) => `**${speakerName(w)}:** ${t}`).join(' ')}${mark}`);
  if (g.id !== 'zoning') {
    const h = NARRATORS[main], dark = AFTER_DARK[main];
    const soft = (l: string) => l + (NOT_FAMILY.has(l) ? ' 🧸' : '');
    say(`\n### ${h.name}${h.later ? `, later ${h.later}` : ''}\n\n*The very first hello*\n`);
    line(h.hello);
    say('\n*Hello again*\n');
    for (const l of h.back) line(soft(l));
    for (const l of dark?.back ?? []) line(`${l} 🔞`);
    for (const cue of Object.keys(WHEN) as NarrationCue[]) {
      const lines = [...(h.asides[cue] ?? []).map(soft), ...(BOLD[main]?.[cue] ?? []).map((l) => `${l} 🌶️`), ...(dark?.asides[cue] ?? []).map((l) => `${l} 🔞`)];
      if (!lines.length) continue;
      say(`\n*Extras: ${WHEN[cue]}*\n`);
      lines.forEach(line);
    }
    say('\n*The story: one chapter a game, in order. The first part opens the game, the second follows the winner.*\n');
    STORIES[main].forEach((c, i) => {
      line(`Chapter ${i + 1}: ${c.open ? `“${c.open}” … ` : ''}“${c.close}”`);
      if (dark?.story?.[i + 1]) line(`Chapter ${i + 1}, other ending: “${dark.story[i + 1]}” 🔞`);
    });
  }
  if (duo) {
    say(`\n### ${NARRATORS[duo.who].name}, in the pits\n\nHer story and solo extras are under Toy Works.\n\n*The very first hello*\n`);
    line(duo.hello);
    say('\n*Hello again*\n');
    duo.back.forEach(line);
    say('\n### The two of them together\n');
    for (const [cue, xs] of Object.entries(duo.banter)) for (const x of xs!) talk(x, ` *(${WHEN[cue as NarrationCue]})*`);
    for (const [cue, xs] of Object.entries(duo.dark)) for (const x of xs!) talk(x, ` *(${WHEN[cue as NarrationCue]})* 🔞`);
  }
  if (CAMEOS[game]) {
    say('\n### Guests, in about one game in seven\n');
    for (const [cue, xs] of Object.entries(CAMEOS[game]!)) for (const x of xs!) talk(x, ` *(${WHEN[cue as NarrationCue]})*`);
  }
  tally.push(`- **${g.title}** (${g.code}): ${NARRATORS[main].name}${duo ? ` and ${NARRATORS[duo.who].name}` : ''}, ${fixed} fixed, ${n - fixed} flavor`);
}
say('\n---\n\n## The locals in Minions of Mordred\n\nEach has a line about themselves, some that say a place is safe, some that say it’s a trap, and sometimes a goodbye.\n');
Object.values(FOLK).forEach((l, i) => say(`- **R${i + 1} ${l.name}** *(on the phone: “${l.hi}”)* ${l.lore}\n  - Safe: ${l.clear.join(' / ')}\n  - Trap: ${l.danger.join(' / ')}${l.bye ? `\n  - Goodbye: ${l.bye}` : ''}`));
out[index] = tally.join('\n');
writeFileSync(new URL('../spoken-lines.md', import.meta.url), out.join('\n') + '\n');
console.log(tally.join('\n'), '\nlocals', Object.keys(FOLK).length);
