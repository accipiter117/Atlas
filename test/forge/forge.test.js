// Sprite Forge (forge/): the sprites.js it generates must draw exactly what the
// live Woodland module draws, every frame, so a sprite made in the Forge drops
// straight into Woodland. Also checks the editing helpers and the GitHub export.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { generateModule, projectFromModule } from '../../forge/core/generate.js';
import { normalise, stringifyProject, paint, fill, mirrorLayer, makeVariant, lettersUsed, getLayer, linePoints, resizeGrid } from '../../forge/core/project.js';
import { composeGrid, colourGrid, framesOf } from '../../forge/core/engine.js';
import { encodeGif } from '../../forge/core/gif.js';
import { commitFiles, toBase64 } from '../../forge/core/github.js';
import { projectFromPack } from '../../forge/core/presets.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = async (path) => JSON.parse(await readFile(join(repo, path), 'utf8'));
// The Woodland set is built from its parts pack (forge/presets/packs/woodland.json) on the small beast template.
const woodland = async () => projectFromPack(await readJson('forge/presets/packs/woodland.json'), await readJson('forge/presets/templates/small-beast.json'));
const engineSource = () => readFile(join(repo, 'forge/core/engine.js'), 'utf8');

// A stand-in canvas: records each pixel's fill style, and "toDataURL" returns them as text.
globalThis.document = {
  createElement() {
    const px = {};
    const ctx = { fillStyle: '', fillRect(x, y) { px[`${x},${y}`] = this.fillStyle; } };
    return { width: 0, height: 0, getContext: () => ctx, toDataURL: () => JSON.stringify(Object.keys(px).sort().map((k) => [k, px[k]])) };
  },
};

async function importText(text, name) {
  const dir = await mkdtemp(join(tmpdir(), 'forge-'));
  const file = join(dir, name);
  await writeFile(file, text);
  return import(pathToFileURL(file).href);
}

test('the generated sprites.js draws every Woodland frame exactly as the live module does', async () => {
  const live = await import(pathToFileURL(join(repo, 'test/fixtures/forge/woodland-sprites.js')).href);
  const made = await importText(generateModule(await woodland(), await engineSource()), 'sprites.js');
  const a = live.buildSprites(); const b = made.buildSprites();
  assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort());
  for (const unit of Object.keys(a)) {
    for (const anim of ['idle', 'walk', 'hurt']) assert.deepEqual(b[unit][anim], a[unit][anim], `${unit} ${anim}`);
    // The live sword swing has a 9th frame the game never shows (ATTACK_LEN is 8); the Forge keeps the 8 it plays.
    assert.deepEqual(b[unit].attack, a[unit].attack.slice(0, 8), `${unit} attack`);
  }
  for (const k of ['OX', 'OY', 'PX', 'SPRITE_W', 'SPRITE_H', 'IDLE_MS', 'WALK_MS', 'ATTACK_MS', 'HURT_MS', 'IDLE_LEN', 'WALK_LEN', 'ATTACK_LEN', 'HURT_LEN']) {
    assert.equal(made[k], live[k], k);
  }
  for (const fn of ['idleHref', 'walkHref', 'attackHref', 'hurtHref', 'hasSprite']) assert.equal(typeof made[fn], 'function', fn);
  assert.equal(made.idleHref('marquise', 17), a.marquise.idle[1]);
  assert.equal(made.hasSprite('eyrie'), true);
  assert.equal(made.hasSprite('dragon'), false);
});

test('a generated sprites.js opens again as the same project, without running it', async () => {
  const p = await woodland();
  const back = projectFromModule(generateModule(p, await engineSource()));
  assert.deepEqual(normalise(back), p);
  assert.equal(stringifyProject(normalise(JSON.parse(stringifyProject(p)))), stringifyProject(p));
});

test('painting grows a layer, fill stays inside its own letters, mirror flips, lines are unbroken', async () => {
  const p = await woodland(); const u = p.units.marquise;
  const body = getLayer(u, 'body');
  const y0 = body.y;
  paint(p, u, 'body', 3, -2, 'R');
  assert.equal(body.y, -2);
  assert.equal(body.rows[0][3], 'R');
  assert.equal(body.rows.length, 20);
  paint(p, u, 'body', 3, -2, '.');
  assert.equal(body.y, y0, 'empty rows at the top are trimmed again');
  const n = fill(p, u, 'shadow', 5, 22, 'K');
  assert.equal(n, 10);
  assert.equal(getLayer(u, 'shadow').rows[0], '....KKKKKKKKKK......');
  const w = getLayer(u, 'weapon').rows[0];
  mirrorLayer(p, getLayer(u, 'weapon'));
  assert.equal(getLayer(u, 'weapon').rows[0], [...w].reverse().join(''));
  const pts = linePoints(0, 0, 5, 2);
  assert.equal(pts.length, 6);
  for (let i = 1; i < pts.length; i++) assert.ok(Math.abs(pts[i][0] - pts[i - 1][0]) <= 1 && Math.abs(pts[i][1] - pts[i - 1][1]) <= 1);
  resizeGrid(p, 24, 24);
  assert.ok(getLayer(u, 'body').rows.every((r) => r.length === 24));
});

test('a palette swap makes a faction variant and leaves the original alone', async () => {
  const p = await woodland();
  const before = stringifyProject(p.units.marquise);
  const map = makeVariant(p, 'marquise', 'marquise-red', 'Red cat', { O: '#9b2d20', o: '#6e1d14' });
  assert.equal(stringifyProject(p.units.marquise), before);
  const v = p.units['marquise-red'];
  assert.ok(!lettersUsed(v).includes('O'));
  assert.equal(p.palette[map.O], '#9b2d20');
  assert.equal(v.strike.skin, map.O);
  const g = colourGrid(p, composeGrid(p, 'marquise-red', { legs: 'stand' }).grid, false);
  assert.ok(g.flat().every((c) => c === null || typeof c === 'string'));
});

test('the Forge spots frames that reach past the canvas edge (the live sword spark and spear spark do)', async () => {
  const p = await woodland();
  const clipped = [];
  for (const unit of Object.keys(p.units)) {
    for (const anim of ['idle', 'walk', 'attack', 'hurt']) {
      framesOf(p, unit, anim).forEach((pose, i) => { const n = composeGrid(p, unit, pose).clipped; if (n) clipped.push(`${unit} ${anim} ${i}: ${n}`); });
    }
  }
  assert.deepEqual(clipped, ['marquise attack 6: 8', 'eyrie attack 4: 1', 'eyrie attack 5: 1', 'vagabond attack 6: 8', 'alliance attack 4: 1', 'alliance attack 5: 1']);
  p.grid.bottom = 4; p.grid.right = 22;
  for (const unit of Object.keys(p.units)) for (const pose of framesOf(p, unit, 'attack')) assert.equal(composeGrid(p, unit, pose).clipped, 0, 'bigger margins fix it');
});

test('the GIF encoder writes a valid animated GIF', () => {
  const frame = (c) => ({ width: 4, height: 3, pixels: Array.from({ length: 12 }, (_, i) => (i % 2 ? c : null)) });
  const bytes = encodeGif([frame('#ff0000'), frame('#00ff00')], { delayMs: 100, scale: 2 });
  const head = String.fromCharCode(...bytes.slice(0, 6));
  assert.equal(head, 'GIF89a');
  assert.equal(bytes[6] | (bytes[7] << 8), 8);
  assert.equal(bytes[8] | (bytes[9] << 8), 6);
  assert.equal(bytes[bytes.length - 1], 0x3b);
  assert.equal([...bytes].filter((b, i) => b === 0x2c && bytes[i - 1] === 0x00).length >= 2, true);
});

test('export to a repo: a dry run writes nothing, a real run creates or updates each file once', async () => {
  const calls = [];
  const existing = { 'sprites/sprites.js': { sha: 'abc', content: toBase64('old') } };
  const fakeFetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null, auth: opts.headers.Authorization });
    const path = decodeURIComponent(new URL(url).pathname.split('/contents/')[1] || '');
    if ((opts.method || 'GET') === 'GET') {
      if (url.includes('/contents/')) return existing[path] ? { ok: true, status: 200, json: async () => existing[path] } : { ok: false, status: 404, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ full_name: 'me/Root', default_branch: 'main', permissions: { push: true } }) };
    }
    return { ok: true, status: 201, json: async () => ({ commit: { sha: 'new', html_url: 'https://github.com/me/Root/commit/new' } }) };
  };
  const target = { owner: 'me', repo: 'Root', branch: 'main', token: 't0k' };
  const files = [{ path: 'sprites/woodland.json', text: '{}' }, { path: 'sprites/sprites.js', text: 'new' }];
  const dry = await commitFiles(target, files, { dryRun: true, fetchImpl: fakeFetch, message: 'm' });
  assert.deepEqual(dry.map((r) => r.action), ['create', 'update']);
  assert.ok(calls.every((c) => c.method === 'GET'));
  assert.ok(calls.every((c) => c.auth === 'Bearer t0k'));
  calls.length = 0;
  const real = await commitFiles(target, files, { fetchImpl: fakeFetch, message: 'Sprite Forge: woodland' });
  const puts = calls.filter((c) => c.method === 'PUT');
  assert.equal(puts.length, 2);
  assert.equal(puts[0].body.branch, 'main');
  assert.equal(puts[0].body.sha, undefined);
  assert.equal(puts[1].body.sha, 'abc');
  assert.equal(Buffer.from(puts[1].body.content, 'base64').toString(), 'new');
  assert.deepEqual(real.map((r) => r.action), ['created', 'updated']);
  existing['sprites/sprites.js'].content = toBase64('new');
  const same = await commitFiles(target, files.slice(1), { fetchImpl: fakeFetch, message: 'm' });
  assert.deepEqual(same.map((r) => r.action), ['unchanged']);
});
