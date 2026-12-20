# Sketchy Alibi content: check and expand

File: `game/server/games/alibi-content.ts` (events, characters, crimes, evidence tags).
Read the comment at the top: every character must fit every event, tags are public and evidence
names a tag. Keep `mature`/`family` pairs for every crime.

1. Check: does every character really fit every event? Does every crime fit its event?
   Are evidence/decoy lines believable and short? Fix or remove what doesn't.
2. Add 8 new events (each with both a mature and a family crime) and 8 new characters with correct tags.
3. Keep event names drawable-adjacent: players draw "what they were doing" at an event they might not know.
