// clash-state.js — pure game logic for Compound Clash (no DOM, no timers).
//
// Arenas:
//   1 "Warm-Up Snap"  — 6 snaps, clear decoys, 75s
//   2 "Decoy Alley"   — 7 snaps, look-alike decoys, 75s
//   3 "Chain Reaction"— 8 snaps, each answer's second half starts the next
//                       compound (SUNFLOWER -> FLOWERPOT -> POTHOLE), 90s
//
// In arenas 1-2 the player picks two tiles in order (first half, then second
// half). In arena 3 the first half is locked in from the chain and the player
// picks its partner. A wrong snap costs a life, breaks the streak and burns
// 5 seconds. Three lives, three hints for the whole run.
//
// Everything is driven by a seeded RNG so runs, screenshots and QA are
// deterministic. Time only moves when tick(ms) is called.

import { COMPOUNDS, ALL_HALVES, isKnownPair, chainLinksFrom, compoundWord } from './compounds.js';

export const ARENAS = [
  { n: 1, name: 'Warm-Up Snap', snaps: 6, seconds: 75, tiles: 8 },
  { n: 2, name: 'Decoy Alley', snaps: 7, seconds: 75, tiles: 8 },
  { n: 3, name: 'Chain Reaction', snaps: 8, seconds: 90, tiles: 6 },
];

export const START_LIVES = 3;
export const START_HINTS = 3;
export const WRONG_TIME_PENALTY = 5;

// Small deterministic RNG (mulberry32).
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// How confusable two tile words look: shared prefix/suffix and length.
function similarity(a, b) {
  let score = 0;
  let p = 0;
  while (p < Math.min(a.length, b.length) && a[p] === b[p]) p++;
  score += p * 3;
  let s = 0;
  while (s < Math.min(a.length, b.length) && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  score += s * 2;
  if (a.length === b.length) score += 2;
  if (a[0] === b[0]) score += 2;
  return score;
}

// A tile set is fair when no ordered pair of distinct tiles forms a real
// compound other than the target pair itself.
export function tileSetIsFair(tiles, target) {
  for (let i = 0; i < tiles.length; i++) {
    for (let j = 0; j < tiles.length; j++) {
      if (i === j) continue;
      const a = tiles[i], b = tiles[j];
      if (a === target[0] && b === target[1]) continue;
      // The reversed target (BOAT+HOUSE for HOUSEBOAT) uses the same two
      // tiles; the clue and pick order disambiguate it, so it is fair.
      if (a === target[1] && b === target[0]) continue;
      if (isKnownPair(a, b)) return false;
    }
  }
  return true;
}

export function createGame(seed = 20261205) {
  const game = {
    seed,
    rng: makeRng(seed),
    stage: 1,
    phase: 'playing', // playing | feedback | stageclear | won | lost
    score: 0,
    lives: START_LIVES,
    hints: START_HINTS,
    streak: 0,
    bestStreak: 0,
    snapsDone: 0, // in current arena
    timeLeft: ARENAS[0].seconds,
    question: null, // { entry, tiles: [word], lockedFirst: bool }
    selected: null, // tile index picked as first half (arenas 1-2)
    hintTile: null, // tile index revealed by a hint
    feedback: null, // { ok, title, detail, pair: [a, b] }
    feedbackMs: 0,
    usedWords: new Set(),
    chain: [], // compound words snapped in arena 3, in order
    chainWord: null, // half the next arena-3 compound must start with
    stats: { correct: 0, wrong: 0, hintsUsed: 0, stagesCleared: 0 },
    loseReason: null,
    lastGain: 0,
  };
  nextQuestion(game);
  return game;
}

function arenaOf(game) {
  return ARENAS[game.stage - 1];
}

function pickEntry(game) {
  if (game.stage === 3 && game.chainWord) {
    const links = chainLinksFrom(game.chainWord)
      .filter((e) => !game.usedWords.has(compoundWord(e)));
    if (links.length > 0) {
      return links[Math.floor(game.rng() * links.length)];
    }
    // Chain ran dry: start a fresh chain (the trail shows the break).
    game.chainWord = null;
  }
  const tier = game.stage === 1 ? 1 : 2;
  let pool = COMPOUNDS.filter(
    (e) => e[3] === tier && !game.usedWords.has(compoundWord(e)),
  );
  if (game.stage === 3) {
    // Prefer starters that can actually chain onwards.
    const chainable = pool.filter((e) => chainLinksFrom(e[1]).length > 0);
    if (chainable.length > 0) pool = chainable;
  }
  if (pool.length === 0) {
    pool = COMPOUNDS.filter((e) => !game.usedWords.has(compoundWord(e)));
  }
  return pool[Math.floor(game.rng() * pool.length)];
}

// Build a fair tile set for the entry. Arena 2 prefers look-alike decoys.
function buildTiles(game, entry) {
  const lockedFirst = game.stage === 3;
  const needed = lockedFirst ? [entry[1]] : [entry[0], entry[1]];
  const decoyCount = arenaOf(game).tiles - needed.length;
  const candidates = ALL_HALVES.filter((w) => !needed.includes(w));

  for (let attempt = 0; attempt < 400; attempt++) {
    let decoys;
    if (game.stage === 2) {
      // Rank by similarity to the answer halves, sample from the top slice.
      const ranked = candidates
        .map((w) => ({ w, s: Math.max(similarity(w, entry[0]), similarity(w, entry[1])) + game.rng() * 4 }))
        .sort((x, y) => y.s - x.s)
        .slice(0, 26)
        .map((x) => x.w);
      decoys = shuffle(game.rng, ranked).slice(0, decoyCount);
    } else {
      decoys = shuffle(game.rng, candidates).slice(0, decoyCount);
    }
    const tiles = shuffle(game.rng, [...needed, ...decoys]);
    // In arena 3 the locked first half is not a tile, but a decoy must not
    // complete a different real compound with it either.
    if (lockedFirst && decoys.some((d) => d !== entry[1] && isKnownPair(entry[0], d))) {
      continue;
    }
    if (tileSetIsFair(tiles, entry)) return tiles;
  }
  // Deterministic fallback: alphabetical halves that keep the set fair.
  const tiles = [...needed];
  for (const w of [...candidates].sort()) {
    if (tiles.length >= arenaOf(game).tiles) break;
    if (tileSetIsFair([...tiles, w], entry)) tiles.push(w);
  }
  return shuffle(game.rng, tiles);
}

export function nextQuestion(game) {
  const entry = pickEntry(game);
  game.usedWords.add(compoundWord(entry));
  game.question = {
    entry,
    tiles: buildTiles(game, entry),
    lockedFirst: game.stage === 3,
  };
  game.selected = null;
  game.hintTile = null;
  game.phase = 'playing';
  return game.question;
}

function snapCorrect(game) {
  const [a, b, clue] = game.question.entry;
  const gain = 100 + game.streak * 20 + Math.ceil(game.timeLeft);
  game.score += gain;
  game.lastGain = gain;
  game.streak += 1;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  game.snapsDone += 1;
  game.stats.correct += 1;
  if (game.stage === 3) {
    game.chain.push(a + b);
    game.chainWord = b;
  }
  game.feedback = {
    ok: true,
    title: `${a} + ${b} = ${a + b}`,
    detail: clue,
    pair: [a, b],
  };
  game.feedbackMs = 1150;
  game.phase = 'feedback';
  game.selected = null;
  game.hintTile = null;
}

function snapWrong(game, a, b) {
  game.lives -= 1;
  game.streak = 0;
  game.stats.wrong += 1;
  game.timeLeft = Math.max(0, game.timeLeft - WRONG_TIME_PENALTY);
  game.selected = null;
  game.hintTile = null;
  if (game.lives <= 0) {
    game.phase = 'lost';
    game.loseReason = 'Out of lives — too many wrong snaps.';
    game.feedback = { ok: false, title: `${a} + ${b} doesn't snap`, detail: 'No lives left.', pair: [a, b] };
    return;
  }
  game.feedback = {
    ok: false,
    title: `${a} + ${b} doesn't snap`,
    detail: `−1 life · −${WRONG_TIME_PENALTY}s · streak reset`,
    pair: [a, b],
  };
  game.feedbackMs = 900;
  game.phase = 'feedback';
}

// Pick tile `index`. Returns a small event object for sound/render hooks.
export function pickTile(game, index) {
  if (game.phase !== 'playing' || !game.question) return { type: 'ignored' };
  const word = game.question.tiles[index];
  if (word === undefined) return { type: 'ignored' };
  const [first, second] = game.question.entry;

  if (game.question.lockedFirst) {
    if (word === second) { snapCorrect(game); return { type: 'correct' }; }
    snapWrong(game, first, word);
    return { type: 'wrong' };
  }

  if (game.selected === null) {
    game.selected = index;
    return { type: 'selected', word };
  }
  if (game.selected === index) {
    game.selected = null;
    return { type: 'deselected' };
  }
  const a = game.question.tiles[game.selected];
  if (a === first && word === second) {
    snapCorrect(game);
    return { type: 'correct' };
  }
  snapWrong(game, a, word);
  return { type: 'wrong' };
}

// Reveal one needed tile. Costs 30 points; limited to START_HINTS per run.
export function useHint(game) {
  if (game.phase !== 'playing' || game.hints <= 0 || !game.question) return false;
  const [first, second] = game.question.entry;
  const want = game.question.lockedFirst || game.selected !== null ? second : first;
  const idx = game.question.tiles.indexOf(want);
  if (idx < 0) return false;
  game.hints -= 1;
  game.stats.hintsUsed += 1;
  game.score = Math.max(0, game.score - 30);
  game.hintTile = idx;
  return true;
}

function advanceAfterFeedback(game) {
  game.feedback = null;
  if (game.snapsDone >= arenaOf(game).snaps) {
    const bonus = 250 + Math.ceil(game.timeLeft) * 5;
    game.score += bonus;
    game.stats.stagesCleared += 1;
    if (game.stage >= 3) {
      game.phase = 'won';
      return;
    }
    game.phase = 'stageclear';
    game.feedbackMs = 1700;
    game.feedback = {
      ok: true,
      title: `Arena ${game.stage} cleared! +${bonus} bonus`,
      detail: `Next: Arena ${game.stage + 1} — ${ARENAS[game.stage].name}`,
      pair: null,
    };
    return;
  }
  nextQuestion(game);
}

function startNextStage(game) {
  game.stage += 1;
  game.snapsDone = 0;
  game.timeLeft = arenaOf(game).seconds;
  game.feedback = null;
  if (game.stage === 3) {
    game.chain = [];
    game.chainWord = null;
  }
  nextQuestion(game);
}

// Move time forward deterministically. Returns events that happened.
export function tick(game, ms) {
  const events = [];
  let remaining = ms;
  while (remaining > 0) {
    if (game.phase === 'playing') {
      const step = Math.min(remaining, 100);
      game.timeLeft -= step / 1000;
      remaining -= step;
      if (game.timeLeft <= 0) {
        game.timeLeft = 0;
        game.phase = 'lost';
        game.loseReason = 'Time ran out in ' + arenaOf(game).name + '.';
        events.push('timeout');
        break;
      }
    } else if (game.phase === 'feedback' || game.phase === 'stageclear') {
      const step = Math.min(remaining, game.feedbackMs);
      game.feedbackMs -= step;
      remaining -= step;
      if (game.feedbackMs <= 0) {
        if (game.phase === 'stageclear') {
          startNextStage(game);
          events.push('stage');
        } else if (game.feedback && game.feedback.ok) {
          advanceAfterFeedback(game);
          events.push('advance');
        } else {
          // Wrong snap: same question, try again.
          game.feedback = null;
          game.phase = 'playing';
          events.push('retry');
        }
      }
    } else {
      break; // won / lost: time is frozen
    }
  }
  return events;
}

export function accuracy(game) {
  const total = game.stats.correct + game.stats.wrong;
  return total === 0 ? 100 : Math.round((game.stats.correct / total) * 100);
}
