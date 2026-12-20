# Plot Hand content and word cards: check and expand

Files: `game/server/games/plothand-content.ts` (story prompts, minigame categories, extra words) and
`game/shared/plothand-words.ts` (card pool and free function words; read the validator rules there).
Players build a story one card at a time.

1. Check the card pool: remove obscure, awkward or near-duplicate words; make sure each word's
   part of speech tag is right (the validator depends on it).
2. Add 30 family story prompts and 10 mature ones. Each should suggest a plot, not just a topic.
3. Add 100 content words that make good comedy (vivid nouns, strong verbs), tagged correctly.
