// What Botched's two hosts say. [rita] and [bob] say who has the next part (see narrate in audio.ts, which also gives it all to one
// voice when somebody picked a single host). They split everything down the middle: Rita tells you what to do and that you'll be
// wonderful at it, Bob tells you what happens if you don't, and whose fault that will be. She has the winners, he has the wreckage.
// Bob blames whoever built the robot for that one crash. He never goes on about who is losing the whole game.
import type { EventId } from '../../shared/botched-rules';
import type { Rng } from '../../shared/rng';

/** Each course: what works, from Rita, and how it goes wrong, from Bob. */
const COURSE: Record<EventId, [string, string]> = {
  drag: ['200 m, flat out! Be fast, be light, and grip off the line!', 'Heavy robots, enjoy the view of everybody else’s back wheels.'],
  battle: ['Everybody in one arena, and the last robot running wins!', 'If yours is light and has no armor, it’s about to be several robots.'],
  tug: ['Three rounds of pulling, one on one! Power and grip, everybody!', 'No grip? Then you’ve built a sled, and somebody’s about to take it for a ride.'],
  sumo: ['Shove everybody out of the ring! Weight and grip are your friends!', 'And the ring shrinks. Light ones, it was nice knowing you.'],
  obstacle: ['Rubble, logs and a ramp! Ride high, on good suspension!', 'Then a second lap of the rubble, for anything that’s still attached.'],
  jump: ['Hit the ramp fast, fly far, and land on your wheels!', 'The flying’s easy. It’s the wheels part you’ll get wrong.'],
  hill: ['Up we go! Grip, power and balance will get you there!', 'It gets steeper the whole way. If you roll back down, don’t blame the hill.'],
  water: ['Off the dock, and across 70 m of pond! Floats on, everybody!', 'No floats? Then it’s a submarine, and you’ve only got yourself to thank.'],
  ice: ['120 m of lovely sheet ice! With grip and balance, you’ll glide!', 'Boost on this and you’ll spin. You’ve been told. By me. Just now.'],
  mud: ['80 m of deep mud! Big wheels ride right over it!', 'Little wheels stay in it.'],
  splash: ['Up the kicker, through the air, into the pond, and paddle home!', 'Too weak, and you won’t even make the ramp. That’s not the ramp’s fault.'],
  river: ['Water, a muddy island, more water, then dry land! Float, paddle and claw!', 'That’s three ways to get it wrong, and some of you have picked all three.'],
  pass: ['Climb to the top of the pass, then race over a long frozen lake!', 'You need grip to get up and balance to get across. Forget one, and it’s a long slide home.'],
  icesumo: ['Sumo, but slippery! Grip and balance count as much as weight!', 'And the ring’s shrinking. Somebody’s leaving early, and they built it that way.'],
  moat: ['A battle on a platform with no walls! If you float, you can climb back out!', 'If you don’t, you can’t. I’d have thought about that sooner.'],
  mudbrawl: ['A battle in knee-deep mud! Big hits win, and so do the right wheels!', 'Nobody’s fast in there, so nobody can run away from their own design.'],
  relay: ['Teams of two, top paired with bottom! Mud and a log, then a ramp, then ice!', 'It’s one shared time. So today you can let somebody else down as well.'],
  maze: ['Conveyor belts everywhere! Grip beats speed!', 'The side belts knock over anything light and wobbly. I can see a few from here.'],
  magnet: ['Two giant magnets! Good grip will pull you through!', 'They grab steel. So all that armor you were so proud of? Good luck.'],
  lava: ['Slide over the ice, then cross the lava! Fans, force fields and treads stay cool!', 'Rubber tires and boosters don’t. If you smell burning, that was your idea.'],
  rumble: ['Side by side, into one lane, and weapons are on! Hammer your way through!', 'All of you, one lane. Do the math, because your robot didn’t.'],
  manual: ['You get to drive! Tap jump for the logs, and duck for the bars!', 'So no excuses this time. Every log you hit is you.'],
  potato: ['Just don’t be last when the potato goes off! There’s a bit of everything out there!', 'Hills, water, ice, lava. Whatever your robot’s bad at, it’s in there.'],
  marathon: ['300 m, nice and long! Whoever’s battery lasts goes furthest!', 'Run flat halfway and you can sit there and think about why.'],
};
export const course = (id: EventId, name: string, heat = '') => `[rita] ${name}${heat}! ${COURSE[id][0]} [bob] ${COURSE[id][1]}`;

/** While everybody builds their first robot. */
export const rules = (r: Rng, heats?: string) => [
  r.pick([
    '[rita] Build your robot from the parts you’re dealt! There are no wrong answers! [bob] There are lots of wrong answers. It can tip over, sink or run flat, and all three are on you.',
    '[rita] Pick your parts, and make something you’re proud of! I already am! [bob] Pick badly and we’ll all watch it fall over. I’ll be describing it, slowly.',
    '[rita] The pits are open! Put on whatever makes your robot happy! [bob] Your robot would be happy with wheels that match. Skip that, and don’t come crying to me.',
  ]),
  r.pick([
    '[rita] Then you all vote for a course! Pick one your robot will love! [bob] Because if you end up in a pond with no floats, I’ll be naming names.',
    '[rita] Then it’s a vote on where to race! Choose the one that suits you! [bob] You’d better argue for it, too. Lose the vote, and that’s your robot on somebody else’s course.',
  ]),
  heats ? `[bob] ${heats}` : '',
].filter(Boolean).join(' ');

export const negotiate = (r: Rng, options?: string) => options
  ? r.pick([
    `[rita] The robots are ready, and they’re beautiful! It could be ${options}! [bob] Negotiate! Which one suits your robot? Say nothing, and it’ll be the one that doesn’t.`,
    `[rita] They’re all built! I could cry! It could be ${options}! [bob] So negotiate! Talk everybody into the wrong one, and that’s your fault.`,
  ])
  : r.pick([
    '[rita] Negotiate! Tell everybody which event your robot would love! [bob] Or stay quiet, and find out which one it hates.',
    '[bob] Negotiate! And if you lose the vote, that’s not bad luck. That’s bad arguing. [rita] You’re all very persuasive!',
    '[rita] Which event suits your robot? Speak up for it! It can’t! [bob] Negotiate. Badly, if last time’s anything to go by.',
  ]);

export const tinker = (r: Rng, round: number, options: string) => `[rita] Competition ${round}! It could be ${options}! Take off what you like, and add or upgrade one part! [bob] ${r.pick([
  'You’ve seen what it does now. If it does it again, that’s not bad luck.',
  'Change something. Some of you should change everything.',
  'If it fell over last time and you leave it alone, I’m telling everyone.',
  'Leave the broken bit on, and I’ll know. I’ve got a list.',
])}`;

export const crownVote = '[rita] It’s the Triple Crown! Vote for two of these six courses, and the top three all run! [bob] One after another. So whatever you build has to survive every one of them.';
export const crownLast = (order: string) => `[rita] It’s ${order}! You get one last change, so make it a good one! [bob] Then it’s straight through all three. Get it wrong once, and you’ll get it wrong three times.`;

export const heatTwo = (name: string) => `[bob] Heat two of the ${name}. You all saw what went wrong in heat one. [rita] And what went right! Go on, you lovely things!`;
export const final = (name: string, who: string) => `[rita] It’s the ${name} final! ${who}! You’re all wonderful! [bob] One of you’s wonderful. The rest are about to be highlights.`;
export const through = (r: Rng, who: string) => `[rita] Through to the final: ${who}! [bob] ${r.pick(['Everybody else, have a think.', 'The rest of you built that. Remember that.', 'Everybody else can start sweeping.'])}`;
export const remote = (name: string, who: string, many: boolean, arena: boolean) => `[rita] ${name}! ${who} ${many ? 'have' : 'has'} a remote control! Grab your phone${arena ? ' and drive' : ', and hold go to drive'}! [bob] So if it crashes, we’ll know exactly who did it.`;

/** Rita has the winners, and anything that went well. Bob has whatever went wrong, or, if nothing did, whoever simply wasn't good enough. */
export const result = (r: Rng, won: string, nice: string, failed: string[]) => `[rita] ${won} ${nice || r.pick(['I’m so proud!', 'I knew it! I knew it about all of them!', 'What a lovely robot!', 'Everybody clap! Use both hands!'])} [bob] ${failed.length
  ? `${failed.length > 1 && failed[0].length + failed[1].length < 75 ? `${failed[0]} ${failed[1]}` : failed[0]} ${r.pick(['That’s not bad luck. That’s a design.', 'I blame the builder.', 'The robot did its best. Somebody didn’t.', 'And somebody called that finished.', 'We’ll be showing that one again.'])}`
  : r.pick(['Nothing broke. The rest of you just weren’t good enough.', 'As for the others: no crashes, no fires, no excuses.', 'Everybody else ran perfectly well, and lost anyway. That’s worse.'])}`;
export const allTied = (name: string) => `[rita] Everybody tied in the ${name}! It’s like a group hug! [bob] It’s like nobody turned up.`;
/** Things a robot did that are nothing to be ashamed of. */
export const WENT_WELL = /cleared every|out-pulled|free tow|climbed back out|got rid of the potato|hammered the robot|got in the way of a hit/;
