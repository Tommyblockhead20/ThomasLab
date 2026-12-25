// Toy Works' opening tour. Both crews act out one order on the real floor while the host explains it: `act` is what each worker does
// in that step ("walk>place", then pick, place, run, build or deliver), and `at` is what the TV lights up.
export type TourSpot = 'orders' | 'timber' | 'saw' | 'belt' | 'dock' | 'crews' | 'phones';
export interface TourStep { at: TourSpot; title: string; say: string; secs: number; act?: string[][] }
export function factoryTour(days: boolean, crews = 2): TourStep[] {
  return [
    { at: 'orders', title: 'Take an order', secs: 13, say: 'Customers want toys. This one wants a sled, and the card shows every part it needs.' },
    { at: 'phones', title: 'Walk', secs: 5, say: 'Tap a place on your phone, and your worker walks there.', act: [['walk>Timber', 'pick>Timber']] },
    { at: 'saw', title: 'Make a part', secs: 8, say: 'Put the timber in the saw, and do the job on your phone. You can only carry one thing at a time.', act: [['walk>Saw', 'place', 'run>chassis', 'pick>chassis']] },
    { at: 'belt', title: 'Build the toy', secs: 9, say: 'Finished parts go on a belt. Once they’re all there, run it.', act: [['walk>Left belt', 'place', 'build'], ['walk>Left belt out']] },
    { at: 'dock', title: 'Ship it', secs: 8, say: 'Then carry the toy to the dock. Sold! The starred order pays extra.', act: [[], ['pick', 'walk>Dock', 'deliver']] },
    { at: 'orders', title: 'Don’t be late', secs: 6, say: 'If an order runs out of time, it costs you two. So talk to each other!' },
    days
      ? { at: 'crews', title: 'Every night, the shop opens', secs: 8, say: 'After each day you spend gears on upgrades, and you keep them. The richest crew at the end wins!' }
      : { at: 'crews', title: crews > 2 ? 'Every crew for itself' : 'Mint against Copper', secs: 6, say: `${crews > 2 ? 'Every crew gets' : 'Both crews get'} the same orders. Whoever earns the most wins the match!` },
  ];
}
