// Which key does what, in one place. Inside the game each action goes by the key it first had; MOVED turns the key you press into that action.
// The picture of the keyboard under Settings is drawn from the same list, so change a key here and change it in KEYROWS below.
// MATTHEW'S KEYS. Ask him before changing, adding or taking away any key, and wait for his yes. He has had to put this right twice.
'use strict';
const MOVED = { Digit8: '' }; // bottles are on the wheel (hold Q), with no key of their own
const actionOf = code => MOVED[code] ?? code;
// [what is on the key, what it does, which kind, how wide]. Kinds: m moving, f fighting, y yourself, g gear and seeing, o the game itself, nothing is a free key
const KEYROWS = [
  [['`', 'Fire mode', 'f'], ['1', 'Main gun', 'f'], ['2', 'Special', 'f'], ['3', 'Side arm', 'f'], ['4', 'Gadget', 'g'], ['5', 'Grenades', 'f'], ['6', 'Smoke, tricks', 'f'], ['7', 'Glow, flares', 'g'], ['8'], ['9'], ['0'], ['-', 'Camera out', 'g'], ['=', 'Camera in', 'g']],
  [['Tab', 'Pack, as B', 'y', 6], ['Q', 'Last gun', 'f'], ['W', 'Forward', 'm'], ['E', 'Aim', 'f'], ['R', 'Reload', 'f'], ['T', 'Torch', 'g'], ['Y', 'Laser', 'f'], ['U', 'Gun parts', 'f'], ['I', 'Pass the time', 'y'], ['O', 'Orders', 'f'], ['P', 'Pause', 'o'], ['Esc', 'Pause', 'o', 6]],
  [['', '', '', 7], ['A', 'Left', 'm'], ['S', 'Back', 'm'], ['D', 'Right', 'm'], ['F', 'Use, take down', 'y'], ['G', 'Roll', 'm'], ['H', 'Heal', 'y'], ['J', 'Eat, drink', 'y'], ['K', 'Mask and hood', 'g'], ['L', 'Full screen', 'o'], ['Enter', 'Fire', 'f', 9]],
  [['Shift', 'Run', 'm', 5], ['\\', 'Swap shoulder', 'g'], ['Z', 'Lay a mine', 'f'], ['X', 'Gas mask', 'y'], ['C', 'Crouch', 'm'], ['V', 'First or third person', 'g'], ['B', 'Bag', 'y'], ['N', 'Goggles', 'g'], ['M', 'Map, handheld', 'g'], ['Arrows', 'Look', 'g', 15]],
  [['Space', 'Jump, climb, get up', 'm', 20], ['Left click', 'Fire', 'f', 10], ['Right click', 'Aim, or guard', 'f', 10], ['Scroll', 'Next gun, or zoom', 'f', 12]] ];
const KEYMORE = [
  ['Tap twice', [['W', 'Quick pace, and again for easy'], ['A or D', 'Hold the second to sprint that way'], ['Shift', 'Stand up from a crouch'], ['T', 'Your next torch'], ['O', 'Call back whoever is walking with you'], ['K', 'The hood by itself, if you wear a mask as well']]],
  ['Hold', [['C', 'Lie flat'], ['Q', 'The equipment wheel. Bottles are on it'], ['5, 6, 7', 'Scroll to choose, let go to throw']]],
  ['At a sprint', [['C', 'Slide'], ['G', 'Dive']]],
  ['No key needed', [['Cover', 'Crouch behind something low, or stop beside a wall with your gun out. Aim or fire to come out']]] ];
const CONTROLS = (() => {
  const E = (t, c, p, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; if (p) p.append(e); return e; }, st = E('style'); st.textContent = `
#ctl{position:fixed;inset:0;z-index:30;background:#0a0b0a;overflow:auto;display:flex;flex-direction:column;padding:clamp(10px,3vh,30px) clamp(12px,3vw,44px);scrollbar-width:thin}#ctl[hidden]{display:none}
#ctl header{display:flex;align-items:center;gap:22px;flex-wrap:wrap;margin:0 auto 12px;width:min(1240px,100%)}#ctl h2{margin:0;font-size:36px;line-height:1;font-weight:800;color:var(--ink);flex:1}#ctl header span{font-size:18px;color:#c9c2ae;display:flex;align-items:center;gap:7px}#ctl header i{width:14px;height:14px;background:var(--k);border-top:3px solid var(--e)}
#ctl .kb{width:min(1240px,100%);margin:0 auto;display:grid;gap:5px}#ctl .kr{display:grid;grid-template-columns:repeat(52,minmax(0,1fr));column-gap:0}#ctl .k{margin-right:5px;min-height:clamp(54px,9.2vh,78px);padding:4px 7px 5px;background:var(--k,#191a17);border-top:3px solid var(--e,#2b2c27);color:#efe9d8;min-width:0;box-sizing:border-box}
#ctl .k b{display:block;font-size:19px;line-height:1.1;font-weight:800;color:var(--t,#6d6a5d)}#ctl .k span{display:block;font-size:18px;line-height:1.02;margin-top:2px}#ctl .k.no{background:none;border-color:transparent}
#ctl .m{--k:#22343c;--e:#5e93a8;--t:#a5cddc}#ctl .f{--k:#402420;--e:#b3543f;--t:#eba692}#ctl .y{--k:#27371f;--e:#75984f;--t:#b9d497}#ctl .g{--k:#3b3019;--e:#b08a3c;--t:#e6c67f}#ctl .o{--k:#2b2b27;--e:#7b786a;--t:#c5c0ad}
#ctl .more{width:min(1240px,100%);margin:16px auto 0;display:grid;grid-template-columns:2fr 1.5fr .8fr 1.6fr;gap:8px 30px;color:#cfc8b4;font-size:18px;line-height:1.2}#ctl .more h3{margin:0 0 5px;font-size:20px;color:var(--ink);font-weight:800}#ctl .more p{margin:0 0 3px;max-width:none;display:grid;grid-template-columns:auto 1fr;gap:9px;font-size:18px;text-shadow:none}#ctl .more b{color:#e6c67f;font-weight:800;min-width:1.1em}
#ctl header button{background:var(--ink);color:#11100c;font-weight:800;min-height:44px;padding:6px 20px}.set #ctlB{justify-self:start;min-height:34px;padding:3px 14px;background:#2b2a23;color:var(--ink)}.set #ctlB:hover{background:#3b3830}
@media(max-width:820px){#ctl .kr{display:flex;flex-wrap:wrap;gap:5px}#ctl .k{flex:1 0 74px;margin:0}#ctl .k.no,#ctl .k.free{display:none}#ctl .more{grid-template-columns:1fr 1fr}}`; document.head.append(st);
  const box = E('section'); box.id = 'ctl'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'ctlT'); const head = E('header', '', box), h = E('h2', '', head, 'Controls'); h.id = 'ctlT';
  for (const [k, n] of [['m', 'Moving'], ['f', 'Fighting'], ['y', 'Yourself'], ['g', 'Gear and seeing'], ['o', 'The game']]) { const s = E('span', '', head); E('i', k, s); s.append(n); } const shut = E('button', '', head, 'Close'); shut.type = 'button';
  const kb = E('div', 'kb', box); for (const r of KEYROWS) { const d = E('div', 'kr', kb); for (const [k, does, kind, w = 4] of r) { const c = E('div', 'k ' + (kind || (k ? 'free' : 'no')), d); c.style.gridColumn = 'span ' + w; E('b', '', c, k); E('span', '', c, does); } }
  const more = E('div', 'more', box); for (const [t, l] of KEYMORE) { const d = E('div', '', more); E('h3', '', d, t); for (const [k, s] of l) { const p = E('p', '', d); E('b', '', p, k); E('span', '', p, s); } }
  document.body.append(box); let from = null; const show = v => { if (v) from = document.activeElement; box.hidden = !v; if (v) { box.scrollTop = 0; shut.focus(); } else if (from) from.focus(); }; shut.onclick = () => show(false);
  const set = document.querySelector('.set'), l = E('span', '', null, 'Controls'), b = E('button', '', null, 'Show the keys'); b.id = 'ctlB'; b.type = 'button'; b.onclick = () => show(true); set.prepend(l, b);
  // It sits over whichever menu it was opened from, and takes every key while it is up
  addEventListener('keydown', e => { if (box.hidden) return; if (e.key === 'Escape') { e.preventDefault(); show(false); } if (!/^(Tab|Enter|Space|Arrow|Page|Home|End)/.test(e.code)) e.stopImmediatePropagation(); if (e.code === 'Escape') e.stopImmediatePropagation(); }, true);
  return { show, on: () => !box.hidden }; })();
