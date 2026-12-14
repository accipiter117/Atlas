// Loads the shooter's rules from fps/rules for Node tests.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'fps', 'rules');
const read = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));

export function loadRules(mapId = 'colony') {
  return {
    game: read('game.json'), classes: read('classes.json'), modes: read('modes.json'),
    bots: read('bots.json'), factions: read('factions.json'), map: read(`maps/${mapId}.json`),
    text: read('text/en-GB.json'),
  };
}
