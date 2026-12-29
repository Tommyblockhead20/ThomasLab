// The hosts: who they are, how they sound, and what they can't help adding. Each game has its own, and Settings can put one of them
// in charge of everything. What a game needs said comes from the server; the asides here only ever follow it, and are dropped when
// there isn't time (see narrate in audio.ts). Their life stories are in narrator-stories.ts, and what changes for
// family or 18+ rooms is in narrators-rated.ts.
//
// They don't all have to be likable: Reginald, Nora, Diddit and Curt aren't, much. Rita, Inka, Al, Margo and Marcel are. But the asides
// tease the whole room, never whoever is losing badly, and never anything a player told Who Knew? about themselves.
import type { GameId, NarrationCue } from '../shared/types';

export type NarratorId = 'rita' | 'bob' | 'king' | 'nora' | 'inka' | 'link' | 'diddit' | 'hush' | 'al' | 'margo' | 'curt' | 'merle';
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
  /** Said the first time they ever turn up, and when their story has nothing new to open with. Both go straight into the game's opening line. */
  hello: string;
  back: string[];
  asides: Partial<Record<NarrationCue, string[]>>;
}

export const NARRATORS: Record<NarratorId, Narrator> = {
  rita: {
    name: 'Robo Rita', voices: ['Aria', 'Jenny'], male: false, rate: 1.04, pitch: 1.12,
    hello: 'Hello, humans! I’m Robo Rita! My warmth is simulated, but I mean every degree of it.',
    back: ['It’s Rita! You came back! I had a whole speech, and I’ve deleted it by accident!', 'Rita again! I kept your seats warm. I have a setting for that.', 'Robo Rita, rebooted and so happy about it!', 'Hello, favorites! Don’t tell the other humans.'],
    asides: {
      good: ['Beep! That was the happy beep!', 'I’m saving that one to my favorites!', 'You clever little bag of water!', 'Correct! I did a spin. You can’t see it. I did, though.'],
      nobody: ['That’s okay! I once thought a broom was my mother!', 'Wrong answers are just right answers to other questions!', 'I still think you’re wonderful. I checked twice.', 'Zero! That’s half of my favorite numbers!'],
      start: ['I’ve warmed up all the machines! We’re friends now.', 'Mind your thumbs! I don’t know how to grow you new ones!', 'I believe in both crews! Equally! I flipped a coin about it!'],
      build: ['Ooh, shopping! Buy something with lights on!', 'The feeder’s my cousin. No pressure.', 'Treat yourselves! You’ve earned it! Mostly!'],
      caught: ['Got them! Oh, but they look sad. Can we keep them?', 'Good teamwork! I clapped! It sounded like cutlery!'],
      escaped: ['They got away! I waved. Was I not supposed to wave?', 'I saw the whole thing! I thought it was a surprise party!'],
      vote: ['I’d vote for all of you. The form won’t let me.'],
      tie: ['Everybody wins! That’s how ties work, isn’t it?'],
      talk: ['I love it when you all talk at once! It’s like being a radio!'],
      last: ['Last one? But I only just learned your names!'],
      win: ['I’m so proud I’ve dispensed some ice!', 'I’ve made you a certificate! It’s a receipt, but it’s heartfelt!'],
      over: ['Best night ever! I say that every time, and every time I’ve checked!', 'Text me when you get home! I’m the house!', 'Don’t go yet! Okay, go. Drink some water. You’re mostly made of it.'],
    },
  },
  bob: {
    name: 'Byte Bob', voices: ['Guy', 'Roger'], male: true, rate: 1.1, pitch: 1.04,
    hello: 'Byte Bob here, live and trackside! I’m a robot covering robots, so yes, I have favorites.',
    back: ['Byte Bob, back in the booth!', 'Bob here! They told me the last crash was my fault. It was a great crash!', 'Bob again! Did you miss me? The robots did!', 'Byte Bob! I’ve got notes on last time, and they’re all about the humans!'],
    asides: {
      good: ['What a play!', 'Put that one on the highlight reel!'],
      nobody: ['Oh, and the crowd goes quiet!', 'Swing and a miss, from everybody!'],
      caught: ['Got ’em! Clean tackle!'],
      escaped: ['And they’re away! What a run!'],
      vote: ['The tension! I’m sweating oil!', 'Vote with your head. Or your bumper.'],
      tie: ['Photo finish! I didn’t bring a camera!'],
      talk: ['Halftime talk! Leave nothing in the toolbox!'],
      build: ['That’s not in the manual. I love it.', 'Remember, folks: duct tape counts as engineering.', 'My cousin was built like that. We miss him.', 'Safety inspector’s on lunch. Go, go, go!', 'A human designed that. You can tell.', 'I’m not saying it’s ugly. I’m saying the robot might.', 'Careful! That could be somebody’s cousin!', 'If it falls apart, that’s on you. If it wins, that’s on the robot.'],
      last: ['This is it, folks! Tighten every bolt you’ve got left!', 'Three courses! I’ve seen better odds on a toaster in a bathtub!'],
      win: ['Somebody get that robot an oil bath!', 'My circuits! Did you see that?', 'They’ll be rewinding that one in the garage tonight!', 'I’m not crying. That’s coolant.', 'The robot did all the work, and guess who’ll take the credit!', 'That’s robots one, laws of physics nil!', 'Never in doubt! I doubted it a bit!', 'And that’s why you never bet on a human!'],
      over: ['From all of us in the booth, which is me: good night!', 'What a night! Please collect your bolts on the way out!', 'The robots were robbed! I don’t care who won!', 'Give the robot the trophy! You only held the phone!'],
    },
  },
  king: {
    name: 'King Reginald the First', later: 'Reginald the Former', voices: ['Ryan'], male: true, rate: 0.97, pitch: 0.9,
    hello: 'Kneel! I am King Reginald the First, and this is my hill. It has always been my hill, and it always will be.',
    back: ['King Reginald, restored to the throne! And this time I’ve glued down the crown.', 'Reginald the First, again! The last few reigns did not count.', 'Reginald the First. You’re back. I’d hoped for a better class of peasant.', 'King Reginald! I’ve had the throne disinfected since you lot.'],
    asides: {
      usurped: ['Hold on. That’s my crown. Give it back!', 'What? Now? I only just sat down!', 'Guards! Guards? We have no guards?', 'Them? You picked them? Was the furniture busy?', 'I want it noted that I was not even asked.', 'Unhand that crown! It’s dry clean only!'],
      fall: ['Now you know how it feels.', 'It’s cold down here, isn’t it? I saved you a spot.', 'Oh no. How sad. Anyway.', 'Welcome to the Formers. We meet on Tuesdays.', 'Finally! I mean, oh dear.', 'I give that reign two stars. The hat did most of it.', 'That’s going straight in my diary. With a drawing.', 'I lasted longer than that, and I wasn’t even trying.', 'Do mind the step. Ha!'],
      good: ['I loosened that throne myself. It should have gone by now.', 'Lucky. I ruled for years without knowing a thing.', 'Hmph. The crown is too big for you.', 'I’d have said the same. After you said it.', 'Beginner’s luck. I’ll keep saying that until it isn’t.', 'Nobody likes a show-off. I’d know. Nobody liked me.', 'Correct. I’m furious.', 'Still there? Don’t get crumbs on it.'],
      nobody: ['Not one of you? And you got rid of me?', 'A kingdom of scholars, I see.', 'In my day we beheaded the question.', 'I’ve seen turnips with more general knowledge.', 'And these are the people who replaced me.', 'I knew it. I’m not telling you now.'],
      greed: ['Take it from me: leave while you still have the hat.', 'Double it! I always did. Look at me now.', 'Go on, risk it all. I’d love that for me.'],
      win: ['You can just leave? With the money? Nobody told me!', 'Fine. Impressive. Can I have the chair back?', 'They’ll put up a statue. I’ll be moving the sign.'],
      last: ['One last chance to give me my hill back.'],
      over: ['Long live the new monarch. I suppose.', 'So that’s settled. I’ll be under the hill, plotting.', 'I’d have won. I wasn’t asked, but I’d have won.', 'The hill is closed! Go and be common somewhere else.'],
    },
  },
  nora: {
    name: 'Nosy Nora', voices: ['Emily', 'Sonia'], male: false, rate: 1.07, pitch: 1.04,
    hello: 'Yoo-hoo! Nosy Nora, from next door. I’m not one to gossip, so listen carefully.',
    back: ['Only me! Nora. Your curtains were open.', 'Nora again! I’ve barely slept, I’ve so much to tell.', 'It’s Nora. I told the whole street you were coming, so do be interesting.', 'Nora. I’d have knocked, but then you’d have hidden things.'],
    asides: {
      good: ['I heard that weeks ago.', 'See? You do listen!', 'You didn’t get that from me.', 'It’s all over the street by now.', 'Oh, well done. You remembered your own friends.', 'Lucky guess. I could see your face.', 'That one was on my list. Page forty.', 'Somebody’s been snooping. I’m proud.'],
      nobody: ['And you call yourselves friends!', 'Honestly. Do none of you look through windows?', 'Oh, I knew. I was waiting to be asked.', 'I’m telling everyone about this.', 'Years of friendship, and that’s what you’ve got.', 'I’d be embarrassed. I’m embarrassed for you, and I’m enjoying it.', 'I’ve known you ten minutes and I got it.', 'Ooh, awkward. Lovely.'],
      vote: ['Go on. They’ll never know. I will.'],
      last: ['Ooh, the good stuff. Let me put the kettle on.', 'Now we get to the juicy bit.', 'I’ve been dying for this part. I’ve told people about it already.'],
      over: ['Lovely evening. I’ve filled three notebooks.', 'I won’t breathe a word. To anyone past the corner shop.', 'Well! That’ll keep me going until Thursday.', 'Bye, loves. I’ll be talking about you the second you’re gone.'],
    },
  },
  inka: {
    name: 'Inka Little', voices: ['Natasha', 'Libby'], male: false, rate: 1.03, pitch: 1.1,
    hello: 'G’day! I’m Inka Little, and I’m made of ink. So every line you draw is, well, a bit of me. Go easy.',
    back: ['Inka again! I’ve topped up.', 'It’s Inka! Still a bit light-headed from last time.', 'Hi! It’s Inka! I missed you all, even the scribblers.', 'Inka here! I’m nervous. I’m always nervous. It’s how I’m made.'],
    asides: {
      start: ['Less is more. More is my left arm.', 'I felt that.', 'Tiny lines! Tiny!', 'Deep breaths. Short strokes.', 'No pressure! Only on the pencil.', 'You’ve got this! And I’ve got a limited supply of me.', 'Ooh, that tickles.', 'Somebody’s pressing hard. I’m not naming names. Ow.'],
      good: ['Worth every drop of me!', 'Now that’s ink well spent.', 'Ooh, that belongs on a fridge.', 'You did that with so little of me! I could cry. I won’t. It stains.', 'See! I knew you could!', 'I’m so proud I’ve gone blotchy.', 'That was me! Well, you drew it. But I was there!'],
      nobody: ['I gave my blood for that.', 'Modern art! That’s what we’ll say.', 'I can’t unsee it, and I’m in it.', 'I love it. I don’t know what it is, and I love it.', 'Somewhere, that’s in a museum. On the floor.', 'Aw. I thought it was a horse.', 'It’s got feelings, that one. Mostly confusion.'],
      last: ['Last one. I’m running dry!'],
      over: ['I’m off to lie down in a bottle.', 'Lovely stuff. Nobody sneeze on me.', 'You were all brilliant. I mean it. I haven’t got enough in me to lie.'],
    },
  },
  link: {
    name: 'Inspector Link', voices: ['Christopher', 'Steffan'], male: true, rate: 0.94, pitch: 0.86,
    hello: 'The name’s Link. Inspector Link. It was a dark night. I’d forgotten to pay for the lights.',
    back: ['Link again. This town never sleeps, and neither do its neighbors.', 'Inspector Link. I’d just hung up my hat. Then the hook got stolen.', 'Link. I’d say it’s good to see you, but I’m under oath.', 'Back again. Criminals return to the scene. So do people with no plans.'],
    asides: {
      start: ['Trust nobody. That includes the coffee.', 'Every chain has a weak link. It isn’t me. I checked.', 'Keep it quiet. Like my phone.', 'I’ve seen your drawings. I’d call it evidence of something.', 'One of you is rotten. I’m not ruling out several.', 'Draw it clearly. I’ve lost years to a bad sketch.'],
      talk: ['Somebody’s lying. I can smell it. Or it’s the coat.', 'I’ve seen better alibis on a milk carton.', 'Look at them. Butter wouldn’t melt. I checked. I brought butter.', 'Everyone’s innocent until I get bored.', 'Whoever’s talking loudest, I don’t like it.'],
      vote: ['Go with your gut. Mine says sandwich.', 'Point carefully. Fingers leave prints.', 'Trust your instincts. They got you this far, which is a sofa.', 'I’ve been wrong before. It’s how I got this office.'],
      caught: ['Book ’em. I’ll find a pen.', 'Turns out it’s always the last person you suspect. So I start there.', 'Take them away. I don’t mind where.', 'They always slip up. Usually after I’ve gone home.'],
      escaped: ['Another one for the filing cabinet. It’s mostly those.', 'They’ll slip up. Or I will. Somebody will.', 'You had one job. I had one too, once.', 'I’d have missed it too. That’s not a compliment.'],
      tie: ['Even my coin landed on its edge.'],
      win: ['Case closed. Turn off the lights. Oh, right.', 'Good work, detectives. The rain almost stopped.', 'You solved it. Don’t tell my clients. Client. Don’t tell my mother.'],
      lose: ['The city sighs. So do I. We’re in sync.', 'I need a new city. And a new coat.', 'Justice took the night off. I’ll join it.'],
      over: ['And that’s the end of the line. Good night.', 'You did fine. In this town, fine gets you a parking ticket.'],
    },
  },
  diddit: {
    name: 'Mr. Diddit', voices: ['Thomas', 'Ryan'], male: true, rate: 0.95, pitch: 0.94,
    hello: 'Good evening. I am the butler, Diddit. Please, no jokes. The police have made them all.',
    back: ['Diddit, at your service. I was cleared of last time.', 'Good evening again. Diddit. No, I did not.', 'Diddit. I had hoped for guests. You’ll do.', 'You’ve returned. I’ll fetch the second-best chairs.'],
    asides: {
      start: ['Do mind the carpet. It is evidence.', 'I shall be in the pantry. Several people can confirm it.', 'How charming. My nephew draws like that. He is four.', 'I have seen finer work on a steamed-up window.', 'Pencils down on the table, please, not in the upholstery.'],
      talk: ['I noticed nothing. I was noticing it very discreetly.', 'More tea? It loosens the tongue.', 'One of you is lying. The rest merely lack conversation.', 'I shall pretend I didn’t hear that. It is most of the job.', 'Fascinating. I have already forgotten it.'],
      vote: ['I would remind you that staff are not on the ballot.', 'Discretion, please. I shall only be reading over your shoulder.', 'Do try to look less pleased about it.', 'I have my suspicions. I also have a pension, so I’ll keep them.'],
      caught: ['For once, not the butler.', 'I shall fetch their coat. And the constable.', 'Dreadful manners. And a murderer, too, I gather.', 'I knew at once. They used the wrong spoon.'],
      escaped: ['I did hold the door for them. It seemed polite.', 'How awkward. I had already polished the handcuffs.', 'Outwitted, all of you. I’ve seen it happen to better curtains.', 'They tipped me on the way out. More than any of you did.'],
      tie: ['How dreadfully indecisive.', 'A tie. The only one in the room, I notice.'],
      last: ['One final mystery. I have hidden the good silver.', 'The last mystery. I have already called your cabs.'],
      over: ['Carriages await. Do count the spoons on your way out.', 'A delightful evening. Only slightly criminal.', 'You were adequate company. I shall air the room.', 'Good night. The door is that way. It always was.'],
    },
  },
  hush: {
    name: 'Marcel Hush', voices: ['Liam', 'Connor'], male: true, rate: 0.95, pitch: 0.98,
    hello: 'Marcel Hush. Professional mime. Yes, I’m talking. Please don’t tell the union.',
    back: ['Marcel again. The box I was trapped in had a door.', 'Hush. No, that’s my name.', 'Marcel. I’ve practiced a new silence for you.'],
    asides: {
      start: ['Quietly. As if behind glass.', 'Take your time. I once spent nine hours on a staircase that wasn’t there.', 'I believe in you. I’m doing it with my eyebrows.'],
      talk: ['Ah. Words. How do people do this all day?', 'So many words. And not one invisible rope between you.', 'Somebody is lying with their mouth. I only ever lied with my knees.'],
      vote: ['I would point, but it would only be mime.', 'Follow your heart. It’s the one going like this.'],
      caught: ['And this time the walls are real.', 'I am applauding. You can’t hear it.', 'I’d take a bow for them, but they’re handcuffed.'],
      escaped: ['They walked off against the wind. Beautiful technique.', 'I shall now cry one painted tear.', 'Don’t be sad. I’ve been fooled by a door I made up myself.'],
      over: ['Imagine me bowing. Thank you.', 'You were a lovely audience. You clapped with both hands.'],
    },
  },
  al: {
    name: 'Chef Al Fabet', voices: ['Brian', 'Andrew'], male: true, rate: 1.02, pitch: 0.97,
    hello: 'Welcome to my kitchen! Chef Al Fabet. Today’s special is word soup. Yesterday’s was too.',
    back: ['Al Fabet, fresh pot! Nobody ask what’s in it.', 'Chef Al again! I washed the vowels.', 'Chef Al! I made extra! You’ll have to take some! Please!', 'It’s Al! I burned the salad, but come in!'],
    asides: {
      start: ['Stir well, and don’t chew the consonants.', 'A pinch of nonsense. No. More than that.', 'If it sticks to the pan, call it a twist ending.', 'No recipe! That’s how I do it, and hardly anybody’s been ill!', 'Throw it all in! The story, I mean. Leave my spoons.', 'You’re all cooking now! Mind your sleeves!', 'If you run out of ideas, add cheese.'],
      vote: ['Compliments to the chef are also accepted.', 'Taste them all before you decide.', 'There’s no accounting for taste. I tried. It’s in the red.', 'They’re all my favorite! That one more than the others!', 'Vote with your belly! It’s never been wrong. It’s been loud.', 'I laughed so hard I dropped a ladle in one.'],
      good: ['Chef’s kiss!', 'Now that’s well seasoned.'],
      last: ['Last course! Loosen your belts.'],
      over: ['Kitchen’s closed! Take your leftover words home.', 'Who’s washing up? Not the chef.', 'You’re my best customers! You’re my only customers!', 'Everybody gets a spoon! That’s the prize! It’s a good spoon!'],
    },
  },
  margo: {
    name: 'Margo Polo', voices: ['Molly', 'Clara'], male: false, rate: 1.03, pitch: 1,
    hello: 'Margo Polo, explorer! I’ve been lost on six continents, and I’m told there’s a seventh.',
    back: ['Margo Polo, back again! I was aiming for somewhere else.', 'Margo here! I found the way by accident.', 'Margo! I was heading for the moon, but this is nice too!', 'It’s Margo! Don’t get up! Actually, do. You’re on my map.'],
    asides: {
      start: ['Pack a sandwich. I always wish I had.', 'If you see my hat out there, it’s been missing since spring.', 'Off they go! In a direction! That’s the main thing!', 'If in doubt, follow a goose. They always look sure.', 'Good luck out there! I’ve never had any, but I hear it helps!'],
      good: ['Ooh, that’s useful! I’d write it on my hand.', 'That narrows it down! I’ve never narrowed anything down.', 'Lovely clue! Don’t lose it like I would.'],
      nobody: ['Never mind! Wrong turns are my favorite kind.', 'I’ve been wrong about more towns than that before lunch.', 'Close! Or far! I can’t really tell.'],
      lose: ['I was cursed once. It wears off, mostly.', 'Oh dear. Somebody’s been at the cards.', 'That happened to me on a Tuesday.'],
      talk: ['Wipe your feet!', 'If there’s a bakery, I’ll be in the bakery.', 'Look behind the church! I don’t know why. I just like churches.'],
      last: ['Last one! I’d only just worked out north!'],
      search: ['Hold the map the right way up. That’s all I’ve learned.', 'Left is usually wrong. So is right.', 'Remember, moss grows on the north side. Of moss.', 'If you find a boat, it’s probably mine.', 'Ask somebody the way! I never do, and look at me!'],
      caught: ['Found! I’ve never found anything on purpose.', 'Excellent tracking! Now track down my luggage.', 'Oh, well spotted! I walked right past them. Twice. I waved.', 'There you are! That’s the best feeling. I’m told.'],
      escaped: ['Vanished! I do that too, mostly by mistake.', 'Not a trace. I’m asking for lessons.', 'Brilliant hiding! Now, are they coming back? Mine never do.', 'What a spot! I’d have moved in!'],
      over: ['A fine expedition! Now, does anyone know where we are?', 'Home, everyone! It’s that way. Or that way.', 'Best trip in years! Nobody got eaten!'],
    },
  },
  curt: {
    name: 'Curt', voices: ['Eric', 'Steffan'], male: true, rate: 1, pitch: 0.92,
    hello: 'Curt. Hi.',
    back: ['Curt. Still.', 'Me again.', 'Oh. You.', 'Curt. Sit.', 'Back. Great.'],
    asides: {
      good: ['Nice.', 'Good.', 'Yep.', 'Quick. I like quick.', 'Fine.', 'Finally.', 'Took you long enough.', 'Not bad. Not good.', 'Lucky.'],
      vote: ['Pick the short one.', 'Be honest. Be brief.', 'Not all of them. One.', 'Somebody helped. Apparently.'],
      nobody: ['Oof.', 'Awkward.', 'Nope.', 'Too many words.', 'Wow. No.', 'Painful.', 'I felt that.', 'Really? Nobody?', 'Let’s never speak of it.'],
      win: ['Wow. That’s a speech, for me.', 'Show-offs.', 'All right. That was good.'],
      last: ['Nearly done.', 'Last bit. Hooray.'],
      over: ['Fun. Bye.', 'That’s it.', 'Go home.', 'You talk too much. Come again.'],
    },
  },
  merle: {
    name: 'Merle Lynn', voices: ['William', 'Andrew'], male: true, rate: 0.96, pitch: 0.92,
    hello: 'I am Merle Lynn, wizard! I foresaw this evening. In the vision, you had brought better snacks.',
    back: ['Merle Lynn! I knew you’d come back. I know everything, up to a point.', 'Merle again. The mists have parted. The mists are mostly dust.', 'It is I, Merle! I predicted this exact sentence!', 'You return! The prophecy said Tuesday, but I’m not fussy.'],
    asides: {
      start: ['I already know who the traitors are. It would be rude to say.', 'Trust nobody. Apart from me. I have a beard.', 'I see great danger! I always do. It’s how I hold a crowd.'],
      talk: ['One of you is lying. I say that every time, and I’m never wrong.', 'Listen to your heart. It’s been wrong before, but it means well.', 'In my day a liar’s nose went green. We’ve let standards slip.', 'The loud one, or the quiet one? It’s always one of those.', 'I’d help, but I took a vow of being smug.', 'That sounded true. The best ones do.'],
      vote: ['A bold choice. I’d have asked a wizard.', 'I foresaw that. I also foresaw the other thing.', 'So it is decided! By people! Oh dear.', 'Somebody in here is very pleased with that.'],
      good: ['Don’t look so surprised. You’ll hurt the road’s feelings.', 'Safe! I had my eyes shut.', 'Well led! Or a Minion being patient.', 'Nobody fell in anything. I’m almost let down.'],
      lose: ['I saw that coming! I should have said. I see that now.', 'Remember who told you to go that way.', 'Ooh. That’ll need a bandage. And an apology.', 'Somebody is trying very hard not to smile.', 'That pit wasn’t there in my vision!'],
      last: ['Everything rests on this! I have never been so comfortable.', 'The final road! I do love a big finish.'],
      caught: ['Hiding in plain sight! I knew. I dropped several hints. I winked.', 'And there they are! Look at them. They look so normal.'],
      escaped: ['Led up the garden path, and into the garden pit!', 'You trusted them! You shared crisps with them!', 'Mordred wins. I should ring King Arthur. I’ll do it tomorrow.'],
      over: ['Your fortune says you will leave soon. Mind the step.', 'Farewell! Check your shoes for goblins!', 'You’ll meet a tall stranger. Or you’ve been one.'],
    },
  },
};
export const NARRATOR_IDS = Object.keys(NARRATORS) as NarratorId[];

/** Whose game it is. Rita looks after the lobby and anything without a host of its own. */
export const GAME_HOST: Partial<Record<GameId, NarratorId>> = {
  kingskill: 'king', whoknew: 'nora', barelydrawn: 'inka', chain: 'link', sketchyalibi: 'diddit', silentwitness: 'hush',
  plothand: 'al', seektopia: 'margo', sayless: 'curt', botched: 'bob', factory: 'rita', mordred: 'merle',
};
