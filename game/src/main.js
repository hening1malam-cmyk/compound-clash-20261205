// main.js — boots Compound Clash, runs the clock, wires input to state.
// QA hooks: window.render_game_to_text() and window.advanceTime(ms).
// Screenshot scenes: ?scene=cover | how | arena3 | end (deterministic,
// clock paused) — used to produce the entry screenshots from the real game.

import { createGame, pickTile, useHint, tick, ARENAS } from './clash-state.js';
import { COMPOUNDS } from './compounds.js';
import { grabElements, render, showHowTo, showEnd, hideOverlay } from './render.js';
import { bindInput } from './input.js';
import * as audio from './audio.js';

const els = grabElements();
const params = new URLSearchParams(location.search);
const scene = params.get('scene');
const seedParam = Number(params.get('seed'));

let game = createGame(Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 20261205);
let overlayOpen = false;
let endShown = false;
let paused = Boolean(scene); // screenshot scenes freeze the clock

function entryOf(word) {
  return COMPOUNDS.find((e) => e[0] + e[1] === word);
}

// Deterministic mid-game states for the entry screenshots. These use the
// real state/render path — only the numbers are staged.
function applyScene(name) {
  if (name === 'cover') {
    game.score = 1240;
    game.streak = 4;
    game.bestStreak = 4;
    game.snapsDone = 3;
    game.timeLeft = 48;
    game.hints = 2;
    game.stats = { correct: 3, wrong: 0, hintsUsed: 1, stagesCleared: 0 };
    game.question = {
      entry: entryOf('SUNFLOWER'),
      tiles: ['CAKE', 'SUN', 'SHELL', 'FLOWER', 'BUG', 'MOON', 'BRUSH', 'HAT'],
      lockedFirst: false,
    };
    game.feedback = {
      ok: true,
      title: 'SUN + FLOWER = SUNFLOWER',
      detail: 'tall plant with a big yellow face',
      pair: ['SUN', 'FLOWER'],
    };
    game.lastGain = 228;
    game.phase = 'feedback';
    game.feedbackMs = 60000;
  } else if (name === 'how') {
    game.score = 640;
    game.snapsDone = 2;
    game.timeLeft = 57;
    showHowTo(els);
    overlayOpen = true;
  } else if (name === 'arena3') {
    game.stage = 3;
    game.score = 2680;
    game.streak = 5;
    game.bestStreak = 6;
    game.lives = 2;
    game.hints = 1;
    game.snapsDone = 2;
    game.timeLeft = 64;
    game.chain = ['SUNFLOWER', 'FLOWERPOT'];
    game.chainWord = 'POT';
    game.stats = { correct: 15, wrong: 1, hintsUsed: 2, stagesCleared: 2 };
    game.question = {
      entry: entryOf('POTHOLE'),
      tiles: ['SHELL', 'HOLE', 'CAKE', 'MOON', 'BRUSH', 'HAT'],
      lockedFirst: true,
    };
    game.feedback = {
      ok: true,
      title: 'CHAIN LINK: FLOWER + POT = FLOWERPOT',
      detail: 'next link must start with POT',
      pair: ['FLOWER', 'POT'],
    };
    game.phase = 'playing';
  } else if (name === 'end') {
    game.stage = 3;
    game.phase = 'won';
    game.score = 4915;
    game.streak = 8;
    game.bestStreak = 9;
    game.lives = 2;
    game.hints = 1;
    game.snapsDone = 8;
    game.timeLeft = 23;
    // A real six-link chain from the bank: each second half starts the next.
    game.chain = ['BIRTHDAY', 'DAYLIGHT', 'LIGHTHOUSE', 'HOUSEWORK', 'WORKBOOK', 'BOOKCASE'];
    game.stats = { correct: 21, wrong: 2, hintsUsed: 2, stagesCleared: 3 };
    game.question = {
      entry: entryOf('BOOKCASE'),
      tiles: ['CASE', 'SHELL', 'CAKE', 'MOON', 'BRUSH', 'HAT'],
      lockedFirst: true,
    };
    showEnd(game, els);
    overlayOpen = true;
    endShown = true;
  }
}

function draw() {
  render(game, els);
  if ((game.phase === 'won' || game.phase === 'lost') && !endShown) {
    endShown = true;
    overlayOpen = true;
    showEnd(game, els);
    if (game.phase === 'won') audio.playWin(); else audio.playLose();
  }
}

function restart() {
  const seed = scene ? game.seed : (Date.now() % 1000000000);
  game = createGame(seed);
  endShown = false;
  overlayOpen = false;
  hideOverlay(els);
  draw();
}

bindInput({
  onPick(index) {
    if (overlayOpen) return;
    const event = pickTile(game, index);
    if (event.type === 'selected' || event.type === 'deselected') audio.playSelect();
    if (event.type === 'correct') audio.playSnap(game.streak);
    if (event.type === 'wrong') audio.playWrong();
    draw();
  },
  onHint() {
    if (overlayOpen) return;
    if (useHint(game)) audio.playHint();
    draw();
  },
  onRestart: restart,
  onHow() {
    overlayOpen = true;
    showHowTo(els);
  },
  onCloseOverlay() {
    if (game.phase === 'won' || game.phase === 'lost') return;
    overlayOpen = false;
    hideOverlay(els);
  },
  onSound() {
    audio.setMuted(!audio.isMuted());
    document.getElementById('sound-button').textContent =
      audio.isMuted() ? '🔇 Muted' : '🔊 Sound';
  },
});

// Clock: real time in play, frozen for screenshot scenes / open overlays.
let lastNow = performance.now();
setInterval(() => {
  const now = performance.now();
  const dt = now - lastNow;
  lastNow = now;
  if (paused || overlayOpen) return;
  if (game.phase === 'won' || game.phase === 'lost') return;
  const events = tick(game, dt);
  if (events.includes('stage')) audio.playStageClear();
  draw();
}, 100);

// ---- QA hooks -------------------------------------------------------------
window.render_game_to_text = function renderGameToText() {
  const q = game.question;
  return JSON.stringify({
    game: 'Compound Clash',
    stage: game.stage,
    arena: ARENAS[game.stage - 1].name,
    phase: game.phase,
    score: game.score,
    lives: game.lives,
    streak: game.streak,
    hints: game.hints,
    timeLeft: Math.round(game.timeLeft * 10) / 10,
    snapsDone: game.snapsDone,
    snapsNeeded: ARENAS[game.stage - 1].snaps,
    clue: q ? q.entry[2] : null,
    answer: q ? q.entry[0] + q.entry[1] : null,
    lockedFirst: q ? q.lockedFirst : false,
    tiles: q ? q.tiles : [],
    selected: game.selected,
    chain: game.chain,
    stats: game.stats,
  });
};

window.advanceTime = function advanceTime(ms) {
  tick(game, ms);
  draw();
};

if (scene) applyScene(scene);
draw();
