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
    'Copy the blueprint to make or fit parts. You can undo before committing.',
    'Make parts, fill a bay, then ship the toy.',
    'Win for 2 points or draw for 1. Next day mode totals revenue instead.',
  ],
  palette: { bg: '#132638', bg2: '#203e4a', ink: '#fffae7', accent: '#ffd05a', accent2: '#66e5bf' },
  settings: [
    { key: 'minutes', label: 'Minutes per match', default: 4, options: lengths },
    { key: 'matches', label: 'Matches', default: 3, options: lengths },
    {
      key: 'mode',
      label: 'Series',
      default: 'fixed',
      options: [
        { value: 'fixed', label: 'Same teams' },
        { value: 'rotate', label: 'Rotate partners' },
        { value: 'days', label: 'Next day · same teams' },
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
