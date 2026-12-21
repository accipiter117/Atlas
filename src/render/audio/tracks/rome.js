// Rome's soundtrack (December 2026). Three peace tracks and three war tracks, all in D so a
// crossfade never clashes. Each track is play(kit, step, time, rnd): it schedules whatever
// sounds at that step. step is the track's beat length in seconds, length its steps, level its
// loudness against the others (the quiet lyre tracks are lifted to sit with the war drums).
//
// Peace
//   Forum: the Imperium map music, a lyre and aulos wandering in the Dorian mode.
//   Via Appia: a walking procession in Mixolydian, lyre ostinato, frame drums, aulos tunes.
//   Palatine Evening: slow water organ chords and lyre arpeggios in the Aeolian mode.
// War
//   Legio: Phrygian war music that builds from drums to the whole army, cornu calls and a choir.
//   Carthago: a galloping 12/8 in Phrygian dominant, tuba ostinato, frantic aulos, a roaring host.
//   Bellum: a slow, heavy dirge march, tympanum on every beat, tuba and a men's choir.

import { MODES, note, hz } from '../music.js';

const D3 = 50;
const D4 = 62;
const D2 = 38;

// ---- Forum (from Imperium, as Matthew liked it) ----
const DOR = [146.83, 164.81, 174.61, 196, 220, 246.94, 261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25, 587.33];
function forum() {
  let pos = 7;
  return {
    id: 'forum', title: 'Forum', mood: 'peace', step: 0.3, length: 600, level: 1.6,
    play(k, s, t, r) {
      if (s === 0) pos = 7;
      if (s % 16 === 0) k.aulos(t, 73.4, 3.6, { gain: 0.05, wet: 0.6 });
      if (s % 2 === 0 && r() < 0.75) {
        pos = Math.max(0, Math.min(DOR.length - 1, pos + [-2, -1, -1, 1, 1, 2, 0][Math.floor(r() * 7)]));
        k.pluck(t, DOR[pos], { gain: 0.22, wet: 0.5 });
        if (r() < 0.25) k.pluck(t + 0.18, DOR[Math.max(0, pos - 2)], { gain: 0.15, wet: 0.5 });
      }
      if (s % 64 === 40) [pos, pos + 2, pos + 4].forEach((p, i) => k.pluck(t + i * 0.05, DOR[Math.min(DOR.length - 1, p)], { gain: 0.14, wet: 0.5 }));
    },
  };
}

// Play a phrase ([degree, steps] pairs, rests as null) on an instrument, from the step it starts.
function phrase(notes, offset, fn) {
  let at = 0;
  for (const [deg, len] of notes) {
    if (at === offset && deg !== null) fn(deg, len);
    at += len;
  }
}

// ---- Via Appia ----
const MIX = MODES.mixolydian;
const VIA_TUNES = [
  [[4, 2], [5, 1], [4, 1], [3, 2], [2, 2], [1, 2], [2, 2], [0, 4]],
  [[0, 2], [2, 2], [4, 3], [5, 1], [6, 2], [5, 2], [4, 4]],
  [[7, 3], [6, 1], [5, 2], [4, 2], [3, 3], [2, 1], [1, 2], [0, 2]],
  [[4, 1], [4, 1], [5, 2], [7, 4], [6, 2], [4, 2], [2, 4]],
];
const viaAppia = {
  id: 'via_appia', title: 'Via Appia', mood: 'peace', step: 0.24, length: 768, level: 1.4,
  play(k, s, t) {
    const bar = Math.floor(s / 8) % 64;
    const roots = [0, 6, 3, 0];
    const root = roots[Math.floor(bar / 2) % 4] - (roots[Math.floor(bar / 2) % 4] > 3 ? 7 : 0);
    const inBreak = bar >= 24 && bar < 32;
    const outro = bar >= 56;
    // lyre ostinato
    const pat = [0, 2, 4, 2, 0, 2, 4, 7];
    if (!(inBreak && s % 2)) k.pluck(t, note(MIX, root + pat[s % 8], D3), { gain: outro ? 0.1 : 0.14, pan: -0.25 });
    // drone and drums
    if (s % 16 === 0) k.aulos(t, note(MIX, root, D2 + 12), 3.7, { gain: 0.03, wet: 0.6 });
    if (bar >= 8 && !inBreak && !outro) {
      if (s % 8 === 0) k.drum(t, { f: 70, gain: 0.22 });
      if (s % 8 === 4) k.drum(t, { f: 95, gain: 0.15, pan: 0.2 });
      if (s % 8 === 6) k.drum(t, { f: 115, gain: 0.08, pan: 0.2 });
    }
    if (inBreak && s % 16 === 0) k.cymbal(t, { gain: 0.03, dur: 2.5, swell: true });
    // aulos tunes, two bars each with a two bar rest between
    const tuneBar = bar - 8;
    if (tuneBar >= 0 && !inBreak && !outro && tuneBar % 4 < 2) {
      const tune = VIA_TUNES[(Math.floor(tuneBar / 4) + (bar >= 32 ? 3 : 0)) % VIA_TUNES.length];
      phrase(tune, (tuneBar % 4) * 8 + (s % 8), (deg, len) => k.aulos(t, note(MIX, deg, D4), len * 0.24, { gain: 0.07, pan: 0.2 }));
    }
  },
};

// ---- Palatine Evening ----
const AEO = MODES.aeolian;
const palatine = {
  id: 'palatine', title: 'Palatine Evening', mood: 'peace', step: 0.42, length: 448, level: 1.1,
  play(k, s, t, r) {
    const bar = Math.floor(s / 8) % 32;
    const roots = [0, 5, 2, 6];
    const root = roots[Math.floor(bar / 2) % 4];
    if (s % 16 === 0) for (const d of [0, 2, 4]) k.organ(t, note(AEO, root + d - (root > 3 ? 7 : 0), D3), 6.2, { gain: d === 0 ? 0.045 : 0.03 });
    if (s % 16 === 0) k.organ(t, note(AEO, root - (root > 3 ? 7 : 0), D2), 6.2, { gain: 0.03 });
    if (s % 2 === 0 && r() > 0.25) {
      const arp = [0, 2, 4, 7, 9, 7, 4, 2];
      k.pluck(t, note(AEO, root + arp[(s / 2) % 8], D4), { gain: 0.12, bright: true, wet: 0.6, pan: 0.3 });
    }
    if (bar % 8 >= 4 && bar % 8 < 6) {
      const tune = [[4, 3], [3, 1], [2, 2], [1, 2], [2, 4], [0, 4]];
      phrase(tune, (bar % 2) * 8 + (s % 8), (deg, len) => k.aulos(t, note(AEO, deg, D4), len * 0.42, { gain: 0.045, wet: 0.6, pan: -0.2 }));
    }
    if (s % 32 === 28 && r() < 0.6) k.cymbal(t, { gain: 0.02, dur: 2, swell: true });
  },
};

// ---- Legio ----
const PHR = MODES.phrygian;
const legio = {
  id: 'legio', title: 'Legio', mood: 'war', step: 0.19, length: 1024, level: 0.7,
  play(k, s, t) {
    const bar = Math.floor(s / 16) % 32;
    const pass = Math.floor(s / 512);
    const b = s % 16;
    const bridge = bar >= 20 && bar < 24;
    const climax = bar >= 24;
    const lift = bar < 4 ? 0.4 + bar * 0.15 : 1;
    // tympanum
    if (b === 0 || (b === 10 && !bridge)) k.bigDrum(t, { gain: 0.42 * lift });
    if (bridge && b === 8) k.bigDrum(t, { f: 46, gain: 0.32 });
    // frame drums
    if (!bridge) {
      const acc = [1, 0, 0.3, 0, 0.6, 0, 0.3, 0.3, 1, 0, 0.3, 0, 0.6, 0.3, 0.6, 0.6][b];
      const fill = bar % 4 === 3 && b >= 12;
      const v = fill ? 0.8 : acc;
      if (v) k.drum(t, { f: b % 4 === 0 ? 80 : 120, gain: 0.2 * v * lift, pan: b % 2 ? 0.25 : -0.25 });
    }
    // tuba drone
    if (bar >= 4 && b === 0 && bar % 4 === 0) k.brass(t, hz(D2), 2.8, { gain: 0.09, bright: 500 });
    // aulos ostinato
    if (bar >= 4 && !bridge && s % 2 === 0) {
      const fig = [0, 1, 0, 3, 0, 1, 2, 1];
      k.aulos(t, note(PHR, fig[(s / 2) % 8], D4), 0.3, { gain: 0.045 + (climax ? 0.015 : 0), pan: 0.3 });
    }
    // cornu calls on the harmonics of D
    if ((bar >= 12 && !bridge) && bar % 4 === 2) {
      const call = [[3, 0, 2], [4, 2, 2], [4, 4, 1], [5, 5, 3], [4, 8, 2], [3, 10, 2], [4, 12, 4]];
      for (const [h, at, len] of call) if (at === b) k.brass(t, hz(D2) * h, len * 0.19, { gain: 0.07, bright: 2600, pan: -0.3 });
    }
    // choir: D minor to E flat major, the Phrygian lurch
    if ((bridge || climax) && b === 0 && bar % 2 === 0) {
      const chord = bar % 4 === 0 ? [0, 2, 4] : [1, 3, 5];
      for (const d of chord) k.choir(t, note(PHR, d, D3), 5.6, { gain: 0.04 });
    }
    if (climax && b === 0 && bar % 4 === 0) k.cymbal(t, { gain: 0.1, dur: 1.8 });
    if (climax && b === 0 && bar % 8 === 6) k.shout(t, { gain: pass ? 0.14 : 0.1 });
    if (bar === 19 && b === 0) k.cymbal(t, { gain: 0.025, dur: 3, swell: true });
    if (bar === 23 && b === 0) k.roar(t, 3, { gain: 0.06 });
  },
};

// ---- Carthago ----
const PD = MODES.phrygianDominant;
const carthago = {
  id: 'carthago', title: 'Carthago', mood: 'war', step: 0.15, length: 1152, level: 0.85,
  play(k, s, t, r) {
    const bar = Math.floor(s / 12) % 24;
    const b = s % 12;
    const section = Math.floor(bar / 6);
    // the gallop
    const gal = [1, 0, 0.5, 1, 0, 0.5, 1, 0, 0.5, 1, 0.4, 0.6][b];
    if (gal && (section > 0 || b % 3 === 0)) k.drum(t, { f: b % 3 === 0 ? 78 : 130, gain: 0.18 * gal, pan: b % 2 ? 0.2 : -0.2 });
    if (b === 0) k.bigDrum(t, { f: 52, gain: section === 0 ? 0.25 : 0.4 });
    if (b === 6 && section >= 2) k.bigDrum(t, { f: 58, gain: 0.25 });
    // tuba ostinato on the dotted beats
    if (b % 3 === 0) {
      const deg = [0, 0, 1, 0][b / 3];
      k.brass(t, note(PD, deg, D2), 0.4, { gain: 0.08, bright: 650 });
    }
    // frantic aulos runs on odd bars
    if (section >= 1 && bar % 2 === 1) {
      const up = bar % 4 === 1;
      const deg = up ? b : 11 - b;
      k.aulos(t, note(PD, deg - 2 + (r() < 0.15 ? 1 : 0), D4), 0.14, { gain: 0.05, pan: 0.3 });
    }
    // a held aulos cry on even bars
    if (section >= 1 && bar % 2 === 0 && b === 0) k.aulos(t, note(PD, bar % 4 === 0 ? 4 : 5, D4), 1.6, { gain: 0.05, pan: 0.3 });
    // choir from the third section
    if (section >= 2 && b === 0 && bar % 2 === 0) for (const d of (bar % 4 === 0 ? [0, 2, 4] : [1, 3, 5])) k.choir(t, note(PD, d, D3), 3.4, { gain: 0.035 });
    // cornu answers in the last section
    if (section === 3 && bar % 2 === 1 && b === 0) { k.brass(t, hz(D2) * 4, 0.6, { gain: 0.06 }); k.brass(t + 0.6, hz(D2) * 5, 0.9, { gain: 0.06 }); }
    if (b === 0 && bar % 6 === 5) k.roar(t, 2, { gain: 0.05 });
    if (b === 0 && bar % 6 === 0 && section > 0) k.cymbal(t, { gain: 0.08 });
  },
};

// ---- Bellum ----
const bellum = {
  id: 'bellum', title: 'Bellum', mood: 'war', step: 0.32, length: 640, level: 0.85,
  play(k, s, t) {
    const bar = Math.floor(s / 8) % 40;
    const b = s % 8;
    const section = Math.floor(bar / 8);
    if (b % 2 === 0) k.bigDrum(t, { f: b === 0 ? 46 : 56, gain: b === 0 ? 0.42 : 0.22 });
    if (section >= 1 && b % 2 === 1) k.drum(t, { f: 100, gain: 0.08 });
    // tuba: D D A B flat
    if (b % 2 === 0) k.brass(t, note(AEO, [0, 0, 4, 5][b / 2] - (b >= 4 ? 7 : 0), D2 + 12), 0.55, { gain: 0.08, bright: 520 });
    // choir chords: D minor, B flat, C, A
    if (b === 0 && section >= 1) {
      const roots = [0, 5, 6, 4];
      const root = roots[bar % 4];
      for (const d of [0, 2, 4]) k.choir(t, note(AEO, root + d - (root > 3 ? 7 : 0), D3), 2.4, { gain: section === 4 ? 0.045 : 0.035 });
    }
    // a cornu fanfare over the top
    if (section >= 2 && bar % 4 === 3) {
      const call = [[4, 0, 1], [4, 1, 1], [5, 2, 2], [6, 4, 2], [4, 6, 2]];
      for (const [h, at, len] of call) if (at === b) k.brass(t, hz(D2) * h, len * 0.32, { gain: 0.06, bright: 2600, pan: 0.3 });
    }
    if (section === 3 && b === 0 && bar % 2 === 0) k.aulos(t, note(AEO, bar % 4 === 0 ? 4 : 3, D4), 2.4, { gain: 0.04, pan: -0.3 });
    if (b === 0 && bar % 8 === 0 && section > 0) k.cymbal(t, { gain: 0.09, dur: 2.2 });
    if (b === 0 && bar % 8 === 7) k.cymbal(t, { gain: 0.05, dur: 2.4, swell: true });
  },
};

export const TRACKS = [forum(), viaAppia, palatine, legio, carthago, bellum];
