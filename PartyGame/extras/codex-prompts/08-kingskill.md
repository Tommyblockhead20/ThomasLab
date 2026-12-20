# King of the Skill bank: fact-check

Files: `game/shared/king-of-the-skill/bank/*.json` (26 categories). Review sheet:
`extras/king-of-the-skill-review.csv`. Types: `choice`, `typed` (answers = accepted spellings),
`closest` (number, year, percent, duration, location, order).

1. Fact-check every answer. For anything that changes over time (records, populations, "current"
   holders), either replace it or rewrite it to a fixed date ("as of 2020").
2. Typed: add missing aliases a fair player would type. Set `exact: true` only for spelling questions.
3. Closest: `min`/`max` must bracket the answer with a sensible range. Order items must have a
   clear true order.
4. Flag ambiguous questions with more than one defensible answer and rewrite them.
Do not add new questions in this pass. Accuracy only.
