// Gunfire and explosions synthesised with Web Audio (no sound files yet).
// Quieter with distance. Starts on the first click, as browsers require.

import { fxRandom } from './fxRandom.js';

export class Sound {
  constructor() { this.ctx = null; this.noise = null; this.volume = 0.5; this.rand = fxRandom(5); }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let s = 7;
    for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
  }

  burst(freq, q, decay, gain, dist) {
    if (!this.ctx) return;
    const level = gain / (1 + (dist || 0) * 0.08);
    if (level < 0.01) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + this.rand() * 0.4;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq / (1 + (dist || 0) * 0.02); f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, this.rand() * 0.5, decay + 0.05);
  }

  shot(weapon, dist) {
    const p = { rifle: [900, 0.9, 0.16, 0.7], lmg: [700, 0.8, 0.2, 0.75], dmr: [500, 0.7, 0.45, 1.0], smg: [1300, 1.0, 0.11, 0.55], shotgun: [400, 0.6, 0.4, 1.0] }[weapon] ?? [900, 0.9, 0.16, 0.6];
    this.burst(p[0], p[1], p[2], p[3], dist);
  }

  boom(dist) { this.burst(120, 0.5, 1.2, 1.4, dist); this.burst(600, 0.6, 0.4, 0.8, dist); }
  hit() { this.burst(3200, 6, 0.05, 0.35, 0); }
  click() { this.burst(2500, 8, 0.03, 0.25, 0); }
}
