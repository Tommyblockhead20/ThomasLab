// Plotpourri's opening tour. The TV shows each step on a sample phone while the narrator reads the same words.
export type TourSpot = 'story' | 'cards' | 'free' | 'plot' | 'line' | 'puzzles' | 'vote';
export interface TourStep { at: TourSpot; text: string }

export function plotTour(o: { mode: string; free: boolean; plotUses: number; turnCards: number }): TourStep[] {
  const who = o.mode === 'teams' ? 'Your team writes it together, taking turns.' : o.mode === 'owners' ? 'Stories pass around the room, and one of them is secretly yours.' : 'Stories pass around the room, and you only see the end of each one.';
  return [
    { at: 'story', text: `This is the story. ${who}` },
    { at: 'cards', text: 'These are your word cards. Every card you play scores.' },
    { at: 'free', text: 'Small words, like “the” and “was”, are always free, but they don’t score.' },
    { at: 'plot', text: `This is your plot card: any word you like${o.plotUses ? `, up to ${o.plotUses} times a story` : ', as often as you like'}.` },
    { at: 'line', text: `Build your line here, then add it to the story. ${o.turnCards === 1 ? 'One card' : `Up to ${o.turnCards} cards`} per turn.` },
    { at: 'puzzles', text: 'Not your turn? Solve quick puzzles to win new cards.' },
    o.free
      ? { at: 'vote', text: 'At the end, every story is read out. No votes and no scores. Just enjoy them.' }
      : { at: 'vote', text: 'At the end, every story is read out and voted on. Your score is cards played, times your share of the votes.' },
  ];
}
/** Seconds for the narrator to read a step, plus a beat to look at the phone. */
export const stepSeconds = (s: TourStep) => s.text.split(/\s+/).length / 2.8 + 1;
