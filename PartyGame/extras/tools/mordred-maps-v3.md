# Minions of Mordred: map library, version 3

Three maps for each player count and win rate, numbered 1 to 105 to match the pictures (`mordred-maps-v3-5p.png` and so on). The shapes are in `mordred-maps-v3.ts`. Not in the game yet. Versions 1 and 2 are still here.

What changed from version 2: no place has a road to every place at the next stop (camp and the last stop aside), and every stop has at least 3 places, except the first stop of three maps.

Rules these were run with: two traps lose quest 1 and one loses any later quest, one trap per roamer per quest, scouts wrong 1 in 4 (hill 1 in 10, marsh 4 in 10), all eight cards, the same map for all five quests. Roamers walk at most two roads a turn from where they last stood.

Good wins is out of 1,200 fresh games, give or take about 3 points: the average of Minions laying traps as early as they can and Minions spreading them out, with those two in brackets. All bots, no people.

Shut out is how many times a game, all roamers together, a roamer cannot reach any place the party could go next.

| # | Players | About | Map | Places at each stop | Good wins | Shut out |
|---|---|---|---|---|---|---|
| 1 | 5 | 30% | Islands + 2 old snares | 4-4-4-3 | 30 (35/26) | 3.1 |
| 2 | 5 | 30% | Weave + 2 old snares | 4-4-4 | 32 (30/33) | 0.0 |
| 3 | 5 | 30% | Caterpillar + 2 old snares | 3-4-3-4 | 27 (34/20) | 0.0 |
| 4 | 5 | 40% | Four lanes + old snare | 4-4-4 | 42 (49/36) | 0.0 |
| 5 | 5 | 40% | Cask + old snare | 3-4-3 | 40 (46/34) | 0.0 |
| 6 | 5 | 40% | Barrel + old snare | 3-4-3 | 41 (48/34) | 0.0 |
| 7 | 5 | 50% | Three glens + old snare | 3-6-6 | 53 (55/52) | 1.7 |
| 8 | 5 | 50% | Meadow + old snare | 4-4-4 | 47 (46/47) | 0.0 |
| 9 | 5 | 50% | Side roads + no side paths, old snare | 3-4-4-3 | 47 (47/47) | 1.4 |
| 10 | 5 | 60% | Long cask | 3-4-4-3 | 62 (62/61) | 0.0 |
| 11 | 5 | 60% | Broad delta | 3-4-5 | 61 (60/62) | 0.0 |
| 12 | 5 | 60% | Late river | 3-4-4-4 | 56 (57/56) | 1.4 |
| 13 | 5 | 70% | Great barrel | 4-5-4 | 71 (74/69) | 0.0 |
| 14 | 5 | 70% | Two valleys | 4-4-4 | 70 (70/69) | 3.5 |
| 15 | 5 | 70% | Big caterpillar | 4-5-4-5 | 71 (74/68) | 0.5 |
| 16 | 6 | 30% | Long crossroads + 3 old snares | 3-3-3-3 | 26 (24/28) | 0.0 |
| 17 | 6 | 30% | Switchback + marsh, 3 old snares | 3-3-3 | 32 (26/38) | 0.0 |
| 18 | 6 | 30% | Caterpillar + marsh, 3 old snares | 3-4-3-4 | 29 (29/30) | 0.0 |
| 19 | 6 | 40% | Islands + 3 old snares | 4-4-4-3 | 40 (40/42) | 3.4 |
| 20 | 6 | 40% | Parting + marsh, 3 old snares | 2-4-4 | 40 (44/36) | 1.0 |
| 21 | 6 | 40% | Long barrel + 3 old snares | 3-4-4-3 | 36 (37/36) | 0.0 |
| 22 | 6 | 50% | Kite + 2 old snares | 3-5-4 | 52 (47/56) | 0.1 |
| 23 | 6 | 50% | Cask + 2 old snares | 3-4-3 | 51 (46/57) | 0.0 |
| 24 | 6 | 50% | Meadow + 2 old snares | 4-4-4 | 53 (52/54) | 0.0 |
| 25 | 6 | 60% | Barrel + no side paths, old snare | 3-4-3 | 60 (56/63) | 1.4 |
| 26 | 6 | 60% | Big barrel + 2 old snares | 4-5-4 | 58 (53/62) | 0.6 |
| 27 | 6 | 60% | Three glens + 2 old snares | 3-6-6 | 56 (53/60) | 2.1 |
| 28 | 6 | 70% | Long weave + old snare | 4-4-4-4 | 70 (72/67) | 0.0 |
| 29 | 6 | 70% | Ridge + 2 old snares | 5-5-5 | 69 (67/71) | 1.7 |
| 30 | 6 | 70% | Late river | 3-4-4-4 | 72 (70/74) | 1.6 |
| 31 | 7 | 30% | Kite + 2 old snares | 3-5-4 | 28 (32/25) | 0.1 |
| 32 | 7 | 30% | Islands + marsh, 2 old snares | 4-4-4-3 | 31 (35/26) | 3.0 |
| 33 | 7 | 30% | Cask + marsh, old snare | 3-4-3 | 32 (36/28) | 0.0 |
| 34 | 7 | 40% | Three glens + old snare | 3-6-6 | 42 (44/39) | 1.7 |
| 35 | 7 | 40% | Caterpillar + old snare | 3-4-3-4 | 40 (40/40) | 0.0 |
| 36 | 7 | 40% | Estuary + old snare | 3-4-5 | 38 (42/34) | 0.9 |
| 37 | 7 | 50% | Delta | 3-4-5 | 51 (53/48) | 0.0 |
| 38 | 7 | 50% | Barrel | 3-4-3 | 53 (56/50) | 0.0 |
| 39 | 7 | 50% | Long kite | 3-5-5-3 | 51 (54/48) | 0.0 |
| 40 | 7 | 60% | Long four lanes | 4-4-4-4 | 62 (71/54) | 0.0 |
| 41 | 7 | 60% | Long parting | 2-4-4-4 | 62 (69/54) | 1.2 |
| 42 | 7 | 60% | Big barrel | 4-5-4 | 63 (73/54) | 0.5 |
| 43 | 7 | 70% | Moor + no side paths | 5-5-5 | 68 (76/60) | 1.1 |
| 44 | 7 | 70% | Weave + no side paths | 4-4-4 | 68 (72/66) | 1.6 |
| 45 | 7 | 70% | Ridge + no side paths | 5-5-5 | 68 (75/61) | 2.4 |
| 46 | 8 | 30% | Caterpillar + marsh, 3 old snares | 3-4-3-4 | 33 (36/30) | 0.0 |
| 47 | 8 | 30% | Long switchback + 3 old snares | 3-3-3-3 | 29 (32/26) | 0.0 |
| 48 | 8 | 30% | Long barrel + 3 old snares | 3-4-4-3 | 35 (35/35) | 0.0 |
| 49 | 8 | 40% | Weave + 3 old snares | 4-4-4 | 42 (38/46) | 0.0 |
| 50 | 8 | 40% | Barrel + 3 old snares | 3-4-3 | 38 (37/40) | 0.0 |
| 51 | 8 | 40% | Islands + 3 old snares | 4-4-4-3 | 37 (38/36) | 3.4 |
| 52 | 8 | 50% | Big barrel + 2 old snares | 4-5-4 | 50 (48/53) | 0.7 |
| 53 | 8 | 50% | Four lanes + 2 old snares | 4-4-4 | 47 (48/47) | 0.0 |
| 54 | 8 | 50% | Switchback + no side paths, 2 old snares | 3-3-3 | 50 (48/52) | 0.0 |
| 55 | 8 | 60% | River + old snare | 4-4-4 | 60 (64/57) | 1.6 |
| 56 | 8 | 60% | Three glens + 2 old snares | 3-6-6 | 58 (56/59) | 2.0 |
| 57 | 8 | 60% | Closing + old snare | 4-4-3 | 57 (62/53) | 0.0 |
| 58 | 8 | 70% | Great barrel + old snare | 4-5-4 | 67 (68/67) | 0.0 |
| 59 | 8 | 70% | Broad delta | 3-4-5 | 72 (68/76) | 0.0 |
| 60 | 8 | 70% | Side roads + no side paths, old snare | 3-4-4-3 | 67 (65/68) | 1.4 |
| 61 | 9 | 30% | Islands + 2 old snares | 4-4-4-3 | 30 (30/31) | 4.5 |
| 62 | 9 | 30% | Broad waist + 2 old snares | 4-3-4 | 34 (31/37) | 0.0 |
| 63 | 9 | 30% | Long barrel + 2 old snares | 3-4-4-3 | 34 (40/29) | 0.0 |
| 64 | 9 | 40% | Switchback + marsh, old snare | 3-3-3 | 39 (40/37) | 0.0 |
| 65 | 9 | 40% | Old highway | 2-4-4-4 | 42 (46/38) | 0.0 |
| 66 | 9 | 40% | Four lanes + 2 old snares | 4-4-4 | 37 (34/40) | 0.0 |
| 67 | 9 | 50% | Late shortcut | 4-4-4-4 | 49 (48/50) | 0.0 |
| 68 | 9 | 50% | Big barrel | 4-5-4 | 48 (45/50) | 1.1 |
| 69 | 9 | 50% | Long switchback | 3-3-3-3 | 53 (57/50) | 0.0 |
| 70 | 9 | 60% | Side roads + no side paths | 3-4-4-3 | 62 (65/60) | 2.0 |
| 71 | 9 | 60% | Broad delta | 3-4-5 | 62 (62/62) | 0.0 |
| 72 | 9 | 60% | Estuary | 3-4-5 | 59 (60/58) | 1.9 |
| 73 | 9 | 70% | River + hill | 4-4-4 | 68 (66/70) | 3.3 |
| 74 | 9 | 70% | Great barrel + hill | 4-5-4 | 72 (67/76) | 0.0 |
| 75 | 9 | 70% | Kite + hill | 3-5-4 | 71 (76/66) | 0.2 |
| 76 | 10 | 30% | Ford | 4-4-4-4 | 31 (34/28) | 5.2 |
| 77 | 10 | 30% | Long meadow | 4-4-4-4 | 30 (36/24) | 0.0 |
| 78 | 10 | 30% | Weave | 4-4-4 | 29 (36/22) | 0.0 |
| 79 | 10 | 40% | Long kite | 3-5-5-3 | 40 (45/36) | 0.1 |
| 80 | 10 | 40% | Three glens | 3-6-6 | 40 (45/35) | 2.8 |
| 81 | 10 | 40% | Switchback | 3-3-3 | 36 (45/27) | 0.0 |
| 82 | 10 | 50% | Long moor + hill | 4-5-5-4 | 51 (56/45) | 0.0 |
| 83 | 10 | 50% | Great barrel + hill | 4-5-4 | 49 (55/43) | 0.0 |
| 84 | 10 | 50% | Four lanes + no side paths, 2 hills | 4-4-4 | 49 (56/43) | 0.7 |
| 85 | 10 | 60% | Caterpillar + hills all the way | 3-4-3-4 | 62 (68/57) | 0.0 |
| 86 | 10 | 60% | Long barrel + hills all the way | 3-4-4-3 | 59 (64/54) | 0.0 |
| 87 | 10 | 60% | River + hills all the way | 4-4-4 | 56 (56/56) | 3.1 |
| 88 | 10 | 70% | Estuary + high ground | 3-4-5 | 72 (79/66) | 2.4 |
| 89 | 10 | 70% | Barrel + high ground | 3-4-3 | 71 (82/60) | 0.0 |
| 90 | 10 | 70% | Side roads + high ground | 3-4-4-3 | 69 (78/59) | 0.0 |
| 91 | 11 | 30% | Islands + 3 old snares | 4-4-4-3 | 34 (28/41) | 4.6 |
| 92 | 11 | 30% | Caterpillar + 3 old snares | 3-4-3-4 | 33 (32/34) | 0.0 |
| 93 | 11 | 30% | Long crossroads + marsh, 2 old snares | 3-3-3-3 | 32 (32/32) | 0.0 |
| 94 | 11 | 40% | Long barrel + 2 old snares | 3-4-4-3 | 39 (41/38) | 0.0 |
| 95 | 11 | 40% | Long switchback + 2 old snares | 3-3-3-3 | 36 (34/38) | 0.0 |
| 96 | 11 | 40% | Broad waist + old snare | 4-3-4 | 44 (39/48) | 0.0 |
| 97 | 11 | 50% | Waist | 4-3-4 | 51 (47/54) | 0.0 |
| 98 | 11 | 50% | Opening + old snare | 3-3-4 | 51 (43/59) | 0.0 |
| 99 | 11 | 50% | Late river + old snare | 3-4-4-4 | 52 (55/49) | 2.5 |
| 100 | 11 | 60% | Cask | 3-4-3 | 61 (62/60) | 0.0 |
| 101 | 11 | 60% | Kite + old snare | 3-5-4 | 57 (54/61) | 0.2 |
| 102 | 11 | 60% | Barrel + no side paths, old snare | 3-4-3 | 57 (54/60) | 1.9 |
| 103 | 11 | 70% | Weave + no side paths, hill | 4-4-4 | 67 (68/67) | 2.6 |
| 104 | 11 | 70% | Great barrel + no side paths, hill | 4-5-4 | 72 (68/78) | 0.0 |
| 105 | 11 | 70% | Meadow + no side paths, hill | 4-4-4 | 71 (65/76) | 0.8 |

## Every map tried

A star means 1,200 fresh games. The rest had 280 to 400, give or take about 5 or 6 points. A dash was not run.

| Map | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|
| Back gate | 68 (71/64) | 82 (85/79) | 62 (66/58) | 77 (82/72) | 44 (41/47) | 24 (33/16) | 46 (45/48) |
| Barrel | 66 (66/64) | 74 (72/76) | 53 (56/50)* | 76 (76/76) | 55 (60/50)* | 39 (50/28) | 56 (60/52) |
| Barrel + 2 hills | - | - | - | - | - | 55 (62/47) | - |
| Barrel + 2 old snares | 26 (33/20) | 47 (44/50)* | 28 (29/28)* | 45 (45/45) | 40 (38/42)* | - | 46 (39/54) |
| Barrel + 3 old snares | - | 37 (34/40) | - | 38 (37/40)* | - | - | - |
| Barrel + high ground | - | - | - | - | - | 71 (82/60)* | - |
| Barrel + hill | - | - | - | - | 68 (76/61) | 44 (53/36) | 74 (81/67) |
| Barrel + hills all the way | - | - | - | - | - | 57 (60/54) | - |
| Barrel + marsh, 2 old snares | - | 45 (44/46) | - | 37 (34/40) | - | - | - |
| Barrel + marsh, 3 old snares | - | 28 (25/30) | - | 34 (32/36) | - | - | - |
| Barrel + marsh, old snare | 36 (41/31) | - | 33 (38/28) | - | 47 (54/39) | - | 46 (49/42) |
| Barrel + no side paths | 64 (63/65)* | - | 56 (57/56) | - | 62 (67/58) | - | 63 (66/61) |
| Barrel + no side paths, 2 old snares | - | 50 (48/52)* | - | 52 (49/55)* | - | - | - |
| Barrel + no side paths, marsh, 3 old snares | - | 38 (34/42)* | - | - | - | - | - |
| Barrel + no side paths, old snare | 45 (46/45) | 60 (56/63)* | 37 (41/34) | 67 (67/67) | 56 (56/56) | - | 57 (54/60)* |
| Barrel + old snare | 41 (48/34)* | 56 (55/58) | 34 (37/31) | 64 (67/61) | 51 (56/45) | - | 54 (54/54) |
| Big barrel | 66 (70/63) | 88 (92/83) | 63 (73/54)* | 80 (88/72) | 48 (45/50)* | 28 (35/20) | 47 (43/52) |
| Big barrel + 2 hills | - | - | - | - | - | 49 (54/44) | - |
| Big barrel + 2 old snares | - | 58 (53/62)* | - | 50 (48/53)* | - | - | - |
| Big barrel + high ground | - | - | - | - | - | 59 (67/50) | - |
| Big barrel + hill | - | - | 81 (84/77) | - | 65 (69/61) | 48 (54/41) | - |
| Big barrel + hills all the way | - | - | - | - | - | 55 (58/52) | - |
| Big barrel + no side paths | 67 (68/66) | - | 68 (74/63)* | - | 54 (50/57)* | - | - |
| Big barrel + no side paths, 2 old snares | - | 61 (58/65) | - | 57 (60/54) | - | - | - |
| Big barrel + no side paths, old snare | 54 (54/54)* | 71 (74/69) | - | 70 (73/68)* | - | - | - |
| Big barrel + old snare | 45 (49/41) | 66 (69/62) | 45 (53/38) | 72 (73/71) | 45 (38/53) | - | 54 (46/61) |
| Big caterpillar | 71 (74/68)* | 85 (88/81) | 64 (72/58) | 78 (80/77) | 54 (51/56) | 28 (32/24) | 54 (48/61) |
| Big waist | 72 (76/68) | 90 (93/88) | 67 (77/57) | 82 (90/74) | 61 (72/50) | 40 (59/21) | 56 (62/49) |
| Big waist + 2 hills | - | - | - | - | - | 58 (74/42) | - |
| Big waist + high ground | - | - | - | - | - | 62 (76/48) | - |
| Big waist + hill | - | - | - | - | 76 (89/64) | 56 (74/39) | 74 (85/64) |
| Big waist + hills all the way | - | - | - | - | - | 63 (76/50) | - |
| Broad delta | 61 (60/62)* | 72 (67/78) | 52 (55/49) | 72 (68/76)* | 62 (62/62)* | 35 (38/32) | 64 (62/65) |
| Broad fork | 56 (61/52) | 72 (82/62) | 54 (66/42) | 76 (78/75) | 55 (64/46) | 38 (51/24) | 64 (71/57)* |
| Broad fork + 2 hills | - | - | - | - | - | 55 (66/44) | - |
| Broad fork + high ground | - | - | - | - | - | 68 (79/57) | - |
| Broad fork + hill | - | - | - | - | - | 49 (59/39) | - |
| Broad fork + hills all the way | - | - | - | - | - | 55 (68/43) | - |
| Broad fork + old snare | - | - | - | - | - | - | 59 (67/51) |
| Broad waist | 68 (66/68) | 83 (84/82) | 66 (74/58) | 79 (86/72) | 48 (46/50) | 24 (30/17) | 54 (51/56) |
| Broad waist + 2 hills | - | - | - | - | - | 46 (53/38)* | - |
| Broad waist + 2 old snares | 24 (18/31) | 46 (45/46)* | 23 (23/23) | 47 (50/44) | 34 (31/37)* | - | 35 (29/42)* |
| Broad waist + 3 old snares | - | 26 (21/31) | - | 35 (29/40) | - | - | - |
| Broad waist + hill | - | - | - | - | 68 (68/68)* | 44 (50/39) | - |
| Broad waist + marsh, 3 old snares | - | 26 (19/32) | - | 34 (29/39) | - | - | - |
| Broad waist + marsh, old snare | 42 (45/39) | - | - | - | - | - | 39 (36/42) |
| Broad waist + no side paths | - | - | - | - | 53 (46/59) | - | - |
| Broad waist + old snare | - | 65 (69/61) | - | 57 (62/52) | 35 (35/34) | - | 44 (39/48)* |
| Cask | 64 (60/66) | 70 (68/71) | 48 (53/44) | 77 (74/80) | 56 (58/52) | 37 (45/29) | 61 (62/60)* |
| Cask + 2 hills | - | - | - | - | - | 44 (47/41) | - |
| Cask + 2 old snares | 34 (33/36) | 51 (46/57)* | 20 (24/16) | 51 (48/55) | 46 (44/48)* | - | 49 (41/57) |
| Cask + 3 old snares | - | 36 (32/39) | - | 44 (35/52)* | - | - | - |
| Cask + high ground | - | - | - | - | - | 67 (76/58)* | - |
| Cask + hill | - | - | - | - | 70 (78/63) | 45 (56/34)* | 74 (79/69)* |
| Cask + hills all the way | - | - | - | - | - | 45 (48/41) | - |
| Cask + marsh, 2 old snares | - | 47 (44/49) | - | 45 (41/49) | - | - | - |
| Cask + marsh, 3 old snares | - | 34 (28/41) | - | 34 (32/36) | - | - | - |
| Cask + marsh, old snare | 46 (47/44) | - | 32 (36/28)* | - | 49 (46/51) | - | 48 (50/45) |
| Cask + old snare | 40 (46/34)* | 51 (46/55) | 37 (39/35) | 59 (58/61) | 53 (49/57) | - | 64 (53/75) |
| Caterpillar | 60 (64/56) | 73 (66/80) | 56 (55/56) | 72 (67/77) | 53 (56/50) | 42 (52/32) | 60 (63/57) |
| Caterpillar + 2 hills | - | - | - | - | - | 51 (64/39) | - |
| Caterpillar + 2 old snares | 27 (34/20)* | 46 (44/48) | 22 (23/21) | 47 (46/48) | 34 (40/27)* | - | 38 (41/36)* |
| Caterpillar + 3 old snares | - | 34 (35/34) | - | 32 (35/30) | - | - | 33 (32/34)* |
| Caterpillar + high ground | - | - | - | - | - | 72 (79/65) | - |
| Caterpillar + hill | - | - | - | - | - | 48 (60/36) | 73 (79/66) |
| Caterpillar + hills all the way | - | - | - | - | - | 62 (68/57)* | - |
| Caterpillar + marsh, 2 old snares | - | 42 (44/39)* | - | 39 (45/32) | - | - | - |
| Caterpillar + marsh, 3 old snares | - | 29 (29/30)* | - | 33 (36/30)* | - | - | - |
| Caterpillar + marsh, old snare | 39 (48/30) | - | 28 (31/24) | - | 45 (50/39) | - | 48 (54/42) |
| Caterpillar + old snare | 38 (39/36) | 62 (60/65) | 40 (40/40)* | 57 (56/58) | 42 (52/31) | - | 51 (47/55) |
| Closing | 68 (74/62) | 90 (92/88) | 63 (72/54) | 78 (86/71) | 48 (50/46) | 31 (38/25) | 49 (46/52) |
| Closing + 2 hills | - | - | - | - | - | 45 (54/36) | - |
| Closing + 2 old snares | 25 (26/25) | 59 (57/61) | 33 (34/31) | 48 (49/48) | 35 (30/40)* | - | 40 (34/46) |
| Closing + 3 old snares | - | 44 (35/52)* | - | 33 (27/39) | - | - | - |
| Closing + hill | - | - | - | - | - | 43 (51/36) | - |
| Closing + marsh, 2 old snares | - | - | - | - | - | - | 39 (30/47)* |
| Closing + marsh, 3 old snares | - | 38 (32/44)* | - | 34 (28/40)* | - | - | - |
| Closing + marsh, old snare | 36 (43/29) | - | - | - | - | - | 45 (40/51)* |
| Closing + no side paths | 70 (76/63) | - | - | - | - | - | - |
| Closing + old snare | - | 74 (71/76) | - | 57 (62/53)* | 43 (39/47) | - | 46 (44/49) |
| Concertina | 70 (75/65) | 88 (92/86) | 65 (73/56)* | 79 (86/72) | 45 (47/43)* | 27 (35/20) | 51 (48/54) |
| Concertina + 2 hills | - | - | - | - | - | 48 (55/40) | - |
| Concertina + 2 old snares | 26 (31/21) | 54 (56/53) | 27 (30/24) | 39 (46/31) | 25 (27/23)* | - | 37 (36/37) |
| Concertina + 3 old snares | - | 38 (36/39)* | - | 27 (29/26) | - | - | - |
| Concertina + hill | - | - | - | - | - | 42 (51/34) | - |
| Concertina + marsh, 3 old snares | - | 33 (34/32) | - | 24 (26/22) | - | - | - |
| Concertina + marsh, old snare | 43 (48/38) | - | - | - | - | - | - |
| Concertina + old snare | - | 69 (70/67) | - | 58 (61/55) | 34 (35/34) | - | 48 (45/50) |
| Crossroads | 59 (62/56) | 75 (68/82) | 54 (57/52) | 72 (70/74)* | 57 (62/53) | 35 (41/30) | 60 (64/54) |
| Crossroads + 2 old snares | 23 (25/21) | 46 (39/54) | 27 (24/29) | 36 (34/39) | 38 (30/45) | - | 42 (30/54) |
| Crossroads + 3 old snares | - | 33 (26/39) | - | 40 (36/45) | - | - | - |
| Crossroads + marsh, 2 old snares | - | 44 (42/46) | - | 38 (32/43) | - | - | 39 (34/44)* |
| Crossroads + marsh, 3 old snares | - | 30 (28/31) | - | 32 (26/37) | - | - | - |
| Crossroads + marsh, old snare | 36 (41/31)* | - | 33 (39/27) | - | 35 (29/40) | - | 47 (43/51) |
| Crossroads + old snare | 39 (49/29) | 54 (54/54) | 37 (42/31) | 58 (56/60) | 46 (44/49) | - | 55 (49/61) |
| Delta | 66 (68/63) | 73 (71/76) | 51 (53/48)* | 78 (76/78) | 55 (60/51) | 36 (46/26) | 60 (65/56) |
| Estuary | 64 (66/62) | 72 (70/74) | 54 (51/56) | 77 (80/74) | 59 (60/58)* | 38 (42/35)* | 60 (57/63)* |
| Estuary + 2 hills | - | - | - | - | - | 57 (66/49) | - |
| Estuary + 2 old snares | - | 55 (49/61) | - | 55 (55/56) | - | - | - |
| Estuary + high ground | - | - | - | - | - | 72 (79/66)* | - |
| Estuary + hill | - | - | - | - | - | 54 (64/44) | 79 (81/77) |
| Estuary + hills all the way | - | - | - | - | - | 56 (66/46) | - |
| Estuary + old snare | - | 64 (58/69) | 38 (42/34)* | 59 (59/59)* | 54 (59/48) | - | 58 (54/61) |
| Fanfare | 65 (64/65) | 74 (72/78) | 52 (58/46) | 80 (77/84) | 63 (60/65)* | 37 (44/30) | 65 (63/68)* |
| Fanfare + 2 hills | - | - | - | - | - | 53 (60/46) | - |
| Fanfare + high ground | - | - | - | - | - | 64 (73/56) | - |
| Fanfare + hill | - | - | - | - | 76 (76/75) | 48 (58/38)* | 76 (76/75) |
| Fanfare + hills all the way | - | - | - | - | - | 57 (61/52) | - |
| Five lanes | 77 (81/72) | 93 (96/90) | 69 (78/59) | 88 (94/82) | 64 (74/54) | 33 (51/16) | 61 (70/52) |
| Five lanes + 2 hills | - | - | - | - | - | 57 (75/39) | - |
| Five lanes + 2 old snares | - | 67 (71/62) | - | 65 (74/56) | - | - | - |
| Five lanes + high ground | - | - | - | - | - | 66 (76/56) | - |
| Five lanes + hill | - | - | 79 (87/71) | - | 79 (89/69) | 55 (74/37) | 75 (86/64) |
| Five lanes + hills all the way | - | - | - | - | - | 59 (72/46) | - |
| Five lanes + no side paths | - | - | 64 (70/59) | - | - | - | 57 (64/50) |
| Five lanes + no side paths, 2 hills | - | - | - | - | - | 64 (79/49) | - |
| Five lanes + no side paths, hill | - | - | - | - | - | - | 76 (86/66) |
| Five lanes + old snare | - | - | - | 74 (81/66) | - | - | - |
| Ford | 72 (72/71) | 87 (89/84) | 65 (72/58)* | 79 (82/76) | 52 (48/56) | 31 (34/28)* | 56 (49/63) |
| Fork | 50 (60/40) | 72 (80/64) | 60 (70/51)* | 74 (84/64) | 54 (74/34) | 40 (58/22) | 61 (74/48) |
| Fork + 2 old snares | - | 45 (51/38) | - | 46 (53/40) | - | - | - |
| Fork + 3 old snares | - | 49 (51/46) | - | 38 (41/36) | - | - | - |
| Fork + old snare | 34 (51/16) | - | 42 (51/33) | - | 50 (62/39) | - | 54 (58/50) |
| Four lanes | 68 (71/64) | 87 (90/84) | 64 (74/54) | 78 (82/75) | 47 (50/43) | 29 (36/21) | 54 (48/59) |
| Four lanes + 2 hills | - | - | - | - | - | 49 (57/41) | - |
| Four lanes + 2 old snares | 27 (30/24) | 58 (52/64) | 37 (40/34)* | 47 (48/47)* | 37 (34/40)* | - | 46 (37/54) |
| Four lanes + 3 old snares | - | 44 (35/52) | - | 37 (31/43) | - | - | - |
| Four lanes + high ground | - | - | - | - | - | 64 (70/58) | - |
| Four lanes + hill | - | - | 76 (84/68) | - | 65 (68/62)* | 46 (54/38) | - |
| Four lanes + hills all the way | - | - | - | - | - | 52 (61/43) | - |
| Four lanes + marsh, 3 old snares | - | 41 (34/48) | - | 34 (32/36) | - | - | - |
| Four lanes + marsh, old snare | 33 (37/29) | - | - | - | - | - | 46 (43/49) |
| Four lanes + no side paths | 66 (69/62) | - | 66 (73/59) | - | 50 (48/52)* | - | 55 (52/58)* |
| Four lanes + no side paths, 2 hills | - | - | - | - | - | 49 (56/43)* | - |
| Four lanes + no side paths, 2 old snares | - | 60 (53/67) | - | 53 (57/49) | - | - | - |
| Four lanes + no side paths, hill | - | - | - | - | - | - | 65 (58/71) |
| Four lanes + no side paths, old snare | - | 67 (70/64) | - | 66 (69/63) | - | - | - |
| Four lanes + old snare | 42 (49/36)* | 67 (70/64)* | 44 (52/35) | 59 (63/55) | 44 (41/47) | - | 46 (40/51) |
| Great barrel | 71 (74/69)* | 88 (89/87) | 65 (77/54) | 85 (83/86) | 56 (49/63) | 29 (38/20) | 59 (52/66) |
| Great barrel + 2 hills | - | - | - | - | - | 48 (57/39) | - |
| Great barrel + 2 old snares | - | 56 (52/60)* | - | 57 (51/63) | - | - | - |
| Great barrel + high ground | - | - | - | - | - | 57 (64/51) | - |
| Great barrel + hill | - | - | 78 (86/70) | - | 72 (67/76)* | 49 (55/43)* | 71 (65/78) |
| Great barrel + hills all the way | - | - | - | - | - | 52 (54/50)* | - |
| Great barrel + no side paths | - | - | 61 (71/51) | - | - | - | 57 (49/65) |
| Great barrel + no side paths, 2 hills | - | - | - | - | - | 49 (59/39) | - |
| Great barrel + no side paths, hill | - | - | - | - | - | - | 72 (68/78)* |
| Great barrel + old snare | - | - | - | 67 (68/67)* | - | - | - |
| Great waist | 72 (76/68) | 91 (94/88) | 63 (74/53) | 84 (86/82) | 63 (68/58) | 36 (52/21) | 61 (69/52) |
| Islands | 64 (67/62) | 86 (86/88) | 64 (72/55) | 79 (82/76) | 51 (47/55)* | 31 (37/25) | 55 (50/60) |
| Islands + 2 hills | - | - | - | - | - | 50 (46/53) | - |
| Islands + 2 old snares | 30 (35/26)* | 54 (54/55)* | 36 (38/34) | 49 (56/43) | 30 (30/31)* | - | 39 (36/41)* |
| Islands + 3 old snares | - | 40 (40/42)* | - | 37 (38/36)* | - | - | 34 (28/41)* |
| Islands + hill | - | - | 79 (85/72) | - | 72 (70/74) | 46 (50/42) | - |
| Islands + marsh, 2 old snares | - | - | 31 (35/26)* | - | - | - | - |
| Islands + marsh, 3 old snares | - | 40 (38/41)* | - | 38 (39/36)* | - | - | - |
| Islands + marsh, old snare | 46 (56/36) | - | - | - | - | - | 45 (41/49) |
| Islands + no side paths | - | - | 64 (72/56) | - | 49 (50/48) | - | - |
| Islands + old snare | 48 (55/42)* | 68 (70/66) | 45 (50/41) | 65 (70/59) | 40 (42/38)* | - | 42 (39/46)* |
| Kite | 63 (62/64) | 74 (71/76) | 49 (52/45) | 78 (75/82) | 58 (62/54) | 37 (45/29) | 60 (64/56) |
| Kite + 2 hills | - | - | - | - | - | 51 (60/42)* | - |
| Kite + 2 old snares | - | 52 (47/56)* | 28 (32/25)* | 53 (51/56)* | 47 (43/51) | - | 52 (35/69) |
| Kite + high ground | - | - | - | - | - | 67 (80/54) | - |
| Kite + hill | - | - | - | - | 71 (76/66)* | 48 (62/34) | 78 (84/72) |
| Kite + hills all the way | - | - | - | - | - | 53 (66/39) | - |
| Kite + old snare | 46 (47/44)* | 63 (61/64) | 38 (42/33) | 70 (71/69) | 59 (59/59) | - | 57 (54/61)* |
| Late river | 56 (57/56)* | 72 (70/74)* | 53 (52/54)* | 75 (72/77) | 55 (62/48) | 37 (48/27) | 64 (67/62) |
| Late river + 2 hills | - | - | - | - | - | 56 (66/46) | - |
| Late river + hill | - | - | - | - | - | 49 (64/35) | - |
| Late river + old snare | - | - | - | - | - | - | 52 (55/49)* |
| Late shortcut | 71 (74/68) | 84 (88/80) | 62 (72/52) | 77 (78/76) | 49 (48/50)* | 30 (37/22) | 55 (50/60)* |
| Little delta | 48 (60/36) | 76 (80/72) | 58 (66/50) | 67 (78/55) | 52 (68/36) | 34 (48/21) | 59 (71/47) |
| Long barrel | 60 (64/55) | 72 (66/78) | 56 (58/55) | 74 (71/77)* | 51 (54/47) | 44 (52/35) | 58 (59/58)* |
| Long barrel + 2 hills | - | - | - | - | - | 53 (64/42) | - |
| Long barrel + 2 old snares | 24 (31/16) | 49 (46/52) | 23 (26/20) | 44 (47/40) | 34 (40/29)* | - | 39 (41/38)* |
| Long barrel + 3 old snares | - | 36 (37/36)* | - | 35 (35/35)* | - | - | - |
| Long barrel + high ground | - | - | - | - | - | 70 (78/62)* | - |
| Long barrel + hill | - | - | - | - | 65 (78/53) | 49 (59/38) | 72 (79/64) |
| Long barrel + hills all the way | - | - | - | - | - | 59 (64/54)* | - |
| Long barrel + marsh, 2 old snares | - | 37 (39/36) | - | 39 (44/33) | - | - | - |
| Long barrel + marsh, 3 old snares | - | 29 (28/30) | - | 33 (38/29) | - | - | - |
| Long barrel + marsh, old snare | 42 (49/36) | - | 27 (32/23) | - | - | - | - |
| Long barrel + old snare | 37 (40/34) | 57 (55/59)* | 37 (41/32) | 56 (59/53) | 42 (53/32) | - | 53 (54/52) |
| Long cask | 62 (62/61)* | 74 (68/79) | 53 (58/47) | 75 (70/80) | 64 (61/67) | 39 (48/30) | 62 (60/65) |
| Long crossroads | 57 (59/56)* | 73 (72/74) | 54 (58/50) | 78 (78/78) | 52 (56/49) | 32 (40/23) | 56 (60/52) |
| Long crossroads + 2 old snares | - | - | 21 (23/19) | - | 26 (26/26) | - | 39 (34/44) |
| Long crossroads + 3 old snares | - | 26 (24/28)* | - | 25 (26/24) | - | - | - |
| Long crossroads + marsh, 2 old snares | - | 36 (36/37)* | - | 31 (39/23) | - | - | 32 (32/32)* |
| Long crossroads + marsh, 3 old snares | - | 26 (22/29) | - | 24 (29/20) | - | - | - |
| Long crossroads + marsh, old snare | - | - | 31 (37/26) | - | - | - | - |
| Long crossroads + old snare | 32 (36/29) | 54 (56/51) | 35 (36/34)* | 55 (50/59)* | - | - | 47 (46/47) |
| Long delta | 53 (64/42) | 72 (75/70) | 58 (66/52) | 69 (80/58) | 56 (72/40) | 35 (50/20) | 57 (63/50) |
| Long fork | 48 (65/30) | 74 (80/67) | 59 (65/53) | 68 (78/57) | 51 (70/32) | 36 (54/20) | 54 (63/46) |
| Long fork + 2 old snares | - | 41 (47/36) | - | 47 (59/34) | - | - | - |
| Long fork + 3 old snares | - | 41 (46/35) | - | 31 (36/25) | - | - | - |
| Long fork + old snare | 30 (41/19) | - | 50 (59/41) | - | 36 (51/22) | - | 51 (58/44) |
| Long four lanes | 72 (72/71) | 86 (88/84) | 62 (71/54)* | 80 (82/76) | 48 (48/49) | 29 (36/22) | 55 (51/60)* |
| Long kite | 68 (64/72) | 74 (72/76) | 51 (54/48)* | 77 (68/86) | 61 (60/61)* | 40 (45/36)* | 65 (68/62) |
| Long kite + 2 hills | - | - | - | - | - | 55 (64/46) | - |
| Long kite + hill | - | - | - | - | 74 (76/73) | 56 (67/46) | 80 (80/79) |
| Long meadow | 71 (74/68) | 86 (88/84) | 64 (74/55) | 83 (84/82) | 49 (44/54) | 30 (36/24)* | 52 (40/64) |
| Long moor | 69 (72/66) | 85 (87/83) | 61 (70/51) | 81 (82/80) | 52 (46/58) | 34 (43/25) | 59 (46/72) |
| Long moor + 2 hills | - | - | - | - | - | 46 (46/46) | - |
| Long moor + high ground | - | - | - | - | - | 57 (66/48) | - |
| Long moor + hill | - | - | - | - | 74 (71/76) | 51 (56/45)* | 74 (72/76)* |
| Long moor + hills all the way | - | - | - | - | - | 60 (65/56) | - |
| Long narrowing | 75 (82/68) | 88 (94/82) | 67 (78/56) | 86 (91/82) | 64 (76/52) | 38 (54/21) | 58 (68/48) |
| Long narrowing + 2 hills | - | - | - | - | - | 55 (72/38) | - |
| Long narrowing + hill | - | - | - | - | 71 (83/60) | 54 (69/38) | 78 (86/70) |
| Long parting | 53 (66/40) | 78 (84/72) | 62 (69/54)* | 71 (82/59)* | 61 (78/44) | 39 (56/22) | 61 (72/50) |
| Long river | 69 (75/62)* | 87 (88/86) | 62 (72/50) | 78 (81/74) | 47 (48/46) | 27 (34/20) | 47 (50/44) |
| Long switchback | 60 (60/61) | 73 (72/74) | 56 (59/52) | 78 (78/78) | 53 (57/50)* | 33 (44/22) | 53 (56/51) |
| Long switchback + 2 old snares | - | - | 21 (22/19) | - | 25 (29/21) | - | 36 (34/38)* |
| Long switchback + 3 old snares | - | 31 (29/34) | - | 29 (32/26)* | - | - | - |
| Long switchback + marsh, 2 old snares | - | 30 (31/29) | - | 31 (36/26) | - | - | - |
| Long switchback + marsh, 3 old snares | - | 22 (16/28) | - | 22 (24/21) | - | - | - |
| Long switchback + marsh, old snare | - | - | 25 (32/19) | - | - | - | - |
| Long switchback + old snare | - | 56 (58/54) | 38 (44/31) | 55 (59/51) | - | - | - |
| Long weave | 72 (76/69) | 88 (90/84) | 65 (73/58)* | 78 (82/74) | 48 (46/49) | 29 (38/20) | 49 (44/55) |
| Long weave + 2 old snares | - | 57 (56/59) | - | 47 (50/44)* | - | - | - |
| Long weave + hill | - | - | - | - | 64 (63/66) | - | - |
| Long weave + no side paths | - | - | - | - | 55 (56/55) | - | - |
| Long weave + old snare | - | 70 (72/67)* | - | 60 (64/57) | 37 (43/32)* | - | 42 (39/46) |
| Meadow | 72 (71/72) | 86 (89/82) | 64 (75/54) | 81 (83/78) | 52 (48/56) | 30 (35/24)* | 55 (48/62) |
| Meadow + 2 old snares | - | 53 (52/54)* | - | 54 (56/51) | - | - | - |
| Meadow + high ground | - | - | - | - | - | 57 (64/50) | - |
| Meadow + hill | - | - | 76 (86/65) | - | 70 (62/78) | - | - |
| Meadow + hills all the way | - | - | - | - | - | 53 (54/52)* | - |
| Meadow + no side paths | 68 (74/62) | - | 64 (73/56)* | - | 56 (48/64) | - | 55 (44/66) |
| Meadow + no side paths, 2 hills | - | - | - | - | - | 54 (56/51) | - |
| Meadow + no side paths, hill | - | - | - | - | - | - | 71 (65/76)* |
| Meadow + old snare | 47 (46/47)* | 64 (68/61) | 38 (52/24) | 62 (62/62)* | 50 (43/56) | - | 41 (34/49) |
| Moor | 77 (85/69) | 95 (96/95) | 66 (76/56) | 84 (84/84) | 66 (72/58) | 39 (54/24) | 62 (69/56) |
| Moor + 2 hills | - | - | - | - | - | 60 (76/44) | - |
| Moor + 2 old snares | - | 64 (69/59) | - | 63 (65/62)* | - | - | - |
| Moor + high ground | - | - | - | - | - | 62 (71/52) | - |
| Moor + hill | - | - | 78 (89/68) | - | 84 (90/79) | 53 (71/36) | 82 (86/79) |
| Moor + hills all the way | - | - | - | - | - | 62 (75/50) | - |
| Moor + no side paths | - | - | 68 (76/60)* | - | - | - | 62 (70/55) |
| Moor + no side paths, 2 hills | - | - | - | - | - | 59 (71/47) | - |
| Moor + no side paths, hill | - | - | - | - | - | - | 82 (86/79)* |
| Moor + old snare | - | - | - | 77 (85/69) | - | - | - |
| Narrowing | 73 (80/66) | 90 (92/86) | 66 (75/56) | 82 (88/76) | 65 (76/54) | 36 (52/21) | 56 (68/46) |
| Narrowing + 2 hills | - | - | - | - | - | 57 (74/41) | - |
| Narrowing + high ground | - | - | - | - | - | 66 (78/54) | - |
| Narrowing + hill | - | - | - | - | 76 (88/65) | 59 (81/38) | 78 (86/69) |
| Narrowing + hills all the way | - | - | - | - | - | 62 (74/50) | - |
| Old highway | 62 (65/59)* | 80 (86/72) | 57 (64/50) | 76 (81/70) | 42 (46/38)* | 26 (32/20) | 47 (44/50)* |
| Opening | 62 (63/60) | 69 (62/76) | 53 (54/52) | 74 (72/76) | 57 (57/57) | 40 (49/32) | 60 (60/60) |
| Opening + high ground | - | - | - | - | - | 65 (70/60) | - |
| Opening + hills all the way | - | - | - | - | - | 48 (53/42) | - |
| Opening + no side paths, old snare | 45 (48/42)* | - | - | - | - | - | - |
| Opening + old snare | - | - | - | - | - | - | 51 (43/59)* |
| Parting | 47 (64/30) | 69 (76/62) | 60 (66/53) | 72 (82/62) | 54 (74/34) | 39 (60/18) | 66 (80/52) |
| Parting + 2 hills | - | - | - | - | - | 59 (76/41) | - |
| Parting + 2 old snares | - | 55 (56/54)* | - | 49 (56/43) | - | - | - |
| Parting + 3 old snares | - | 48 (49/46)* | - | - | - | - | - |
| Parting + high ground | - | - | - | - | - | 68 (81/56) | - |
| Parting + hill | - | - | - | - | - | 54 (74/33) | 77 (87/67) |
| Parting + hills all the way | - | - | - | - | - | 58 (73/42) | - |
| Parting + marsh, 3 old snares | - | 40 (44/36)* | - | - | - | - | - |
| Parting + old snare | 33 (46/20) | 59 (71/46) | 46 (59/33) | 68 (79/56) | 44 (52/36)* | - | 55 (61/50) |
| Ridge | 77 (84/70) | 93 (95/91) | 70 (82/58) | 84 (86/82) | 65 (72/59) | 35 (47/22) | 65 (74/56) |
| Ridge + 2 hills | - | - | - | - | - | 63 (72/54) | - |
| Ridge + 2 old snares | - | 69 (67/71)* | - | 65 (61/69) | - | - | - |
| Ridge + high ground | - | - | - | - | - | 65 (76/54) | - |
| Ridge + hill | - | - | 82 (89/75) | - | 89 (90/89) | 60 (72/47) | 85 (87/83) |
| Ridge + hills all the way | - | - | - | - | - | 65 (72/59)* | - |
| Ridge + no side paths | - | - | 68 (75/61)* | - | - | - | 66 (71/61) |
| Ridge + no side paths, 2 hills | - | - | - | - | - | 64 (75/52) | - |
| Ridge + no side paths, hill | - | - | - | - | - | - | 83 (86/80)* |
| Ridge + old snare | - | - | - | 76 (79/73) | - | - | - |
| River | 71 (74/68) | 85 (88/82) | 67 (78/55) | 80 (88/72) | 52 (46/58) | 27 (32/22) | 54 (48/60) |
| River + 2 hills | - | - | - | - | - | 52 (50/55) | - |
| River + 2 old snares | - | 58 (52/63) | - | 55 (58/51) | - | - | - |
| River + high ground | - | - | - | - | - | 63 (66/60) | - |
| River + hill | - | - | 78 (82/73) | - | 68 (66/70)* | 48 (46/50) | - |
| River + hills all the way | - | - | - | - | - | 56 (56/56)* | - |
| River + no side paths | - | - | 64 (72/56) | - | 54 (50/59) | - | - |
| River + old snare | 44 (47/42)* | 68 (68/68)* | 44 (48/40)* | 60 (64/57)* | 48 (44/51) | - | 51 (42/60) |
| Shoulder | 57 (54/60) | 74 (70/78)* | 57 (65/49) | 74 (72/76) | 53 (58/48) | 36 (43/28) | 58 (62/55) |
| Side roads | 60 (60/61) | 76 (73/79) | 53 (58/48)* | 74 (72/76) | 58 (60/56) | 38 (50/26) | 64 (66/62) |
| Side roads + 2 hills | - | - | - | - | - | 53 (64/41) | - |
| Side roads + 2 old snares | - | 51 (44/58) | 28 (32/23) | 49 (50/47) | 34 (41/28) | - | 45 (44/46) |
| Side roads + high ground | - | - | - | - | - | 69 (78/59)* | - |
| Side roads + hill | - | - | - | - | - | 48 (63/33) | 82 (87/76) |
| Side roads + hills all the way | - | - | - | - | - | 64 (67/60) | - |
| Side roads + no side paths | 66 (62/69) | - | 56 (56/56) | - | 62 (65/60)* | - | 63 (64/62) |
| Side roads + no side paths, 2 old snares | - | 56 (54/57) | - | 58 (54/62)* | - | - | - |
| Side roads + no side paths, old snare | 47 (47/47)* | 67 (66/69) | 39 (43/36)* | 67 (65/68)* | 52 (56/48) | - | 53 (52/54)* |
| Side roads + old snare | 43 (44/41)* | 67 (61/72) | 36 (41/32) | 62 (56/67) | 51 (54/49) | - | 59 (61/56) |
| Spindle | 48 (66/30) | 75 (84/66) | 60 (68/52) | 71 (83/58) | 52 (71/32) | 42 (62/20) | 58 (72/45) |
| Spindle + 2 old snares | - | 50 (59/41) | - | 46 (52/40) | - | - | - |
| Spindle + 3 old snares | - | 38 (44/32) | - | 32 (38/26) | - | - | - |
| Spindle + old snare | 33 (44/22) | - | 51 (61/41) | - | 38 (54/21) | - | 50 (59/41) |
| Spray | 48 (61/34) | 73 (79/67) | 60 (68/50) | 72 (85/58) | 54 (71/38) | 41 (60/23) | 59 (68/50) |
| Switchback | 58 (58/58) | 74 (68/78) | 52 (51/54) | 72 (70/74) | 57 (60/54) | 36 (45/27)* | 60 (64/56) |
| Switchback + 2 old snares | 26 (33/19) | 46 (46/46) | 20 (16/25) | 47 (46/49) | 39 (31/46) | - | 40 (33/48) |
| Switchback + 3 old snares | - | 39 (36/43) | - | 38 (35/41) | - | - | - |
| Switchback + marsh, 2 old snares | - | 38 (36/41) | - | 37 (36/38)* | - | - | - |
| Switchback + marsh, 3 old snares | - | 32 (26/38)* | - | 34 (31/36) | - | - | - |
| Switchback + marsh, old snare | 34 (40/27)* | - | 29 (34/23) | - | 39 (40/37)* | - | 46 (46/46) |
| Switchback + no side paths | 59 (59/59) | - | 55 (54/56) | - | 60 (59/61) | - | 62 (54/71) |
| Switchback + no side paths, 2 old snares | - | 49 (45/54) | - | 50 (48/52)* | - | - | - |
| Switchback + no side paths, old snare | 45 (50/40)* | 61 (58/65) | 37 (44/30) | 56 (51/61) | 53 (52/53) | - | 60 (57/64) |
| Switchback + old snare | 40 (47/32) | 59 (52/66) | 35 (39/31)* | 50 (53/47) | 45 (45/44) | - | 51 (43/60) |
| Tangle | 58 (60/58) | 75 (68/82) | 53 (55/52)* | 74 (72/76) | 55 (58/52) | 35 (41/28) | 59 (68/50) |
| Tangle + 2 old snares | - | - | 22 (16/29) | - | 41 (35/46) | - | 35 (25/44) |
| Tangle + 3 old snares | - | 33 (26/40) | - | 38 (29/47) | - | - | - |
| Tangle + marsh, 2 old snares | - | 34 (29/39) | - | 46 (41/51) | - | - | - |
| Tangle + marsh, 3 old snares | - | 30 (25/35) | - | 36 (30/43) | - | - | - |
| Tangle + marsh, old snare | - | - | 28 (32/24)* | - | - | - | - |
| Tangle + old snare | - | 59 (52/65) | 40 (39/40) | 53 (54/53)* | - | - | - |
| Three glens | 63 (63/62) | 75 (73/76) | 53 (55/50)* | 70 (66/74)* | 56 (62/50) | 40 (45/35)* | 64 (66/61) |
| Three glens + 2 hills | - | - | - | - | - | 55 (65/46)* | - |
| Three glens + 2 old snares | - | 56 (53/60)* | - | 58 (56/59)* | - | - | - |
| Three glens + high ground | - | - | - | - | - | 65 (76/53)* | - |
| Three glens + hill | - | - | - | - | - | 48 (61/35) | 78 (86/69) |
| Three glens + hills all the way | - | - | - | - | - | 59 (65/53)* | - |
| Three glens + marsh, 3 old snares | - | 48 (46/50)* | - | 50 (47/53)* | - | - | - |
| Three glens + old snare | 53 (55/52)* | 64 (59/68) | 42 (44/39)* | 64 (64/64) | 53 (53/54) | - | 60 (60/60)* |
| Two valleys | 70 (70/69)* | 88 (88/88) | 65 (70/60)* | 82 (84/78) | 53 (47/58) | 35 (36/34)* | 56 (46/64) |
| Waist | 68 (74/62) | 89 (90/87) | 63 (71/56)* | 80 (86/74) | 46 (50/42) | 29 (37/22) | 51 (47/54)* |
| Weave | 68 (72/64)* | 87 (90/84) | 64 (72/57) | 79 (82/76) | 48 (49/47) | 29 (36/22)* | 53 (45/61) |
| Weave + 2 hills | - | - | - | - | - | 44 (55/33) | - |
| Weave + 2 old snares | 32 (30/33)* | 53 (49/57) | 36 (38/34)* | 49 (49/48) | 39 (37/40)* | - | 46 (38/54) |
| Weave + 3 old snares | - | 45 (36/54)* | - | 42 (38/46)* | - | - | - |
| Weave + high ground | - | - | - | - | - | 60 (68/53) | - |
| Weave + hill | - | - | 78 (86/69) | - | 65 (66/65) | 41 (52/29) | - |
| Weave + hills all the way | - | - | - | - | - | 50 (54/46)* | - |
| Weave + marsh, 3 old snares | - | 36 (28/45) | - | 34 (34/34) | - | - | - |
| Weave + marsh, old snare | 41 (47/35) | - | - | - | - | - | 46 (36/56) |
| Weave + no side paths | 72 (74/71) | - | 68 (72/66)* | - | 57 (51/63) | - | 54 (39/68) |
| Weave + no side paths, 2 hills | - | - | - | - | - | 45 (59/31) | - |
| Weave + no side paths, 2 old snares | - | 55 (51/59) | - | 50 (48/53)* | - | - | - |
| Weave + no side paths, hill | - | - | - | - | - | - | 67 (68/67)* |
| Weave + no side paths, old snare | - | 69 (69/69)* | - | 67 (66/68) | - | - | - |
| Weave + old snare | 47 (50/44) | 69 (67/71) | 48 (56/40) | 63 (66/60) | 45 (44/47) | - | 45 (38/53) |
| Wishbone | 46 (58/34) | 73 (79/66) | 56 (61/52) | 67 (78/56) | 53 (66/39) | 35 (46/24) | 61 (72/50) |
