// Frontier Strike (fps/): every packed soldier sheet is complete and fits a phone's texture limit.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadRules } from './helpers.js';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'fps', 'assets', 'sprites');
const rules = loadRules();
const units = [...new Set(Object.values(rules.factions.sides).flatMap((s) => Object.values(s.classes).flat()))];

function pngSize(file) {
  const b = readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

test('every soldier the factions use has a packed sheet with the animations the shooter plays', () => {
  for (const u of units) {
    const json = join(DIR, `${u}.json`), png = join(DIR, `${u}.png`);
    assert.ok(existsSync(json) && existsSync(png), `${u} sheet`);
    const meta = JSON.parse(readFileSync(json, 'utf8'));
    assert.equal(meta.format, 'fps-sprite/1');
    assert.ok(meta.mpp > 0 && meta.mpp < 0.1, `${u} scale`);
    for (const a of ['idle', 'walk', 'run', 'shoot', 'death', 'prone', 'crawl', 'rise']) {
      assert.ok(meta.anims[a], `${u} has ${a}`);
      assert.equal(meta.anims[a].dirs.length, 8);
    }
    const { w, h } = pngSize(png);
    assert.ok(w <= 4096 && h <= 4096, `${u} fits a phone's texture limit`);
    for (const a of Object.values(meta.anims)) {
      for (const seq of a.dirs) for (const i of seq) {
        const [x, y, fw, fh] = meta.frames[i];
        assert.ok(x >= 0 && y >= 0 && x + fw <= w && y + fh <= h, `${u} frame ${i} inside the sheet`);
      }
    }
  }
});
