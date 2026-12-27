// Writes BOTCHED_STATS.md: every number behind the parts, robots and events, straight from the game's rules.
// Run it again after changing anything: npx tsx extras/tools/botched-stats.ts
import { writeFileSync } from 'node:fs';
import * as B from '../../game/shared/botched-rules';
import { NAME, robot, surfaceSpeed, winRates } from './botched-lab';

const table = (head: string[], rows: (string | number)[][]) => [`| ${head.join(' | ')} |`, `|${head.map((_, i) => (i ? '---:' : '---')).join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
const f = (v: number, d = 2) => String(+v.toFixed(d));
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const byRarity = B.PARTS.slice().sort((a, b) => ['common', 'uncommon', 'rare'].indexOf(a.rarity) - ['common', 'uncommon', 'rare'].indexOf(b.rarity));

// ---------- raw stats ----------
const COLS = B.BLOCK_KEYS;
const stock = B.blocks({ base: 'box' });
const rawRow = (r: B.Robot) => { const s = B.blocks(r); return COLS.map((k) => { const v = s[k] - stock[k]; return v ? `${v > 0 ? '+' : ''}${v}` : ''; }); };
const SHORT: Partial<Record<B.Slot, string>> = { wheels: 'wheels', front: 'front', topFront: 'top front', topRear: 'top rear', rear: 'rear', under: 'under' };
const partRows = byRarity.flatMap((p) => {
  // One line per spot, folding together the spots that give the same numbers.
  const seen = new Map<string, string[]>();
  for (const s of p.slots) { const k = JSON.stringify(rawRow({ base: 'box', [s]: p.id })); seen.set(k, [...(seen.get(k) ?? []), SHORT[s]!]); }
  return [...seen].map(([k, slots]) => [`${p.name} (${slots.join(', ')})`, p.rarity, ...JSON.parse(k)]);
});

// ---------- what a part does on each surface: the same robots with and without it ----------
const hosts = Array.from({ length: 60 }, () => robot(3));
const surf = B.HOT_KINDS;
const SURF: Record<string, string> = { flat: 'Tarmac', mud: 'Mud', ice: 'Ice', water: 'Water', ramp: 'Hill', log: 'Logs', kicker: 'Jumps', 'belt-': 'Conveyor', sidebelt: 'Side belts', magnet: 'Magnets', lava: 'Lava' };
const without = hosts.map((r) => surf.map((g) => surfaceSpeed(g, r)));
const surfRows = byRarity.map((p) => {
  const fits = hosts.map((r, i) => ({ r, i, s: B.partsOf(r).includes(p.id) ? undefined : p.slots.find((s) => !B.cannotAdd(r, p.id, s)) })).filter((x) => x.s).slice(0, 30);
  return [p.name, ...surf.map((g, k) => { const a = mean(fits.map(({ r, s }) => surfaceSpeed(g, { ...r, [s!]: p.id }))), b = mean(fits.map(({ i }) => without[i][k])), v = Math.round((100 * (a - b)) / b); return v > 0 ? `+${v}%` : `${v}%`; })];
});

// ---------- win rates ----------
const evs = B.PLAYED, rates = evs.map((e) => winRates(e.id, 8000));
const winRows = byRarity.map((p) => { const w = rates.map((m) => m.get(p.id) ?? 0); return { p, w, avg: mean(w) }; });
const bold = (v: number) => (v >= 34 ? `**${v.toFixed(0)}**` : v.toFixed(0));

const out = `# Botched: every number

Written by \`extras/tools/botched-stats.ts\` from the game's own rules, so it always matches the game. Don't edit it by hand; run the tool again:
\`npx tsx extras/tools/botched-stats.ts\`

## 1. How often each part wins

Thousands of simulated events with 6 random robots of 4 parts each. **17 is even.** Bold is 34 or more (at least twice even). About ±2 is noise.
${'\n'}${table(['Part', 'Average', ...evs.map((e) => e.name)], winRows.slice().sort((a, b) => b.avg - a.avg).map(({ p, w, avg }) => [p.name, avg.toFixed(0), ...w.map(bold)]))}

## 2. Hot Potato: what each part does to speed on each surface

The same robots with and without the part, over 9 seconds from a standing start.
${'\n'}${table(['Part', ...surf.map((g) => SURF[NAME(g)])], surfRows)}

## 3. Parts: raw changes to a plain box robot

In whole blocks, as the phones draw them. Blank means no change. A separate line where the mounting spot matters.
Every part adds 1 air drag. What a block is worth: ${COLS.filter((k) => B.BLOCKS[k].unit !== 1).map((k) => `${B.BLOCKS[k].name} ${B.BLOCKS[k].unit}`).join(', ')}; the rest 1.
${'\n'}${table(['Part (spots)', 'Rarity', ...COLS.map((k) => B.BLOCKS[k].name)], [['**Plain box robot**', '', ...COLS.map((k) => `**${stock[k]}**`)], ...partRows])}

Not in the table:
- **Solar panel:** charges ${B.SOLAR / 10} battery blocks a second in every event. With a flat battery the motors get only what it is making.
- **Flywheel:** a flat battery still gives 50% drive instead of 25%.
- **Grappler:** once per race, hooks the fastest robot within 3 m ahead, if it is faster than you, and matches its speed for 3 seconds.
- **Boosters:** firing takes 1.6 battery blocks a second, the same for nitro. With the motors, that is 5 times a plain robot's usual drain. Boosting on ice spins out all but the steadiest. The autopilot stops at 25 to 40% battery; a remote control can use it all.
- **Plow:** +2.2 m/s mud limit, and shoves 25% harder head-on.
- **Bumper:** takes 25% less damage and spends half as long stuck on logs.
- **Decoy:** drives itself, at ${B.DECOY.speed} m/s, to a spot between its robot and the nearest rival. It takes any hit or flip that comes through it until its ${B.DECOY.hp} hit points are gone; a top-front hammer blow is 30. Hits from another side get past it.
- **Mini-bot:** ${B.MINIBOT.dmg} damage every ${B.MINIBOT.every} seconds within ${B.MINIBOT.range} m.
- **Gyro:** 25% more grip on ice.
- **Counterweight:** counts as twice its weight in fights, both giving and taking a hit.
- **Riser blocks:** roll over every log.
- **Water jet:** uses 2 extra battery a second while swimming.
- **Spring legs:** counts as 3 clearance blocks higher on logs.
- **Ballast tank:** can't capsize in water.
- **Flotation:** mounted on top it can capsize you in water.
- **Armor:** halves hits to the side it is mounted on. Front: rams, hammers and flips from ahead. Rear: the same from behind. Top: hammers. Underneath: flips.
- **Overclock chip:** next round it upgrades a random part, then removes itself.
- **Remote control:** you drive the robot yourself. The win rates here are all autopilot, so they can't show what that is worth.
- **Spikes:** anyone who rams the robot takes 12 damage.
- **Balloon:** any hit of 8 damage or more pops it, and so does a spike from a spike shooter. The robot is back to its full weight at once.
- **Slipstream sail:** each rival up to ${B.SAIL.reach} m ahead pushes as hard as ${B.SAIL.push / 10} drive block, up to ${B.SAIL.most} rivals. Does nothing in fights, Tug of War or Long Jump.
- **Oil dropper:** with someone up to ${B.OIL.near[1]} m behind, spills a slick across the track, at most every ${B.OIL.every} seconds. The next rival through spins for ${B.OIL.spin} seconds. Never on water. On Hill Climb the robot slides back down while it spins. Works in fights too, but not Long Jump or Tug of War.
- **Spike shooter:** every ${B.SPIKE_GUN.every} seconds hits the nearest robot up to ${B.SPIKE_GUN.range} m ahead, which loses 25% of its speed and runs on flat tires for ${B.SPIKE_GUN.flat} seconds. Treads and swimmers don't mind. In fights: ${B.SPIKE_GUN.dmg} damage every ${B.SPIKE_GUN.every / 3} seconds.
- **Auto repair:** 4 toughness points a second in fights (10 to a block). Gets over flips, spins and being stuck twice as fast, and never stays on its back.
- **Sponsor ad:** a top-half finish pays three quarters of a place in points, and winning pays double with four or more robots. Win rates can't show that.
- **Mystery box:** each round, before the vote, it turns into a random uncommon or rare part that fits the spot.
- **Upgrades (★2):** ×${B.UPGRADE_MULT} effect for no extra weight. Can upgrade: ${B.UPGRADABLE.map((p) => B.PART_BY_ID[p].name).join(', ')}.
- **Extra copies:** worth ${B.MULTI_WEIGHTS.map((w) => `${w * 100}%`).join(', ')}. Can stack: ${B.MULTI.map((p) => B.PART_BY_ID[p].name).join(', ')}.

## 4. Robot bodies

Changes from the plain box.
${'\n'}${table(['Body', ...COLS.map((k) => B.BLOCKS[k].name)], B.BASES.map((b) => [b.name, ...rawRow({ base: b.id })]))}

## 5. How each surface works

| Surface | What decides your speed |
|---|---|
| Tarmac | Drive up to your top speed. Force is limited by grip × weight. |
| Mud | Speed limit 2 + 0.8 for each rough ground block (+2.2 with a plow). Low, heavy robots also get stuck for 2 seconds. |
| Ice | Grip counts for 18% (gyro 22.5%). Wobbly robots spin out for 1.5 seconds, and boosting makes it far more likely. |
| Water | Float ÷ weight of 1 or more floats, up to 15% slower until it reaches 1.25. Just under 1 you sink slowly (4 seconds at 0.9, 1 second at 0.5) and can still make a dash. In Hot Potato nobody sinks: they crawl along the bottom at 1.8 to 4.3 m/s. |
| Hill | Pushing force for your weight. Top speed doesn't matter. The steeper it is, the faster it drains the battery: 1.5 times at 30 degrees. |
| Logs | Clearance (+3 with spring legs) must reach 7.5 blocks, or you stop for longer the lower you are. |
| Jumps | Speed up the ramp. Soft landing and lift decide how much speed you keep: 10% + 50% × soft landing + 90% × lift. |
| Conveyor | Speed limit 6 + 1.2 for each grip block over 9, between 4 and 18 m/s. |
| Side belts | Every second risks being knocked back 3 m and stuck for 2 seconds. Weight (up to 25) and stability cut the risk. |
| Magnets | Speed limit 9 + 1 for each grip block over 9, minus 0.7 for each unit of steel weight, at least 2 m/s. Boosters can't beat it. |
| Lava | Heat builds up and stops you for 2.2 seconds when full. Lava heat blocks decide how fast; boosting doubles it. Height helps. |

Hot Potato surfaces last ${B.POTATO.surface[0]} to ${B.POTATO.surface[1]} seconds. Between them the pack closes up to at most ${B.POTATO.gateGap} m apart and every battery gets ${B.POTATO.topUp * 100}% back.

## 6. The parts you are dealt

- Starting crate: ${B.HAND.common} common and ${B.HAND.uncommon} uncommon. Fit up to ${B.START_PART_LIMIT}, at most one uncommon.
${[2, 3, 5].map((r) => { const h = B.TINKER_HANDS(r); return `- Round ${r}${r === 3 ? ' and 4' : r === 5 ? ' onwards' : ''}: ${h.common} common, ${h.uncommon} uncommon, ${h.rare} rare. Add or upgrade one.`; }).join('\n')}
- A body is three times as likely to be dealt the parts that suit it.
`;
writeFileSync(new URL('../../BOTCHED_STATS.md', import.meta.url), out);
console.log(table(['Part', 'Average', ...evs.map((e) => e.id)], winRows.sort((a, b) => b.avg - a.avg).map(({ p, w, avg }) => [p.name, avg.toFixed(0), ...w.map((v) => v.toFixed(0))])));
