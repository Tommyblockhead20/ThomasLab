# Toy Works · First 3D playtest

A standalone 2v2 lab for the existing party pack. The regular picker and deployed site do not include the prototype.

## Play on a local network

1. From this directory run `npm run factory` or double-click `Factory.bat` on Windows. Use Node 24 and, on a fresh checkout, run `npm ci` here once.
2. On the TV computer open the printed LAN link ending in `/party/#host`. Use the Wi-Fi or Ethernet address reachable from your phones. A localhost QR points back at the phone itself. Use only a trusted LAN. The lab listens on port 3198 by default and does not save rooms. Set `FACTORY_PORT` before starting to change it.
3. Scan the QR with a phone on the same network and enter a name. Fill four seats. For solo practice join one phone first, then open **Settings → +3 bots → Close** on the host. For a same-computer test use a separate browser profile or private window as the phone.
4. Use **Setup** to pick 3–5 minutes per match, 3–5 matches, and fixed or rotating partners. Defaults are three four-minute matches with fixed teams. Press **Start Toy Works**. Stop the lab with Ctrl+C.
5. To compare delays, change **Test delay each way** on a phone. It delays the Factory view and outgoing job submissions by 0, 500, 1000 or 2000 ms each. It does not throttle unrelated room traffic or simulate packet loss.

## First order

Try **Make Wheels** while your partner takes the rack chassis to Bay A. Choose the wheels for Bay A once offered, then ship the cart. The alternative tugboat needs a boiler. Locomotives need all three parts. The press makes wheels or boilers, so tell your partner which one you plan to make.

One choice schedules an entire trip. Each six-second window edits a trip that starts twelve seconds after that window opens. Tap another choice to replace it or tap the selected job again to cancel. Look at **Now** and **Next** before choosing the following trip. The available actions include projected machine output. A conflicting job may be blocked when the crews depart. The server rotates priority on conflicts. Bots take their jobs after the human choices.

Shipping before or exactly at closing earns the toy’s value. A match win pays two series points per teammate, a draw pays one, and a loss pays zero. A twelve-second break shows the scores and next crews. A network drop retains the seat. Use host pause while reconnecting. Removing a participant cancels the series and returns everyone to the lobby.

## Developer map

- `game/shared/factory/sim.ts` owns the part catalog, recipes, order sequence, capacity checks, job resolution, teams, standings and bots. Time is measured in integer trips. Add new ingredients with unique IDs. Current recipes take one of each listed part.
- `game/server/games/factory.ts` adapts the rules to the pack’s Room, including pausable deadlines, projections, scoped revisions, snapshots and one finish per series. Match IDs change on reset. Score comes only from server settlement.
- `game/src/games/factory/` contains the temporary TV and phone views. The controller offers legal job buttons. The TV loads Three.js on demand. FloorView supplies score and order cards, scene drives two camera views on one canvas, and models and workshop build the characters, cargo and machines. The numbered worker badge and crew emblem match the phone. Hosts without WebGL 2 fall back to the route strips.
- `extras/tools/factory-lab.ts`, `game/factory-lab/` and `game/shared/factory/lab.ts` install the lab catalog in isolated processes. Never call the lab registration function in a normal pack process. The launcher builds into `build/factory-lab/` and uses the pack server and UI.
- Run `node --import tsx --test extras/test/factory.test.ts` for fast rules and fake-clock Room tests. Run `npm run check` and `npm test` for regression checks. With a running lab, `node --import tsx extras/tools/factory-browser.ts` drives Edge using Playwright Core. Set `FACTORY_BROWSER` to another Chromium executable if needed. Set `FACTORY_SHOTS` to an existing directory to capture screen and phone images.

## Next playtest

The four-seat lab is the only playable lineup. Other counts have grouping tests only. The 3D workshops are a first visual pass. There is no practice tutorial, sound design pass or alternative cadence yet. The lab uses fixed six-second starts regardless of the pack's general pace and accessibility settings. Bots use one simple strategy.

Test three short matches with four people, one delayed phone per crew. Swap delays for the second game. Record the first unaided shipment time, blocked trips, missed choices and whether people follow their worker on the TV. Ask what they would do differently next match. Decide whether to keep the twelve-second lead before investing in art.

See [game design](../FACTORY_GAME_DESIGN.md) for the target and [feasibility review](../FACTORY_FEASIBILITY.md) for the original baseline.
