// Synthesized sound for The Meridian Survey: every bleep is an oscillator
// built in code, so the game loads no audio files and makes no requests.
// Audio starts only after a user gesture; headless runs stay silent.

export function createAudio() {
  return { ctx: null, muted: false, thrustNode: null, thrustGain: null };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
  } catch {
    return null;
  }
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = ensureCtx(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function blip(audio, freq, dur, type, vol, slideTo) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  } catch {
    // Audio is decoration; a failure never breaks the game.
  }
}

export const sfx = {
  scanStart(audio) { blip(audio, 520, 0.25, 'sine', 0.1, 940); },
  discovered(audio) {
    blip(audio, 660, 0.18, 'triangle', 0.14);
    setTimeout(() => blip(audio, 880, 0.22, 'triangle', 0.14), 110);
    setTimeout(() => blip(audio, 1320, 0.3, 'sine', 0.1), 220);
  },
  damage(audio) { blip(audio, 140, 0.25, 'sawtooth', 0.16, 70); },
  flare(audio) { blip(audio, 220, 0.6, 'sawtooth', 0.1, 440); },
  buy(audio) { blip(audio, 740, 0.12, 'square', 0.07); setTimeout(() => blip(audio, 990, 0.16, 'square', 0.07), 90); },
  denied(audio) { blip(audio, 180, 0.15, 'square', 0.08, 120); },
  win(audio) {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(audio, f, 0.35, 'triangle', 0.13), i * 140));
  },
  lose(audio) {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(audio, f, 0.4, 'sine', 0.11), i * 170));
  },
};

export function setThrustSound(audio, on) {
  if (audio.muted) on = false;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  try {
    if (on && !audio.thrustNode) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(52, ctx.currentTime);
      gain.gain.setValueAtTime(0.0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.15);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      audio.thrustNode = osc;
      audio.thrustGain = gain;
    } else if (!on && audio.thrustNode) {
      const osc = audio.thrustNode;
      const gain = audio.thrustGain;
      gain.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.12);
      setTimeout(() => { try { osc.stop(); } catch { /* already stopped */ } }, 160);
      audio.thrustNode = null;
      audio.thrustGain = null;
    }
  } catch {
    audio.thrustNode = null;
  }
}
