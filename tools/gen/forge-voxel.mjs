// Renders every Sprite Forge 3D (voxel) model to a sprite sheet and its index:
//   forge/voxel/sheets/<model>.png and <model>.json
// and, with --shots, the comparison images in docs/shots/forge/voxel/. Units marked hd also get
// sharper sheets for high-density screens in forge/voxel/sheets/hd/ (see writeHd). With --hd [ids],
// only those are made.
// With --only id ..., only those units are drawn and the unit list keeps every other entry.
// Run: node tools/gen/forge-voxel.mjs [--shots] | node tools/gen/forge-voxel.mjs --hd [id ...] | node tools/gen/forge-voxel.mjs --only id ...

import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pngOf } from './png.mjs';
import { prepare, renderUnit, sheetOf, toRGBA, frameOf, teamMask, layersOf } from '../../forge/voxel/core/unit.js';
import { projectFromPack, mergePack } from '../../forge/core/presets.js';
import { composeGrid, colourGrid, framesOf, frameSize } from '../../forge/core/engine.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = async (p) => JSON.parse(await readFile(join(repo, p), 'utf8'));

/** Paint letter rows onto a background colour, scaled up, at (x, y) in art pixels. */
function paint(canvas, rows, palette, x0, y0, S) {
  const { w, data } = canvas;
  const img = toRGBA(rows, palette);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const i = (y * img.w + x) * 4; const a = img.data[i + 3] / 255; if (!a) continue;
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) {
      const o = (((y0 + y) * S + yy) * w + (x0 + x) * S + xx) * 4;
      for (let k = 0; k < 3; k++) data[o + k] = Math.round(img.data[i + k] * a + data[o + k] * (1 - a));
    }
  }
}
const blank = (w, h, S, bg) => { const c = { w: w * S, h: h * S, data: new Uint8ClampedArray(w * S * h * S * 4) }; for (let i = 0; i < c.w * c.h; i++) c.data.set([...bg, 255], i * 4); return c; };

const shots = process.argv.includes('--shots');
const hdOnly = process.argv.includes('--hd');
const hdIds = process.argv.slice(process.argv.indexOf('--hd') + 1).filter((a) => !a.startsWith('--'));
const only = process.argv.includes('--only') ? process.argv.slice(process.argv.indexOf('--only') + 1).filter((a) => !a.startsWith('--')) : null;

/**
 * The high-density sheets of a unit marked hd: the same unit at size hd (twice large), meant to be
 * drawn at half scale, so it shows at the large size with twice the detail on a phone or a retina
 * screen. One sheet per animation (sheets/hd/<unit>/<anim>.png) keeps every image small enough for
 * a phone to decode; sheets/hd/<unit>.json lists them, each animation's entry naming its image.
 */
async function writeHd(model, template, pack, library) {
  const u = prepare({ ...model, size: 'hd' }, template, pack, library);
  await mkdir(join(repo, `forge/voxel/sheets/hd/${model.id}`), { recursive: true });
  const index = { format: 'sprite-forge-voxel-hd/1', unit: model.id, name: model.name, drawScale: 0.5, anims: {} };
  for (const a of Object.keys(u.timelines)) {
    const r = sheetOf(u, renderUnit(u, { anims: [a] }));
    await writeFile(join(repo, `forge/voxel/sheets/hd/${model.id}/${a}.png`), pngOf(toRGBA(r.rows, u.palette)));
    index.directions = r.index.directions;
    index.anims[a] = { ...r.index.anims[a], image: `${model.id}/${a}.png`, size: r.index.size };
  }
  await writeFile(join(repo, `forge/voxel/sheets/hd/${model.id}.json`), `${JSON.stringify(index, null, 2)}\n`);
  console.log(`${model.id}: hd sheets for ${Object.keys(index.anims).length} animations`);
}
await mkdir(join(repo, 'forge/voxel/sheets'), { recursive: true });
const list = [];
for (const file of (await readdir(join(repo, 'forge/voxel/models'))).filter((f) => f.endsWith('.json')).sort((a, b) => (a.slice(0, -5) < b.slice(0, -5) ? -1 : 1))) {
  const model = await json(`forge/voxel/models/${file}`);
  if (only && !only.includes(model.id)) continue;
  if (hdOnly && (!model.hd || (hdIds.length && !hdIds.includes(model.id)))) continue;
  const template = await json(`forge/voxel/templates/${model.template}.json`);
  const pack = await json(`forge/presets/packs/${model.pack}.json`);
  const library = Array.isArray(model.parts) ? null : await json(`forge/voxel/parts/${model.template}.json`);
  if (hdOnly) { await writeHd(model, template, pack, library); continue; }
  if (model.hd) await writeHd(model, template, pack, library);
  const u = prepare(model, template, pack, library);
  const rendered = renderUnit(u);
  const { rows, index } = sheetOf(u, rendered);
  index.image = `${model.id}.png`;
  // A unit split in layers (a tank's turret), if it asks: the base and the layer as sheets of
  // their own, so a game can turn the turret separately.
  const split = model.layers ? layersOf(u) : null;
  if (split) {
    for (const [part, lu] of [['base', split.base], [split.name, split.layer]]) {
      const r = sheetOf(lu, renderUnit(lu)); const id = `${model.id}-${part}`;
      r.index.unit = id; r.index.image = `${id}.png`;
      await writeFile(join(repo, `forge/voxel/sheets/${id}.png`), pngOf(toRGBA(r.rows, u.palette)));
      await writeFile(join(repo, `forge/voxel/sheets/${id}.json`), `${JSON.stringify(r.index, null, 2)}\n`);
    }
    index.split = { name: split.name, base: `${model.id}-base`, layer: `${model.id}-${split.name}`, pivots: split.pivots };
  }
  await writeFile(join(repo, `forge/voxel/sheets/${model.id}.png`), pngOf(toRGBA(rows, u.palette)));
  // Player colours: a mask beside the sheet, grey where the team colour shows.
  if (index.team) { index.team.image = `${model.id}-team.png`; await writeFile(join(repo, `forge/voxel/sheets/${index.team.image}`), pngOf(teamMask(rows, index.team.role))); }
  await writeFile(join(repo, `forge/voxel/sheets/${model.id}.json`), `${JSON.stringify(index, null, 2)}\n`);
  list.push({ id: model.id, name: model.name, template: model.template, pack: model.pack, anims: Object.keys(index.anims), directions: index.directions.length });
  const clipped = Object.values(rendered).flat(2).reduce((t, f) => t + f.clipped, 0);
  console.log(`${model.id}: sheet ${index.size.w} x ${index.size.h}, ${Object.keys(index.anims).join(', ')}, clipped samples ${clipped}`);
  if (!shots) continue;

  // The 8-direction ring (idle first frame, then walk mid-stride), at 1x and 2x, beside the
  // side-view Forge soldier of the same faction, on Over the Top's mud and grass colours.
  await mkdir(join(repo, 'docs/shots/forge/voxel'), { recursive: true });
  const loadPack = async (id) => { const pk = await json(`forge/presets/packs/${id}.json`); return pk.extends ? mergePack(await loadPack(pk.extends), pk) : pk; };
  const merged = await loadPack(model.pack);
  const side = projectFromPack(merged, await json(`forge/presets/templates/${merged.template}.json`));
  const sideId = side.units.rifleman ? 'rifleman' : Object.keys(side.units)[0];
  const sideSize = frameSize(side, sideId);
  // The side-view frame in colours, turned into letter rows with a palette of its own.
  const sideColours = colourGrid(side, composeGrid(side, sideId, framesOf(side, sideId, 'idle')[0]).grid, false);
  const sidePal = {}; const byColour = {};
  const sideRows = sideColours.map((r) => r.map((col) => {
    if (!col) return '.';
    if (!byColour[col]) { byColour[col] = String.fromCharCode(0x100 + Object.keys(sidePal).length); sidePal[byColour[col]] = col; }
    return byColour[col];
  }).join(''));
  const { w, h } = u.frame;
  for (const S of [1, 2]) {
    for (const [bgName, bg] of [['mud', [150, 132, 104]], ['grass', [168, 176, 120]]]) {
      const W = w * 8 + sideSize.cw + 6; const H = h * 2;
      const c = blank(W, H, S, bg);
      for (let d = 0; d < 8; d++) { paint(c, rendered.idle[d][0].rows, u.palette, d * w, 0, S); paint(c, rendered.walk[d][2].rows, u.palette, d * w, h, S); }
      // the side-view soldier, feet on the same line as the first row
      paint(c, sideRows, sidePal, w * 8 + 4, u.frame.oy + 2 - side.grid.oy - side.grid.h, S);
      await writeFile(join(repo, `docs/shots/forge/voxel/ring-${model.id}-${bgName}-${S}x.png`), pngOf(c));
    }
  }
  // Every animation facing south-east, one row each, at 3x on mud.
  const anims = Object.keys(rendered);
  const cellW = Math.max(...anims.map((a) => frameOf(u, a).w)); const cellH = Math.max(...anims.map((a) => frameOf(u, a).h));
  const cols = Math.max(...anims.map((a) => rendered[a][1].length));
  const strip = blank(cellW * cols, cellH * anims.length, 3, [150, 132, 104]);
  anims.forEach((a, r) => { const f = frameOf(u, a); rendered[a][1].forEach((fr, i) => paint(strip, fr.rows, u.palette, i * cellW + Math.round((cellW - f.w) / 2), r * cellH + (cellH - 8 - f.oy), 3)); });
  await writeFile(join(repo, `docs/shots/forge/voxel/anims-${model.id}-se-3x.png`), pngOf(strip));
}
// The list of units, for the gallery and the preview.
if (!hdOnly) {
  // With --only, the other units keep their entries, in id order.
  const old = only ? (await json('forge/voxel/sheets/index.json')).units.filter((x) => !only.includes(x.id)) : [];
  const units = [...old, ...list].sort((a, b) => (a.id < b.id ? -1 : 1));
  await writeFile(join(repo, 'forge/voxel/sheets/index.json'), `${JSON.stringify({ format: 'sprite-forge-voxel-list/1', units }, null, 2)}\n`);
}
