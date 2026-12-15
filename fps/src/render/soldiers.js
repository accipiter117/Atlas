// Soldiers drawn as Sprite Forge billboards, Doom style: an upright picture
// that always turns to face the camera, showing whichever of the 8 facings
// matches the angle you see the soldier from. Presentation only.

import { heightOf, lit, glinting } from '../sim/match.js';

const DIR_COUNT = 8;

const VERT = `
varying vec2 vUv;
#include <fog_pars_vertex>
void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = `
uniform sampler2D map;
uniform vec4 rect;
uniform float flash;
uniform float shade;
uniform float heat;
uniform float warmth;
varying vec2 vUv;
#include <fog_pars_fragment>
void main() {
  vec4 c = texture2D(map, vec2(mix(rect.x, rect.z, vUv.x), mix(rect.y, rect.w, vUv.y)));
  if (c.a < 0.5) discard;
  gl_FragColor = vec4(mix(c.rgb * shade, vec3(1.0, 0.95, 0.85), flash), 1.0);
  // Seen through a thermal scope: a body glows white, cooling to grey after death.
  if (heat > 0.5) gl_FragColor = vec4(vec3(mix(0.42, 1.0, warmth) * (0.86 + 0.14 * dot(c.rgb, vec3(0.3, 0.5, 0.2)))), 1.0);
  #include <fog_fragment>
}`;

/** Loads one packed sheet (tools/fps-pack-sprites.py). */
export async function loadSheet(base, unit) {
  const [meta, img] = await Promise.all([
    fetch(`${base}/${unit}.json`).then((r) => r.json()),
    new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = `${base}/${unit}.png`; }),
  ]);
  const tex = new THREE.Texture(img);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { meta, tex, img, W: img.width, H: img.height };
}

const plane = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0);

/** A soft round dot, painted once, for the tiny marker over each team mate. */
let dotTex = null;
function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(16, 16, 11, 0, Math.PI * 2); g.fill();
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}
/** A scope's glint: a bright four-pointed star with a soft glow. */
let glintTex = null;
function glintTexture() {
  if (glintTex) return glintTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.12, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,240,200,0.6)'); r.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  // Four thin rays, brightest in the middle.
  for (const [w, a] of [[3, 0.55], [1.5, 1]]) {
    g.fillStyle = `rgba(255,255,250,${a})`;
    g.fillRect(0, 32 - w / 2, 64, w); g.fillRect(32 - w / 2, 0, w, 64);
  }
  glintTex = new THREE.CanvasTexture(c);
  return glintTex;
}

/** A glint's size on screen. */
const GLINT_SIZE = 0.08;
/** The dot's size on screen (a fixed size however far away the soldier is). */
const DOT_SIZE = 0.014;

export class SoldierView {
  constructor(scene, sheets, teamColours) {
    this.scene = scene;
    this.sheets = sheets;
    this.teamColours = teamColours;
    this.views = new Map();
    this.shadowGeo = new THREE.CircleGeometry(0.45, 16).rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false });
    // Light conditions (set by the game for each match): how dark sprites are, and torches.
    this.env = { shade: 1, cond: null, torch: null, myTorch: false };
    const beam = new THREE.ConeGeometry(1, 1, 18, 1, true);
    beam.translate(0, -0.5, 0).rotateX(Math.PI / 2);
    this.beamGeo = beam;
    this.beamMat = new THREE.MeshBasicMaterial({ color: '#fff1c8', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  }

  ensure(s) {
    let v = this.views.get(s.id);
    if (v && v.unit === s.unit) return v;
    if (v) this.remove(s.id);
    const sheet = this.sheets.get(s.unit);
    if (!sheet) return null;
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, rect: { value: new THREE.Vector4() }, flash: { value: 0 }, shade: { value: 1 }, heat: { value: 0 }, warmth: { value: 1 } }]),
      vertexShader: VERT, fragmentShader: FRAG, fog: true, side: THREE.DoubleSide,
    });
    mat.uniforms.map.value = sheet.tex;
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(plane, mat);
    group.add(mesh);
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.position.y = 0.02;
    // A tiny dot over each team mate (same size on screen near or far).
    const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: this.teamColours[s.team], fog: false, sizeAttenuation: false, depthWrite: false }));
    marker.scale.set(DOT_SIZE, DOT_SIZE, 1);
    this.scene.add(group, shadow, marker);
    v = { unit: s.unit, sheet, group, mesh, mat, shadow, marker, anim: '', animStart: 0, flash: 0, wasAlive: s.alive };
    this.views.set(s.id, v);
    return v;
  }

  remove(id) {
    const v = this.views.get(id);
    if (!v) return;
    this.scene.remove(v.group, v.shadow, v.marker);
    if (v.beam) this.scene.remove(v.beam);
    if (v.glint) this.scene.remove(v.glint);
    v.mat.dispose();
    v.marker.material.dispose();
    this.views.delete(id);
  }

  /** Bodies as a thermal sight sees them (white hot), or back to normal; returns what to draw in the heat pass. */
  thermal(on) {
    const out = [];
    for (const v of this.views.values()) { v.mat.uniforms.heat.value = on ? 1 : 0; out.push(v.group); }
    return out;
  }

  flash(id) { const v = this.views.get(id); if (v) v.flash = 1; }

  /** Draw every soldier for this frame. alpha blends between the last two ticks. */
  update(state, rules, camera, playerId, alpha, nowMs, dtMs) {
    const camX = camera.position.x, camZ = camera.position.z;
    const me = state.soldiers.find((s) => s.id === playerId);
    for (const s of state.soldiers) {
      if (s.id === playerId) continue;
      const v = this.ensure(s);
      if (!v) continue;
      const deadFor = s.alive ? 0 : state.timeMs - s.deathMs;
      const visible = s.alive || deadFor < 6000;
      v.mat.uniforms.warmth.value = s.alive ? 1 : Math.max(0, 1 - deadFor / 6000);
      v.group.visible = v.shadow.visible = visible;
      // Enemies your team has spotted (a drone, a recon ping, a perk) show a red marker too.
      const spotted = !!me && s.team !== me.team && s.alive && !s.downed && s.spottedUntil?.[me.team] > state.timeMs;
      v.marker.visible = visible && s.alive && me && s.team === me.team || (visible && s.alive && !!s.vip) || (visible && spotted);
      // Wounded allies' dots pulse red and white (medics also get a revive marker on the HUD).
      v.marker.material.color.set(s.downed ? (Math.floor(nowMs / 300) % 2 ? '#ff3b2a' : '#ffffff') : spotted ? '#ff3b2a' : this.teamColours[s.team]);
      // The VIP's marker: gold and big enough to pick out at range.
      v.markerBase ??= v.marker.scale.clone();
      if (s.vip) { v.marker.material.color.set('#ffd24a'); v.marker.scale.set(DOT_SIZE * 2.6, DOT_SIZE * 2.6, 1); } else v.marker.scale.copy(v.markerBase);
      if (!visible) continue;
      const x = s.px + (s.x - s.px) * alpha, z = s.pz + (s.z - s.pz) * alpha;
      const feet = (s.py ?? s.y) + (s.y - (s.py ?? s.y)) * alpha;
      v.group.position.set(x, feet, z);
      v.shadow.position.set(x, feet + 0.02, z);
      v.group.rotation.y = Math.atan2(camX - x, camZ - z);

      // Which facing: the soldier's heading measured against the line to the camera.
      let tx = camX - x, tz = camZ - z;
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
      const sx = fx * tz - fz * tx;
      const sy = fx * tx + fz * tz;
      const dir = ((Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) % DIR_COUNT) + DIR_COUNT) % DIR_COUNT;

      const { name, start, hold } = this.pickAnim(s, state, rules, v);
      if (name !== v.anim) { v.anim = name; v.animStart = start ?? nowMs; }
      const a = v.sheet.meta.anims[name] ?? v.sheet.meta.anims.idle;
      const seq = a.dirs[dir];
      let i;
      if (hold !== undefined) i = hold < 0 ? seq.length + hold : hold;
      else {
        const t = (name === 'death' ? state.timeMs - (s.downed ? s.downAtMs : s.deathMs) : nowMs - v.animStart) / a.ms;
        i = a.loop ? Math.floor(t) % seq.length : Math.min(seq.length - 1, Math.floor(t));
      }
      const f = v.sheet.meta.frames[seq[Math.max(0, Math.min(seq.length - 1, i))]];
      const mpp = v.sheet.meta.mpp;
      const [fxp, fyp, fw, fh, ox, oy] = f;
      v.mat.uniforms.rect.value.set(fxp / v.sheet.W, 1 - (fyp + fh) / v.sheet.H, (fxp + fw) / v.sheet.W, 1 - fyp / v.sheet.H);
      v.mesh.scale.set(fw * mpp, fh * mpp, 1);
      v.mesh.position.set(-ox * mpp, -(fh - oy) * mpp, 0);
      // Behind low cover the picture sinks so only what the rules expose shows over it:
      // the top of the head when hiding, head and shoulders when peeking to fire.
      v.group.position.y = feet + (s.alive && s.cover > 0 ? Math.min(0, heightOf(rules, s) - oy * mpp) : 0);
      // A scope aimed your way by day glints at the head, flickering as the sight moves.
      const glint = !!(this.env.cond && s.team !== me?.team && glinting(rules, this.env.cond, s, camX, camZ));
      if (glint && !v.glint) {
        v.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTexture(), depthWrite: false, transparent: true, sizeAttenuation: false, fog: false }));
        this.scene.add(v.glint);
      }
      if (v.glint) {
        v.glint.visible = glint;
        if (glint) {
          // The same size on screen however far away, so a distant sniper still shows.
          const k = 0.75 + 0.25 * Math.sin(nowMs / 90 + s.id);
          v.glint.position.set(x + tx * 0.35, v.group.position.y + heightOf(rules, s) * 0.9, z + tz * 0.35);
          v.glint.scale.setScalar(GLINT_SIZE * k);
          v.glint.material.opacity = k;
        }
      }
      v.flash = Math.max(0, v.flash - dtMs / 120);
      v.mat.uniforms.flash.value = v.flash * 0.8;
      v.marker.position.set(x, feet + heightOf(rules, s) + 0.3, z);
      // In poor light a soldier is dark unless lit up: their torch, a flare, a muzzle flash, or your torch on them.
      const env = this.env;
      let shade = env.shade;
      if (env.cond && env.shade < 1 && s.alive && lit(state, env.cond, s)) shade = Math.max(shade, 0.9);
      if (env.myTorch && env.torch && me && s.alive) {
        const dx = x - camX, dz = z - camZ, d = Math.hypot(dx, dz);
        const off = Math.abs(((Math.atan2(-dx, -dz) - me.yaw) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
        if (d < env.torch.range && off < env.torch.coneDeg * Math.PI / 360) shade = Math.max(shade, 1 - d / env.torch.range * 0.4);
      }
      v.mat.uniforms.shade.value = shade;
      // Their torch beam, when on in the dark.
      const beamOn = !!(env.cond?.dark && s.alive && !s.downed && s.torch && env.torch);
      if (beamOn && !v.beam) { v.beam = new THREE.Mesh(this.beamGeo, this.beamMat); this.scene.add(v.beam); }
      if (v.beam) {
        v.beam.visible = beamOn;
        if (beamOn) {
          const L = env.torch.range * 0.55, R = Math.tan(env.torch.coneDeg * Math.PI / 360) * L;
          v.beam.position.set(x - Math.sin(s.yaw) * 0.3, feet + heightOf(rules, s) * 0.8, z - Math.cos(s.yaw) * 0.3);
          v.beam.rotation.set(s.pitch, s.yaw, 0, 'YXZ');
          v.beam.scale.set(R, R, L);
        }
      }
    }
    for (const id of [...this.views.keys()]) if (!state.soldiers.some((s) => s.id === id)) this.remove(id);
  }

  pickAnim(s, state, rules, v) {
    const has = (n) => !!v.sheet.meta.anims[n];
    if (!s.alive || s.downed) return { name: 'death', start: 0 };
    const firing = state.timeMs - s.lastShotMs < 220;
    const moving = s.moving > 0.3;
    if (s.stance === 'prone') {
      if (moving && has('crawl')) return { name: 'crawl' };
      if (firing && has('proneShoot')) return { name: 'proneShoot' };
      return { name: 'prone', hold: -1 };
    }
    if (s.cover > 0 && s.peek) return firing ? { name: 'shoot' } : { name: 'idle' };
    if (s.stance === 'crouch') {
      if (firing && has('crouchShoot')) return { name: 'crouchShoot' };
      if (moving && has('crouchWalk')) return { name: 'crouchWalk' };
      if (has('crouch')) return { name: 'crouch', hold: -1 };
      // No crouch drawn for this soldier: the middle of getting up from prone is a kneel.
      return { name: 'rise', hold: Math.floor(v.sheet.meta.anims.rise.dirs[0].length / 2) };
    }
    if (firing) return { name: 'shoot' };
    if (s.reloadMs > 0 && has('reload')) return { name: 'reload' };
    if (s.moving > 4.8 && has('run')) return { name: 'run' };
    if (moving) return { name: 'walk' };
    return { name: 'idle' };
  }
}
