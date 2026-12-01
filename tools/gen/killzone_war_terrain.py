"""K11: the Extrasolar War's own ground (docs/KILLZONE.md, K11 'worlds with character').

Every world gets terrain of its own instead of the ancient set under a tint: Helghan's ice caps,
ash plains, rust deserts, the alien Kaznan jungle and its industrial sprawl; Vekta's farms,
forests, swamps and highlands; the moons' regolith and craters; Kerberos's rock and petrusite
seams in the void; and the stations' decks. Each terrain's yields, movement, defence and hazard
are data here, its colour goes through the skin (the art registry's placeholders) and its look
names the code-drawn pattern (src/render/art/placeholders.js). Imported by killzone-war.py.

Balance on paper (Matthew's rule): the yields follow what the ground is for, so a base on any
world can feed and build itself if it works its best hexes, and every hazard sits on ground
nobody needs to stand on for long.
- Ground a base lives on gives about 2 to 3 yield a hex (farmland 3 rations; industrial
  ground 2 industry; a mine terrace 3 industry but slow to cross), like base Atlas's best land.
- Rough ground costs a move and gives defence (craters, scrapyards, maintenance shafts +2 or
  +3), so a defender who digs into it is worth attacking around.
- Hazards: burster plants (10 damage, a 35% chance a turn) make the Kaznan jungle a place to
  cross, not to camp in; a hull breach (15 a turn) and irradiated wasteland (10) are worse, and
  hold nothing worth staying for. Urban sprawl gives +3 defence: cities are costly to storm.
"""

# id, name, text, yields, move cost, defence, look, ambient, extra fields
# Yields: food = Rations, production = Industry, gold = Credits.
HELGHAN = [
    ('polar_ice', 'Polar ice sheet', 'Helghan\'s ice caps: no rations, slow going, and blizzards blow here.', {}, 2, 0, 'ice', 'snow', {}),
    ('frozen_shore', 'Frozen shore', 'A rim of ice and black rock along the polar seas; some salvage in the floes.', {'production': 1}, 1, 0, 'frozen', 'snow', {}),
    ('sea_ice', 'Sea ice', 'Frozen sea: no ship can force a way through.', {}, 1, 0, 'seaice', 'snow', {'water': True, 'blocksShips': True, 'noCity': True, 'role': 'ocean'}),
    ('iceberg_sea', 'Iceberg sea', 'Cold water thick with bergs: slow for ships, good fishing for rations.', {'food': 1}, 2, 0, 'bergs', 'water', {'water': True, 'role': 'ocean'}),
    ('ash_plains', 'Ash plains', 'Grey ash over old lava: hardy crops for a ration and a little industry, but toxic to anyone without Helghast gear.', {'food': 1, 'production': 1}, 1, 0, 'ash', 'desert', {}),
    ('rust_desert', 'Rust desert', 'Red iron dust and dunes: scrap and salvage worth a little credit.', {'gold': 1}, 1, 0, 'rust', 'desert', {}),
    ('alien_jungle', 'Alien jungle', 'The Kaznan jungle: rich in rations and cover, but burster plants explode when troops pass.', {'food': 2}, 2, 2, 'alien', 'grass',
     {'hazard': {'damage': 10, 'chance': 35, 'cause': 'burster'}}),
    ('urban_sprawl', 'Urban sprawl', 'Pyrrhus-style blocks and towers: industry and credits, and +3 defence for whoever holds it.', {'production': 1, 'gold': 1}, 1, 3, 'urban', 'none', {}),
    ('industrial_ground', 'Industrial ground', 'Refineries, pipework and rail yards: the best industry on Helghan.', {'production': 2}, 1, 1, 'industrial', 'none', {}),
    ('scrapyard', 'Scrapyard', 'Fields of wrecked machines: credits from salvage and +2 cover, slow to cross.', {'production': 1, 'gold': 1}, 2, 2, 'scrap', 'none', {}),
    ('irradiated_wasteland', 'Irradiated wasteland', 'What a petrusite warhead leaves: nothing grows, and radiation burns 10 a turn.', {}, 1, 0, 'rad', 'none',
     {'hazard': {'damage': 10, 'cause': 'radiation'}, 'noCity': True}),
]
VEKTA = [
    ('farmland', 'Farmland', 'Vekta\'s fields: the richest rations in the war.', {'food': 3}, 1, 0, 'farm', 'grass', {}),
    ('woodland', 'Forest', 'Temperate forest: timber and cover.', {'food': 1, 'production': 1}, 1, 0, 'woodland', 'grass', {}),
    ('rainforest', 'Jungle', 'Vekta\'s warm equatorial jungle: rations, cover and slow going.', {'food': 2}, 1, 0, 'rainforest', 'grass', {}),
    ('swamp', 'Swamp', 'Wet lowland: slow, and a poor place to defend.', {'food': 1}, 2, -1, 'swamp', 'water', {}),
    ('highland', 'Highland', 'High moor and rock: industry, +2 defence, a move to climb.', {'production': 1}, 2, 2, 'highland', 'tundra', {}),
    ('beach', 'Beach', 'Sand by the sea: credits from the ports and an easy landing.', {'food': 1, 'gold': 1}, 1, -1, 'beach', 'desert', {}),
    ('city_sprawl', 'City sprawl', 'Vekta\'s suburbs and towns: industry and credits, +3 defence for the holder.', {'production': 1, 'gold': 1}, 1, 3, 'suburb', 'none', {}),
]
MOONS = [
    ('regolith', 'Regolith', 'Grey moon dust over rock: a little industry anywhere.', {'production': 1}, 1, 0, 'regolith', 'none', {}),
    ('crater', 'Crater', 'Crater rims give +3 cover; nothing much grows.', {'production': 1}, 1, 3, 'crater', 'none', {}),
    ('ice_field', 'Ice field', 'Frozen water to melt for rations; slow and slippery.', {'food': 2}, 2, 0, 'icefield', 'snow', {}),
    ('mine_terraces', 'Mine terraces', 'Stepped open-cast mines: the best industry off the home worlds.', {'production': 3}, 2, 1, 'terraces', 'none', {}),
    ('canyon', 'Canyon', 'A deep rift: three moves to cross and +3 defence for whoever holds it.', {'production': 1}, 3, 3, 'canyon', 'none', {}),
]
KERBEROS = [
    ('asteroid_rock', 'Asteroid rock', 'Bare rock under domes: industry for the mines.', {'production': 1}, 1, 0, 'rock', 'none', {}),
    ('petrusite_seam', 'Petrusite seam', 'Glowing petrusite in the rock: industry and credits.', {'production': 2, 'gold': 1}, 1, 0, 'seam', 'none', {}),
    ('debris', 'Debris field', 'Tethered wreckage between the rocks: a slow bridge with +1 cover.', {'gold': 1}, 2, 1, 'debris', 'none', {}),
    ('void', 'Void', 'Open space between the rocks: nothing can stand in it.', {}, 99, 0, 'void', 'none', {'impassable': True, 'noCity': True}),
]
STATIONS = [
    ('hangar_deck', 'Hangar deck', 'Open decks for dropships: the only place a station has room for vehicles.', {'production': 1}, 1, 0, 'hangar', 'none', {}),
    ('corridor', 'Corridor', 'Narrow passageways: +1 defence, no vehicles.', {}, 1, 1, 'corridor', 'none', {'noVehicles': True}),
    ('reactor_core', 'Reactor core', 'The station\'s heart: industry, +2 defence, no vehicles, no base.', {'production': 2}, 1, 2, 'reactor', 'none', {'noVehicles': True, 'noCity': True}),
    ('quarters', 'Quarters', 'Crew quarters and messes: rations and credits, no vehicles.', {'food': 1, 'gold': 1}, 1, 1, 'quarters', 'none', {'noVehicles': True}),
    ('cargo_hold', 'Cargo hold', 'Crates and gantries: credits and +2 cover, no vehicles.', {'gold': 2}, 1, 2, 'cargo', 'none', {'noVehicles': True}),
    ('hull_breach', 'Hull breach', 'Torn open to space: vacuum hurts 15 a turn; no vehicles, no base.', {}, 1, 0, 'breach', 'none',
     {'noVehicles': True, 'noCity': True, 'hazard': {'damage': 15, 'cause': 'vacuum'}}),
    ('maintenance_shaft', 'Maintenance shaft', 'Crawlways between decks: slow, +3 defence, no vehicles.', {}, 2, 3, 'shaft', 'none', {'noVehicles': True}),
    ('bulkhead', 'Bulkhead', 'Solid wall: nothing passes.', {}, 99, 0, 'bulkhead', 'none', {'impassable': True, 'noCity': True}),
]
ALL = HELGHAN + VEKTA + MOONS + KERBEROS + STATIONS

# The Killzone palettes (Helghan rust, ash and ice; Vekta's greens; lunar greys; station steel),
# through the skin's placeholders so a skin can recolour any of them.
COLOURS = {
    'polar_ice': '#d6e2e8', 'frozen_shore': '#8e9ea6', 'sea_ice': '#b9cdd6', 'iceberg_sea': '#3b5866',
    'ash_plains': '#6f6a66', 'rust_desert': '#9a5130', 'alien_jungle': '#3e5b3a', 'urban_sprawl': '#5a5654',
    'industrial_ground': '#5f4a3e', 'scrapyard': '#6b5a49', 'irradiated_wasteland': '#6f7a3a',
    'farmland': '#8da24a', 'woodland': '#4f7a3e', 'rainforest': '#3f7a45', 'swamp': '#5a6b4f', 'highland': '#7c7f63',
    'beach': '#cdb989', 'city_sprawl': '#8a8a84',
    'regolith': '#8f8f8a', 'crater': '#77756f', 'ice_field': '#c3cfd3', 'mine_terraces': '#8a7d6a', 'canyon': '#5e5953',
    'asteroid_rock': '#6e6256', 'petrusite_seam': '#5d4f63', 'debris': '#5b5650', 'void': '#0d1017',
    'hangar_deck': '#6d757d', 'corridor': '#59616a', 'reactor_core': '#4d5f6e', 'quarters': '#6f6a62', 'cargo_hold': '#6a6355',
    'hull_breach': '#1a1f2a', 'maintenance_shaft': '#4a4f55', 'bulkhead': '#2c3036',
    # Vekta's seas are a little greener and Helghan's a little greyer than the ancient blue.
    'coast': '#3f6f86', 'ocean': '#24465c',
}

# Every land terrain a builder can work: works go anywhere solid but the void, walls and cores.
NOT_BUILDABLE = {'sea_ice', 'iceberg_sea', 'void', 'bulkhead', 'reactor_core', 'hull_breach'}
LAND = [t[0] for t in ALL if not t[8].get('water') and not t[8].get('impassable')]
BUILDABLE = [t for t in LAND if t not in NOT_BUILDABLE]
# Ground that feeds: farms may go here.
FARMABLE = ['farmland', 'woodland', 'rainforest', 'swamp', 'beach', 'alien_jungle', 'ice_field', 'frozen_shore', 'ash_plains', 'regolith', 'quarters']

# Blizzards blow over the polar ground (Vekta's and Helghan's), toxic ash burns on Helghan's plains.
POLAR = ['polar_ice', 'frozen_shore']
TOXIC = ['ash_plains', 'rust_desert']


def entries(names):
    out = []
    for (tid, name, text, yields, move, defence, look, ambient, extra) in ALL:
        e = {'id': tid, 'nameKey': f'terrain.{tid}.name', 'descriptionKey': f'terrain.{tid}.text', 'yields': yields, 'moveCost': move,
             'defence': defence, 'art': f'terrain.{tid}', 'look': look, 'ambient': ambient,
             'mapgen': {'role': extra.get('role', 'land')}}
        for k in ('water', 'impassable', 'blocksShips', 'noVehicles', 'noCity', 'hazard'):
            if k in extra:
                e[k] = extra[k]
        if not extra.get('water') and not extra.get('impassable'):
            e['allowsHills'] = True
        out.append(e)
        names[f'terrain.{tid}.name'] = name
        names[f'terrain.{tid}.text'] = text
    return out


# Every terrain a Killzone map may use, by id, with the flags the map builder needs (the war's
# own and the few base ones it keeps: coast, ocean, lake and mountain).
BY_ID = {t[0]: dict(t[8]) for t in ALL}
BY_ID.update({'coast': {'water': True}, 'ocean': {'water': True}, 'lake': {'water': True}, 'mountain': {'impassable': True}})

# What each world's ground is like (the briefing and the Reference read these).
WORLD_TEXT = {
    'world.vekta.terrain': 'Farmland round Vekta City, forests and highlands to the north, a jungle and swamp belt on the equator, beaches on every coast and polar ice at both ends, where blizzards blow one turn in four (sight -1, moves -1, 5 frostbite).',
    'world.helghan.terrain': 'Pyrrhus\'s urban sprawl (+3 defence) in the ash plains, which burn anyone without Helghast gear; rust deserts and scrapyards, the Kaznan jungle on the equator (burster plants: 10 damage, often), ice caps whose blizzards blow one turn in three, sea ice no ship can cross, and the Akmir and Nilfrost oil rigs out in the iceberg seas.',
    'world.halcyon.terrain': 'Regolith and craters (+3 defence on a rim), ice fields at the poles for rations, canyons that take three moves to cross, and open-cast mine terraces (3 industry). Low gravity: jump troops move +1.',
    'world.morrow.terrain': 'Regolith cut by deep canyons, penal mine terraces (3 industry) and craters. The air is thin: anyone not raised on Helghan fights at -2 and heals 10 less.',
    'world.kerberos.terrain': 'Domed rocks and glowing petrusite seams in the void, joined only by debris bridges (+1 cover, slow): lose a bridge and the front splits.',
    'world.bastion.terrain': 'Rooms round a reactor core: hangar decks (the only place vehicles fit), corridors, quarters and cargo holds (+2 cover), maintenance shafts (+3, slow) and hull breaches open to space (15 damage a turn).',
    'world.ardent.terrain': 'Rooms round a reactor core: hangar decks (the only place vehicles fit), corridors, quarters and cargo holds (+2 cover), maintenance shafts (+3, slow) and hull breaches open to space (15 damage a turn).',
    'world.midway.terrain': 'A neutral relay of rooms round a reactor core: hangar decks for vehicles, corridors, quarters, cargo holds, shafts and hull breaches.',
}
