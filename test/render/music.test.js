// December 2026: the synthesised soundtrack. Without a browser there is no WebAudio, so a fake
// kit records every note each track asks for and checks the numbers are sound.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soundtrackFor, loadSoundtrack, note, MODES } from '../../src/render/audio/music.js';

function fakeKit() {
  const calls = [];
  let seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const kit = new Proxy({ rnd, calls }, {
    get(target, name) {
      if (name in target) return target[name];
      return (...args) => calls.push([name, ...args]);
    },
  });
  return kit;
}

test('Rome has peace and war music, and every other civ falls back to it for now', async () => {
  assert.equal(soundtrackFor('rome'), 'rome');
  assert.equal(soundtrackFor('egypt'), 'rome');
  const tracks = await loadSoundtrack('rome');
  assert.ok(tracks.filter((t) => t.mood === 'peace').length >= 3);
  assert.ok(tracks.filter((t) => t.mood === 'war').length >= 3);
  assert.equal(new Set(tracks.map((t) => t.id)).size, tracks.length);
});

test('every track plays to its end asking only for finite, audible notes', async () => {
  for (const track of await loadSoundtrack('rome')) {
    assert.ok(track.step > 0.05 && track.step < 1, track.id);
    const minutes = (track.length * track.step) / 60;
    assert.ok(minutes > 1.5 && minutes < 5, `${track.id} lasts ${minutes.toFixed(1)} minutes`);
    const k = fakeKit();
    for (let s = 0; s < track.length; s += 1) track.play(k, s, s * track.step, k.rnd);
    assert.ok(k.calls.length > track.length / 4, `${track.id} is nearly silent`);
    for (const [name, t, ...rest] of k.calls) {
      assert.ok(Number.isFinite(t) && t >= 0, `${track.id} ${name} time`);
      for (const a of rest) {
        if (typeof a === 'number') assert.ok(Number.isFinite(a) && a > 0 && a < 20000, `${track.id} ${name} ${a}`);
        if (a && typeof a === 'object') for (const [key, v] of Object.entries(a)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${track.id} ${name} ${key}`);
      }
    }
  }
});

test('modes wrap into octaves', () => {
  assert.ok(Math.abs(note(MODES.dorian, 0, 62) - 293.66) < 0.01);
  assert.ok(Math.abs(note(MODES.dorian, 7, 62) - 587.33) < 0.02);
  assert.ok(Math.abs(note(MODES.dorian, -7, 62) - 146.83) < 0.01);
});
