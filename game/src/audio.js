// Bend It — all sound is synthesised with WebAudio: no audio files, no network.
// A kick thump, a pass tick, a referee whistle and a crowd cheer made of noise.

export function createAudio() {
  const api = {
    ctx: null,
    enabled: true,
    ensure() {
      if (this.ctx) return this.ctx;
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        this.ctx = new Ctor();
      } catch {
        this.ctx = null;
      }
      return this.ctx;
    },
    tone(freq, dur, type, gain, when = 0) {
      const ctx = this.ensure();
      if (!ctx || !this.enabled) return;
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    },
    noise(dur, gain, filterFreq) {
      const ctx = this.ensure();
      if (!ctx || !this.enabled) return;
      const t0 = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(filter).connect(g).connect(ctx.destination);
      src.start(t0);
    },
    kick() { this.tone(140, 0.12, 'sine', 0.5); this.noise(0.06, 0.25, 900); },
    pass() { this.tone(520, 0.06, 'triangle', 0.18); },
    whistle(long = false) {
      this.tone(2350, long ? 0.5 : 0.18, 'square', 0.12);
      this.tone(2350, long ? 0.5 : 0.18, 'square', 0.12, long ? 0.55 : 0.22);
      if (long) this.tone(2350, 0.7, 'square', 0.12, 1.1);
    },
    cheer() {
      this.noise(1.6, 0.5, 1100);
      this.tone(660, 0.3, 'triangle', 0.1, 0.05);
      this.tone(880, 0.4, 'triangle', 0.1, 0.15);
    },
  };
  return api;
}
