import { factoryMeta } from './factory/meta';
import type { GameId } from './types';

export interface SettingOption {
  value: string | number | boolean;
  label: string;
}
export interface SettingDef {
  key: string;
  label: string;
  options: SettingOption[];
  default: string | number | boolean;
  /** Hidden behind "More settings". */
  advanced?: boolean;
  /** Works, but isn't offered on the settings screen for now. */
  internal?: boolean;
  help?: string;
}

export interface GameMeta {
  id: GameId;
  title: string;
  /** One plain sentence: what you actually do. This is the only description the lobby shows. */
  tagline: string;
  blurb: string;
  icon: string;
  players: [number, number];
  ideal: [number, number];
  minutes: [number, number];
  palette: { bg: string; bg2: string; accent: string; accent2: string; ink: string };
  /** Three or four short rules shown in the intro and on the lobby card. */
  rules: string[];
  /** One to three genre tags shown on the lobby spotlight. */
  genres: string[];
  settings: SettingDef[];
  experimental?: boolean;
  /** Kept in the pack but off the lobby shelf until the host shows hidden games. */
  hidden?: boolean;
}

const yesNo = [
  { value: true, label: 'On' },
  { value: false, label: 'Off' },
];
const speed = [
  { value: 'fast', label: 'Fast' },
  { value: 'normal', label: 'Normal' },
  { value: 'slow', label: 'Relaxed' },
];

export const GAMES: GameMeta[] = [
  {
    id: 'seektopia',
    title: 'Seektopia',
    tagline: 'Follow the clues across a land of canals, railways and secret hiding places.',
    blurb: 'Hide in a town and send the search party across rivers, coastlines and railway country.',
    icon: '🧭',
    players: [2, 10],
    ideal: [3, 5],
    minutes: [40, 75],
    palette: { bg: '#102b30', bg2: '#244a48', accent: '#f1c278', accent2: '#dc7658', ink: '#fff4da' },
    genres: ['Deduction', 'Strategy'],
    rules: [
      'Plan your route, then use your head start to reach a settlement in secret.',
      'Seekers travel together and vote on every move and question. Big groups split into two parties that share clues.',
      'Questions earn the hider cards. Enter towns, confirm with a question, and stand on the hiding block.',
      'Hiders score for every second they last.',
    ],
    settings: [
      { key: 'atlasSeed', label: 'Atlas', default: 0, options: [{ value: 0, label: 'Shuffle' }, { value: 27, label: 'Alder Reach' }, { value: 91, label: 'Copper Coast' }, { value: 185, label: 'Westmere' }] },
      { key: 'hidingTime', label: 'Hiding window', default: 0, options: [0, 30, 60, 120, 180].map(value => ({ value, label: value ? value + ' seconds' : 'Fit the map' })) },
      { key: 'hiderCount', internal: true, label: 'Who hides', default: 'auto', options: [{ value: 'auto', label: 'Everyone, or 4 in groups of 7+' }, { value: 'all', label: 'Everyone' }, ...[1, 2, 3, 4].map(value => ({ value, label: String(value) }))] },
      { key: 'parties', label: 'Search parties', default: 0, options: [{ value: 0, label: 'Auto (two from 6 seekers)' }, { value: 1, label: 'One' }, { value: 2, label: 'Two (4+ seekers)' }] },
      { key: 'pace', label: 'Planning and card pace', options: speed, default: 'normal', advanced: true },
      { key: 'regionSize', label: 'Atlas size', default: 0, advanced: true, options: [0, 200, 280, 400, 560, 704].map(value => ({ value, label: value ? '~' + value + ' hexes' : 'Scale by group size' })) },
      { key: 'density', label: 'Hiding settlements', default: 30, advanced: true, options: [25, 30, 35].map(value => ({ value, label: value + '% of land' })) },
      { key: 'travel', label: 'Transport speeds', default: 0.6, advanced: true, options: [{ value: 0.4, label: 'Leisurely' }, { value: 0.6, label: 'Standard' }, { value: 1, label: 'Brisk' }, { value: 1.6, label: 'Express' }] },
      { key: 'easy', label: 'Difficulty', default: 0, options: [{ value: 0, label: 'Hard: mark the map yourself' }, { value: 1, label: 'Easy: rule out places automatically' }] },
      { key: 'pool', label: 'Question limit', default: 20, advanced: true, options: [12, 18, 20, 24, 28].map(value => ({ value, label: 'Up to ' + value })) },
      { key: 'curseStrength', label: 'Curse duration', default: 1, advanced: true, options: [{ value: 0, label: 'Off' }, { value: 0.65, label: 'Mild' }, { value: 1, label: 'Standard' }, { value: 1.3, label: 'Fierce' }] },
      { key: 'searchCap', label: 'Overall search limit', default: 0, advanced: true, options: [0, 5, 10, 20, 30].map(value => ({ value, label: value ? value + ' minutes' : 'Until found' })) },
    ],
  },
  {
    id: 'whoknew',
    title: 'Who Knew?',
    genres: ['Trivia', 'Get to know you'],
    tagline: 'Trivia about the people in the room.',
    blurb: 'Answer a few quick questions about yourself, then find out how well you really know each other.',
    icon: '🔍',
    players: [2, 16],
    ideal: [4, 10],
    minutes: [15, 21],
    palette: { bg: '#2b1055', bg2: '#7597de', accent: '#ffd166', accent2: '#ef476f', ink: '#ffffff' },
    rules: [
      'Answer a few questions about yourself. Skip anything you like.',
      'Then guess facts and opinions about everyone in the room.',
      'Closer guesses earn more.',
    ],
    settings: [
      { key: 'questions', label: 'Questions', options: [{ value: 12, label: '12 (short)' }, { value: 15, label: '15' }, { value: 18, label: '18 (long)' }], default: 15 },
      { key: 'pace', label: 'Answer time', options: speed, default: 'normal' },
      { key: 'opinion', label: 'Group opinion questions', options: yesNo, default: true, advanced: true },
      { key: 'finale', internal: true, label: 'Finale (3+ players)', options: [{ value: 'auto', label: 'A different one each game' }, { value: 'dollhouse', label: 'Dollhouse' }, { value: 'map', label: 'Social map (4+)' }, { value: 'forgery', label: 'Forgery' }, { value: 'line', label: 'The Lineup (4+)' }, { value: 'split', label: 'Down the middle (4+)' }, { value: 'seats', label: 'Seating plan (4+)' }, { value: 'prove', label: 'Prove it' }, { value: 'bets', label: 'Place your bets' }, { value: 'off', label: 'None' }], default: 'auto' },
      { key: 'brake', label: 'Spotlight questions (the featured player guesses instead)', options: yesNo, default: true, advanced: true },
      { key: 'duo', label: 'With exactly 2 players', options: [{ value: 'coop', label: 'Co-op: one shared team score' }, { value: 'versus', label: 'Versus: separate scores' }], default: 'coop', advanced: true, help: 'Co-op: both points add up, +50 if you both get it right, 150 for voting the same on opinions.' },
      { key: 'opening', label: 'Opening questions about yourself', options: [{ value: 5, label: '5' }, { value: 7, label: '7' }, { value: 9, label: '9' }], default: 7, advanced: true },
    ],
  },
  {
    id: 'barelydrawn',
    title: 'Barely Drawn',
    genres: ['Drawing', 'Puzzle'],
    tagline: 'Draw the prompt using as little ink as you can.',
    blurb: 'Draw a prompt with a tiny tank of ink. Every drop you save is worth points, if anyone can still tell what it is.',
    icon: '✏️',
    players: [2, 16],
    ideal: [4, 10],
    minutes: [10, 15],
    palette: { bg: '#fdf6e3', bg2: '#e9dcc0', accent: '#1d3557', accent2: '#e63946', ink: '#1d3557' },
    rules: [
      'Pick a prompt and draw it with as little ink as you can.',
      'Erasing is free, but it won’t give ink back.',
      'Score for every correct guess, and for ink left over.',
    ],
    settings: [
      { key: 'mode', label: 'Mode', options: [{ value: 'match', label: 'Line-up: pick each drawing’s prompt from a list' }, { value: 'classic', label: 'Classic: type your guesses' }, { value: 'live', label: 'Live: guess while they draw' }], default: 'match' },
      { key: 'rounds', label: 'Rounds', options: [{ value: 0, label: 'Auto (Line-up 4, Classic 3, Live 2)' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }], default: 0 },
      { key: 'lineupSource', label: 'Line-up prompts', options: [{ value: 'sets', label: 'Matched sets: each drawing’s choices are 6 prompts on its topic' }, { value: 'mixed', label: 'Mixed: one shared list with random decoys' }], default: 'sets', help: 'Line-up mode only. Matched sets cover up to 10 players; bigger rooms use the mixed list.' },
      { key: 'matchStyle', label: 'Line-up style', options: [{ value: 'lineup', label: 'One drawing at a time' }, { value: 'board', label: 'Board: every drawing at once, tap prompts onto them' }], default: 'lineup', help: 'Line-up mode only.' },
      { key: 'decoys', label: 'Decoy prompts', options: [{ value: 'auto', label: 'Auto (4 small rooms, down to 1 at 13+)' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }], default: 'auto', advanced: true, help: 'Line-up mode only: prompts in the list that nobody drew.' },
      { key: 'componentDecoys', label: 'Lookalike decoys', options: [{ value: true, label: 'On' }, { value: false, label: 'Off' }], default: true, advanced: true, help: 'Multiple-choice modes: each drawing adds a similar prompt nobody drew ("snail" adds "slug"), up to 6 a round.' },
      { key: 'liveArtists', label: 'Live artists at once', options: [{ value: 0, label: 'Auto (2 from 9 players)' }, { value: 1, label: '1' }, { value: 2, label: '2, side by side' }], default: 0, advanced: true, help: 'Live mode only. With two, a typed guess counts for whichever drawing it matches.' },
      { key: 'ink', label: 'Ink tank', options: [{ value: 60, label: 'Tiny' }, { value: 100, label: 'Normal' }, { value: 150, label: 'Generous' }], default: 100 },
      { key: 'adaptiveInk', label: 'Adaptive ink', options: [{ value: 1, label: 'On: easy-to-guess artists get less ink next round' }, { value: 0, label: 'Off: same tank every round' }], default: 1 },
      { key: 'drawTime', label: 'Drawing time', options: [{ value: 35, label: '35 s' }, { value: 45, label: '45 s' }, { value: 60, label: '60 s' }], default: 45, advanced: true, help: 'In Live mode this clock also covers picking the prompt (at most 10 s).' },
      { key: 'colors', label: 'Colors', options: [{ value: false, label: 'Black only' }, { value: true, label: 'Full palette' }], default: false },
      { key: 'colorCost', label: 'Color changes cost ink', options: yesNo, default: false, advanced: true },
    ],
  },
  {
    id: 'chain',
    title: 'Chain of Custody',
    genres: ['Drawing', 'Telephone', 'Hidden role'],
    tagline: 'A drawing-telephone mystery with a saboteur in the chain.',
    blurb: 'A clue about the murderer passes from drawing to words and back. Some of the people passing it want the killer to walk.',
    icon: '🧾',
    players: [4, 12],
    ideal: [7, 12],
    minutes: [15, 20],
    palette: { bg: '#11151c', bg2: '#364156', accent: '#f4d35e', accent2: '#ee6352', ink: '#f0f0f0' },
    rules: [
      'Everyone gets one true clue. It travels the room: drawn, described, drawn again.',
      'Some of you are secretly the murderer and accomplices. Bend the evidence without getting caught.',
      'Vote for the culprit. Miss, and you get one shot at the whole evil team.',
    ],
    settings: [
      { key: 'evil', label: 'Evil players', options: [{ value: 0, label: 'Standard' }, { value: -1, label: 'One fewer' }, { value: 1, label: 'One more' }], default: 0 },
      { key: 'stages', label: 'Chain length', options: [{ value: 0, label: 'Auto (one lap: 4 for 6–8, 5 for 9+)' }, { value: 3, label: '3 links' }, { value: 4, label: '4 links' }, { value: 5, label: '5 links' }], default: 0 },
      { key: 'drawTime', label: 'Drawing time', options: [{ value: 35, label: '35 s' }, { value: 45, label: '45 s' }, { value: 60, label: '60 s' }], default: 45 },
      { key: 'cases', label: 'Cases', options: [{ value: 0, label: 'Auto (2 at 4–5 players, 1 for 6+)' }, { value: 1, label: '1' }, { value: 2, label: '2' }], default: 0, help: 'Small rooms have short chains, so they play two quick cases.' },
      { key: 'attributes', label: 'Suspect details', options: [{ value: 4, label: '4' }, { value: 5, label: '5' }, { value: 6, label: '6' }], default: 5, advanced: true },
      { key: 'evilSeesProfiles', label: 'Evil sees suspects early', options: yesNo, default: true, advanced: true },
      { key: 'evilKnowsTeam', label: 'Evil knows each other', options: yesNo, default: true, advanced: true },
      { key: 'discussion', label: 'Talk before the team vote', options: yesNo, default: true, advanced: true },
      { key: 'secondChance', label: 'Second accusation', options: yesNo, default: true, advanced: true },
    ],
  },
  {
    id: 'sketchyalibi',
    title: 'Sketchy Alibi',
    genres: ['Drawing', 'Bluffing'],
    tagline: 'Everyone draws an alibi. Find the one that doesn’t fit.',
    blurb: 'Everyone draws their alibi before the murder is revealed. The murderer never quite knew where the party was.',
    icon: '🕵️',
    players: [4, 12],
    ideal: [6, 10],
    minutes: [12, 18],
    palette: { bg: '#2d0b16', bg2: '#6b1d2f', accent: '#f6c667', accent2: '#c7f0db', ink: '#fbeee0' },
    rules: [
      'Everyone knows where you all were, except the murderer. They only get a hint.',
      'Draw your alibi, then defend it out loud without naming the place.',
      'Catch the murderer. If they guess the place, they still slip away.',
    ],
    settings: [
      { key: 'cases', label: 'Mysteries', options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }], default: 2 },
      { key: 'hint', label: "Murderer's hint", options: [{ value: 'none', label: 'Nothing (hard)' }, { value: 'vague', label: 'Vague (default)' }, { value: 'pair', label: 'Two possible events (easy)' }], default: 'vague' },
      { key: 'drawTime', label: 'Drawing time', options: [{ value: 45, label: '45 s' }, { value: 60, label: '60 s' }, { value: 75, label: '75 s' }], default: 45 },
      { key: 'defenseTime', label: 'Time per defense', options: [{ value: 15, label: '15 s' }, { value: 25, label: '25 s' }, { value: 35, label: '35 s' }], default: 25, advanced: true },
      { key: 'defenseBatch', label: 'Alibis on screen at once', options: [{ value: 0, label: 'Auto (1, or 2 at 9+ players)' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }], default: 0, advanced: true },
      { key: 'crossExam', label: 'Cross-examination (another player asks one question)', options: [{ value: 'auto', label: 'Auto (6 or fewer players)' }, { value: 'on', label: 'Always' }, { value: 'off', label: 'Never' }], default: 'auto', advanced: true },
    ],
  },
  {
    id: 'silentwitness',
    hidden: true,
    title: 'Silent Witness',
    genres: ['Drawing', 'Hidden role', 'Deduction'],
    tagline: 'Two witnesses sketch the culprit. One of them is lying.',
    blurb: 'Two anonymous witnesses sketch the culprit, and one is lying. Trust the right one without giving them away.',
    icon: '👁️',
    players: [5, 12],
    ideal: [6, 10],
    minutes: [10, 15],
    palette: { bg: '#0b2027', bg2: '#40798c', accent: '#cfd7c7', accent2: '#f6aa1c', ink: '#f2f2f2' },
    rules: [
      'One of you is the murderer.',
      'Two witnesses sketch what they saw. One draws the murderer. The other frames someone.',
      'Everyone sketches, so nobody knows who the witnesses are.',
      "Catch the murderer, but protect the true witness. The murderer gets one guess at who it is.",
    ],
    settings: [
      { key: 'rounds', label: 'Evidence rounds', options: [{ value: 3, label: '3' }, { value: 4, label: '4' }], default: 3 },
      { key: 'ink', label: 'Witness ink', options: [{ value: 40, label: 'Scarce (40)' }, { value: 60, label: 'Normal (60)' }, { value: 90, label: 'Generous (90)' }], default: 60 },
      { key: 'drawTime', label: 'Sketch time', options: [{ value: 30, label: '30 s' }, { value: 40, label: '40 s' }, { value: 55, label: '55 s' }], default: 40 },
      { key: 'discussTime', label: 'Discussion time', options: [{ value: 45, label: '45 s' }, { value: 60, label: '60 s' }, { value: 90, label: '90 s' }], default: 60, advanced: true },
      { key: 'pairTalk', label: 'Paired questioning', options: [{ value: 'auto', label: 'Auto (6 or fewer)' }, { value: 'on', label: 'Always' }, { value: 'off', label: 'Off' }], default: 'auto', advanced: true },
    ],
  },
  {
    id: 'plothand',
    title: 'Plotpourri',
    genres: ['Writing', 'Word game'],
    tagline: 'Write silly stories from a hand of word cards.',
    blurb: 'Build ridiculous stories out of word cards, a line at a time. Win more words by beating tiny puzzles while you wait your turn.',
    icon: '🍲',
    players: [2, 16],
    ideal: [6, 12],
    minutes: [12, 22],
    palette: { bg: '#2e1630', bg2: '#6b2d5c', accent: '#f2b84b', accent2: '#9fc49a', ink: '#ffffff' },
    rules: [
      'On your turn, add a line to the story: one or two of your word cards, joined up with small words like “the” and “was”. Small words are free.',
      'Your plot card is one word of your own. You can use it a few times per story.',
      'Not your turn? Solve quick puzzles to win more cards.',
      'At the end, the stories are read aloud and you vote. You can’t vote for your own.',
      'Teams (6+ players) score for cards played and votes won. Otherwise, the funniest sentences score.',
    ],
    settings: [
      { key: 'mode', label: 'Mode', options: [{ value: 'auto', label: 'Auto (teams for 6+)' }, { value: 'teams', label: 'Team stories (6+, else pass-along)' }, { value: 'rotate', label: 'Pass-along stories' }, { value: 'owners', label: 'Secret owners (experimental)' }, { value: 'free', label: 'Free play (no votes, 2+)' }], default: 'auto', help: 'Voting modes need 3+ players; 2 players always play free.' },
      { key: 'length', label: 'Story length (teams)', options: [{ value: 'short', label: 'Short (8 min)' }, { value: 'medium', label: 'Medium (13 min)' }, { value: 'long', label: 'Long (18 min, 1 story)' }], default: 'medium' },
      { key: 'rounds', label: 'Stories', options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }], default: 1, help: 'One story already aims for 40+ words; extra stories make the game longer. Long team stories are always 1.' },
      { key: 'turnCards', label: 'Cards per turn', options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }], default: 2, help: 'Most non-free words a turn may use. 2 keeps stories moving without emptying hands.' },
      { key: 'plotUses', label: 'Plot card uses per story', options: [{ value: 3, label: '3' }, { value: 5, label: '5' }, { value: 0, label: 'Unlimited' }], default: 5 },
      { key: 'pace', label: 'Pace (pass-along)', options: speed, default: 'normal' },
      { key: 'idleSkip', label: 'Pass a team turn after', options: [{ value: 0, label: 'Never' }, { value: 15, label: '15 s' }, { value: 20, label: '20 s' }, { value: 30, label: '30 s' }, { value: 45, label: '45 s' }, { value: 60, label: '60 s' }], default: 45, advanced: true },
      { key: 'plotFilter', label: 'Plot word filter', options: [{ value: 'on', label: 'Block rude words' }, { value: 'off', label: 'Slurs only' }], default: 'on', advanced: true, help: 'Slurs are always blocked. Mature rating already allows rude words.' },
    ],
  },
  {
    id: 'zoning',
    hidden: true,
    title: 'Zoning Out',
    genres: ['Strategy', 'City builder'],
    tagline: 'Build a shared town where your neighbors help or hurt your income.',
    blurb: 'Rivals share one tiny town. Every building pays each round, but a Pig Farm next door costs the neighbors.',
    icon: '🏙️',
    players: [1, 12],
    ideal: [4, 8],
    minutes: [5, 9],
    palette: { bg: '#e8f1f2', bg2: '#b3d6c6', accent: '#13315c', accent2: '#f26419', ink: '#13315c' },
    rules: [
      'Keep 1 of 2 secret goals. Pull it off for an extra $10.',
      'Poorest first, play 1 of your 3 cards on a plot: corners $3, by a road $2, back lots $1.',
      'Challenge a claimed plot by bidding $1 more. In live bidding, its first claimant can match. In blind bidding, the first claimant wins ties.',
      'Buildings pay every round and help (+) or hurt (−) their neighbors. A matching card upgrades your own for free. Most cash wins.',
    ],
    settings: [
      { key: 'rounds', label: 'Rounds', options: [{ value: 0, label: 'Auto (6 up to 4 players, 5 for 5–8, 4 for 9+)' }, { value: 4, label: '4' }, { value: 5, label: '5' }, { value: 6, label: '6' }, { value: 8, label: '8' }], default: 0 },
      { key: 'turnTime', label: 'Time per pick', options: [{ value: 20, label: '20 s' }, { value: 30, label: '30 s' }, { value: 50, label: '50 s' }], default: 30 },
      { key: 'bidStyle', label: 'Plot fights', options: [{ value: 'live', label: 'Live (raise back and forth, 2.5 s each)' }, { value: 'blind', label: 'Blind (one secret bid each)' }], default: 'live' },
      { key: 'specials', label: 'Special buildings', options: [{ value: 1, label: 'On (3 per game)' }, { value: 0, label: 'Off' }], default: 1 },
      { key: 'cardSet', label: 'Buildings', options: [{ value: 1, label: 'Random 14 each game' }, { value: 0, label: 'All of them' }], default: 1 },
      { key: 'randomMap', label: 'Map', options: [{ value: 1, label: 'Random town' }, { value: 0, label: 'Classic' }], default: 1 },
    ],
  },
  {
    id: 'botched',
    title: 'Botched',
    genres: ['Building', 'Auto-battler'],
    tagline: 'Build a robot from parts, then watch it compete.',
    blurb: 'Bolt parts onto a robot, then argue about which contest comes next. The robots do the rest.',
    icon: '🤖',
    players: [2, 12],
    ideal: [4, 10],
    minutes: [12, 18],
    palette: { bg: '#1b1b1e', bg2: '#373f51', accent: '#58a4b0', accent2: '#ff9f1c', ink: '#f4f4f9' },
    rules: [
      'Start with up to three parts, including at most one uncommon.',
      'Between events, add or upgrade one part.',
      'Vote on the next event. Whoever is behind gets more say.',
      'Points for every robot you beat.',
    ],
    settings: [
      { key: 'events', label: 'Competitions', options: [{ value: 4, label: '4' }, { value: 5, label: '5' }, { value: 6, label: '6' }], default: 5 },
      { key: 'buildTime', label: 'Build time', options: [{ value: 60, label: '60 s' }, { value: 90, label: '90 s' }, { value: 120, label: '120 s' }], default: 90 },
      { key: 'lobbyTime', label: 'Negotiation time', options: [{ value: 8, label: '8 s' }, { value: 10, label: '10 s' }, { value: 18, label: '18 s' }], default: 10, advanced: true },
      { key: 'chaos', label: 'Chaos', options: [{ value: 0, label: 'Pure engineering' }, { value: 1, label: 'A little luck' }, { value: 2, label: 'Mayhem' }], default: 1, advanced: true },
      { key: 'teamBuild', label: 'Robot builders', options: [{ value: 'solo', label: 'One robot each' }, { value: 'pairs', label: 'Pairs share a robot (4+ players)' }], default: 'solo', advanced: true },
      { key: 'heats', label: '9+ robots', options: [{ value: 'auto', label: 'Two heats + a final' }, { value: 'off', label: 'Everyone races at once' }], default: 'auto', advanced: true },
    ],
  },
  {
    id: 'kingskill',
    title: 'King of the Skill',
    genres: ['Skill', 'Mini-games'],
    tagline: 'Pick your best category and defend it against the whole room.',
    blurb: 'Pick your best category and defend it against the whole room. Five in a row and you choose: bank the jackpot or risk it all.',
    icon: '👑',
    players: [2, 10],
    ideal: [4, 8],
    minutes: [15, 30],
    palette: { bg: '#1d1340', bg2: '#3b2a7a', accent: '#ffc93c', accent2: '#ff6f59', ink: '#fff8e7' },
    rules: [
      'Pick a category and hold the hill for five questions.',
      'Everyone else is the mob. The king gets a few seconds’ head start.',
      'One answer each. Right ones score even if the king survives.',
      // The TV shows these three as cards (see IntroCards).
      'Multiple choice: fastest right answer wins. A wrong guess from the mob loses 50 and freezes the rest.',
      'Type it: fastest right answer wins. Wrong guesses are free.',
      'Closest and higher or lower: best answer wins. Speed only breaks ties.',
    ],
    settings: [
      { key: 'rounds', label: 'Turns each', options: [{ value: 0, label: 'Auto (3 up to 5 players, 2 for 6–8, 1 for 9+)' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }], default: 0 },
      { key: 'round2Order', label: 'Round 2 order', options: [{ value: 'chain', label: 'Same as round 1' }, { value: 'worst', label: 'Worst to best' }], default: 'chain' },
      { key: 'timing', label: 'King’s head start', options: [{ value: 'grace', label: 'Everyone answers at once, mob gets extra time added' }, { value: 'read', label: 'Mob waits for the question to be read' }], default: 'grace', help: 'Extra time: anyone can answer straight away, but the mob’s times get the penalty below added. Read: the mob unlocks after the question is read and must beat the king’s time.' },
      { key: 'grace', label: 'Mob time penalty', options: [{ value: 2, label: '+2 s' }, { value: 3, label: '+3 s' }, { value: 4, label: '+4 s' }, { value: 6, label: '+6 s' }], default: 4, help: 'Added to the mob’s times with “Everyone answers at once”, and in both modes when someone ties the king on a closest-answer or higher-or-lower question. Bigger mobs, typed questions and longer runs get a little more.' },
      { key: 'edge', label: 'Close calls go to the king', options: yesNo, default: false, advanced: true, help: 'On closest and higher-or-lower questions, the king’s miss counts for less: 20% with four players, up to 50% with ten.' },
      { key: 'guillotine', label: 'Cartoon guillotine', options: yesNo, default: true, help: 'One of the random dethroning animations.' },
      { key: 'openTime', label: 'Question stays open for', options: [{ value: 10, label: '10 s' }, { value: 15, label: '15 s' }, { value: 20, label: '20 s' }], default: 15, advanced: true, help: 'After the read. Once someone is right, everyone else gets a few last seconds.' },
      { key: 'choiceWindow', label: 'Mob time to answer after the read (multiple choice)', options: [{ value: 3, label: '3 s' }, { value: 4, label: '4 s' }, { value: 6, label: '6 s' }], default: 3, advanced: true },
      { key: 'typedWindow', label: 'Mob time to answer after the read (typed)', options: [{ value: 5, label: '5 s' }, { value: 7, label: '7 s' }, { value: 10, label: '10 s' }], default: 7, advanced: true },
      { key: 'closestTime', label: 'Closest-answer time', options: [{ value: 15, label: '15 s' }, { value: 20, label: '20 s' }, { value: 30, label: '30 s' }], default: 20, advanced: true },
      { key: 'mobDelay', label: 'Extra mob penalty per player over 3', options: [{ value: 0, label: 'None' }, { value: 300, label: '0.3 s' }, { value: 500, label: '0.5 s' }], default: 300, advanced: true },
    ],
  },
  {
    id: 'sayless',
    title: 'Say Less',
    genres: ['Word', 'Guessing'],
    tagline: 'Describe a secret with fill-in sentences. Every extra one shrinks the prize.',
    blurb: 'Host your own talk show: describe a secret using only fill-in sentences and the words you are dealt, while everyone races to type the answer. The pot shrinks with every sentence, so say less. It ends in the Hot Seat. Mature rooms can turn on the After Dark deck.',
    icon: '🗣️',
    players: [3, 10],
    ideal: [4, 10],
    minutes: [13, 19],
    palette: { bg: '#2b0f2e', bg2: '#5a1f4f', accent: '#ff5d8f', accent2: '#ffd23f', ink: '#fff4f8' },
    rules: [
      'Pick a secret and describe it by filling in sentences.',
      'A right guess wins the pot. Every extra sentence shrinks it.',
      'Got it? Now you give clues too, and good ones earn hearts and votes.',
      'Hot Seat finale: whoever is behind faces everyone’s secrets at once, against the clock.',
    ],
    settings: [
      { key: 'spice', label: 'Content', options: [{ value: 'room', label: 'Match the room rating' }, { value: 'clean', label: 'Clean only' }, { value: 'mixed', label: 'Mixed (3 of the 5 picks are 18+)' }, { value: 'afterdark', label: 'After Dark only (18+)' }], default: 'room', help: '18+ secrets only ever appear when the room rating allows 18+. Match: Mixed rooms get Mixed, 18+ only rooms get After Dark only.' },
      { key: 'talkers', label: 'Talkers', options: [{ value: 'auto', label: 'Auto (tag teams at 7+)' }, { value: 'solo', label: 'Always solo' }, { value: 'pairs', label: 'Tag teams (4+ players)' }, { value: 'teams', label: 'Two teams (4+ players)' }], default: 'auto', help: 'Two teams: a talker from each side gets the same secret, and the first team to say it takes the pot.' },
      { key: 'ends', label: 'A turn ends', options: [{ value: 'auto', label: 'Auto (first answer in teams)' }, { value: 'all', label: 'When everyone has it' }, { value: 'first', label: 'As soon as someone gets it' }], default: 'auto', help: 'When everyone has it: players who get it join in with clues. As soon as someone gets it: quicker turns, and only the first answer pays.' },
      { key: 'rounds', label: 'Turns each', options: [{ value: 0, label: 'Auto (2 up to 4 players, else 1)' }, { value: 1, label: '1' }, { value: 2, label: '2' }], default: 0 },
      { key: 'talkTime', label: 'Time per secret', options: [{ value: 90, label: '90 s' }, { value: 110, label: '110 s' }, { value: 150, label: '150 s' }], default: 110 },
      { key: 'finale', label: 'Hot Seat finale', options: [{ value: true, label: 'On' }, { value: false, label: 'Off' }], default: true },
    ],
  },
  {
    id: 'mordred',
    title: 'Minions of Mordred',
    genres: ['Hidden role', 'Bluffing'],
    tagline: 'Ride out from Camelot for King Arthur’s stolen treasures. Half the knights are lying about the road.',
    blurb: 'Mordred has robbed Camelot, and King Arthur’s knights are riding out to put it right. Most of you secretly work for Mordred. Give bad directions, dig pits, and dress up as the locals.',
    icon: '🏰',
    players: [5, 11],
    ideal: [7, 9],
    minutes: [18, 30],
    palette: { bg: '#14202b', bg2: '#33513f', accent: '#e9c46a', accent2: '#c8553d', ink: '#f7f0dc' },
    rules: [
      'Mordred has robbed Camelot. Each quest rides out for one treasure, and whoever ends up with most of them rules Britain.',
      'You’re a true knight, or a Minion of Mordred in borrowed armor. Only the Minions know who’s who.',
      'Send your scout to look at one of the ways on, tell the room what they saw (or didn’t), then vote. Scouts are wrong one time in four. Less from a hill, more in a marsh.',
      'Everyone takes turns leading, and the leader breaks ties.',
      'Each quest, some Minions slip away to lay traps and pose as locals. Their votes don’t count. Real locals never lie.',
      'It takes two traps to lose the first quest. After that, one trap and Mordred keeps the treasure.',
    ],
    experimental: true,
    settings: [
      { key: 'quests', label: 'Quests', options: [{ value: 3, label: 'Best of 3 (short)' }, { value: 5, label: 'Best of 5' }], default: 5 },
      { key: 'talkTime', label: 'Time to argue and vote', options: [{ value: 60, label: '60 s' }, { value: 90, label: '90 s' }, { value: 120, label: '2 min' }], default: 90 },
      { key: 'scoutTime', label: 'Time for scouts and traps', options: [{ value: 30, label: '30 s' }, { value: 45, label: '45 s' }, { value: 60, label: '60 s' }, { value: 90, label: '90 s' }], default: 60, advanced: true },
      { key: 'level', label: 'Roads', options: [{ value: 0, label: 'Auto (evens itself out)' }, { value: 20, label: 'Nearly hopeless for the true knights' }, { value: 30, label: 'Very hard for the true knights' }, { value: 40, label: 'Hard for the true knights' }, { value: 50, label: 'Even' }, { value: 60, label: 'Hard for the Minions' }, { value: 70, label: 'Very hard for the Minions' }, { value: 80, label: 'Nearly hopeless for the Minions' }], default: 0, help: 'On Auto, a side that wins the first two quests gets a harder third one.' },
      { key: 'cards', label: 'Secret cards', options: yesNo, default: true, help: 'Everyone gets a trick to play once, such as a vote that counts twice. In a best of 5, there’s another one halfway.' },
      { key: 'fog', label: 'Scouts get it wrong', options: [{ value: 0, label: 'Never' }, { value: 0.15, label: '1 time in 7' }, { value: 0.25, label: '1 time in 4' }, { value: 0.33, label: '1 time in 3' }], default: 0.25, advanced: true, help: 'So a bad report doesn’t prove anybody is a Minion.' },
    ],
  },
  factoryMeta,
];

/** How many players hide: the ones the host picked by name (the room adds `hiderPicks`), or the "Who hides" setting. */
export const seekRounds = (n: number, s: Record<string, unknown>) =>
  Math.min(n, Number(s.hiderPicks) || Number(s.hiderCount) || (s.hiderCount === 'all' || n <= 6 ? n : 4));
/** Minutes a Seektopia round takes on the map that goes with this many rounds. */
const SEEK_MINUTES = [22, 20, 17, 14.5, 13, 12];

/** Rough play time for n players: slides from minutes[0] at the fewest players to minutes[1] at the most.
 *  n = 0 (nobody joined yet) gives undefined so screens can show the full range instead. */
export function estMinutes(g: GameMeta, n: number, settings?: Record<string, unknown>): number | undefined {
  if (n <= 0) return undefined;
  if (g.id === 'factory') {
    const matches=Number(settings?.matches)||3;
    return Math.ceil((Number(settings?.minutes)||4)*matches + matches*0.4 + (settings?.mode==='days'?(matches-1)*0.2:0));
  }
  if (g.id === 'seektopia') {
    const rounds = seekRounds(n, settings ?? {}), cap = Number(settings?.searchCap) || 99;
    return Math.round(rounds * Math.min(SEEK_MINUTES[Math.min(6, rounds) - 1], cap + 4));
  }
  const [lo, hi] = g.players;
  const t = hi > lo ? Math.min(1, Math.max(0, (n - lo) / (hi - lo))) : 0;
  const base = g.minutes[0] + t * (g.minutes[1] - g.minutes[0]);
  // Rough: more or fewer rounds than the defaults stretch the estimate (about 3 min of intro/results stays fixed).
  const now = settings ? roundCount(g, n, settings) : 0, std = settings ? roundCount(g, n, {}) : 0;
  return Math.max(3, Math.round(now && std ? 3 + (base - 3) * (now / std) : base));
}
/** "~14 min" with players, "12–18 min" without. */
export const timeLabel = (g: GameMeta, n: number, settings?: Record<string, unknown>) => { const m = estMinutes(g, n, settings); return m ? `~${m} min` : `${g.minutes[0]}–${g.minutes[1]} min`; };
/** Number in roundsLabel (King of the Skill: total turns). */
export const roundCount = (g: GameMeta, n: number, settings: Record<string, unknown>) => { const l = roundsLabel(g, n, settings); const m = /\((\d+) total\)/.exec(l) || /^(\d+)/.exec(l); return m ? Number(m[1]) : 0; };

/** "3 rounds", "2 cases"… for n players with the current settings (n = 0 uses the ideal low end). Mirrors each game's auto rules. */
export function roundsLabel(g: GameMeta, n: number, settings: Record<string, unknown> = {}): string {
  const s = { ...Object.fromEntries(g.settings.map((d) => [d.key, d.default])), ...settings };
  const p = n > 0 ? n : g.ideal[0];
  const num = (k: string) => Number(s[k]) || 0;
  const pl = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;
  switch (g.id) {
    case 'factory': return num('matches') + (s.mode==='days'?' days':' matches');
    case 'seektopia': return pl(seekRounds(p, s), 'round');
    case 'whoknew': return `${num('questions')} questions`;
    case 'barelydrawn': return pl(num('rounds') || ({ live: 2, classic: 3 } as Record<string, number>)[String(s.mode)] || 4, 'round');
    case 'chain': return pl(num('cases') || (p <= 5 ? 2 : 1), 'case');
    case 'sketchyalibi': return pl(num('cases'), 'mystery').replace('mysterys', 'mysteries');
    case 'silentwitness': return pl(num('rounds'), 'round');
    case 'plothand': return s.mode !== 'free' && p >= 3 && (s.mode === 'teams' || (s.mode === 'auto' && p >= 6)) && s.length === 'long' ? '1 story' : pl(num('rounds') || 1, 'story').replace('storys', 'stories');
    case 'zoning': return pl(num('rounds') || (p <= 4 ? 6 : p <= 8 ? 5 : 4), 'round');
    case 'botched': {
      const robots = s.teamBuild === 'pairs' && p >= 4 ? Math.floor(p / 2) : p;
      return robots >= 9 && s.heats !== 'off' ? `${pl(Math.max(3, num('events') - 2), 'event')} (heats + final)` : pl(num('events'), 'event');
    }
    case 'kingskill': { const t = num('rounds') || (p <= 5 ? 3 : p <= 8 ? 2 : 1); return `${pl(t, 'turn')} each (${t * p} total)`; }
    case 'sayless': {
      const tag = p >= 4 && (s.talkers === 'pairs' || (s.talkers === 'auto' && p >= 7));
      const t = num('rounds') || (tag ? 1 : p <= 4 ? 2 : 1);
      const turns = (tag ? Math.floor(p / 2) : p) * t;
      return pl(turns, 'secret');
    }
    case 'mordred': return `best of ${num('quests')}`;
    default: return '';
  }
}

/** Pack order on the shelf and everywhere else games are listed; anything not named keeps its place after these. */
const PACK_ORDER: GameId[] = ['botched', 'barelydrawn', 'kingskill', 'sayless'];
const rank = (id: GameId) => (PACK_ORDER.includes(id) ? PACK_ORDER.indexOf(id) : PACK_ORDER.length);
GAMES.sort((a, b) => rank(a.id) - rank(b.id));
export const GAME_BY_ID = Object.fromEntries(GAMES.map((g) => [g.id, g])) as Record<GameId, GameMeta>;

export function defaultSettings(id: GameId): Record<string, unknown> {
  return Object.fromEntries(GAME_BY_ID[id].settings.map((s) => [s.key, s.default]));
}

/** Accepts only declared keys whose value is one of the declared options. */
export type Pace = 'fast' | 'normal' | 'slow';
/** Settings that are a clock or a speed. Their options are always listed short to long. */
const isPaceKey = (key: string) => key === 'pace' || key === 'minutes' || /(Time|Window)$/.test(key);

/** One-tap pace preset: every timing setting goes to its shortest option, its default or its longest. */
export function applyPace(id: GameId, pace: Pace, base = defaultSettings(id)) {
  const out = { ...base };
  for (const def of GAME_BY_ID[id].settings) {
    if (!isPaceKey(def.key)) continue;
    out[def.key] = pace === 'fast' ? def.options[0].value : pace === 'slow' ? def.options[def.options.length - 1].value : def.default;
  }
  return out;
}

/** Which preset the current settings match, or null if they were tuned by hand. */
export function currentPace(id: GameId, settings: Record<string, unknown>): Pace | null {
  const defs = GAME_BY_ID[id].settings.filter((d) => isPaceKey(d.key));
  for (const p of ['normal', 'fast', 'slow'] as Pace[]) {
    const want = applyPace(id, p, settings);
    if (defs.every((d) => want[d.key] === settings[d.key])) return p;
  }
  return null;
}

export function sanitizeSettings(id: GameId, input: unknown, base = defaultSettings(id)) {
  const out = { ...base };
  if (!input || typeof input !== 'object') return out;
  for (const def of GAME_BY_ID[id].settings) {
    const v = (input as Record<string, unknown>)[def.key];
    if (v !== undefined && def.options.some((o) => o.value === v)) out[def.key] = v;
  }
  return out;
}

export const AVATARS = ['🦊', '🐸', '🐙', '🦉', '🐢', '🦄', '🐝', '🦖', '🐧', '🐼', '🦀', '🐨', '🦔', '🐳', '🦩', '🐌', '🦥', '🐯', '🦝', '🐞'];
export const COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#f15bb5', '#fee440', '#00bbf9', '#f3722c', '#90be6d', '#c9ada7', '#ff595e'];
export const COLOR_NAMES = ['Rose', 'Sun', 'Mint', 'Ocean', 'Grape', 'Pink', 'Lemon', 'Sky', 'Tangerine', 'Fern', 'Taupe', 'Coral'];
