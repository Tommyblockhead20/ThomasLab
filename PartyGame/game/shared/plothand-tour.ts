// Plotpourri's opening tour. The TV shows each step on a sample phone while the narrator reads the same words.
export type TourSpot = 'story' | 'cards' | 'free' | 'plot' | 'line' | 'turn' | 'puzzles' | 'vote';
export interface TourStep { at: TourSpot; text: string }

export function plotTour(o: { mode: string; free: boolean; plotUses: number; turnCards: number; turnSecs?: number }): TourStep[] {
  const teams = o.mode === 'teams', cards = o.turnCards === 1 ? 'one of them' : o.turnCards === 2 ? 'one or two of them' : `up to ${o.turnCards} of them`;
  const story = teams ? 'This is your team’s story. You write it together, taking turns, about anything you like.' : o.mode === 'owners' ? 'Stories pass around the room, and one of them is secretly yours.' : 'Stories pass around the room, and you only see the end of each one.';
  const end = o.free ? 'No votes and no scores. Just enjoy them.' : teams ? 'Vote for your favorite. More cards played and more votes mean more points.' : o.mode === 'owners' ? 'Your secret story scores for its votes, and the funniest sentences score too.' : 'Vote for the funniest sentences. Whoever wrote them scores.';
  return [
    { at: 'story', text: story },
    { at: 'cards', text: `These are your word cards. Each turn, play ${cards}.` },
    { at: 'free', text: 'Join them up with small words, like “the” and “was”. Those are free, so use plenty.' },
    { at: 'line', text: `Your line builds up here${o.turnCards > 1 ? ': “stole the spoon”' : ''}. Hold a card to change it, so “steal” becomes “stole”.` },
    { at: 'plot', text: `Your plot card is any word you like. Use it ${o.plotUses ? `up to ${o.plotUses} times a story` : 'as often as you like'}.` },
    ...(teams && o.turnSecs ? [{ at: 'turn', text: `You get ${o.turnSecs} seconds, then your turn passes on. Your draft is saved for next time.` } as TourStep] : []),
    { at: 'puzzles', text: 'Not your turn? Solve quick puzzles to win more cards.' },
    { at: 'vote', text: `At the end, every story is read out. ${end}` },
  ];
}
/** Seconds for the narrator to read a step, plus a beat to look at the phone. */
export const stepSeconds = (s: TourStep) => s.text.split(/\s+/).length / 2.8 + 1;
