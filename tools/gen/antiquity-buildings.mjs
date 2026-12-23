// The buildings of A Not So Fragile Antiquity beside the round house (which ancient-units.mjs makes), for Sprite Forge 3D.
//
//   node tools/gen/antiquity-buildings.mjs                                  writes the models
//   node tools/gen/forge-voxel.mjs --only antiquity-<id>                    renders one
//   python3 tools/gen/antiquity-pack.py                                     packs them into the game
//
// What stood in a Gallic or an Italian town around 225 BC: long timber halls and raised granaries under thatch on one
// side, tiled houses round a yard and a deep-porched temple on a podium on the other. Every one faces +x, is the same
// left and right (so three facings can be mirrored), and has whole, burning, falling and burnt frames like the round house.
// Original designs, MIT.

import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const r3 = (v) => Math.round(v * 1000) / 1000 || 0;
const B = (x0, y0, z0, x1, y1, z1, c, r = 0.2) => ({ rbox: [x0, y0, z0, x1, y1, z1].map(r3), r, c });
const R = (x0, y0, z0, x1, y1, z1, r, c) => ({ rod: [x0, y0, z0, x1, y1, z1].map(r3), r, c });
const E = (cx, cy, cz, rx, ry, rz, c) => ({ ell: [cx, cy, cz, rx, ry, rz], c });
const part = (name, text, pieces) => ({ name, text, pieces: Object.entries(pieces).map(([bone, shapes]) => ({ bone, shapes })) });

// A pitched roof laid in courses. along: the axis its ridge runs on ('x' or 'y'); hip: how far the ends lean in.
function pitched(hx, hy, z0, h, along, { a = '7', b = '8', edge = '6', ridge = '6', hip = 0, step = 1.5 } = {}) {
  const out = []; const n = Math.round(h / step);
  for (let i = 0; i < n; i++) { const t = i / n; const u = 1 - t; const x = along === 'x' ? hx - hip * t : hx * u + 0.6; const y = along === 'y' ? hy - hip * t : hy * u + 0.6; const z = z0 + h * t;
    out.push(B(-x, -y, z, x, y, z + h / n + 0.4, i % 2 ? a : b)); out.push(B(-x - 0.3, -y - 0.3, z, x + 0.3, y + 0.3, z + 0.45, edge)); }
  const rx = along === 'x' ? hx - hip : 0; const ry = along === 'y' ? hy - hip : 0; out.push(R(-rx, -ry, z0 + h, rx, ry, z0 + h, 0.8, ridge));
  return out;
}
// ribs down the slopes, as rows of round tiles make them
const tiles = (hx, hy, z0, h) => Array.from({ length: Math.floor(hy * 2 / 3) + 1 }, (_, i) => -hy + 1 + i * 3).flatMap((y) => [R(hx, y, z0 + 0.8, 1, y, z0 + h, 0.34, '9'), R(-hx, y, z0 + 0.8, -1, y, z0 + h, 0.34, '6')]);
const straws = (hx, hy, z0, h) => Array.from({ length: 26 }, (_, i) => { const x = -hx + 1 + (i * 7.3) % (hx * 2 - 2); const s = i % 2 ? 1 : -1; const t = (i % 5) / 6; return R(x, s * (hy * (1 - t) + 0.5), z0 + h * t + 0.6, x, s * (hy * (1 - t - 0.2) + 0.5), z0 + h * (t + 0.2) + 0.6, 0.26, i % 3 ? '6' : '9'); });
const posts = (hx, hy, z, c, gap) => { const out = []; for (let x = -hx; x <= hx + 0.01; x += (hx * 2) / Math.round(hx * 2 / gap)) out.push(R(x, -hy, 0, x, -hy, z, 0.55, c), R(x, hy, 0, x, hy, z, 0.55, c)); return out; };
const ash = (hx, hy) => part('Burnt timbers', 'Ash, fallen walls and charred beams.', { rubble: [E(0, 0, -8, hx, hy, 4, '~'), E(-hx * 0.4, hy * 0.3, -6.6, hx * 0.45, hy * 0.5, 2.6, '$'), E(hx * 0.4, -hy * 0.3, -7, hx * 0.4, hy * 0.45, 2.4, 'a'),
  ...[0.3, 1.5, 2.8, 4.1, 5.2].map((a) => R(Math.cos(a) * hx * 0.85, Math.sin(a) * hy * 0.85, -6, Math.cos(a + 2.4) * hx * 0.35, Math.sin(a + 2.4) * hy * 0.35, -2, 0.75, a > 3 ? 'a' : '~')),
  ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, y]) => R(x * hx * 0.9, y * hy * 0.9, -8, x * hx * 0.9, y * hy * 0.9, -3, 0.8, '~'))] });

const THATCH = { clothA: '#98783e', clothB: '#b49b78', leather: '#5c4530', accent: '#7a5a34', coat: '#9a917e' };
const TILE = { clothA: '#a2502e', clothB: '#cdb995', leather: '#5c4530', accent: '#8a3226', coat: '#a89f8b' };
const LIST = [
  ['long-hall', 'Gallic long hall', 'The hall of a chief or a big household: a long timber house of posts and daub under one deep thatch, with a doorway in the end and carved posts beside it.', THATCH, [34, 15],
    { walls: [B(-24, -9, 0, 24, 9, 9, '%'), B(-24.2, -9.2, 0, 24.2, 9.2, 1.2, '$'), ...posts(24, 9.1, 9, 'b', 6), R(24.2, -9, 0, 24.2, -9, 9, 0.7, 'b'), R(24.2, 9, 0, 24.2, 9, 9, 0.7, 'b'), B(23.8, -2.6, 0, 24.8, 2.6, 7.6, '~'), R(25, -3.2, 0, 25, -3.2, 12, 0.8, 'f'), R(25, 3.2, 0, 25, 3.2, 12, 0.8, 'f'), R(25, -3.6, 8, 25, 3.6, 8, 0.7, 'c')],
      roof: [...pitched(27.5, 12.6, 8.4, 16, 'x', { hip: 6 }), ...straws(25, 12.6, 8.4, 16), R(27, -13, 8, 21.6, 1.4, 26, 0.6, 'c'), R(27, 13, 8, 21.6, -1.4, 26, 0.6, 'c')] }, 28],
  ['granary', 'Raised granary', 'A small plank store standing on posts to keep damp and rats from the grain, under a thatch cap.', THATCH, [10, 10],
    { walls: [...[[-5, -5], [5, -5], [-5, 5], [5, 5]].map(([x, y]) => R(x, y, 0, x, y, 6, 0.9, 'b')), B(-6.6, -6.6, 5, 6.6, 6.6, 6.4, 'c'), B(-6, -6, 6.4, 6, 6, 13, 'd'), ...[8, 9.8, 11.6].map((z) => B(-6.2, -6.2, z, 6.2, 6.2, z + 0.5, 'b')), B(5.8, -1.8, 6.4, 6.6, 1.8, 11.6, '~'), R(6.4, 0, 6, 10.4, 0, 0, 0.5, 'b')],
      roof: Array.from({ length: 8 }, (_, i) => { const s = 8.4 * (1 - i / 8) + 0.6; return [B(-s, -s, 12.6 + i * 1.4, s, s, 14.4 + i * 1.4, i % 2 ? '7' : '8'), B(-s - 0.25, -s - 0.25, 12.6 + i * 1.4, s + 0.25, s + 0.25, 13 + i * 1.4, '6')]; }).flat().concat(E(0, 0, 24, 1.2, 1.2, 1.4, '6')) }, 25],
  ['domus', 'Italian town house', 'A town house of mud brick and limewash on a stone footing, painted red along the street, with a wide doorway, small high windows and a tiled roof.', TILE, [14, 17],
    { walls: [B(-11, -15, 0, 11, 15, 13, '%'), B(-11.2, -15.2, 0, 11.2, 15.2, 1.4, 'k'), B(10.8, -15.1, 1.4, 11.3, 15.1, 4.6, 'f'), B(10.9, -2.6, 0, 11.6, 2.6, 8.4, '~'), B(11, -3.4, 0, 12, -2.6, 9, 'c'), B(11, 2.6, 0, 12, 3.4, 9, 'c'), B(11, -3.8, 8.6, 12.2, 3.8, 9.6, 'c'),
      ...[-10, 10].flatMap((y) => [B(10.9, y - 1, 8, 11.4, y + 1, 10.4, '~'), B(10.9, y - 1.4, 7.4, 11.6, y + 1.4, 8, 'c')]), ...[-5, 5].flatMap((x) => [B(x - 1, -15.4, 7.6, x + 1, -15, 10, '~'), B(x - 1, 15, 7.6, x + 1, 15.4, 10, '~')])],
      roof: [...pitched(13.4, 17, 12.6, 8.4, 'y', { step: 1.2 }), ...tiles(13.6, 16, 12.8, 8.4)] }, 23],
  ['temple', 'Italian temple', 'A temple in the Italian manner: a high stone podium with steps only at the front, a deep porch of painted wooden columns, and a low wide tiled roof with terracotta figures.', TILE, [22, 17],
    { walls: [B(-20, -14.5, 0, 18, 14.5, 5, 'l'), B(-20.4, -14.9, 0, 18.4, 14.9, 1, 'k'), B(-20.4, -14.9, 4.4, 18.4, 14.9, 5.2, 'm'), ...[0, 1, 2, 3].map((i) => B(18, -6, 0, 24 - i * 1.5, 6, 1.2 * (i + 1), i % 2 ? 'l' : 'm')),
      B(-19, -13, 5, 1, 13, 19, '%'), B(-19.2, -13.2, 5, 1.2, 13.2, 7.4, 'f'), B(0.8, -2.8, 5, 1.6, 2.8, 14, '~'), B(1, -3.6, 5, 1.8, -2.8, 14.6, 'g'), B(1, 2.8, 5, 1.8, 3.6, 14.6, 'g'), B(1, -3.8, 14, 1.9, 3.8, 15, 'g'),
      ...[8.5, 16].flatMap((x) => [-12, -4.4, 4.4, 12].flatMap((y) => [R(x, y, 5, x, y, 18.4, 1.15, 'f'), B(x - 1.6, y - 1.6, 5, x + 1.6, y + 1.6, 5.9, 'm'), B(x - 1.6, y - 1.6, 17.6, x + 1.6, y + 1.6, 18.6, 'h')]))],
      roof: [B(-20.5, -15.5, 18.4, 19, 15.5, 20, 'c'), B(18.8, -15.4, 18.6, 19.5, 15.4, 19.9, 'g'), ...pitched(20.4, 17, 19.8, 8, 'x', { step: 1.15 }), ...Array.from({ length: 7 }, (_, i) => B(19.6, -15.4 * (1 - i / 7), 20 + i * 1.05, 20.9, 15.4 * (1 - i / 7), 21.1 + i * 1.05, '&')),
        ...Array.from({ length: 13 }, (_, i) => -18 + i * 3).flatMap((x) => [R(x, 17, 20.4, x, 1, 27.6, 0.34, '9'), R(x, -17, 20.4, x, -1, 27.6, 0.34, '9')]), E(20, 0, 24, 1, 2, 1.6, 'h'), R(19.6, 0, 27.6, 19.6, 0, 31, 0.9, 'h'), R(19.6, 0, 31, 21, 0, 32, 0.7, 'i'), R(19.4, 16.4, 20.6, 19.4, 16.8, 23.6, 0.8, 'h'), R(19.4, -16.4, 20.6, 19.4, -16.8, 23.6, 0.8, 'h')] }, 33],
  ['watchtower', 'Watchtower', 'A lookout on four tall posts, braced crosswise, with a planked platform, a breastwork and a small thatched cap. A ladder goes up the front.', THATCH, [9, 9],
    { walls: [...[[-7, -7], [7, -7], [-7, 7], [7, 7]].map(([x, y]) => R(x, y, 0, x * 0.86, y * 0.86, 40, 1, 'b')), ...[[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([a, b]) => [[2, 15], [15, 27]].flatMap(([z0, z1]) => [[1, -1], [-1, 1]].map(([u, v]) => R(a ? a * 6.6 : u * 6.4, b ? b * 6.6 : u * 6.4, z0, a ? a * 6.4 : v * 6.2, b ? b * 6.4 : v * 6.2, z1, 0.5, 'c')))),
      B(-8.4, -8.4, 27, 8.4, 8.4, 28.6, 'd'), ...[-1, 1].flatMap((k) => [B(k * 8 - 0.5, -8.4, 28.6, k * 8 + 0.5, 8.4, 33, 'c'), B(-8.4, k * 8 - 0.5, 28.6, 8.4, k * 8 + 0.5, 33, 'c')]), ...[-2, 2].map((y) => R(11, y, 0, 8.6, y, 28, 0.45, 'd')), ...Array.from({ length: 9 }, (_, i) => R(11 - i * 0.27, -2, 2 + i * 3, 11 - i * 0.27, 2, 2 + i * 3, 0.35, 'd'))],
      roof: Array.from({ length: 7 }, (_, i) => { const s = 10 * (1 - i / 7) + 0.6; return [B(-s, -s, 39 + i * 1.5, s, s, 41 + i * 1.5, i % 2 ? '7' : '8'), B(-s - 0.25, -s - 0.25, 39 + i * 1.5, s + 0.25, s + 0.25, 39.5 + i * 1.5, '6')]; }).flat() }, 50],
  ['windmill', 'Tower windmill', 'A whitewashed brick tower mill with a boarded cap, a door and two small windows. The game draws its sails, so they can turn.', TILE, [13, 13],
    { walls: [...Array.from({ length: 16 }, (_, i) => { const s = 12 - i * 0.24; return [B(-s * 0.72, -s, i * 2.4, s * 0.72, s, i * 2.4 + 2.5, i ? '%' : 'k', 0.5), B(-s, -s * 0.72, i * 2.4, s, s * 0.72, i * 2.4 + 2.5, i ? '%' : 'k', 0.5), B(-s * 0.88, -s * 0.88, i * 2.4, s * 0.88, s * 0.88, i * 2.4 + 2.5, i ? '%' : 'k', 0.5)]; }).flat(),
      B(11, -2.4, 0, 12.4, 2.4, 8.4, '~'), B(11.2, -3.2, 8.2, 12.6, 3.2, 9.2, 'c'), B(9.6, -1.4, 18, 11, 1.4, 21.4, '~'), B(9.6, -1.9, 17.2, 11.2, 1.9, 18, 'c'), B(8.6, -1.2, 29, 10, 1.2, 32, '~')],
      roof: [...Array.from({ length: 8 }, (_, i) => { const s = 9.8 * Math.sqrt(1 - (i / 8) ** 2) + 0.4; return B(-s - 0.6, -s * 0.86, 38 + i * 1.3, s + 0.6, s * 0.86, 39.6 + i * 1.3, i % 2 ? 'b' : 'c', 0.6); }), R(8, 0, 43, 13, 0, 43.6, 1, 'b')] }, 49],
  ['barn', 'Brabant barn', 'A long brick barn with a tiled roof, tall cart doors in the end and slits along the walls to air the hay.', TILE, [26, 14],
    { walls: [B(-22, -11, 0, 22, 11, 14, '7'), B(-22.2, -11.2, 0, 22.2, 11.2, 1.6, 'k'), B(21.8, -4.4, 0, 22.8, 4.4, 12, 'b'), B(22.4, -0.3, 0, 23, 0.3, 12, '~'), R(22.8, -4.2, 1, 22.8, -0.4, 11, 0.35, 'd'), R(22.8, 4.2, 1, 22.8, 0.4, 11, 0.35, 'd'), B(21.8, -5.2, 11.8, 23, 5.2, 12.8, '%'),
      ...[-16, -9, -2, 5, 12].flatMap((x) => [-1, 1].map((k) => B(x - 0.5, k * 11.1 - 0.3, 5, x + 0.5, k * 11.1 + 0.3, 10, '~'))), ...Array.from({ length: 8 }, (_, i) => B(-22, -11 * (1 - i / 8), 14 + i * 1.5, 22, 11 * (1 - i / 8), 15.6 + i * 1.5, '7')), B(21.9, -1.2, 17, 22.5, 1.2, 20, '~')],
      roof: [...pitched(24, 13.4, 13.6, 13.4, 'x'), ...Array.from({ length: 15 }, (_, i) => -22 + i * 3.1).flatMap((x) => [R(x, 13.2, 14, x, 1, 26.8, 0.34, '9'), R(x, -13.2, 14, x, -1, 26.8, 0.34, '9')])] }, 29],
];
// the windmill and the barn are for Over the Top: 1815, which shares the building body
const idOf = (id) => `${id === 'windmill' || id === 'barn' ? 'napoleonic' : 'antiquity'}-${id}`;
for (const [id, name, text, colours, [hx, hy], p, top] of LIST) {
  const o = { format: 'sprite-forge-voxel/2', licence: 'Original art by the owner of Atlas, MIT', credits: 'Drawn for the Sprite Forge (accipiter117/Atlas), 3D voxel mode; original designs after excavated plans',
    id: idOf(id), name, template: 'building', pack: 'ww1-france', text, parts: { walls: id, roof: id, rubble: 'ash' }, mirror: true,
    frame: { w: 112, h: top > 40 ? 124 : 100, ox: 56, oy: top > 40 ? 92 : 68 }, anchors: { muzzle: { bone: 'base', at: [0, 0, top], dir: [0, 0, 1] } }, shadow: { rx: Math.round(hx * 1.05 + 3), ry: Math.round(hy * 0.6 + 3) },
    ownParts: { walls: { [id]: part(`${name}, walls`, text, { base: p.walls }) }, roof: { [id]: part(`${name}, roof`, text, { roof: p.roof }) }, rubble: { ash: ash(hx * 0.8, hy * 0.8) } },
    colours, style: { detail: 2, smooth: true, ao: true, edges: 'self', cast: true, exact: true } };
  await writeFile(join(repo, `forge/voxel/models/${idOf(id)}.json`), `${JSON.stringify(o)}\n`);
}
console.log(`${LIST.length} buildings written`);
