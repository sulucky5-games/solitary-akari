/**
 * Solitary Akari (혼자쟁이 전구 놓기) - Zero-dependency Web Audio Synthesizer
 */

class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  tap() {
    this._tone(520, 0.05, 'sine', 0.045);
  }

  bulbOn() {
    this._tone(660, 0.08, 'sine', 0.075, 0);
    this._tone(880, 0.11, 'triangle', 0.06, 0.04);
  }

  markX() {
    this._tone(360, 0.06, 'triangle', 0.055);
  }

  clear() {
    this._tone(420, 0.05, 'sine', 0.042);
  }

  error() {
    this._tone(190, 0.13, 'sawtooth', 0.06);
    this._tone(150, 0.15, 'sawtooth', 0.05, 0.065);
  }

  hint() {
    this._tone(587.33, 0.1, 'triangle', 0.075, 0);
    this._tone(880, 0.16, 'triangle', 0.075, 0.085);
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, 0.28, 'triangle', 0.09, i * 0.1);
    });
  }
}

export const soundFX = new SoundFX();
