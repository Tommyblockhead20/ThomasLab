import type { GameMeta } from '../games';

const lengths = [3, 4, 5].map((value) => ({ label: String(value), value }));
export const factoryMeta: GameMeta = {
  id: 'factory',
  title: 'Toy Works',
  icon: '🏭',
  players: [2, 16],
  ideal: [4, 12],
  minutes: [10, 27],
  tagline: 'Rival crews, side by side. Ship the most toys!',
  blurb: 'Run your own toy factory, with a crew or on your own.',
  genres: ['Teams', 'Strategy'],
  rules: [
    'Pick up one item. Put it down at a machine, counter, or belt.',
    'Run machines to shape materials. Assemble parts on a belt and carry finished toys to the dock.',
    'Orders arrive over time. An expired order costs 2 revenue.',
    'Win for 2 points or draw for 1. Next day mode totals revenue instead.',
  ],
  palette: { bg: '#132638', bg2: '#203e4a', ink: '#fffae7', accent: '#ffd05a', accent2: '#66e5bf' },
  settings: [
    {
      key: 'difficulty',
      label: 'Starting workshop',
      default: 'starter',
      options: [
        { value: 'starter', label: 'Starter · 2 tools' },
        { value: 'standard', label: 'Standard · 4 tools' },
        { value: 'expert', label: 'Expert · 6 tools' },
      ],
      help: 'Start with more tools, more recipes and faster orders. Workshops expand between matches.',
    },
    { key: 'minutes', label: 'Minutes per match', default: 4, options: lengths },
    { key: 'matches', label: 'Matches', default: 3, options: lengths },
    {
      key: 'crews',
      label: 'Crews',
      default: 'auto',
      options: [{ value: 'auto', label: 'Fit the group' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }],
      help: 'Up to four people in each. Relief bots fill any empty spot.',
    },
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
