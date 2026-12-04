// Builds the Northern Realms faction packs for the Witcher adaptation of Root: the Novigrad
// Guilds, the Church of the Eternal Fire, Mahakam, Skellige and the Wild Hunt. Each pack
// extends the medieval parts library (forge/presets/packs/medieval.json) with parts of its own,
// and every unit has its own timelines, so idle habits, flickering flames and frost can differ.
// All art is original: faction colours for a Witcher fan setting, no likenesses of characters,
// armour or emblems from the books, games or show.
// Run: node tools/gen/forge-northern.mjs [faction ...]   (no arguments: all five)

import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setRoles } from '../../forge/core/presets.js';
import { stringifyProject } from '../../forge/core/project.js';
import { repo, medieval, palettes, TEMPLATES, clone } from './northern/kit.mjs';

export const FACTIONS = ['guilds', 'church', 'mahakam', 'skellige', 'hunt'];
const want = process.argv.slice(2).length ? process.argv.slice(2) : FACTIONS;

const index = JSON.parse(await readFile(join(repo, 'forge/presets/index.json'), 'utf8'));
for (const id of want) {
  const f = (await import(`./northern/${id}.mjs`)).default;
  const p = { palette: { ...medieval.palette, ...(f.extra || {}) }, roles: clone(medieval.roles) };
  setRoles(p, palettes.roles, f.roles);
  Object.assign(p.palette, f.extra || {}); // faction letters win over any ramp letter
  const pack = {
    format: 'sprite-forge-pack/1', id: `witcher-${id}`, title: f.title, template: 'human-infantry', extends: 'medieval', text: f.text,
    licence: 'Original art by the owner of Atlas, MIT',
    credits: 'Drawn for the Sprite Forge (accipiter117/Atlas); faction colours for a Witcher fan setting, original designs',
    palette: p.palette, roles: p.roles,
    flat: `${medieval.flat}${f.flat || ''}`, keep: `${medieval.keep}${f.keep || ''}`,
    speeds: { idle: 150, walk: 110, attack: 95, hurt: 120, ...(f.death ? { death: 130 } : {}) },
    timelines: { ...clone(TEMPLATES['human-infantry'].timelines), ...f.timelines },
    parts: f.parts, units: f.units,
  };
  await writeFile(join(repo, `forge/presets/packs/${pack.id}.json`), `${stringifyProject(pack)}\n`);
  const entry = { id: pack.id, title: f.title, file: `packs/${pack.id}.json`, template: 'human-infantry', build: true, text: f.text, licence: pack.licence };
  const i = index.packs.findIndex((x) => x.id === pack.id);
  if (i >= 0) index.packs[i] = entry; else index.packs.push(entry);
  console.log(`${pack.id}: ${Object.keys(f.parts).length} parts, ${Object.keys(f.units).length} units`);
}
await writeFile(join(repo, 'forge/presets/index.json'), `${JSON.stringify(index, null, 2)}\n`);
