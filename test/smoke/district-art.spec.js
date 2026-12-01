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
