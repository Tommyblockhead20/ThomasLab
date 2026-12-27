# Thomas's Complete Super Pack

An original party pack for one shared screen (TV, laptop or projector) and everybody's phones. 2–16 players, no accounts, no app install, no paid APIs or AI. Published at `thomaslab.me/party/`; the game server runs separately (see [DEPLOYMENT.md](extras/DEPLOYMENT.md)).

| Game | Players | One line |
| --- | --- | --- |
| Botched | 2–12 | Build a robot from parts, then watch it compete. |
| Barely Drawn | 2–16 | Draw the prompt using as little ink as you can. |
| King of the Skill | 2–10 | Pick your best category and defend it against the whole room. |
| Say Less | 3–10 | Describe a secret with fill-in sentences. |
| [Seektopia](SEEKTOPIA.md) | 2–6 | Follow clues and vote your way to a hider in a fictional atlas. |
| Who Knew? | 2–16 | Trivia about the people in the room. |
| Chain of Custody | 4–12 | A drawing-telephone mystery with a saboteur in the chain. |
| Sketchy Alibi | 4–12 | Everyone draws an alibi. Find the one that doesn't fit. |
| Plotpourri | 2–16 | Write silly stories from a hand of word cards. |
| [Toy Works](FACTORY.md) | 2–16 | Rival crews, a workshop each. Ship the most toys. |
| Minions of Mordred | 5–11 | A quest party votes its way across a map while the Minions lead it into traps. |

Silent Witness (5–12) and Zoning Out (paused) are off the lobby shelf until Settings > Extra games is on. `game/shared/games.ts` has the real numbers.

## Running it locally

For a Seektopia game on Windows, run `Seektopia.bat` from CMD and open the host URL it prints. See the [Seektopia guide](SEEKTOPIA.md) for LAN joining and playtest controls.

```
npm install
npm run dev          # server on :3002 (tsx watch) + Vite client on :5175
```

Open `http://localhost:5175`, choose **Host on this screen**, and join from phones on the same network with the QR code. Put `ALLOW_DEV_TOOLS=1` in `.env` for the 🛠 Dev panel (bots, autoplay, state dump). Never turn it on in production.

| Command | What it does |
| --- | --- |
| `npm test` | Rules and full play-throughs for every game (3, 7 and 12 players), dropouts/rejoins and a late joiner in every game, and a restart that restores rooms. |
| `npm run check` | TypeScript check. |
| `npm run build` | Client to `../party/`, server to `build/server/`. |
| `npm run balance:zoning` | Runs Zoning Out bot games and reports bids, secret goals and final cash. |

Layout:

| Folder | What's in it |
| --- | --- |
| `game/` | Everything that runs the game. `game/server/` (Express + Socket.IO, one class per game in `game/server/games/`), `game/src/` (React screen and phone views per game in `game/src/games/<game>/`), `game/shared/` (types, game metadata and rule modules used by both sides), `game/index.html`. |
| `extras/` | Tests, balance tools, Docker and deployment files, `.env.example`. |
| `backups/` | Dated full copies and retired versions (e.g. Who Knew? v1). Not built or tested. |
| `node_modules/` | Downloaded libraries and tools (`npm install`). Its name and place are fixed by npm. |
| `build/` | Generated server build. Safe to delete. |

The top-level files (`package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `.env`) have to stay at the top because npm and the tools look for them there.

## Local playtest logs

Launch `SuperPack.bat` or `Seektopia.bat` on the PC where you want the data saved. Starting a game creates one timestamped `.jsonl` file in `playtests/` next to the launchers. The server writes phase changes and game-specific events as they happen, with a progress checkpoint every 20 seconds. Completed games get final scores, and clean exits or restarts record why play ended. If the process is killed, the rows already written still give you a partial record.

Logs contain settings, human and bot seat counts, player presence, timings, scores, and balance measurements for each game. Players get seat numbers that only apply to that run. For Who Knew? and King of the Skill they also hold what people answered, but not who: each question's answers are sorted, names are taken out of anything typed, and birthdays, heights and places are never written. Other typed submissions and drawings are left out. The folder is ignored by Git.

Run `npm run playtest:report` from this folder for a summary. Set `PARTY_PLAYTEST_DIR` before starting the server to save to a different folder or enable logging from `npm run dev`. Set it to `off` to disable logging. To summarize another folder, run `npm run playtest:report -- "C:\path with spaces\playtests"`.

## Privacy and security

- Every player has a 3D character (their animal emoji, wearing their colour). Achievements unlock things to wear: the list and what unlocks what are in `game/shared/cosmetics.ts`, the shapes in `game/src/ui/character-wear.ts`. A group profile also remembers which questions and prompts that group has had, and only starts a pool over once it runs out.
- Guests still have phone-local history. Optional player accounts add server-local match history and achievements. To offer password sign-in, run the server directly with `PARTY_TLS_KEY` and `PARTY_TLS_CERT` pointing to a certificate trusted by the phones, and set `ACCOUNTS_FILE` to a private local path such as `.accounts.json`. HTTP games continue to use guest play. Keep the account file outside the served web directory.

- The server sends each phone only that player's view; hidden roles, other players' answers and unrevealed drawings never leave the server early.
- Rooms, answers, drawings and names live in memory and are deleted when the room has been idle for `ROOM_IDLE_MINUTES` (default 30). So a restart doesn't end a party, open rooms (players, Who Knew? answers, room history; not drawings or a game in progress) are also saved to `SAVE_ROOMS` every 20 s and on shutdown. The file only holds rooms that haven't expired, is owner-readable only, and is deleted once read back. `SAVE_ROOMS=off` turns this off.
- Location questions ask for a city at most.
- Developer tools are off unless `ALLOW_DEV_TOOLS=1`.

## Design decisions and assumptions

Choices made without asking, so they are easy to find and change. Most numbers live in each game's settings (`game/shared/games.ts`) or rule module.

**Who Knew?** (`game/server/games/whoknew.ts`, question bank in `game/shared/whoknew-bank.ts`, formats in `game/server/games/whoknew-bankgen.ts`)
- The lobby profile only keeps background facts: birthday, birth year, height and cities. Players are never quizzed on them directly very often; they feed age maths, older-vs-younger match-ups, generation-tailored bank questions and (if most players share a home city) city questions.
- Everything else is asked in the game: 7 quick questions at the start (setting: 5/7/9), then 3–6 more before rounds 2 and 3 (more if the last round ran short of material), so about 15 per game. Skipping is always allowed.
- The bank holds ~430 questions (~390 usable in any room) so that variety holds up: in a simulation of 20 games with random picks, about 82% of the general questions were seen once or not at all. Picks are uniformly random within each kind (number, scale, choice, rare free text).
- Three rounds, worth 1×, 1.5× and 2× points (`ROUND_WEIGHT` in `whoknew.ts`). Tailored questions (generation, shared city, era) are held back until after round 1. From round 2 these include "who was born closest to…" an event or a celebrity's birth that falls within the room's birth years ±2 (for example 9/11 or Titanic's release for a late-90s crowd), or "whose birthday is closest to {celebrity}'s" as a fallback. Both need birth year and birthday; the event and celebrity lists are `TAILOR_EVENTS` and `TAILOR_CELEBS`.
- Answers are kept in the room's memory, so a second game in the same room skips questions already answered. Nothing carries over between rooms.
- No question is just one person's answer, because that person couldn't play it. Formats compare two people (who's higher, the gap, same answer or not, two fibs and a fact as comparisons) or use the whole room (highest/lowest, the median answer, whose answer is closest to a target, majority, and with 5+ players "spot the real answers": everyone's answer shown, all but two nudged, and you can't pick your own). Head-to-heads skip answers at the very top or bottom of the range, since their owner would know they win.
- Head starts are tracked instead of paying subjects half points: each question adds a rough edge (`EDGE` in `whoknew.ts`, e.g. +0.2 of a question for each player in a head-to-head) to the players it helps, and question picking avoids widening the gap between the most and least helped player. Edges are scaled by the round's points multiplier.
- A fact is used at most three times per game, and a format already used in earlier rounds is less likely to repeat. Opinion questions ("who would…") fill any slot the answers can't.
- Bots fill in their whole questionnaire at once and get a random full lobby profile, with birth years in one 9-year bracket per room (developer tools only).
- More tailored questions: who is closest in height to a famous person in the room's height range, who was born in the biggest city / smallest town, who lives farthest from their birthplace, whose farthest trip went farthest, and nostalgia polls (toys, shows, old internet, stores) shown only to the generation they belong to.

**Plotpourri**
- A turn is up to two cards (setting) plus any free words. In teams it passes on after 30 s (setting), with 15 s extra for the first one; phones and the TV count down to it. Pass-along turns are set by the pace.
- With exactly 2 teams, the audience gives a star rating instead of picking a winner.

**Zoning Out** (`game/shared/zoning-rules.ts`)
- Money is shown in fictional millions.
- Houses were rebalanced to cost 3, earn 1, +1 per neighbouring park or store, max 3. In bot testing the old house strategy won too often; it now wins about 25% against mixed play.
- Council-vote ties go to the poorest voter's choice.

**Botched** (`game/shared/botched-rules.ts`)
- Every event is a deterministic physics-lite simulation seeded per round, so a replay is identical. A **chaos** setting (0/1/2) adds wobble.
- Hill Climb is a slow crawl (power, grip and balance against a slope that keeps steepening) rather than full momentum physics, which made everyone backflip.
- Tug of War is 3 Swiss rounds; a bye counts as half a win.
- Part stats are whole blocks (`BLOCKS`, `PART_FX`); `stats()` turns them into simulation units. After changing any, run `extras/tools/botched-stats.ts`, then `botched-page.mjs`, to refresh `BOTCHED_STATS`.
- Batteries drain the same way in every event: `slopeLoad` makes climbing cost more the steeper it is, and a solar panel always charges `SOLAR`. The Endurance Run's triple drain is the only exception.
- Upgrades add effect but no weight. A decoy (`DECOY`) is a robot of its own in fights and Rumble Run and only stops hits it is really in the way of; its position rides along at the end of each frame row.
- Oil, spikes and the slipstream sail act on other robots in races through `gadgets()`; what happened is logged in `extra.gadgets` for the TV to draw. A mystery box is a real part for one event: `openBox` before the vote, `closeBox` at the next round (`robot.box` marks the spot).
- The TV draws events in 3D (`game/src/games/botched/three/`): `Stadium.tsx` still works out what is happening and draws names, scores and commentary on a flat canvas on top. Without WebGL, or with Settings > Screen > Graphics on Classic 2D, it draws the old flat stadium. Slow machines lose resolution first, then shadows.
- After an event the TV replays the best moment in slow motion (`highlight()` in `Stadium.tsx`); the server leaves `REPLAY` seconds for it.
- Nobody can scroll a TV, so a screen taller than the room above the bottom bar shrinks until it fits (`useFit` in `ui/fit.ts`), down to 60%. If a screen needs that much shrinking, lay it out better instead.
- The bottom bar of the TV (56px) is kept clear by every game. Captions and first-time tips show there (`Presenter` in `ui/common.tsx`), so never float text over a game instead. Esc or Menu pauses and shows the host's controls (`PauseMenu` in `screens/HostApp.tsx`).
- Players' characters across the pack: `ui/PartyStage.tsx` (lobby, podium, and the cast at the foot of the TV via `ui/Cast.tsx`), `Star` and `Avatar` in `ui/common.tsx`. `ui/moods.ts` works out who cheers or sulks from score changes, so games need no code of their own.
- The mystery games share a 3D police lineup (`ui/LineupStage.tsx`, `ui/three/lineup.ts`). Every suspect detail is modelled in `ui/three/suspects.ts`: **a new Chain of Custody option or Silent Witness trait needs a model there**, or the suspect simply goes without it.
- King of the Skill's throne room is `games/kingskill/ThroneRoom.tsx` (who sits where, how they feel) and `three/throne.ts` (the scene). All of these fall back to the flat screens on Classic 2D.
- New 3D sets build on `ui/three/stageset.ts` (camera, lights, players walking to marks, signs) and `ui/StageSet.tsx` (puts one on the page). Plotpourri's are in `games/plothand/three/book.ts`, Who Knew's in `games/whoknew/three/show.ts`.
- Plotpourri's pop-up book shows a picture for every word listed in `games/plothand/pictures.ts`: add a word there and it pops up. Use emoji from 2019 or earlier, since Windows 10 can't draw newer ones.
- Say Less: scoring numbers are in `shared/sayless-rules.ts` (the TV counts the pot down with the same `potAt` the server pays with). Players who guess it get a desk of their own (`helpers`) and later solvers thank one voice. The Hot Seat finale is the `hotwrite`, `hot` and `hotreveal` phases.
- **Trying a final round on its own:** run `SuperPackDev.bat` (or `SuperPack.bat dev`), open 🛠 Dev on the TV and pick one under "Try a final round". The list is `shared/trials.ts`; it also has Say Less's Hot Seat, Botched's Triple Crown and Barely Drawn's One-Line and Blind Draw (the last three exist only as trials). Games see it as `ctx.trial`.
- Who Knew can end on one finale, rotating through whatever is in `READY` (`server/games/whoknew-specials.ts`). It is empty for now, so games end after round 3: every finale is waiting to be tried with real people first. The full set is Dollhouse, Social map, Forgery, The Lineup, Down the middle, Seating plan, Prove it and the bets (`startFinale` in `server/games/whoknew.ts`); a group sees them all before any repeats. The bets: odds and payouts in `shared/whoknew-bets.ts`, questions in `server/games/whoknew-bets.ts` (always a total for the room, so nobody simply knows it). Skipped with 2 players.
- Missing Letters, The Big Board, Room Survey and Two Doors are in `server/games/whoknew-shows.ts` and `games/whoknew/Shows.tsx`. What they can say about the room, and the survey questions, are in `whoknew-group-content.ts`.
- Who Knew's other finales (Dollhouse, Social map, Forgery, Time capsule) are self-contained classes in `server/games/whoknew-specials.ts`, drawn by `games/whoknew/Specials.tsx`. To add one: a class, an entry in `FINALES`, its phases in `Specials.tsx`, an option in `shared/games.ts` and a line in `shared/trials.ts`. Things the Social map can chart are in `TOPICS`. The Lineup, Down the middle, Seating plan and Prove it work the same way in `whoknew-finales.ts` and `games/whoknew/Finales.tsx`; Prove it's dares are in `whoknew-prove-content.ts`. Forgery prompts are in `whoknew-forgery-content.ts`; a day in the Dollhouse is `shared/whoknew-day.ts`.
- Say Less can also be played in two teams (`talkers: teams`), and a turn can end on the first right answer (`ends: first`).
- Water is gradual: just under float = weight sinks slowly, just over it rides low and up to 15% slower.
- The Sumo rings shrink by 60% and the moat platform by 40% (`ringAt`). Rumble Run starts side by side on a line that narrows into one lane.
- A crashed Long Jump landing scores 60% of the distance.
- Voting ties go to the pick of the lowest-scoring voter who chose a tied event, otherwise random.
- After round 1, each player may add one part, remove one, or pass before seeing the next three events. The robot can hold up to 5 parts in total (3 at the first build).

**Minions of Mordred** (`game/shared/mordred-rules.ts` for the numbers, places and lines, `game/shared/mordred-maps.ts` for the maps, `game/server/games/mordred.ts`)
- Two traps lose the first quest and one loses any other (`hitsFor`). Each roamer has one trap a quest. `FOG` is how often a scout is wrong (one in four, whoever sent them), or `HILL` and `MARSH` where the map has one. Roamers walk `WALK` roads a turn, side paths included; one who can’t reach anything useful still moves, argues and votes.
- **Maps** (`PICKS`): three for each group size at about 20, 30, 40, 50, 60, 70 and 80 Good wins in 100, going by sharp bots (`extras/tools/mordred-maps-v4.md`). A quest rides a random one of the three. Some have old snares lying about: everybody is told how many, and only the roamers see where. Changing what gets revealed changes how hard every map is, so rate them again after (`extras/tools/mordred-rate-maps.ts`).
- **Difficulty** (`level`, or fixed by the host’s Roads setting): 50 for the first two quests. If Good takes both, the third is a 20, or a 30 if a trap caught them on the way. If Mordred takes both it’s an 80, or a 70 if either was lost at the last stop. If the side that was behind wins the third, it’s back to 50. One each, or best of three: 50 all the way.
- **The fog** (`unveil`, `map`): the next stop has names, the one after is shapes, and the rest is hidden. A place gets its name and its people when the fog lifts, out of the quest’s 14, so one the party rode past goes back to being nowhere in particular. Roamers have the whole map on their phones. One who goes into the fog finds out what’s there (`found`) and nobody else does, so naming it too soon gives them away. Nobody else’s screen may be sent a spot that is still hidden: the tests check.
- **Balance:** every quest and game is logged (map, difficulty and why, votes, scouts, traps, disguises; counts only, never who). `npm run playtest:report` turns the logs into tables, with real people apart from games that had bots. `npx tsx extras/tools/mordred-balance.ts` plays quick-witted and slower bot heroes, for comparing settings; real groups could land anywhere near those.
- **What stays secret:** the traps the party missed, until the whole game is over, so a vote for another way is a “?” for good. The same goes for Minions in costume. Real locals never lie, so saying which were real would give the traps away. The exception is one whose lie the party rode into (`caught`), because by then everybody can tell.
- Only the roamers see the traps. A Minion riding with the party works it out from their own scout (who is wrong as often as anybody’s) and from what the roamers manage to say out loud, so `lie` must not use `traps` for them. When there are two traps on a stretch, the roamers’ phones all name the same one to hint at.
- On the TV a local tells a bit of their own story (`lore`) before they answer, and `lineTime` is added to the arguing time for it.
- Cards (`CARDS`): some go with a vote, one with a scout, and the `talk` ones work the moment they are played. Each has to be worth having on either side. Whoever has played theirs gets another on quest `NEW_CARDS` of a long game.
- The story: Mordred has robbed Camelot of five treasures, one to a quest and each kept somewhere the stories would put it: Excalibur (Lady of the Lake), the Grail (Fisher King), the crown (Tintagel), Excalibur’s scabbard (Green Chapel) and the throne (Camlann). Whoever ends up with most of them rules Britain. `ORDER` is the order they are ridden in; maps and places go by position in `QUESTS`.
- Arthur is always drawn with what has come home and making do for the rest: a saucepan, a spoon, a boot and a kitchen chair (`arthurArt`). `ending` has a different last line for every set of treasures.
- Every one of the 70 places has somebody who suits its picture, some have two who take turns, and `WANDERERS` can turn up anywhere. Who is in is public once the fog lifts. A disguised Minion says the same lines as the real one, so the wording never gives one away: keep it that way when adding any. Places with a `bye` line are the ones that turn up at the last stop, where whoever is in points the party to the end of the road.
- Everybody’s knight is always drawn in the party, because leaving the roamers out would name them.
- There is no accusation at the end. Hiding still pays, because heroes who find each other outvote the rest.
- Traps go down before anyone looks, and scouts are wrong now and then (setting), so a bad report proves nothing.
- A scout looks at one of the ways on. Roamers get the whole map instead and take longer, so while scouts are out the TV only says how many are in, never who, and everybody else can change their mind until the last one is.
- Votes are public, under players’ own names; whose were for show is the secret. A tie goes to the leader, a different player each vote, or to the next in line whose pick is tied. A roaming leader still breaks ties, and the TV never says a tie was broken, because either would name a roamer. Last Word beats the leader.
- Loose Helmet shows a side, so it waits until Mordred is one treasure from winning. The TV says whose helmet but not who looked, so anybody can claim it was them.
- Every phone gets the same kind of screens in every phase. Scores are only added at the finale, since a score that moves would give a side away.
- With 5–8 players (two roamers) a roamer does two jobs a turn: a trap, then a costume. With 9 or more it is one or the other (`PAIRS_UP_TO`).
- A trap that would leave no safe way through is refused (`canTrap`).
- The look is all code, in `game/src/games/mordred/art/`: `terrain.ts` paints the five lands (rivers, woods and colours are in `REGIONS`; `standAt` works out where each stop goes), `places.ts` draws every location, `locals.ts` the people and `creatures.ts` the animals (both built from `bust.ts`), `knights.ts` the eleven knights (one per name in `ALIASES`) and the treasures, and `ink.ts` is the pen they share. The list at the top of `bust.ts` is what to check a new drawing for. Maps are painted a few milliseconds a frame while the screen before them is up.
- The TV must not give away what the party finds until they get there: `TRIP` is how long they walk, and the server waits that long before saying anything.
- Special roles, 3D and achievements are waiting for a playtest.

## Known limitations

- **Botched balance:** a hammer-and-wedge brawler can dominate both Sumo and Battle Royale. The visuals are simple SVG side and top views. On a busy 8+ player drag race the lanes are cramped.
- **Hosting:** one server process, no horizontal scaling. A restart keeps rooms and players but ends any game in progress (back to the lobby).
- **Hosts:** each game has its own character (`game/src/narrators.ts`: name, voice, hello, asides; portraits in `game/src/ui/NarratorFace.tsx`). Games say what needs saying with `ctx.narrate(text, interrupt, cue)`; the cue lets that game's host add a line of their own if there is time. Settings can put one host in charge of everything. Each also has a life story in `game/src/narrator-stories.ts`, told a chapter per finished game; `.host-stories.json` remembers the place (delete it to start them over). `game/src/narrators-rated.ts` has what changes for Family friendly and 18+ rooms.
- **Voice:** narration uses the browser's built-in speech voices. Firefox and Chrome on Windows only have the old robotic ones; Microsoft Edge has natural ones. `SuperPack.bat` opens the TV screen in Edge when it is installed (`SuperPack.bat browser` uses your usual browser), and Settings lists every voice. Edge's natural voices are made online, so what the narrator says (names included) goes to Microsoft.
- **Music:** every game has its own theme in `game/src/music.ts`, played live by the browser (nothing to download). It fills in for titles and scores, thins out while people think or talk, speeds up in the last ten seconds and dips under the narrator. Settings: Off, Soft or Full.
- **Devices:** drawing games are best on touch screens.
- **Accessibility:** colour is backed by names and icons almost everywhere, but no game has had a full screen-reader pass.
