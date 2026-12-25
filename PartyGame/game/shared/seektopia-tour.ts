// Seektopia's opening tour, acted out on the match's own map while the host explains it. `at` tells the TV what to show.
export type TourSpot = 'map' | 'hide' | 'seek' | 'ask' | 'cards' | 'town' | 'score';
export interface TourStep { at: TourSpot; title: string; say: string; secs: number }
export function seektopiaTour(place: string): TourStep[] {
  return [
    { at: 'map', title: 'One hides, the rest seek', secs: 14, say: `This is ${place}. One of you hides in one of its towns, and everybody else goes looking!` },
    { at: 'hide', title: 'The hider slips away', secs: 9, say: 'First the hider gets a head start, by train, boat or coach. Only their own phone knows where they are.' },
    { at: 'seek', title: 'Seekers travel together', secs: 8, say: 'Then the seekers set off. You all move as one party, so vote on your phones for where to go.' },
    { at: 'ask', title: 'Ask questions', secs: 9, say: 'Ask the hider questions as you go. The answers are always true, and each one rules out part of the map.' },
    { at: 'cards', title: 'Every question has a price', secs: 8, say: 'But every question lets the hider draw cards: extra time for them, or curses for you.' },
    { at: 'town', title: 'Search the town', secs: 9, say: 'Got a town in mind? Go in, and walk the streets until you step on the hider’s exact block.' },
    { at: 'score', title: 'Last as long as you can', secs: 7, say: 'The longer the hider lasts, the more they score. Then somebody else hides!' },
  ];
}
