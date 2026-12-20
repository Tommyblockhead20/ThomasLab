# Botched parts and rules: check and tune

File: `game/shared/botched-rules.ts`. Robots now get a hand each round (6 common + 2 uncommon, and a
rare can replace a common in later rounds, see `dealHand` and `rareChance`), and each robot has a base
(`BASES`: box, lowrider, tower, dome) that tweaks its stats.
1. Check each part's `good`, `bad` and `where` text against what `stats()` and the contest code actually do.
   Keep them short: one plain phrase each, phones show them only for the selected part.
2. Check rarity balance: a rare should feel exciting but not auto-win. List any part that is strictly better
   or strictly worse than another of the same rarity.
3. Check each base's text and stat tweaks the same way.
4. Propose (don't add) up to 6 new parts that would make interesting choices. Give each one's rarity, slot,
   stat effect and short text. New parts need code changes, so leave them as a list at the end.
5. Fix wording freely. For scoring math, describe the problem and the fix but list every change at the end.
