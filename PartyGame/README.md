# Rumpus Room

An original party pack for one shared screen (TV, laptop or projector) and everybody's phones. 3–12 players, no accounts, no app install, no paid APIs or AI. Published at `thomaslab.me/party/`; the game server runs separately (see [DEPLOYMENT.md](extras/DEPLOYMENT.md)).

| Game | Players | One line |
| --- | --- | --- |
| Who Knew? | 3–12 | Trivia where the answers are the people in the room. |
| Barely Drawn | 3–12 | Draw a prompt with a tiny ink budget. |
| Chain of Custody | 5–12 | Murder clues degrade as they pass between drawers and describers. |
| Sketchy Alibi | 4–12 | Hidden-role drawing and bluffing. |
| Silent Witness | 5–12 | Social deduction; the witness can only hint. |
| Plotpourri | 3–12 | Teams build a story from a hand of cards. |
| Zoning Out | 3–12 | Build a shared city; neighbours help or hurt each other's income. |
| Botched | 3–12 | Bolt parts on a robot, then vote on which event it has to survive. |
| [Seektopia](SEEKTOPIA.md) | 2–6 | Follow clues and vote your way to a hider in a fictional atlas. |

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
| `npm run balance:zoning` | Plays many bot games of Zoning Out and prints win rates per strategy. |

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

Logs contain settings, human and bot seat counts, player presence, timings, scores, and balance measurements for each game. Players get seat numbers that only apply to that run. The files omit names, personal trivia answers, typed submissions, and drawing contents. The folder is ignored by Git.

Run `npm run playtest:report` from this folder for a summary. Set `PARTY_PLAYTEST_DIR` before starting the server to save to a different folder or enable logging from `npm run dev`. Set it to `off` to disable logging. To summarize another folder, run `npm run playtest:report -- "C:\path with spaces\playtests"`.

## Privacy and security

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
- Turn time rotates through 20/30/45 s per round rather than staying fixed.
- With exactly 2 teams, the audience gives a star rating instead of picking a winner.

**Zoning Out** (`game/shared/zoning-rules.ts`)
- Money is shown in fictional millions.
- Houses were rebalanced to cost 3, earn 1, +1 per neighbouring park or store, max 3. In bot testing the old house strategy won too often; it now wins about 25% against mixed play.
- Council-vote ties go to the poorest voter's choice.

**Botched** (`game/shared/botched-rules.ts`)
- Every event is a deterministic physics-lite simulation seeded per round, so a replay is identical. A **chaos** setting (0/1/2) adds wobble.
- Hill Climb is a slow crawl (power, grip and balance against a slope that keeps steepening) rather than full momentum physics, which made everyone backflip.
- Tug of War is 3 Swiss rounds; a bye counts as half a win.
- A crashed Long Jump landing scores 60% of the distance.
- Voting ties go to the pick of the lowest-scoring voter who chose a tied event, otherwise random.
- After round 1, each player may add one part, remove one, or pass before seeing the next three events. The robot can hold up to 5 parts in total (3 at the first build).

## Known limitations

- **Botched balance:** a hammer-and-wedge brawler can dominate both Sumo and Battle Royale. The visuals are simple SVG side and top views. On a busy 8+ player drag race the lanes are cramped.
- **Hosting:** one server process, no horizontal scaling. A restart keeps rooms and players but ends any game in progress (back to the lobby).
- **Voice and devices:** narration uses the browser's built-in speech voices, so quality varies by device. Drawing games are best on touch screens.
- **Accessibility:** colour is backed by names and icons almost everywhere, but no game has had a full screen-reader pass.
