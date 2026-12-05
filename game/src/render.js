// render.js — draws the whole Compound Clash screen from game state.
// The DOM skeleton lives in index.html; this module only updates text,
// classes and the tile grid, so rendering stays a pure function of state.

import { ARENAS, accuracy } from './clash-state.js';
import { COMPOUNDS } from './compounds.js';

export function grabElements() {
  const id = (name) => document.getElementById(name);
  return {
    arenaBadge: id('arena-badge'),
    score: id('stat-score'),
    arena: id('stat-arena'),
    lives: id('stat-lives'),
    streak: id('stat-streak'),
    hints: id('stat-hints'),
    timer: id('stat-timer'),
    timerBar: id('timer-bar'),
    progressLabel: id('progress-label'),
    progressBar: id('progress-bar'),
    clue: id('clue-text'),
    instruction: id('instruction-text'),
    chainTrail: id('chain-trail'),
    slotA: id('slot-a'),
    slotB: id('slot-b'),
    slotResult: id('slot-result'),
    feedback: id('feedback-banner'),
    tiles: id('tiles'),
    hintButton: id('hint-button'),
    overlay: id('overlay'),
    overlayCard: id('overlay-card'),
  };
}

function hearts(lives) {
  return '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
}

function instructionFor(game) {
  if (game.phase === 'won') return 'You snapped every arena. Champion!';
  if (game.phase === 'lost') return game.loseReason || 'Run over.';
  if (game.phase === 'stageclear') return 'Arena cleared — next arena loading…';
  if (game.phase === 'feedback' && game.feedback && game.feedback.ok) {
    return 'Snapped! Next clue coming up…';
  }
  if (game.phase === 'feedback') return 'Ouch — same clue, try again.';
  if (game.question && game.question.lockedFirst) {
    return `Chain! ${game.question.entry[0]} is locked in — pick the tile that completes it.`;
  }
  if (game.selected !== null && game.question) {
    return `${game.question.tiles[game.selected]} + … now pick the second half.`;
  }
  return 'Pick two tiles in order: first half, then second half.';
}

function renderSnapZone(game, els) {
  const q = game.question;
  let a = '????', b = '????', result = '????????';
  let stateClass = '';
  if (q && q.lockedFirst && game.phase === 'playing') {
    // Arena 3: the locked chain half stays in the snap zone even while the
    // previous link's feedback banner is still on screen.
    a = q.entry[0];
    b = '????';
    result = a + '????';
    stateClass = ' locked';
  } else if (game.feedback && game.feedback.pair) {
    [a, b] = game.feedback.pair;
    result = game.feedback.ok ? a + b : '✗ NO SNAP';
    stateClass = game.feedback.ok ? ' snapped' : ' rejected';
  } else if (q && q.lockedFirst) {
    a = q.entry[0];
    b = '????';
    result = a + '????';
    stateClass = ' locked';
  } else if (q && game.selected !== null) {
    a = q.tiles[game.selected];
    result = a + '????';
    stateClass = ' picking';
  }
  els.slotA.textContent = a;
  els.slotB.textContent = b;
  els.slotResult.textContent = result;
  els.slotA.className = 'slot' + stateClass;
  els.slotB.className = 'slot' + stateClass;
  els.slotResult.className = 'slot result' + stateClass;
}

function renderTiles(game, els) {
  const q = game.question;
  els.tiles.innerHTML = '';
  if (!q) return;
  els.tiles.className = 'tiles cols-' + (q.tiles.length > 6 ? 4 : 3);
  q.tiles.forEach((word, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile';
    if (game.selected === i) btn.classList.add('selected');
    if (game.hintTile === i) btn.classList.add('hinted');
    if (game.feedback && game.feedback.ok && game.feedback.pair.includes(word)) {
      btn.classList.add('snapped-tile');
    }
    btn.dataset.index = String(i);
    btn.innerHTML = `<span class="tile-key">${i + 1}</span><span class="tile-word">${word}</span>`;
    btn.disabled = game.phase !== 'playing';
    els.tiles.appendChild(btn);
  });
}

function renderChain(game, els) {
  if (game.stage !== 3 && game.chain.length === 0) {
    els.chainTrail.innerHTML =
      '<span class="chain-label">Arena 3 preview</span>' +
      '<span class="chain-chip dim">SUNFLOWER</span><span class="chain-arrow">→</span>' +
      '<span class="chain-chip dim">FLOWERPOT</span><span class="chain-arrow">→</span>' +
      '<span class="chain-chip dim">POTHOLE</span>';
    return;
  }
  const chips = game.chain.map((w) => `<span class="chain-chip">${w}</span>`);
  if (game.phase === 'playing' && game.question) {
    chips.push(`<span class="chain-chip current">${game.question.entry[0]} + ?</span>`);
  }
  els.chainTrail.innerHTML =
    '<span class="chain-label">Chain trail</span>' +
    (chips.length ? chips.join('<span class="chain-arrow">→</span>') : '<span class="chain-chip dim">start the chain…</span>');
}

function renderFeedback(game, els) {
  if (!game.feedback) {
    els.feedback.className = 'feedback hidden';
    els.feedback.innerHTML = '';
    return;
  }
  const f = game.feedback;
  els.feedback.className = 'feedback ' + (f.ok ? 'ok' : 'bad');
  const gain = f.ok && game.lastGain && game.phase === 'feedback'
    ? `<span class="feedback-gain">+${game.lastGain}</span>` : '';
  els.feedback.innerHTML =
    `<span class="feedback-icon">${f.ok ? '✓ SNAP!' : '✗'}</span>` +
    `<span class="feedback-title">${f.title}</span>${gain}` +
    `<span class="feedback-detail">${f.detail}</span>` +
    (f.ok ? '<span class="particles" aria-hidden="true">✦ ✧ ✦ ✧ ✦</span>' : '');
}

export function render(game, els) {
  const arena = ARENAS[game.stage - 1];
  els.arenaBadge.textContent = `ARENA ${game.stage} · ${arena.name.toUpperCase()}`;
  els.score.textContent = String(game.score);
  els.arena.textContent = `${game.stage} / 3`;
  els.lives.textContent = hearts(game.lives);
  els.streak.textContent = game.streak > 1 ? `🔥 x${game.streak}` : `x${game.streak}`;
  els.hints.textContent = '💡'.repeat(game.hints) || '—';
  const secs = Math.max(0, Math.ceil(game.timeLeft));
  els.timer.textContent = `${secs}s`;
  els.timer.classList.toggle('danger', secs <= 10 && game.phase === 'playing');
  els.timerBar.style.width = `${Math.max(0, Math.min(100, (game.timeLeft / arena.seconds) * 100))}%`;
  els.timerBar.classList.toggle('danger', secs <= 10);
  els.progressLabel.textContent = `Snaps ${game.snapsDone} / ${arena.snaps} · ${arena.name}`;
  els.progressBar.style.width = `${(game.snapsDone / arena.snaps) * 100}%`;
  els.clue.textContent = game.question ? `“${game.question.entry[2]}”` : '—';
  els.instruction.textContent = instructionFor(game);
  els.hintButton.disabled = game.hints <= 0 || game.phase !== 'playing';
  els.hintButton.textContent = `💡 Hint (${game.hints} left, −30 pts)`;
  renderSnapZone(game, els);
  renderTiles(game, els);
  renderChain(game, els);
  renderFeedback(game, els);
}

export function showHowTo(els) {
  els.overlayCard.innerHTML = `
    <h2>How to play</h2>
    <p class="overlay-lead">English compound words are split in two.
    Read the clue, then <strong>snap the two halves together</strong> in order.</p>
    <ol class="how-steps">
      <li><strong>Read the clue</strong> — e.g. “tall plant with a big yellow face”.</li>
      <li><strong>Pick the first half</strong> (SUN), <strong>then the second</strong> (FLOWER).
          Click tiles or press keys <kbd>1</kbd>–<kbd>8</kbd>.</li>
      <li><strong>Beat the timer.</strong> A wrong snap costs 1 life, your streak and 5 seconds.
          You have 3 lives and 3 hints (−30 pts each) for the whole run.</li>
    </ol>
    <div class="arena-cards">
      <div><strong>Arena 1 · Warm-Up Snap</strong><span>6 snaps · clear decoys · 75s</span></div>
      <div><strong>Arena 2 · Decoy Alley</strong><span>7 snaps · look-alike decoys · 75s</span></div>
      <div><strong>Arena 3 · Chain Reaction</strong><span>8 snaps · each answer starts the next word · 90s</span></div>
    </div>
    <p class="overlay-foot">${COMPOUNDS.length} compound words in the bank.
    Scoring: 100 + streak bonus + time left, plus an arena-clear bonus.</p>
    <button type="button" class="big-button" data-action="close">Got it — play!</button>`;
  els.overlay.classList.remove('hidden');
}

export function showEnd(game, els) {
  const won = game.phase === 'won';
  const chainLine = game.chain.length
    ? `<p class="end-chain">Final chain: ${game.chain.join(' → ')}</p>` : '';
  els.overlayCard.innerHTML = `
    <div class="end-badge">${won ? '🏆' : '💥'}</div>
    <h2>${won ? 'You win — Compound Champion!' : 'Run over'}</h2>
    <p class="overlay-lead">${won
      ? 'All three arenas snapped. Every half found its other half.'
      : (game.loseReason || 'The tiles win this round.')}</p>
    <div class="end-score">${game.score}<span> points</span></div>
    <div class="end-stats">
      <div><strong>${game.stats.correct}</strong><span>snaps landed</span></div>
      <div><strong>${accuracy(game)}%</strong><span>accuracy</span></div>
      <div><strong>x${game.bestStreak}</strong><span>best streak</span></div>
      <div><strong>${game.stats.stagesCleared} / 3</strong><span>arenas cleared</span></div>
      <div><strong>${game.stats.hintsUsed}</strong><span>hints used</span></div>
      <div><strong>${Math.max(0, Math.ceil(game.timeLeft))}s</strong><span>time to spare</span></div>
    </div>
    ${chainLine}
    <button type="button" class="big-button" data-action="restart">↻ Play again</button>`;
  els.overlay.classList.remove('hidden');
}

export function hideOverlay(els) {
  els.overlay.classList.add('hidden');
}
