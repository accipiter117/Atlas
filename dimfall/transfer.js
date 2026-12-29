// Moving a game between two addresses. A browser keeps saves for each site by itself, so this turns everything
// (the saves, what you own, your settings) into one piece of text to copy out of one page and paste into the other.
'use strict';
(() => {
  const BASE = 'carrick' + (window.BUILD_TAG || ''), TAILS = ['', '-kit', '-save0', '-save1', '-save2', '-outfits'], HEAD = 'DIMFALL1.';
  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const squash = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer());
  const pull = () => { const o = {}; for (const t of TAILS) { const v = localStorage.getItem(BASE + t); if (v) o[t] = v; } return o; };
  const pack = async () => { const b = await squash(new TextEncoder().encode(JSON.stringify(pull())), new CompressionStream('gzip')); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return HEAD + btoa(s); };
  // Reads the text and checks every part of it before anything here is touched. Throws if any of it is not right.
  const open = async text => {
    const c = text.replace(/\s+/g, ''); if (!c.startsWith(HEAD)) throw new Error('head');
    const raw = Uint8Array.from(atob(c.slice(HEAD.length)), x => x.charCodeAt(0)), all = JSON.parse(new TextDecoder().decode(await squash(raw, new DecompressionStream('gzip')))), o = {};
    for (const t of TAILS) { if (all[t] === undefined) continue; const d = JSON.parse(all[t]); if (!d || typeof d !== 'object' || Array.isArray(d) || (t.startsWith('-save') && d.v !== 1)) throw new Error('part'); o[t] = all[t]; }
    if (!Object.keys(o).some(t => t)) throw new Error('empty'); return o;
  };
  const put = o => { const was = pull(); try { for (const t of TAILS) if (t !== '-outfits') localStorage.removeItem(BASE + t); /* saves copied before outfits could be kept leave the ones here alone */ for (const t in o) localStorage.setItem(BASE + t, o[t]); return true; } catch (e) { for (const t of TAILS) localStorage.removeItem(BASE + t); for (const t in was) localStorage.setItem(BASE + t, was[t]); return false; } };
  const css = make('style', { textContent: '#move{margin:0 0 14px}#move summary{cursor:pointer;font-size:18px;color:var(--dim);min-height:44px;display:flex;align-items:center;text-decoration:underline;text-underline-offset:4px}#move summary:hover{color:var(--ink)}#move textarea{display:block;width:100%;height:84px;box-sizing:border-box;background:#1a1914;color:var(--ink);border:1px solid #4a473d;font:14px/1.3 monospace;padding:8px;resize:vertical}#move button{font:inherit;font-weight:800;background:#2a2821;color:var(--ink);border:0;padding:6px 14px;min-height:44px;cursor:pointer;margin:8px 8px 0 0}#move button:hover{background:#3b3830}#move p{margin:8px 0}#move p:empty{margin:0}#move [role=status]{font-weight:800}' });
  const box = make('textarea', { spellcheck: false, autocomplete: 'off' }), say = make('p'), out = make('button', { type: 'button', textContent: 'Copy my saves' }), into = make('button', { type: 'button', textContent: 'Load pasted saves' });
  box.setAttribute('aria-label', 'Your saves as text'); say.setAttribute('role', 'status');
  for (const k of ['keydown', 'keyup']) box.addEventListener(k, e => e.stopPropagation());
  box.oninput = () => { into.textContent = 'Load pasted saves'; say.textContent = ''; };
  out.onclick = async () => {
    if (!Object.keys(pull()).some(t => t)) { say.textContent = 'There is nothing saved here yet.'; return; }
    try { box.value = await pack(); } catch (e) { say.textContent = 'This browser could not write the saves out.'; return; }
    box.focus(); box.select(); let ok = false; try { await navigator.clipboard.writeText(box.value); ok = true; } catch (e) { try { ok = document.execCommand('copy'); } catch (_e) { } }
    say.textContent = ok ? 'Copied. Open the other page, paste it in this same box there, and press Load pasted saves.' : 'Press Ctrl and C to copy the text above, then paste it in this same box on the other page.';
  };
  into.onclick = async () => {
    let o; try { o = await open(box.value); } catch (e) { say.textContent = box.value.trim() ? 'That is not a whole set of saves. Copy it again and paste all of it.' : 'Paste your saves in the box first.'; return; }
    if (Object.keys(pull()).some(t => t.startsWith('-save')) && into.textContent !== 'Replace the saves here?') { into.textContent = 'Replace the saves here?'; return; }
    if (put(o)) { say.textContent = 'Done. Starting again with your saves.'; setTimeout(() => location.reload(), 400); } else say.textContent = 'This browser had no room for them. Nothing here was changed.';
  };
  document.head.append(css);
  document.querySelector('#menu .set').before(Object.assign(make('details', { id: 'move' }, make('summary', { textContent: 'Move your saves' }), make('p', { textContent: 'Saves stay with the web page you made them on. Copy them here, or paste ones from another page.' }), say, box, out, into)));
})();
