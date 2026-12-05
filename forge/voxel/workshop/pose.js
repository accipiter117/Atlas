// Sprite Forge 3D workshop, Pose: change an animation's key poses with sliders for each joint,
// and see every facing update as you drag. The first change copies the template's animation
// into the unit, so other units keep theirs.

import { W, edit, emit, timeline, ownTimeline, keyFrames, prepared, tpl, mirrorPose } from './state.js';
import { toast } from '../../ui/dom.js';
import { h } from '../../ui/dom.js';

const BONE_NAMES = { root: 'Whole body', pelvis: 'Hips', thighL: 'Left thigh', shinL: 'Left shin', thighR: 'Right thigh', shinR: 'Right shin', chest: 'Body', head: 'Head', arms: 'Arms and weapon', armR: 'Weapon arm', grenade: 'Grenade', knife: 'Knife', armL: 'Off arm',
  hips: 'Hindquarters', neck: 'Neck', tail: 'Tail', legFL: 'Left foreleg', legFL2: 'Left fore shin', legFR: 'Right foreleg', legFR2: 'Right fore shin', legBL: 'Left hind leg', legBL2: 'Left hind shin', legBR: 'Right hind leg', legBR2: 'Right hind shin',
  wingL: 'Left wing', wingL2: 'Left wing tip', wingR: 'Right wing', wingR2: 'Right wing tip', rider: 'Rider', riderArm: 'Rider\'s sword arm',
  tail1: 'Tail fin', tail2: 'Tail', body: 'Body', waist: 'Waist', hull: 'Hull', mast: 'Mast', sail: 'Sail', oarsL: 'Left oars', oarsR: 'Right oars', treads: 'Tracks', turret: 'Turret', gun: 'Gun', base: 'Walls', roof: 'Roof', flag: 'Flag', rubble: 'Rubble', build: 'How far built', cape: 'Cloak (swings by itself)', plume: 'Plume (swings by itself)',
  spin: 'Turning part', spin2: 'Second turning part', arm: 'Swinging arm', sway: 'Swaying part', sway2: 'Second swaying part', drop: 'Falling or rising part', fig: 'Figure', fig2: 'Second figure', ring: 'Ring',
  pole: 'Pole', c0: 'Cloth by the pole', c1: 'Cloth, second strip', c2: 'Cloth, third strip', c3: 'Cloth, fourth strip', c4: 'Cloth, fifth strip', c5: 'Cloth, flying end',
  hHips: 'Horse hindquarters', hChest: 'Horse body', hNeck: 'Horse neck', hHead: 'Horse head', hTail: 'Horse tail (swings by itself)' };
const TURNS = [['Lean forward or back', 1], ['Tip to the side', 0], ['Turn left or right', 2]];
const SHIFTS = [['Move forward or back', 3], ['Move left or right', 4], ['Move up or down', 5]];
const FX = [['flash', 'Muzzle flash'], ['smoke:0', 'Smoke (puff)'], ['smoke:1', 'Smoke (rising)'], ['smoke:2', 'Smoke (fading)'], ['dust:0', 'Dust'], ['dust:1', 'Dust (settling)'], ['hit', 'Hit flash'],
  ['fire:0', 'Flame'], ['frost:0', 'Frost glint'], ['splash:0', 'Splash (rising)'], ['splash:1', 'Splash (top)'], ['splash:2', 'Splash (falling)'], ['wave:0', 'Ripple'], ['wave:2', 'Ripple (wide)']];

/** Make the open unit's own copy of the animation (once) and return it. */
function own(m, anim = W.anim) {
  m.timelines = m.timelines || {};
  if (!m.timelines[anim]) m.timelines[anim] = structuredClone(tpl().timelines[anim]);
  return m.timelines[anim];
}

export function posePanel() {
  const head = h('p.hint');
  const keys = h('div.row.wrap.ws-keys');
  const keyAt = h('input', { type: 'number', min: 0, step: 1, 'aria-label': 'Key lands on frame', onchange: (e) => edit((m) => {
    const t = own(m); t.at = keyFrames(t);
    const n = t.frames || t.keys.length; const k = W.key;
    const lo = k === 0 ? 0 : t.at[k - 1] + 1; const hi = k === t.keys.length - 1 ? n - 1 : t.at[k + 1] - 1;
    t.at[k] = k === 0 ? 0 : Math.max(lo, Math.min(hi, Math.round(Number(e.target.value) - 1)));
    W.frame = t.at[k];
  }) });
  const bones = h('div.ws-bones');
  const sliders = h('div.ws-sliders');
  const frames = h('input', { type: 'number', min: 2, max: 16, step: 1, onchange: (e) => edit((m) => { const t = own(m); t.frames = Math.max(Math.max(2, t.keys.length), Math.min(16, Math.round(Number(e.target.value)))); delete t.at; }) });
  const speed = h('input', { type: 'number', min: 40, max: 500, step: 10, onchange: (e) => edit((m) => { m.speeds = { ...(m.speeds || {}), [W.anim]: Math.max(40, Math.min(500, Math.round(Number(e.target.value)))) }; }) });
  const loops = h('input', { type: 'checkbox', onchange: (e) => edit((m) => { const t = own(m); if (e.target.checked) delete t.loop; else t.loop = false; delete t.at; }) });
  const even = h('input', { type: 'checkbox', onchange: (e) => edit((m) => { const t = own(m); if (e.target.checked) t.eased = false; else delete t.eased; }) });
  const fx = h('div.ws-fx');
  // Copy a key pose (to paste into another key, animation or unit), paste it, or flip it left to right.
  const onion = h('input', { type: 'checkbox', checked: W.onion, onchange: (e) => { W.onion = e.target.checked; emit('view'); } });
  const clipBtns = h('div.row.wrap', {},
    h('button.small', { onclick: () => { W.clip = structuredClone(timeline().keys[W.key]); toast(`Copied key ${W.key + 1}. Paste it into any key, animation or unit.`); emit('view'); } }, 'Copy pose'),
    h('button.small', { 'data-paste': '', onclick: () => { if (W.clip) edit((m) => { own(m).keys[W.key] = structuredClone(W.clip); }); } }, 'Paste pose'),
    h('button.small', { onclick: () => edit((m) => { const t = own(m); t.keys[W.key] = mirrorPose(t.keys[W.key]); }) }, 'Mirror pose'),
    h('button.small', { title: 'Paste the copied pose mirrored: left becomes right (the second half of a walk)', 'data-paste': '', onclick: () => { if (W.clip) edit((m) => { own(m).keys[W.key] = mirrorPose(W.clip); }); } }, 'Paste mirrored'));
  const reset = h('button.small', { onclick: () => edit((m) => { delete m.timelines[W.anim]; if (!Object.keys(m.timelines).length) delete m.timelines; }) }, 'Put back the template\'s moves');
  const el = h('section.panel.ws-pose', {},
    h('h3', {}, 'Pose'), head,
    h('h4', {}, 'Key poses'), keys, clipBtns,
    h('label.check', {}, onion, ' Onion skin: show the frames either side, faintly'),
    h('label.field.inline', {}, h('span', {}, 'This key lands on frame'), keyAt),
    h('h4', {}, 'Joint'), bones, sliders,
    h('h4', {}, 'Timing'),
    h('div.row.wrap', {}, h('label.field.inline', {}, h('span', {}, 'Frames'), frames), h('label.field.inline', {}, h('span', {}, 'Each frame (ms)'), speed)),
    h('label.check', {}, loops, ' Loops (off: plays once and holds the last frame)'),
    h('label.check', {}, even, ' Even speed (for walks; off eases into each key)'),
    h('h4', {}, 'Effects on this frame'), fx,
    reset);

  function update() {
    const t = timeline(); const at = keyFrames(t);
    if (W.key >= t.keys.length) W.key = 0;
    head.textContent = `${t.name || W.anim}. ${ownTimeline() ? 'This unit has its own version.' : 'Shared with every unit on this template until you change it.'} Pick a key pose, then a joint, and drag.`;
    // keys
    keys.textContent = '';
    t.keys.forEach((_, k) => keys.append(h(`button.small${k === W.key ? '.on' : ''}`, { onclick: () => { W.key = k; W.frame = at[k]; W.playing = false; emit('view'); } }, `Key ${k + 1} (frame ${at[k] + 1})`)));
    keys.append(
      h('button.small', { title: 'Add a key after this one, the same pose to start with', onclick: () => edit((x) => {
        const tt = own(x); const a = keyFrames(tt); const n = tt.frames || tt.keys.length;
        tt.keys.splice(W.key + 1, 0, structuredClone(tt.keys[W.key]));
        const next = W.key + 1 < a.length ? a[W.key + 1] : (tt.loop !== false ? n : n - 1);
        if (next - a[W.key] < 2) { tt.frames = Math.min(16, n + 1); delete tt.at; } else { a.splice(W.key + 1, 0, Math.floor((a[W.key] + next) / 2)); tt.at = a; }
        W.key += 1;
      }) }, 'Add key'),
      h('button.small', { disabled: t.keys.length <= 2, onclick: () => edit((x) => { const tt = own(x); const a = keyFrames(tt); tt.keys.splice(W.key, 1); a.splice(W.key, 1); a[0] = 0; tt.at = a; W.key = Math.max(0, W.key - 1); }) }, 'Remove key'));
    if (document.activeElement !== keyAt) keyAt.value = at[W.key] + 1;
    keyAt.disabled = W.key === 0; keyAt.max = t.frames || t.keys.length;
    // joints
    bones.textContent = '';
    for (const id of ['root', ...tpl().skeleton.bones.map((b) => b.id)]) bones.append(h(`button.small${id === W.bone ? '.on' : ''}`, { onclick: () => { W.bone = id; emit('view'); } }, BONE_NAMES[id] || id));
    const pose = t.keys[W.key];
    const value = W.bone === 'root' ? [0, 0, 0, ...(pose.root || [0, 0, 0])] : ((pose.bones || {})[W.bone] || []);
    const sig = `${W.unitId}|${W.anim}|${W.key}|${W.bone}`;
    if (sig !== sliderSig) { sliderSig = sig; buildSliders(); }
    for (const r of sliderRows) {
      const v = Math.round((value[r.i] || 0) * 10) / 10;
      if (document.activeElement !== r.range) r.range.value = v;
      if (document.activeElement !== r.num) r.num.value = v;
    }
    // timing
    if (document.activeElement !== frames) frames.value = t.frames || t.keys.length;
    if (document.activeElement !== speed) speed.value = prepared().speeds[W.anim] || 120;
    loops.checked = t.loop !== false; even.checked = t.eased === false;
    // effects on the frame showing now
    fx.textContent = '';
    const on = new Set((t.fx || {})[W.frame] || []);
    for (const [id, label] of FX) {
      fx.append(h('label.check', {}, h('input', { type: 'checkbox', checked: on.has(id), onchange: (e) => edit((x) => {
        const tt = own(x); tt.fx = tt.fx || {};
        const list = new Set(tt.fx[W.frame] || []);
        if (e.target.checked) list.add(id); else list.delete(id);
        if (list.size) tt.fx[W.frame] = [...list]; else delete tt.fx[W.frame];
        if (!Object.keys(tt.fx).length) delete tt.fx;
      }) }), ` ${label}`));
    }
    reset.hidden = !ownTimeline();
    for (const b of clipBtns.querySelectorAll('[data-paste]')) b.disabled = !W.clip;
    onion.checked = W.onion;
  }

  // The sliders for one joint of one key, built once so dragging is never interrupted.
  let sliderSig = null; let sliderRows = [];
  function buildSliders() {
    sliders.textContent = ''; sliderRows = [];
    const rows = W.bone === 'root' ? SHIFTS : [...TURNS, ...SHIFTS];
    for (const [label, i] of rows) {
      const turnRow = i < 3;
      const set = (n) => edit((x) => {
        const p = own(x).keys[W.key];
        if (W.bone === 'root') { p.root = p.root || [0, 0, 0]; p.root[i - 3] = n; if (p.root.every((q) => !q)) delete p.root; return; }
        p.bones = p.bones || {};
        const b = (p.bones[W.bone] || []).slice(); while (b.length <= i) b.push(0);
        b[i] = n;
        while (b.length > 3 && !b[b.length - 1]) b.pop();
        if (b.every((q) => !q)) delete p.bones[W.bone]; else p.bones[W.bone] = b;
      }, `pose:${W.unitId}:${W.anim}:${W.key}:${W.bone}:${i}`);
      const num = h('input', { type: 'number', step: turnRow ? 1 : 0.5, 'aria-label': `${label} (number)`, onchange: (e) => set(Number(e.target.value) || 0) });
      const range = h('input', { type: 'range', min: turnRow ? -120 : -12, max: turnRow ? 120 : 12, step: turnRow ? 1 : 0.5, 'aria-label': label, oninput: (e) => { num.value = e.target.value; set(Number(e.target.value)); } });
      sliders.append(h('label.ws-slider', {}, h('span', {}, label, h('small', {}, turnRow ? ' degrees' : ' voxels')), h('div.row', {}, range, num)));
      sliderRows.push({ i, range, num });
    }
    sliders.append(h('button.small', { onclick: () => { edit((x) => { const p = own(x).keys[W.key]; if (W.bone === 'root') delete p.root; else if (p.bones) delete p.bones[W.bone]; }); } }, `Put the ${(BONE_NAMES[W.bone] || W.bone).toLowerCase()} back at rest`));
  }
  return { el, update };
}
