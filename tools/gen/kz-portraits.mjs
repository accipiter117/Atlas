// Leader portraits for Killzone: Extrasolar War's six leaders (Templar, Visari, Varga, Kerr, Stahl, Orlock),
// made only from the Killzone: Front Line project's own fine pixel sprites (Matthew's RTS game:
// github.com/accipiter117/Killzone, assets/sprites/isa-rifle.png, hgh-rifle.png and flags.png).
//
//   node tools/gen/kz-portraits.mjs
//
// 1. Uses a checkout of the RTS game at a pinned commit in .cache/killzone (git-ignored),
//    cloning it if it is missing.
// 2. In headless Chromium (the Playwright the tests use), paints each portrait at 128 x 128: a
//    head-and-shoulders crop of the side's rifleman, turned a different way for each leader, over
//    a backdrop in the faction's own colour lit from the top left, with the side's flag.
// 3. Writes assets/sprites/killzone-war/leader.<id>.png and its descriptor (with credits), and
//    points the war's skin at them through tools/gen/killzone_war_k4.py's PORTRAITS list.
//
// The game never runs any of this: it only loads the PNGs and descriptors.

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPO = 'https://github.com/accipiter117/Killzone';
const PIN = '21dcd10cda844c5a42d285ba1b4c4c9ecf20ffa5';
const SRC = join(ROOT, '.cache', 'killzone');
const OUT = join(ROOT, 'assets', 'sprites', 'killzone-war');

// leader, faction colour, side sheet, facing (the sheet's stand frame: 0 S, 1 SE, 7 SW), flag
export const PORTRAITS = [
  { id: 'templar', colour: '#3f7fd0', sheet: 'isa', facing: 7, flag: 'isa' },
  { id: 'visari', colour: '#b8321f', sheet: 'hgh', facing: 1, flag: 'hgh' },
  { id: 'varga', colour: '#5aa469', sheet: 'isa', facing: 0, flag: 'isa' },
  { id: 'kerr', colour: '#7fb3e8', sheet: 'isa', facing: 1, flag: 'isa' },
  { id: 'stahl', colour: '#d08a2a', sheet: 'hgh', facing: 0, flag: 'hgh' },
  { id: 'orlock', colour: '#8e2a4e', sheet: 'hgh', facing: 7, flag: 'hgh' },
];

function checkout() {
  if (!existsSync(join(SRC, '.git'))) execFileSync('git', ['clone', '--quiet', REPO, SRC], { stdio: 'inherit' });
  try { execFileSync('git', ['-C', SRC, 'checkout', '--quiet', PIN]); } catch {
    execFileSync('git', ['-C', SRC, 'fetch', '--quiet', '--depth', '1', 'origin', PIN]);
    execFileSync('git', ['-C', SRC, 'checkout', '--quiet', PIN]);
  }
}

const dataUrl = async (path) => `data:image/png;base64,${(await readFile(path)).toString('base64')}`;

async function main() {
  checkout();
  const sheets = {};
  for (const side of ['isa', 'hgh']) {
    sheets[side] = { desc: JSON.parse(await readFile(join(SRC, 'assets', 'sprites', `${side}-rifle.json`), 'utf8')), url: await dataUrl(join(SRC, 'assets', 'sprites', `${side}-rifle.png`)) };
  }
  const flags = { desc: JSON.parse(await readFile(join(SRC, 'assets', 'sprites', 'flags.json'), 'utf8')), url: await dataUrl(join(SRC, 'assets', 'sprites', 'flags.png')) };
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const p of PORTRAITS) {
    const sheet = sheets[p.sheet];
    const frame = sheet.desc.frames[`stand:${p.facing}`];
    const flag = flags.desc.frames[`${p.flag}:wave1`];
    const png = await page.evaluate(async ({ sheetUrl, frame, flagUrl, flag, colour }) => {
      const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
      const [img, fimg] = await Promise.all([load(sheetUrl), load(flagUrl)]);
      const S = 128;
      const c = document.createElement('canvas');
      c.width = S; c.height = S;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      const mix = (hex, to, t) => {
        const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
        const b = [1, 3, 5].map((i) => parseInt(to.slice(i, i + 2), 16));
        return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
      };
      // The faction's colour, lit from the top left and falling to dark at the bottom right.
      const bg = g.createLinearGradient(0, 0, S, S);
      bg.addColorStop(0, mix(colour, '#ffffff', 0.12));
      bg.addColorStop(0.55, mix(colour, '#101214', 0.45));
      bg.addColorStop(1, '#101214');
      g.fillStyle = bg;
      g.fillRect(0, 0, S, S);
      // The side's flag, small, top right.
      const [fx, fy, fw, fh] = Array.isArray(flag) ? flag : [flag.x, flag.y, flag.w, flag.h];
      const fs = 36 / fh;
      g.globalAlpha = 0.85;
      g.drawImage(fimg, fx, fy, fw, fh, S - fw * fs - 4, 4, fw * fs, fh * fs);
      g.globalAlpha = 1;
      // Head and shoulders: the top of the standing rifleman, at the sheet's own resolution.
      const [x, y, w, , ax] = frame;
      const crop = 124;
      g.drawImage(img, x, y, w, crop, Math.round(S / 2 - ax + 2), S - crop, w, crop);
      // A thin dark frame.
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = 2;
      g.strokeRect(1, 1, S - 2, S - 2);
      return c.toDataURL('image/png');
    }, { sheetUrl: sheet.url, frame, flagUrl: flags.url, flag, colour: p.colour });
    const file = `leader.${p.id}`;
    await writeFile(join(OUT, `${file}.png`), Buffer.from(png.split(',')[1], 'base64'));
    const desc = {
      id: file,
      src: `assets/sprites/killzone-war/${file}.png`,
      frame: { w: 128, h: 128 },
      anchor: { x: 64, y: 128 },
      layout: 'image',
      credits: `Original pixel art by the owner of Atlas from the Killzone: Front Line project (${REPO}, assets/sprites/${p.sheet}-rifle.png and flags.png, commit ${PIN.slice(0, 7)}), composed into a portrait by tools/gen/kz-portraits.mjs.`,
    };
    await writeFile(join(OUT, `${file}.json`), `${JSON.stringify(desc, null, 2)}\n`);
    console.log(`kz-portraits: ${file}`);
  }
  await browser.close();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
