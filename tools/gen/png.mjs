// PNG writing for the generator tools: the shared writer in forge/voxel/core/png.js with
// Node's zlib at its strongest setting.

import { deflateSync } from 'node:zlib';
import { pngPlan, pngFrom } from '../../forge/voxel/core/png.js';

/** A PNG from RGBA bytes, as a Buffer. */
export function pngOf(img) {
  const plan = pngPlan(img);
  return Buffer.from(pngFrom(plan, deflateSync(plan.raw, { level: 9 })));
}
