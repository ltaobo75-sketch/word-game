// sound.js — tiny synthesized sounds (WebAudio oscillators, no audio files, no
// network). Every effect is one short function; the game stays silent when audio
// is unavailable (headless screenshots) or muted.
export class Sounds {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try { this.ctx = new AudioContext(); } catch { this.ctx = null; }
  }
  tone(freq, ms, type = 'sine', gain = 0.08, when = 0) {
    if (this.muted || !this.ctx) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + ms / 1000);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + ms / 1000 + 0.02);
    } catch { /* audio is decoration, never fatal */ }
  }
  select() { this.ensure(); this.tone(660, 60, 'sine', 0.05); }
  good() { this.ensure(); this.tone(523, 90, 'sine', 0.08); this.tone(784, 140, 'sine', 0.08, 0.08); }
  bad() { this.ensure(); this.tone(160, 160, 'square', 0.05); }
  freeze() { this.ensure(); this.tone(880, 100, 'sine', 0.07); this.tone(1174, 120, 'sine', 0.07, 0.09); this.tone(1568, 180, 'sine', 0.07, 0.18); }
  level() { this.ensure(); this.tone(392, 90, 'triangle', 0.08); this.tone(523, 90, 'triangle', 0.08, 0.08); this.tone(659, 160, 'triangle', 0.08, 0.16); }
  over() { this.ensure(); this.tone(330, 200, 'sawtooth', 0.06); this.tone(220, 320, 'sawtooth', 0.06, 0.18); }
}
