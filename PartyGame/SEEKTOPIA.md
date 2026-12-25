# Seektopia

Seektopia is a 2–10 player game in the Rumpus Room party pack. Put the host screen on a TV or shared monitor. Each player joins on their own phone.

**Who hides.** In the lobby's Setup, choose Everyone, a few at random, or tap names to pick exactly who hides and in what order. Groups of 7 or more default to 4 random hiders. When some players only seek, seekers score too: the sooner they find someone compared with the match's other hides, the more they get.

**Search parties.** With 6 or more seekers they split into two parties (or set it yourself: two parties need 4 seekers). Each party has its own spot on the map and its own votes. Clues, the question in play and the question timer are shared, and a curse hits both parties. Everyone in the party that makes the find gets 60 bonus points.

## Run on Windows

With Node.js 22 or newer installed, open Command Prompt at the repository root.

```bat
cd PartyGame
Seektopia.bat
```

The launcher installs the existing pack dependencies if needed and builds the game into `build/seektopia`. Open the **Seektopia host screen** URL printed in CMD. Share the lobby QR code or the displayed address and four-letter room code. Phones need to be on the same local network and able to reach the PC. The default port is 3002. Windows may ask to allow Node.js on private networks.

To use a different port, set `PARTY_PORT` in CMD before launching. If Windows picks a VPN or the wrong network adapter, set `SEEKTOPIA_LAN_HOST` to the PC’s IPv4 address on the phone’s network and relaunch. You can also open the shared screen directly at that address.

## Opening tour

The first time the game is played in a session, Margo explains it over the match's own map: `game/shared/seektopia-tour.ts` has the steps and `game/src/games/seektopia/Show.tsx` plays them. The same file has the banners for questions, answers and curses, and the end of a round. `Living.tsx` has the sky, town lights and the playback of the hider's route.

## First game

1. **Plan and hide.** You have 30 seconds to preview routes before the two-minute head start. Once travel opens, the hider takes a private route to a marked settlement and establishes a hiding zone.
2. **Search the region.** A majority dispatches the party or asks a question. If nobody suggests anything else for 15 seconds, a lone proposal goes ahead without one. Vote ahead of time to queue a move or question. It runs once it has a majority and becomes available. Questions use the party’s location when they are asked. Transfer between services at their stops.
3. **Search the town.** Stop in an eligible settlement and vote to enter. A local question in the wrong town tells you the hider is elsewhere. The hider still gets the card draw, and the usual question cooldown applies. The hider settles into their spot when the party first enters the right town. Walk onto their exact block to find them.
4. **Reveal.** The hider scores head-start time, search time, and the bonuses in hand. The party starts the next round in the hiding settlement. A tie shares the win.

The starting settlement is ineligible for that round. If the hider fails to lock a location, the server uses the last eligible settlement reached or picks from nearby settlements reachable at the beginning of the head start. If the hider never sets a final spot, the server chooses one near where they scouted, or from the full town if they stayed at the gate. You can set a search cap in the lobby for a shorter session.

## Implementation and playtesting

- The existing room server handles sockets, room codes, credentials, host controls, and reconnects. The normal host and seeker payloads contain public state. Secret routes, scouting, final spot selection and hand are scoped to the current hider’s authenticated controller. An in-progress game lives in memory.
- The atlas generator keeps one region of roughly 200–700 hexes for the match. Clients reconstruct its geometry once from the public seed and settings. Live updates send state such as travel and votes. Each side receives its own town reference. The host sees the town the seekers are visiting.
- Valley Main, Upland Railway, and Coast Railway meet at two interchanges. A railway interchange serves two distinct lines. A canal intersection is a stop shared with another canal or a navigable river. Rails and canals use separate lanes where they share a corridor. Book one service at a time and vote again to change lines. Routes in each direction run on staggered schedules.
- The Mirror–Wren Canal runs from Mirror Lake through the starting city and uses the River Wren downstream to its mouth. Canal boats use the existing river landings on that stretch. The North–South Canal shares a reach through the city, and the Upland Railway merges into the existing track into the city. A hex can have at most six physical transit approaches. Services can share an approach. The West Rim Coach links the western termini of Crown Post Road, Valley Main and West Market Coach.
- Coast, salt marsh, lakeshore, heath, farmland, woodland, foothills, and other terrain shape the river, canal locks, rail cuttings, and offshore crossings. The three fixed lobby seeds are Alder Reach (27), Copper Coast (91), and Westmere (185).
- Position draws three cards. Terrain, Routes, and Places draw two. Photos draw one. The hider chooses one in 10, 25, or 40 seconds. Veto skips the draw. Randomize swaps in an eligible question from the same category at the same price.
- The standard answer window is 10 seconds, with 20 seconds for photos and rhymes. After a question resolves, the next one waits 20 seconds, or 35 seconds after a three-card question. Curses can delay availability further. Fast pace uses 15 seconds to plan, 7 seconds for a standard answer, 14 seconds for photos and rhymes, and 7, 17, or 27 seconds to choose cards.
- Compatible curses can run together. Question-locking errands need a feasible route, and Hold Your Horses cannot stack with effects that would extend the freeze. A vote at a marked repair stop can reopen a closed service. Most curses currently last 60 or 120 game seconds. Hold Your Horses lasts 30.
- Cloudburst and Muddy Bootlaces wait for the hider to complete a private walk of 1–6 blocks before taking effect. Active walking-speed curses roll again between blocks. Fresh Cobbles rolls for direction at intersections, and Wrong Platform ends a ride at the next permitted stop.
- `Seektopia.bat dev` enables the **Dev** panel for bots, private state inspection, clock acceleration, phase jumps, forced cards, atlas seeds, travel and timetable changes, and round restarts. Use **Inspect state** to read current and completed-round telemetry, including timings, questions, card events, curses, transport, votes and scores.
- For first playtests, track transport waits, how many viable towns remain after the head start, clue usefulness while in transit, time-bonus impact, and the pace of local investigations. Lobby settings cover map size, hiding-zone density, hiding duration, travel speed, question count, curses, and the optional search cap.
- Regional walking and horseback use the 50% boost. Other modes and walking inside towns use the selected base pace.

Prototype limits include one fictional setting, generated street layouts, representative curse effects, and browser reconnect while the server process remains running. Dedicated sketch editing and more elaborate route transfers are future work.

## Question bank

Each search phase draws from the question bank. The standard 20-question setting offers up to four distinct questions per category. The advanced setting can show up to 28 where the map supports enough distinct clues. The hider can reply immediately or let the response timer send an answer. The clue records where the seekers asked and any relevant public measurement, such as elevation or the local mine count. [Question bank](game/shared/seektopia-clues.ts)

Shared clues carry over when the seekers enter or leave a town. District and ward use the same slot, and radar and Hotter/Colder switch between hexes and blocks. An answered shared clue is spent for the round. Vetoes and wrong-town rejections leave it available at another location. The start-distance clue compares against the round’s starting settlement on the atlas and the gate in town.

Same River matches river frontage on the atlas or in a riverside town. Same Riverbank requires a map that marks both banks. The seeker-centered Tentacles consider landmarks within eight hexes or four blocks of the seekers, and open when at least two landmarks qualify. New photo options include a tallest structure and an unlabeled trace of two connected street turns.

Regional radius options are 3, 6, 9, and 12 hexes (2, 3, 4 and 5 blocks in towns). Settlement sizes from smallest to largest are village, small town, large town, and city. Boat docks serve water transport and coastal ferry ports serve the coastal ferry. Nearest and closer prompts are filtered out on maps where a majority of settlements contain the feature. Town maps show eight named wards.

Wide streets run through town with roughly one for every fifteen blocks. Narrow lanes keep the rest of the map connected. Local questions can compare a shared street, the widest street touching each block, or what kind of block each party is on. At an intersection any shared street counts for the first question.

Every town has a civic square and a separate gate. Castles are optional, with higher chances in larger settlements. Rail, coach and boat service adds a station, coach yard or wharf in town. Ferry ports have a dedicated landing. A party entering town starts at the facility it arrived through, or at the gate if it walked in or rode a horse to a town without stables.

During the regional search, seekers can request a photo of the hider’s town. The frame can show a landmark, a straight line of five town blocks, or a 3 × 2 rectangle of town blocks. In-town photo questions can show a building one block away in a cardinal direction, or two adjacent buildings on one continuous street running from the hiding block. The hiding block stays out of either local photo.

Name questions compare length, first letter, or last letter when the seekers are in a settlement. The rhyme clue can be asked once per round. The hider chooses four decoys from up to eight words that rhyme with other town names on the map. The game shuffles them with the true rhyme and fills any unchosen slots if time runs out. Generated endings work as their own syllables, such as **-bury** with *cherry*, **-combe** with *room*, and **-ton** with *run*.

Closest-landmark questions cover the whole town. They can ask about a church, market, mill, mine, or public square. With no matching landmark, the answer is “None in this town.” With one, the answer names it. With several, the hider names whichever is closest to their hiding block and can choose among ties.

### Revisit when upgrading towns

| Retired question or card | What to revisit |
| --- | --- |
| Local waterfront and distance to waterfront | Revisit when the town map marks exactly which blocks touch water. The old tag covered the bottom two rows of every waterfront town. |
| Local station or wharf and inn or smithy | Revisit when town transport stops are distinct and the building pairs have a useful gameplay reason to go together. |
| Three-way junction and street-corner questions | Revisit when streets and junctions read clearly on the map. The old rules counted links between generated blocks. |
| Local church, institutional building, industrial building, shops, tall buildings, and green adjacency | Revisit when the local map’s landmarks and layouts make these clues useful. The current Town life prompts cover houses and shared block types. The original rules cover public buildings, industry, shops and markets, roofs above three stories, individual churches, and one-street links to greens. |
| Local elevation and town version of Surveyor’s Ascent | Revisit when elevation is a visible part of the town layout. The regional versions are available. |
| More churches, inns, markets, shops, mills, or greens than the seekers’ settlement | Same-count questions cover the current landmarks, with factories in place of shops. Revisit comparative counts if towns gain more distinct inventories. |
| Nearest railway station and nearest coach stop | Replaced by railway interchange and canal intersection questions. Revisit ordinary stops if they become rarer. |
| Pebble in the Shoe, which capped each new walk at a die roll of blocks | Revisit if the map and route UI can make short interrupted walks a worthwhile group decision. |
| Sketch-bearing crossroads and roof questions | Sketch rendering remains available. Wet Ink now blocks local photo questions. |

## Checks

```bat
npm run check
npm test
node_modules\.bin\tsx.cmd extras/tools/seektopia-browser.ts
```

The browser smoke test uses the built local client and needs Microsoft Edge at the standard Windows path. Set `SEEKTOPIA_BROWSER` to a Chromium executable to override it. The test opens a shared screen, three independent mobile contexts, and a separate room.
