import type { GameId } from './types';

/**
 * One-line tips shown on the TV the first time a phase comes up in a game.
 * The intro covers the core loop; these explain the extra rules at the moment they matter.
 */
export const TIPS: Partial<Record<GameId, Record<string, string>>> = {
  zoning: {
    call: 'Corners pay $3, road plots $2, back lots $1. A card matching your own building upgrades it for free.',
    auction: 'Steal a plot by bidding $1 more. In live bidding the first claimant can match; in blind bidding they win ties.',
    vote: 'Town Hall vote: the winning law changes the rules for the rest of the game.',
    payday: 'Buildings pay every round, and help (+) or hurt (−) the buildings next to them.',
  },
  kingskill: {
    jackpot: 'Five in a row! Bank the jackpot now, or go double or nothing.',
  },
  chain: {
    review: 'Follow each clue from hand to hand. Where did it stop matching the truth?',
    hunt: 'Second chance: pick the whole evil team. Get every one and they are exposed.',
  },
  sketchyalibi: {
    draw1: "Innocents: don't draw the place too plainly. The murderer gets one guess at it, even if caught.",
    defense: "Explain your drawing out loud, but never name the place. The murderer is listening for it.",
    guess: 'The murderer guesses the place. Guess right and they slip away even if caught.',
  },
  silentwitness: {
    catVote: 'Choose which detail of the suspect cards the witnesses sketch this round.',
    sketch: "Witnesses: don't make it obvious. A caught murderer gets one guess at who the true witness was.",
    trust: 'Vote in public for the witness you believe.',
    lastChance: 'Murderer caught? They get one guess at who the true witness was.',
  },
  botched: {
    vote: 'Vote on the next events. Robots behind in the standings get more weight.',
    modify: 'Tinker: add or upgrade one part, and remove any you like.',
  },
  plothand: {
    custom: 'Your plot card can be any word of your own (2+ letters), usable a few times per story.',
    write: 'Small words like "the" and "was" are free. Waiting for your turn? Play puzzles to win cards.',
    vote: 'Score = words written × share of votes, so a long story that wins votes scores most.',
  },
  whoknew: {
    ask: 'Your answers become the questions everyone guesses at. Skip any you would rather not share.',
  },
  sayless: {
    talk: 'Talkers: every extra sentence shrinks the pot. Tap a guess to answer it, or warm it up.',
    hotwrite: 'Whoever is furthest behind takes the Hot Seat, with a big chance to catch up.',
  },
};
