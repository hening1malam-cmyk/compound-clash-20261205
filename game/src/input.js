// input.js — mouse + keyboard wiring for Compound Clash.
// Tiles are re-rendered every frame, so clicks use event delegation on the
// tile grid. Keys 1-8 pick tiles, H spends a hint, R restarts, M mutes.

export function bindInput(handlers) {
  const tilesEl = document.getElementById('tiles');
  tilesEl.addEventListener('click', (event) => {
    const btn = event.target.closest('.tile');
    if (!btn || btn.disabled) return;
    handlers.onPick(Number(btn.dataset.index));
  });

  document.getElementById('hint-button')
    .addEventListener('click', () => handlers.onHint());
  document.getElementById('restart-button')
    .addEventListener('click', () => handlers.onRestart());
  document.getElementById('how-button')
    .addEventListener('click', () => handlers.onHow());
  document.getElementById('sound-button')
    .addEventListener('click', () => handlers.onSound());

  // Overlay buttons are injected by render.js, so delegate from the overlay.
  document.getElementById('overlay').addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'close') handlers.onCloseOverlay();
    if (action === 'restart') handlers.onRestart();
  });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '8') {
      handlers.onPick(Number(key) - 1);
    } else if (key === 'h') {
      handlers.onHint();
    } else if (key === 'r') {
      handlers.onRestart();
    } else if (key === 'm') {
      handlers.onSound();
    } else if (key === 'escape' || key === 'enter') {
      handlers.onCloseOverlay();
    }
  });
}
