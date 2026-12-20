# Silent Witness traits: check and expand

File: `game/server/games/witness-content.ts`. Categories `hair`, `eyes`, `top`, `hat`; each value has
`key`, `label` and a `not` evidence line. Values are drawn as simple portraits on the TV, so any new
value also needs drawing support: list new values but flag that the portrait code
(`game/src/games/silentwitness/`) needs updating. Do not add values you cannot draw there.

1. Check every `not` line: short, clear, rules out exactly that value.
2. Suggest 2 new values per category, and only add them if you also add their drawing.
