// Small page helpers: build elements, open dialogs, download files.

/** h('button.tool', { onclick, title }, 'Text', child) builds an element. */
export function h(tag, attrs = {}, ...kids) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) el.style.setProperty(sk.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`), sv);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

// Line icons drawn in code (no image files), 24 x 24.
const ICONS = {
  pencil: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  eraser: 'M8 20h12M4 15l8-8 6 6-6 6H8z',
  fill: 'M5 12l7-7 7 7-7 7zM19 14c1 2 2 3 2 4a2 2 0 01-4 0c0-1 1-2 2-4z',
  picker: 'M14 4l6 6-2 2-6-6zM12 8l-8 8v4h4l8-8',
  line: 'M5 19L19 5M5 19h0M19 5h0',
  move: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  eyeOff: 'M3 3l18 18M10 6a9 9 0 012-1c6 0 10 7 10 7a17 17 0 01-3 4M6 7c-3 2-4 5-4 5s4 7 10 7a9 9 0 004-1',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  play: 'M7 4l13 8-13 8z',
  pause: 'M7 4h4v16H7zM14 4h4v16h-4z',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  mirror: 'M12 3v18M9 6L3 12l6 6zM15 6l6 6-6 6z',
  help: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4M12 17h0',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  open: 'M3 7h6l2 2h10v10H3z',
  export: 'M12 3v12M7 8l5-5 5 5M5 15v5h14v-5',
  close: 'M6 6l12 12M18 6L6 18',
};
export function icon(name, label) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'icon'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name] || ICONS.help);
  svg.append(path);
  if (!label) return svg;
  return [svg, h('span.label', {}, label)];
}

/** A modal dialog. Returns { el, body, close }. */
export function dialog(title, { wide = false, onClose } = {}) {
  const body = h('div.dlg-body');
  const close = () => { el.close(); el.remove(); if (onClose) onClose(); };
  const id = `dlg-${Math.random().toString(36).slice(2, 8)}`;
  const el = h(`dialog.dlg${wide ? '.wide' : ''}`, { onclose: () => el.remove(), 'aria-labelledby': id },
    h('header.dlg-head', {}, h('h2', { id }, title), h('button.icon-btn', { onclick: close, 'aria-label': 'Close', title: 'Close' }, icon('close'))),
    body);
  el.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  document.body.append(el);
  el.showModal();
  return { el, body, close };
}

/** Ask a yes or no question in a dialog. Resolves true or false. */
export function confirmBox(title, message, yes = 'Yes', no = 'Cancel') {
  return new Promise((resolve) => {
    let answered = false;
    const d = dialog(title, { onClose: () => { if (!answered) resolve(false); } });
    d.body.append(
      typeof message === 'string' ? h('p', {}, message) : message,
      h('div.row.end', {},
        h('button', { onclick: () => { answered = true; d.close(); resolve(false); } }, no),
        h('button.primary', { onclick: () => { answered = true; d.close(); resolve(true); } }, yes)));
  });
}

/** Ask for a line of text. Resolves the text, or null when cancelled. */
export function askText(title, label, value = '') {
  return new Promise((resolve) => {
    let answered = false;
    const d = dialog(title, { onClose: () => { if (!answered) resolve(null); } });
    const input = h('input', { type: 'text', value });
    const ok = () => { answered = true; d.close(); resolve(input.value.trim()); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    d.body.append(h('label.field', {}, h('span', {}, label), input), h('div.row.end', {}, h('button', { onclick: () => { answered = true; d.close(); resolve(null); } }, 'Cancel'), h('button.primary', { onclick: ok }, 'OK')));
    input.focus(); input.select();
  });
}

export function download(name, data, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

let toastTimer = null;
export function toast(text, kind = '') {
  let el = $('#toast');
  if (!el) { el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(el); }
  el.textContent = text; el.className = `show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 3200);
}
