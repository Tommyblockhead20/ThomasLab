# Barely Drawn prompts: check and expand

File: `game/server/games/barelydrawn-prompts.ts`. Format is documented at the top:
one prompt per line, `answer|alias|alias`, grouped into Easy (100), Medium (150), Hard (200).
Players draw with very little ink; others type guesses, matched against the answer and aliases.

1. Check every prompt: drawable with a few strokes? Aliases cover what a fair guesser would type
   (plurals, common synonyms, US/UK spelling)? Is it in the right difficulty? Remove near-duplicates.
2. Add 50 easy, 50 medium, 40 hard. Hard = an idea or situation ("stage fright"), still drawable.
3. No brand names, no famous people, no words that need letters or numbers drawn to get.
4. Two-part prompts ("ice cream truck", "cat on a laptop"). In the multiple-choice modes, someone could
   draw only "ice cream" and still get picked. The game now lists a part as an extra decoy, from the
   `COMPONENTS` map at the bottom of the same file. For every two-part prompt you keep or add:
   - add a `COMPONENTS` entry with 2 parts that are each drawable on their own;
   - a part must NOT also be one of that prompt's aliases (e.g. no "cake" for "birthday cake|cake");
   - if a prompt is really one thing ("hot dog", "sunflower"), leave it out of the map.
   Check the existing entries too and fix any that are not really parts of their prompt.
