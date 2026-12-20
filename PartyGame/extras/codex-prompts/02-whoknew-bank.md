# Who Knew? "about you" bank: check and expand

File: `game/shared/whoknew-bank.ts` (built with helpers `n()` number, `s()` 1–10 scale, `c()` choice, `t()` text).
Review sheet: `extras/whoknew-question-review.csv` (re-export with `extras/tools/export-whoknew-bank.ts`).
Players answer these on their phone; the game builds trivia from the answers.

1. Check every question:
   - Choice options: each one must stand for a real answer (see shared rules). Ordered options must be in order.
   - Number questions: whole numbers only (no `step` under 1) unless it is money.
     If the sensible answers are 16 or fewer, make sure `max - min + 1 <= 16`, or add `cap: N`
     (buttons 0..N where the top one means "N or more"). Otherwise it stays a typed box.
   - Scales are 1–10. `lo`/`hi` labels must be real opposites.
   - No two questions that ask for the same fact in different words (the game uses each fact once).
   - `cmp`, `top`, `low`, `est`, `say` templates must read naturally with a name filled in.
2. Add 40 new questions, spread across `n`, `c` and `s`. Prefer ones where people in the same room
   would give different answers and where the answer is a fun reveal.
