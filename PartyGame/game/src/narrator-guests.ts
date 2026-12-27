// Who else turns up. Botched has two in the booth, and they share it evenly: what they say is in botched-booth.ts on the server. Elsewhere
// a guest drops in on somebody else's game now and then: most games have none, and then it's one visit. Picking one host for everything
// in Settings sends everybody else home.
// Rita gets about because she's built into things: she is Mr. Diddit's doorbell and Chef Al's fridge. Zion is a real beagle, who
// only speaks dog; Margo takes him along to track the hider, and Inspector Link has him sniff out suspects.
// As with the hosts: they tease the room, never whoever is losing, and they never know anything the players don't.
import type { GameId, NarrationCue, Rating } from '../shared/types';
import { GAME_HOST, NARRATORS, type NarratorId } from './narrators';

export type Speaker = NarratorId | 'zion';
export const speakerName = (id: Speaker) => (id === 'zion' ? 'Zion' : NARRATORS[id].name);
/** One line each, in turn: [who, what]. */
export type Exchange = [Speaker, string][];
type Exchanges = Partial<Record<NarrationCue, Exchange[]>>;

/** The second host of a game: their half of the hello, and what the two of them say to each other. */
export interface CoHost { who: NarratorId; hello: string; back: string[]; banter: Exchanges; dark: Exchanges }
export const CO_HOST: Partial<Record<GameId, CoHost>> = {
  botched: {
    who: 'rita',
    hello: 'And I’m Robo Rita! Bob knows what goes wrong. I know you’ll be wonderful!',
    back: [
      'And Rita, in the pits! I’ve met all the robots, and I’ve cried twice!',
      'Rita’s here too! I brought Bob a cushion. It has hearts on it. He says it’s professional.',
      'It’s me as well! Rita! I told the robots you’re all very gentle!',
      'And Rita! I’ve got a clipboard, Bob! I drew the clipboard!',
    ],
    banter: {
      build: [
        [['rita', 'Say something nice about them, Bob!'], ['bob', 'They’ve got thumbs. That’s all I’ve got.']],
        [['bob', 'I give that one ten seconds.'], ['rita', 'I give it a ten!']],
        [['bob', 'What’s the mood down there, Rita?'], ['rita', 'Hopeful! One of them held my hand! It came off!']],
        [['rita', 'I’ve told every robot it’s beautiful, Bob!'], ['bob', 'And that’s why nobody trusts the pit report.']],
        [['bob', 'Any tips from the pits?'], ['rita', 'Wheels are good! Or legs! Or being loved!']],
        [['bob', 'Rita, are they following the manual?'], ['rita', 'I’m reading it to them! They like the voices!']],
        [['rita', 'Somebody left a screw over, Bob! I’m keeping it!'], ['bob', 'It’ll need that, Rita.'], ['rita', 'I’ve named it, Bob!']],
      ],
      last: [
        [['rita', 'Can’t they all win, Bob?'], ['bob', 'I’ve asked. Twice.']],
        [['rita', 'I packed them each a little oil for the road!'], ['bob', 'Stop it, Rita. I’ll rust.']],
      ],
      win: [
        [['rita', 'Be nice, Bob! They tried!'], ['bob', 'I am being nice. You should see my notes.']],
        [['bob', 'Any comment from the losing robots, Rita?'], ['rita', 'They said they love me!'], ['bob', 'So, no.']],
        [['rita', 'Bob! It won! Can I hug it?'], ['bob', 'Let it cool down first!']],
        [['rita', 'I’m hugging all the others, Bob! One’s still on fire!'], ['bob', 'Now that’s dedication, folks.']],
        [['rita', 'You did the big voice, Bob! I love the big voice!'], ['bob', 'I, uh. Back to the studio. I am the studio.']],
        [['bob', 'How’s the winner, Rita?'], ['rita', 'It said beep! So I said beep! We’re very close now!']],
        [['rita', 'I found a leg! Did anybody lose a leg?'], ['bob', 'Narrow it down, Rita.']],
      ],
    },
    dark: {
      build: [[['rita', 'Tighten those nuts! Oh, I love this job!'], ['bob', 'She means the robots, folks. I hope.']]],
      win: [
        [['rita', 'That one can jump-start me any day!'], ['bob', 'Rita! We’re live!']],
        [['rita', 'It went all night, Bob! What’s your record?'], ['bob', 'Four slices. Next question.']],
      ],
    },
  },
};

export const CAMEOS: Partial<Record<GameId, Exchanges>> = {
  sketchyalibi: {
    talk: [[['rita', 'Hi! It’s Rita! I’m the doorbell!'], ['diddit', 'Do ignore the doorbell. I have tried.']]],
    vote: [[['rita', 'Hello! Rita! Can the doorbell vote?'], ['diddit', 'The doorbell cannot.']]],
    caught: [[['rita', 'It’s Rita! I had it all on camera! Did nobody want to ask the doorbell?'], ['diddit', 'Nobody ever asks the doorbell, Rita.']]],
    escaped: [
      [['rita', 'They waved at my camera! So I waved back, with the porch light!'], ['diddit', 'That would explain the flickering, Rita.']],
      [['rita', 'It’s Rita, on the door! They seemed so nice! I held it open!'], ['diddit', 'We shall be having a word with the doorbell.']],
    ],
  },
  plothand: {
    start: [
      [['rita', 'Hi, chef! It’s Rita! I’m in the fridge! I’m being the fridge!'], ['al', 'That’s my fridge! She’s very supportive!']],
      [['rita', 'It’s Rita, in the fridge! Your vowels are nearly out of date!'], ['al', 'Shh! They’ll want to smell them!']],
    ],
    vote: [
      [['rita', 'I loved every story! I’ve stuck them all on my own door!'], ['al', 'She does that! I can’t find the milk!']],
      [['rita', 'Can I vote for all of them? I’ve got the magnets!'], ['al', 'One each, Rita! You’re a fridge!']],
    ],
  },
  seektopia: {
    search: [
      [['zion', 'Aroooo!'], ['margo', 'That’s Zion! All beagle, and the only one here who knows the way!']],
      [['zion', 'Sniff sniff. Aroooo!'], ['margo', 'Zion’s got a scent! It’s the hider! Or it’s a sausage!']],
      [['zion', 'Sniff. Sniff sniff.'], ['margo', 'Follow the beagle! Zion’s never lost. Only distracted.']],
    ],
    caught: [
      [['zion', 'Woof! Woof!'], ['margo', 'Good boy, Zion! He’s better at this than me, and he stopped twice for snacks!']],
      [['zion', 'Aroooo!'], ['margo', 'Zion would like everybody to know that he did all the work.']],
    ],
    escaped: [
      [['zion', 'Zzz.'], ['margo', 'Zion gave up an hour ago. He found a sunny patch.']],
      [['zion', 'Crunch crunch.'], ['margo', 'Zion was on the trail the whole time! It was a sandwich’s!']],
    ],
  },
  chain: {
    vote: [
      [['zion', 'Sniff sniff.'], ['link', 'That’s Zion. Best nose on the force. He’s also most of the force.']],
      [['zion', 'Sniff. Woof!'], ['link', 'Zion’s been round all the suspects. He says one of them had ham.']],
    ],
    talk: [
      [['zion', 'Aroooo!'], ['link', 'Easy, Zion. That’s not a suspect. That’s a sandwich.']],
      [['zion', 'Woof!'], ['link', 'Zion trusts all of you. He also trusts the pizza man, with his life.']],
    ],
    caught: [[['zion', 'Aroooo!'], ['link', 'Good boy, Zion. That’s one more arrest than me this year.']]],
    win: [[['zion', 'Woof! Woof!'], ['link', 'Somebody give that beagle a badge. Not mine. It’s been chewed.']]],
    lose: [[['zion', 'Crunch crunch.'], ['link', 'Zion found the evidence. Then he ate it.']]],
  },
};
/** How many games in a hundred get a visit. Decided as the game opens, so its length doesn't matter. */
export const CAMEO_CHANCE = 0.15;

/** Two robots talking, or nothing. */
export const banterFor = (c: CoHost, cue: NarrationCue, rating: Rating): Exchange[] => [...(c.banter[cue] ?? []), ...(rating === 'adult' ? c.dark[cue] ?? [] : [])];
export const hostsOf = (game: GameId): NarratorId[] => [GAME_HOST[game] ?? 'rita', ...(CO_HOST[game] ? [CO_HOST[game]!.who] : [])];
