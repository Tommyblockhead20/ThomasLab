import type { GameId } from './types';

/**
 * One-line tips shown on the TV the first time a phase comes up in a game.
 * Only for rules nothing else on screen or in the narration says: the narrator does the explaining.
 */
export const TIPS: Partial<Record<GameId, Record<string, string>>> = {
  zoning: {
    call: 'Corners pay $3, road plots $2, back lots $1. A card matching your own building upgrades it for free.',
    auction: 'Steal a plot by bidding $1 more. In live bidding the first claimant can match; in blind bidding they win ties.',
    vote: 'Town Hall vote: the winning law changes the rules for the rest of the game.',
    payday: 'Buildings pay every round, and help (+) or hurt (−) the buildings next to them.',
  },
};
