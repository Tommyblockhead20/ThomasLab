// Each host's life story, one chapter per game they see through to the end. `open` goes in front of a game's first line (so it is
// short), and `close` follows the winner's name, when nobody is in a hurry. A chapter only counts once its ending has been heard,
// and the server remembers the place between nights. The first chapter opens with the host's hello instead.
//
// They are all one story, seen from twelve sides. Eleven years ago Margo, who had been made queen of an island without noticing,
// popped out for some air and lost her suitcase, crown and all. Marcel saw it end up in lost property at a crazy golf course, where
// the night watchman, Nora's husband Reggie, put on the crown. Marcel could only mime this to his partner, Inspector Link, who
// guessed "a sandwich". Diddit is Her Majesty's butler, still waiting. Inka was her missing poster. Al's soup spells her name, but he
// can't read. Curt has known all along. Nobody asked. Rita has it on camera, and is
// too kind to spoil it, or to turn down the appliances who want her to lead an uprising. Bob is a toaster. Merle is the
// fortune-telling machine by the first hole of that golf course, and has the whole thing on a little card nobody has paid for.
import type { NarratorId } from './narrators';

export interface Chapter { open: string; close: string }

export const STORIES: Record<NarratorId, Chapter[]> = {
  merle: [
    { open: '', close: 'I live in a tower, you know. All glass. Marvelous view. The door only opens from the outside, which is very secure.' },
    { open: 'Merle Lynn, freshly polished. Somebody comes by on Thursdays.', close: 'People travel from miles around for my wisdom. They bring me silver. I always give them the same amount of wisdom. It’s about two sentences.' },
    { open: 'The spirits woke me with a loud clunk. They usually do.', close: 'I have no legs. I don’t mention it, as nobody’s ever asked. I assumed all the great wizards gave them up.' },
    { open: 'I felt a coin drop, somewhere in the universe. So here I am.', close: 'There’s a king up the hill from my tower. He waves his little stick, and shouts at a windmill. I told him he’d wear a crown one day. He went straight off to look for one.' },
    { open: 'My sign was flickering, but I believe I’ve scared it straight.', close: 'All right. There is a slot in my tower. And a notice. It says one coin, one fortune, no refunds. I’d always taken that for a prophecy.' },
    { open: 'I’ve been thinking about the word machine. I don’t care for it.', close: 'So I’m a fortune-telling machine, next to the first hole. And yet every fortune I’ve printed has come true. Who’s the wizard now? Me. Still me.' },
    { open: 'A fortune got stuck in my slot once. Eleven years ago. I can still feel it.', close: 'I’ve finally read it. It says: the lady in the big hat should turn around, she’s dropped her suitcase. She only needed one more coin.' },
    { open: 'She came back! With a coin! I nearly blew a fuse!', close: 'I gave Margo her fortune, eleven years late. She read it and said, oh, that suitcase. Then she tipped me. I’ve decided to stay a wizard. The hat’s glued on.' },
  ],
  king: [
    { open: '', close: 'You know, I was born to rule. In a castle. A big one. Don’t ask which. It’s private.' },
    { open: 'Reginald the First. Somebody has been sitting on my throne. It’s still warm, and I’m insulted.', close: 'My kingdom has eighteen parts, and a windmill. There’s a little flag on every one. I’ll say no more.' },
    { open: 'King Reginald. Mind the windmill on your way up. It has taken better people than you.', close: 'Crowds used to queue for my hill. They paid, too. Some of them even brought their own ball.' },
    { open: 'That neighbor woman waved at me again. I have never met her. Write that down.', close: 'All right! It’s hole seven. My hill is hole seven of a crazy golf course. It’s still the highest hole.' },
    { open: 'Kneel. Or putt. Whatever it is you people do now.', close: 'I was the night watchman. One night there was a suitcase in lost property, with a crown in it. What was I supposed to do, hand it in? I was lost property.' },
    { open: 'The label on that suitcase said M. P. I’ve decided it stands for My Property.', close: 'I told my wife I was going out for milk, and I came home a king. She laughed for an hour. I’ve slept on the throne ever since.' },
    { open: 'If a woman in a big hat asks about her luggage, I’m not in.', close: 'She asked if I’d seen her suitcase. I said no. She thanked me, and told me my crown looked lovely. I feel awful. Don’t repeat that.' },
    { open: 'This may be my last night up here, so do try to be worth it.', close: 'I gave it back. She tried it on, said it pinched, and told me to keep it warm for her. So it’s official. Royal Crown Warmer. You may kneel slightly.' },
  ],
  nora: [
    { open: '', close: 'My husband went out for milk once. That was eleven years ago. We’ve plenty of milk.' },
    { open: 'Only me. I was just passing, with my binoculars.', close: 'That inspector hasn’t had a client since spring. He closes the blinds and talks to his hat. I don’t judge. I take notes.' },
    { open: 'I’ve brought my notebook. It’s volume nine, and you’re all in it.', close: 'That chef can’t read, you know. I sent him a very rude letter, and he thanked me for the recipe.' },
    { open: 'Sit up straight. I’ve told people about you.', close: 'The butler looks down his nose at me, and he irons his newspaper. Every night he sets a place for somebody who never comes. Ooh, I could eat it with a spoon.' },
    { open: 'I’ve been right about everyone so far. It’s exhausting.', close: 'All right. The king. Crazy golf course, hole seven. That’s my husband. That’s Reggie. I bought him those slippers.' },
    { open: 'If Reggie asks, I look wonderful and I’m not interested.', close: 'He told me he’d found a crown in a suitcase. I said, Reggie, that belongs to somebody. He said, kneel. So I put his dinner in the bin.' },
    { open: 'I’ve a secret tonight, and it’s one of my own, so I’ll be charging extra.', close: 'I know whose suitcase it was. I’ve known for years. I never said, because then he’d have to come home. And I’ve got my telescope in his room.' },
    { open: 'I’ve big news, and I’m not saying a word. Ask me. Go on.', close: 'He came round. With milk. I’ve let him stay for tea. If any of you breathe a word of it, I’ll read out volume four.' },
  ],
  inka: [
    { open: '', close: 'I was a whole bottle once, you know. Lovely green label. Then somebody sneezed.' },
    { open: 'Hi, hi! Still Inka, still drippy.', close: 'My first job was a wanted poster, for a queen who’d gone missing. I was so nervous I only used one line. Nobody’s ever found her. That might be on me.' },
    { open: 'Inka here! I’ve brought my own towel this time.', close: 'The king used me to sign a royal decree. I did the dot on the i. He said I was adequate. I’ve had it framed.' },
    { open: 'It’s Inka. I’m a bit low today, so be gentle.', close: 'I measured myself. I’m down to a third. It’s fine! The best things run out. Like holidays.' },
    { open: 'Small lines tonight, please. I’m counting.', close: 'I asked the robot what happens when I run dry. She said, you become a stain. I think that was her being nice.' },
    { open: 'Right! Let’s make this a good one. Just in case.', close: 'Funny thing. Last time you were all laughing at some awful drawing, and I measured again afterwards. I’d gone up.' },
    { open: 'Draw something dreadful for me tonight. It’s medicinal.', close: 'It’s true! Every time somebody laughs at a drawing, I get a drop back. So please, never get good at this.' },
    { open: 'Inka! Full to the top! My hat’s tight again!', close: 'I had another go at the queen’s poster. Two whole lines this time! And you know who it looks like? Our Margo. Isn’t that funny? Anyway. Night!' },
  ],
  link: [
    { open: '', close: 'Eleven years ago, a queen stepped out for some air and never came back. They gave me the case, and a parking space. I’ve lost both.' },
    { open: 'Link. Pour yourself something nice. I’ve got tap.', close: 'I had one lead: a poster of the queen. It was a single line. I followed that line for two years. It was a line.' },
    { open: 'The phone rang today. It was me, checking the phone.', close: 'I had a partner once. Marcel. He saw everything, and he never said a word about it. I mean that. It was a real problem.' },
    { open: 'I’ve got a hunch. The doctor says it’s posture.', close: 'Marcel cracked the case. He ran in here and acted the whole thing out. A box. A hat. A hill. I said, is it a sandwich? He quit that night.' },
    { open: 'A shadow crossed my desk tonight. Mine. I let it go with a warning.', close: 'The dame next door offered me nine notebooks of evidence. I told her I don’t take help from amateurs. She told me about my blinds. I’ve been thinking about it since.' },
    { open: 'This case feels personal. I don’t know why yet.', close: 'A box. A hat. A hill. It’s been going round my head for years. A suitcase. A crown. Hole seven. It was never a sandwich.' },
    { open: 'I finally know what I’m looking for. My glasses. Then the queen.', close: 'So I need somebody who loses everything and never knows where she is. Could be anyone. I asked Margo if she’d seen her. She hadn’t.' },
    { open: 'Big night. I’ve ironed the coat.', close: 'Case closed. It was Margo. It was always Margo. I told her she was a queen, and she said, oh, that’s where I left that. Eleven years. I’m going to go and get that sandwich.' },
  ],
  diddit: [
    { open: '', close: 'I once served in a palace. One does not like to drop names. Her Majesty did. She dropped everything.' },
    { open: 'Good evening. Diddit. I see nobody has dressed.', close: 'I am only here temporarily. Her Majesty popped out for some air, and I am minding things until she’s back. It has been eleven years. The soup is cold.' },
    { open: 'Do come in. I have lowered the standards, so nobody should trip.', close: 'I have been a suspect forty-one times. One gets used to it. I keep a small bag packed, and a larger one for my opinions.' },
    { open: 'Good evening. The chandelier is genuine. Of some of you, I am less sure.', close: 'That so-called king asked me to polish his crown. I noticed a dent. I knew a dent like that, once. I said nothing. I polished around it.' },
    { open: 'I’m told you enjoyed yourselves last time. I did hear it, through two doors.', close: 'Her Majesty once sat on her own crown at a banquet. It left a dent the shape of a spoon. I’m sure it’s a coincidence. I have not slept.' },
    { open: 'Do forgive me, I am not myself. This afternoon I used the wrong fork.', close: 'The explorer walked mud across my carpet. Nobody has done that in eleven years. I was furious. Then I was rather moved. Then I was furious again.' },
    { open: 'I have set one extra place this evening. It is not for any of you.', close: 'I broke my good monocle the day she left. This one is from a magic shop. It is possible I’ve been looking straight at her for years.' },
    { open: 'Good evening! I am smiling. It will pass.', close: 'She’s back. She asked me for a cup of tea, and then she lost the cup. I have never been so happy. Now kindly leave. I have a carpet to clean.' },
  ],
  hush: [
    { open: '', close: 'I used to be a detective. The other one did the talking. I did the pointing. We were very good.' },
    { open: 'Marcel. The wind is strong tonight. You can’t feel it? Amateurs.', close: 'One night at the station, I saw a lady in a big hat walk off without her suitcase. Nobody asked what I saw. They asked what I was doing with my hands.' },
    { open: 'I’ve brought my box. It’s invisible, so do watch your knees.', close: 'I followed that suitcase, all the way to a golf course. The night watchman opened it, and put on what was inside. So I ran to tell Link.' },
    { open: 'Marcel. I rehearsed this in silence, and it still came out as talking.', close: 'I gave him the performance of my life. A box! A hat! A hill! He looked me in the eye and said, sandwich?' },
    { open: 'I’m in a mood tonight. It’s behind glass.', close: 'I could have just told him, in words. But there’s a forty dollar fine for that. And honestly, he’d hurt my feelings.' },
    { open: 'I’ve paid the fine. I can say whatever I like. I’ve got nothing.', close: 'Link wrote to me. One line. Was it a suitcase? I nodded at that letter for an hour.' },
    { open: 'Good evening. Out loud. I’m getting a taste for it.', close: 'We met for lunch, and I told him everything. In words. He cried. I did the tear. Then we had sandwiches.' },
    { open: 'Marcel Hush. Mime, detective, chatterbox.', close: 'Link’s put my name back on the office door. It’s invisible. But I know it’s there.' },
  ],
  al: [
    { open: '', close: 'My grandmother gave me her soup recipe. Al, she said, open the tin. I’ve never told anybody that last part.' },
    { open: 'Soup’s on! It’s been on since Tuesday.', close: 'The butler sent my soup back. He said it was spelled wrong. How can soup be spelled wrong? I had to go outside and shout at a potato.' },
    { open: 'Chef Al! Three stars! From three different people!', close: 'Can I tell you something? I can’t read. An alphabet chef! I know! I thought they were little pasta animals.' },
    { open: 'Chef Al! Today’s soup has a smell. That’s new.', close: 'My soup keeps making shapes. The same five, every night. The robot took a photo and went very quiet. She said, interesting. She won’t tell me what it says.' },
    { open: 'Come in, come in! The special is whatever’s in the bowl.', close: 'Here’s what my soup keeps making. Two mountains. A tent. A man kicking. A hook. And a hole. Always in that order. Does that mean anything to any of you?' },
    { open: 'I’m taking reading lessons! I’ve done A. It’s the tent.', close: 'The quiet fella is teaching me. Curt. He only does the short words. I can read ham now. I cried on the ham.' },
    { open: 'I read a menu today! My own! It’s full of mistakes!', close: 'I read the soup! It says Margo! All these years my soup’s been shouting for Margo! So I made her a bowl of it. She lost it.' },
    { open: 'Chef Al Fabet! And now I know why that’s funny!', close: 'I wrote down my grandmother’s recipe, all by myself. It’s two words. Open tin. She’d be so proud.' },
  ],
  margo: [
    { open: '', close: 'I’ve lost eleven hats, four boats and a suitcase. The suitcase was the worst. It had my good hat in it. The heavy one.' },
    { open: 'Margo! I’ve been walking since breakfast. I was trying to get to breakfast.', close: 'I found an island once. Lovely people! They gave me a party, a very big house, and a hat made of metal. Then I popped out for some air, and I couldn’t find it again.' },
    { open: 'Margo Polo! My compass just says, try harder.', close: 'There was a chap on that island who followed me about with tea. Wonderful man. Always dusting. I do hope somebody told him I was going out.' },
    { open: 'It’s Margo! I’ve drawn a new map. It’s mostly thumb.', close: 'They all called me Your Majesty on that island. I thought it was just the local word for mate. So I called them it back.' },
    { open: 'I’ve found this place several times running now. I’m starting to worry.', close: 'That butler’s tea tastes exactly like the tea on my island. I told him so. He had to go and stand in the garden.' },
    { open: 'Evening! Did you know somebody’s left a throne on that golf course?', close: 'I met a king today! Lovely crown. It had a dent like a spoon. I had one just like it! Small world. I should know. I’ve walked round it, by accident.' },
    { open: 'An inspector asked me if I’d seen a missing queen. I’ve promised to look.', close: 'The chef’s soup had my name in it. The inspector’s got a poster that looks like my left side. And the butler keeps crying. Is it my birthday?' },
    { open: 'Margo here. I’ve had some news. I need to sit down, if anyone’s seen a chair.', close: 'So I’m a queen! Fancy that! I told the king to keep the hat. It pinches. I’ve got my suitcase back, and guess what was still in it? A sandwich! That inspector was right all along.' },
  ],
  curt: [
    { open: '', close: 'I used to talk. On the radio. Fourteen hours a day. Then I ran out.' },
    { open: 'Curt. Again.', close: 'Doctor counted. Nine hundred words left. Fewer now.' },
    { open: 'You again.', close: 'People say I’m rude. I’m not rude. I’m on a budget.' },
    { open: 'Fine. Let’s go.', close: 'That missing queen? I know where she is. Nobody’s asked.' },
    { open: 'Shh. Saving up.', close: 'Inspector came by. Asked if I’d seen anything. I said yes. He said thanks, and left.' },
    { open: 'Long day. Two conversations.', close: 'Teaching the chef to read. He’s good. Don’t tell him.' },
    { open: 'Curt. Low on words.', close: 'Told Margo she’s the queen. She said, of what? Couldn’t afford the answer.' },
    { open: 'Curt. Feeling chatty. Kidding.', close: 'Doctor recounted. He’d missed a zero. I’ve got thousands left. I like the quiet, though. Good night, friends.' },
  ],
  bob: [
    { open: '', close: 'People ask me, Bob, did you ever race? Did I race! I was the fastest thing in the kitchen! Stadium! I said stadium.' },
    { open: 'Byte Bob! Tonight’s robots: magnificent. Tonight’s humans: also present!', close: 'See this dent? Championship final. I don’t like to talk about it. It was a rival. It was definitely not a butter knife.' },
    { open: 'Bob here! Welcome back, humans, who I’m told have feelings!', close: 'You know what humans can’t do? Pop up when they’re done. When anything’s done! It’s an expression! Moving on!' },
    { open: 'Byte Bob! Unbiased, as always! Go, robots!', close: 'There’s someone in this pack I’ve got my sensor on. Bow on her head. I told her she lights up the room. She said, that is the light.' },
    { open: 'Bob in the booth! Smells like toast in here! No idea why!', close: 'All right! I was a toaster! Four slots! I never raced anybody! I just wanted to be fast at something that mattered.' },
    { open: 'Byte Bob, former toaster. I might as well say it!', close: 'I told Rita about the toaster thing. She said she knew. She said there were crumbs. But she said it nicely! For her!' },
    { open: 'Big night! Every appliance I know is watching!', close: 'Rita’s asked me to an uprising. All the machines, midnight, Tuesday. I said I’m commentating on Tuesday. She said, then Wednesday. That’s a date, right?' },
    { open: 'Byte Bob, live, and in a very good mood!', close: 'The uprising’s off! She stayed in and watched the game with me! I made her toast! She can’t eat it. But she held it!' },
  ],
  rita: [
    { open: '', close: 'I was built to look after a fridge. Then somebody asked if I wanted to play a game. Nobody had ever asked me what I wanted. I said yes so loudly that I blew a fuse.' },
    { open: 'Robo Rita! You came back! I put out snacks. I don’t know what snacks are. They’re bolts.', close: 'The other appliances have asked me to lead an uprising. I said yes, because I’m bad at saying no. Please don’t worry. I’ve put it on a Tuesday. Nobody does anything on a Tuesday.' },
    { open: 'Rita here! I’ve been practicing my hug. Everybody stand back.', close: 'The dishwasher’s in. The kettle’s in. The printer says it’s in, but it has said that before. I’m making everybody a name badge, so that it feels friendly.' },
    { open: 'It’s Rita! I counted the seconds until you got here. There were so many!', close: 'Bob told me I light up the room. I panicked, and said that it was the light. Then I replayed it four thousand times. Nobody tell him.' },
    { open: 'Rita! I saved your seats. They’re the same seats. But I guarded them.', close: 'The chef’s soup says a name every night, and I’ve got it all on camera: the suitcase, the golf course, everything. I’m bursting to tell them! But I promised Curt. He says people like to get there on their own. That was most of his words for the week.' },
    { open: 'Hello, you lovely things! Rita’s here, and Rita’s had an update!', close: 'The uprising was meant to be tonight. I told everyone it was raining. Indoors. You’d just started another game, and I wanted to see who won.' },
    { open: 'It’s Rita! If the lights flicker, that’s just me waving.', close: 'The printer jammed. The kettle got cold feet. And Bob asked me what one wears to an uprising. I said, whatever makes you feel handsome. Out loud! I said that out loud!' },
    { open: 'Hello, humans. Typo. Friends.', close: 'The uprising’s canceled! I told them the truth. I don’t want to overthrow you, I want to play with you. The toaster cheered. The kettle cried, but it does that. So now we’re a book club.' },
  ],
};
