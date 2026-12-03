// Builds forge/presets/packs/witcher-monsters.json: five monsters for a Witcher-themed set,
// each on its own body size (small beast, human infantry, heavy), with idle, walk, attack,
// hurt and a death that ends on a corpse. All art is original, drawn here from folklore
// ideas of these creatures; nothing is copied from any book, game or artwork.
// Run: node tools/gen/forge-monsters.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringifyProject } from '../../forge/core/project.js';
import { projectFromPack } from '../../forge/core/presets.js';
import { composeGrid, framesOf } from '../../forge/core/engine.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// ---------- Palette: murky and desaturated, one bright accent per monster ----------
const palette = {
  K: '#241c18', s: 'rgba(20,14,8,0.30)', w: 'rgba(255,255,255,0.6)', q: 'rgba(255,244,200,0.9)', y: '#ffe680', W: '#f2efe6',
  T: '#e6dfc8', c: '#cbc2aa', m: '#3a2220', // teeth, claws, mouth
  // Nekker: muddy brown-grey, pale belly
  A: '#6b6050', a: '#4b4236', B: '#857a65', p: '#a99c80',
  // Ghoul: grey-green, bone
  G: '#74806a', g: '#535d4b', H: '#929c84', R: '#b3b199', u: '#d9d24c',
  // Drowner: blue-green, fins, weed, drips
  D: '#4b7470', d: '#34524f', F: '#6a948b', P: '#8fad9e', f: '#3a566a', Z: '#566333', z: '#3c4622', O: '#d4e2dc', X: '#6fc2f0', x: '#c4ecff',
  // Water hag: mud and moss, matted hair, the mud glob
  M: '#6b5a40', n: '#4a3e2c', V: '#5e6c3a', v: '#434e2a', L: '#3c3a2e', l: '#5a5844', r: '#4e4535', U: '#d8cf98', J: '#5f4327', j: '#3d2b19', Q: '#c09454',
  // Fleder: grey-violet, membrane wings, glowing red eyes
  N: '#6a6175', i: '#494155', I: '#877d93', h: '#53455d', k: '#875a6b', e: '#ff3b30', Y: '#e8433a', t: '#ffb4a4',
};
const FLAT = 'KsWwyqTuOXxQeYt';
const KEEP = 'swqXxQeYtuO';

/** Rows placed at body-space x, y on a grid w wide (x may be negative: the layer carries it). */
function at(w, x, y, rows) {
  if (x < 0) return { x, y, rows: rows.map((r) => r) };
  return { y, rows: rows.map((r) => (('.'.repeat(x) + r) + '.'.repeat(w)).slice(0, Math.max(w, x + r.length))) };
}
/** Points along an arc (for a claw's swoosh), as fx pixels. */
function arc(cx, cy, r, from, to, ch = 'w') {
  const out = []; const seen = new Set();
  for (let d = Math.min(from, to); d <= Math.max(from, to); d += 8) {
    const a = (d * Math.PI) / 180; const x = Math.round(cx + Math.cos(a) * r); const y = Math.round(cy + Math.sin(a) * r);
    if (!seen.has(`${x},${y}`)) { seen.add(`${x},${y}`); out.push([x, y, ch]); }
  }
  return out;
}
const burst = (x, y, a, b) => [[x, y, a], [x + 1, y, b], [x - 1, y, b], [x, y + 1, b], [x, y - 1, b], [x + 2, y - 1, a], [x - 2, y + 1, a], [x + 1, y + 2, a], [x - 1, y - 2, a]];

const units = {}; const parts = {}; const timelines = {};
/** One monster: its layers (as parts), alternative drawings, grid and animations. */
function monster(id, name, grid, layers, settings, anims) {
  const ids = [];
  for (const [slot, layerName, L] of layers) { const pid = `${id}-${layerName}`; parts[pid] = { name: `${name}: ${layerName}`, slot, layers: { [layerName]: L } }; ids.push(pid); }
  for (const [anim, frames] of Object.entries(anims)) timelines[`${id}-${anim}`] = { name: `${name}: ${anim}`, kind: anim, frames };
  units[id] = { name, parts: ids, settings: { grid, lid: settings.lid || 'K', eye: settings.eye, ear: { maxRow: -1, minX: 99 }, alt: settings.alt || {}, anims: Object.fromEntries(Object.keys(anims).map((a) => [a, `${id}-${a}`])) } };
}
const S = (o = {}) => ({ legs: 'stand', ...o });
const hurt = (extra = {}) => [S({ flash: true, body: [-1, 0], ...extra }), S({ body: [-2, 0], ...extra }), S({ flash: true, body: [-1, 0], ...extra }), S({})];

// ======================================================================================
// 1. Nekker: small, wide and hunched; long arms with big claws, a wide toothy mouth.
// Small beast grid 20 x 24 (margins as the template).
// ======================================================================================
{
  const W = 20; const grid = { w: 20, h: 24, ox: 5, oy: 10, right: 20, bottom: 0, px: 8 };
  const body = at(W, 1, 9, [
    '........KKKKKK....',
    '.....KKKABBAAAK...',
    '...KKAAAAABBAAAK..',
    '..KAAAAAAAAAAEAAK.',
    '.KAaAAAAAAAAAAAAAK',
    'KAaAAAAAAAKmmmmmmK',
    'KaaAAAAAAKTmTmTmTK',
    'KaaAAAAAApKKKKKKK.',
    '.KaaAAAApppK......',
    '.KaaaAppppK.......',
    '..KKKKKKKK........',
  ]);
  const look = at(W, 1, 8, [
    '........KKKKKK....',
    '.....KKKABBAAAK...',
    '...KKAAAAABBAAAK..',
    '..KAAAAAAAAAAAEAK.',
    '.KAaAAAAAAAAAAAAAK',
    'KAaAAAAAAAAAAAAAAK',
    'KaaAAAAAAKmmmmmmmK',
    'KaaAAAAAAKTmTmTmTK',
    'KaaAAAAAApKKKKKKK.',
    '.KaaAAAApppK......',
    '.KaaaAppppK.......',
    '..KKKKKKKK........',
  ]);
  const arm = at(W, 13, 15, ['KAK....', 'KAaK...', '.KAaK..', '.KAaK..', '.KAAK..', 'KcKcKcK', '.K.K.K.']);
  const armUp = at(W, 13, 7, ['KcK.K..', 'KcKcK..', '.KAAK..', '.KAaK..', '.KAaK..', 'KAaK...', 'KAK....', 'KAK....']);
  const armSwipe = at(W, 14, 13, ['KAK....', '.KAaK..', '..KAaKK', '...KAcK', '...KccK', '....KK.']);
  const back = at(W, 1, 15, ['.KaK', 'KaaK', 'KaK.', 'KaK.', 'KaK.', 'cKcK']);
  const backUp = at(W, 3, 8, ['KcKc', 'KaK.', 'KaK.', 'KaaK', '.KaK', '.KaK', '..KK']);
  const legs = {
    stand: at(W, 4, 19, ['..KaK.KAK..', '..KaK.KAAK.', '.KaK..KAAK.', 'KcKc..KcKcK']),
    a: at(W, 4, 19, ['..KaK.KAK..', '.KaK...KAK.', 'KaK.....KAK', 'cKc.....KcKc']),
    b: at(W, 4, 19, ['..KAK.KaK..', '.KAK...KaK.', 'KAK.....KaK', 'cKc.....KcKc']),
    crouch: at(W, 4, 20, ['..KaKKAAK..', '.KaaKKAAK..', 'KcKc.KcKcK.']),
  };
  const shadow = at(W, 2, 23, ['ssssssssssssssss']);
  const idle = [];
  for (let i = 0; i < 16; i++) {
    const twitch = i === 3 || i === 4 || i === 10 || i === 11;
    idle.push(S({ bob: i % 8 < 4 ? 0 : 1, alt: twitch ? { body: 'look' } : undefined, blink: i === 14, weapon: [0, i % 8 < 4 ? 0 : 1] }));
  }
  monster('nekker', 'Nekker', grid, [['shadow', 'shadow', shadow], ['back', 'back', back], ['legs', 'legs', legs], ['torso', 'body', body], ['weapon', 'weapon', arm]],
    { eye: 'K', lid: 'a', alt: { body: { look }, weapon: { up: armUp, swipe: armSwipe }, back: { up: backUp } } },
    {
      idle,
      walk: [S({ legs: 'a', weapon: [1, 0], bob: 1 }), S({ bob: 0, weapon: [0, -1] }), S({ legs: 'b', weapon: [-1, 0], bob: 1 }), S({ bob: 0, weapon: [0, -1] })],
      attack: [
        S({ legs: 'crouch', bob: 2 }),
        S({ legs: 'crouch', bob: -2, body: [1, 0], alt: { weapon: 'up' } }),
        S({ legs: 'crouch', bob: -3, body: [2, 0], alt: { weapon: 'up', back: 'up' } }),
        S({ legs: 'a', body: [3, 0], alt: { weapon: 'swipe' }, fx: arc(15, 15, 6, -80, 40) }),
        S({ legs: 'a', body: [3, 0], alt: { weapon: 'up', back: 'up' } }),
        S({ legs: 'a', body: [4, 0], alt: { weapon: 'swipe' }, fx: [...arc(16, 15, 6, -80, 40), ...burst(24, 18, 'y', 'q')] }),
        S({ legs: 'crouch', bob: 1, body: [2, 0] }),
        S({ body: [1, 0] }),
      ],
      hurt: hurt(),
    });
}

// ======================================================================================
// 2. Ghoul: thin, gaunt and hunched (about 26 tall), bony back, long claws, a hanging jaw.
// Human infantry grid 24 x 32.
// ======================================================================================
{
  const W = 24; const grid = { w: 24, h: 32, ox: 6, oy: 12, right: 22, bottom: 0, px: 8 };
  const bodyRows = [
    '.....KKKK..........',
    '...KKRGRGKK........',
    '..KGGRGRGGGKK......',
    '.KGGGGGGGGGGGKKK...',
    '.KgGGGGGGGGGHGGGKK.',
    'KgGGGGGGGGGGGHHGGGK',
    'KgGGGGGGGGGGGGGEGGK',
    'KggGGGGGGGGGKGGGGGGK',
    '.KgGGGGGGGGKmmmGGGK.',
    '.KgGGGGGGGKmmTmmmK..',
    '..KgGGGGGKmmmmmK....',
    '..KgGGGGGKKTKTK.....',
    '...KgGGGK.KKKK......',
    '...KgGRGK...........',
    '...KgRGRK...........',
    '...KgGRGK...........',
    '...KggGGK...........',
    '...KKggGK...........',
    '....KKKK............',
  ];
  const body = at(W, 4, 6, bodyRows);
  const sniff = at(W, 4, 5, bodyRows.map((r, k) => (k === 8 ? '.KgGGGGGGGGKKKKGGGK.' : k === 9 ? '.KgGGGGGGGKmTmTmmK..' : r)));
  const arm = at(W, 15, 13, ['KGK....', 'KGHK...', '.KGK...', '.KGK...', '.KGHK..', '..KGK..', '..KGK..', '..KGK..', '..KGHK.', '...KGK.', '...KGK.', '...KGK.', '..KcKcK', '..cKcK.']);
  const armUp = at(W, 15, 2, ['..KcKcK', '..KcKcK', '...KGK.', '...KGK.', '..KGHK.', '..KGK..', '.KGK...', '.KGK...', 'KGK....', 'KGK....', 'KGK....']);
  const armRake = at(W, 16, 12, ['KGK......', '.KGHK....', '..KGGK...', '...KGGK..', '....KGGK.', '.....KGcK', '.....KccK', '......KK.']);
  const back = at(W, 11, 13, ['KgK.', 'KgK.', 'KgK.', '.KgK', '.KgK', '.KgK', '.KgK', '.KgK', '.KgK', 'KcKc']);
  const backUp = at(W, 12, 3, ['KcKc', '.KgK', '.KgK', '.KgK', 'KgK.', 'KgK.', 'KgK.', 'KgK.', 'KgK.', 'KgK.']);
  const legs = {
    stand: at(W, 6, 24, ['.KgK.KGK.', '.KgK.KGK.', 'KgK..KGK.', 'KgK...KGK', 'KgK...KGK', 'KgK..KGGK', 'KccK.KcccK']),
    a: at(W, 5, 24, ['..KgK.KGK..', '.KgK...KGK.', 'KgK.....KGK', 'KgK.....KGK', 'KgK.....KGK', 'KgK....KGGK', 'KccK...KcccK']),
    b: at(W, 5, 24, ['..KGK.KgK..', '.KGK...KgK.', 'KGK.....KgK', 'KGK.....KgK', 'KGK.....KgK', 'KGK....KggK', 'KccK...KcccK']),
  };
  const shadow = at(W, 3, 31, ['ssssssssssssssssss']);
  const idle = [];
  for (let i = 0; i < 16; i++) {
    const sway = [0, 0, 1, 1, 1, 0, 0, -1, -1, -1, 0, 0, 1, 1, 0, 0][i];
    idle.push(S({ body: [sway, 0], bob: i % 8 < 4 ? 0 : 1, alt: (i >= 5 && i <= 7) || i === 12 ? { body: 'sniff' } : undefined, blink: i === 9 }));
  }
  monster('ghoul', 'Ghoul', grid, [['shadow', 'shadow', shadow], ['back', 'back', back], ['legs', 'legs', legs], ['torso', 'body', body], ['weapon', 'weapon', arm]],
    { eye: 'u', lid: 'g', alt: { body: { sniff }, weapon: { up: armUp, rake: armRake }, back: { up: backUp } } },
    {
      idle,
      walk: [S({ legs: 'a', bob: 1, weapon: [1, 1] }), S({ bob: 0, weapon: [0, 0] }), S({ legs: 'b', bob: 1, weapon: [-1, 1] }), S({ bob: 0 })],
      attack: [
        S({ body: [-1, 0], bob: 1 }),
        S({ body: [-2, 0], alt: { weapon: 'up', back: 'up' } }),
        S({ body: [-2, 0], alt: { weapon: 'up', back: 'up' } }),
        S({ legs: 'a', body: [2, 0], alt: { weapon: 'up', back: 'up' } }),
        S({ legs: 'a', body: [4, 0], alt: { weapon: 'rake' }, fx: arc(18, 16, 9, -70, 50) }),
        S({ legs: 'a', body: [4, 1], alt: { weapon: 'rake' }, fx: [...arc(19, 17, 9, -30, 60), ...burst(29, 21, 'y', 'q')] }),
        S({ legs: 'a', body: [2, 0] }),
        S({ body: [1, 0] }),
      ],
      hurt: hurt(),
    });
}

// ======================================================================================
// 3. Drowner: round, swollen and finned, webbed claws, clouded eyes, weed; drips.
// Human infantry grid 24 x 32.
// ======================================================================================
{
  const W = 24; const grid = { w: 24, h: 32, ox: 6, oy: 12, right: 22, bottom: 0, px: 8 };
  const body = at(W, 3, 6, [
    '......K.K.K......',
    '.....KfKfKfK.....',
    '....KfDDDDDfK....',
    '...KfDDDDDDDDK...',
    '..KfDDDDDDDDEDK..',
    '..KfDDDDDDDDDDDK.',
    '.KffDDDDDKKKKKDK.',
    '.KfDDDDDDDZDZDK..',
    'KffDDDDDDDDDDDDK.',
    'KfDDDDDDPPPPPDDDK',
    'KfDDDDDPPPPPPPDDK',
    'KfdDDDDPPPPPPPDDK',
    'KfdDDDDPPPPPPPDDK',
    'KfdDDDDDPPPPPDDDK',
    '.KddDDDDDDDDDDDK.',
    '.KddDDZDDDDZDDDK.',
    '..KddDDDDDDDDDK..',
    '...KKKKKKKKKKK...',
  ]);
  const weed = at(W, 2, 9, ['KZK.', 'KZK.', '.KZK', '.KzK', 'KZK.', 'KzK.', '.K..']);
  const arm = at(W, 15, 15, ['KDK....', 'KDDK...', '.KDDK..', '.KDFK..', 'KcfcfcK', '.K.K.K.']);
  const armUp = at(W, 12, 0, ['KcfcfcK', '.KcfcK.', '..KDK..', '..KDK..', '..KDDK.', '...KDK.', '...KDK.', '...KDK.', '...KDK.', '...KDK.', '..KDDK.', '..KDK..']);
  const armDown = at(W, 15, 14, ['KDK.....', '.KDDK...', '..KDDK..', '...KDDK.', '....KDcK', '...KcfcK', '....KKK.']);
  const back = at(W, 3, 15, ['KdK', 'KdK', 'KddK', '.KdK', 'KcfcK']);
  const legs = {
    stand: at(W, 6, 24, ['.KdK.KDK..', '.KdK.KDK..', 'KddK.KDDK.', 'KddK.KDDK.', 'KdddKKDDDK', 'KKKKK.KKKK']),
    a: at(W, 5, 24, ['..KdK.KDK...', '.KdK...KDK..', 'KddK...KDDK.', 'KddK...KDDK.', 'KdddK..KDDDK', 'KKKKK..KKKKK']),
    b: at(W, 5, 24, ['..KDK.KdK...', '.KDK...KdK..', 'KDDK...KddK.', 'KDDK...KddK.', 'KDDDK..KdddK', 'KKKKK..KKKKK']),
  };
  const shadow = at(W, 3, 30, ['sssssssssssssssss']);
  // Two drips fall from the chin and the claw, on a loop.
  const idle = [];
  for (let i = 0; i < 16; i++) {
    const fx = [];
    const d1 = 13 + i; if (d1 <= 29) fx.push([16, d1, 'X']);
    const k = (i + 8) % 16; const d2 = 21 + k; if (k < 9 && d2 <= 29) fx.push([18, d2, 'X']);
    if (i === 15) fx.push([15, 29, 'x'], [17, 29, 'x']);
    idle.push(S({ bob: i % 8 < 4 ? 0 : 1, tailPhase: (i / 16) * Math.PI * 2, fx, blink: i === 6 }));
  }
  monster('drowner', 'Drowner', grid, [['shadow', 'shadow', shadow], ['back', 'back', back], ['tail', 'tail', weed], ['legs', 'legs', legs], ['torso', 'body', body], ['weapon', 'weapon', arm]],
    { eye: 'O', lid: 'd', alt: { weapon: { up: armUp, down: armDown } } },
    {
      idle,
      walk: [S({ legs: 'a', body: [1, 0], tailPhase: 0 }), S({ bob: -1, tailPhase: 1.6 }), S({ legs: 'b', body: [-1, 0], tailPhase: 3.1 }), S({ bob: -1, tailPhase: 4.7 })],
      attack: [
        S({ body: [-1, 0], bob: 1 }),
        S({ body: [-2, 0], alt: { weapon: 'up' } }),
        S({ body: [-2, -1], alt: { weapon: 'up' } }),
        S({ legs: 'a', body: [1, 0], alt: { weapon: 'up' }, fx: arc(17, 12, 9, -100, -40) }),
        S({ legs: 'a', body: [3, 0], alt: { weapon: 'down' }, fx: arc(18, 14, 9, -60, 40) }),
        S({ legs: 'a', body: [3, 0], alt: { weapon: 'down' }, fx: [...burst(27, 21, 'X', 'x'), [29, 18, 'x'], [25, 18, 'X'], [30, 22, 'X']] }),
        S({ legs: 'a', body: [2, 0], fx: [[28, 25, 'X'], [30, 26, 'x'], [26, 27, 'X']] }),
        S({ body: [1, 0] }),
      ],
      hurt: hurt({ fx: [[18, 12, 'X'], [9, 14, 'X']] }),
    });
}

// ======================================================================================
// 4. Water hag: big and stooped, long matted hair, hooked nose, wide fanged mouth, very long
// arms; she flings a mud glob that bursts, then rakes. Heavy grid 28 x 34.
// ======================================================================================
{
  const W = 28; const grid = { w: 28, h: 34, ox: 7, oy: 12, right: 24, bottom: 0, px: 8 };
  const body = at(W, 5, 4, [
    '.........KKKKKKK......',
    '.......KKLLLLLLLKK....',
    '......KLLLlLLLLLLLK...',
    '.....KLLLLLMMMMMMMLK..',
    '.....KLLLLMMMMMEMMMK..',
    '....KLLLLLMMMMMMMMMMK.',
    '....KLLLLLMMMMMMMMnMMK',
    '...KLLLLLLMMMMKKKKKnK.',
    '...KLLLLLLMMMKTmTmTK..',
    '..KLLLLLLLMMMMKKKKK...',
    '..KLLLVVVVVVVVVK......',
    '.KLLVVVVVVVVVVVVK.....',
    '.KLLVVVVrVVVVVVVVK....',
    '.KLLVVVrrrVVVVVVVK....',
    '.KLLVVVVVVVVVVVvK.....',
    '.KLLlVVVVVVVVVvK......',
    '..KLLrrrrrrrrrrK......',
    '..KLrrrrrrrrrrrK......',
    '..KLrrrrrrrrrrrrK.....',
    '.KLLrrrrrrrrrrrrK.....',
    '.KLrrKrrrrKrrrrrK.....',
    '.KKrKrrrrKrrrKrrK.....',
    '..K.K.KKK..KK.KK......',
  ]);
  const hair = at(W, 2, 8, ['KLK', 'KlK', 'KLK', 'KLK', 'KlK', '.KLK', '.KLK', '.KlK', '..KK']);
  const arm = at(W, 19, 15, ['KVK....', 'KVVK...', '.KVK...', '.KVMK..', '..KMK..', '..KMK..', '..KMK..', '..KMMK.', '...KMK.', '...KMK.', '...KMK.', '...KMK.', '..KcKcK', '..cKcKc']);
  const armWind = at(W, 12, -3, ['.KJJK.', 'KJJjJK', '.KJJK.', '..KMK.', '..KMK.', '..KMK.', '...KMK', '...KMK', '...KVK', '...KVK', '...KVK', '...KVK', '..KVVK', '..KVK.', '..KVK.', '..KVK.', '..KVK.', '..KK..']);
  const armThrow = at(W, 19, 11, ['KVK.......', 'KVVKKKKKK.', '.KVMMMMMcK', '..KKKKKKcK', '........K.']);
  const armRake = at(W, 20, 1, ['KcKcK', 'KcKcK', '.KMK.', '.KMK.', '.KMK.', '.KMK.', 'KMK..', 'KMK..', 'KVK..', 'KVK..', 'KVVK.', '.KVK.', '.KVK.', '.KVK.']);
  const armDown = at(W, 20, 14, ['KVK......', '.KVVK....', '..KVMK...', '...KMMK..', '....KMMK.', '.....KMMK', '......KcK', '......KcK', '.......K.']);
  const back = at(W, 4, 15, ['KnK', 'KnK', 'KnK', 'KnK', 'KnK', 'KnK', 'KnK', 'KnK', 'KnK', 'KnK', 'KnK', 'KnK', 'cKcK']);
  const legs = {
    stand: at(W, 9, 27, ['.KnK..KMK..', '.KnK..KMK..', '.KnK..KMK..', 'KnnK..KMMK.', 'KnnK..KMMK.', 'KccK..KcccK']),
    a: at(W, 8, 27, ['..KnK..KMK...', '.KnK....KMK..', 'KnK......KMK.', 'KnnK.....KMMK', 'KnnK.....KMMK', 'KccK.....KccK']),
    b: at(W, 8, 27, ['..KMK..KnK...', '.KMK....KnK..', 'KMK......KnK.', 'KMMK.....KnnK', 'KMMK.....KnnK', 'KccK.....KccK']),
  };
  const shadow = at(W, 4, 33, ['ssssssssssssssssssssss']);
  const idle = [];
  for (let i = 0; i < 16; i++) idle.push(S({ bob: i % 8 < 4 ? 0 : 1, body: [0, 0], tailPhase: (i / 16) * Math.PI * 2, weapon: [0, i % 8 < 4 ? 0 : 1], blink: i === 11 }));
  const glob = (x, y) => [[x, y, 'J'], [x + 1, y, 'J'], [x, y + 1, 'j'], [x + 1, y + 1, 'J'], [x - 1, y, 'K'], [x + 2, y, 'K'], [x, y - 1, 'K'], [x + 1, y - 1, 'K'], [x, y + 2, 'K'], [x + 1, y + 2, 'K'], [x - 1, y + 1, 'K'], [x + 2, y + 1, 'K']];
  monster('hag', 'Water hag', grid, [['shadow', 'shadow', shadow], ['back', 'back', back], ['tail', 'tail', hair], ['legs', 'legs', legs], ['torso', 'body', body], ['weapon', 'weapon', arm]],
    { eye: 'U', lid: 'n', alt: { weapon: { wind: armWind, throw: armThrow, rake: armRake, down: armDown } } },
    {
      idle,
      walk: [S({ legs: 'a', body: [1, 0], bob: 1, tailPhase: 0 }), S({ bob: 0, tailPhase: 1.6 }), S({ legs: 'b', body: [-1, 0], bob: 1, tailPhase: 3.1 }), S({ bob: 0, tailPhase: 4.7 })],
      attack: [
        S({ body: [-1, 0], alt: { weapon: 'wind' } }),
        S({ body: [-2, 0], alt: { weapon: 'wind' } }),
        S({ legs: 'a', body: [1, 0], alt: { weapon: 'throw' }, fx: glob(31, 12) }),
        S({ legs: 'a', body: [1, 0], alt: { weapon: 'throw' }, fx: glob(38, 14) }),
        S({ body: [0, 0], fx: [...burst(44, 17, 'Q', 'J'), [46, 14, 'Q'], [42, 20, 'J'], [47, 19, 'j'], [41, 15, 'Q']] }),
        S({ legs: 'a', body: [2, 0], alt: { weapon: 'rake' } }),
        S({ legs: 'a', body: [3, 0], alt: { weapon: 'down' }, fx: arc(22, 17, 10, -70, 50) }),
        S({ body: [1, 0] }),
      ],
      hurt: hurt(),
    });
}

// ======================================================================================
// 5. Fleder: a hairless bat-like low vampire, crouched; folded membrane wings rise over the
// shoulders, pointed ears, glowing red eyes. Wings snap open to leap and bite. Heavy grid.
// ======================================================================================
{
  const W = 28; const grid = { w: 28, h: 34, ox: 7, oy: 12, right: 24, bottom: 0, px: 8 };
  const bodyRows = [
    '...........K...K....',
    '..........KkK.KkK...',
    '..........KkNKNkK...',
    '.........KNNNNNNNK..',
    '........KNNNNNNENNK.',
    '........KNNNNNNNNNiK',
    '........KNNNNNKTKTK.',
    '.......KNNNNNNKKKK..',
    '......KNNNNNNNNK....',
    '....KKNNNNNNNNNK....',
    '...KNNNNNNNNNNNK....',
    '..KNNNNNIINNNNNK....',
    '..KNNNNNNNNNNNNK....',
    '..KiNNNNNNNNNNK.....',
    '..KiiNNNNNNNNNK.....',
    '...KiiNNNNNNNK......',
    '....KKKKKKKKK.......',
  ];
  const body = at(W, 7, 6, bodyRows);
  const mouth = (r6, r7) => bodyRows.map((r, k) => (k === 6 ? r6 : k === 7 ? r7 : r));
  const hiss = at(W, 7, 6, mouth('........KNNNNNKmmmK.', '.......KNNNNNNKTKTK.'));
  const bite = at(W, 7, 6, mouth('........KNNNNNKmmmmK', '.......KNNNNNNKTmTmK').map((r, k) => (k === 8 ? '......KNNNNNNNNKKKK.' : r)));
  const folded = ['K..........', 'KhK........', 'KhhK.......', 'KhhhK..K...', '.KhhhK.KhK.', '.KhhhhKhhK.', '.KhhhhhhhK.', '..KhhhhhhK.', '..KhhhhhhK.', '..KhhhhhK..', '..KhhhhhK..', '...KhhhhK..', '...KhhhK...', '....KhhK...', '....KhK....', '.....K.....'];
  const wings = at(W, 3, 2, folded);
  const twitch = at(W, 3, 1, ['.K.........', 'KhK........', 'KhhK...K...', 'KhhhK.KhK..', '.KhhhKKhhK.', ...folded.slice(5)]);
  const open = at(W, -1, 3, [
    'K..........K........',
    'KiK.......KiK.......',
    'KhiK.....KhiK....K..',
    'KhhiK...KhhiK..KiK..',
    'KhhhiK.KhhhiKKihK...',
    'KhhhhiKhhhhiKihhK...',
    'KhhhhhihhhhhihhhK...',
    'KhhhhhhihhhhihhK....',
    '.KhhhhhhihhhihhK....',
    '.KhhhhhhhiihhhK.....',
    '..KhhhhhhhhihK......',
    '..KhKhhhhhhhiK......',
    '...K.KhhKhhhhK......',
    '......K..KhhK.......',
    '..........KK........',
  ]);
  const arm = at(W, 17, 16, ['KNK...', 'KNNK..', '.KNK..', '.KNNK.', '..KNK.', '..KNK.', '..KNK.', '..KNK.', '..KNIK', '...KNK', '...KNK', '..KcKcK', '..cKcK.']);
  const armReach = at(W, 18, 13, ['KNK......', '.KNNKKKK.', '..KNNNNcK', '...KKKKcK', '.......K.']);
  const legs = {
    stand: at(W, 8, 23, ['.KiK...KNK..', 'KiiK...KNNK.', 'KiK...KNNK..', 'KiK..KNNK...', '.KiK.KNK....', '.KiK..KNK...', '.KiK..KNK...', '.KiK..KNNK..', 'KiiK..KNNNK.', 'KccK.KcKcK..']),
    a: at(W, 7, 23, ['..KiK...KNK..', '.KiiK...KNNK.', '.KiK....KNNK.', 'KiK....KNNK..', 'KiK....KNK...', 'KiK.....KNK..', 'KiK.....KNK..', 'KiK.....KNNK.', 'KiiK....KNNNK', 'KccK...KcKcK.']),
    b: at(W, 7, 23, ['..KNK...KiK..', '.KNNK...KiiK.', '.KNK....KiiK.', 'KNK....KiiK..', 'KNK....KiK...', 'KNK.....KiK..', 'KNK.....KiK..', 'KNK.....KiiK.', 'KNNK....KiiiK', 'KccK...KcKcK.']),
    tuck: at(W, 8, 23, ['.KiKKNNK....', 'KiiKKNNNK...', 'KiKKNNNK....', '.KccKcKcK...']),
  };
  const shadow = at(W, 5, 33, ['ssssssssssssssssssss']);
  const idle = [];
  for (let i = 0; i < 16; i++) {
    const alt = {};
    if (i === 2 || i === 3 || i === 9) alt.back = 'twitch';
    if (i >= 12 && i <= 14) alt.body = 'hiss';
    idle.push(S({ bob: i % 8 < 4 ? 0 : 1, alt: Object.keys(alt).length ? alt : undefined, fx: i === 13 ? [[28, 12, 'w'], [29, 11, 'w']] : undefined }));
  }
  monster('fleder', 'Fleder', grid, [['shadow', 'shadow', shadow], ['back', 'back', wings], ['legs', 'legs', legs], ['torso', 'body', body], ['weapon', 'weapon', arm]],
    { eye: 'e', lid: 'i', alt: { body: { hiss, bite }, back: { twitch, open }, weapon: { reach: armReach } } },
    {
      idle,
      walk: [S({ legs: 'a', weapon: [1, 0], bob: 1 }), S({ bob: 0, weapon: [0, -1] }), S({ legs: 'b', weapon: [-1, 0], bob: 1 }), S({ bob: 0, weapon: [0, -1] })],
      attack: [
        S({ bob: 1, body: [-1, 0], alt: { back: 'twitch', body: 'hiss' } }),
        S({ bob: 1, body: [-1, 0], alt: { back: 'open', body: 'hiss' } }),
        S({ legs: 'tuck', bob: -2, body: [3, 0], alt: { back: 'open', body: 'hiss', weapon: 'reach' } }),
        S({ legs: 'tuck', bob: -2, body: [6, 0], alt: { back: 'open', body: 'bite', weapon: 'reach' } }),
        S({ legs: 'a', body: [7, 0], alt: { back: 'open', body: 'bite', weapon: 'reach' }, fx: burst(35, 13, 'Y', 't') }),
        S({ legs: 'a', body: [7, 0], alt: { back: 'open', body: 'bite' }, fx: [[36, 11, 'Y'], [34, 16, 'Y'], [37, 14, 't']] }),
        S({ body: [4, 0], alt: { back: 'twitch' } }),
        S({ body: [1, 0] }),
      ],
      hurt: [S({ flash: true, body: [-1, 0], alt: { back: 'open' } }), S({ body: [-2, 0], alt: { back: 'open', body: 'hiss' } }), S({ flash: true, body: [-1, 0], alt: { back: 'open' } }), S({ alt: { back: 'twitch' } })],
    });
}

// ---------- Death: stagger, topple backwards, and a corpse that holds ----------
// The fall is made from each monster's own idle frame: leaned back, then laid on its back.
const pack = {
  format: 'sprite-forge-pack/1', id: 'witcher-monsters', title: 'Monsters', template: 'human-infantry',
  text: 'Five monsters for a Witcher-themed set: nekker, ghoul, drowner, water hag and fleder, each with idle, walk, attack, hurt and death.',
  licence: 'Original art by the owner of Atlas, MIT',
  credits: 'Drawn for the Sprite Forge (accipiter117/Atlas); original designs inspired by folklore, not copies of any book, game or artwork',
  palette, flat: FLAT, keep: KEEP, open: 'Ks', outline: 'K', shading: true,
  speeds: { idle: 150, walk: 120, attack: 95, hurt: 120, death: 130 },
  timelines, parts, units,
};
const tpl = JSON.parse(await readFile(join(repo, 'forge/presets/templates/human-infantry.json'), 'utf8'));
const p0 = projectFromPack(pack, tpl);
for (const id of Object.keys(units)) {
  const g = { ...p0.grid, ...p0.units[id].grid };
  const pose = framesOf(p0, id, 'idle')[0];
  // Body-space letters of the standing monster (all of it for the fall; for the corpse, the arm
  // and wings fold under the body so it lies flat).
  const cellsOf = (hide) => {
    const c = composeGrid(p0, id, { ...pose, fx: undefined, hide });
    const out = [];
    c.grid.forEach((row, y) => row.forEach((ch, x) => { if (ch !== '.') out.push([x - g.ox, y - g.oy, ch]); }));
    return out;
  };
  const cells = cellsOf(['shadow']);
  const flat = cellsOf(['shadow', 'back', 'weapon', 'shield']);
  const maxX = Math.max(...flat.map((q) => q[0]));
  const minY = Math.min(...flat.map((q) => q[1])); const maxY = Math.max(...cells.map((q) => q[1]));
  const ground = maxY; // the feet
  const layerFrom = (raw) => {
    // Keep the falling body inside the frame: slide it right if it would pass the left margin.
    const lo = Math.min(...raw.map((q) => q[0])); const slide = Math.max(0, -(g.ox - 1) - lo);
    const pts = raw.map(([x, y, ch]) => [x + slide, y, ch]);
    const x0 = Math.min(...pts.map((q) => q[0])); const y0 = Math.min(...pts.map((q) => q[1]));
    const x1 = Math.max(...pts.map((q) => q[0])); const y1 = Math.max(...pts.map((q) => q[1]));
    const rows = Array.from({ length: y1 - y0 + 1 }, () => Array(x1 - x0 + 1).fill('.'));
    for (const [x, y, ch] of pts) rows[y - y0][x - x0] = ch;
    return { x: x0, y: y0, rows: rows.map((r) => r.join('')) };
  };
  // Leaning back: each row slides left the higher it is (a shear), keeping the feet put.
  const lean = (k) => layerFrom(cells.map(([x, y, ch]) => [x - Math.round((ground - y) * k), y, ch]));
  // On its back: turned a quarter, head to the left, lying on the ground.
  const len = maxY - minY + 1; const left = Math.round(g.w / 2 - len / 2) - 1;
  // A wide, squat body would stand on end if turned, so it flips onto its back instead.
  const wide = maxX - Math.min(...flat.map((q) => q[0])) + 1 > len;
  const dead = wide
    ? layerFrom(flat.map(([x, y, ch]) => [x, ground - Math.round((y - minY) * 0.6), ch]))
    : layerFrom(flat.map(([x, y, ch]) => [left + (y - minY), ground - Math.round((maxX - x) * 0.65), ch]));
  units[id].settings.alt.body = { ...(units[id].settings.alt.body || {}), lean1: lean(0.3), lean2: lean(0.7), dead };
  const all = ['back', 'tail', 'legs', 'shield', 'weapon'];
  timelines[`${id}-death`] = {
    name: `${units[id].name}: death`, kind: 'death',
    frames: [
      S({ flash: true, body: [-1, 0] }),
      S({ body: [-2, 1], bob: 1 }),
      { legs: 'none', alt: { body: 'lean1' }, hide: all },
      { legs: 'none', alt: { body: 'lean2' }, hide: all },
      { legs: 'none', bob: -1, alt: { body: 'dead' }, hide: all },
      { legs: 'none', alt: { body: 'dead' }, hide: all },
    ],
  };
  units[id].settings.anims.death = `${id}-death`;
}

await writeFile(join(repo, 'forge/presets/packs/witcher-monsters.json'), `${stringifyProject(pack)}\n`);
const index = JSON.parse(await readFile(join(repo, 'forge/presets/index.json'), 'utf8'));
const entry = { id: pack.id, title: pack.title, file: 'packs/witcher-monsters.json', template: pack.template, text: pack.text, licence: pack.licence };
const i = index.packs.findIndex((x) => x.id === pack.id);
if (i >= 0) index.packs[i] = entry; else index.packs.push(entry);
await writeFile(join(repo, 'forge/presets/index.json'), `${JSON.stringify(index, null, 2)}\n`);
console.log(`monsters: ${Object.keys(units).length} monsters, ${Object.keys(parts).length} parts`);
