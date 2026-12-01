// Districts D8: a unit standing on a district (or wonder) hex stands at the hex's lower corner,
// below the district's buildings, so it never hides the district. Elsewhere nothing changes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { standingSpot } from '../../src/render/layers/units.js';
import { HEX_SCREEN } from '../../src/render/hexDraw.js';
import { DIST_CY } from '../../src/render/art/districtArt.js';

test('on a district, units stand at the lower corners, below the district\'s buildings', () => {
  const soldier = standingSpot({ onDistrict: true });
  const builder = standingSpot({ onDistrict: true, civilian: true });
  // The district's front row of buildings stands 6 art pixels below the hex centre (row 38 of the
  // scene, whose centre is row DIST_CY), drawn at ART_SCALE 3: the unit's base is further down.
  const frontRow = (38 - DIST_CY) * 3;
  for (const s of [soldier, builder]) {
    assert.ok(s.dy > frontRow + 6, `base at ${s.dy}, front row at ${frontRow}`);
    assert.ok(s.dy < HEX_SCREEN, 'still inside its hex');
  }
  assert.ok(soldier.dx > 0 && builder.dx < 0, 'combat to the right, civilians to the left');
});

test('off districts, units stand where they always did', () => {
  assert.deepEqual(standingSpot({}), { dx: HEX_SCREEN * 0.12 * 0.6, dy: HEX_SCREEN * 0.12 * 0.4 + HEX_SCREEN * 0.38 });
  assert.equal(standingSpot({ inCity: true }).dy, HEX_SCREEN * 0.1 + HEX_SCREEN * 0.38);
  assert.equal(standingSpot({ inCity: true, onDistrict: true }).dy, HEX_SCREEN * 0.7, 'a district flag wins only off a city (the caller never sets both)');
});
