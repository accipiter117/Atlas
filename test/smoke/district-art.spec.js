// Districts D6 (docs/DISTRICTS.md 7.2): every district prop in every city style, empty and full,
// planned and pillaged, drawn on one sheet so the art can be checked by eye.

import { test, expect } from '@playwright/test';

test('D6: the district art sheet draws every prop in every style', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'one layout');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?nosw=1');
  const drawn = await page.evaluate(async () => {
    const { drawDistrictArt, DIST_W, DIST_H } = await import('/src/render/art/districtArt.js');
    const props = ['campus', 'holy_site', 'encampment', 'commercial_hub', 'harbour', 'theatre_square', 'entertainment_complex', 'industrial_zone',
      'government_plaza', 'preserve', 'aqueduct', 'diplomatic_quarter', 'landing_pad', 'greenhouse', 'power', 'hall', 'wonder'];
    const rows = [['ancient', 0], ['ancient', 3], ['mediterranean', 3], ['northern', 3], ['east_asian', 3], ['timber', 3], ['bunker', 3], ['ancient', -1], ['ancient', -2]];
    const scale = 2;
    const sheet = document.createElement('canvas');
    sheet.width = props.length * DIST_W * scale;
    sheet.height = rows.length * DIST_H * scale;
    sheet.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#7a8a5a;image-rendering:pixelated';
    const g = sheet.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#7a8a5a';
    g.fillRect(0, 0, sheet.width, sheet.height);
    rows.forEach(([style, n], r) => props.forEach((prop, i) => {
      const { canvas } = drawDistrictArt(document, { prop, style, colour: '#2e5fa8', fullness: Math.max(0, n), pillaged: n === -2, built: n !== -1, seed: i + 1 });
      g.drawImage(canvas, i * DIST_W * scale, r * DIST_H * scale, DIST_W * scale, DIST_H * scale);
    }));
    document.body.appendChild(sheet);
    return props.length * rows.length;
  });
  expect(drawn).toBe(153);
  await page.screenshot({ path: `test-results/d6-district-art-${info.project.name}.png`, fullPage: false });
  expect(errors).toEqual([]);
});

test('D8: every district fills its hex, stands tall with no buildings, carries the owner\'s colour and a badge', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop-1366', 'one layout');
  await page.goto('/?nosw=1');
  const report = await page.evaluate(async () => {
    const { drawDistrictArt, BADGES, DIST_W, DIST_H, DIST_CY } = await import('/src/render/art/districtArt.js');
    const props = ['campus', 'holy_site', 'encampment', 'commercial_hub', 'harbour', 'theatre_square', 'entertainment_complex', 'industrial_zone',
      'government_plaza', 'preserve', 'aqueduct', 'diplomatic_quarter', 'landing_pad', 'greenhouse', 'power', 'hall', 'wonder'];
    const owner = [201, 17, 153]; // an owner colour no style uses
    const out = [];
    for (const style of ['ancient', 'mediterranean', 'northern', 'east_asian', 'steppe', 'timber', 'bunker']) {
      for (const prop of props) {
        const { canvas } = drawDistrictArt(document, { prop, style, colour: '#c91199', fullness: 0, built: true, seed: 3 });
        const d = canvas.getContext('2d').getImageData(0, 0, DIST_W, DIST_H).data;
        const at = (x, y) => d[(y * DIST_W + x) * 4 + 3] > 0;
        // Ground: the share of the hex (radius 12, inside the drawn 13.5) that is painted.
        let inHex = 0;
        let painted = 0;
        for (let y = 0; y < DIST_H; y += 1) for (let x = 0; x < DIST_W; x += 1) {
          const dx = Math.abs(x + 0.5 - DIST_W / 2);
          const dy = Math.abs(y + 0.5 - DIST_CY);
          if (dy <= 12 && dx <= 10.4 && dx * 0.577 + dy <= 12) { inHex += 1; if (at(x, y)) painted += 1; }
        }
        // Silhouette: the highest painted row (the hex itself starts at row DIST_CY - 13).
        let top = DIST_H;
        for (let y = 0; y < DIST_H && top === DIST_H; y += 1) for (let x = 0; x < DIST_W; x += 1) if (at(x, y)) { top = y; break; }
        let ownerPixels = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] === owner[0] && d[i + 1] === owner[1] && d[i + 2] === owner[2]) ownerPixels += 1;
        out.push({ style, prop, ground: painted / inHex, rise: DIST_CY - 13 - top, ownerPixels, badge: Boolean(BADGES[prop]) });
      }
    }
    return out;
  });
  const problems = [];
  for (const r of report) {
    // The harbour's ground is quays over the water, so its hex is only partly decked.
    if (r.ground <= (r.prop === 'harbour' ? 0.4 : 0.85)) problems.push(`${r.style} ${r.prop}: ground covers ${Math.round(r.ground * 100)}% of the hex`);
    if (r.rise < 3) problems.push(`${r.style} ${r.prop}: rises only ${r.rise} above its hex with no buildings`);
    if (r.ownerPixels <= 5) problems.push(`${r.style} ${r.prop}: hardly any of the owner's colour`);
    if (!r.badge) problems.push(`${r.prop}: no badge`);
  }
  expect(problems).toEqual([]);
});
