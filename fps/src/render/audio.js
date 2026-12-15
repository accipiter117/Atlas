// Gunfire, explosions, footsteps and the rest, synthesised with Web Audio (no
// sound files yet). Quieter and duller with distance, and placed left or right
// of you so you can hear where a fight is. Starts on the first click, as
// browsers require.

import { fxRandom } from './fxRandom.js';

export class Sound {
  constructor() { this.ctx = null; this.noise = null; this.volume = 0.5; this.rand = fxRandom(5); this.ear = { x: 0, z: 0, yaw: 0 }; }

  /** Where you are listening from (your head and which way you face). */
  listen(x, z, yaw) { this.ear.x = x; this.ear.z = z; this.ear.yaw = yaw; }

  /** Distance and left-right placement of a sound at (x, z): pan -1 is hard left, 1 hard right. */
  place(x, z) {
    const dx = x - this.ear.x, dz = z - this.ear.z, d = Math.hypot(dx, dz);
    if (d < 0.5) return { dist: d, pan: 0, behind: false };
    // Your right is (cos yaw, -sin yaw); forward is (-sin yaw, -cos yaw).
    const right = (dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / d;
    const ahead = (-dx * Math.sin(this.ear.yaw) - dz * Math.cos(this.ear.yaw)) / d;
    return { dist: d, pan: Math.max(-1, Math.min(1, right * 0.85)), behind: ahead < -0.3 };
  }

  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }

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
    // Weather chosen before sound could start begins now.
    if (this.wantAmbient) this.ambient(this.wantAmbient);
  }

  burst(freq, q, decay, gain, dist, pan = 0, behind = false, delay = 0, fade = 0.08) {
    if (!this.ctx) return;
    const level = gain / (1 + (dist || 0) * fade);
    if (level < 0.01) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + this.rand() * 0.4;
    const f = this.ctx.createBiquadFilter();
    // Sounds behind you are a touch duller, which helps tell front from back.
    f.type = 'bandpass'; f.frequency.value = freq / (1 + (dist || 0) * 0.02) * (behind ? 0.75 : 1); f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay);
    let tail = src.connect(f).connect(g);
    if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; tail = tail.connect(p); }
    tail.connect(this.master);
    src.start(t, this.rand() * 0.5, decay + 0.05);
  }

  /** A looping background of weather: 'wind' (a gusting low roar), 'rain' (a steady hiss), or null for quiet. */
  ambient(kind) {
    this.wantAmbient = kind;
    if (!this.ctx) return;
    if (this.amb) { try { this.amb.src.stop(); } catch { /* already stopped */ } this.amb = null; }
    if (!kind) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    if (kind === 'wind') {
      f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.8;
      g.gain.value = 0.22;
      // Gusts: a slow wobble on the volume and the filter.
      const lfo = this.ctx.createOscillator(), depth = this.ctx.createGain();
      lfo.frequency.value = 0.13; depth.gain.value = 0.12;
      lfo.connect(depth).connect(g.gain);
      const lfo2 = this.ctx.createOscillator(), d2 = this.ctx.createGain();
      lfo2.frequency.value = 0.21; d2.gain.value = 180;
      lfo2.connect(d2).connect(f.frequency);
      lfo.start(); lfo2.start();
    } else {
      f.type = 'highpass'; f.frequency.value = 1800; f.Q.value = 0.5;
      g.gain.value = 0.1;
    }
    src.connect(f).connect(g).connect(this.master);
    src.start();
    this.amb = { src };
  }

  /** Thunder: a low rumble that rolls in after a delay (seconds). */
  thunder(delay) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 140;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.001, t + 3.2);
    src.connect(f).connect(g).connect(this.master);
    src.start(t); src.stop(t + 3.3);
  }

  /** A gunshot heard from a point (or your own, with no point). */
  shotAt(weapon, x, z, silent, calibre) { const p = this.place(x, z); this.shot(weapon, p.dist, silent, p.pan, p.behind, calibre); }

  /**
   * A gunshot in three layers: the sharp crack (lost quickly with distance, so far shots
   * sound dull), the low boom of the charge (carries a long way, bigger for a bigger
   * round) and, past 30 m, an echo off the hills. Sound travels at about 343 m/s, so a
   * distant shot arrives after you see its flash. calibre: small, medium or large.
   */
  shot(weapon, dist, silent, pan = 0, behind = false, calibre = 'medium') {
    const p = { rifle: [900, 0.9, 0.16, 0.7], lmg: [700, 0.8, 0.2, 0.75], dmr: [500, 0.7, 0.45, 1.0], smg: [1300, 1.0, 0.11, 0.55], shotgun: [400, 0.6, 0.4, 1.0], pistol: [1100, 1.0, 0.13, 0.6], revolver: [700, 0.8, 0.3, 0.9] }[weapon] ?? [900, 0.9, 0.16, 0.6];
    // Bigger rounds: lower, louder and with more boom.
    const c = { small: [1.25, 0.85, 0.6], medium: [1, 1, 1], large: [0.78, 1.15, 1.6] }[calibre] ?? [1, 1, 1];
    const late = Math.min(0.45, dist / 343);
    // A suppressed shot is a dull, quiet thud.
    if (silent) { this.burst(p[0] * 0.5 * c[0], 2, 0.08, p[3] * 0.3, dist * 2, pan, behind, late); return; }
    this.burst(p[0] * c[0], p[1], p[2], p[3] * c[1], dist, pan, behind, late, 0.14);
    this.burst(150 * c[0], 0.7, 0.35 + 0.15 * c[2], 0.45 * c[2], dist, pan, behind, late, 0.025);
    if (dist > 30) this.burst(260 * c[0], 0.6, 0.6, 0.22 * c[2], dist, pan * 0.4, behind, late + 0.18 + Math.min(0.3, dist / 400), 0.03);
  }

  boom(dist, pan = 0) { this.burst(120, 0.5, 1.2, 1.4, dist, pan); this.burst(600, 0.6, 0.4, 0.8, dist, pan); }
  boomAt(x, z, extra = 0) { const p = this.place(x, z); this.boom(p.dist + extra, p.pan); }

  /** A footstep at a point: gravel by default, a hollow clank on decks, catwalks and ladders. loud: 0.3 creeping to 1.3 sprinting. */
  step(x, z, loud, metal) {
    const p = this.place(x, z);
    if (metal) { this.burst(900 + this.rand() * 300, 3, 0.09, 0.22 * loud, p.dist * 1.6, p.pan, p.behind); return; }
    this.burst(380 + this.rand() * 220, 1.2, 0.07, 0.2 * loud, p.dist * 1.6, p.pan, p.behind);
    this.burst(2600, 2, 0.03, 0.05 * loud, p.dist * 2, p.pan, p.behind);
  }

  /** Your own reload: mag out, mag in, a click. */
  reload(ms) {
    const s = Math.max(0.4, ms / 1000);
    this.burst(1400, 4, 0.05, 0.3, 0); this.burstLater(s * 0.55, 900, 3, 0.07, 0.4); this.burstLater(s * 0.9, 2600, 8, 0.03, 0.35);
  }

  burstLater(delay, freq, q, decay, gain) { setTimeout(() => this.burst(freq, q, decay, gain, 0), delay * 1000); }

  /** Jumping (a breath of cloth and kit) and landing (a thud, heavier from higher). */
  jump() { this.burst(500, 1, 0.08, 0.18, 0); }
  land(drop) { this.burst(160, 0.8, 0.12, Math.min(0.9, 0.2 + drop * 0.12), 0); }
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
  whizz(pan = 0) { this.burst(4200, 1.5, 0.07, 0.55, 0, pan); this.tone('sine', 3400, 1200, 0, 0.09, 0.12); }

  /** Low health: one heartbeat (two soft thumps). */
  heartbeat() { this.tone('sine', 70, 45, 0, 0.14, 0.6); this.tone('sine', 65, 42, 0.2, 0.14, 0.45); }
}
