// Leader and city-state portraits from Sprite Forge sheets (December 2026, Matthew: the leader
// headshots and city-state faces should be the new sprites, not the old LPC figures).
//
// For each historical ruleset (the base game and the theatres), every leader gets a portrait from
// the Sprite Forge sheet atlas-leader-<id> if the forge has made one, else from the civ's
// signature unique unit (a foot soldier where there is one), else its look's swordsman; every
// city-state from its look's spearman. tools/gen/leader-portraits.py renders them (head and
// shoulders from the south-facing idle frame, in the owner's colour, hard pixels, 128 by 128)
// into assets/sprites/portraits/, and this script points the skin of the mod that defines each
// leader or city-state at them. Run again once the Sprite Forge adds leader models:
//   node tools/gen/leader-portraits.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { readRules } from '../lib-mods.mjs';
import { loadRuleset } from '../../src/data/loader.js';
import { ENGINE_VERSION } from '../../src/sim/index.js';
import { unitArtKeys } from '../../src/render/art/registry.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { available } = await readRules(repo);
const STACKS = [['base-ancient'], ['base-ancient', 'earth-maps', 'theatre-ancient-med'], ['base-ancient', 'earth-maps', 'theatre-east-asia'], ['base-ancient', 'earth-maps', 'theatre-medieval-europe']];
const FOOT = ['melee', 'anti_cavalry', 'ranged', 'recon'];
const tasks = new Map();

for (const stack of STACKS) {
  const { ruleset } = await loadRuleset({ available, selection: stack, engineVersion: ENGINE_VERSION });
  const art = ruleset.skin.art ?? {};
  const forgeSheet = (key) => (String(art[key]?.sheet ?? '').startsWith('forge/') ? art[key].sheet : null);
  const sheetFor = (type, owner) => unitArtKeys(ruleset, type, owner).map(forgeSheet).find(Boolean) ?? null;
  for (const [civ, f] of Object.entries(ruleset.factions)) {
    for (const lid of f.leaders ?? []) {
      const own = `forge/voxel/sheets/atlas-leader-${lid.replaceAll('_', '-')}.json`;
      const uniq = (f.uniqueUnits ?? []).filter((u) => ruleset.units[u]).sort((a, b) => (FOOT.indexOf(ruleset.units[a].class) + 10) % 10 - (FOOT.indexOf(ruleset.units[b].class) + 10) % 10);
      const sheet = existsSync(join(repo, own)) ? own : uniq.map((u) => sheetFor(u, civ)).find(Boolean) ?? sheetFor('swordsman', civ) ?? sheetFor('warrior', civ);
      const mod = [...stack].reverse().find((m) => JSON.parse(available[m]?.files?.['leaders.json'] ?? '{"entries":[]}').entries?.some?.((e) => e.id === lid)) ?? stack[0];
      if (sheet && !tasks.has(`leader.${lid}`)) tasks.set(`leader.${lid}`, { id: `leader.${lid}`, sheet, colour: f.colours?.primary ?? null, mod });
    }
  }
  for (const [mid, m] of Object.entries(ruleset.minors ?? {})) {
    const envoy = `forge/voxel/sheets/atlas-envoy-${String(m.look ?? '').replaceAll('_', '-')}.json`;
    const sheet = (m.look && existsSync(join(repo, envoy)) ? envoy : null) ?? sheetFor('spearman', mid) ?? sheetFor('warrior', mid);
    const mod = [...stack].reverse().find((x) => JSON.parse(available[x]?.files?.['minors.json'] ?? '{"entries":[]}').entries?.some?.((e) => e.id === mid)) ?? stack[0];
    if (sheet && !tasks.has(`minor.${mid}`)) tasks.set(`minor.${mid}`, { id: `minor.${mid}`, sheet, colour: m.colour ?? null, mod });
  }
}
const list = [...tasks.values()];
await writeFile('/tmp/atlas-portrait-tasks.json', JSON.stringify(list));
execFileSync('python3', [join(repo, 'tools', 'gen', 'leader-portraits.py'), '/tmp/atlas-portrait-tasks.json'], { stdio: 'inherit' });

// Point the skins at the portraits, keeping each file's layout: a mod that already names a
// portrait (a theatre's own LPC leader faces) is repointed; a new one goes in the defining mod.
const byMod = {};
for (const t of list) (byMod[t.mod] ??= []).push(t.id);
const keyRe = (id) => new RegExp(`("${id.replace('.', '\\.')}": \\{\\s*"sheet": ")[^"]*(")`);
for (const mod of Object.keys(available)) {
  const p = join(repo, 'rules', mod, 'skin', 'skin.json');
  if (!existsSync(p)) continue;
  let s = await readFile(p, 'utf8');
  let n = 0;
  for (const t of list) {
    const sheet = `assets/sprites/portraits/${t.id}.json`;
    if (keyRe(t.id).test(s)) { s = s.replace(keyRe(t.id), `$1${sheet}$2`); n += 1; } else if (t.mod === mod) { s = s.replace('"art": {', `"art": {\n      "${t.id}": {\n        "sheet": "${sheet}"\n      },`); n += 1; }
  }
  if (n) { await writeFile(p, s); console.log(`${mod}: ${n} portraits`); }
}
