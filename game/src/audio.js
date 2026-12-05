// audio.js — tiny WebAudio blips, generated locally (no audio files).
// Sounds are a garnish: every call is guarded so the game never breaks
// in a browser without audio or before the first user gesture.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freq, startOffset, duration, type = 'sine', gainValue = 0.08) {
  if (muted) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch {
    // Audio unavailable: stay silent.
  }
}

export function playSelect() {
  tone(660, 0, 0.08, 'triangle', 0.05);
}

export function playHint() {
  tone(880, 0, 0.1, 'sine', 0.06);
  tone(1174, 0.08, 0.14, 'sine', 0.06);
}

export function playSnap(streak = 0) {
  // Rising two-note snap; pitch climbs with the combo streak.
  const base = 523 + Math.min(streak, 8) * 40;
  tone(base, 0, 0.12, 'triangle', 0.09);
  tone(base * 1.5, 0.09, 0.18, 'triangle', 0.09);
  tone(base * 2, 0.18, 0.22, 'sine', 0.06);
}

export function playWrong() {
  tone(196, 0, 0.16, 'sawtooth', 0.05);
  tone(147, 0.1, 0.2, 'sawtooth', 0.05);
}

export function playStageClear() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.22, 'triangle', 0.08));
}

export function playWin() {
  [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
    tone(f, i * 0.13, 0.26, 'triangle', 0.09));
}

export function playLose() {
  [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.26, 'triangle', 0.07));
}
