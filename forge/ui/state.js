// The editor's state: the project, what is selected, undo and redo, and autosave.

import { normalise, clone, getLayer } from '../core/project.js';

const SAVE_KEY = 'sprite-forge.project';
const VIEW_KEY = 'sprite-forge.view';
const UNDO_MAX = 100;

const listeners = new Set();
let saveTimer = null;

export const S = {
  project: null,
  unitId: null,
  mode: 'draw', // draw or animate
  slot: 'body',
  tool: 'pencil',
  letter: 'O',
  hidden: new Set(),
  dim: true,
  grid: true,
  onion: true,
  anchors: true,
  anim: 'idle',
  frame: 0,
  playing: false,
  zoom: 0, // 0 = fit
  clipboard: null,
  undo: [],
  redo: [],
  savedAt: null,
};

export const unit = () => S.project.units[S.unitId];
export const timelineId = () => unit().anims[S.anim];
export const timeline = () => S.project.timelines[timelineId()];
export const frames = () => timeline().frames;
export const pose = () => frames()[Math.min(S.frame, frames().length - 1)];
export const layer = () => getLayer(unit(), S.slot);

/** Run fn on every change. what: 'project' (the data changed) or 'view' (only the selection). */
export function onChange(fn) { listeners.add(fn); }
export function emit(what = 'view') {
  for (const fn of listeners) fn(what);
  if (what === 'project') scheduleSave();
  else saveView();
}

/** Call before changing the project, so the change can be undone. */
export function checkpoint() {
  S.undo.push(JSON.stringify(S.project));
  if (S.undo.length > UNDO_MAX) S.undo.shift();
  S.redo.length = 0;
}
export function change(fn) {
  checkpoint();
  fn(S.project);
  emit('project');
}
export function undo() {
  if (!S.undo.length) return;
  S.redo.push(JSON.stringify(S.project));
  S.project = JSON.parse(S.undo.pop());
  fixSelection(); emit('project');
}
export function redo() {
  if (!S.redo.length) return;
  S.undo.push(JSON.stringify(S.project));
  S.project = JSON.parse(S.redo.pop());
  fixSelection(); emit('project');
}

/** Put a whole new project in place (opening a file or a set). */
export function loadProject(p, { keepUndo = false } = {}) {
  if (keepUndo) checkpoint(); else { S.undo.length = 0; S.redo.length = 0; }
  S.project = normalise(p);
  S.unitId = null;
  fixSelection(); emit('project');
}

export function fixSelection() {
  const p = S.project;
  if (!p.units[S.unitId]) S.unitId = Object.keys(p.units)[0];
  if (!p.palette[S.letter] && S.letter !== '.') S.letter = Object.keys(p.palette).find((k) => k !== p.outline) || p.outline;
  const n = frames().length;
  if (S.frame >= n) S.frame = n - 1;
  if (S.frame < 0) S.frame = 0;
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 500);
}
export function saveNow() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(S.project));
    S.savedAt = new Date();
    for (const fn of listeners) fn('saved');
  } catch {
    S.savedAt = null;
    for (const fn of listeners) fn('save-failed');
  }
}
export function loadSaved() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? normalise(JSON.parse(raw)) : null;
  } catch { return null; }
}

function saveView() {
  try { localStorage.setItem(VIEW_KEY, JSON.stringify({ unitId: S.unitId, slot: S.slot, tool: S.tool, letter: S.letter, mode: S.mode, anim: S.anim, dim: S.dim, grid: S.grid, onion: S.onion, anchors: S.anchors })); } catch { /* private mode */ }
}
export function loadView() {
  try { Object.assign(S, JSON.parse(localStorage.getItem(VIEW_KEY) || '{}')); } catch { /* ignore */ }
}

export const copyOf = clone;
