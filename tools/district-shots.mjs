#!/usr/bin/env node
// District art screenshots (Districts D8, docs/DISTRICTS.md 7.2): districts on the real map, in
// every ruleset, at 100% zoom and zoomed out (just above the strategic view), plus a sheet of
// every district prop in every culture style drawn at map scale on hexes.
//
//   node tools/district-shots.mjs docs/shots/D8/after
//
// Scenes:
// - base-ancient: the turn-120 test game played as Egypt, centred on Thebes (three districts,
//   with units standing on two of them);
// - the Witcher and the Extrasolar War: their test games, as the faction whose city has the most
//   built districts;
// - a theatre: a new Medieval Europe game as Byzantium (the 1066 setup places districts);
// - the style sheet: every prop in every style, empty, full, planned and pillaged.

import { spawn } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { importCode, exportCode } from '../src/save/save.js';
import { createCodec } from '../src/save/codec.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, process.argv[2] ?? 'docs/shots/D8/after');
const PORT = 4181;
const VIEW = { width: 1366, height: 768 };
const ZOOMS = [['100', 1], ['zoomed-out', 0.66]];

async function serve() {
  const child = spawn(process.execPath, [join(ROOT, 'tools', 'serve.mjs'), String(PORT)], { stdio: 'ignore' });
  for (let i = 0; i < 50; i += 1) {
    try { if ((await fetch(`http://127.0.0.1:${PORT}/`)).ok) return child; } catch { /* starting */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error('the dev server did not start');
}

/** A test game re-saved so the given faction (or the one with the most built districts) is the human. */
async function fixtureAs(id, pick) {
  const save = await importCode((await readFile(join(ROOT, 'test', 'fixtures', 'saves', `${id}.txt`), 'utf8')).trim());
  const s = save.snapshot.state;
  const all = [s, ...Object.values(s.worlds ?? {}).filter(Boolean)];
  let best = null;
  for (const w of all) {
    for (const c of Object.values(w.cities ?? {})) {
      const n = (c.districts ?? []).filter((d) => d.built).length;
      const civ = s.factions.find((f) => f.id === c.faction)?.civ;
      const want = pick ? civ === pick.civ && c.name === pick.city : true;
      if (want && (!best || n > best.n)) best = { n, faction: c.faction, city: c.name };
    }
  }
  for (const f of s.factions) f.kind = f.id === best.faction ? 'human' : 'ai';
  const idx = s.factions.findIndex((f) => f.id === best.faction);
  save.setup = { ...save.setup, players: save.setup.players.map((p, i) => ({ ...p, kind: i === idx ? 'human' : 'ai' })) };
  return { code: await exportCode(save, createCodec('zlib')), city: best.city };
}

async function openGame(page, code) {
  await page.goto(`http://127.0.0.1:${PORT}/?nosw=1&debug=1&nobrief=1`);
  await page.locator('[data-action="import"]').click();
  await page.locator('[data-field="import-code"]').fill(code);
  await page.locator('[data-action="import-go"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60000 });
  await closeCards(page);
}

async function closeCards(page) {
  const overlay = page.locator('[data-field="overlay"]');
  if (await overlay.isVisible()) await overlay.locator('[data-action="close-overlay"]').click({ force: true }).catch(() => {});
  const endClose = page.locator('[data-action="end-close"]');
  if (await endClose.count() && await endClose.first().isVisible()) await endClose.first().click();
}

/** Centre on a city by name (switching world if it is on another), and shoot at each zoom. */
async function shootCity(page, cityName, name) {
  await page.evaluate((nm) => {
    const g = window.__atlasGame;
    for (const w of g.state.worldOrder ?? [null]) {
      if (w) g.switchWorld(w);
      const c = g.view.cities.find((x) => x.name === nm);
      if (c) { g.mapView.centreOnTile(c.tile); return; }
    }
  }, cityName);
  for (const [tag, z] of ZOOMS) {
    await page.evaluate((zoom) => { const mv = window.__atlasGame.mapView; mv.setCamera({ ...mv.camera, zoom }); }, z);
    await page.evaluate((nm) => { const g = window.__atlasGame; const c = g.view.cities.find((x) => x.name === nm); if (c) g.mapView.centreOnTile(c.tile); }, cityName);
    await page.waitForTimeout(350);
    await page.screenshot({ path: join(OUT, `${name}-${tag}.png`) });
  }
}

async function styleSheet(page) {
  await page.goto(`http://127.0.0.1:${PORT}/?nosw=1`);
  for (const [tag, zoom] of ZOOMS) for (const half of [0, 1]) {
    await page.evaluate(async ([z, part]) => {
      const { drawDistrictArt, drawDistrictBadge, DIST_W, DIST_H, DIST_CY } = await import('/src/render/art/districtArt.js');
      const { ART_SCALE, HEX_SCREEN } = await import('/src/render/hexDraw.js');
      const props = ['campus', 'holy_site', 'encampment', 'commercial_hub', 'harbour', 'theatre_square', 'entertainment_complex', 'industrial_zone',
        'government_plaza', 'preserve', 'aqueduct', 'diplomatic_quarter', 'landing_pad', 'greenhouse', 'power', 'hall', 'wonder'].slice(part * 9, part * 9 + 9);
      const styles = ['ancient', 'mediterranean', 'northern', 'east_asian', 'steppe', 'timber', 'bunker'];
      const rows = [...styles.map((s) => [s, 0]), ['ancient', 3], ['bunker', 3], ['ancient', -1], ['ancient', -2]];
      const k = ART_SCALE * z;
      const hexW = HEX_SCREEN * z * Math.sqrt(3);
      const cell = Math.ceil(Math.max(hexW, DIST_W * k) + 6);
      const rowH = Math.ceil(Math.max(HEX_SCREEN * z * 2, DIST_H * k) + 6);
      document.querySelector('#atlas-sheet')?.remove();
      const sheet = document.createElement('canvas');
      sheet.id = 'atlas-sheet';
      sheet.width = props.length * cell + 90;
      sheet.height = rows.length * rowH + 4;
      sheet.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;';
      const g = sheet.getContext('2d');
      g.fillStyle = '#d8c9a3';
      g.fillRect(0, 0, sheet.width, sheet.height);
      g.imageSmoothingEnabled = false;
      const hex = (cx, cy, r) => { g.beginPath(); for (let i = 0; i < 6; i += 1) { const a = Math.PI / 6 + (i * Math.PI) / 3; g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } g.closePath(); };
      rows.forEach(([style, n], r) => {
        g.fillStyle = '#2a1f14';
        g.font = '600 11px system-ui';
        g.fillText(`${style}${n > 0 ? ' full' : n === -1 ? ' planned' : n === -2 ? ' pillaged' : ''}`, 4, r * rowH + rowH / 2);
        props.forEach((prop, i) => {
          const cx = 90 + i * cell + cell / 2;
          const cy = r * rowH + rowH / 2;
          hex(cx, cy, HEX_SCREEN * z);
          g.fillStyle = '#7e9a4e';
          g.fill();
          const { canvas } = drawDistrictArt(document, { prop, style, colour: '#2e5fa8', fullness: Math.max(0, n), pillaged: n === -2, built: n !== -1, seed: i + 1 });
          if (DIST_CY) {
            g.drawImage(canvas, Math.round(cx - (DIST_W / 2) * k), Math.round(cy - DIST_CY * k), Math.round(DIST_W * k), Math.round(DIST_H * k));
            drawDistrictBadge(g, prop, Math.round(cx - HEX_SCREEN * z * 0.6), Math.round(cy + HEX_SCREEN * z * 0.12), Math.max(14, Math.round(18 * z)), '#3f7fd1');
          } else g.drawImage(canvas, Math.round(cx - (DIST_W / 2) * k), Math.round(cy - 25 * k + 7 * k), Math.round(DIST_W * k), Math.round(DIST_H * k));
        });
      });
      document.body.appendChild(sheet);
    }, [zoom, half]);
    const size = await page.evaluate(() => { const c = document.querySelector('#atlas-sheet'); return { width: c.width, height: c.height }; });
    await page.setViewportSize({ width: Math.max(1366, size.width), height: size.height });
    await page.screenshot({ path: join(OUT, `styles-${tag}-${half ? 'b' : 'a'}.png`), clip: { x: 0, y: 0, ...size } });
    await page.setViewportSize(VIEW);
  }
}

async function theatre(page) {
  await page.goto(`http://127.0.0.1:${PORT}/?nosw=1&seed=4&nobrief=1&debug=1`);
  await page.getByRole('button', { name: 'New game' }).click();
  await page.locator('select[name="theatre"] option[value="theatre-medieval-europe"]').waitFor({ state: 'attached' });
  await page.locator('select[name="theatre"]').selectOption('theatre-medieval-europe');
  await page.locator('[data-tab="players"]').click();
  await page.locator('.roster-card[data-civ="byzantium"]').click();
  await page.locator('[data-action="start-game"]').click();
  await page.waitForFunction(() => window.__atlasGame && !window.__atlasGame.busy, null, { timeout: 60000 });
  await closeCards(page);
  const name = await page.evaluate(() => {
    const g = window.__atlasGame;
    const c = [...g.view.cities].sort((a, b) => (b.faction === g.human) - (a.faction === g.human) || (b.districts ?? []).length - (a.districts ?? []).length)[0];
    return c.name;
  });
  await shootCity(page, name, 'theatre-byzantium');
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await serve();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: VIEW });
    page.on('pageerror', (e) => console.error('page error:', e.message));
    const egypt = await fixtureAs('base-turn120', { civ: 'egypt', city: 'Thebes' });
    await openGame(page, egypt.code);
    await shootCity(page, 'Thebes', 'base-thebes');
    const witcher = await fixtureAs('witcher-turn120');
    await openGame(page, witcher.code);
    await shootCity(page, witcher.city, 'witcher');
    const war = await fixtureAs('killzone-war-turn60');
    await openGame(page, war.code);
    await shootCity(page, war.city, 'killzone-war');
    await theatre(page);
    await styleSheet(page);
    console.log(`district-shots: written to ${OUT}`);
  } finally {
    await browser.close();
    server.kill();
  }
}

await main();
