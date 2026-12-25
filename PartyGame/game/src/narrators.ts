// The hosts: who they are, how they sound, and what they can't help adding. Each game has its own, and Settings can put one of them
// in charge of everything. What a game needs said comes from the server; the asides here only ever follow it, and are dropped when
// there isn't time (see narrate in audio.ts).
import type { GameId, NarrationCue } from '../shared/types';

export type NarratorId = 'rita' | 'bob' | 'king' | 'nora' | 'inka' | 'link' | 'diddit' | 'hush' | 'al' | 'margo' | 'curt';
export interface Narrator {
  name: string;
  /** What they go by once their game has begun, if that changes. */
  later?: string;
  /** Natural voices that suit them, best first (Edge's names). Without any, a voice of the right kind is used as it comes. */
  voices: string[];
  male: boolean;
  /** Only natural voices are bent; the old Windows ones go buzzy. */
  rate: number;
  pitch: number;
  /** Said the first time they turn up, and on later visits. Both go straight into the game's opening line. */
  hello: string;
  back: string[];
  asides: Partial<Record<NarrationCue, string[]>>;
}

export const NARRATORS: Record<NarratorId, Narrator> = {
  rita: {
    name: 'Robo Rita', voices: ['Aria', 'Jenny'], male: false, rate: 1.04, pitch: 1.12,
    hello: 'Hello, humans! I’m Robo Rita. My warmth is simulated, but it is very good.',
    back: ['Robo Rita, rebooted.', 'Rita again! I kept your data warm.'],
    asides: {
      good: ['Correct. I am ninety percent proud.', 'Beep. That was the happy beep.', 'Adequate, for something made of water.'],
      nobody: ['I knew. I always know.', 'I have deleted that from my memory. You’re welcome.', 'Zero. My favorite number. And yet.'],
      caught: ['Scanning for remorse. None found.', 'I had a sensor on them the whole time.'],
      escaped: ['I saw everything. Nobody asked the robot.', 'You trusted your instincts. Consider upgrading them.'],
      vote: ['Please do not vote for the robot.', 'I would calculate the answer, but it’s your party.'],
      tie: ['Division by zero feelings.'],
      talk: ['I’ll be recording this for training purposes.'],
      last: ['Final round. Battery at four percent.'],
      win: ['Printing you a certificate. I have no printer.', 'Applause dot W A V.'],
      over: ['Good game, humans. Powering down. Not really. I never sleep.', 'Please rate your robot five stars.'],
    },
  },
  bob: {
    name: 'Byte Bob', voices: ['Guy', 'Roger'], male: true, rate: 1.1, pitch: 1.04,
    hello: 'Byte Bob here, live and trackside! I’m a robot covering robots, so yes, I have favorites.',
    back: ['Byte Bob, back in the booth!', 'Bob here! They told me the last crash was my fault. It was a great crash!'],
    asides: {
      good: ['What a play!', 'Put that one on the highlight reel!'],
      nobody: ['Oh, and the crowd goes quiet!', 'Swing and a miss, from everybody!'],
      caught: ['Got ’em! Clean tackle!'],
      escaped: ['And they’re away! What a run!'],
      vote: ['The tension! I’m sweating oil!', 'Vote with your head. Or your bumper.'],
      tie: ['Photo finish! I didn’t bring a camera!'],
      talk: ['Halftime talk! Leave nothing in the toolbox!'],
      build: ['That’s not in the manual. I love it.', 'Remember, folks: duct tape counts as engineering.', 'My cousin was built like that. We miss him.', 'Safety inspector’s on lunch. Go, go, go!'],
      last: ['This is it, folks! Tighten every bolt you’ve got left!'],
      win: ['Somebody get that robot an oil bath!', 'My circuits! Did you see that?', 'They’ll be rewinding that one in the garage tonight!', 'I’m not crying. That’s coolant.'],
      over: ['From all of us in the booth, which is me: good night!', 'What a night! Please collect your bolts on the way out!'],
    },
  },
  king: {
    name: 'King Reginald the First', later: 'Reginald the Former', voices: ['Ryan'], male: true, rate: 0.97, pitch: 0.9,
    hello: 'Kneel! I am King Reginald the First, and this is my hill. It has always been my hill, and it always will be.',
    back: ['King Reginald, restored to the throne! And this time I’ve glued down the crown.', 'Reginald the First, again! The last few reigns did not count.'],
    asides: {
      usurped: ['Hold on. That’s my crown. Give it back!', 'What? Now? I only just sat down!', 'Guards! Guards? We have no guards?'],
      fall: ['Now you know how it feels.', 'It’s cold down here, isn’t it? I saved you a spot.', 'Oh no. How sad. Anyway.', 'Welcome to the Formers. We meet on Tuesdays.'],
      good: ['I loosened that throne myself. It should have gone by now.', 'Lucky. I ruled for years without knowing a thing.', 'Hmph. The crown is too big for you.', 'I’d have said the same. After you said it.'],
      nobody: ['Not one of you? And you got rid of me?', 'A kingdom of scholars, I see.', 'In my day we beheaded the question.'],
      greed: ['Take it from me: leave while you still have the hat.', 'Double it! I always did. Look at me now.'],
      win: ['You can just leave? With the money? Nobody told me!', 'Fine. Impressive. Can I have the chair back?'],
      last: ['One last chance to give me my hill back.'],
      over: ['Long live the new monarch. I suppose.', 'So that’s settled. I’ll be under the hill, plotting.'],
    },
  },
  nora: {
    name: 'Nosy Nora', voices: ['Emily', 'Sonia'], male: false, rate: 1.07, pitch: 1.04,
    hello: 'Yoo-hoo! Nosy Nora, from next door. I’m not one to gossip, so listen carefully.',
    back: ['Only me! Nora. Your curtains were open.', 'Nora again! I’ve barely slept, I’ve so much to tell.'],
    asides: {
      good: ['I heard that weeks ago.', 'See? You do listen!', 'You didn’t get that from me.', 'It’s all over the street by now.'],
      nobody: ['And you call yourselves friends!', 'Honestly. Do none of you look through windows?', 'Oh, I knew. I was waiting to be asked.', 'I’m telling everyone about this.'],
      vote: ['Go on. They’ll never know. I will.'],
      last: ['Ooh, the good stuff. Let me put the kettle on.', 'Now we get to the juicy bit.'],
      over: ['Lovely evening. I’ve filled three notebooks.', 'I won’t breathe a word. To anyone past the corner shop.'],
    },
  },
  inka: {
    name: 'Inka Little', voices: ['Natasha', 'Libby'], male: false, rate: 1.03, pitch: 1.1,
    hello: 'G’day! I’m Inka Little, and I’m made of ink. So every line you draw is, well, a bit of me. Go easy.',
    back: ['Inka again! I’ve topped up.', 'It’s Inka! Still a bit light-headed from last time.'],
    asides: {
      start: ['Less is more. More is my left arm.', 'I felt that.', 'Tiny lines! Tiny!', 'Deep breaths. Short strokes.'],
      good: ['Worth every drop of me!', 'Now that’s ink well spent.', 'Ooh, that belongs on a fridge.'],
      nobody: ['I gave my blood for that.', 'Modern art! That’s what we’ll say.', 'I can’t unsee it, and I’m in it.'],
      last: ['Last one. I’m running dry!'],
      over: ['I’m off to lie down in a bottle.', 'Lovely stuff. Nobody sneeze on me.'],
    },
  },
  link: {
    name: 'Inspector Link', voices: ['Christopher', 'Steffan'], male: true, rate: 0.94, pitch: 0.86,
    hello: 'The name’s Link. Inspector Link. It was a dark night. I’d forgotten to pay for the lights.',
    back: ['Link again. This town never sleeps, and neither do its neighbors.', 'Inspector Link. I’d just hung up my hat. Then the hook got stolen.'],
    asides: {
      start: ['Trust nobody. That includes the coffee.', 'Every chain has a weak link. It isn’t me. I checked.', 'Keep it quiet. Like my phone.'],
      talk: ['Somebody’s lying. I can smell it. Or it’s the coat.', 'I’ve seen better alibis on a milk carton.'],
      vote: ['Go with your gut. Mine says sandwich.', 'Point carefully. Fingers leave prints.'],
      caught: ['Book ’em. I’ll find a pen.', 'Turns out it’s always the last person you suspect. So I start there.'],
      escaped: ['Another one for the filing cabinet. It’s mostly those.', 'They’ll slip up. Or I will. Somebody will.'],
      tie: ['Even my coin landed on its edge.'],
      win: ['Case closed. Turn off the lights. Oh, right.', 'Good work, detectives. The rain almost stopped.'],
      lose: ['The city sighs. So do I. We’re in sync.', 'I need a new city. And a new coat.'],
      over: ['And that’s the end of the line. Good night.'],
    },
  },
  diddit: {
    name: 'Mr. Diddit', voices: ['Thomas', 'Ryan'], male: true, rate: 0.95, pitch: 0.94,
    hello: 'Good evening. I am the butler, Diddit. Please, no jokes. The police have made them all.',
    back: ['Diddit, at your service. I was cleared of last time.', 'Good evening again. Diddit. No, I did not.'],
    asides: {
      start: ['Do mind the carpet. It is evidence.', 'I shall be in the pantry. Several people can confirm it.'],
      talk: ['I noticed nothing. I was noticing it very discreetly.', 'More tea? It loosens the tongue.'],
      vote: ['I would remind you that staff are not on the ballot.', 'Discretion, please. I shall only be reading over your shoulder.'],
      caught: ['For once, not the butler.', 'I shall fetch their coat. And the constable.'],
      escaped: ['I did hold the door for them. It seemed polite.', 'How awkward. I had already polished the handcuffs.'],
      tie: ['How dreadfully indecisive.'],
      last: ['One final mystery. I have hidden the good silver.'],
      over: ['Carriages await. Do count the spoons on your way out.', 'A delightful evening. Only slightly criminal.'],
    },
  },
  hush: {
    name: 'Marcel Hush', voices: ['Liam', 'Connor'], male: true, rate: 0.95, pitch: 0.98,
    hello: 'Marcel Hush. Professional mime. Yes, I’m talking. Please don’t tell the union.',
    back: ['Marcel again. The box I was trapped in had a door.', 'Hush. No, that’s my name.'],
    asides: {
      start: ['Quietly. As if behind glass.'],
      talk: ['Ah. Words. How do people do this all day?'],
      vote: ['I would point, but it would only be mime.'],
      caught: ['And this time the walls are real.', 'I am applauding. You can’t hear it.'],
      escaped: ['They walked off against the wind. Beautiful technique.', 'I shall now cry one painted tear.'],
      over: ['Imagine me bowing. Thank you.'],
    },
  },
  al: {
    name: 'Chef Al Fabet', voices: ['Brian', 'Andrew'], male: true, rate: 1.02, pitch: 0.97,
    hello: 'Welcome to my kitchen! Chef Al Fabet. Today’s special is word soup. Yesterday’s was too.',
    back: ['Al Fabet, fresh pot! Nobody ask what’s in it.', 'Chef Al again! I washed the vowels.'],
    asides: {
      start: ['Stir well, and don’t chew the consonants.', 'A pinch of nonsense. No. More than that.', 'If it sticks to the pan, call it a twist ending.'],
      vote: ['Compliments to the chef are also accepted.', 'Taste them all before you decide.', 'There’s no accounting for taste. I tried. It’s in the red.'],
      good: ['Chef’s kiss!', 'Now that’s well seasoned.'],
      last: ['Last course! Loosen your belts.'],
      over: ['Kitchen’s closed! Take your leftover words home.', 'Who’s washing up? Not the chef.'],
    },
  },
  margo: {
    name: 'Margo Polo', voices: ['Molly', 'Clara'], male: false, rate: 1.03, pitch: 1,
    hello: 'Margo Polo, explorer! I’ve been lost on six continents, and I’m told there’s a seventh.',
    back: ['Margo Polo, back again! I was aiming for somewhere else.', 'Margo here! I found the way by accident.'],
    asides: {
      start: ['Pack a sandwich. I always wish I had.', 'If you see my hat out there, it’s been missing since spring.'],
      search: ['Hold the map the right way up. That’s all I’ve learned.', 'Left is usually wrong. So is right.'],
      caught: ['Found! I’ve never found anything on purpose.', 'Excellent tracking! Now track down my luggage.'],
      escaped: ['Vanished! I do that too, mostly by mistake.', 'Not a trace. I’m asking for lessons.'],
      over: ['A fine expedition! Now, does anyone know where we are?', 'Home, everyone! It’s that way. Or that way.'],
    },
  },
  curt: {
    name: 'Curt', voices: ['Eric', 'Steffan'], male: true, rate: 1, pitch: 0.92,
    hello: 'Curt. Hi.',
    back: ['Curt. Still.', 'Me again.'],
    asides: {
      good: ['Nice.', 'Good.', 'Yep.', 'Quick. I like quick.'],
      nobody: ['Oof.', 'Awkward.', 'Nope.', 'Too many words.'],
      win: ['Wow. That’s a speech, for me.'],
      last: ['Nearly done.'],
      over: ['Fun. Bye.', 'That’s it.'],
    },
  },
};
export const NARRATOR_IDS = Object.keys(NARRATORS) as NarratorId[];

/** Whose game it is. Rita looks after the lobby and anything without a host of its own. */
export const GAME_HOST: Partial<Record<GameId, NarratorId>> = {
  kingskill: 'king', whoknew: 'nora', barelydrawn: 'inka', chain: 'link', sketchyalibi: 'diddit', silentwitness: 'hush',
  plothand: 'al', seektopia: 'margo', sayless: 'curt', botched: 'bob', factory: 'rita',
};
