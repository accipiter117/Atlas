// Infantry sprite sheets for Killzone: Extrasolar War, cut from the Killzone: Front Line RTS game's
// own soldier sheets (Matthew's RTS game: github.com/accipiter117/Killzone, assets/sprites/
// isa-rifle.png and hgh-rifle.png at half size, the @2 copies). The RTS game draws every infantry
// squad of a side with its side's rifleman, so Atlas does the same: every infantry unit in
// rules/killzone-war/art/units.recipes.json (those with a "role") gets its side's soldier.
// Vehicles and tanks are still made by tools/gen/lpc-units.mjs --only killzone-war.
//
//   node tools/gen/kz-troopers.mjs
//
// 1. Uses the RTS checkout in .cache/killzone at the pinned commit (as kz-portraits.mjs does).
// 2. In headless Chromium, lays the soldier's frames out in Atlas's grid layout, feet on a fixed
//    anchor: idle (stand), walk (run 1 to 4), attack (aim and fire), each facing east and west,
//    then hurt (hit) and die (hit, fall, dead).
// 3. Writes one sheet per side, assets/sprites/killzone-war/trooper.<side>.png (downloaded once),
//    and for each infantry unit a descriptor <unit>.<side>.json pointing at it (with credits).
//
// The game never runs any of this: it only loads the PNGs and descriptors.

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPO = 'https://github.com/accipiter117/Killzone';
const PIN = '21dcd10cda844c5a42d285ba1b4c4c9ecf20ffa5';
const SRC = join(ROOT, '.cache', 'killzone');
const OUT = join(ROOT, 'assets', 'sprites', 'killzone-war');

// The cell every frame sits in, and where the soldier's feet go. The half-size soldier stands
// 96 pixels tall; mapScale 0.4 puts him on the map at the old troopers' height.
const CELL = { w: 80, h: 100 };
const FEET = { x: 40, y: 98 };
const E = 2;
const W = 6;
// Rows of the grid: [frame names] (east and west rows for the animations that face).
const ROWS = [
  ['stand'].map((f) => `${f}:${E}`),
  ['stand'].map((f) => `${f}:${W}`),
  ['run1', 'run2', 'run3', 'run4'].map((f) => `${f}:${E}`),
  ['run1', 'run2', 'run3', 'run4'].map((f) => `${f}:${W}`),
  ['aim', 'fire', 'aim', 'fire'].map((f) => `${f}:${E}`),
  ['aim', 'fire', 'aim', 'fire'].map((f) => `${f}:${W}`),
  ['hit', 'aim'].map((f) => `${f}:${E}`),
  ['hit', 'fall', 'dead'].map((f) => `${f}:${E}`),
];

function checkout() {
  if (!existsSync(join(SRC, '.git'))) execFileSync('git', ['clone', '--quiet', REPO, SRC], { stdio: 'inherit' });
  try { execFileSync('git', ['-C', SRC, 'checkout', '--quiet', PIN]); } catch {
    execFileSync('git', ['-C', SRC, 'fetch', '--quiet', '--depth', '1', 'origin', PIN]);
    execFileSync('git', ['-C', SRC, 'checkout', '--quiet', PIN]);
  }
}

async function main() {
  checkout();
  const recipes = JSON.parse(await readFile(join(ROOT, 'rules', 'killzone-war', 'art', 'units.recipes.json'), 'utf8'));
  const infantry = Object.entries(recipes.killzone).filter(([, spec]) => spec.role).map(([id]) => id);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [civ, side] of Object.entries(recipes.sides)) {
    const meta = JSON.parse(await readFile(join(SRC, 'assets', 'sprites', `${side}-rifle.json`), 'utf8'));
    const level = meta.levels.find((l) => l.shrink === 2);
    const url = `data:image/png;base64,${(await readFile(join(SRC, 'assets', 'sprites', level.image))).toString('base64')}`;
    const png = await page.evaluate(async ({ url, frames, rows, cell, feet }) => {
      const img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = url; });
      const c = document.createElement('canvas');
      c.width = cell.w * 4;
      c.height = cell.h * rows.length;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      rows.forEach((row, r) => row.forEach((name, k) => {
        const [x, y, w, h, ax, ay] = frames[name];
        g.drawImage(img, x, y, w, h, k * cell.w + feet.x - ax, r * cell.h + feet.y - ay, w, h);
      }));
      return c.toDataURL('image/png');
    }, { url, frames: level.frames, rows: ROWS, cell: CELL, feet: FEET });
    await writeFile(join(OUT, `trooper.${civ}.png`), Buffer.from(png.split(',')[1], 'base64'));
    for (const id of infantry) {
      const file = `${id}.${civ}`;
      // The unit's own old sheet, if any, is no longer used.
      await rm(join(OUT, `${file}.png`), { force: true });
      const desc = {
        id: `unit.${file}`,
        src: `assets/sprites/killzone-war/trooper.${civ}.png`,
        frame: CELL,
        anchor: FEET,
        layout: 'grid',
        mapScale: 0.4,
        smooth: true,
        fps: 6,
        anims: { idle: { row: 0, frames: 1, dirs: ['e', 'w'] }, walk: { row: 2, frames: 4, dirs: ['e', 'w'] }, attack: { row: 4, frames: 4, dirs: ['e', 'w'] }, hurt: { row: 6, frames: 2 }, die: { row: 7, frames: 3 } },
        portrait: { row: 0, col: 0, x: 22, y: 1, w: 38, h: 38 },
        credits: `Original pixel art by the owner of Atlas from the Killzone: Front Line project (${REPO}, assets/sprites/${side}-rifle@2.png, commit ${PIN.slice(0, 7)}), laid out for Atlas by tools/gen/kz-troopers.mjs.`,
        layers: [],
      };
      await writeFile(join(OUT, `${file}.json`), `${JSON.stringify(desc, null, 2)}\n`);
    }
    console.log(`kz-troopers: ${civ} (${side}): ${infantry.length} units`);
  }
  await browser.close();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
