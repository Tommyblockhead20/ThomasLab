# Who Knew? opinion questions: check and expand

File: `game/server/games/whoknew-content.ts`, array `OPINIONS` (55 now, ids `o1`…).
These are "Who here would…" votes. Every player is an option, including yourself. Most votes wins.
Since the last playtest they are rarer: at most 1 per game with 2 players, 2 with 3 players, and they only
score with 3+ players (a 2-person vote can't be "wrong"). So quality matters more than count here.

1. Check every existing one. Remove or rewrite ones that:
   - are mean about looks, weight, money, intelligence or relationships;
   - one person in a typical group would win every time (no real vote);
   - are two questions in one, or need context the room won't have.
2. Add 30 new ones. Mix: everyday habits, hypotheticals, "who would secretly…", travel, food, work, childhood.
   Keep each under about 90 characters so it fits the TV in one or two lines.
3. Mark anything with drinking, dating or crude humor `mature: true`.
