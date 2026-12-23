// The code both battle games share: how a crew serves its piece, and that each game holds the same copy of the shared files.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const win = {}; new Function('window', read('over-the-top-1815/crews.js'))(win);

test('the shared files are the same in both games', () => {
  for (const f of ['crews.js', 'scenery.js']) assert.equal(read(`over-the-top-1815/${f}`), read(`not-so-fragile-antiquity/${f}`), f);
});

function battery(ram = true, lin = true) { return { men: [{ role: 'gun', alive: true }, { role: 'ram', alive: ram }, { role: 'lin', alive: lin }] }; }
function shots(r, seconds) {
  let n = 0; const played = [];
  const h = { crew: { cycle: 10, short: 2, load: ['load', 4], lay: ['lay', 2], fire: 'fire', loose: 'loose' }, rnd: (a, b) => (a + b) / 2, play: (m, a) => played.push(`${m.role}:${a}`), face() {}, shoot() { n++; } };
  for (let t = 0; t < seconds; t += 0.05) win.CREWS.serve(r, {}, 0.05, h);
  return { n, played };
}
test('a full crew shoots on time, loading and laying before each shot', () => {
  const { n, played } = shots(battery(), 53);
  assert.equal(n, 6);
  assert.deepEqual(played.slice(0, 5), ['ram:load', 'lin:lay', 'gun:fire', 'ram:loose', 'lin:loose']);
});
test('one man alone takes longer, and a piece with nobody left, or silenced, does not shoot', () => {
  assert.equal(shots(battery(true, false), 53).n, 3);
  assert.equal(shots(battery(false, false), 53).n, 0);
  const r = battery(); r.men[0].silent = true; assert.equal(shots(r, 53).n, 0);
});
