// Loads the shooter's rules from fps/rules for Node tests.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'fps', 'rules');
const read = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));

export function loadRules() {
  const mapOrder = read('maps/index.json').order;
  return {
    game: read('game.json'), classes: read('classes.json'), modes: read('modes.json'),
    bots: read('bots.json'), factions: read('factions.json'), loadouts: read('loadouts.json'), terrain: read('terrain.json'), conditions: read('conditions.json'), mapOrder,
    maps: Object.fromEntries(mapOrder.map((id) => [id, read(`maps/${id}.json`)])),
    text: read('text/en-GB.json'),
  };
}
