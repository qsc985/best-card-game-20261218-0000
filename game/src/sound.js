// sound.js — tiny WebAudio bleeps, synthesized live; no audio files.
// The context only starts after the player's first click or key press,
// and M (or the speaker button) mutes everything.

let context = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, length, type = 'sine', gain = 0.08) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, ctx.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + length);
}

// One named cue per game beat: select, play, strike, hurt, heal, end turn,
// and the win / lose flourishes.
export function playCue(name) {
  if (muted) return;
  switch (name) {
    case 'select': tone(660, 0, 0.07, 'triangle'); break;
    case 'play': tone(392, 0, 0.1, 'triangle'); tone(587, 0.07, 0.14, 'triangle'); break;
    case 'strike': tone(180, 0, 0.12, 'sawtooth', 0.05); tone(90, 0.02, 0.16, 'square', 0.04); break;
    case 'hurt': tone(220, 0, 0.18, 'sawtooth', 0.05); break;
    case 'heal': tone(523, 0, 0.12); tone(784, 0.09, 0.18); break;
    case 'draw': tone(880, 0, 0.06, 'triangle', 0.05); break;
    case 'endTurn': tone(330, 0, 0.1, 'triangle'); tone(262, 0.09, 0.14, 'triangle'); break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.32, 'triangle', 0.09));
      break;
    case 'lose':
      [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.34, 'triangle', 0.08));
      break;
    default: break;
  }
}
