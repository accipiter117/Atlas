// The zoomed pixel canvas: pencil, eraser, fill, eyedropper, line and move, with
// mouse or finger (pointer events). In Animate mode it shows the current frame
// with the previous one faintly behind it (onion skin), and moving a layer nudges
// the pose for this frame instead of the drawing.

import { S, unit, pose, emit, checkpoint, change, frames } from './state.js';
import { renderFrame, blit } from './render.js';
import { h, toast } from './dom.js';
import { templateOf } from './presets.js';
import { composeGrid, frameSize, gridOf, layerShift, strikeHand } from '../core/engine.js';
import { paint, fill, linePoints, slotName, getLayer, shiftLayer } from '../core/project.js';

// The selected unit's body grid (a set can mix sizes).
const G = () => gridOf(S.project, S.unitId);

let cv; let ctx; let wrap; let note;
let stroke = null; // what the pointer is doing right now

export function mountEditor(root) {
  wrap = h('div.canvas-wrap');
  cv = h('canvas.editor', { 'aria-label': 'Sprite canvas: draw with the selected tool' });
  note = h('div.canvas-note', { role: 'status' });
  wrap.append(cv);
  root.append(wrap, note);
  ctx = cv.getContext('2d');
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  new ResizeObserver(() => drawEditor()).observe(wrap);
}

/** The pose the canvas shows: the current frame in Animate mode, a neutral stance in Draw mode. */
export function shownPose() {
  if (S.mode === 'animate') return pose();
  return { legs: S.slot.startsWith('legs.') ? S.slot.slice(5) : 'stand' };
}

export function zoomFor() {
  const { cw, ch } = frameSize(S.project, S.unitId);
  if (S.zoom) return S.zoom;
  const w = Math.max(200, wrap.clientWidth - 8); const hgt = Math.max(200, wrap.clientHeight - 8);
  return Math.max(4, Math.min(28, Math.floor(Math.min(w / cw, hgt / ch))));
}

const ANCHOR_NAMES = { headTop: 'Head', eye: 'Eye', hand: 'Hand', offHand: 'Off hand', hip: 'Hip', back: 'Back' };
function drawAnchors(t, p, z) {
  const X = (x) => (x + G().ox + 0.5) * z; const Y = (y) => (y + G().oy + 0.5) * z;
  ctx.save();
  ctx.font = `${Math.max(10, Math.round(z * 0.9))}px sans-serif`;
  ctx.lineWidth = 2;
  for (const [key, label] of [['legs', 'Legs'], ['foot', 'Feet']]) {
    const y = t.anchors[key];
    if (y === undefined) continue;
    ctx.strokeStyle = 'rgba(31,111,209,0.45)'; ctx.setLineDash([z / 3, z / 3]);
    ctx.beginPath(); ctx.moveTo(G().ox * z, (y + G().oy) * z); ctx.lineTo((G().ox + G().w) * z, (y + G().oy) * z); ctx.stroke();
    ctx.setLineDash([]); ctx.fillStyle = 'rgba(31,111,209,0.85)'; ctx.fillText(label, (G().ox + G().w) * z + 4, (y + G().oy) * z + 4);
  }
  for (const [key, label] of Object.entries(ANCHOR_NAMES)) {
    const a = t.anchors[key];
    if (!a) continue;
    ctx.strokeStyle = 'rgba(31,111,209,0.9)';
    ctx.beginPath(); ctx.moveTo(X(a[0]) - z * 0.6, Y(a[1])); ctx.lineTo(X(a[0]) + z * 0.6, Y(a[1])); ctx.moveTo(X(a[0]), Y(a[1]) - z * 0.6); ctx.lineTo(X(a[0]), Y(a[1]) + z * 0.6); ctx.stroke();
    ctx.fillStyle = 'rgba(31,111,209,0.9)'; ctx.fillText(label, X(a[0]) + z * 0.7, Y(a[1]) - z * 0.4);
  }
  ctx.restore();
}

export function drawEditor() {
  if (!cv || !S.project) return;
  const p = S.project; const z = zoomFor();
  const { cw, ch } = frameSize(p, S.unitId);
  if (cv.width !== cw * z || cv.height !== ch * z) { cv.width = cw * z; cv.height = ch * z; }
  ctx.clearRect(0, 0, cv.width, cv.height);
  // Body box: where the unit stands; everything outside is margin for attacks.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(G().ox * z, G().oy * z, G().w * z, G().h * z);
  const ps = shownPose();
  const hidden = [...S.hidden];
  if (S.mode === 'animate' && S.onion && frames().length > 1) {
    const n = frames().length; const prev = frames()[(S.frame - 1 + n) % n];
    blit(ctx, renderFrame(p, S.unitId, prev, { hidden }).canvas, 0, 0, z, 0.28);
  }
  const full = renderFrame(p, S.unitId, ps, { hidden });
  const name = slotName(S.slot);
  if (S.dim && S.mode === 'draw' && !S.hidden.has(name)) {
    // Everything else faint, the layer being drawn on top at full strength.
    blit(ctx, full.canvas, 0, 0, z, 0.3);
    const others = ['shadow', 'back', 'tail', 'legs', 'body', 'shield', 'weapon'].filter((n) => n !== name);
    blit(ctx, renderFrame(p, S.unitId, ps, { hidden: others }).canvas, 0, 0, z);
  } else {
    blit(ctx, full.canvas, 0, 0, z);
  }
  if (S.grid && z >= 8) {
    ctx.strokeStyle = 'rgba(60,45,25,0.12)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= cw; x++) { ctx.moveTo(x * z + 0.5, 0); ctx.lineTo(x * z + 0.5, ch * z); }
    for (let y = 0; y <= ch; y++) { ctx.moveTo(0, y * z + 0.5); ctx.lineTo(cw * z, y * z + 0.5); }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(138,43,29,0.55)'; ctx.setLineDash([z / 2, z / 2]); ctx.lineWidth = 2;
  ctx.strokeRect(G().ox * z + 1, G().oy * z + 1, G().w * z - 2, G().h * z - 2);
  ctx.setLineDash([]);
  if (stroke && stroke.tool === 'line' && stroke.end) {
    ctx.fillStyle = S.letter === '.' ? 'rgba(255,255,255,0.8)' : (p.palette[S.letter] || '#f0f');
    for (const [x, y] of linePoints(...stroke.start, ...stroke.end)) ctx.fillRect((x + G().ox) * z, (y + G().oy) * z, z, z);
  }
  // The template's anchor points, so parts and poses line up with every other unit on it.
  const tpl = S.anchors && S.mode === 'draw' ? templateOf(p) : null;
  if (tpl) drawAnchors(tpl, p, z);
  if (S.mode === 'animate' && ps.strike) {
    const [hx, hy] = strikeHand(unit(), ps);
    ctx.strokeStyle = '#1f6fd1'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc((hx + G().ox + 0.5) * z, (hy + G().oy + 0.5) * z, z * 1.4, 0, Math.PI * 2); ctx.stroke();
  }
  note.textContent = full.clipped ? `This frame loses ${full.clipped} pixel${full.clipped > 1 ? 's' : ''} past the canvas edge. Widen the margins in Set settings.` : '';
  note.classList.toggle('warn', !!full.clipped);
}

// ---- Pointer tools ----

function cellAt(e) {
  const r = cv.getBoundingClientRect(); const z = cv.width / frameSize(S.project, S.unitId).cw;
  const fx = Math.floor(((e.clientX - r.left) * (cv.width / r.width)) / z);
  const fy = Math.floor(((e.clientY - r.top) * (cv.height / r.height)) / z);
  return [fx, fy];
}
/** Frame cell to the active layer's own body-space cell (undoing this pose's shift). */
function toLayer([fx, fy]) {
  const [dx, dy] = layerShift(unit(), slotName(S.slot), shownPose());
  return [fx - G().ox - dx, fy - G().oy - dy];
}

function blockedWeapon() {
  if (S.mode === 'animate' && slotName(S.slot) === 'weapon' && shownPose().strike) {
    toast('This frame draws the weapon from the angle dial. Drag the blue ring with Move, or use the Strike controls.');
    return true;
  }
  return false;
}

function down(e) {
  if (e.button === 2) return;
  cv.setPointerCapture(e.pointerId);
  const cell = cellAt(e); const tool = S.tool;
  if (tool === 'picker') {
    const g = composeGrid(S.project, S.unitId, shownPose(), [...S.hidden]).grid;
    const ch = g[cell[1]]?.[cell[0]] || '.';
    S.letter = ch; S.tool = ch === '.' ? 'eraser' : 'pencil';
    if (ch !== '.') toast(`Picked ${ch}`);
    emit('view'); return;
  }
  if (tool === 'move') { stroke = { tool, last: cell, moved: false }; checkpoint(); return; }
  if (blockedWeapon()) return;
  const [x, y] = toLayer(cell);
  if (tool === 'fill') {
    change((p) => fill(p, unit(), S.slot, x, y, S.letter));
    return;
  }
  if (tool === 'line') { stroke = { tool, start: [x, y], end: [x, y] }; drawEditor(); return; }
  checkpoint();
  stroke = { tool, last: [x, y] };
  paintAt(x, y);
  emit('project');
}

function move(e) {
  if (!stroke) return;
  const cell = cellAt(e);
  if (stroke.tool === 'move') {
    const dx = cell[0] - stroke.last[0]; const dy = cell[1] - stroke.last[1];
    if (!dx && !dy) return;
    stroke.last = cell; stroke.moved = true;
    nudge(dx, dy, false);
    return;
  }
  const [x, y] = toLayer(cell);
  if (stroke.tool === 'line') { stroke.end = [x, y]; drawEditor(); return; }
  const pts = linePoints(...stroke.last, x, y);
  stroke.last = [x, y];
  let any = false;
  for (const [px, py] of pts) any = paintAt(px, py) || any;
  if (any) emit('project');
}

function up() {
  if (!stroke) return;
  if (stroke.tool === 'line' && stroke.end) {
    const pts = linePoints(...stroke.start, ...stroke.end);
    stroke = null;
    change(() => { for (const [x, y] of pts) paintAt(x, y); });
    return;
  }
  if (stroke.tool === 'move' && !stroke.moved) S.undo.pop();
  stroke = null;
}

function paintAt(x, y) {
  const p = S.project;
  return paint(p, unit(), S.slot, x, y, S.tool === 'eraser' ? '.' : S.letter);
}

/**
 * Nudge the selected layer. Draw mode moves its pixels for good; Animate mode moves it
 * in this frame only (body lean, weapon, shield, or the strike hand).
 */
export function nudge(dx, dy, withCheckpoint = true) {
  if (withCheckpoint) checkpoint();
  const name = slotName(S.slot); const u = unit();
  if (S.mode === 'draw') {
    const L = getLayer(u, S.slot);
    if (!L) return;
    shiftLayer({ grid: gridOf(S.project, S.unitId) }, L, dx, dy);
    emit('project'); return;
  }
  const f = pose();
  if (name === 'weapon' && f.strike) f.strike.hand = [f.strike.hand[0] + dx, f.strike.hand[1] + dy];
  else if (name === 'weapon') f.weapon = [(f.weapon?.[0] || 0) + dx, (f.weapon?.[1] || 0) + dy];
  else if (name === 'shield') f.shield = (f.shield || 0) + dy;
  else if (name === 'shadow') { toast('The shadow stays on the ground. Pick the body to lean or lunge.'); return; }
  else f.body = [(f.body?.[0] || 0) + dx, (f.body?.[1] || 0) + dy];
  emit('project');
}
