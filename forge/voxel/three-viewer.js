// The three.js viewer for Sprite Forge 3D soldiers (forge/voxel/three-viewer.html): pick a soldier and
// an animation, turn round him at eye level, check him against a 1.8 m post and at 10 to 40 m, and see
// what he costs to draw (triangles, draw calls, file size).
import { build } from './three/voxel3d.js';

const THREE = window.THREE;
const ROOT = '../../fps/assets/models/';
const LOOKS = { cubes: '', smooth: 'smooth/', preview: 'preview/' };
let look = LOOKS[new URLSearchParams(location.search).get('look')] ?? 'smooth/';
let previews = new Set();
let lod = '';
const BASE = () => `${ROOT}${look}`;
const $ = (id) => document.getElementById(id);
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fa3b5); scene.fog = new THREE.Fog(0x8fa3b5, 60, 140);
const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 200);
scene.add(new THREE.HemisphereLight(0xe4ecf4, 0x5a5242, 1.0));
const sun = new THREE.DirectionalLight(0xfff2dc, 0.9); sun.position.set(-6, 10, 5); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 40 });
scene.add(sun); scene.add(sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0x7d7358 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const grid = new THREE.GridHelper(80, 80, 0x5d5543, 0x6d6450); grid.position.y = 0.002; scene.add(grid);
// The 1.8 m post, with marks at 0.5 m and 1.2 m, a metre to his left.
const post = new THREE.Group(); post.position.set(1, 0, 0);
const postMat = new THREE.MeshLambertMaterial({ color: 0xe8e2d0 });
const pole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.8, 0.05), postMat); pole.position.y = 0.9; pole.castShadow = true; post.add(pole);
for (const [h, c] of [[0.5, 0x3b7d3b], [1.2, 0xc9a227], [1.8, 0xb03030]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.05), new THREE.MeshLambertMaterial({ color: c })); m.position.y = h - 0.0125; post.add(m); }
scene.add(post);

let index = null; let soldier = null; let model = null; let fileBytes = 0; let crowd = [];
let team = ''; let paused = false; let t0 = performance.now(); let tPaused = 0;
const q0 = new URLSearchParams(location.search);
const orbit = { yaw: Number(q0.get('yaw') ?? 0.6), pitch: 0.05, dist: Number(q0.get('d') || 3), target: new THREE.Vector3(0, Number(q0.get('ty') || 1.0), 0) };

function placeCamera() {
  const eye = 1.7; // eye level: the camera looks at him from where a player stands
  const d = orbit.dist; const y = Math.max(0.2, eye + Math.sin(orbit.pitch) * d * 0.5);
  camera.position.set(orbit.target.x + Math.sin(orbit.yaw) * d, y, orbit.target.z + Math.cos(orbit.yaw) * d);
  camera.lookAt(orbit.target.x, d > 5 ? 1.0 : orbit.target.y, orbit.target.z);
}

let loading = 0;
function showLooks(id) {
  // "Next look" only for soldiers being tried in it (fps/assets/models/preview/).
  const btn = $('look').querySelector('[data-look="preview/"]'); btn.hidden = !previews.has(id);
  if (btn.hidden && look === 'preview/') look = 'smooth/';
  // A soldier that exists only in the next look has no cube or smooth version to show.
  const only = onlyNext.has(id);
  for (const x of $('look').children) if (x.dataset.look !== 'preview/') x.hidden = only;
  if (only) look = 'preview/';
  for (const x of $('look').children) x.classList.toggle('on', x.dataset.look === look);
  // The next look comes in three versions by distance.
  $('lod').hidden = look !== 'preview/'; if (look !== 'preview/') lod = '';
  for (const x of $('lod').children) x.classList.toggle('on', x.dataset.lod === lod);
}
async function loadUnit(id) {
  showLooks(id);
  // Picking quickly: only the last soldier asked for is shown, and the old one always goes first.
  const ticket = ++loading;
  const r = await fetch(`${BASE()}${id}${lod}.json`); const text = await r.text();
  if (ticket !== loading) return;
  fileBytes = text.length; model = JSON.parse(text);
  if (soldier) { soldier.dispose(); soldier = null; }
  for (const c of crowd) c.dispose(); crowd = [];
  soldier = build(THREE, model, { teamColour: team || undefined });
  scene.add(soldier.object);
  const sel = $('anim'); const keep = sel.value; sel.innerHTML = '';
  for (const [name, a] of Object.entries(soldier.anims)) { const o = document.createElement('option'); o.value = name; o.textContent = `${name} (${a.frames} frames${a.loop ? ', loops' : ''})`; sel.append(o); }
  sel.value = soldier.anims[keep] ? keep : 'idle'; t0 = performance.now();
}

function makeCrowd() {
  for (const c of crowd) c.dispose(); crowd = [];
  if (!index) return;
  for (let i = 0; i < 19; i++) {
    // Same file for every soldier is fine for a cost check; spread them over 20 m in front.
    const s = build(THREE, model, { teamColour: i % 2 ? '#3f8fd6' : '#d0452f' });
    s.object.position.set(((i % 5) - 2) * 2.5, 0, -4 - Math.floor(i / 5) * 4); s.object.rotation.y = (i * 0.7) % (Math.PI * 2);
    s.phase = i * 137; scene.add(s.object); crowd.push(s);
  }
  $("crowd").textContent = "Back to one";
}

function stats() {
  const u = index && index.units.find((x) => x.id === model?.unit);
  const info = renderer.info.render;
  $('stats').innerHTML = model ? [
    `<b>${model.name}</b> (${model.unit})`,
    `Triangles: <b>${soldier.triangles}</b> per soldier`,
    `Draw calls this frame: <b>${info.calls}</b> (ground, grid, post and ${1 + crowd.length} soldier${crowd.length ? 's' : ''}; shadows add a pass)`,
    `File: <b>${(fileBytes / 1024).toFixed(1)} KB</b>, ${Object.keys(model.anims).length} animations`,
    `Standing height: <b>${u ? u.height.toFixed(2) : '?'} m</b>`,
    `Team colour letters: ${model.team.colours.map((i) => model.letters[i]).join(' ') || 'none'}`,
  ].join('<br>') : '';
}

function frame(now) {
  const rect = canvas.getBoundingClientRect();
  if (canvas.width !== Math.round(rect.width * renderer.getPixelRatio())) { renderer.setSize(rect.width, rect.height, false); camera.aspect = rect.width / rect.height; camera.updateProjectionMatrix(); }
  const t = paused ? tPaused : now - t0;
  if (soldier) {
    soldier.setAim((Number($('aim').value) * Math.PI) / 180);
    soldier.play($('anim').value, t);
    for (const c of crowd) c.play($('anim').value, t + c.phase);
  }
  placeCamera(); renderer.render(scene, camera);
  if (Math.floor(now / 250) !== frame.last) { frame.last = Math.floor(now / 250); stats(); }
  requestAnimationFrame(frame);
}

// Orbit by drag (mouse or finger), zoom by wheel or pinch.
const pointers = new Map(); let pinch = 0;
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); });
canvas.addEventListener('pointerup', (e) => { pointers.delete(e.pointerId); pinch = 0; });
canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); pinch = 0; });
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  const [x, y] = pointers.get(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 1) { orbit.yaw -= (e.clientX - x) * 0.01; orbit.pitch = Math.max(-0.6, Math.min(1.2, orbit.pitch + (e.clientY - y) * 0.01)); }
  else { const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) orbit.dist = Math.max(1.2, Math.min(60, orbit.dist * (pinch / d))); pinch = d; }
});
canvas.addEventListener('wheel', (e) => { e.preventDefault(); orbit.dist = Math.max(1.2, Math.min(60, orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });

$('unit').addEventListener('change', () => loadUnit($('unit').value));
$('anim').addEventListener('change', () => { t0 = performance.now(); tPaused = 0; });
$('team').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; team = b.dataset.team; for (const x of $('team').children) x.classList.toggle('on', x === b); if (soldier) { if (team) soldier.setTeamColour(team); else loadUnit(model.unit); } });
$('range').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; orbit.dist = Number(b.dataset.d); for (const x of $('range').children) x.classList.toggle('on', x === b); });
$('pause').addEventListener('click', () => { paused = !paused; if (paused) tPaused = performance.now() - t0; else t0 = performance.now() - tPaused; $('pause').textContent = paused ? 'Play' : 'Pause'; });
$('crowd').addEventListener('click', () => { if (crowd.length) { for (const c of crowd) c.dispose(); crowd = []; $('crowd').textContent = '20 soldiers'; } else makeCrowd(); });

index = await (await fetch(`${ROOT}index.json`)).json();
let previewIndex = { units: [] };
try { previewIndex = await (await fetch(`${ROOT}preview/index.json`)).json(); } catch { /* no next look yet */ }
previews = new Set(previewIndex.units.map((u) => u.id));
// Soldiers that so far exist only in the next look (a new unit) join the list too.
const mainIds = new Set(index.units.map((u) => u.id));
index.units.push(...previewIndex.units.filter((u) => !mainIds.has(u.id)));
const onlyNext = new Set(previewIndex.units.filter((u) => !mainIds.has(u.id)).map((u) => u.id));
for (const u of index.units) { const o = document.createElement('option'); o.value = u.id; o.textContent = u.name; $('unit').append(o); }
const want = new URLSearchParams(location.search).get('unit');
$('unit').value = index.units.some((u) => u.id === want) ? want : index.units[0].id;
$('team').children[0].classList.add('on');
for (const x of $('look').children) x.classList.toggle('on', x.dataset.look === look);
$('lod').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; lod = b.dataset.lod; loadUnit($('unit').value); });
$('look').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; look = b.dataset.look; for (const x of $('look').children) x.classList.toggle('on', x === b); loadUnit($('unit').value); }); $('range').children[0].classList.add('on');
await loadUnit($('unit').value);
const anim = new URLSearchParams(location.search).get('anim'); if (anim && soldier.anims[anim]) $('anim').value = anim;
requestAnimationFrame(frame);
