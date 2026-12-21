// The city panel: yields, citizens, what it builds, buying, faith purchases.
// Split out of src/ui/game.js (graphics overhaul G1) with no change in behaviour:
// everything the game screen shares comes in through `g` (see game.js).

import { housingOf, knows, foodToGrow, districtAdjacency, districtProblem, bestDistrictTile, districtLimit, specialtyCount, buildOptions, itemCost, borderCost, buyPrice, adjacencyBonus, buildingDef, faithPrice, cityStrength, cityHasWalls, cityHpMax, loyaltyChange, governorIn, districtPoints, workSlotsOf, worksIn } from '../../sim/index.js';
import { describeItem, itemIcon } from '../hud/itemInfo.js';
import { attachTooltip } from '../hud/tooltip.js';
import { el, fill, knownWorld, rankOptions, fmt, signed, workTitle } from '../hud/shared.js';
import { icon } from '../hud/icons.js';
import { adjacencyLines, adjacencyTotal } from '../hud/districtText.js';

// Which city tab is open, kept as you move between cities.
let cityTab = 'production';

export function createCityDrawer(g) {
  /** December 2026: the city's great work slots, filled and empty, and the tourism they earn. */
  function greatWorksList(world, c) {
    if (!g.ruleset.tuning?.greatWorks) return null;
    const slots = workSlotsOf(world, g.ruleset, c);
    const total = Object.values(slots).reduce((n, k) => n + k, 0);
    if (!total) return null;
    const held = worksIn(world, c.id);
    const rows = [];
    for (const [kind, n] of Object.entries(slots)) {
      const here = held.filter((w) => w.slot === kind);
      for (let i = 0; i < n; i += 1) {
        const w = here[i];
        rows.push(el(g.doc, 'li', { class: w ? '' : 'muted' }, w ? `${workTitle(g.tt, g.ruleset, w)} (${g.tt(`greatWork.kind.${w.kind}`)})` : g.tt('greatWork.empty', { kind: g.tt(`greatWork.kind.${kind}`) })));
      }
    }
    const tour = held.reduce((n, w) => n + (g.ruleset.tuning.greatWorks.tourism?.[w.kind] ?? 0), 0);
    const stored = c.capital ? Object.values(world.greatWorks?.works ?? {}).filter((w) => w.faction === c.faction && !w.city) : [];
    return el(g.doc, 'div', { class: 'great-works', dataset: { field: 'great-works' } },
      el(g.doc, 'h3', {}, g.tt('greatWork.section')),
      el(g.doc, 'ul', {}, ...rows),
      el(g.doc, 'p', { class: 'muted small' }, g.tt('greatWork.tourism', { n: tour })),
      stored.length ? el(g.doc, 'p', { class: 'muted small' }, g.tt('greatWork.stored', { list: stored.map((w) => workTitle(g.tt, g.ruleset, w)).join(', ') })) : null);
  }

  /** Buttons to buy things with faith in this city (missionaries, faithPurchase buildings). */
  function faithBuys(c, world) {
    const items = [{ kind: 'unit', id: 'missionary' }, ...Object.keys(g.ruleset.buildings ?? {}).map((id) => ({ kind: 'building', id }))];
    return items.map((item) => {
      const price = g.ruleset.beliefs ? faithPrice(world, g.ruleset, c, item) : null;
      if (price === null || (item.kind === 'building' && !canBuildHere(world, c, item))) return null;
      const label = item.kind === 'unit' ? g.ruleset.text[g.ruleset.units[item.id].nameKey] : g.ruleset.text[g.ruleset.buildings[item.id].nameKey];
      return el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { faithBuy: item.id }, disabled: (g.v.stocks?.faith ?? 0) < price,
        onclick: () => g.cityCmd({ type: 'buyWithFaith', item }) }, g.tt('city.buyFaith', { item: label, price }));
    }).filter(Boolean);
  }

  // Loyalty and the city's governor (docs/DEPTH.md 4 and 6).
  function loyaltyLine(c) {
    const full = g.state.cities?.[c.id];
    const gov = governorIn(g.state, c.id);
    const govText = gov ? g.tt(gov.establishing > 0 ? 'city.governorSettling' : 'city.governor', { name: g.ruleset.text[g.ruleset.governors?.[gov.id]?.nameKey] ?? gov.id, n: gov.establishing }) : null;
    if (!g.ruleset.tuning?.loyalty || !full || c.capital) return govText ? el(g.doc, 'p', { class: 'small', dataset: { field: 'city-governor' } }, govText) : null;
    const ch = loyaltyChange(g.state, g.ruleset, full);
    const why = Object.entries(ch.parts).filter(([, v]) => v).map(([k, v]) => g.tt(`loyalty.${k}`, { n: signed(v) })).join(', ');
    return el(g.doc, 'p', { class: `small${(full.loyalty ?? 100) < 50 ? ' warn' : ''}`, dataset: { field: 'city-loyalty' }, title: why },
      g.tt('city.loyalty', { n: Math.floor(full.loyalty ?? 100), change: signed(ch.total) }), govText ? ` · ${govText}` : '');
  }

  // D2: housing beside food: how many it houses, and whether that is slowing growth.
  function housingLine(world, c) {
    const h = housingOf(world, g.ruleset, c);
    if (!h) return null;
    const room = Math.floor(h.total) - c.pop;
    const key = room >= 2 ? 'city.housing' : room >= 1 ? 'city.housingHalf' : room >= -4 ? 'city.housingQuarter' : 'city.housingNone';
    return el(g.doc, 'p', { class: `city-housing${room < 2 ? ' warn' : ''}`, dataset: { field: 'city-housing' } }, g.tt(key, { housing: fmt(h.total), pop: c.pop }));
  }
  const canBuildHere = (world, c, item) => buildOptions(world, g.ruleset, c).some((o) => o.kind === item.kind && o.id === item.id);

  function mood(a) {
    if (!a) return null;
    const p = a.threshold?.yieldPercent ?? 0;
    const key = p > 0 ? 'city.mood.happy' : p === 0 ? 'city.mood.content' : a.threshold?.rebels ? 'city.mood.revolt' : 'city.mood.unhappy';
    return el(g.doc, 'p', { class: `mood${p < 0 ? ' bad' : p > 0 ? ' good' : ''}`, dataset: { field: 'amenities' } },
      `${a.need > 0 ? g.tt('city.amenities', { balance: signed(a.balance), have: a.have + a.luxuries, need: a.need }) : g.tt('city.amenitiesNone', { have: a.have + a.luxuries })} · ${g.tt(key, { p })}`);
  }

  /** Built buildings and wonders, each with what it adds here; adjacency shown in words, not only in a tooltip. */
  function buildingList(c) {
    if (!c.buildings.length) return el(g.doc, 'p', { class: 'muted small' }, g.tt('city.noBuildings'));
    const world = knownWorld(g.v);
    return el(g.doc, 'ul', { class: 'built', dataset: { field: 'buildings' } }, ...c.buildings.map((b) => {
      const def = buildingDef(g.ruleset, b);
      const adj = adjacencyBonus(world, g.ruleset, c, b).filter((a) => a.rule);
      const extra = adj.map((a) => g.tt('city.adjacency', { n: a.amount, yield: g.tt(`yield.${a.yield}`), count: a.count })).join(', ');
      const tip = [g.ruleset.text[def?.descriptionKey], extra].filter(Boolean).join(' ');
      return el(g.doc, 'li', { title: tip, dataset: { building: b } },
        el(g.doc, 'span', { class: 'name' }, g.ruleset.text[def?.nameKey] ?? b),
        extra ? el(g.doc, 'span', { class: 'adjacency' }, ` (${extra})`) : null);
    }));
  }

  /** D6: the Districts tab: each district with its adjacency and buildings, then what could still go. */
  function districtsTab(c) {
    const world = knownWorld(g.v);
    const rs = g.ruleset;
    const nm = (def, id) => rs.text[def?.nameKey] ?? id;
    const options = buildOptions(world, rs, c);
    const out = [el(g.doc, 'p', { class: 'muted small', dataset: { field: 'district-limit' } }, g.tt('city.districtLimit', { used: specialtyCount(rs, c), limit: districtLimit(rs, c) }))];
    const gpLine = (city, d) => {
      const pts = Object.entries(districtPoints(rs, city, d));
      return pts.length ? el(g.doc, 'p', { class: 'small', dataset: { field: 'great-points' } }, g.tt('city.districtGreatPoints', { list: pts.map(([k, n]) => `+${n} ${rs.text[`gpkind.${k}`] ?? g.tt(`gpkind.${k}`)}`).join(', ') })) : null;
    };
    const items = (c.districts ?? []).map((d) => {
      const def = rs.districts?.[d.id];
      const base = def?.replaces ?? d.id;
      const inHere = (b) => { const h = rs.buildings?.[b]?.district; return h === d.id || h === base; };
      const built = c.buildings.filter(inHere);
      const can = options.filter((o) => o.kind === 'building' && inHere(o.id));
      const adj = districtAdjacency(world, rs, c, d.id, d.tile);
      const state = d.pillaged ? g.tt('city.districtPillaged') : d.built ? null : g.tt('city.districtPlanned');
      return el(g.doc, 'li', { class: `district-row${d.pillaged ? ' pillaged' : ''}`, dataset: { district: d.id } },
        el(g.doc, 'div', { class: 'district-head' }, el(g.doc, 'strong', {}, nm(def, d.id)), state ? el(g.doc, 'span', { class: 'muted small' }, ` (${state})`) : null,
          el(g.doc, 'span', { class: 'adjacency' }, ` ${adjacencyTotal(g.tt, adj.total)}`)),
        adj.parts.length ? el(g.doc, 'p', { class: 'muted small' }, adjacencyLines(rs, g.tt, adj.parts).map((l) => l.text).join(' · ')) : null,
        gpLine(c, d),
        el(g.doc, 'p', { class: 'small' }, g.tt('city.districtBuilt', { list: built.length ? built.map((b) => nm(rs.buildings[b], b)).join(', ') : g.tt('city.districtNothing') })),
        can.length ? el(g.doc, 'p', { class: 'small muted' }, g.tt('city.districtCan', { list: can.map((o) => nm(rs.buildings[o.id], o.id)).join(', ') })) : null);
    });
    out.push(items.length ? el(g.doc, 'ul', { class: 'district-list', dataset: { field: 'district-list' } }, ...items) : el(g.doc, 'p', { class: 'muted small' }, g.tt('city.noDistricts')));
    // What could still be placed, with what its best tile would earn (choose it in Production).
    const next = Object.entries(rs.districts ?? {}).filter(([id]) => !districtProblem(world, rs, c, id)).map(([id, def]) => {
      const t = bestDistrictTile(world, rs, c, id);
      return t < 0 ? null : el(g.doc, 'li', { dataset: { districtNext: id } }, el(g.doc, 'strong', {}, nm(def, id)), ` ${adjacencyTotal(g.tt, districtAdjacency(world, rs, c, id, t).total)}`);
    }).filter(Boolean);
    out.push(el(g.doc, 'h3', {}, g.tt('city.districtsNext')));
    out.push(next.length ? el(g.doc, 'ul', { class: 'can-build' }, ...next) : el(g.doc, 'p', { class: 'muted small' }, g.tt('city.noneAvailable')));
    return out;
  }

  function renderCityDrawer(c) {
    const card = g.$('[data-field="unit-card"]');
    const actions = g.$('[data-field="actions"]');
    const y = g.yieldsOf(c);
    const world = knownWorld(g.v);
    const need = foodToGrow(c.pop, g.ruleset.tuning);
    const growIn = y.surplus > 0 ? Math.ceil((need - c.food) / y.surplus) : null;
    const growth = y.surplus < 0 ? g.tt('city.starving') : growIn ? g.tt('city.grows', { n: growIn }) : g.tt('city.growsNever');
    const head = c.queue[0];
    const prod = Math.max(1, y.total.production);
    const price = head ? buyPrice(g.ruleset, c, world) : null;
    const options = rankOptions(g.v, g.ruleset, c, g.tt);
    const borderIn = Math.max(1, Math.ceil((borderCost(c, g.ruleset.tuning) - c.culture) / Math.max(0.1, y.total.culture)));
    const focuses = Object.values(g.ruleset.focuses ?? {});

    // The city screen (graphics overhaul G8, docs/OVERHAUL.md 5.3): a parchment panel beside the live
    // map, with previous and next city, the city at a glance, and three tabs.
    const mine = g.myCities();
    const at = mine.findIndex((x) => x.id === c.id);
    const step = (d) => { const nxt = mine[(at + d + mine.length) % mine.length]; if (nxt) g.openCityDrawer(nxt.id, { centre: true, keepTab: true }); };
    const tabButton = (id) => el(g.doc, 'button', { type: 'button', role: 'tab', class: `city-tab${cityTab === id ? ' on' : ''}`, dataset: { cityTab: id }, 'aria-selected': String(cityTab === id), onclick: () => { cityTab = id; g.render(); } }, g.tt(`city.tab.${id}`));
    const yieldChip = (k, value) => el(g.doc, 'span', { class: `city-y ${k}` }, icon(g.doc, k, { size: 16 }), el(g.doc, 'span', {}, value));
    const queueRows = c.queue.map((item, i) => el(g.doc, 'li', { dataset: { queueIndex: String(i) } },
      el(g.doc, 'span', { class: 'name' }, `${i + 1}. ${g.itemName(item)}`),
      el(g.doc, 'span', { class: 'queue-arrows' },
        el(g.doc, 'button', { type: 'button', class: 'icon-btn', disabled: i === 0, 'aria-label': g.tt('city.queueUp', { item: g.itemName(item) }), dataset: { queueUp: String(i) }, onclick: () => g.cityCmd({ type: 'moveQueueItem', index: i, to: i - 1 }) }, '▲'),
        el(g.doc, 'button', { type: 'button', class: 'icon-btn', disabled: i === c.queue.length - 1, 'aria-label': g.tt('city.queueDown', { item: g.itemName(item) }), dataset: { queueDown: String(i) }, onclick: () => g.cityCmd({ type: 'moveQueueItem', index: i, to: i + 1 }) }, '▼'),
        el(g.doc, 'button', { type: 'button', class: 'icon-btn', 'aria-label': g.tt('city.queueRemove', { item: g.itemName(item) }), dataset: { queueRemove: String(i) }, onclick: () => g.cityCmd({ type: 'removeQueueItem', index: i }) }, '✕'))));
    // The production list (December 2026): grouped like Civ VI's panel (districts, buildings,
    // wonders, units), each row with what it gives and its turns, the full detail on hover, and the
    // single best pick for this city marked Suggested with the reason.
    const best = options[0];
    const row = (o) => {
      const info = describeItem(world, g.ruleset, c, o.item, g.tt, o.turns);
      const pick = el(g.doc, 'button', { type: 'button', class: `choose-item${head?.id === o.item.id ? ' current' : ''}${o === best ? ' suggested' : ''}`, dataset: { item: o.item.id, kind: o.item.kind },
        onclick: () => (g.placesOnTile(o.item) ? g.startPlacement(o.item, 'setProduction') : g.cityCmd({ type: 'setProduction', item: o.item })) },
      el(g.doc, 'span', { class: 'name' }, icon(g.doc, itemIcon(g.ruleset, o.item), { size: 16 }), g.itemName(o.item)),
      el(g.doc, 'span', { class: 'turns' }, icon(g.doc, 'turn', { size: 16 }), String(o.turns)),
      el(g.doc, 'span', { class: 'gives' }, ...info.chips.map((ch) => el(g.doc, 'span', { class: 'chip' }, icon(g.doc, ch.icon, { size: 16 }), ch.text))),
      el(g.doc, 'span', { class: 'reason' }, o === best ? g.tt('prod.suggested', { reason: o.reason }) : (info.blurb || o.reason)));
      attachTooltip(pick, () => ({ title: info.title, lines: [...(info.blurb ? [{ text: info.blurb, muted: true }] : []), ...info.lines, { text: o.reason, muted: true }] }));
      return el(g.doc, 'li', {}, pick, el(g.doc, 'div', { class: 'choose-side' },
        el(g.doc, 'button', { type: 'button', class: 'queue-add', 'aria-label': g.tt('city.queueAdd', { item: g.itemName(o.item) }), title: g.tt('city.queueAdd', { item: g.itemName(o.item) }), onclick: () => (g.placesOnTile(o.item) ? g.startPlacement(o.item, 'queueProduction') : g.cityCmd({ type: 'queueProduction', item: o.item })) }, '+'),
        // K8: what this item is and does, in the reference screen (click or tap).
        el(g.doc, 'button', { type: 'button', class: 'queue-add ref-info', dataset: { refItem: `${o.item.kind}:${o.item.id}` }, 'aria-label': g.tt('ref.about', { item: g.itemName(o.item) }), title: g.tt('ref.about', { item: g.itemName(o.item) }), onclick: () => g.openReference({ kind: o.item.kind, id: o.item.id }) }, '?')));
    };
    const GROUPS = ['repair', 'district', 'building', 'wonder', 'unit'];
    const chooseList = (list) => el(g.doc, 'div', { class: 'choose-groups', dataset: { field: 'options' } }, ...GROUPS.map((kind) => {
      const inGroup = list.filter((o) => o.item.kind === kind);
      if (!inGroup.length) return null;
      // Inside a group, cheapest first (as in Civ VI), so the list reads the same each turn.
      inGroup.sort((a, b) => a.turns - b.turns || g.itemName(a.item).localeCompare(g.itemName(b.item)));
      return el(g.doc, 'section', { class: 'choose-group', dataset: { group: kind } },
        el(g.doc, 'h4', {}, g.tt(`prod.group.${kind}`), el(g.doc, 'span', { class: 'muted' }, ` ${inGroup.length}`)),
        el(g.doc, 'ul', { class: 'choose' }, ...inGroup.map(row)));
    }));

    // K3: your command posts on this world (works with war.deploy), for buying units to the front.
    const commandPosts = () => Object.entries(g.v.map?.works ?? {}).filter(([t, wk]) => {
      const imp = g.v.map.improvement?.[Number(t)];
      return wk.faction === g.human && imp >= 0 && g.ruleset.improvements?.[g.v.map.improvementIds[imp]]?.war?.deploy;
    }).map(([t]) => Number(t)).sort((a, b) => a - b);
    const production = [
      el(g.doc, 'div', { class: 'city-building' },
        el(g.doc, 'p', { dataset: { field: 'building' } }, head
          ? g.tt('city.building', { item: g.itemName(head), n: Math.max(1, Math.ceil((itemCost(g.ruleset, head, world, c) - c.progress) / prod)) })
          : g.tt('city.buildingNothing')),
        head && price > 0 ? el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'buy' }, disabled: (g.v.stocks?.gold ?? 0) < price, onclick: () => g.cityCmd({ type: 'buyItem' }) }, icon(g.doc, 'gold', { size: 16 }), g.tt('city.buy', { price })) : null,
        // K3: buy a unit straight to one of your command posts on this world.
        ...(head?.kind === 'unit' && price !== null ? commandPosts().map((t, i) => el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: `buy-deploy-${i}` }, disabled: (g.v.stocks?.gold ?? 0) < price,
          onclick: () => g.cityCmd({ type: 'buyItem', deploy: t }) }, icon(g.doc, 'gold', { size: 16 }), g.tt('city.buyDeploy', { price, n: i + 1 }))) : []),
        ...faithBuys(c, world)),
      c.queue.length > 1 ? el(g.doc, 'h3', {}, g.tt('city.queueTitle')) : null,
      c.queue.length > 1 ? el(g.doc, 'ol', { class: 'city-queue', dataset: { field: 'queue' } }, ...queueRows) : null,
      el(g.doc, 'h3', {}, g.tt('city.choose')),
      best ? el(g.doc, 'button', { type: 'button', class: 'btn small suggest-pick', dataset: { action: 'suggested-pick' },
        onclick: () => (g.placesOnTile(best.item) ? g.startPlacement(best.item, 'setProduction') : g.cityCmd({ type: 'setProduction', item: best.item })) },
      icon(g.doc, itemIcon(g.ruleset, best.item), { size: 16 }), el(g.doc, 'span', {}, g.tt('prod.suggestedPick', { item: g.itemName(best.item), reason: best.reason }))) : null,
      chooseList(options),
    ];
    const canAlsoBuild = options.filter((o) => o.item.kind !== 'unit');
    const buildingsTab = [
      el(g.doc, 'h3', {}, g.tt('city.buildings')),
      buildingList(c),
      greatWorksList(world, c),
      el(g.doc, 'h3', {}, g.tt('city.available')),
      canAlsoBuild.length ? el(g.doc, 'ul', { class: 'can-build' }, ...canAlsoBuild.map((o) => el(g.doc, 'li', {}, el(g.doc, 'strong', {}, g.itemName(o.item)), ` ${o.reason}`)))
        : el(g.doc, 'p', { class: 'muted small' }, g.tt('city.noneAvailable')),
    ];
    const citizens = [
      el(g.doc, 'h3', {}, g.tt('city.focus')),
      el(g.doc, 'div', { class: 'focus', role: 'group' }, ...focuses.map((f) => el(g.doc, 'button', {
        type: 'button', class: `btn small${c.focus === f.id ? ' primary' : ''}`, dataset: { focus: f.id }, 'aria-pressed': String(c.focus === f.id),
        onclick: () => g.cityCmd({ type: 'setFocus', focus: f.id }),
      }, g.ruleset.text[f.nameKey] ?? f.id))),
      Object.keys(c.specialists ?? {}).length ? el(g.doc, 'p', { class: 'muted small', dataset: { field: 'specialists' } },
        g.tt('city.specialists', { list: Object.entries(c.specialists).map(([k, n]) => `${n} ${g.tt(`yield.${k}`)}`).join(', ') })) : null,
      el(g.doc, 'p', { class: 'small' }, g.tt('city.citizensNote')),
      el(g.doc, 'p', { class: 'muted small' }, g.tt('city.border', { n: borderIn })),
      el(g.doc, 'p', { class: 'muted small' }, g.tt('city.lockHint')),
    ];

    fill(card, ...[
      el(g.doc, 'div', { class: 'city-head' },
        el(g.doc, 'button', { type: 'button', class: 'icon-btn city-step', dataset: { action: 'city-prev' }, disabled: mine.length < 2, 'aria-label': g.tt('city.prev'), title: g.tt('city.prev'), onclick: () => step(-1) }, '◀'),
        el(g.doc, 'h2', {}, c.name),
        el(g.doc, 'button', { type: 'button', class: 'icon-btn city-step', dataset: { action: 'city-next' }, disabled: mine.length < 2, 'aria-label': g.tt('city.next'), title: g.tt('city.next'), onclick: () => step(1) }, '▶'),
        el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'close-city' }, onclick: () => g.select(null) }, g.tt('city.close'))),
      el(g.doc, 'div', { class: 'city-yields', title: [g.tt('city.production', { n: fmt(y.total.production) }), g.tt('city.gold', { n: fmt(y.total.gold) }), g.tt('city.science', { n: fmt(y.total.science) }), g.tt('city.culture', { n: fmt(y.total.culture) }), g.tt('city.faith', { n: fmt(y.total.faith) })].join(', ') },
        yieldChip('production', fmt(y.total.production)), yieldChip('gold', fmt(y.total.gold)), yieldChip('science', fmt(y.total.science)), yieldChip('culture', fmt(y.total.culture)), yieldChip('faith', fmt(y.total.faith))),
      el(g.doc, 'div', { class: 'city-status' },
        el(g.doc, 'p', { class: 'city-pop' }, g.tt('city.pop', { pop: c.pop })),
        el(g.doc, 'p', { class: 'city-food', dataset: { field: 'city-food' } }, `${g.tt('city.food', { rate: signed(y.surplus) })} (${growth})`),
        housingLine(world, c),
        mood(y.amenities),
        loyaltyLine(c),
        el(g.doc, 'p', { class: 'muted small', dataset: { field: 'city-hp' } }, g.tt('city.hp', { hp: c.hp ?? cityHpMax(g.ruleset, c), max: cityHpMax(g.ruleset, c), strength: cityStrength(world, g.ruleset, c) }))),
      cityHasWalls(g.ruleset, c) ? el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: 'shoot' }, disabled: c.shotTurn === g.v.turn,
        onclick: () => { g.shootingCity = c.id; g.toast(g.tt('city.shootPick', { n: g.ruleset.tuning?.combat?.cityRange ?? 2 })); } },
      c.shotTurn === g.v.turn ? g.tt('city.shot') : g.tt('city.shoot', { n: g.ruleset.tuning?.combat?.cityRange ?? 2 })) : null,
      // D4: an Encampment (or the Oppidum) shoots from its own tile once walls are known.
      ...(c.districts ?? []).filter((d) => d.built && !d.pillaged && g.ruleset.districts?.[d.id]?.shoots && knows(world, g.human, g.ruleset.buildings?.walls?.requires?.tech)).map((d) => el(g.doc, 'button', { type: 'button', class: 'btn small', dataset: { action: `shoot-${d.id}` }, disabled: d.shotTurn === g.v.turn,
        onclick: () => { g.shootingCity = { city: c.id, from: d.tile }; g.toast(g.tt('city.shootPick', { n: g.ruleset.tuning?.combat?.cityRange ?? 2 })); } }, g.tt('district.shoot', { district: g.ruleset.text[g.ruleset.districts[d.id].nameKey] ?? d.id }))),
      el(g.doc, 'div', { class: 'city-tabs', role: 'tablist' }, tabButton('production'), Object.keys(g.ruleset.districts ?? {}).length > 1 ? tabButton('districts') : null, tabButton('buildings'), tabButton('citizens')),
      el(g.doc, 'div', { class: 'city-tabpanel', role: 'tabpanel', dataset: { cityPanel: cityTab } }, ...(cityTab === 'buildings' ? buildingsTab : cityTab === 'citizens' ? citizens : cityTab === 'districts' ? districtsTab(c) : production)),
    ].filter(Boolean));
    fill(actions, );
    g.$('[data-field="hint"]').textContent = '';
  }

  /** Open on a tab (a city opens on Production unless you step between cities). */
  const setCityTab = (id) => { cityTab = id; };

  return { faithBuys, canBuildHere, mood, buildingList, renderCityDrawer, setCityTab };
}
