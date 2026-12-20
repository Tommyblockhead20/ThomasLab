# Factory game feasibility and integration plan

## Executive summary

**Proceed with a four-player experiment. Hold off on building an era catalog or promising 16-player play.** The existing pack can own the room, networking, identity, game selection, host controls and results. The new work is a small production simulation, a phone controller that makes delayed commands feel deliberate, and a TV renderer. The biggest uncertainty is whether teammates enjoy coordinating the next few jobs while their current jobs run.

Start with **2v2 in two identical toy workshops**, a shared schedule of orders that each team can fulfill independently, and one visible worker per person. Give players a choice worth discussing immediately. Do we use our last wheels for the cheap cart now, or save them for the locomotive while someone makes a boiler? Make the answer visible as workers haul parts, a press stamps wheels and finished toys roll onto a dispatch track.

Use **scheduled work with a short editable queue**, server authority and a common planning horizon. Keep Socket.IO. Try plain Three.js on the host only after testing the interaction with cheap 2D stand-ins. Fund one beautiful workshop if mixed-delay pairs can play fairly, new players can explain their contribution, and groups ask for a rematch. If those tests fail, change the cadence or recipe choices before adding content.

**Evidence boundary.** This is a source review of the local ThomasLab working tree at base commit `bf92a4a`. The findings below describe files on disk. No build, tests, live deployment checks, performance measurements or playtests were run. All proposed timings, scores, budgets and acceptance thresholds are starting hypotheses. Paths in the findings are relative to [PartyGame/](PartyGame/) unless marked as repository root.

## What the repository actually provides

### Source and deployment

- **Check source control first.** In this checkout, Git lists `PartyGame/` as untracked, including its manifest and game source. Root [`.gitignore`](.gitignore) ignores generated `party/`. The working copies of [pages.yml](.github/workflows/pages.yml) and [stage-pages.mjs](scripts/stage-pages.mjs) also have local edits. A fresh checkout of this HEAD alone cannot reproduce the pack reviewed here. Confirm the intended source of truth before feature work. Preserve unrelated edits, review the source, lockfile, tests, required data and deployment files explicitly, exclude secrets, saves, logs, dependencies, builds and dated backups, then verify a clean checkout. Do not stage the whole directory indiscriminately.
- [package.json](PartyGame/package.json), [tsconfig.json](PartyGame/tsconfig.json) and [vite.config.ts](PartyGame/vite.config.ts) describe strict TypeScript, ESM, React 19, Vite 7, Express 5, Socket.IO 4 client/server, QR generation, dotenv and a word list. No 3D engine is declared in the pack. Vite uses `game/` as root, relative URLs and separate React/network chunks. Its build **empties and replaces** root `party/`. tsup builds the Node 22 target into `build/server/`. The workflow and Dockerfile use Node 24. Never edit generated bundles, `_site/`, or `backups/` to add a game.
- The [README](PartyGame/README.md) and root landing copy understate the current range. [shared/pack.ts](PartyGame/game/shared/pack.ts) names Thomas’s Complete Super Pack. [shared/games.ts](PartyGame/game/shared/games.ts) and both registries contain **ten** entries. Who Knew?, Barely Drawn and Plotpourri allow 2–16, Zoning Out 1–12, Seektopia 2–6 and King of the Skill (`kingskill`) 2–10. Use executable metadata for eligibility.
- The Pages job runs npm CI, tests and build with `PARTY_SERVER_URL` passed as `VITE_PARTY_SERVER_URL`. Staging excludes source, copies the built party tree and checks entry assets. [extras/DEPLOYMENT.md](PartyGame/extras/DEPLOYMENT.md), `extras/Dockerfile` and `extras/compose.yml` describe a separate long-running Node service, optionally serving the client under `/party/`, with a persistent room volume, port 3002, HTTPS proxy, WebSocket forwarding, allowed origins and `/health`. Static Pages alone cannot host rooms. [src/net.ts](PartyGame/game/src/net.ts) normally prefers the configured URL, then a validated query override, local 5175 → 3002, then same origin. Seektopia local mode overrides these. Test lazy chunks and models under the real subpath and phone QR origin.

### How a game travels through the pack

| Step | Verified behavior and integration consequence |
|---|---|
| Connect | [server/app.ts](PartyGame/game/server/app.ts) creates four-letter consonant codes and a host token. [HostApp.tsx](PartyGame/game/src/screens/HostApp.tsx) presents the QR and resumes the screen. [PhoneApp.tsx](PartyGame/game/src/screens/PhoneApp.tsx) joins by code/name and resumes a saved seat. `net.ts` stores host and player sessions separately in local storage. Use separate browser contexts for test phones. |
| Identity | [Room.addPlayer/resume](PartyGame/game/server/framework/room.ts) assign an ID, secret token, avatar and color, reject duplicate names and locked/full joins, and bind the resumed seat to its new socket. The first human gets VIP controls. The `act` handler checks the current socket. Key workers by player ID. Never accept a claimed team, score or identity from the phone. |
| Select | [shared/types.ts](PartyGame/game/shared/types.ts) defines `GameId` and `Snapshot`. `GAMES` supplies rules, palette, player and time ranges, settings and pace. `Room.fits`, picks, host cards and VIP start controls rely on min/max ranges. `experimental` displays a badge and does not exclude random picks. |
| Start | `Room.start()` marks all seats participating, checks the range, resets scores, increments `gameSeq`, starts logging, then calls [MODULES](PartyGame/game/server/games/index.ts) with `makeContext()`. Disconnected seats can count. Validate supported lineups and readiness before changing stage. Throwing from a constructor is too late for normal eligibility checks. |
| Play | [Game, GameContext and BaseGame](PartyGame/game/server/framework/game.ts) provide `action`, `screenView`, `playerView`, seeded RNG, scores, timers, narration, effects, bots and optional lifecycle hooks. [CLIENT_GAMES](PartyGame/game/src/games/index.ts) maps IDs to React Screen/Phone components. Host `Stage` supplies title, join code, timer and pause overlay. The phone keys its game by `gameSeq`. Views are loosely typed at the boundary. Define typed factory views and validate inputs. |
| Send | `getNet().act(type,data)` sends an acknowledged `act` request. Default timeout is 8 s. The client refuses disconnected sends. Server defaults include a 64 KiB incoming packet limit, 40-token burst and 25 tokens/s refill per socket, 10 s ping interval and 8 s timeout. `Room.action` handles reserved actions, checks participation/pause, then calls the game. `'private'` refreshes only the sender, otherwise the room publishes. |
| Publish | `Room.publish()` coalesces within a pending `setImmediate`. `flush()` builds a snapshot per screen and connected phone, plus bot views for grants. Each includes roster, settings, votes, timer and role-specific view. `grantFrom` walks views for drawing access. [seektopia-wire.ts](PartyGame/game/shared/seektopia-wire.ts) has a game-specific codec. This is full-state fan-out with repeated work, not a fixed-rate network loop. |
| Interrupt | `disconnect` retains the seat. `activeIds()` counts it for 20 seconds after detection. Expiry triggers a publish, not removal. `removePlayer` calls `onLeave`. Late joins see waiting until the next game. `Room.save/restore` restores an interrupted game to the lobby. [server/index.ts](PartyGame/game/server/index.ts) defaults to 30 idle minutes and 200 rooms. That cap says nothing about sustainable simulation load. |
| Finish | `Room.finish` rounds individual scores, ranks ties equally, optionally credits every first-place player, emits awards, recap and private stats, clears scheduled tasks and enters results. `stopGame` separately calls `dispose` and clears timers, pads and grants. Explicitly stop game work at finish too. `toLobby` and restart must leave no old jobs or render loops. |

**Compatibility verdict.** Keep the pack shell and server process. Reuse [scheduler.ts](PartyGame/game/server/framework/scheduler.ts), [rng.ts](PartyGame/game/shared/rng.ts), `src/ui/settings.tsx`, `common.tsx`, `GameStats.tsx`, `fx.tsx` and `src/audio.ts` where appropriate. [Plotpourri](PartyGame/game/server/games/plothand.ts) demonstrates `assignTeams` with pair history and developer pins. Its preference for at least three teams of 2–4 is game-specific. [Seektopia](PartyGame/game/server/games/seektopia.ts) shows a pause-aware clock, cancellable 180 ms wake-ups and publishing on change. Borrow the pattern without copying its tick rate or atlas protocol.

## Proposed first playable game

**One series, two equal workshops, four people.** Each crew sees the same two open order cards and the next card. Replace completed cards from identical indexed lanes so one crew cannot take another’s opportunity. Publish lane values and the preview to both sides. No hidden random modifiers. Play 3–5 matches of 3–5 minutes, keeping teams or rotating partners. Default to three four-minute matches with one guided delivery before the series. See [the gameplay brief](FACTORY_GAME_DESIGN.md) for scoring and rotation. Try six-second starts with a twelve-second planning horizon first. The synchronized twelve-second cycle below is the comparison condition.

| Station | First recipes | Decision it creates |
|---|---|---|
| Stock rack | Unlimited timber and metal blanks | Which input should I carry next? |
| Saw | Timber → chassis | Prebuild chassis or clear the bench? |
| Press | Blank → wheel pair **or** boiler | Both routes need the same press. Reserve its next run together. |
| Assembly bench | Chassis + wheels → cart. Chassis + boiler → tugboat. Chassis + wheels + boiler → locomotive. | Ship a simple order or hold parts for a larger one? |
| Dispatch track | Carry a matching toy to an open order | A visible departure confirms team points. |

Begin with one load per worker, two visible buffer slots per machine, and a shared overflow rack with a deliberate return action. A job covers pickup, travel, deposit and automatic start if eligible. Machines finish unattended. A teammate can collect the output. Give each transfer a predictable duration and show blocked outputs before commitment. Start with one cycle per transfer, processing in parallel for one cycle once loaded. Let the last ingredient trigger the selected assembly. Tune against measured idle time. Never require both humans to tap together.

Try **3 / 3 / 5 points** for cart, tugboat and locomotive. Count only dispatched orders by the final settled cycle, accept shared victories, and show the last feasible departure well in advance. Give a free way to return unwanted parts so a full buffer cannot end play. Check whether the three-input product dominates by measuring points per worker action and per occupied press cycle. If teams repeat one route, adjust the order mix or values before adding machines. No individual point rewards for sniping the final delivery.

### Competitive alternatives

| Format | Why or when to use it | Principal risk |
|---|---|---|
| Identical private lines and orders | Best first comparison. Put workshops on one common plinth, with a central scoreboard and separate tracks. | Parallel play can feel solitary. Announce lead changes and compare completed toys at breaks. |
| Shared target, independent credit | Try simultaneous quotas for a featured product, announced several cycles ahead. Both teams can earn the bonus. | One mandatory recipe may erase interesting choices. |
| Independent orders | Later use cost-matched decks, then swap decks in a return leg. | Equal product counts can hide very different bottlenecks. |
| Shared floor, scarce stock or exclusive contracts | Experiment with simultaneous sealed allocation, equal allotments or rotating priority. | Movement blocking, griefing and fastest-packet wins undermine the premise. Avoid live grabs. |
| Investment or changing prices | Later offer one equal-budget choice at intermission, such as faster press versus larger buffer. Forecast prices publicly. | Reinvesting score compounds an early lead. Hidden catch-up rules obscure skill. |

**Keep the pressure in choosing what to make together.** The first escalation should be a change in demand announced ahead of time. Random failures, shared power, maintenance, precision minigames and permanent upgrades add instructions before proving a need. Test batch versus single runs or a single switchable conveyor only if repeated hauling gets dull. Automation should create a new routing decision and leave every worker useful.

## Controls and fairness under delay

### What the player does

Show a fixed phone diagram matching the TV station arrangement, with the player’s badge, held part, current task and **Next** slot. Tap a part, then one of the lit destinations. When there is only one sensible destination offer a single big shortcut such as “Take wheels to bench”. Show the toy silhouette and missing pieces on both displays. Highlight a teammate’s intended job as tentative. Support replacing the next job and optionally naming a fallback. Avoid drag precision, tiny menus, long presses and mandatory text entry.

On touch, highlight the route and vibrate locally if enabled. Distinguish dotted **sending**, solid **queued**, animated **working**, and **blocked** with an icon and a next choice. Only the server confirms inventory and points. [useSend](PartyGame/game/src/ui/common.tsx) holds a busy flag across the request and celebrates after acknowledgment. Keep it for ordinary buttons. Build a factory-specific pending-intent hook over `getNet().act` so revising a plan never waits for the previous round trip.

| Scheme | Evaluation |
|---|---|
| Joystick or step-by-step arrows | Repeated corrections and time lost per command favor fast links. Reject for competitive play. |
| Tap a floor location | Auto-navigation removes steering, but stopping near the wrong machine creates a second delayed correction. Snap to station and show the intended verb. |
| Station-to-station jobs with automatic arrival action | Recommended. The worker visibly performs the player’s choice. Use authored paths and allow passing through teammates. No physics or collision priority. |
| Continuous short queue | Most promising alternative if the common cadence feels slow. Test one running and two future tasks, with fixed start slots and preannounced outputs. Watch for faster replanning on low-delay phones. |
| Whole-product orders or long scripting | Useful for accessibility experiments. Automatic end-to-end fulfillment risks leaving players watching. |

### A testable timing contract

Treat “2 seconds” conservatively as **up to 2 s in each direction**, including the TV link. Also measure the easier 2 s round-trip case. A queue alone cannot equalize late information, lost packets or unpredictable stalls.

1. At server time 0, commit the current jobs. Publish their deterministic outcomes, projected free slots and next choices together. During the animation players plan the following jobs. Reveal no new competitive information until the next boundary. Teammate previews are advisory, never reservations won by arrival order.
2. Allow six seconds of ordinary planning after receiving that cycle’s state. With 2 s down, a decision at local +6 s reaches the server by cycle second 10 with 2 s up. Commit at second 12, leaving 2 s for jitter and processing. Use the same visible interval for all players, anchored to first receipt of that cycle, never reset by duplicate snapshots. Keep the final seconds lively with tool motion, handoffs and dispatch. Do not reward sending early.
3. At the common boundary take the highest valid revision per worker for that cycle. Resolve simultaneous claims from the same projected state, using rotating within-team priority and a declared fallback. Apply machine completions, transfers, starts and scoring in a documented stable order. Never consume the same part twice. A late change leaves the last accepted plan intact. Show a miss explicitly and offer to resubmit for a legal future slot. Do not silently carry a stale job forward.
4. Give the final cycle exactly the same allowance. Do not award fastest completion, accept client timestamps as proof, extend one side independently, or alter scores by estimated ping. A client can ignore a soft UI cutoff, so withhold opponent plans and any late-breaking advantages until settlement. Monitor misses and offer a common pause or replay for sustained disruption. No claim of fairness outside the tested envelope.

The cost is real. A player choosing immediately might wait almost 12 seconds and two delayed teammates may see each other’s plans too late. Measure both idle time and duplicate work. Have players call out intentions in the room. Compare the fixed cycle against overlapping shorter starts with one extra queued job, and a slower simultaneous plan/reveal mode if unfairness remains. If neither feels active, reduce decisions per product or change the interaction before commissioning art.

### Protocol, recovery and clocks

- Keep the existing `act`/reply and `snapshot` channels. Send a bounded `factory:plan` with `gameSeq`, cycle, revision, job IDs/arguments and optional fallback. Send a higher revision for cancellation. Validate enums, integer bounds, ownership, resources and target cycle on the server. Reject stale games, old cycles and conflicting duplicate payloads. Cache recent outcomes per seat and cycle. Resending the same revision is harmless. Revalidate at execution.
- An OK reply means receipt. Echo accepted revision, queue, last resolution and a monotone state version in the private view. Ignore superseded replies. Do not require new structured returns from `Room.action`. On an ambiguous timeout, reconcile from a snapshot before retrying the same still-open revision. [Socket.IO delivery semantics](https://socket.io/docs/v4/delivery-guarantees/) preserve order but default to at-most-once arrival. A missing acknowledgment does not prove a job failed.
- `net.ts` estimates skew as snapshot time minus receipt time, which includes transit delay. Never use that estimate to settle jobs. Use `ctx.now()` and a cancellable `ctx.after` for the next boundary. Advance due events before admitting an action, even after a delayed callback. Derive deadlines from the previous boundary, avoid cumulative drift and suspend play on major server stalls. Freeze animation on pause and rebase it on resume. A small round-trip clock sample can improve cosmetics if needed.
- Use `BaseGame.go` for briefing and recap. Keep production on a game-managed clock with its own countdown. `Room.host('advance')` fires a shared phase timer first. Make advance/skip harmless during scored work, and either disable extend or add whole cycles for everyone. Apply the pack’s accessibility scale to planning consistently, preserving a minimum transport margin. Keep `phase` stable within a shift so host scene transitions do not replay on every job.
- A disconnected worker completes committed work, then parks with recoverable inventory. Rebuild from the latest view on resume, including accepted revisions. Do not let rejoining reset the cycle. Distinguish a detected disconnect from explicit removal. On `onLeave`, release future claims and return carried stock once. If play becomes uneven, offer a mutual pause and restart or an exhibition finish. Do not silently add a strong bot. A server restart returns to lobby under current persistence rules.

## Simulation and expandable content

The following are proposed locations under `PartyGame/game/`. Keep this boundary small enough to test without React, sockets or WebGL.

| Module | Responsibility |
|---|---|
| `shared/factory/types.ts` and `catalog.ts` | Stable IDs, serializable job/view types, recipe definitions, scenario data, validation and small selectors for legal choices. Keep private future orders and seeds off the wire. |
| `shared/factory/sim.ts` | Deterministic transitions from state, commands and logical time. Store teams by ID, workers by seat, factories by ID and stations by local ID. Keep team membership separate from station access so shared floors remain possible. |
| `server/games/factory.ts` | Game adapter, roster, clocks, admission, seeded order generation, projections, bot decisions, telemetry, scoring and teardown. Give the order deck a dedicated seed independent of bot scheduling or avatar draws. |
| `src/games/factory/Phone.tsx` and `Screen.tsx` | Touch choices and pending feedback, TV overlays and lifecycle. Consume typed projections. Never mutate production state in React. |
| `src/games/factory/render/` | One host-only scene owner, asset cache, camera layouts, worker paths and effects. Consume timed motion segments and stable event IDs. Reconnection should reconstruct the scene without replaying old celebrations. |
| `extras/test/` and `extras/tools/` | Fake clock, scenario fixtures, seeded command replays, network impairment and browser smoke tests. Use the same rules in all modes. |

**Content model.** An era references item, machine, recipe, layout, order-deck and visual-theme IDs. An item has a silhouette/icon and stack limit. A machine declares capabilities, input/output capacities and interaction anchors. Each recipe lists counted inputs, capability, integer duration and counted outputs. A layout places station instances and authored paths. A scenario selects allowed recipes, initial stock, demand schedule, scoring and team-size presets. Keep visuals in a host asset map keyed by stable IDs. Use typed data and a small validator before considering an editor, graph library or scripting language.

For example, the press supports two recipes consuming the same blank. The wheel pair feeds both cart and locomotive. Later a second machine can offer the same output in batches with a longer duration. Validate IDs, positive quantities, available equipment, reachable stations, feasible buffer sizes, reachable products from raw supply and no free production loops. Simulate decks to detect deadlocks, dominant strategies and impossible orders. Version catalogs alongside replay fixtures.

**Expand by decisions, not ratios.** Six materials and eighteen products could be a good library but a poor first shift. Add a recipe when it changes a bottleneck, makes an overlooked part useful or enables a recognizable choice. Keep only a small active subset visible. A later steam foundry might introduce batch casting, a mass-production line a switchable belt, a modern cell programmable routing, and a future plant alternate power routes. First prove the same definitions support a second layout with no special-case code.

### Network and performance budget

Send paths as station IDs plus start/end times. Animate continuously on the TV between updates. Send only the team’s usable state on each phone. Cache static layout data by version, keep view objects shallow and avoid transmitting meshes, particles or per-frame transforms. Start with regular snapshots on settlement and private acknowledgments for edits. For teammate previews, batch dirty team updates with `ctx.update(id)` at a bounded rate. Test whether the extra traffic buys better coordination.

At 16 players making one edit per 3 s, broadcasting every edit to 17 recipients implies about **91 snapshot builds/s per room** before timers or extra screens. At a hypothetical 5 KiB each that is about 450 KiB/s outbound before compression and framing. This is an illustration, not measured traffic. Profile encoded bytes, view construction, event-loop delay, heap growth and React rerenders at 4, 8 and 16 seats and multiple rooms. Bots alone do not exercise the network. Add deltas or a shared projection cache only after proving a bottleneck. Keep one process per room. Multiple independent instances would need routing to the owning process.

## Team size and the shared TV

**Sixteen seats are feasible at the lobby level. Sixteen readable workers and sixteen meaningful jobs remain unproven.** `MAX_PLAYERS` is 16, the host cap control tops out at 16, and developer pins in `server/app.ts` clamp to team indices 0–5. That last value limits a developer tool. There is no requirement in `assignTeams` for two teams. Use an explicit set of tested team-size vectors and assign by history. `teamSizes` can distribute remainders, but an extra worker is a large advantage.

| Lineup | Recommendation | What must change or be demonstrated |
|---|---|---|
| 2v2 | Only first public candidate, metadata [4,4] | Two full workshops. Both people routinely initiate and finish useful work. |
| 1v1 | Cheap diagnostic, separate balance preset later | Smaller orders or partial auto-feed. No mandatory pair actions. It cannot test teamwork. |
| 3v3, 4v4, 5v5 | Test in that order | Add parallel work, buffers and independent demand lanes as utilization warrants. A single shared press can turn three people into spectators. |
| 2v2v2, 3v3v3 | First multi-team trials | Three equal quadrants plus common briefing/score quadrant. Test 6 players in both configurations before choosing a default. |
| 4v4v4v4 | 16-seat stress target | Four equal quadrants, compact floor plans and phone detail. Offer only after performance, comprehension and contribution tests. |
| Unequal or awkward counts | Keep unverified lineups out of competitive picks | Try rotating exhibition heats or a disclosed helper with fixed duties. Dividing points by headcount cannot compensate for parallelism and bottlenecks. |

If later supporting 2, 4, 6 and 8, add a shared eligibility predicate with existing range behavior by default. Apply it to `Room.start`, `fits`, playlist and pick logic, host cards, VIP controls and relevant tests. Include a reason such as “Needs two equal crews”. Do not advertise [2,16] and reject unsupported groups after launch.

### Presentation and graphics

Use one fixed angled orthographic view per workshop. Keep the same orientation and station positions for everyone. Place low objects toward the front and tall machinery at the back. Keep the host header and a thin score ribbon, prominent team symbols and one or two order silhouettes per lane. Use matching shape, stripe and color badges on aprons and phones. Put ingredient counts, detailed recipes and queue editing on phones. The TV must still answer “Where am I, what is blocked, and who is ahead?” without reading a phone.

At 1920×1080, two side-by-side panels get at most 960×1080 each before chrome. Four get 960×540, falling to 640×360 at 720p. Design a nearly square two-team layout and a shallower four-team variant. Compare with one continuous factory hall using independent lanes if gutters waste space. Avoid switching focus during decisions. Reserve close-ups for briefing and results. If four boards fail a couch-distance test, use two-team heats or a common race display with playable phone maps as a separately tested mode. Shrinking everything is a poor fallback.

| Rendering option | Decision |
|---|---|
| Plain Three.js | Preferred for a small custom scene, one renderer, scissored viewports and explicit resource ownership. [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html) requires WebGL 2. Root [TitanicGame/package.json](TitanicGame/package.json) and [graphics/architecture.ts](TitanicGame/src/graphics/architecture.ts) provide a local precedent. Keep package boundaries independent. |
| Babylon.js | Credible if an integrated engine and authoring workflow become important. Its [multi-view documentation](https://doc.babylonjs.com/features/featuresDeepDive/scene/multiCanvas/) supports sharing an engine across canvases. This design needs only one canvas and little physics. No measured performance winner here. |
| React Three Fiber or 2D Canvas/SVG | A React scene layer adds another dependency and lifecycle to learn. Reconsider if the scene grows complex. Use Canvas/SVG for the interaction prototype and a compact fallback using the same view data. |

**Art direction.** Start with painted enamel machines, cream edges, dark rubber, bright raw materials and oversized moving parts on a cutaway wooden plinth. Model a reusable kit of rounded housings, rollers, feet, gauges, hazard stripes and vents. Vary proportions and silhouettes before adding texture. Build toy workers with articulated limbs, large headgear and a carry socket. Animate purposeful walks, reaches, lever pulls, press compression, a short recoil and a rolling shipment. Match each output to the order icon. Steam puffs, a few sparks and a two-note dispatch bell should mark real events. Respect mute and reduced motion. Avoid overlapping sounds across factories.

Use procedural geometry for repeatable parts, a small shared material palette, soft ambient fill and one warm key. Start with baked contact darkening and blob shadows. Enable a modest shadow map only if the host has headroom. Import licensed GLB hero models only where silhouettes or character animation improve materially. Track source, license, attribution, units, pivot and triangle budget. Reuse geometry, instance repeated pieces, pool effects, cap pixel ratio and lower shadows/effects before reducing clarity. Steam can use brass and flywheels, mass production painted steel, modern cells white panels and future lines luminous guides. Preserve station iconography across eras.

Load the renderer and assets dynamically inside the host view. Both registries currently use eager imports, so verify the phone and other games fetch no factory 3D chunk. Preload during briefing and require host readiness or a functioning schematic fallback before scoring. Use one animation loop outside React. Dispose listeners, frame callbacks, GPU resources and audio on unmount and match change. Rebuild from snapshots after context loss. Target smooth 60 fps with a 30 fps floor on an agreed low-end host, including four simulated boards. Measure p95 frame times, draw calls and memory across repeated restarts.

## Integration and validation plan

**Build an independent test entry, not a second game.** Begin with a headless scenario runner and one local browser fixture rendering the real Screen and Phone projections with a controllable clock. Then run the real server and isolated phone contexts with fixed seeds, automatic room creation and optional bots. Reuse `SuperPack.bat`, `extras/tools/superpack-launch.mjs` and the local Seektopia workflow as references. Keep shortcuts outside the production entry. Do not fork authentication, make a new deployment or rely on developer tools in public rooms.

1. **Checkpoint the baseline.** Verify intended tracked sources, then run the existing workflows from `PartyGame/` in a clean worktree. `npm run dev` runs tsx watch and Vite. `npm run check`, `npm test` and `npm run build` cover type checking, Node tests and both bundles. Capture pre-existing failures and asset sizes. Use a disposable output for build verification.
2. **Integrate on a feature branch.** Add `factory` to the shared union, metadata, server module and client registry together. Supply short rules, ideal count, duration, scoped CSS, loading/error UI and a pace option compatible with `isPaceKey`. Map fast/normal/slow to 3/4/5 minutes per match without shortening the latency margin. Expose match count and team mode separately. Show total series time in the lobby. Confirm [lobbypick.test.ts](PartyGame/extras/test/lobbypick.test.ts) still passes. Avoid exposing an unfinished stub through `GAMES`.
3. **Run the whole series inside one room game.** Use internal match and intermission phases. Keep the roster stable, run the tutorial once and use a fresh match ID alongside `gameSeq` on every plan, timer and snapshot. Reject delayed commands from previous matches. Clear the worker queue on match change because the phone remains mounted. Reconnect into the current pairing and standings. Preserve completed match points if the current match must be replayed. Only advance the rotation after a completed match.
   - Keep toy revenue local to each match. Maintain a ledger by seat, adding 2/1/0 for a win/draw/loss. With fixed crews, teammates finish level. With rotating crews, each seat keeps its own total. Credit each seat via `ctx.addScore` once at series end and call `ctx.finish` once. The pack should record one series result, with private stats for matches won and shipments assisted.
   - Test all nine duration/count combinations in both modes, stale revisions across boundaries, replay without double credit, ties, no consecutive repeat pairings, and exactly one pack finish. Confirm all six teammate pairs occur once in a four-player, three-match rotation. Check how often rotating players tie before considering a tiebreaker.
4. **Release together.** Verify the built host, phone, QR, assets, reconnect and an existing game before and after Factory. Coordinate server and client versions. An old client may not recognize a new game ID. Keep selection disabled until compatible clients are loaded or require a room refresh. Keep the previous matching artifacts available for rollback. Leave developer access off.

### Tests that would change the decision

| Layer | Test and proposed gate |
|---|---|
| Pure rules | Replay identical seeds and jobs with different callback spacing and arrival order. Assert identical results for the same accepted revisions, no negative or duplicated stock, no double dispatch, bounded buffers, legal routes, tie handling and exact cutoff behavior. Test every catalog recipe. |
| Real room | Extend [harness.ts](PartyGame/extras/test/harness.ts) with a controllable clock. Its default bot/host advance loop cannot prove continuous play. [reconnect.test.ts](PartyGame/extras/test/reconnect.test.ts) currently tries 4 and 8 for a four-seat minimum and skips Seektopia. Generate supported counts and retain equivalent dedicated clock/reconnect coverage. Test pause, skip, extend, late join, kick, seat takeover, host loss, rematch, persistence and teardown. Add explicit stats coverage. |
| Network | Adapt [seektopia-browser.ts](PartyGame/extras/tools/seektopia-browser.ts) using Playwright Core and real Socket.IO clients. Delay inbound commands and outbound snapshots/acks independently, including the host. Test 0, 250, 1000 and 2000 ms each way, asymmetric links, jitter, missed replies, duplicate retries, short drops and drops beyond grace. Use ordered delay queues for normal transport and separately inject stale application revisions. Confirm pending feedback within 100 ms and zero duplicate work. |
| Fairness | Run seeded equal-skill bots responding to what each phone actually received. Swap delay profiles, seats and sides on the same decks. Compare missed slots, idle cycles, throughput and win rate with ties counted as half. Require zero misses for legal plans within the stated bound. Investigate a paired throughput gap above 3% or a win-share shift above 5 percentage points. Report uncertainty over at least 1,000 paired seeds. Do not call a small inconclusive sample fair. |
| Load and visuals | Use 4/8/16 real client connections plus host and repeated rooms. Record p95 settlement lateness, bytes/s, frame times and retained memory. Start with a 100 ms p95 server lateness budget. Test phone sleep/wake, portrait touch, 720p/1080p couch distance, a weaker laptop and missing WebGL. Require at least 9 of 10 observers to locate their worker and identify a blocked station within three seconds. |
| People | Run short paired A/B shifts with families, novices and experienced groups. Swap the delayed side without announcing it. Observe first successful handoff, time staring at phones, duplicate plans, idle workers, conversation and requests for another game. Aim for an unaided first shipment within 60 s of the first scored start. Ask who won and why. If players blame missed taps or one person directs everyone, revise controls before adding content. |

Use [framework/playtest.ts](PartyGame/game/server/framework/playtest.ts), `PARTY_PLAYTEST_DIR`, `npm run playtest:report`, `extras/tools/game-times.mjs` and the precedent of `npm run balance:zoning`. Register the new action in `trackedActions` and use `ctx.playtest.record` when logging is enabled. Add aggregate per-seat counts for queue replacements, blocks, missed cycles, handoffs and machine utilization. Keep replay fixtures synthetic. Never log tokens, names or private room payloads.

## Milestones and effort

Relative estimates for one developer with assisted coding. **S** is a focused change, **M** spans a few connected modules, **L** needs cross-system work and repeated tests, **XL** needs sustained art and human iteration. These are planning comparisons, not calendar promises.

| Order | Work to keep together | Effort | Exit decision |
|---|---|---|---|
| 0 | Source baseline, existing tests, one paper workshop and screen-size mock | S | A clean checkout works and four people understand the toy choices. |
| 1 | Pure rules, tiny catalog, deterministic clock, scripted teams and replay tests | M | Every order can ship. A blocked line can recover. |
| 2 | 2D TV, phone intent UI, real room adapter and mixed-delay harness | L | Four people complete a short shift. Compare timing models and reject unfair ones. |
| 3 | Full 2v2 series, fixed and rotating teams, two demand lanes, results, reconnect and balance telemetry | L | Novices contribute, score is understood and groups want another round. Shorten if engagement drops. |
| 4 | One polished 3D workshop, animation, audio, fallback and TV performance | XL | The full slice passes readability and frame-time tests on target hardware. |
| 5 | Pack regression, release compatibility, deployment rehearsal and final tuning | M | Factory → another game → Factory works with no stale state or asset failures. |
| 6 | Optional lineup trials, then one alternate layout or mechanic at a time | L per expansion family | Ship only tested combinations. Reassess content tooling after a second distinct scenario. |

**Essential** through milestone 5 are the shared-screen team race, readable actions, fair scheduling, recovery, measured performance and one polished environment. **Desirable** additions are an accessible shortcut mode, improved teammate previews and a second demand pattern. **Experimental** features include 1v1, three or four boards, batches, belts and equal-budget investments. **Defer** multiple eras, procedural maps, persistent progression, breakdowns, market simulation, complex automation, cross-team interference and server migration.

### Make limited Codex sessions count

- Keep this report as the rationale. Once work begins, maintain a short factory README with current milestone, module map, commands, accepted timing contract, latest evidence and the next failing case. Keep a small decision log only for choices that would be expensive to reverse.
- Start each session with one observable outcome, named files and one test command. Example brief — “Use the factory README and simulation tests. Make same-cycle wheel claims independent of packet order. Add the failing replay first. Leave rendering unchanged.” Avoid rescanning backups, generated bundles and unrelated site projects.
- Commit a clean baseline, then one reviewed checkpoint per passing behavior. Store failing seeds and a compact result table instead of long logs. Run focused tests during iteration and the full pack suite at integration boundaries. Compare timing variants through configuration on the same fixtures.
- Reuse the clock harness, latency simulator, eligibility helper and host lazy-loading pattern when another game needs them. Keep station rules, inventory and scoring local. Avoid an engine rewrite, generic plugin system, new state library, physics engine or additional networking service.

## Decisions for the owner

| Decision | Recommended default | When it matters |
|---|---|---|
| Which source tree should be preserved and published? | Confirm the untracked pack is the intended baseline and separate it from unrelated local edits. | Before coding |
| Does the latency target include remote players watching a delayed TV stream? | Assume co-located players and test 2 s each way on phones and host. Additional video streaming delay would require phone-complete cues. | Before timing tests |
| Must the first release accommodate more than four people? | Prove 2v2 first. Prioritize 3v3 next for larger parties, or 1v1 for frequent two-person use. | Before expanding eligibility |
| How much direct rivalry is essential? | Start with visible side-by-side output and equal opportunities. Test a shared quota if that feels too isolated. | After first playtest |
| What should happen after a prolonged dropout? | Pause and offer a restart. Decide whether an unranked continuation is worth separate UI. | Before scoring sign-off |
| Which TV, host hardware, youngest players and art theme define success? | Test a real living-room setup and the toy-workshop theme before buying or making a larger kit. | Before the art pass |

The first investment should answer one question — **can two teammates make a satisfying shared production decision even when one phone is two seconds behind?** A positive result justifies the polished workshop. A negative result is still cheap to act on at milestone 2.
