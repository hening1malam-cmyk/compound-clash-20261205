# compound-clash-20261205

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hening1malam-cmyk/compound-clash-20261205/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hening1malam-cmyk/compound-clash-20261205/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Compound Clash — snap two words into one.** English compound words are split
in half and scattered as tiles. Read the definition clue, then snap the two
halves together in order: SUN + FLOWER = SUNFLOWER. A bank of **297 curated
compound words** (each with its own clue) powers **3 arenas**:

1. **Warm-Up Snap** — 6 snaps, clear decoys, 75 seconds.
2. **Decoy Alley** — 7 snaps, look-alike decoy tiles, 75 seconds.
3. **Chain Reaction** — 8 snaps where each answer's second half starts the
   next compound (SUNFLOWER → FLOWERPOT → POTHOLE), 90 seconds.

Wrong snaps cost a life, your combo streak and 5 seconds. You get 3 lives and
3 hints (−30 points each) for the whole run. Scoring rewards streaks and time
left, plus an arena-clear bonus. Decoy tiles are checked against a known-compound
list so no decoy pair can ever form a second correct answer.

## How to play

- Click two tiles in order (first half, then second half), or press keys `1`–`8`.
- `H` spends a hint, `R` restarts, `M` mutes the snap sounds.
- In Arena 3 the first half is locked in from the chain — pick its partner.

## Run it

```sh
python3 -m http.server 8000 --directory game
# then open http://localhost:8000 in a browser
```

No build step, no network, no external fonts or assets — plain HTML/CSS/JS
modules under `game/` (`src/compounds.js` word bank, `src/clash-state.js`
game logic, `src/render.js`, `src/input.js`, `src/audio.js`, `src/main.js`).
Headless QA for the word bank and game logic:

```sh
node qa/test.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
