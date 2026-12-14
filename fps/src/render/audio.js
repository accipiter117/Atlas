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

  shot(weapon, dist, silent) {
    const p = { rifle: [900, 0.9, 0.16, 0.7], lmg: [700, 0.8, 0.2, 0.75], dmr: [500, 0.7, 0.45, 1.0], smg: [1300, 1.0, 0.11, 0.55], shotgun: [400, 0.6, 0.4, 1.0], pistol: [1100, 1.0, 0.13, 0.6], revolver: [700, 0.8, 0.3, 0.9] }[weapon] ?? [900, 0.9, 0.16, 0.6];
    // A suppressed shot is a dull, quiet thud.
    if (silent) this.burst(p[0] * 0.5, 2, 0.08, p[3] * 0.3, dist * 2);
    else this.burst(p[0], p[1], p[2], p[3], dist);
  }

  boom(dist) { this.burst(120, 0.5, 1.2, 1.4, dist); this.burst(600, 0.6, 0.4, 0.8, dist); }
  click() { this.burst(2500, 8, 0.03, 0.25, 0); }

  /** A pure tone that slides from one pitch to another. */
  tone(type, f0, f1, start, length, gain) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + start;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + length);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + length + 0.02);
  }

  /** Your bullet landed: a soft tick (a brighter one for a headshot). */
  hitMarker(head) { this.tone('sine', head ? 2600 : 1700, head ? 2400 : 1500, 0, 0.06, head ? 0.32 : 0.22); }

  /** You got a kill: a thump and a rising two-note chime. */
  kill(head) {
    this.burst(160, 0.8, 0.25, 1.0, 0);
    this.tone('triangle', 660, 660, 0, 0.14, 0.55);
    this.tone('triangle', 990, 990, 0.09, 0.22, 0.55);
    if (head) this.tone('triangle', 1320, 1320, 0.18, 0.25, 0.45);
  }

  /** You were hit: a low punch. */
  hurt(amount) { this.burst(220, 0.7, 0.22, Math.min(1.2, 0.5 + amount / 40), 0); this.tone('sine', 140, 60, 0, 0.18, 0.5); }

  /** A bullet passed close by: a sharp crack. */
  whizz() { this.burst(4200, 1.5, 0.07, 0.55, 0); this.tone('sine', 3400, 1200, 0, 0.09, 0.12); }

  /** Low health: one heartbeat (two soft thumps). */
  heartbeat() { this.tone('sine', 70, 45, 0, 0.14, 0.6); this.tone('sine', 65, 42, 0.2, 0.14, 0.45); }
}
