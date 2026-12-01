// Emberwood — tiny synthesized sounds. No audio files ship with the game: every
// blip is an oscillator shaped by an envelope, made on the first user gesture
// (browsers refuse audio before one) and silent when muted.
let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

/** Unlock audio from a user gesture; call from any click or key handler. */
export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    amp.gain.setValueAtTime(gain, c.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(amp);
    amp.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export const sfx = {
  pickup() { tone(660, 0.09, 'sine', 0.12, 990); },
  gather() { tone(220, 0.08, 'triangle', 0.1, 180); },
  craft() { tone(180, 0.16, 'triangle', 0.16, 120); tone(360, 0.12, 'sine', 0.08, 480); },
  swing() { tone(320, 0.1, 'sawtooth', 0.05, 140); },
  hit() { tone(520, 0.08, 'square', 0.08, 260); },
  wispDie() { tone(880, 0.35, 'sine', 0.1, 220); },
  hurt() { tone(140, 0.22, 'sawtooth', 0.14, 70); },
  eat() { tone(500, 0.1, 'sine', 0.1, 700); },
  dawn() { tone(392, 0.4, 'sine', 0.1, 523); tone(523, 0.5, 'sine', 0.08, 659); },
  night() { tone(220, 0.5, 'sine', 0.09, 165); },
  denied() { tone(160, 0.12, 'square', 0.06, 120); },
};
