// qa/test.mjs — headless checks for Compound Clash. Run: node qa/test.mjs
// No network, no DOM: exercises the pure state machine and the word bank.

import assert from 'node:assert/strict';
import { COMPOUNDS, ALL_HALVES, isKnownPair, chainLinksFrom } from '../game/src/compounds.js';
import {
  createGame, pickTile, useHint, tick, tileSetIsFair, accuracy, ARENAS,
} from '../game/src/clash-state.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

// ---- word bank ------------------------------------------------------------
check('bank has 70+ compounds (actually 250+)', () => {
  assert.ok(COMPOUNDS.length >= 250, `only ${COMPOUNDS.length}`);
});

check('every compound word and pair is unique', () => {
  const words = COMPOUNDS.map(([a, b]) => a + b);
  const pairs = COMPOUNDS.map(([a, b]) => `${a}+${b}`);
  assert.equal(new Set(words).size, words.length);
  assert.equal(new Set(pairs).size, pairs.length);
});

check('every entry has two uppercase halves and a real definition', () => {
  for (const [a, b, clue, tier] of COMPOUNDS) {
    assert.match(a, /^[A-Z]{2,}$/, a);
    assert.match(b, /^[A-Z]{2,}$/, b);
    assert.ok(clue.length >= 12, `clue too short for ${a}+${b}`);
    assert.ok(tier === 1 || tier === 2);
    assert.ok(!clue.toUpperCase().includes(a + b), `clue leaks answer ${a}+${b}`);
  }
});

check('no reverse pairs (SONGBIRD vs BIRDSONG would be unfair)', () => {
  const pairs = new Set(COMPOUNDS.map(([a, b]) => `${a}+${b}`));
  for (const [a, b] of COMPOUNDS) {
    assert.ok(!pairs.has(`${b}+${a}`), `${a}+${b} has a reverse twin`);
  }
});

check('both tiers are well stocked', () => {
  assert.ok(COMPOUNDS.filter((e) => e[3] === 1).length >= 60);
  assert.ok(COMPOUNDS.filter((e) => e[3] === 2).length >= 60);
});

check('chain graph is rich: many halves start another compound', () => {
  const linkable = ALL_HALVES.filter((w) => chainLinksFrom(w).length > 0);
  assert.ok(linkable.length >= 40, `only ${linkable.length} chainable halves`);
  assert.ok(chainLinksFrom('FLOWER').some(([a, b]) => a + b === 'FLOWERPOT'));
  assert.ok(chainLinksFrom('POT').some(([a, b]) => a + b === 'POTHOLE'));
});

// ---- fair tile sets ---------------------------------------------------------
function playCorrect(game) {
  const [a, b] = game.question.entry;
  if (game.question.lockedFirst) {
    return pickTile(game, game.question.tiles.indexOf(b));
  }
  pickTile(game, game.question.tiles.indexOf(a));
  return pickTile(game, game.question.tiles.indexOf(b));
}

check('tile sets are fair across 60 seeded runs (no second correct pair)', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const game = createGame(seed * 7919);
    let guard = 0;
    while (game.phase !== 'won' && guard++ < 200) {
      if (game.phase === 'playing') {
        assert.ok(
          tileSetIsFair(game.question.tiles, game.question.entry),
          `unfair tiles seed ${seed}: ${game.question.tiles} for ${game.question.entry}`,
        );
        if (game.question.lockedFirst) {
          for (const t of game.question.tiles) {
            if (t !== game.question.entry[1]) {
              assert.ok(!isKnownPair(game.question.entry[0], t),
                `locked decoy ${game.question.entry[0]}+${t} is a real compound`);
            }
          }
        }
        playCorrect(game);
      } else {
        tick(game, 2000);
      }
    }
    assert.equal(game.phase, 'won', `seed ${seed} did not finish`);
  }
});

// ---- core flow --------------------------------------------------------------
check('correct snap scores, builds streak, advances after feedback', () => {
  const game = createGame(42);
  const before = game.score;
  assert.equal(playCorrect(game).type, 'correct');
  assert.ok(game.score > before);
  assert.equal(game.streak, 1);
  assert.equal(game.snapsDone, 1);
  tick(game, 2000);
  assert.equal(game.phase, 'playing');
});

check('wrong snap costs a life, 5 seconds and the streak; question retries', () => {
  const game = createGame(42);
  playCorrect(game);
  tick(game, 2000);
  const [a, b] = game.question.entry;
  const wrongTile = game.question.tiles.find((t) => t !== a && t !== b);
  const timeBefore = game.timeLeft;
  pickTile(game, game.question.tiles.indexOf(a));
  const ev = pickTile(game, game.question.tiles.indexOf(wrongTile));
  assert.equal(ev.type, 'wrong');
  assert.equal(game.lives, 2);
  assert.equal(game.streak, 0);
  assert.ok(game.timeLeft <= timeBefore - 5);
  tick(game, 2000);
  assert.equal(game.phase, 'playing');
  assert.equal(game.question.entry[0] + game.question.entry[1], a + b);
});

check('reversed order does not snap', () => {
  const game = createGame(7);
  const [a, b] = game.question.entry;
  pickTile(game, game.question.tiles.indexOf(b));
  assert.equal(pickTile(game, game.question.tiles.indexOf(a)).type, 'wrong');
});

check('three wrong snaps lose the run', () => {
  const game = createGame(99);
  for (let i = 0; i < 3; i++) {
    const [a, b] = game.question.entry;
    const wrongTile = game.question.tiles.find((t) => t !== a && t !== b);
    pickTile(game, game.question.tiles.indexOf(a));
    pickTile(game, game.question.tiles.indexOf(wrongTile));
    tick(game, 2000);
  }
  assert.equal(game.phase, 'lost');
  assert.equal(game.lives, 0);
});

check('timer running out loses the run', () => {
  const game = createGame(5);
  tick(game, ARENAS[0].seconds * 1000 + 1000);
  assert.equal(game.phase, 'lost');
  assert.match(game.loseReason, /Time ran out/);
});

check('hints reveal a needed tile, cost points, and run out', () => {
  const game = createGame(11);
  game.score = 500;
  assert.equal(useHint(game), true);
  assert.equal(game.hints, 2);
  assert.equal(game.score, 470);
  const revealed = game.question.tiles[game.hintTile];
  assert.equal(revealed, game.question.entry[0]);
  assert.equal(useHint(game), true);
  assert.equal(useHint(game), true);
  assert.equal(useHint(game), false); // exhausted
  assert.equal(game.hints, 0);
});

check('full correct playthrough clears 3 arenas and wins', () => {
  const game = createGame(20261205);
  let guard = 0;
  const stagesSeen = new Set();
  while (game.phase !== 'won' && guard++ < 300) {
    stagesSeen.add(game.stage);
    if (game.phase === 'playing') playCorrect(game);
    else tick(game, 2000);
  }
  assert.equal(game.phase, 'won');
  assert.deepEqual([...stagesSeen].sort(), [1, 2, 3]);
  assert.equal(game.stats.correct, 6 + 7 + 8);
  assert.equal(game.stats.stagesCleared, 3);
  assert.equal(accuracy(game), 100);
  assert.ok(game.score > 3000, `score ${game.score}`);
});

check('arena 3 really chains: each first half is the previous second half', () => {
  const game = createGame(1234);
  let guard = 0;
  const chainEntries = [];
  while (game.phase !== 'won' && guard++ < 300) {
    if (game.phase === 'playing') {
      if (game.stage === 3) chainEntries.push([...game.question.entry]);
      playCorrect(game);
    } else {
      tick(game, 2000);
    }
  }
  assert.equal(chainEntries.length, 8);
  let links = 0;
  for (let i = 1; i < chainEntries.length; i++) {
    if (chainEntries[i][0] === chainEntries[i - 1][1]) links += 1;
  }
  // A chain may restart only if the graph ran dry; with this bank most link.
  assert.ok(links >= 5, `only ${links}/7 chain links`);
  assert.equal(game.chain.length, 8);
});

check('same seed reproduces the same questions (deterministic)', () => {
  const run = () => {
    const game = createGame(777);
    const seen = [];
    let guard = 0;
    while (game.phase !== 'won' && guard++ < 300) {
      if (game.phase === 'playing') {
        seen.push(game.question.entry[0] + game.question.entry[1] + ':' + game.question.tiles.join(','));
        playCorrect(game);
      } else tick(game, 2000);
    }
    return seen.join('|');
  };
  assert.equal(run(), run());
});

check('picking during feedback or with a bad index is ignored', () => {
  const game = createGame(3);
  assert.equal(pickTile(game, 99).type, 'ignored');
  playCorrect(game);
  assert.equal(game.phase, 'feedback');
  assert.equal(pickTile(game, 0).type, 'ignored');
});

console.log(`\nAll ${passed} QA checks passed. Bank: ${COMPOUNDS.length} compounds.`);
