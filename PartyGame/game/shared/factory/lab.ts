import { GAMES, GAME_BY_ID, type GameMeta } from '../games';

const lengths = [3, 4, 5].map((value) => ({ label: String(value), value }));
const meta: GameMeta = {
  id: 'factory',
  title: 'Toy Works',
  icon: '🏭',
  players: [4, 4],
  ideal: [4, 4],
  minutes: [10, 27],
  tagline: 'Two crews. Two workshops. Ship the most toys!',
  blurb: 'Run your own toy factory with a teammate.',
  genres: ['Teams', 'Strategy'],
  rules: [
    'Pick one job every six seconds. Your worker does the walking.',
    'Make parts, fill a bay, then ship the toy.',
    'Win a match for 2 points. A draw earns 1 each.',
  ],
  palette: { bg: '#132638', bg2: '#203e4a', ink: '#fffae7', accent: '#ffd05a', accent2: '#66e5bf' },
  settings: [
    { key: 'minutes', label: 'Minutes per match', default: 4, options: lengths },
    { key: 'matches', label: 'Matches', default: 3, options: lengths },
    {
      key: 'rotate',
      label: 'Partners',
      default: false,
      options: [
        { value: false, label: 'Stay together' },
        { value: true, label: 'Rotate' },
      ],
    },
  ],
};
// Called by the separate lab server and client entry points only.
export function registerLab() {
  GAMES.splice(0, GAMES.length, meta);
  for (const g of Object.keys(GAME_BY_ID)) Reflect.deleteProperty(GAME_BY_ID, g);
  GAME_BY_ID.factory = meta;
}
