# Botched: every number

Written by `extras/tools/botched-stats.ts` from the game's own rules, so it always matches the game. Don't edit it by hand; run the tool again:
`npx tsx extras/tools/botched-stats.ts`

## 1. How often each part wins

Thousands of simulated events with 6 random robots of 4 parts each. **17 is even.** Bold is 34 or more (at least twice even). About ±2 is noise.

| Part | Average | Drag Race | Battle Royale | Tug of War | Sumo | Obstacle Course | Long Jump | Hill Climb | Water Crossing | Ice Rink | Mud Bog | Splash Ramp | River Run | Icy Pass | Ice Sumo | Moat Brawl | Mud Pit Brawl | Relay | Conveyor Maze | Magnet Field | Ice to Lava | Rumble Run | Hot Potato | Endurance Run |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Grappler | 22 | 31 | 11 | 16 | 14 | 18 | 17 | 19 | 21 | **46** | 13 | 30 | 20 | 29 | 13 | 11 | 10 | 23 | 19 | 31 | 28 | **34** | 23 | 28 |
| Extra motor | 21 | **48** | 11 | **69** | 16 | 14 | **35** | 4 | 14 | 23 | 17 | 16 | 10 | **34** | 16 | 12 | 12 | 28 | 27 | 11 | 30 | 25 | 17 | 6 |
| Spike shooter | 21 | 29 | 22 | 14 | 16 | 21 | 17 | 21 | 17 | 26 | 19 | 20 | 19 | 26 | 18 | 23 | 21 | 22 | 21 | 20 | 21 | 24 | 33 | 24 |
| Booster | 20 | **37** | 12 | 30 | 10 | 12 | **58** | 7 | 23 | 25 | 22 | 27 | 17 | 32 | 10 | 13 | 12 | 21 | 18 | 17 | 13 | 29 | 10 | 10 |
| Slipstream sail | 20 | 26 | 11 | 14 | 16 | 17 | 14 | 22 | 20 | **42** | 15 | 20 | 19 | 27 | 15 | 12 | 12 | 22 | 16 | 23 | 22 | 23 | 30 | 27 |
| Nitro | 20 | **56** | 11 | 20 | 10 | 13 | **73** | 2 | 23 | 18 | 21 | **39** | 12 | 25 | 9 | 11 | 12 | 22 | 23 | 14 | 9 | 30 | 5 | 5 |
| Suspension | 20 | 14 | 15 | 15 | 16 | 29 | 14 | 14 | 12 | 13 | **53** | 14 | 20 | 12 | 16 | 15 | 15 | **42** | 15 | 16 | 20 | **37** | 20 | 14 |
| Treads | 19 | 2 | 14 | **39** | 21 | 17 | 6 | 25 | 6 | 19 | **41** | 5 | 9 | 12 | 20 | 14 | 14 | 11 | **51** | **39** | **38** | 21 | 16 | 7 |
| Balloon | 19 | 22 | 10 | 12 | 14 | 20 | 15 | 30 | 25 | 13 | 19 | 21 | 23 | 22 | 12 | 11 | 11 | 22 | 20 | 26 | 21 | 24 | 30 | 22 |
| Solar panel | 19 | 18 | 12 | 16 | 19 | 16 | 14 | **39** | 17 | 14 | 15 | 16 | 17 | 17 | 17 | 13 | 11 | 17 | 13 | 19 | 14 | 18 | 27 | **57** |
| Big wheels | 19 | 23 | 15 | 7 | 13 | **48** | 17 | 4 | 14 | 10 | **43** | 14 | 21 | 5 | 15 | 14 | 14 | **48** | 4 | 5 | 28 | **37** | 15 | 17 |
| Water jet | 18 | 14 | 11 | 13 | 14 | 16 | 13 | 24 | **41** | 14 | 17 | 33 | **37** | 17 | 14 | 12 | 13 | 16 | 12 | 22 | 16 | 16 | 22 | 19 |
| Grippy tires | 18 | 14 | 14 | 17 | 17 | 9 | 14 | 33 | 12 | 33 | 8 | 13 | 11 | **41** | 18 | 14 | 14 | 9 | **40** | **41** | 2 | 9 | 21 | 15 |
| Oil dropper | 18 | 17 | 11 | 13 | 20 | 23 | 13 | 24 | 13 | 16 | 16 | 14 | 17 | 18 | 18 | 12 | 13 | 19 | 15 | 23 | 20 | 20 | 30 | 29 |
| Riser blocks | 18 | 17 | 13 | 12 | 14 | **41** | 16 | 20 | 18 | 12 | 13 | 16 | 23 | 18 | 13 | 12 | 13 | 27 | 8 | 21 | 24 | 15 | 23 | 18 |
| Mystery box | 18 | 20 | 20 | 15 | 16 | 15 | 19 | 18 | 17 | 21 | 14 | 19 | 16 | 19 | 17 | 18 | 18 | 15 | 17 | 19 | 19 | 19 | 18 | 17 |
| Auto repair | 18 | 16 | 25 | 14 | 17 | 20 | 16 | 21 | 15 | 13 | 13 | 15 | 17 | 16 | 15 | 25 | 23 | 15 | 14 | 21 | 24 | 14 | 20 | 18 |
| Mini-bot | 17 | 13 | 26 | 14 | 18 | 15 | 12 | 20 | 15 | 15 | 15 | 15 | 16 | 16 | 21 | 27 | 24 | 14 | 14 | 18 | 14 | 24 | 18 | 16 |
| Gyro | 17 | 17 | 12 | 16 | 14 | 16 | 15 | 23 | 18 | **35** | 14 | 18 | 15 | 18 | 14 | 13 | 13 | 14 | 20 | 20 | 19 | 16 | 23 | 17 |
| Force field | 17 | 14 | 34 | 10 | 11 | 12 | 14 | 4 | 14 | 14 | 14 | 14 | 14 | 14 | 14 | 29 | **39** | 14 | 13 | 18 | **55** | 12 | 11 | 5 |
| Pontoon tires | 17 | 10 | 15 | 15 | 17 | 9 | 13 | 26 | **38** | 15 | 7 | 34 | 33 | 26 | 17 | 17 | 15 | 6 | 17 | 21 | 2 | 7 | 16 | 13 |
| Spring legs | 17 | 16 | 15 | 15 | 16 | 30 | 24 | 18 | 14 | 13 | 11 | 20 | 19 | 14 | 16 | 14 | 15 | 20 | 14 | 18 | 17 | 11 | 19 | 16 |
| Ballast tank | 17 | 18 | 16 | 15 | 16 | 7 | 14 | 22 | 30 | 14 | 11 | 26 | 25 | 15 | 15 | 16 | 14 | 8 | 15 | 19 | 14 | 14 | 19 | 17 |
| Fan | 17 | 21 | 11 | 13 | 13 | 15 | 17 | 9 | 21 | 18 | 14 | 17 | 18 | 17 | 15 | 12 | 12 | 14 | 16 | 20 | **48** | 15 | 15 | 9 |
| Hammer | 16 | 9 | **47** | 13 | 21 | 9 | 11 | 5 | 10 | 12 | 11 | 8 | 10 | 8 | 32 | **47** | **48** | 10 | 13 | 5 | 11 | 17 | 5 | 6 |
| Spikes | 16 | 12 | **36** | 13 | 18 | 14 | 12 | 16 | 13 | 12 | 13 | 12 | 13 | 11 | 20 | **36** | 31 | 12 | 13 | 11 | 13 | 13 | 13 | 14 |
| Sponsor ad | 16 | 18 | 12 | 14 | 14 | 15 | 16 | 23 | 19 | 14 | 14 | 17 | 18 | 18 | 13 | 12 | 13 | 15 | 13 | 20 | 16 | 16 | 20 | 17 |
| Decoy | 16 | 15 | 21 | 14 | 15 | 16 | 14 | 19 | 13 | 15 | 14 | 14 | 14 | 15 | 15 | 19 | 20 | 16 | 13 | 18 | 14 | 17 | 18 | 16 |
| Flotation | 16 | 10 | 12 | 14 | 15 | 13 | 12 | 17 | **34** | 11 | 12 | 28 | 30 | 11 | 15 | 16 | 13 | 10 | 12 | 18 | 12 | 11 | 16 | 14 |
| Magnet | 15 | 13 | 15 | 13 | 15 | 5 | 12 | 13 | 12 | **36** | 9 | 11 | 10 | 27 | 19 | 15 | 14 | 6 | **42** | 22 | 14 | 9 | 11 | 6 |
| Rotor | 15 | 16 | 11 | 13 | 14 | 13 | **36** | 8 | 19 | 13 | 14 | 27 | 18 | 13 | 14 | 11 | 12 | 14 | 12 | 19 | 13 | 13 | 11 | 7 |
| Overclock chip | 15 | 15 | 12 | 15 | 15 | 15 | 14 | 20 | 15 | 13 | 12 | 15 | 14 | 15 | 14 | 13 | 11 | 13 | 13 | 19 | 15 | 15 | 17 | 16 |
| Wedge | 14 | 13 | 14 | 14 | 18 | 12 | 14 | 18 | 13 | 14 | 12 | 14 | 13 | 13 | 17 | 15 | 14 | 11 | 14 | 21 | 13 | 13 | 16 | 16 |
| Bumper cage | 14 | 12 | 24 | 15 | 15 | 17 | 12 | 14 | 11 | 14 | 12 | 11 | 13 | 12 | 16 | 21 | 23 | 13 | 15 | 8 | 14 | 13 | 13 | 14 |
| Wings | 14 | 11 | 9 | 14 | 16 | 14 | **38** | 15 | 13 | 10 | 13 | 25 | 13 | 11 | 15 | 11 | 9 | 11 | 12 | 17 | 11 | 12 | 14 | 13 |
| Extra battery | 14 | 14 | 12 | 16 | 20 | 11 | 10 | 23 | 10 | 12 | 10 | 10 | 10 | 10 | 18 | 13 | 13 | 10 | 14 | 5 | 12 | 13 | 14 | **45** |
| Flywheel | 14 | 13 | 16 | 15 | 17 | 6 | 12 | 15 | 12 | 13 | 8 | 11 | 9 | 13 | 19 | 16 | 15 | 6 | 16 | 7 | 13 | 11 | 14 | **48** |
| Plow blade | 14 | 11 | 11 | 15 | 19 | 13 | 11 | 12 | 11 | 13 | 34 | 10 | 15 | 10 | 18 | 11 | 11 | 23 | 13 | 5 | 12 | 11 | 12 | 13 |
| Remote control | 13 | 14 | 11 | 12 | 14 | 15 | 14 | 12 | 14 | 13 | 15 | 15 | 16 | 14 | 13 | 12 | 12 | 15 | 12 | 17 | 13 | 14 | 12 | 7 |
| Armor | 13 | 10 | 31 | 14 | 16 | 9 | 9 | 6 | 9 | 12 | 10 | 7 | 8 | 7 | 17 | 27 | 33 | 8 | 13 | 3 | 10 | 9 | 7 | 12 |
| Counterweight | 12 | 9 | 19 | 15 | 33 | 8 | 7 | 5 | 8 | 15 | 8 | 5 | 7 | 6 | 26 | 20 | 19 | 7 | 14 | 1 | 9 | 8 | 5 | 11 |

## 2. Hot Potato: what each part does to speed on each surface

The same robots with and without the part, over 9 seconds from a standing start.

| Part | Tarmac | Mud | Ice | Water | Hill | Logs | Jumps | Conveyor | Side belts | Magnets | Lava |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sponsor ad | -1% | 0% | -1% | 0% | 0% | -1% | 0% | 0% | -1% | 0% | 0% |
| Extra motor | +19% | +1% | 0% | -20% | +26% | +17% | +18% | +5% | +64% | -28% | +22% |
| Big wheels | -5% | +44% | -3% | 0% | -39% | +72% | -13% | -3% | +14% | -2% | +13% |
| Grippy tires | -6% | +1% | +27% | -8% | -3% | -4% | -4% | +110% | +4% | +51% | -41% |
| Armor | -10% | -2% | 0% | -24% | -40% | -8% | -9% | -5% | +25% | -38% | -17% |
| Counterweight | -12% | -3% | +2% | -24% | -47% | -16% | -15% | -6% | +52% | -44% | -22% |
| Wedge | -5% | -1% | -1% | -9% | -17% | -13% | -4% | -2% | +19% | -2% | -13% |
| Extra battery | -7% | -1% | -4% | -20% | -29% | -7% | -4% | -3% | +18% | -31% | -14% |
| Suspension | -7% | +37% | -3% | -17% | -25% | +55% | +6% | -4% | +51% | -2% | +4% |
| Flotation | -7% | -1% | -7% | +30% | -16% | -5% | -4% | -2% | +6% | -2% | -8% |
| Spikes | -6% | -1% | -6% | -10% | -17% | -5% | -4% | -2% | +11% | -16% | -8% |
| Riser blocks | -1% | +1% | -1% | 0% | 0% | +201% | 0% | 0% | -14% | 0% | +15% |
| Pontoon tires | -10% | +1% | +12% | +42% | -13% | -7% | -7% | +56% | +12% | +25% | -44% |
| Plow blade | -9% | +33% | -2% | -14% | -34% | -8% | -5% | -5% | +36% | -27% | -14% |
| Spring legs | -5% | 0% | -2% | -13% | -17% | +190% | +10% | -3% | +36% | -1% | 0% |
| Bumper cage | -6% | -1% | -1% | -12% | -25% | +1% | -1% | -3% | +26% | -22% | -11% |
| Booster | +23% | -1% | +11% | +20% | +2% | +19% | +10% | -2% | -12% | -12% | -19% |
| Hammer | -8% | -1% | -5% | -19% | -34% | -7% | -7% | -4% | +16% | -30% | -14% |
| Wings | -6% | -1% | -2% | -9% | -18% | -5% | 0% | -2% | -3% | -1% | -8% |
| Magnet | -7% | -1% | +19% | -17% | -25% | -5% | -10% | +45% | +51% | +8% | -11% |
| Treads | -23% | +44% | +22% | -24% | -23% | -16% | -14% | +106% | +16% | +45% | +22% |
| Fan | +1% | 0% | 0% | +7% | -19% | 0% | -7% | 0% | +7% | 0% | +52% |
| Rotor | -3% | -1% | -5% | +7% | -20% | -4% | +6% | -1% | +2% | -1% | -7% |
| Solar panel | -2% | 0% | -6% | -6% | -7% | -2% | -1% | -1% | -1% | -1% | -5% |
| Decoy | -3% | 0% | -1% | -6% | -9% | -2% | -3% | -1% | +1% | -1% | -4% |
| Ballast tank | -3% | 0% | -2% | +35% | -9% | -2% | -4% | -2% | +43% | -1% | -4% |
| Mini-bot | -3% | 0% | -1% | -6% | -8% | -2% | -3% | -1% | 0% | -1% | -4% |
| Remote control | -3% | 0% | -1% | -6% | -12% | -3% | -2% | -1% | +1% | -1% | -4% |
| Water jet | -1% | 0% | -1% | +61% | 0% | -1% | 0% | 0% | -1% | 0% | -1% |
| Balloon | +2% | +1% | -4% | +14% | +33% | +4% | +3% | +2% | +21% | +2% | +11% |
| Slipstream sail | +3% | 0% | +1% | -2% | -8% | -2% | +3% | 0% | +2% | 0% | +1% |
| Oil dropper | -3% | -1% | -1% | -4% | -10% | -3% | -3% | -1% | +15% | -1% | -4% |
| Spike shooter | -5% | -1% | -2% | -7% | -18% | -5% | -5% | -3% | +24% | -14% | -8% |
| Mystery box | -3% | 0% | -1% | -7% | -9% | -2% | -2% | -1% | +5% | -1% | -4% |
| Nitro | +34% | -2% | +17% | +25% | -5% | +29% | +13% | -2% | +44% | -21% | -10% |
| Gyro | -3% | 0% | +22% | -8% | -8% | -3% | +1% | -1% | +94% | -1% | -4% |
| Force field | -3% | 0% | -2% | -6% | -13% | -3% | -3% | -1% | -1% | -1% | +70% |
| Flywheel | -7% | -1% | -3% | -17% | -25% | -5% | -9% | -4% | +51% | -23% | -11% |
| Grappler | +11% | -1% | 0% | +8% | +5% | -1% | +17% | +2% | +48% | +6% | +19% |
| Overclock chip | -3% | 0% | -1% | -6% | -8% | -3% | -2% | -1% | +4% | -1% | -4% |
| Auto repair | -3% | 0% | 0% | -6% | -8% | +7% | 0% | -1% | +13% | -1% | +12% |

## 3. Parts: raw changes to a plain box robot

In whole blocks, as the phones draw them. Blank means no change. A separate line where the mounting spot matters.
Every part adds 1 air drag. What a block is worth: Drive 10, Boost 10, Grip 0.1, Stability 0.1, Clearance 0.1, Rough ground 0.1, Soft landing 0.1, Lift 0.1, Water push 2, Toughness 10, Attack 3, Flip 0.1, Battery 10, Rolling drag 0.01, Air drag 0.01, Lava heat 0.1; the rest 1.

| Part (spots) | Rarity | Weight | Drive | Top speed | Boost | Grip | Stability | Clearance | Rough ground | Soft landing | Lift | Float | Water push | Toughness | Attack | Flip | Battery | Battery drain | Rolling drag | Air drag | Lava heat |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Plain box robot** |  | **10** | **12** | **18** | **0** | **9** | **10** | **5** | **3** | **0** | **0** | **9** | **11** | **10** | **0** | **0** | **10** | **4** | **2** | **2** | **10** |
| Sponsor ad (front, top front, top rear, rear, under) | common |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Extra motor (front, rear) | common | +4 | +7 | +3 |  |  | -1 |  |  |  |  |  |  |  |  |  |  | +4 |  | +1 |  |
| Extra motor (top front, top rear) | common | +4 | +7 | +3 |  |  | -4 |  |  |  |  |  |  |  |  |  |  | +4 |  | +1 |  |
| Extra motor (under) | common | +4 | +7 | +3 |  |  | +2 |  |  |  |  |  |  |  |  |  |  | +4 |  | +1 |  |
| Big wheels (wheels) | common | +2 | -2 | +3 |  |  | +1 | +3 | +3 |  |  |  | +5 |  |  |  |  |  | +1 | +1 |  |
| Grippy tires (wheels) | common | +1 |  |  |  | +4 |  |  |  |  |  |  |  |  |  |  |  |  | +3 | +1 | +4 |
| Armor (front, rear) | common | +5 |  |  |  |  | -1 |  |  |  |  |  |  | +8 |  |  |  |  |  | +1 |  |
| Armor (top front, top rear) | common | +5 |  |  |  |  | -5 |  |  |  |  |  |  | +8 |  |  |  |  |  | +1 |  |
| Armor (under) | common | +5 |  |  |  |  | +2 |  |  |  |  |  |  | +8 |  |  |  |  |  | +1 |  |
| Counterweight (under) | common | +6 |  |  |  |  | +5 | -1 |  |  |  |  |  | +3 |  |  |  |  |  | +1 |  |
| Counterweight (front, rear) | common | +6 |  |  |  |  | -2 |  |  |  |  |  |  | +3 |  |  |  |  |  | +1 |  |
| Wedge (front) | common | +2 |  |  |  |  | -1 | -1 |  |  |  |  |  |  |  | +14 |  |  |  | +1 |  |
| Wedge (rear) | common | +2 |  |  |  |  | -1 |  |  |  |  |  |  |  |  | +6 |  |  |  | +1 |  |
| Extra battery (front, rear) | common | +4 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  | +8 |  |  | +1 |  |
| Extra battery (top front, top rear) | common | +4 |  |  |  |  | -4 |  |  |  |  |  |  |  |  |  | +8 |  |  | +1 |  |
| Extra battery (under) | common | +4 |  |  |  |  | +2 |  |  |  |  |  |  |  |  |  | +8 |  |  | +1 |  |
| Suspension (under) | common | +3 |  |  |  |  | +2 | +2 | +3 | +10 |  |  |  |  |  |  |  |  |  | +1 |  |
| Flotation (front, rear) | common | +2 |  |  |  |  | -1 |  |  |  |  | +18 |  |  |  |  |  |  |  | +3 |  |
| Flotation (top front, top rear) | common | +2 |  |  |  |  | -2 |  |  |  |  | +18 |  |  |  |  |  |  |  | +3 |  |
| Flotation (under) | common | +2 |  |  |  |  | +1 | -1 |  |  |  | +24 |  |  |  |  |  |  |  | +3 |  |
| Spikes (front, rear) | common | +2 |  |  |  |  | -1 |  |  |  |  |  |  | +2 | +3 |  |  |  |  | +2 |  |
| Spikes (top front, top rear) | common | +2 |  |  |  |  | -2 |  |  |  |  |  |  | +2 | +3 |  |  |  |  | +2 |  |
| Riser blocks (under) | common |  |  |  |  |  | -1 | +2 |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Pontoon tires (wheels) | common | +2 |  | -1 |  | +2 | +1 |  |  |  |  | +11 | +1 |  |  |  |  |  | +2 | +1 | +4 |
| Plow blade (front) | common | +4 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Spring legs (under) | common | +2 |  |  |  |  | +1 | +1 |  | +5 | +3 |  |  |  |  |  |  |  |  | +1 |  |
| Bumper cage (front, rear) | common | +3 |  |  |  |  | -1 |  |  |  |  |  |  | +4 |  |  |  |  |  | +1 |  |
| Booster (rear) | uncommon | +2 |  |  | +9 |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Booster (top rear) | uncommon | +2 |  |  | +8 |  | -4 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Booster (under) | uncommon | +2 |  |  | +6 |  | +1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Hammer (top front) | uncommon | +4 |  |  |  |  | -4 |  |  |  |  |  |  |  | +10 |  |  | +1 |  | +1 |  |
| Hammer (front) | uncommon | +4 |  |  |  |  | -1 |  |  |  |  |  |  |  | +7 |  |  | +1 |  | +1 |  |
| Hammer (top rear) | uncommon | +4 |  |  |  |  | -4 |  |  |  |  |  |  |  | +4 |  |  | +1 |  | +1 |  |
| Wings (top rear, top front) | uncommon | +2 |  |  |  |  | -2 |  |  |  | +10 |  |  | -1 |  |  |  |  |  | +2 |  |
| Magnet (under) | uncommon | +3 |  |  |  | +3 | +2 |  |  |  |  |  |  |  |  |  |  | +1 |  | +1 |  |
| Treads (wheels) | uncommon | +4 | +1 | -4 |  | +5 | +1 |  | +3 |  |  |  | -2 |  |  |  |  |  | +4 | +1 | -4 |
| Fan (rear) | uncommon | +2 |  | +2 |  |  | -1 |  |  |  |  |  | +7 |  |  |  |  | +1 |  | +1 | -4 |
| Fan (top rear) | uncommon | +2 |  | +2 |  |  | -2 |  |  |  |  |  | +7 |  |  |  |  | +1 |  | +1 | -4 |
| Rotor (top front, top rear) | uncommon | +2 |  | +1 |  |  | -2 |  |  |  | +7 |  | +7 |  |  |  |  | +1 |  | +2 |  |
| Solar panel (top front, top rear) | uncommon | +1 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Decoy (rear) | uncommon | +1 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Decoy (top rear) | uncommon | +1 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Ballast tank (under) | uncommon | +1 |  |  |  |  | +2 |  |  |  |  | +6 |  |  |  |  |  |  |  | +1 |  |
| Mini-bot (rear) | uncommon | +1 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Mini-bot (top rear) | uncommon | +1 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Remote control (top front, top rear) | uncommon | +1 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  | +1 |  | +1 |  |
| Water jet (rear) | uncommon |  |  |  |  |  |  |  |  |  |  | +5 | +10 |  |  |  |  |  |  | +1 |  |
| Balloon (top front, top rear) | uncommon | -3 |  |  |  |  | +4 |  |  |  |  |  |  |  |  |  |  |  |  | +3 |  |
| Slipstream sail (top front, top rear) | uncommon | +1 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Oil dropper (rear) | uncommon | +1 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Spike shooter (front) | uncommon | +2 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Mystery box (front, rear) | uncommon | +1 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Mystery box (top front, top rear) | uncommon | +1 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Mystery box (under) | uncommon | +1 |  |  |  |  | +1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Nitro (rear) | rare | +3 |  |  | +12 |  | -1 |  |  |  |  |  |  |  |  |  |  | +2 |  | +1 |  |
| Gyro (front, rear) | rare | +1 |  |  |  |  | +6 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Gyro (top front, top rear) | rare | +1 |  |  |  |  | +5 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Gyro (under) | rare | +1 |  |  |  |  | +7 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Force field (top front, top rear) | rare | +1 |  |  |  |  | -1 |  |  |  |  |  |  | +12 |  |  |  | +2 |  | +1 | -5 |
| Flywheel (under) | rare | +3 |  |  |  |  | +2 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Grappler (front) | rare | +2 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Overclock chip (front, rear) | rare | +1 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Overclock chip (top front, top rear) | rare | +1 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Overclock chip (under) | rare | +1 |  |  |  |  | +1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Auto repair (front, rear) | rare | +1 |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Auto repair (top front, top rear) | rare | +1 |  |  |  |  | -1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |
| Auto repair (under) | rare | +1 |  |  |  |  | +1 |  |  |  |  |  |  |  |  |  |  |  |  | +1 |  |

Not in the table:
- **Solar panel:** charges 0.5 battery blocks a second in every event. With a flat battery the motors get only what it is making.
- **Flywheel:** a flat battery still gives 50% drive instead of 25%.
- **Grappler:** once per race, hooks the fastest robot within 3 m ahead, if it is faster than you, and matches its speed for 3 seconds.
- **Boosters:** firing takes 1.6 battery blocks a second, the same for nitro. With the motors, that is 5 times a plain robot's usual drain. Boosting on ice spins out all but the steadiest. The autopilot stops at 25 to 40% battery; a remote control can use it all.
- **Plow:** +2.2 m/s mud limit, and shoves 25% harder head-on.
- **Bumper:** takes 25% less damage and spends half as long stuck on logs.
- **Decoy:** drives itself, at 6 m/s, to a spot between its robot and the nearest rival. It takes any hit or flip that comes through it until its 90 hit points are gone; a top-front hammer blow is 30. Hits from another side get past it.
- **Mini-bot:** 10 damage every 1.5 seconds within 8 m.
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
- **Slipstream sail:** each rival up to 25 m ahead pushes as hard as 1 drive block, up to 4 rivals. Does nothing in fights, Tug of War or Long Jump.
- **Oil dropper:** with someone up to 18 m behind, spills a slick across the track, at most every 4 seconds. The next rival through spins for 2 seconds. Never on water. On Hill Climb the robot slides back down while it spins. Works in fights too, but not Long Jump or Tug of War.
- **Spike shooter:** every 6 seconds hits the nearest robot up to 12 m ahead, which loses 25% of its speed and runs on flat tires for 1.5 seconds. Treads and swimmers don't mind. In fights: 12 damage every 2 seconds.
- **Auto repair:** 4 toughness points a second in fights (10 to a block). Gets over flips, spins and being stuck twice as fast, and never stays on its back.
- **Sponsor ad:** a top-half finish pays three quarters of a place in points, and winning pays double with four or more robots. Win rates can't show that.
- **Mystery box:** each round, before the vote, it turns into a random uncommon or rare part that fits the spot.
- **Upgrades (★2):** ×1.5 effect for no extra weight. Can upgrade: Extra motor, Extra battery, Armor, Booster, Hammer, Wedge, Magnet, Fan, Spring legs, Wings.
- **Extra copies:** worth 100%, 60%, 40%, 30%, 20%. Can stack: Armor, Extra battery, Counterweight, Flotation, Spikes.

## 4. Robot bodies

Changes from the plain box.

| Body | Weight | Drive | Top speed | Boost | Grip | Stability | Clearance | Rough ground | Soft landing | Lift | Float | Water push | Toughness | Attack | Flip | Battery | Battery drain | Rolling drag | Air drag | Lava heat |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Boxy |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Lowrider |  |  |  |  |  | +4 | -1 |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Tower |  |  |  |  |  | -4 | +1 |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Dome | +1 |  |  |  |  |  |  |  |  |  |  |  | +2 |  |  |  |  |  |  |  |
| Skiff |  |  | -1 |  |  | +1 |  |  |  |  | +9 | +2 |  |  |  |  |  |  |  |  |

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

Hot Potato surfaces last 7 to 11 seconds. Between them the pack closes up to at most 2.5 m apart and every battery gets 8% back.

## 6. The parts you are dealt

- Starting crate: 6 common and 2 uncommon. Fit up to 3, at most one uncommon.
- Round 2: 4 common, 1 uncommon, 0 rare. Add or upgrade one.
- Round 3 and 4: 3 common, 1 uncommon, 1 rare. Add or upgrade one.
- Round 5 onwards: 2 common, 2 uncommon, 1 rare. Add or upgrade one.
- A body is three times as likely to be dealt the parts that suit it.
