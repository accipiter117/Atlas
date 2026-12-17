// Graphics overhaul G4 (docs/OVERHAUL.md 4.3): every unit in every ruleset has
// its own sprite sheet, every leader a portrait, the files exist, and every
// LPC layer used names its authors and the licence it is used under.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { loadReal, REPO } from './helpers.js';

async function sheetOf(art, id) {
  const entry = art[id];
  if (!entry?.sheet) return null;
  const desc = JSON.parse(await readFile(join(REPO, entry.sheet), 'utf8'));
  const src = String(desc.format ?? '').startsWith('sprite-forge-voxel-sheet') ? join(dirname(entry.sheet), desc.image) : desc.src;
  assert.ok((await stat(join(REPO, src))).size > 0, `${src} exists`);
  return desc;
}

for (const stack of [['base-ancient'], ['base-ancient', 'witcher'], ['base-ancient', 'killzone-war']]) {
  test(`${stack.join(' + ')}: every unit and leader has credited art`, async () => {
    const { ruleset } = await loadReal(stack);
    const art = ruleset.skin.art ?? {};
    const civs = Object.keys(ruleset.factions);
    for (const u of Object.values(ruleset.units)) {
      // Ships are drawn in code on the star map (Killzone Extrasolar War), not from sprite sheets.
      if ((u.domain ?? ruleset.unitClasses?.[u.class]?.domain) === 'space') continue;
      // Killzone draws each side's own trooper; elsewhere one sheet serves every faction.
      const own = await Promise.all(civs.map((c) => sheetOf(art, `unit.${u.id}.${c}`)));
      const shared = await sheetOf(art, `unit.${u.id}`);
      assert.ok(shared || own.every(Boolean), `${u.id} has a sprite sheet`);
      for (const desc of [shared, ...own].filter(Boolean)) {
        assert.ok(desc.credits && desc.credits.length > 20, `${desc.id} has credits`);
        // A Sprite Forge 3D sheet (docs/DEPTH.md 3) has a frame and origin for each animation.
        const forge = String(desc.format ?? '').startsWith('sprite-forge-voxel-sheet');
        const frame = forge ? desc.anims.idle.frame : desc.frame;
        const anchor = forge ? desc.anims.idle.origin : desc.anchor;
        assert.ok(frame.w > 0 && frame.h > 0 && Number.isFinite(anchor.x) && Number.isFinite(anchor.y), `${desc.id ?? desc.unit} frame and anchor`);
        for (const layer of desc.layers ?? []) {
          assert.ok(layer.credits.length, `${desc.id}: ${layer.def} has credits`);
          for (const c of layer.credits) {
            assert.ok(c.authors.length, `${desc.id}: ${layer.def} names its authors`);
            assert.ok(c.licence && c.licences.includes(c.licence), `${desc.id}: ${layer.def} uses a licence it offers`);
          }
        }
      }
    }
    for (const f of Object.values(ruleset.factions)) {
      for (const l of f.leaders ?? []) assert.ok(await sheetOf(art, `leader.${l}`), `leader ${l} has a portrait`);
    }
  });
}

test('every unit type looks different: no two sheets a faction uses share an image', async () => {
  const { ruleset } = await loadReal(['base-ancient', 'witcher']);
  const art = ruleset.skin.art;
  const image = async (entry) => {
    const desc = JSON.parse(await readFile(join(REPO, entry.sheet), 'utf8'));
    const src = String(desc.format ?? '').startsWith('sprite-forge-voxel-sheet') ? join(dirname(entry.sheet), desc.image) : desc.src;
    return (await readFile(join(REPO, src))).toString('base64');
  };
  // Each faction sees its own sheets (Sprite Forge armies, docs/DEPTH.md 3) and the shared ones.
  for (const civ of Object.keys(ruleset.factions)) {
    const srcs = new Map();
    for (const u of Object.keys(ruleset.units)) {
      const entry = art[`unit.${u}.${civ}`] ?? art[`unit.${u}`];
      if (!entry?.sheet) continue;
      const bytes = await image(entry);
      assert.ok(!srcs.has(bytes), `${civ}: ${u} looks the same as ${srcs.get(bytes)}`);
      srcs.set(bytes, u);
    }
  }
});
