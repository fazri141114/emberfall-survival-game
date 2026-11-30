// Emberfall — audio.js
// All sound is synthesized with the Web Audio API: short oscillator blips
// for chops, pickups, crafting, eating, hurt and wolf growls, plus a soft
// wind pad that follows the day. No audio files are shipped with the game.
let audioCtx = null;
let muted = false;
let windGain = null;

export function setMuted(m) {
  muted = m;
  if (windGain) windGain.gain.value = m ? 0 : 0.035;
}

export function isMuted() {
  return muted;
}

// Must be called from a user gesture at least once; later calls are no-ops.
export function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      // A looping filtered-noise wind bed, very quiet.
      const len = audioCtx.sampleRate * 2;
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = audioCtx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 320;
      windGain = audioCtx.createGain();
      windGain.gain.value = muted ? 0 : 0.035;
      src.connect(filt).connect(windGain).connect(audioCtx.destination);
      src.start();
    }
    if (audioCtx.state === 'suspended') void audioCtx.resume();
  } catch (e) { /* headless or blocked: the game plays silent */ }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!audioCtx || muted) return;
  try {
    const t0 = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  } catch (e) { /* ignore */ }
}

export function sfxChop() { tone(180, 0.09, 'triangle', 0.25, 90); tone(1200, 0.03, 'square', 0.06); }
export function sfxPickup() { tone(660, 0.08, 'sine', 0.2, 990); }
export function sfxCraft() { tone(392, 0.12, 'triangle', 0.22); setTimeout(() => tone(523, 0.14, 'triangle', 0.22), 90); setTimeout(() => tone(659, 0.18, 'triangle', 0.22), 180); }
export function sfxEat() { tone(520, 0.07, 'sine', 0.18, 700); setTimeout(() => tone(760, 0.08, 'sine', 0.16), 80); }
export function sfxHurt() { tone(220, 0.18, 'sawtooth', 0.25, 110); }
export function sfxWolf() { tone(140, 0.5, 'sawtooth', 0.16, 70); }
export function sfxWolfDie() { tone(300, 0.25, 'sawtooth', 0.2, 60); }
export function sfxFire() { tone(90, 0.4, 'sine', 0.15, 140); }
export function sfxDawn() { tone(523, 0.2, 'sine', 0.15); setTimeout(() => tone(659, 0.2, 'sine', 0.15), 140); setTimeout(() => tone(784, 0.3, 'sine', 0.15), 280); }
export function sfxGameOver() { tone(392, 0.3, 'triangle', 0.2, 196); setTimeout(() => tone(311, 0.4, 'triangle', 0.2, 155), 260); }
