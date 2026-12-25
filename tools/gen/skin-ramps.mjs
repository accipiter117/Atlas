// Prints the skin ramps (steps 2 to 4 of the Forge's five-step ramp: the only skin steps a rendered sheet uses)
// for every skin colour in the voxel models, as JSON, for tools/gen/skin-masks.py.
import { readFileSync, readdirSync } from 'node:fs';
import { ramp } from '../../forge/core/presets.js';
const dir = new URL('../../forge/voxel/models/', import.meta.url);
const bases = new Set();
for (const f of readdirSync(dir)) for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/"skin": ?"(#[0-9a-fA-F]{6})"/g)) bases.add(m[1].toLowerCase());
const out = {}; for (const b of bases) out[b] = ramp(b).slice(2);
process.stdout.write(JSON.stringify(out));
