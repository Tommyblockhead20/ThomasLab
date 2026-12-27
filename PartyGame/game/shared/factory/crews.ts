// Toy Works' crews: two to four of them, one to four workers each, sixteen people at most.
export const CREWS = [
  { name: 'Mint', mark: '●', light: '#74e1bf', main: 0x16bcab, dark: 0x067c82 },
  { name: 'Copper', mark: '◆', light: '#ffab79', main: 0xff7138, dark: 0xbe4029 },
  { name: 'Plum', mark: '■', light: '#d5a9ff', main: 0x9d60e6, dark: 0x5f32a6 },
  { name: 'Sky', mark: '▲', light: '#8fc8ff', main: 0x3f93ee, dark: 0x1f5cab },
] as const;
/** One colour a seat. Crews sit together, so the four next to each other are the ones that must never look alike. */
export const WORKERS = [0xffbf17, 0xb192ff, 0x56caff, 0xff79a6, 0x8ce368, 0xff9164, 0xf4f1ea, 0x3fd9c4, 0xff5d5d, 0xc6d64e, 0x7f8cff, 0xe59a5a, 0xff8bee, 0x9fd8c4, 0xe3c39a, 0x5fa0ff];
export const crewLabel = (n: number) => `${CREWS[n].mark} ${CREWS[n].name}`;

/** How a group splits: how many crews and how big. Seats nobody fills go to relief bots, never more than one to a crew. */
export function split(people: number, want: unknown = 'auto'): { crews: number; size: number; bots: number } {
  const made = (crews: number, size: number) => ({ crews, size, bots: crews * size - people });
  const fits = (s: { crews: number; size: number; bots: number }) => s.size >= 1 && s.size <= 4 && s.bots >= 0 && s.bots <= s.crews;
  const asked = Number(want);
  if (asked >= 2 && asked <= 4) {
    const s = made(asked, Math.ceil(people / asked));
    if (fits(s)) return s;
  }
  // Two or three people run a workshop each (sim.ts makes that lighter work). Up to seven play in two crews; from eight there is a third or fourth crew, which keeps everybody's hands full.
  if (people <= 3) return made(people, 1);
  if (people <= 7) return made(2, Math.ceil(people / 2));
  return people === 8 ? made(4, 2) : people === 9 ? made(3, 3) : people <= 12 ? made(4, 3) : made(4, 4);
}
