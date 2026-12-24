// Sketchy Alibi content: the events everyone (but the murderer) was at, and the drawing prompts.
// (The public characters and evidence tags were removed on 2026-12-21.)

export interface AlibiEvent {
  key: string;
  name: string;
  /** Shown to innocent players: where they were. */
  scene: string;
  /** The murderer's vague hint. */
  vague: string;
  /** Crimes for the two room ratings. */
  crime: { mature: string; family: string };
}

export const EVENTS: AlibiEvent[] = [
  {
    key: 'ski',
    name: 'The Snowed-In Ski Lodge',
    scene: 'A blizzard has trapped everyone at a mountain lodge. There is a roaring fire, a hot tub and far too much fondue.',
    vague: 'It was very cold outside.',
    crime: { mature: 'The lodge owner was found dead beside the fireplace.', family: "Someone stole the lodge's golden snowboard trophy." },
  },
  {
    key: 'riverboat',
    name: 'The Riverboat Casino Night',
    scene: 'A paddle steamer is cruising down the river. Roulette, a jazz band, and a buffet that keeps sliding around.',
    vague: 'The floor kept moving.',
    crime: { mature: 'The captain went overboard, with a little help.', family: "The captain's lucky dice vanished from the card table." },
  },
  {
    key: 'museum',
    name: "The Museum's After-Hours Opening",
    scene: 'A black-tie party among the dinosaur bones and the mummies. The new exhibit is a giant diamond.',
    vague: 'Everything around you was very, very old.',
    crime: { mature: 'The curator was found dead inside a sarcophagus.', family: 'The giant diamond was swapped for a sugar cube.' },
  },
  {
    key: 'wedding',
    name: 'The Rooftop Wedding',
    scene: 'A wedding on top of a skyscraper. A five-tier cake, a string quartet and a very strong wind.',
    vague: 'You were very high up.',
    crime: { mature: 'The best man fell from the roof. The wind was not to blame.', family: 'The wedding rings disappeared right before the vows.' },
  },
  {
    key: 'premiere',
    name: 'The Desert Film Premiere',
    scene: 'An outdoor movie premiere in the middle of the desert. A red carpet over the sand, camels, and spotlights.',
    vague: 'It was hot, and there was sand in your shoes.',
    crime: { mature: 'The director was found dead behind the outdoor screen.', family: "Someone stole the film reel an hour before the screening." },
  },
  {
    key: 'train',
    name: 'The Overnight Sleeper Train',
    scene: 'A luxury train rattling through the mountains overnight. Tiny cabins, a dining car and a long dark tunnel.',
    vague: 'You never stayed in one place.',
    crime: { mature: 'The conductor was found dead in the luggage car after the tunnel.', family: "The conductor's antique pocket watch was swiped in the tunnel." },
  },
  {
    key: 'zoo',
    name: 'The Zoo Fundraiser Gala',
    scene: 'A fancy dinner inside the zoo after closing. Penguins behind the dessert table and a lion who would not stop staring.',
    vague: 'Something was watching you all night.',
    crime: { mature: 'The gala host was found dead beside the penguin enclosure.', family: 'Someone stole the penguin ice sculpture before dessert.' },
  },
  {
    key: 'bowling',
    name: 'The Bowling League Finals',
    scene: 'The championship night at the neon bowling alley. Rented shoes, a disco ball and a jukebox stuck on one song.',
    vague: 'It was loud and your shoes were not your own.',
    crime: { mature: 'The league champion was found dead behind the pinsetter.', family: 'Someone rolled the trophy away on the ball cart.' },
  },
  {
    key: 'lighthouse',
    name: "The Lighthouse Keeper's Birthday",
    scene: 'A birthday party in a lighthouse on a rocky island. One spiral staircase, a foghorn and a lot of seagulls.',
    vague: 'You could hear the sea all night.',
    crime: { mature: 'The keeper was found at the bottom of the spiral stairs.', family: 'The birthday cake was stolen right before the candles were lit.' },
  },
  {
    key: 'circus',
    name: 'The Circus Farewell Show',
    scene: 'The last night of a travelling circus. Trapezes, a cannon, and a very nervous elephant.',
    vague: 'There was a lot of sawdust on the floor.',
    crime: { mature: 'The ringmaster was found dead under the empty trapeze.', family: "The ringmaster's top hat vanished during the final act." },
  },
  {
    key: 'greenhouse',
    name: 'The Greenhouse Flower Show',
    scene: 'Vines climb a glass roof above rows of flowers. Guests carry little watering cans past a judging table.',
    vague: 'It was warm even though you were indoors.',
    crime: { mature: 'A flower judge was found dead beside the judging table.', family: 'Someone took the winning orchid and left an empty pot.' },
  },
  {
    key: 'iceRink',
    name: 'The Ice Rink Costume Skate',
    scene: 'Costumed skaters circle orange cones while guests sip cocoa on the benches.',
    vague: 'Everyone moved in circles.',
    crime: { mature: 'The rink manager was found dead beside the cocoa stand.', family: 'Someone hid the rental skates just before the group lap.' },
  },
  {
    key: 'fair',
    name: 'The County Fair Pie Contest',
    scene: 'A striped tent shelters a long table of pies. A ticket booth and a Ferris wheel are outside.',
    vague: 'You smelled something sweet.',
    crime: { mature: 'The head judge was found dead behind the striped tent.', family: 'The blue-ribbon pie disappeared before the winner got a slice.' },
  },
  {
    key: 'aquarium',
    name: 'The Aquarium Sleepover',
    scene: 'Guests unroll sleeping bags under a glass tunnel. Fish drift past flashlights and cardboard snack boxes.',
    vague: 'You could see movement overhead.',
    crime: { mature: 'The night host was found dead at the end of the glass tunnel.', family: 'Someone stole the glowing fish lanterns from the sleeping area.' },
  },
  {
    key: 'planetarium',
    name: 'The Planetarium Opening Night',
    scene: 'Guests recline under a dome full of projected stars. A snack cart sells cookies shaped like planets.',
    vague: 'Everyone kept looking up.',
    crime: { mature: 'The show director was found dead next to the projector.', family: 'The model Moon disappeared from its stand in the lobby.' },
  },
  {
    key: 'pottery',
    name: 'The Pottery Studio Open House',
    scene: 'Wet clay spins on potters’ wheels. Crooked mugs cool on shelves beside bowls of glaze.',
    vague: 'People kept looking at their hands.',
    crime: { mature: 'The studio owner was found dead by the glaze shelf.', family: 'Someone traded the prize vase for an unfinished clay lump.' },
  },
  {
    key: 'kite',
    name: 'The Hilltop Kite Festival',
    scene: 'Big kites pull on colored ribbons above a windy hill. Guests eat sandwiches beside a stack of spare spools.',
    vague: 'Most people held on with both hands.',
    crime: { mature: 'The festival organizer was found dead at the kite repair tent.', family: 'Someone stole the dragon kite before the final launch.' },
  },
  {
    key: 'library',
    name: 'The Library Book Sale',
    scene: 'Boxes of used books sit under reading lamps. Guests wheel books around on carts.',
    vague: 'Nobody needed to speak very loudly.',
    crime: { mature: 'The sale organizer was found dead between the book carts.', family: 'The book-shaped donation box disappeared from the checkout desk.' },
  },
];

/** First drawing: what you were doing. */
export const FIRST_PROMPT = 'Draw what you were doing at {event} when the lights went out.';
export const MURDERER_FIRST_PROMPT = 'Draw what you were doing when the lights went out. (You don\'t know where you were. Bluff!)';

/** Second drawing, after the reveal. Answers depend on the details of the scene. */
export const SECOND_PROMPTS = [
  'Draw the last thing you ate or drank there.',
  'Draw the thing you were standing next to when you heard the scream.',
  'Draw what was in your hands at the time.',
  'Draw the view from where you were standing.',
  'Draw the most suspicious thing you saw that night.',
  'Draw what you were wearing on your feet.',
];

export const VICTIM_WORD = { mature: 'murderer', family: 'culprit' } as const;
