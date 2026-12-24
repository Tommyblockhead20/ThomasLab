// Which words of a Plotpourri story can be drawn as a paper pop-up, and where the story seems to take place.
// Emoji newer than 2019 are left out: Windows 10 can't draw them.
import { forms } from '../../../shared/plothand-words';

const PICTURES = `
🦝 raccoon badger ferret porcupine
👵 grandma granny nana
👴 grandpa
🤵 president groom tuxedo senator mayor butler
👰 bride wedding
🏴‍☠️ pirate
🧙 wizard sorcerer magician magical
🦙 llama
🐐 goat
🐧 penguin
🐙 octopus squid
🦖 dinosaur
🤖 robot
👻 ghost haunt
🧛 vampire
🧟 zombie
🧜 mermaid
🦄 unicorn
🐉 dragon
👽 alien
👩‍🚀 astronaut
🤡 clown mime
🛡️ knight protect
👸 princess queen
🧹 janitor broom mop
🦷 dentist tooth
👷 plumber builder build
👩‍⚖️ lawyer judge
💼 accountant boss landlord intern
👶 baby toddler babysitter
🧒 teenager child kid
🧔 beard uncle
👫 twin neighbor friend cousin
📸 tourist selfie
🕵️ detective spy sneak mystery
👨‍🍳 chef cook
🍽️ waiter hungry dinner devour
🏊 lifeguard swim
🤠 sheriff cowboy lasso
👩‍🔬 scientist science
🐹 hamster
🐦 pigeon seagull bird
🐿️ squirrel
🦌 moose deer
🦢 goose swan
🦀 crab
🦞 lobster
🦈 shark
🐢 turtle
🐌 snail slowly
🐔 chicken
🐮 cow
🐴 horse pony donkey gallop prance
🐻 bear
🐺 wolf
🦊 fox
🦉 owl
🦇 bat
🐛 worm
🦟 mosquito
🐞 cockroach bug
🐟 fish goldfish
🐩 poodle
🐶 chihuahua puppy dog
🐱 kitten cat
🦜 parrot pelican
🐘 elephant enormous
🐍 snake slither
🐸 frog
🦆 duck
🐝 beehive bee
🍌 banana
🥒 pickle cucumber
🥪 sandwich lunchbox
🌯 burrito
🍝 spaghetti lasagna noodle
🥞 pancake
🧇 waffle
🧀 cheese
🍖 meatball barbecue meat
🧁 cupcake muffin
🍩 donut
🍕 pizza
🌮 taco
🍲 soup stew casserole gravy
🥣 cereal
🥦 broccoli
🥔 potato
🧅 onion
🍇 jelly jellybean
🌭 mustard hotdog
🍅 ketchup tomato
🍆 eggplant
🥬 radish
🍞 toaster bread breadcrumb bake
🍰 cake
🎂 birthday
🍎 apple
🌶️ spicy
🍋 sour lemon
🧂 salty salt
🍬 sweet candy sugar
🥤 blender sip slurp gulp thirsty
📻 radio
🧊 fridge freeze igloo
🛁 bathtub
🚽 toilet
🛋️ couch sofa
🤸 trampoline jump hop bounce tumble
🛶 canoe rowboat oar
🚐 minivan van
🚌 bus
🚁 helicopter
⛵ boat float ferry
🚀 rocket
🚜 tractor
🚲 bicycle bike
🛹 skateboard
🚗 car drive honk highway
🚂 train
✈️ airport plane fly
☂️ umbrella
🧳 suitcase vacation luggage
🧦 sock
👞 shoe shoelace
👢 boot
🎩 hat
👒 bonnet
👑 crown royal majestic king
🦸 cape superhero hero heroic rescue
🧤 glove mitten
🧣 sweater scarf
⛑️ helmet
👕 pajamas shirt apron
🩲 underwear
🎈 balloon inflate
🎺 trumpet tuba
🎷 saxophone
🎹 accordion piano
🎻 violin
🥁 drum rattle
🎸 guitar
🎤 karaoke sing song kazoo
🕺 disco dance strut moonwalk
⚰️ funeral
🧺 picnic
🎉 parade party celebrate confetti festival
💒 church
🏝️ island beach
🌋 volcano lava
🌵 cactus desert
🏰 castle
🏫 school
📚 library book
🏛️ museum
🏥 hospital
🏪 supermarket shop store mall
🏋️ gym
🏢 office elevator rooftop
🔒 prison jail arrest dungeon illegal
🌕 moon
🪐 planet
🌌 galaxy space
🌍 earth world
🌊 ocean lake sea flood
🌉 bridge
🌲 forest tree
⛰️ mountain climb boulder avalanche
🏘️ village town
💥 explosion explode crash smash collide explosive destroy
🌪️ tornado disaster storm
❄️ blizzard snow
🔥 fire burn
💨 smoke
⚡ lightning
🌈 rainbow
☀️ sun
🌧️ rain raincoat
🤫 secret secretly quietly whisper silent
📜 prophecy contract scroll map recipe
💎 treasure jewel diamond
✉️ letter email
📔 diary
🏆 trophy win champion
🥇 medal
💰 heist rob steal rich
📱 phone
💻 laptop computer
📺 television
🎙️ podcast
🥄 spoon spatula ladle
🍴 fork
🔪 knife
🔨 hammer fix
🧲 magnet
🕯️ candle
💡 lamp lampshade invent
🛏️ blanket pillow mattress
🪑 chair stool stilts
🚪 door doormat
🏠 house roof chimney
🧱 wall
❤️ heart love adore romantic passionately
🧠 brain clever brilliant
👃 nose sniff
👣 toe foot tiptoe stomp
👅 tongue lick
💪 elbow armpit
😭 tears cry sob
💦 sweat sweaty splash
😱 scream yell terrified panic
💋 kiss flirt
🤗 hug
👋 wave
🌙 midnight dream
🌅 morning
💍 propose marry wife husband
🧭 compass explore wander
🖍️ crayon doodle
🎨 easel paint
⛲ fountain
🎶 harmonica
🎭 marionette puppet dramatic dramatically
📣 megaphone loudly
🐭 mousetrap mouse
📎 paperclip
🧵 thimble thread
🎪 circus
🤧 sneeze hiccup
🤢 disgusting
😂 laugh giggle
🏃 sprint chase scurry escape
😴 snore yawn sleepy sleep
👊 punch
😡 furious angry angrily grumpy
✨ sparkly shiny glowing glitter golden vanish
☢️ radioactive
☠️ poisonous
🧼 slimy greasy soap
⏰ clock alarm
🔑 key
🧩 puzzle
👗 dress
🍾 champagne
🍸 vodka tequila bartender
🥴 hangover drunk dizzy
🎁 gift present
⚽ ball
🌹 flower rose garden gardener
🧸 toy
`;
/** Every spelling of every word above. */
let index: Map<string, string> | null = null;
function lookup(word: string): string | undefined {
  if (!index) {
    index = new Map();
    for (const line of PICTURES.trim().split('\n')) {
      const [pic, ...list] = line.trim().split(' ');
      for (const w of list) for (const f of forms(w, 'any')) if (f === w || !index.has(f)) index.set(f, pic);
    }
  }
  return index.get(word);
}

export interface Bit { text: string; /** The pop-up for this word. */ pic?: string }
/** The story cut into words (spaces and all), with a picture for each new thing it mentions. */
export function illustrate(text: string): Bit[] {
  const recent: string[] = [];
  return (text.match(/\S+\s*/g) ?? []).map((bit) => {
    const word = bit.toLowerCase().replace(/’/g, "'").replace(/'s?(?![a-z])/g, '').replace(/[^a-z]/g, ''), pic = lookup(word);
    if (!pic || recent.includes(pic)) return { text: bit };
    recent.push(pic);
    if (recent.length > 6) recent.shift();
    return { text: bit, pic };
  });
}
/** One picture for a book's cover. */
export const coverPic = (title: string) => illustrate(title).find((b) => b.pic)?.pic;

export type Place = 'hills' | 'sea' | 'space' | 'town' | 'forest' | 'castle' | 'desert' | 'room';
const PLACES: [Place, RegExp][] = [
  ['space', /\b(moon|space|planet|galaxy|aliens?|astronaut|rocket|spaceship)\b/gi],
  ['sea', /\b(sea|ocean|beach|island|pirates?|ship|boat|ferry|mermaid|shark|submarine|lake|fisherman|lighthouse)\b/gi],
  ['castle', /\b(castle|dragon|knight|princess|wizard|dungeon|king|queen|prophecy|haunted)\b/gi],
  ['desert', /\b(desert|cactus|volcano|camel|cowboy|sheriff)\b/gi],
  ['forest', /\b(forest|camping|bear|jungle|swamp|trees?|mountain|cave|wolf|owl)\b/gi],
  ['town', /\b(town|city|street|president|parade|bus|office|museum|bakery|heist|airport|mall|supermarket|neighborhood|neighbors|trucks?|mayor)\b/gi],
  ['room', /\b(kitchen|house|school|wedding|birthday|cooking|library|teacher|babysitter|grandma|party|dentist|interview|hotel|motel|apartment|shop|soup)\b/gi],
];
/** The title counts for more than the story itself. */
export function placeOf(title: string, text = ''): Place {
  let best: Place = 'hills', most = 0;
  for (const [place, re] of PLACES) {
    const n = (title.match(re)?.length ?? 0) * 3 + (text.match(re)?.length ?? 0);
    if (n > most) { most = n; best = place; }
  }
  return best;
}
/** Covers, in story order. They match the team colours in theme.css. */
export const BOOKS = ['#f2b84b', '#e8a0b4', '#b9a3e3', '#9fc49a', '#7fc4d6', '#f0906a', '#d7c06b', '#a9b7e8'];
