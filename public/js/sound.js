// Retro Duel Web Audio Synthesizer (zero external audio files needed)

class SoundFX {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, dur = 0.12, type = 'triangle', gainVal = 0.08, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  draw() {
    this.tone(520, 0.07, 'sine', 0.06, 0);
    this.tone(740, 0.08, 'sine', 0.05, 0.05);
  }

  summon() {
    this.tone(180, 0.16, 'sawtooth', 0.07, 0);
    this.tone(360, 0.14, 'triangle', 0.08, 0.05);
    this.tone(540, 0.18, 'triangle', 0.07, 0.1);
  }

  set() {
    this.tone(240, 0.08, 'triangle', 0.07, 0);
  }

  activate() {
    this.tone(660, 0.09, 'sine', 0.08, 0);
    this.tone(880, 0.14, 'sine', 0.07, 0.07);
  }

  attack() {
    this.tone(320, 0.08, 'sawtooth', 0.09, 0);
    this.tone(140, 0.18, 'sawtooth', 0.09, 0.06);
  }

  lpDrop() {
    for (let i = 0; i < 5; i++) {
      this.tone(920 - i * 95, 0.05, 'square', 0.04, i * 0.045);
    }
  }

  fiberJar() {
    const notes = [330, 440, 554, 659, 880, 659, 440];
    notes.forEach((n, i) => this.tone(n, 0.09, 'sine', 0.07, i * 0.055));
  }

  win() {
    [523, 659, 784, 1046].forEach((n, i) => this.tone(n, 0.22, 'triangle', 0.09, i * 0.11));
  }

  lose() {
    [392, 349, 311, 261].forEach((n, i) => this.tone(n, 0.24, 'sawtooth', 0.06, i * 0.13));
  }
}

export const sfx = new SoundFX();
