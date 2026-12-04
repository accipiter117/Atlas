// Export to a repo through the GitHub contents API.
//
// The token is a fine-grained personal access token that Matthew pastes into the
// Forge. It is kept only in this browser's local storage and sent only to
// api.github.com. Each file is one commit; a file that has not changed is skipped.

const API = 'https://api.github.com';

export function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
/** Base64 of raw bytes (a PNG). */
export function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export function fromBase64(b64) {
  const bin = atob(String(b64).replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

const encPath = (path) => path.split('/').filter(Boolean).map(encodeURIComponent).join('/');

/** A plain-words reason for a failed request. */
export function explain(status, body) {
  if (status === 401) return 'GitHub refused the token. It may be mistyped or expired: make a new one and paste it again.';
  if (status === 403) return 'The token is not allowed to do this. Check it has Contents: Read and write, and that this repo is in its list.';
  if (status === 404) return 'GitHub could not find that repo or branch. Check the owner, repo and branch, and that the token can see this repo.';
  if (status === 409) return 'The branch moved on while saving. Try again.';
  if (status === 422) return `GitHub rejected the file (${body?.message || 'invalid request'}). Check the path and branch.`;
  return `GitHub answered ${status}${body?.message ? `: ${body.message}` : ''}.`;
}

async function call(target, method, path, body, fetchImpl) {
  const res = await fetchImpl(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${target.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let json = null;
  try { json = await res.json(); } catch { json = null; }
  return { ok: res.ok, status: res.status, json };
}

/** Check the token can see the repo and write to it. */
export async function checkRepo(target, { fetchImpl = fetch } = {}) {
  const r = await call(target, 'GET', `/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}`, null, fetchImpl);
  if (!r.ok) return { ok: false, message: explain(r.status, r.json) };
  const push = !!r.json?.permissions?.push;
  return { ok: push, push, defaultBranch: r.json.default_branch, message: push ? `Ready: the token can write to ${r.json.full_name}.` : `The token can read ${r.json.full_name} but not write to it. Give it Contents: Read and write.` };
}

/** Read a text file from owner/repo on a branch: its text, or null if it is not there. */
export async function readText(target, path, { fetchImpl = fetch } = {}) {
  const r = await call(target, 'GET', `/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/contents/${encPath(path.replace(/^\/+/, ''))}?ref=${encodeURIComponent(target.branch)}`, null, fetchImpl);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${path}: ${explain(r.status, r.json)}`);
  return fromBase64(r.json.content);
}

/**
 * Commit files ([{ path, text }] or [{ path, bytes }] for images) to owner/repo on a branch. With dryRun, only reads:
 * reports for each file whether it would be created, updated or left unchanged.
 */
export async function commitFiles(target, files, { dryRun = false, fetchImpl = fetch, message = 'Sprite Forge export' } = {}) {
  const base = `/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/contents/`;
  const report = [];
  for (const f of files) {
    const path = f.path.replace(/^\/+/, '');
    const got = await call(target, 'GET', `${base}${encPath(path)}?ref=${encodeURIComponent(target.branch)}`, null, fetchImpl);
    if (!got.ok && got.status !== 404) throw new Error(`${path}: ${explain(got.status, got.json)}`);
    const sha = got.ok ? got.json.sha : undefined;
    const content = f.bytes ? bytesToBase64(f.bytes) : toBase64(f.text);
    const same = got.ok && typeof got.json.content === 'string' && got.json.content.replace(/\s/g, '') === content;
    if (same) { report.push({ path, action: 'unchanged' }); continue; }
    if (dryRun) { report.push({ path, action: sha ? 'update' : 'create' }); continue; }
    const put = await call(target, 'PUT', `${base}${encPath(path)}`, { message, content, branch: target.branch, ...(sha ? { sha } : {}) }, fetchImpl);
    if (!put.ok) throw new Error(`${path}: ${explain(put.status, put.json)}`);
    report.push({ path, action: sha ? 'updated' : 'created', url: put.json?.commit?.html_url });
  }
  return report;
}
