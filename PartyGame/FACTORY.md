# Toy Works

Toy Works is available in the party pack picker for two to sixteen players, in two to four crews of one to four: Mint, Copper, Plum and Sky. Left to itself the game gives two or three people a workshop each, then makes two crews up to seven people, then 4 × 2 for eight, 3 × 3 for nine, 4 × 3 up to twelve and 4 × 4 up to sixteen. The Crews setting asks for a number of crews instead. Empty spots go to relief bots, never more than one to a crew, and with rotating teams they change crews along with everyone else. Crews of four get orders faster and always have at least two open. The rules are in `game/shared/factory/crews.ts`. The normal settings support three to five matches at three to five minutes each.

### One person to a workshop

Two people play one against one, three play one against one against one. Working alone is lighter work: machines and belts are instant, whatever you make lands in your hands (so there is no Belt out stop), orders come 1.6 times further apart and wait 1.4 times longer. Turbo machines and the Second driver would do nothing, so the night shop doesn't sell them, and Twin tooling and the Dock chute are open from the first night. With bots that work at a person's speed, one worker earns about three quarters of what a pair does and is hardly ever late. Three people who pick two crews play two against one, and the one gets a relief bot. The rules hang on `alone()` in `game/shared/factory/sim.ts`.

## Manual controls

The TV names each station and lists the parts on each order. These names match the destination pad on the phone. The lower third of the phone stays a destination pad. Tap to walk, then use the upper panel to interact with the station after your worker arrives. Each walk starts on server receipt. You can send one command at a time, and walking never picks up, drops, or processes an item. Use the upper panel for those actions and for tool minigames.

During setup, every station sits on an 8 × 6 grid (belts take three squares). Tap or drag any piece to a marked square, or select it and use the arrow keys; dropping a single-square piece onto another swaps them. A layout is allowed when every station keeps an open square beside it (each belt end too) and those squares join into one walkway. Select a belt to rotate it or, overnight, move the ⚡ driver to it. If humans on a team submit different layouts, the team votes before starting.

The pre-controller snapshot is `backups/Toy-Works-Staggered-Orders.zip`.

## Next day: the night shop

After each day a crew is paid gears (4, plus 1 for a day with no late orders and 1 for being behind) and spends them together on six cards, two from each shelf: Machines, Floor and Shop front. Anyone in the crew can buy or return a card until the night ends. Gears left over are kept. A crew where nobody touches the shop has its gears spent for it. Upgrades last for the rest of the match, build on each other, and stand on the workshop floor. The rules are in `game/shared/factory/upgrades.ts`, the models in `game/src/games/factory/decor.ts`, and `npx tsx extras/tools/factory-upgrades.ts` measures what each one is worth.

The opening tour (`game/shared/factory/tour.ts`) acts out one order on the real floor while Rita explains it.

## Starting workshop

| Setting | First shift | What changes |
| --- | --- | --- |
| Starter | 2 tools, 2 raw materials, 2 recipes | The sled uses two saw-cut timber blanks. The cart adds stamped metal wheels. The press and assembly use two positions. |
| Standard | 4 tools, 3 raw materials, 9 recipes | Start with the lathe and bender, plus two- and three-part orders. |
| Expert | 6 tools, 5 raw materials, 15 recipes | Start with every tool and the quickest order cadence. |

The workshop grows by one tool per shift until all six are available. The recipe pools grow with it. The staged unlocks are the lathe, bender, molder and sewing machine.

Each crew starts with a single order. Both crews receive the same seeded sequence at the same times. A new customer arrives every 72–84 seconds in Starter, 54–66 seconds in the initial Standard shift, or 42–54 seconds in Expert. Shipping never advances the order schedule. Junior workshops give customers more patience. Three-part toys get 24 extra seconds. Orders disappear at their deadline and each costs the crew 2 revenue, even when the score is already zero. New orders stop 78 seconds before closing. After the last arrivals settle, any orders still open cost the same late fee. Between shifts in Next Day mode, open tickets and their remaining time carry over.

Ship a toy against the oldest matching order. The oldest order overall pays a one-point priority bonus, and early deliveries earn up to two more. A toy with no matching live order earns zero.

## Recipe audit

The opening sled uses a saw-cut chassis and a separate pair of saw-cut wooden runners. The cart uses the same chassis with pressed metal wheels. They each use two parts and thirteen action submissions from empty floor to shipment.

The tugboat and locomotive use a lathe-turned smokestack. The fishing rod uses a purpose-made turned blank with a bent metal hook. The helicopter uses a pressed rotor and bent landing skids. The windmill combines a turned tower, pressed sail hub and sewn canvas sail. These are simplified toy-manufacturing chains sized for the tools on the floor.

Saw work uses two unordered marks and a push-and-return stroke. The press and molder use unordered pins and a lever. Turning uses three independently adjusted widths, while bending and sewing use ordered settings. Three-part toys require an extra part's production and delivery before the same assembly steps.

## Play the current project on Windows

Use **SuperPack.bat** in this `PartyGame` folder as the permanent launcher for the working copy. It rebuilds the browser files from the current source before serving the full game picker. Close the running window and relaunch it to pick up edits. Run `SuperPack.bat local` for Wi-Fi play without a public tunnel. On first use, the launcher installs missing project dependencies.

## Standalone backups

Keep dated playable ZIPs in the backup folder. The ZIPs preserve earlier versions and are separate from the working copy. To play one, extract it and run **Play Party Pack.bat**. The TV screen opens by itself in Edge; scan its QR code with phones on the same network. Keep the launcher open during play. The package includes the Windows runtime, server, and browser files. It runs locally without Git or an npm installation.

If the server stops by itself, the launcher starts it again (five times at most) and the TV reconnects to the same room, back in its lobby. Trouble is written to `saves/logs`: one journal per game, `errors.txt`, and the reports saved from the TV's Fix it panel.

To package the full lobby and all current games, run `node extras/tools/factory-portable.mjs NAME --pack` from the repository root after installing the development dependencies. ZIP the resulting folder in `backups/`. Add `--small` for a ZIP under 3 MB that fits in chat apps: it fetches Node from nodejs.org on its first start. Pick a fresh name for each snapshot.

## Workshop layout and development

The default layout points both outputs inward. The route starts at the worker’s previous destination, includes the walk to the pickup and ends at the delivery station. Workers walk the open squares, cutting corners only where both neighbours are free. Any move changes the route. Allow travel time when assigning stations to teammates.

## Development

Use `npm run factory` for the standalone development lab. Run `node --import tsx --test extras/test/factory.test.ts` to test the simulated workshop and its Room integration. With the lab running, use `node --import tsx extras/tools/factory-browser.ts` for an Edge smoke test. Set `FACTORY_PORT` for both commands when using a custom port.

The catalog, production rules, order schedule and bot decisions live in `game/shared/factory/sim.ts`. Profiles and work validation live in `game/shared/factory/work.ts`. The server owns the clock and jobs in `game/server/games/factory.ts`. Controller and host displays live in `game/src/games/factory/`.
