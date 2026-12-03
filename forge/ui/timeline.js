// Animate mode: the four animations, a frame strip, and the pose controls for the
// selected frame (legs, bob, lean, weapon, shield, tail, ear, blink, flash, strike).

import { S, unit, emit, change, frames, pose, timeline, timelineId } from './state.js';
import { h, icon, toast, askText } from './dom.js';
import { unitFrames, blit } from './render.js';
import { animsOf, LEG_KEYS, clone, slotName } from '../core/project.js';
import { nudge } from './editor.js';

const NAMES = { idle: 'Idle', walk: 'Walk', attack: 'Attack', hurt: 'Hurt', death: 'Death', charge: 'Charge' };

export function timelinePanel() {
  const box = h('section.panel.timeline');
  const tabs = h('div.tabs', { role: 'tablist' });
  const info = h('div.tl-info');
  const strip = h('div.strip', { role: 'listbox', 'aria-label': 'Frames' });
  const bar = h('div.row.wrap.tl-bar');
  box.append(tabs, info, strip, bar);
  return { el: box, update() {
    tabs.textContent = '';
    for (const a of animsOf(S.project, S.unitId)) tabs.append(h(`button.tab${S.anim === a ? '.on' : ''}`, { role: 'tab', 'aria-selected': S.anim === a ? 'true' : 'false', onclick: () => { S.anim = a; S.frame = 0; emit('view'); } }, NAMES[a]));
    const p = S.project; const tid = timelineId(); const t = timeline();
    const sharers = Object.values(p.units).filter((u) => u.anims[S.anim] === tid).map((u) => u.name);
    info.textContent = '';
    info.append(...[
      h('span', {}, h('b', {}, t.name), ` (${t.frames.length} frames)`),
      sharers.length > 1 ? h('span.shared', {}, `Shared by ${sharers.join(', ')}: changes move them all.`) : null,
      sharers.length > 1 ? h('button.small', { onclick: ownCopy }, 'Make a copy just for this unit') : null,
      h('button.small', { onclick: renameTimeline }, 'Rename')].filter(Boolean));
    strip.textContent = '';
    const shots = unitFrames(p, S.unitId)[S.anim];
    shots.forEach((r, i) => {
      const c = h('canvas', { width: r.canvas.width * 2, height: r.canvas.height * 2 });
      blit(c.getContext('2d'), r.canvas, 0, 0, 2);
      strip.append(h(`button.frame${i === S.frame ? '.on' : ''}${r.clipped ? '.clip' : ''}`, { role: 'option', 'aria-selected': i === S.frame ? 'true' : 'false', title: r.clipped ? `Frame ${i + 1} loses ${r.clipped} pixels at the edge` : `Frame ${i + 1}`, onclick: () => { S.frame = i; S.playing = false; emit('view'); } }, c, h('span', {}, String(i + 1))));
    });
    bar.textContent = '';
    bar.append(
      h('button.small', { onclick: () => { S.playing = !S.playing; emit('view'); }, 'aria-label': S.playing ? 'Pause' : 'Play' }, icon(S.playing ? 'pause' : 'play', S.playing ? 'Pause' : 'Play')),
      h('button.small', { onclick: () => step(-1), 'aria-label': 'Previous frame' }, icon('left')),
      h('button.small', { onclick: () => step(1), 'aria-label': 'Next frame' }, icon('right')),
      h('button.small', { onclick: addFrame, title: 'Add a copy of this frame after it' }, icon('plus', 'Frame')),
      h('button.small', { onclick: delFrame }, icon('trash', 'Frame')),
      h('button.small', { onclick: () => moveFrame(-1), 'aria-label': 'Move frame earlier' }, icon('left', 'Move')),
      h('button.small', { onclick: () => moveFrame(1), 'aria-label': 'Move frame later' }, icon('right', 'Move')),
      h('button.small', { onclick: () => { S.clipboard = clone(pose()); toast('Pose copied'); } }, icon('copy', 'Copy pose')),
      h('button.small', { disabled: !S.clipboard, onclick: () => change(() => { frames()[S.frame] = clone(S.clipboard); }) }, 'Paste pose'),
      h('label.field.inline.speed', {}, h('span', {}, 'Speed (ms per frame)'),
        h('input', { type: 'number', min: 30, max: 1000, step: 5, value: p.speeds[S.anim], onchange: (e) => change((pp) => { pp.speeds[S.anim] = Math.max(30, Number(e.target.value) || 100); }) })),
      h('label.check', {}, h('input', { type: 'checkbox', checked: S.onion, onchange: (e) => { S.onion = e.target.checked; emit('view'); } }), h('span', {}, 'Onion skin')));
  } };
}

export function step(d) { const n = frames().length; S.frame = (S.frame + d + n) % n; S.playing = false; emit('view'); }
function addFrame() { change(() => { frames().splice(S.frame + 1, 0, clone(pose())); }); S.frame += 1; emit('view'); }
function delFrame() {
  if (frames().length < 2) { toast('An animation needs at least one frame.'); return; }
  change(() => { frames().splice(S.frame, 1); });
  S.frame = Math.max(0, S.frame - 1); emit('view');
}
function moveFrame(d) {
  const f = frames(); const j = S.frame + d;
  if (j < 0 || j >= f.length) return;
  change(() => { [f[S.frame], f[j]] = [f[j], f[S.frame]]; });
  S.frame = j; emit('view');
}
function ownCopy() {
  const p = S.project; const u = unit(); const tid = timelineId();
  const base = `${tid}-${S.unitId}`; let id = base; let i = 2;
  while (p.timelines[id]) id = `${base}-${i++}`;
  change((pp) => { pp.timelines[id] = { ...clone(pp.timelines[tid]), name: `${pp.timelines[tid].name} (${u.name})` }; pp.units[S.unitId].anims[S.anim] = id; });
  toast('This unit now has its own copy');
}
async function renameTimeline() {
  const name = await askText('Rename animation', 'Name', timeline().name);
  if (name) change(() => { timeline().name = name; });
}

// ---- Pose controls ----

export function posePanel() {
  const box = h('section.panel.pose', {}, h('h3', {}, 'Pose for this frame'));
  const body = h('div.pose-body');
  box.append(body);
  return { el: box, update() {
    const f = pose(); body.textContent = '';
    const set = (fn) => change(() => fn(pose()));
    body.append(...[
      h('div.field.inline', {}, h('span', {}, 'Legs'), h('div.seg', {}, LEG_KEYS.map((k) => h(`button.small${(f.legs || 'stand') === k ? '.on' : ''}`, { onclick: () => set((pp) => { pp.legs = k; }) }, { stand: 'Standing', a: 'Stride', b: 'Passing' }[k])))),
      h('div.checks', {},
        chk('Bob up (breath, step)', f.bob === -1, (v) => set((pp) => { pp.bob = v ? -1 : 0; })),
        chk('Ear up', !!f.earUp, (v) => set((pp) => { pp.earUp = v; })),
        chk('Blink', !!f.blink, (v) => set((pp) => { pp.blink = v; })),
        chk('Hurt flash', !!f.flash, (v) => set((pp) => { pp.flash = v; }))),
      pad('Body lean or lunge', f.body || [0, 0], (dx, dy) => { S.slot = 'body'; nudge(dx, dy); }),
      f.strike ? null : pad('Weapon', f.weapon || [0, 0], (dx, dy) => { S.slot = 'weapon'; nudge(dx, dy); }),
      h('div.field.inline', {}, h('span', {}, `Shield ${f.shield || 0}`), h('button.small', { onclick: () => { S.slot = 'shield'; nudge(0, -1); }, 'aria-label': 'Shield up' }, icon('up')), h('button.small', { onclick: () => { S.slot = 'shield'; nudge(0, 1); }, 'aria-label': 'Shield down' }, icon('down'))),
      h('div.field', {}, h('span', {}, 'Tail swish'), dial((f.tailPhase || 0) * (180 / Math.PI), (deg) => set((pp) => { pp.tailPhase = Math.round(((deg + 360) % 360) * (Math.PI / 180) * 100) / 100; }), { label: 'Tail phase', unit: '' })),
      strikeControls(f, set)].filter(Boolean));
    emitSlotHint(body);
  } };
}
function emitSlotHint(body) {
  body.append(h('p.hint', {}, `Arrow keys nudge the selected layer (${slotName(S.slot)}) in this frame. In Draw mode they move its pixels for good.`));
}

function strikeControls(f, set) {
  const box = h('div.strike');
  box.append(chk('Strike: draw the weapon from an angle (for attacks)', !!f.strike, (v) => set((pp) => {
    if (v) pp.strike = { hand: [0, 0], deg: -45 }; else delete pp.strike;
  })));
  if (!f.strike) return box;
  const st = f.strike;
  const prevDeg = prevStrikeDeg();
  box.append(
    h('div.strike-row', {},
      dial(st.deg, (deg) => set((pp) => { pp.strike.deg = deg; }), { label: 'Weapon angle', big: true, ghost: prevDeg }),
      h('div', {},
        pad('Hand', st.hand, (dx, dy) => { S.slot = 'weapon'; nudge(dx, dy); }),
        chk('Spark at the tip', !!st.spark, (v) => set((pp) => { pp.strike.spark = v; })),
        h('label.field.inline', {}, h('span', {}, 'Speed lines'), h('input', { type: 'number', min: 0, max: 8, value: st.lines || 0, onchange: (e) => set((pp) => { const n = Number(e.target.value); if (n) pp.strike.lines = n; else delete pp.strike.lines; }) })))),
    h('div.field.inline', {}, h('span', {}, 'Smear (swoosh) from'),
      h('input', { type: 'number', step: 5, value: st.smear ? st.smear[0] : '', placeholder: 'off', onchange: (e) => set((pp) => { smearEdit(pp, 0, e.target.value); }) }),
      h('span', {}, 'to'),
      h('input', { type: 'number', step: 5, value: st.smear ? st.smear[1] : '', placeholder: 'off', onchange: (e) => set((pp) => { smearEdit(pp, 1, e.target.value); }) }),
      prevDeg === null ? null : h('button.small', { onclick: () => set((pp) => { pp.strike.smear = [prevDeg, pp.strike.deg]; }), title: 'Swoosh from where the weapon was in the previous frame to where it is now' }, 'From last frame'),
      st.smear ? h('button.small', { onclick: () => set((pp) => { delete pp.strike.smear; }) }, 'Off') : null));
  return box;
}
function smearEdit(pp, i, v) {
  if (v === '') { delete pp.strike.smear; return; }
  const s = pp.strike.smear || [pp.strike.deg, pp.strike.deg];
  s[i] = Number(v); pp.strike.smear = s;
}
function prevStrikeDeg() {
  const f = frames(); const prev = f[S.frame - 1];
  return prev && prev.strike ? prev.strike.deg : null;
}

function chk(label, on, set) {
  return h('label.check', {}, h('input', { type: 'checkbox', checked: on, onchange: (e) => set(e.target.checked) }), h('span', {}, label));
}

/** A little four-way pad for nudging by a pixel. */
function pad(label, [x, y], go) {
  return h('div.field.inline.pad', {}, h('span', {}, `${label} ${x}, ${y}`),
    h('button.small', { onclick: () => go(-1, 0), 'aria-label': `${label} left` }, icon('left')),
    h('button.small', { onclick: () => go(0, -1), 'aria-label': `${label} up` }, icon('up')),
    h('button.small', { onclick: () => go(0, 1), 'aria-label': `${label} down` }, icon('down')),
    h('button.small', { onclick: () => go(1, 0), 'aria-label': `${label} right` }, icon('right')));
}

/**
 * An angle dial: drag round the circle (0 = right, -90 = up, as the game counts).
 * Snaps to 5 degrees; hold Shift for single degrees. ghost: last frame's angle, shown faintly.
 */
export function dial(deg, set, { label = 'Angle', big = false, ghost = null, unit = '°' } = {}) {
  const size = big ? 132 : 88; const r = size / 2 - 8; const c = size / 2;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`); svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('class', 'dial'); svg.setAttribute('role', 'slider'); svg.setAttribute('tabindex', '0');
  svg.setAttribute('aria-label', label); svg.setAttribute('aria-valuenow', Math.round(deg));
  const el = (tag, attrs) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); svg.append(e); return e; };
  el('circle', { cx: c, cy: c, r, class: 'dial-face' });
  for (let a = 0; a < 360; a += 45) { const rad = (a * Math.PI) / 180; el('line', { x1: c + Math.cos(rad) * (r - 6), y1: c + Math.sin(rad) * (r - 6), x2: c + Math.cos(rad) * r, y2: c + Math.sin(rad) * r, class: 'dial-tick' }); }
  const needle = (d, cls) => { const rad = (d * Math.PI) / 180; return el('line', { x1: c, y1: c, x2: c + Math.cos(rad) * (r - 4), y2: c + Math.sin(rad) * (r - 4), class: cls }); };
  if (ghost !== null) needle(ghost, 'dial-ghost');
  const hand = needle(deg, 'dial-needle');
  el('circle', { cx: c, cy: c, r: 4, class: 'dial-hub' });
  const text = h('span.dial-value', {}, `${Math.round(deg)}${unit}`);
  let dragging = false; let value = deg;
  const show = (d) => { const rad = (d * Math.PI) / 180; hand.setAttribute('x2', c + Math.cos(rad) * (r - 4)); hand.setAttribute('y2', c + Math.sin(rad) * (r - 4)); text.textContent = `${Math.round(d)}${unit}`; };
  const fromEvent = (e) => {
    const b = svg.getBoundingClientRect();
    let d = (Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180) / Math.PI;
    d = e.shiftKey ? Math.round(d) : Math.round(d / 5) * 5;
    // Keep the game's habit: angles between -180 and 180, with straight up as -90.
    if (d > 180) d -= 360;
    return d;
  };
  svg.addEventListener('pointerdown', (e) => { dragging = true; svg.setPointerCapture(e.pointerId); value = fromEvent(e); show(value); });
  svg.addEventListener('pointermove', (e) => { if (!dragging) return; value = fromEvent(e); show(value); });
  const finish = () => { if (!dragging) return; dragging = false; if (value !== deg) set(value); };
  svg.addEventListener('pointerup', finish); svg.addEventListener('pointercancel', finish);
  svg.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
    if (!k) return; e.preventDefault(); e.stopPropagation(); set(deg + (e.shiftKey ? Math.sign(k) : k));
  });
  const input = h('input.dial-input', { type: 'number', value: Math.round(deg), step: 5, 'aria-label': `${label} in degrees`, onchange: (e) => set(Number(e.target.value)) });
  return h('div.dial-box', {}, svg, h('div', {}, h('span.dial-label', {}, label), text, unit ? input : null));
}

// The editor canvas plays the timeline when Play is on.
let last = 0;
export function tickTimeline(now) {
  if (!S.playing || S.mode !== 'animate') return false;
  const ms = S.project.speeds[S.anim] || 100;
  if (now - last < ms) return false;
  last = now; S.frame = (S.frame + 1) % frames().length;
  return true;
}

