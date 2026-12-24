import type { Category } from './seektopia-clues';
import type { Mode } from './seektopia-atlas';

export type Power = 'veto' | 'reroll' | 'copy' | 'trade1' | 'trade2' | 'trade3' | 'limit';
export interface PowerDef { id: Power; name: string; text: string }
export const POWERS: PowerDef[] = [
  { id: 'veto', name: 'Sealed Warrant', text: 'Veto the question. Skip its card draw.' },
  { id: 'reroll', name: 'Smudged Type', text: 'Swap in an available question from the same category.' },
  { id: 'copy', name: 'Carbon Copy', text: 'Copy a card in your hand, except Carbon Copy or Double-Lined Coat.' },
  { id: 'trade1', name: 'Penny Post', text: 'Discard one other card. Keep two new cards.' },
  { id: 'trade2', name: 'Parcel Office', text: 'Discard two other cards. Keep three new cards.' },
  { id: 'trade3', name: 'Dead Letter Sale', text: 'Discard three other cards. Keep four new cards.' },
  { id: 'limit', name: 'Double-Lined Coat', text: 'Gain one hand slot this round. Draw a card into it.' },
];

export type CurseEffect =
  | { type: 'block-mode'; mode: Mode }
  | { type: 'breakdown'; mode: 'train' | 'ferry' | 'coach' | 'canal'; stall: number }
  | { type: 'block-category'; category: Category }
  | { type: 'block-clue'; clue: 'compare' | 'photo' }
  | { type: 'visit'; tag: string; count: number; gate: 'question' | 'investigation' }
  | { type: 'climb' }
  | { type: 'water' }
  | { type: 'return' }
  | { type: 'bridge' }
  | { type: 'dice-speed'; settlements: boolean }
  | { type: 'dice-turn' }
  | { type: 'disembark' }
  | { type: 'hold' }
  | { type: 'jammed'; lockout: number }
  | { type: 'fog'; layer: 'landmarks' | 'names' };
/**
 * Casting costs. cost: discard that many other cards. timeCost: give up a time card worth at least that much.
 * prepare: the hider must have walked past that kind of place in their town. gamble: roll a die on casting; 1-2 and the curse fizzles (the card is still spent).
 * Curses with none of these are free.
 */
export interface CurseDef {
  id: string; name: string; text: string; scope: 'regional' | 'local' | 'both'; duration: number;
  cost?: number; timeCost?: number; prepare?: string; gamble?: boolean; effect: CurseEffect;
}
/** Seconds a broken-down vehicle stands still. */
export const STALL = 40;
/** Elevation marks the regional climb objective needs. */
export const CLIMB = 8;
/** Walking speeds for rolls one through six. */
export const WALK_ROLL_SPEEDS = [0.60, 0.70, 0.80, 0.90, 1, 1.20] as const;
/** Seconds the party stands at a curse objective to complete it (a regional building visit walks there and back instead). */
export const CHECK_IN = 8;
const curses: CurseDef[] = [];
function add(id: string, name: string, text: string, scope: CurseDef['scope'], duration: number, effect: CurseEffect, cost: Pick<CurseDef, 'cost' | 'timeCost' | 'prepare' | 'gamble'> = {}) {
  curses.push({ id, name, text, scope, duration, effect, ...cost });
}
// Breakdowns stall an affected ride between legs.
add('train', 'Burst Boiler', 'Delay the seekers’ current or next train by ' + STALL + 's.', 'regional', 120, { type: 'breakdown', mode: 'train', stall: STALL });
add('coach', 'Loose Wheel', 'Delay the seekers’ current or next coach by ' + STALL + 's.', 'regional', 120, { type: 'breakdown', mode: 'coach', stall: STALL });
add('ferry', 'Fouled Paddle', 'Delay the seekers’ current or next steamboat by ' + STALL + 's.', 'regional', 120, { type: 'breakdown', mode: 'ferry', stall: STALL });
add('canal', 'Lock Keeper’s Lunch', 'Delay the seekers’ current or next canal boat by ' + STALL + 's.', 'regional', 120, { type: 'breakdown', mode: 'canal', stall: STALL });
// Closures leave running vehicles alone but nobody can board.
add('signal', 'Signal Failure', 'Block new train trips.', 'regional', 120, { type: 'block-mode', mode: 'train' });
add('coachhouse', 'Coach House Shut', 'Block new coach trips.', 'regional', 120, { type: 'block-mode', mode: 'coach' });
add('drained', 'Drained Lock', 'Block new canal boat trips.', 'regional', 120, { type: 'block-mode', mode: 'canal' });
add('embargo', 'Customs Seal', 'Block new steamboat trips.', 'regional', 120, { type: 'block-mode', mode: 'ferry' });
add('horse', 'Farrier’s Holiday', 'Block new horseback trips.', 'regional', 120, { type: 'block-mode', mode: 'horse' }, { prepare: 'blacksmith' });
add('row', 'Borrowed Oars', 'Block new rowboat trips.', 'regional', 120, { type: 'block-mode', mode: 'row' });
add('bridge', 'Mind the Planks', 'Close a nearby bridge with a walking detour.', 'regional', 60, { type: 'bridge' });
// Other ways to slow the party down.
add('rain', 'Cloudburst', 'Seekers roll for speed each step on walks to or from towns.', 'regional', 60, { type: 'dice-speed', settlements: true });
add('cobbles', 'Fresh Cobbles', 'Seekers roll at junctions: straight 1–2, left 3–4, right 5–6. If blocked, follow the route.', 'local', 60, { type: 'dice-turn' }, { prepare: 'square' });
add('boots', 'Muddy Bootlaces', 'Seekers roll for speed each walking step.', 'both', 60, { type: 'dice-speed', settlements: false });
add('platform', 'Wrong Platform', 'Cancel a waiting ride or end a moving ride at the next stop.', 'regional', 60, { type: 'disembark' });
add('hold', 'Hold Your Horses', 'Block new trips and questions.', 'both', 30, { type: 'hold' });
add('gate', 'Stuck Gate', 'Roll 4 or higher to enter or leave town. A failed roll locks the gate for 30s.', 'both', 120, { type: 'jammed', lockout: 30 });
// Questions off the board for a while.
add('match', 'Mixed-Up Gazette', 'Block Places questions.', 'both', 120, { type: 'block-category', category: 'Places' });
add('radar', 'Compass on the Fritz', 'Block Position questions.', 'both', 120, { type: 'block-category', category: 'Position' });
add('thermo', 'Quicksilver Shortage', 'Block elevation and distance comparisons, including surveys.', 'both', 120, { type: 'block-clue', clue: 'compare' });
add('sketch', 'Wet Ink', 'Block photo questions.', 'local', 120, { type: 'block-clue', clue: 'photo' });
// Errands: no questions until the seekers go somewhere.
add('bells', 'Ring the Vespers', 'Check in at a church to unlock questions.', 'both', 120, { type: 'visit', tag: 'church', count: 1, gate: 'question' }, { prepare: 'church' });
add('post', 'Letters for the Mill', 'Check in at a mill to unlock questions.', 'both', 120, { type: 'visit', tag: 'mill', count: 1, gate: 'question' });
add('market', 'Market Day Errand', 'Check in at a market to unlock questions.', 'both', 120, { type: 'visit', tag: 'market', count: 1, gate: 'question' }, { prepare: 'market' });
add('tavern', 'Tavern Ledger', 'Check in at an inn to unlock questions.', 'local', 120, { type: 'visit', tag: 'inn', count: 1, gate: 'question' });
add('square', 'Hear Ye', 'Check in at a square to unlock questions.', 'local', 120, { type: 'visit', tag: 'square', count: 1, gate: 'question' });
add('smith', 'The Smith’s Favor', 'Check in at a smithy to unlock questions.', 'local', 120, { type: 'visit', tag: 'blacksmith', count: 1, gate: 'question' });
add('climb', 'Surveyor’s Ascent', 'Gain ' + CLIMB + ' elevation marks and check in to unlock questions.', 'regional', 120, { type: 'climb' });
add('water', 'River Toll', 'Check in at another riverbank or boat dock to unlock questions.', 'regional', 120, { type: 'water' }, { gamble: true });
add('return', 'Forgotten Satchel', 'Check in at the previous stop to unlock questions.', 'local', 120, { type: 'return' });
// The map itself.
add('fog', 'Printer’s Fog', 'Hide map labels.', 'both', 60, { type: 'fog', layer: 'names' });
add('ledger', 'Missing Gazetteer', 'Hide landmark icons and filters.', 'both', 60, { type: 'fog', layer: 'landmarks' }, { prepare: 'market' });
export const CURSES = curses;

export const BONUSES = [15, 30, 45, 60];
/** The dice time card is worth 15s times a die rolled at the end of the round. */
export const DICE_STEP = 15;
export interface Card { uid: number; kind: 'time' | 'power' | 'curse'; key: string; name: string; text: string; seconds?: number }
export type CardSpec = Omit<Card, 'uid'>;
/** What a card is worth to the hider's score: a time card's seconds, the dice card's average, otherwise nothing. */
export const cardValue = (c: Pick<Card, 'key' | 'seconds'>) => c.seconds ?? (c.key === 'dice' ? DICE_STEP * 3.5 : 0);
/** Seconds a time card can be counted on for when paying a time cost: the dice card always rolls at least one. */
export const cardFloor = (c: Pick<Card, 'key' | 'seconds'>) => c.seconds ?? (c.key === 'dice' ? DICE_STEP : 0);
export const CARD_SPECS: CardSpec[] = [
  ...BONUSES.map(seconds => ({ kind: 'time' as const, key: String(seconds), name: '+' + seconds + ' seconds', text: 'Keep it to add time to your score.', seconds })),
  { kind: 'time' as const, key: 'dice', name: '+15s × a die', text: 'Keep it and roll at round end. Score 15s per pip.' },
  ...POWERS.map(p => ({ kind: 'power' as const, key: p.id, name: p.name, text: p.text })),
  ...CURSES.map(c => ({ kind: 'curse' as const, key: c.id, name: c.name, text: c.text + [
    ['visit', 'climb', 'water', 'return'].includes(c.effect.type) ? (c.effect.type === 'visit' && c.scope !== 'local' ? ' ' + CHECK_IN + 's in town, or a walk there and back.' : ' Check-in takes ' + CHECK_IN + 's.') : '',
    c.effect.type === 'block-mode' ? ' Seekers can reopen service at a marked stop.' : '',
    c.effect.type === 'dice-speed' ? ' To cast, roll and walk that many blocks.' : '',
    c.cost ? ' Discard ' + c.cost + ' other card.' : '',
    c.timeCost ? ' Sacrifice a time card worth at least ' + c.timeCost + ' seconds.' : '',
    c.prepare ? ' To cast, visit a ' + (c.prepare === 'blacksmith' ? 'smithy' : c.prepare) + ' first.' : '',
    c.gamble ? ' Fails on 1–2.' : '',
  ].join('') })),
];
