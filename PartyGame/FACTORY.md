# Toy Works · Hands-on production and overnight refits

A standalone 2v2 lab for the existing party pack. The regular picker and deployed site do not include the prototype.

## Play on a local network

1. From this directory run `npm run factory` or double-click `Factory.bat` on Windows. Use Node 24 and, on a fresh checkout, run `npm ci` here once.
2. On the TV computer open the printed LAN link ending in `/party/#host`. Use the Wi-Fi or Ethernet address reachable from your phones. A localhost QR points back at the phone itself. Use only a trusted LAN. The lab listens on port 3198 by default and does not save rooms. Set `FACTORY_PORT` before starting to change it.
3. Scan the QR with a phone on the same network and enter a name. Fill four seats. For solo practice join one phone first, then open **Settings → +3 bots → Close** on the host. For a same-computer test use a separate browser profile or private window as the phone.
4. Use **Setup** to pick 3–5 minutes per match, 3–5 matches, and one of three series modes. Pick **Same teams**, **Rotate partners** or **Next day · same teams**. Defaults are three four-minute matches with fixed teams. Press **Start Toy Works**. Stop the lab with Ctrl+C.
5. To compare delays, change **Test delay each way** on a phone. It delays the Factory view and outgoing job submissions by 0, 500, 1000 or 2000 ms each. It does not throttle unrelated room traffic or simulate packet loss.

## Arrange the workshop

Fresh matches give each player 18 seconds to edit their own map. **Move lines** swaps the two assembly lines. **Move rack** swaps the storage rack and the dowel bin. Rotate either line 180° to reverse its belt. Arrows point toward the finished toy. Workers load at the tail and collect at the head. The machines and shipping dock stay fixed. Each edit immediately updates the phone and sends a complete proposal. The TV shows the starting layout during editing.

Identical layouts skip voting. When a crew has different proposals, the TV and phones show the choices for ten seconds. Tap a map to vote or change your vote. The server chooses randomly among tied leaders, including when nobody votes. Bots defer to their human teammate. Both factories start together. The winner appears during the planning countdown.

The default layout points both outputs inward. The route starts at the worker’s previous destination, includes the walk to the pickup and ends at the delivery station. Two center counters leave three crossings between aisles. Moving the rack, swapping lines and rotating a belt all change the route. Compare the times on your phone before choosing who goes where.

## Ticket queue

Each crew has four active tickets. A and B use the conveyor lines. C and D use fixed work counters. Either partner can fit a part to an open ticket, leave it there for the other player and ship the finished kit. The counters hold the parts for their own orders. Use the rack for loose stock.

Read the queue left to right, top to bottom. Ship the gold ★ ticket to earn one extra point. The displayed price includes the bonus. You may ship any other ready ticket for base value. Simultaneous deliveries settle oldest first, so shipping the two oldest together can earn both bonuses. New tickets enter at the back. Both crews see the same sequence regardless of which station they clear first.

## First order

Try **Make Wheels** while your partner takes the rack chassis to Bay A. Choose the wheels for Bay A once offered. Each part needs its own fitting job. Watch the parts travel into the enclosure, then ship the cart from the end nearest the dock. Amber means assembling. Green means ready. The phone highlights jobs for open orders after accounting for expected stock. Open **All parts, storage & recycling** to prepare the next toy early.

## Round one · Classics

| Toy | Saw · timber | Lathe · wooden dowel | Press · sheet metal | Revenue |
| --- | --- | --- | --- | --- |
| Cart | Chassis | — | Wheels | 3 |
| Tugboat | Hull | Boiler | — | 3 |
| Rocket | — | Body | Fins | 3 |
| Locomotive | Chassis | Boiler | Wheels | 5 |
| Airplane | Wings | Body | Propeller | 5 |

These are miniature toys. The boiler is a turned wooden imitation, the wheels are stamped discs and the enclosure supplies paint, axles and fasteners. Each two-tool pairing occurs once. The two larger kits share no parts with each other. Each tool has four operations per complete set of five orders. Each crew draws all five before reshuffling. A free chassis saves one saw job at opening.

## Later rounds

The bender wraps metal strip around a die. Tap its three numbered positions in order on the phone. Hooks serve the crane (chassis, wheels, hook) and fishing rod (body, hook). Runners act as sled rails (chassis, runners) and helicopter landing skids (body, propeller, runners). Three-part kits pay five, two-part kits pay three.

| Round | Set | Toys |
| --- | --- | --- |
| 2 | Rescue | Crane, cart, helicopter, tugboat, fishing rod |
| 3 | Snow day | Sled, rocket, tugboat, helicopter, crane |
| 4 | Lakeside | Fishing rod, locomotive, sled, crane, rocket |
| 5 | Air show | Helicopter, sled, cart, airplane, fishing rod |

Both teams get the same set. Each full set from round two uses each machine three times. Actual demand depends on order sequence, starter inventory and player choices. In **Next day**, the overnight refit replaces the fresh setup. Open orders stay in place until shipped, then replacement orders draw from the new set. Parts for unfinished kits remain available.

## Manual work

Each worker keeps their number and helmet for the whole series. Match the phone badge to the worker on the TV. Choose a job, then mark two cuts on the timber, match three dowel widths on the lathe, set the three press pins or tighten three bolts in the indicated order. Lathe taps cycle widths from 1 through 3. On other tools, tap again to undo. Only the committed pattern travels over the network. If the timer rolls over, continue the same task while it remains possible. A wrong pattern can be revised within the window. Otherwise it costs one trip and leaves the parts intact. Shipping, recycling and storage are direct buttons. Practice bots do not have to solve patterns.

Each six-second window edits a trip that starts twelve seconds after that window opens. Tap another choice to replace it or tap the selected job again to cancel. Look at **Now** and **Next** before choosing the following trip. The available actions include projected machine output. A button’s time is the number of seconds the job reserves, rounded up to whole six-second windows. Walk time is based on route length at 2.65 scene units per second plus one second of handling. Extra time within the final window is spent at the destination. Long trips reserve the worker until arrival. A projected busy window shows a countdown instead of accepting a second job. A conflicting job may be blocked when the crews depart. The server rotates priority on conflicts. Bots take their jobs after the human choices.

Shipping before or exactly at closing earns the toy’s value. In the first two modes, each shift starts fresh. A match win pays two series points per teammate, a draw pays one, and a loss pays zero. A twelve-second break shows the scores and next crews. A network drop retains the seat. Use host pause while reconnecting. Removing a participant cancels the series and returns everyone to the lobby.

## Next day

Keep the same crew, stock, unfinished production, open orders and cumulative revenue over 3–5 days. The higher lifetime revenue wins. Between days the crew gets 24 seconds to refit. Each teammate can also place a power driver that saves one assembly cycle on the selected line. The same proposal and voting rules apply. The driver becomes available after day one. The saw, lathe, press and dock stay put. The line swap changes where the worker goes and where the orders appear. Routes use the selected layout. A different featured toy pays one extra point each day starting on day two.

## Travel playtest

In 200 four-minute simulations (40 seeds for each set, rotating layout flags, two bots per crew), teams shipped 7–9 toys. Depending on the set, 42–53% of jobs took more than one window. Bots do not solve manual tasks. Test whether players can divide the floor to beat those routes and whether longer assignments create too much idle time. Tune the walking speed before adding progression systems.

## Developer map

- `game/shared/factory/travel.ts` computes pickup and delivery paths, travel time and arrival windows for both server projections and real departures. The TV follows the paths sent by the server.

- `game/shared/factory/sim.ts` owns the part catalog, recipes, order sequence, capacity checks, job resolution, teams, standings and bots. Time is measured in integer trips. Add new ingredients with unique IDs. Current recipes take one of each listed part.
- `game/server/games/factory.ts` adapts the rules to the pack’s Room, including pausable deadlines, projections, scoped revisions, snapshots and one finish per series. Match IDs change on reset. Score comes only from server settlement.
- `game/src/games/factory/` contains the temporary TV and phone views. The controller offers legal jobs. `shared/factory/work.ts` defines blueprint targets and verification. `Tasks.tsx` keeps unsubmitted taps on the phone. The TV loads Three.js on demand. FloorView supplies score and order cards, scene drives two camera views on one canvas, and models and workshop build the characters, cargo and machines. The numbered worker badge and crew emblem match the phone. Hosts without WebGL 2 fall back to the route strips.
- `extras/tools/factory-lab.ts`, `game/factory-lab/` and `game/shared/factory/lab.ts` install the lab catalog in isolated processes. Never call the lab registration function in a normal pack process. The launcher builds into `build/factory-lab/` and uses the pack server and UI.
- Run `node --import tsx --test extras/test/factory.test.ts` for fast rules and fake-clock Room tests. Run `npm run check` and `npm test` for regression checks. With a running lab, `node --import tsx extras/tools/factory-browser.ts` drives Edge using Playwright Core. Set `FACTORY_BROWSER` to another Chromium executable if needed. Set `FACTORY_SHOTS` to an existing directory to capture screen and phone images.

## Next playtest

The four-seat lab is the only playable lineup. Other counts have grouping tests only. The 3D workshops are a first visual pass. There is no practice tutorial, sound design pass or alternative cadence yet. The lab uses fixed six-second starts regardless of the pack's general pace and accessibility settings. Bots use one simple strategy.

Test three short matches with four people, one delayed phone per crew. Swap delays for the second game. Record the first unaided shipment time, blocked trips, missed choices and whether people follow their worker on the TV. Ask what they would do differently next match. Decide whether to keep the twelve-second lead before investing in art.

See [game design](../FACTORY_GAME_DESIGN.md) for the target and [feasibility review](../FACTORY_FEASIBILITY.md) for the original baseline.
