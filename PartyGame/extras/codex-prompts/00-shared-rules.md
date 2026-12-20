# Rules for every Codex content pass (paste this above each prompt)

You are editing content for Thomas's Complete Super Pack, a party game pack played on one TV plus everyone's phones.
Repo root: `PartyGame/`. Game code is in `game/`.

Hard rules:
- Original content only. No quotes, characters, catchphrases or bits from existing games, shows or brands.
- Nothing that needs live data, paid APIs or the internet. Nothing that goes stale fast (no "this year's" trends).
- Every option must stand for a real answer. A joke option is fine if it clearly maps to one
  ("What is exercise?" = never). Dodges that map to nothing ("Let me check") are not.
- Write like a person: short sentences, no em dashes, no "—", no "…" for drama, no emoji in text,
  no "Get ready!", "Let's go!", "Awesome!" filler.
- Keep the file's existing format, ids and types exactly. Never rename or reuse an existing id.
  New ids continue the existing numbering.
- Family-safe by default. Anything adult goes behind the file's existing `mature` flag.
- Before you finish, run from `PartyGame/`: `npx tsc --noEmit -p .` and the game's test:
  `timeout 100 npx tsx --test extras/test/<game>.test.ts` (the test process does not exit by itself).
- Do not commit. At the end, list: what you removed and why, what you changed, how many you added.
