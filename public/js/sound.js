// Layered Tactile Foley Web Audio Synthesizer (Zero External Audio Files)
// Synthesizes crisp cardstock flicks, sub-bass summon thuds, blade slashes,
// resonant chain bells, and Master Duel-style rapid LP drain ticks.

class SoundFX {
  constructor() {
    this.muted = false;
    this.ctx = null;
    this.noiseBuf = null;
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
    if (this.ctx && !this.noiseBuf) {
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    return this.ctx;
  }

  noise(dur, freq, q = 1.8, gainVal = 0.08, delay = 0, filterType = 'bandpass') {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuf) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, t0);
    flt.Q.setValueAtTime(q, t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  tone(freqStart, freqEnd, dur, type = 'sine', gainVal = 0.07, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    }
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // Crisp cardstock flick from Deck
  draw() {
    this.noise(0.075, 2400, 1.4, 0.085, 0, 'bandpass');
    this.tone(420, 680, 0.055, 'sine', 0.03, 0.015);
  }

  // Heavy resonant monster slam + shimmer
  summon(isBoss = false) {
    this.tone(isBoss ? 135 : 115, 38, isBoss ? 0.34 : 0.22, 'sine', isBoss ? 0.18 : 0.13, 0);
    this.noise(0.11, 520, 1.1, 0.09, 0, 'lowpass');
    this.tone(isBoss ? 523 : 440, isBoss ? 784 : 587, 0.2, 'triangle', 0.055, 0.03);
    if (isBoss) {
      this.tone(659, 1046, 0.32, 'sine', 0.06, 0.07);
    }
  }

  // Crisp matte stone tap for setting a card
  set() {
    this.noise(0.065, 920, 1.5, 0.09, 0, 'lowpass');
    this.tone(180, 75, 0.075, 'triangle', 0.08, 0);
  }

  // Crystalline Spell / Trap activation chime
  activate() {
    this.noise(0.09, 3200, 2.2, 0.045, 0, 'bandpass');
    this.tone(587, 587, 0.14, 'sine', 0.065, 0);
    this.tone(880, 880, 0.22, 'sine', 0.06, 0.055);
    this.tone(1174, 1174, 0.26, 'triangle', 0.035, 0.11);
  }

  // Sharp chain link bell (pitches higher per link!)
  chain(linkNum = 1) {
    const base = 660 * Math.pow(1.12, Math.min(linkNum - 1, 5));
    this.tone(base, base * 1.01, 0.24, 'sine', 0.075, 0);
    this.tone(base * 2, base * 2, 0.18, 'triangle', 0.03, 0.02);
  }

  // Blade whoosh + kinetic crunch impact
  attack() {
    this.noise(0.14, 1800, 1.2, 0.1, 0, 'bandpass');
    this.tone(360, 95, 0.14, 'sawtooth', 0.045, 0);
    // Impact punch
    this.tone(125, 36, 0.24, 'sine', 0.18, 0.14);
    this.noise(0.15, 780, 0.9, 0.12, 0.14, 'lowpass');
  }

  // Master Duel rapid digital LP drain clicks
  lpDrop() {
    for (let i = 0; i < 8; i++) {
      this.tone(1180 - i * 48, 920 - i * 40, 0.032, 'triangle', 0.035, i * 0.042);
    }
  }

  fiberJar() {
    const notes = [330, 440, 554, 659, 880, 659, 554, 440];
    notes.forEach((n, i) => this.tone(n, n, 0.12, 'sine', 0.055, i * 0.055));
    this.noise(0.42, 1600, 1.0, 0.06, 0.05, 'bandpass');
  }

  win() {
    [523, 659, 784, 1046].forEach((n, i) => this.tone(n, n, 0.3, 'triangle', 0.08, i * 0.1));
  }

  lose() {
    [392, 349, 311, 233].forEach((n, i) => this.tone(n, n * 0.96, 0.28, 'sine', 0.075, i * 0.12));
  }
}

export const sfx = new SoundFX();
