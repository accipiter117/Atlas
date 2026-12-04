// Plain names for animations and directions, shared by the workshop's panels.

const WORDS = { E: 'east', S: 'south', W: 'west', N: 'north' };
/** 'SE' becomes 'South-east', 'NNE' becomes 'North-north-east'. */
export const dirName = (n) => { const w = [...n].map((c) => WORDS[c]); const t = w.length === 3 ? `${w[0]}-${w[1]}-${w[2]}` : w.join('-'); return t[0].toUpperCase() + t.slice(1); };
export const ANIM_NAMES = { idle: 'Idle', walk: 'Walk', shoot: 'Shoot', attack: 'Attack', hurt: 'Hurt', death: 'Death', rise: 'Rise', dive: 'Dive', run: 'Run', charge: 'Charge', reload: 'Reload', prone: 'Go prone', crawl: 'Crawl' };
