// Music (December 2026): soundtracks synthesised live with WebAudio, nothing to download.
//
// Each civ may have a soundtrack (SOUNDTRACKS below, loaded only when needed): a few peace
// tracks for the map and a few war tracks for while you are at war with another civ. The player
// moves between them with a slow crossfade, picks the next track in the same mood at random
// (never the one just played) and leaves a short silence between tracks. Civs without a
// soundtrack of their own use the default one.
//
// The instruments are the ones built for Imperium (Karplus-Strong lyre, aulos, cornu and tuba
// on natural harmonics, frame drums), plus a tympanum, a water organ, a men's choir, cymbals and
// crowd swells. A track is a function of the step number, so the same code plays live (with a
// look-ahead scheduler) and offline (renderTrack, used to check levels and make previews).
//
// Cosmetic only: music never touches the game, and its randomness is its own little generator.

const SOUNDTRACKS = {
  rome: () => import('./tracks/rome.js'),
};
const DEFAULT_SOUNDTRACK = 'rome';

/** The soundtrack id for a civ (its own, else the default). */
export const soundtrackFor = (civ) => (SOUNDTRACKS[civ] ? civ : DEFAULT_SOUNDTRACK);

export async function loadSoundtrack(id) {
  const mod = await (SOUNDTRACKS[id] ?? SOUNDTRACKS[DEFAULT_SOUNDTRACK])();
  return mod.TRACKS;
}

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Frequency of a MIDI note. */
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** A mode as semitone steps; note(mode, degree, base) wraps degrees into octaves. */
export const MODES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  phrygianDominant: [0, 1, 4, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};
export function note(mode, degree, base) {
  const n = mode.length;
  const oct = Math.floor(degree / n);
  return hz(base + oct * 12 + mode[((degree % n) + n) % n]);
}

/** The instruments, playing into one bus (with a stone-hall reverb) on any audio context. */
export function createKit(ctx, destination, seed = 7) {
  const rnd = makeRng(seed);
  const bus = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 3.5;
  bus.connect(comp);
  comp.connect(destination);
  const len = Math.floor(ctx.sampleRate * 2.6);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i += 1) d[i] = (rnd() * 2 - 1) * (1 - i / len) ** 3; }
  const verb = ctx.createConvolver();
  verb.buffer = ir;
  const verbGain = ctx.createGain();
  verbGain.gain.value = 0.4;
  verb.connect(verbGain);
  verbGain.connect(bus);
  const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i += 1) nd[i] = rnd() * 2 - 1;
  const ks = new Map();

  const out = (wet, pan = 0) => {
    const g = ctx.createGain();
    let tail = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); tail = p; }
    tail.connect(bus);
    if (wet) { const s = ctx.createGain(); s.gain.value = wet; tail.connect(s); s.connect(verb); }
    return g;
  };
  const env = (g, t, a, peak, d) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  };
  const hold = (g, t, a, peak, dur, rel) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.setValueAtTime(Math.max(peak, 0.0002), t + Math.max(a, dur));
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, dur) + rel);
  };
  function noise(t, dur, { type = 'bandpass', f = 1000, q = 1, f2 = null, gain = 0.3, a = 0.005, wet = 0.2, pan = 0 } = {}) {
    const s = ctx.createBufferSource();
    s.buffer = nb;
    s.loop = true;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    fl.Q.value = q;
    const g = ctx.createGain();
    env(g, t, a, gain, dur);
    s.connect(fl);
    fl.connect(g);
    g.connect(out(wet, pan));
    s.start(t, rnd() * 1.5);
    s.stop(t + a + dur + 0.1);
  }
  function tone(t, f, dur, { wave = 'sine', gain = 0.2, a = 0.005, f2 = null, wet = 0.2, pan = 0 } = {}) {
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain();
    env(g, t, a, gain, dur);
    o.connect(g);
    g.connect(out(wet, pan));
    o.start(t);
    o.stop(t + a + dur + 0.1);
  }
  function ksBuf(f, bright) {
    const key = `${Math.round(f)}|${bright}`;
    if (ks.has(key)) return ks.get(key);
    const sr = ctx.sampleRate;
    const n = Math.floor(sr * 2.6);
    const b = ctx.createBuffer(1, n, sr);
    const d = b.getChannelData(0);
    const N = Math.max(2, Math.round(sr / f));
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i += 1) ring[i] = rnd() * 2 - 1;
    let p = 0;
    const k = bright ? 0.998 : 0.994;
    for (let i = 0; i < n; i += 1) { const nx = (p + 1) % N; const v = ring[p]; d[i] = v; ring[p] = k * 0.5 * (v + ring[nx]); p = nx; }
    ks.set(key, b);
    return b;
  }
  return {
    ctx,
    bus,
    rnd,
    /** Plucked lyre or kithara string. */
    pluck(t, f, { gain = 0.2, wet = 0.45, bright = false, pan = 0 } = {}) {
      const s = ctx.createBufferSource();
      s.buffer = ksBuf(f, bright);
      const g = ctx.createGain();
      g.gain.value = gain;
      const fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.value = bright ? 5000 : 2600;
      s.connect(fl);
      fl.connect(g);
      g.connect(out(wet, pan));
      s.start(t);
      s.stop(t + 2.6);
    },
    /** Aulos: a nasal double reed. */
    aulos(t, f, dur, { gain = 0.08, wet = 0.4, pan = 0 } = {}) {
      for (const det of [0, 6]) {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = f;
        o.detune.value = det;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f * 3;
        bp.Q.value = 1.5;
        const g = ctx.createGain();
        hold(g, t, 0.06, gain, dur - 0.06, 0.1);
        o.connect(bp);
        bp.connect(g);
        g.connect(out(wet, pan));
        o.start(t);
        o.stop(t + dur + 0.2);
      }
    },
    /** Cornu or tuba: bright brass through an opening filter. */
    brass(t, f, dur, { gain = 0.12, wet = 0.45, bright = 2400, pan = 0 } = {}) {
      for (const [mul, g0] of [[1, 1], [1.004, 0.6]]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f * mul * 0.97, t);
        o.frequency.exponentialRampToValueAtTime(f * mul, t + 0.06);
        const fl = ctx.createBiquadFilter();
        fl.type = 'lowpass';
        fl.Q.value = 2;
        fl.frequency.setValueAtTime(300, t);
        fl.frequency.exponentialRampToValueAtTime(bright, t + 0.08);
        fl.frequency.exponentialRampToValueAtTime(bright * 0.6, t + dur);
        const g = ctx.createGain();
        hold(g, t, 0.05, gain * g0, dur - 0.05, 0.18);
        o.connect(fl);
        fl.connect(g);
        g.connect(out(wet, pan));
        o.start(t);
        o.stop(t + dur + 0.3);
      }
    },
    /** Frame drum. */
    drum(t, { f = 90, gain = 0.3, wet = 0.25, skin = 0.2, pan = 0 } = {}) {
      tone(t, f * 1.6, 0.35, { f2: f, gain, a: 0.002, wet, pan });
      noise(t, 0.12, { type: 'lowpass', f: 900, gain: skin * gain * 2, a: 0.001, wet, pan });
    },
    /** Tympanum: a deep war drum with a long boom. */
    bigDrum(t, { f = 50, gain = 0.45, wet = 0.35 } = {}) {
      tone(t, f * 2.2, 0.9, { f2: f, gain, a: 0.003, wet });
      tone(t, f * 1.5, 0.5, { f2: f * 0.9, gain: gain * 0.4, a: 0.002, wet });
      noise(t, 0.25, { type: 'lowpass', f: 400, gain: gain * 0.5, a: 0.002, wet });
    },
    /** Bronze cymbals: a swell or a crash. */
    cymbal(t, { gain = 0.12, dur = 1.6, swell = false, wet = 0.4 } = {}) {
      noise(t, dur, { type: 'highpass', f: 5200, q: 0.7, gain, a: swell ? dur * 0.8 : 0.002, wet });
      noise(t, dur * 0.6, { type: 'bandpass', f: 3200, q: 3, gain: gain * 0.6, a: swell ? dur * 0.5 : 0.002, wet });
    },
    /** Water organ (hydraulis): soft pipes with a breathy start. */
    organ(t, f, dur, { gain = 0.05, wet = 0.5, pan = 0 } = {}) {
      for (const [m, g0, w] of [[1, 1, 'sine'], [2, 0.45, 'sine'], [3, 0.18, 'triangle'], [0.5, 0.3, 'sine']]) {
        const o = ctx.createOscillator();
        o.type = w;
        o.frequency.value = f * m;
        o.detune.value = (rnd() - 0.5) * 6;
        const g = ctx.createGain();
        hold(g, t, 0.35, gain * g0, dur, 1.2);
        o.connect(g);
        g.connect(out(wet, pan));
        o.start(t);
        o.stop(t + dur + 1.5);
      }
      noise(t, 0.25, { type: 'bandpass', f: f * 4, q: 2, gain: gain * 0.3, a: 0.05, wet });
    },
    /** Men's choir singing "ah": detuned voices through vowel formants. */
    choir(t, f, dur, { gain = 0.05, wet = 0.6, vowel = [700, 1150, 2800], pan = 0 } = {}) {
      const g = ctx.createGain();
      hold(g, t, 0.5, gain, dur, 1.1);
      const sum = ctx.createGain();
      sum.gain.value = 1;
      for (const det of [-9, 0, 8]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = det + (rnd() - 0.5) * 4;
        const l = ctx.createOscillator();
        const lg = ctx.createGain();
        l.frequency.value = 4.6 + rnd();
        lg.gain.value = f * 0.006;
        l.connect(lg);
        lg.connect(o.frequency);
        o.connect(sum);
        o.start(t);
        o.stop(t + dur + 1.4);
        l.start(t);
        l.stop(t + dur + 1.4);
      }
      vowel.forEach((fq, i) => {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = fq;
        bp.Q.value = 5;
        const vg = ctx.createGain();
        vg.gain.value = [1, 0.5, 0.25][i] ?? 0.2;
        sum.connect(bp);
        bp.connect(vg);
        vg.connect(g);
      });
      g.connect(out(wet, pan));
    },
    /** A massed shout from the ranks. */
    shout(t, { gain = 0.12, f = 150, dur = 0.7, wet = 0.5 } = {}) {
      for (let v = 0; v < 6; v += 1) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        const ff = f * (0.8 + rnd() * 0.45);
        o.frequency.setValueAtTime(ff, t);
        o.frequency.linearRampToValueAtTime(ff * 1.2, t + dur * 0.3);
        o.frequency.linearRampToValueAtTime(ff * 0.8, t + dur);
        const g = ctx.createGain();
        env(g, t + v * 0.02, 0.05, gain / 6, dur);
        for (const fq of [650, 1080]) {
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = fq * (0.95 + rnd() * 0.1);
          bp.Q.value = 6;
          o.connect(bp);
          bp.connect(g);
        }
        g.connect(out(wet, (rnd() - 0.5) * 0.8));
        o.start(t);
        o.stop(t + dur + 0.4);
      }
    },
    /** A crowd or army roaring, swelling and fading. */
    roar(t, dur, { gain = 0.1, base = 450, wet = 0.4 } = {}) {
      for (let v = 0; v < 4; v += 1) noise(t, dur, { type: 'bandpass', f: base * (0.8 + v * 0.3), q: 3, gain: gain / 2, a: dur * 0.45, wet, pan: (v - 1.5) * 0.3 });
    },
  };
}

/** Render a track offline (for level checks and previews). Returns the AudioBuffer. */
export async function renderTrack(OfflineCtx, track, seconds, sampleRate = 44100) {
  const ctx = new OfflineCtx(2, Math.ceil(seconds * sampleRate), sampleRate);
  const lvl = ctx.createGain();
  lvl.gain.value = track.level ?? 1;
  lvl.connect(ctx.destination);
  const kit = createKit(ctx, lvl, 11);
  const steps = Math.min(track.length, Math.floor(seconds / track.step));
  for (let s = 0; s < steps; s += 1) track.play(kit, s, 0.05 + s * track.step, kit.rnd);
  return ctx.startRendering();
}

/**
 * The live music player on a window's audio context. setContext({ civ, war }) picks the
 * soundtrack and mood; setLevel(0..1) the volume; stop() fades out.
 */
export function createMusicPlayer(ctx, win) {
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  let level = 0.5;
  let soundtrack = null;
  let tracks = [];
  let mood = 'peace';
  let current = null;
  let last = null;
  let restUntil = 0;
  let wanted = null;
  let timer = null;
  let seed = 977;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

  const BASE = 0.55;
  const fadeTo = (g, v, secs) => { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ctx.currentTime); g.gain.linearRampToValueAtTime(v, ctx.currentTime + secs); };

  function begin() {
    const pool = tracks.filter((t) => t.mood === mood);
    if (!pool.length) return;
    const choices = pool.length > 1 ? pool.filter((t) => t.id !== last) : pool;
    const track = choices[Math.floor(rnd() * choices.length)];
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.connect(master);
    const voice = createKit(ctx, gain, Math.floor(rnd() * 1e9));
    current = { track, gain, voice, step: 0, next: ctx.currentTime + 0.1 };
    last = track.id;
    fadeTo(gain, track.level ?? 1, 2.5);
  }
  function end(fade = 3) {
    if (!current) return;
    const old = current;
    current = null;
    fadeTo(old.gain, 0.0001, fade);
    win.setTimeout?.(() => { try { old.gain.disconnect(); } catch { /* gone already */ } }, (fade + 4) * 1000);
  }
  function tick() {
    if (!soundtrack || win.document?.hidden) return;
    const now = ctx.currentTime;
    if (current && current.track.mood !== mood) { end(4); restUntil = now + 1.5; }
    if (!current && now >= restUntil) begin();
    if (!current) return;
    const c = current;
    while (c.next < now + 0.25) {
      if (c.step >= c.track.length) { end(6); restUntil = now + 6 + 4 + rnd() * 6; return; }
      c.track.play(c.voice, c.step, c.next, c.voice.rnd);
      c.step += 1;
      c.next += c.track.step;
    }
  }

  return {
    async setContext(next) {
      if (!next) { this.stop(); return; }
      mood = next.war ? 'war' : 'peace';
      const id = soundtrackFor(next.civ);
      if (wanted === id) return;
      wanted = id;
      const list = await loadSoundtrack(id);
      if (wanted !== id) return;
      end(3);
      soundtrack = id;
      tracks = list;
      restUntil = ctx.currentTime + 1;
      fadeTo(master, level * BASE, 1);
      timer ??= win.setInterval(tick, 60);
    },
    setLevel(v) { level = Math.max(0, Math.min(1, v)); fadeTo(master, soundtrack ? level * BASE : 0, 0.4); },
    stop() {
      end(2);
      soundtrack = null;
      wanted = null;
      if (timer) { win.clearInterval(timer); timer = null; }
    },
    get playing() { return current?.track.id ?? null; },
  };
}
