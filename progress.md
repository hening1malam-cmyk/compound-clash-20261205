# Compound Clash — builder C progress

- Game: **Compound Clash — snap two words into one** (compound-word snapping).
- Bank: 297 curated compounds with definition clues (85 tier-1, 212 tier-2),
  plus an extra known-compound list so decoy tiles can never form a second
  correct answer (verified across 60 seeded full playthroughs in QA).
- Arenas: 1 Warm-Up Snap (6 snaps/75s), 2 Decoy Alley (7 snaps, look-alike
  decoys/75s), 3 Chain Reaction (8 chained snaps/90s). 3 lives, 3 hints,
  combo streaks, wrong snap = −1 life/−5s/streak reset.
- QA: `node qa/test.mjs` — 17/17 checks pass (bank integrity, fair tiles,
  correct/wrong/reversed snaps, lives, timeout, hints exhausted, full win
  playthrough, arena-3 chaining, determinism).
- Screenshots: 4 real headless-Chrome captures at 1280x800, each <256KiB,
  via deterministic `?scene=cover|how|arena3|end` states; visually checked.
- Dossier: `MAKEFUN_OUTPUT_DIR=/tmp/word-c-out node main.ts` writes
  dossier.json (772,921 bytes) with cover/images/text.
- No push, no submit (builder role). Suggested repo: compound-clash-20261205.
- Suggested entry title: "Compound Clash — 3 arenas, 297 compound words,
  snap two words into one".
