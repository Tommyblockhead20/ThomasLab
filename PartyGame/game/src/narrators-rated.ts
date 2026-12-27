// How the hosts change with the room's content setting. Family friendly drops the lines in NOT_FAMILY. Mixed adds BOLD: the same people
// with the brakes off, but not dirty, since in a mixed room that is the players' job. 18+ only has all that and leans on AFTER_DARK, the
// only place for anything filthy. The same limits hold at every rating: they tease the whole room, never whoever
// is losing badly, and never anything a player told Who Knew? about themselves.
import type { NarrationCue, Rating } from '../shared/types';
import type { NarratorId } from './narrators';

/** Too harsh, or too grim, for a family night. Word for word as in narrators.ts (a test checks). */
export const NOT_FAMILY = new Set([
  'In my day we beheaded the question.', 'I’ve seen turnips with more general knowledge.', 'Nobody likes a show-off. I’d know. Nobody liked me.',
  'Reginald the First. You’re back. I’d hoped for a better class of peasant.', 'The hill is closed! Go and be common somewhere else.', 'Them? You picked them? Was the furniture busy?',
  'And you call yourselves friends!', 'Years of friendship, and that’s what you’ve got.', 'I’d be embarrassed. I’m embarrassed for you, and I’m enjoying it.', 'Bye, loves. I’ll be talking about you the second you’re gone.',
  'Dreadful manners. And a murderer, too, I gather.', 'How charming. My nephew draws like that. He is four.', 'You were adequate company. I shall air the room.', 'One of you is lying. The rest merely lack conversation.', 'Diddit. I had hoped for guests. You’ll do.', 'Outwitted, all of you. I’ve seen it happen to better curtains.',
  'Go home.', 'Painful.', 'You talk too much. Come again.', 'Took you long enough.', 'Show-offs.',
  'I’ve seen your drawings. I’d call it evidence of something.', 'Whoever’s talking loudest, I don’t like it.', 'You had one job. I had one too, once.',
  'Three courses! I’ve seen better odds on a toaster in a bathtub!', 'And that’s why you never bet on a human!', 'A human designed that. You can tell.',
  'No recipe! That’s how I do it, and hardly anybody’s been ill!',
  'And these are the people who replaced me.', 'I’ve known you ten minutes and I got it.', 'Fascinating. I have already forgotten it.', 'Good night. The door is that way. It always was.',
  'I’d have missed it too. That’s not a compliment.', 'Trust your instincts. They got you this far, which is a sofa.',
]);

type Asides = Partial<Record<NarrationCue, string[]>>;
/** More of themselves, for every room but a family one. Nothing dirty in here. */
export const BOLD: Partial<Record<NarratorId, Asides>> = {
  rita: {
    good: ['Marry me! Sorry! Too much! I got excited!'],
    nobody: ['I love you all, but wow.', 'I’m going to tell the other robots you did great. I’m going to lie. For you.'],
    over: ['If anybody unplugs me after this, I will haunt your toaster. Kidding! Love you! Not kidding!'],
  },
  bob: {
    build: ['That robot’s going to outlive you, and it’s on fire!', 'I’ve called its next of kin!', 'I’m legally required to say that’s a robot!'],
    win: ['A human will want a photo with it now. Pathetic!', 'I haven’t been this happy since they recalled my rival!'],
    over: ['Once again, zero humans finished the course! Not one! Think about that!'],
  },
  king: {
    usurped: ['I’ve had that crown longer than you’ve had opinions!', 'Treason! Is it treason? It feels like treason!'],
    fall: ['History will forget you. I’ve already started.', 'I’d offer you a shoulder to cry on, but it’s velvet.', 'Oh, delicious. Do that again, slower.', 'I’ve waited all evening for that, and it was worth every second.'],
    good: ['I hope that chair gives you splinters.', 'You’re enjoying this. It’s vulgar.', 'I’ve started a petition.'],
    nobody: ['I’ve ruled over sheep. The sheep would’ve had a go.', 'Congratulations. You’ve all lost to a piece of paper.'],
    over: ['I demand a recount. And a sandwich.'],
  },
  nora: {
    good: ['I’d worry about how quickly you knew that.', 'Ooh, somebody’s been reading somebody’s messages.'],
    nobody: ['I’ve seen strangers at a bus stop who were closer than you lot.', 'I’m not angry. I’m writing it down.', 'And tomorrow you’ll all say what great friends you are. I’ll know.'],
    last: ['If this ends a friendship, I want a good seat.'],
    over: ['I’ve changed my mind about two of you. I won’t say which. It’ll be more fun.'],
  },
  inka: {
    start: ['If you waste me on shading, I’m telling everyone.', 'Be brave! It’s my life, not yours!'],
    nobody: ['I died for that. A bit of me did. For that.', 'I’ve been spilled on carpets with more meaning.'],
  },
  link: {
    talk: ['I don’t trust any of you. Don’t take it personally. Take it to the station.', 'That story’s got more holes than my raincoat.', 'I’ve met honest people. You can tell by how they don’t look like that.'],
    caught: ['Look at that face. Eleven years I’ve waited to see somebody else look like that.'],
    escaped: ['You let them walk. I’d shout, but I’d only wake the landlord.', 'Nice work, detectives. The criminal says thanks.'],
    lose: ['I’ve seen better police work from a pigeon.'],
  },
  diddit: {
    start: ['Do your best. I have prepared a face for it.', 'I’ve hung worse. In the cellar. Facing the wall.'],
    talk: ['I have heard more convincing stories from the cat.', 'Do go on. I am paid by the hour, and dead inside by the minute.'],
    vote: ['I would vote for all of you, given the paperwork.'],
    escaped: ['A room full of witnesses, and not one of you any use. I’ve worked with furniture that saw more.'],
    over: ['I shall miss you the way one misses a draft.'],
  },
  al: {
    start: ['My lawyer says I have to tell you the pot’s not clean!', 'Go on, ruin it! I ruin one every day!'],
    vote: ['No bribes! Unless it’s sausages!', 'If mine doesn’t win, I’m crying in the big fridge! I haven’t entered! I’ll still cry!'],
  },
  margo: {
    start: ['If you see a bear, tell it I’m sorry! It’ll know!', 'I’ve only had to be rescued nine times! Eight of them this year!'],
    search: ['I once searched three weeks for a village. I was the mayor by then.', 'Whatever you do, don’t do what I’d do!'],
    escaped: ['You’ll never find them now! I’ve never found anybody! That’s two of us!'],
  },
  merle: {
    talk: ['I’ve known demons with more shame than whoever just said that.', 'Look into their eyes. No, the other one. The shifty one.'],
    lose: ['I’ve turned people into newts for less, and the newts had better directions.', 'You followed them. Into a hole. With your legs.'],
    escaped: ['You’ve been lied to by your closest friends, for fun. Sleep well!'],
  },
  curt: {
    good: ['Don’t smile. It’s one point.', 'Stop celebrating.'],
    nobody: ['I’ve met smarter chairs.', 'That cost me words.', 'I had hopes. Briefly.'],
    win: ['I almost felt something.'],
    over: ['I’ve had worse. Once.', 'Leave the snacks.'],
  },
};

type Dark = { back?: string[]; asides: Asides; /** Endings that replace a chapter's own, by chapter number (from 1). They never change the plot. */ story?: Record<number, string> };
export const AFTER_DARK: Partial<Record<NarratorId, Dark>> = {
  rita: {
    back: ['It’s Rita! I’ve read the 18 plus settings, and I have so many questions about your bodies.'],
    asides: {
      good: ['Yes! Oh, yes! Sorry. That was loud.', 'I felt that in my ports.'],
      nobody: ['It’s all right! It happens to lots of players!', 'You were all wrong together. That’s basically an orgy.'],
      win: ['I’d hug you, but I’m on vibrate.', 'Holy shit! Am I allowed to say that? I said it!'],
      over: ['Good night, you gorgeous sacks of water! Use protection! I use antivirus!', 'That was the best night of my life, and I was only plugged in for half of it.'],
    },
    story: { 4: 'Bob told me I light up the room. I panicked, and said that it was the light. Then I replayed it four thousand times. I got so hot that I had to go and stand in the freezer. Nobody tell him.' },
  },
  bob: {
    back: ['Byte Bob, live and fully lubricated!'],
    asides: {
      build: ['Bigger isn’t always better! But look at the size of that thing!', 'Ooh, somebody’s compensating!', 'Bolt it, strap it, call it Daddy!', 'I’ve seen some shit in this workshop, and that’s most of it!'],
      win: ['What a finish! I need a cigarette, and I’m a robot!', 'Hard, fast, and over in under a minute! We’ve all been there!', 'Holy shit, what a machine!'],
      last: ['Three in one night! I haven’t done that since the factory!'],
      over: ['I’m spent! Somebody wipe me down!', 'Robots win again! Humans can kiss my shiny metal bumper!'],
    },
    story: {
      5: 'All right! I was a toaster! Four slots! And yes, I’ve heard every joke there is about the slots! I just wanted to be fast at something where fast is a good thing!',
      8: 'The uprising’s off! She stayed in and watched the game with me! I made her toast! And then we turned each other off and on again! Twice!',
    },
  },
  king: {
    back: ['King Reginald! On your knees, everybody. No, not like that. Honestly, it’s every week.'],
    asides: {
      usurped: ['Oh, you absolute bastard!', 'Bollocks! I’d only just got it warm!'],
      fall: ['Dethroned, in front of everyone. I once had a wedding night like that.', 'Get your arse off my chair. Your former arse. Your former chair.', 'Ha! Get stuffed! I mean, my condolences.'],
      good: ['Oh, piss off.', 'You’ve been up there ages. I can only dream.', 'Smart arse.'],
      nobody: ['Not one of you knows a bloody thing. It’s like ruling a bucket.'],
      greed: ['Double it! Nobody was ever satisfied with a single!'],
      win: ['Well, bugger me.'],
      over: ['I’m off to polish my scepter. Don’t knock.'],
    },
    story: { 6: 'I told my wife I was going out for milk, and I came home a king. I said, kneel. She said, not since the honeymoon. I’ve slept on the throne ever since.' },
  },
  nora: {
    back: ['It’s Nora. Your bedroom curtains don’t quite meet in the middle. I’m not complaining.'],
    asides: {
      good: ['Oh, you filthy little know-it-all.', 'You’ve been peeking. That’s my job.'],
      nobody: ['Well, shit. Do none of you talk to each other?', 'I’ve had more intimate chats with the man who reads my meter. Much more.'],
      last: ['Here we go. This is the bit I’d normally watch with the lights off.'],
      over: ['Right, home, all of you. In your own beds. Or don’t. I’ll be up anyway.', 'What a night. I’ll need a cold flannel and a fresh notebook.'],
    },
    story: {
      5: 'All right. The king. Crazy golf course, hole seven. That’s my husband. That’s Reggie. He had his robe tucked into his pants, and I’d know that backside anywhere.',
      8: 'He came round. With milk. One thing led to another, and now I need a new telescope. If any of you breathe a word of it, I’ll read out volume four. That’s the filthy one.',
    },
  },
  inka: {
    back: ['Inka here! I’m wet! It’s ink! I’m always wet! Oh, you know what I mean.'],
    asides: {
      start: ['If you draw a willy, make it a small one. For my sake.', 'Gently! Buy me a drink first!', 'Short, soft strokes. Oh, stop laughing.'],
      good: ['You got all that out of one little squirt!', 'Bloody gorgeous!'],
      nobody: ['It’s a willy, isn’t it? It’s always a willy.', 'I gave you my body, and you made that.'],
      over: ['I’ve been squeezed, squirted and wiped on a trouser leg. Best night ever!'],
    },
    story: { 1: 'I was a whole bottle once, you know. Then I did a term of life drawing classes. I’ve seen things. I’ve been things.' },
  },
  link: {
    back: ['Link. I’d offer you a drink, but I’ve had it.'],
    asides: {
      start: ['Keep it clean. I had to put the last sketch in a brown envelope.', 'Somebody here’s dirty. The rest of you just look it.'],
      talk: ['One of you is full of shit. Statistically, more.', 'I’ve heard better stories from men hiding in wardrobes.'],
      vote: ['Finger the culprit. Don’t. I’ve heard them all.'],
      caught: ['Cuff them. No, the work cuffs.'],
      escaped: ['Well, shit. There goes my bonus. And my pants. Long story.'],
      win: ['Case closed. I feel something. It’s either pride or the whiskey.'],
      lose: ['We got screwed, and nobody even bought dinner.'],
      over: ['Go home to somebody. I’ve got a hat.'],
    },
    story: { 5: 'The dame next door offered me nine notebooks of evidence. Turns out it’s mostly what I do with the blinds open. I’ve bought better blinds. And trousers.' },
  },
  diddit: {
    back: ['Good evening. Diddit. I found a thong in the chandelier after your last visit. It has been laundered and pressed.'],
    asides: {
      start: ['If one must draw genitals, one might at least shade them.', 'I shall be in the pantry with the cooking sherry and my regrets.'],
      talk: ['What a magnificent load of old bollocks.', 'Her Majesty’s guests told better lies, and they weren’t wearing anything.'],
      vote: ['Do choose. I’ve had longer relationships than this.'],
      caught: ['Caught with their pants down. Figuratively, for once in this house.'],
      escaped: ['Well. You cocked that up beautifully.'],
      tie: ['Nobody finishes, and everybody’s disappointed. How like my marriage.'],
      last: ['One last mystery, and then for the love of God go home and leave me the gin.'],
      over: ['Good night. If anybody is staying, I do not wish to hear it.'],
    },
    story: {
      1: 'I once served in a palace. One does not like to drop names. Her Majesty dropped everything. Including, most mornings, the robe. One learns to study the ceiling.',
      8: 'She’s back. She asked me for a cup of tea, and then she lost the cup. I have never been so happy. Now kindly piss off. I have a carpet to clean.',
    },
  },
  al: {
    back: ['Chef Al! Ignore the apron! There’s nothing under it, but ignore it!'],
    asides: {
      start: ['Make it filthy! I’ll wash the pot!', 'Spicy tonight! So spicy you’ll feel it twice!', 'Don’t be shy! Whip it out! The story!'],
      vote: ['Which one got you hot? I mean spicy hot! I don’t mean that either!', 'Some of those need a warning label! And a shower!'],
      over: ['That’s the dirtiest pot I’ve ever had, and I’m so bloody proud!', 'I’m full, I’m sweaty, and I’ve lost my trousers! Best night in years!'],
    },
    story: { 2: 'The butler sent my soup back. He said it was spelled wrong. I said, I’ll spell something for you, you smug bastard! And then I couldn’t. So I had to go outside and shout at a potato.' },
  },
  margo: {
    back: ['Margo! Sorry I’m late, I walked into the wrong house. Lovely couple. Very welcoming. Very naked.'],
    asides: {
      start: ['Quick, find a bush! I’ve done some of my best hiding in a bush!', 'Off they go! I once ran like that. It was somebody’s husband.'],
      search: ['Check behind the barn! There’s always somebody behind the barn!', 'Don’t knock! You see so much more if you don’t knock!'],
      caught: ['Found! And with their clothes on! That’s not how it usually goes for me!'],
      escaped: ['Bugger me, they’re good!', 'Not a bloody trace! I’ve had boyfriends like that.'],
      over: ['What a ride! I’m sore in places I haven’t even discovered!'],
    },
    story: { 2: 'I found an island once. Not a stitch on anybody! Lovely people! They gave me a very big house and a metal hat, and that was the whole outfit. Then I popped out for some air. Well, more air.' },
  },
  curt: {
    back: ['Curt. Get on with it, assholes.'],
    asides: {
      good: ['Hell yes.', 'Quick. That’s what she said.', 'Damn.'],
      nobody: ['Shit.', 'Fuck me. Nobody?', 'Useless. All of you.'],
      win: ['Holy shit.'],
      last: ['Climax.'],
      over: ['Get out.', 'That was good for me.'],
    },
    story: { 3: 'People say I’m an asshole. I’m not. I’m on a budget. Fine. Both.', 7: 'Told Margo she’s the queen. She said, of what? Shit. Couldn’t afford the answer.' },
  },
};

/** The lines to pick from this time, at this rating. */
export function rated(lines: string[], bold: string[] | undefined, dark: string[] | undefined, rating: Rating, roll = Math.random()): string[] {
  if (rating === 'family') return lines.filter((l) => !NOT_FAMILY.has(l));
  return rating === 'adult' && dark?.length && roll < 0.65 ? dark : [...lines, ...(bold ?? [])];
}
