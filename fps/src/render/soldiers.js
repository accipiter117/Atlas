// Soldiers, drawn one of two ways (Settings, Soldiers):
// - 3D models exported from Sprite Forge 3D (fps/assets/models, loaded by
//   forge/voxel/three/voxel3d.js): real skinned bodies lit by the scene, with
//   their team's colour on the armband or markings, aiming up and down.
// - The older Sprite Forge billboards, Doom style: an upright picture that
//   always turns to face the camera, showing whichever of the 8 facings matches
//   the angle you see the soldier from. Kept as a fallback, and used for any
//   unit without a model.
// Presentation only.

import { heightOf, lit, glinting } from '../sim/match.js';
import { build as buildModel } from '../../../forge/voxel/three/voxel3d.js';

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

/**
 * Faction marks that light themselves a little (the Decay look): the corners painted in the
 * model's team colours (armbands, markings) glow with their own colour, so the look's bloom
 * carries them through dusk and fog (the Legion's white disc sits on the glowing band). Found by colour before the
 * team colour is applied (the loader paints each corner from the palette, times brighten).
 */
function glowMarks(m, file, k0, k, night = null, teamColour = '#ffffff') {
  // Team colours only: white also paints the medics' helmets, which would blow out.
  const team = new Set(file.team?.colours ?? []);
  if (!team.size) return;
  // At night (decay.json soldiers.night): a soft rim of his team's colour on the faces turned
  // side on to you, and a little light on his own colours, so his shape reads against the dark.
  // Drawn with the normal depth test, so a wall still hides him completely.
  const nightU = { decayNight: { value: 0 }, decayRim: { value: new THREE.Color(teamColour) }, decayRimK: { value: night?.rim ?? 0 }, decayRimPow: { value: night?.rimPower ?? 2 }, decaySelf: { value: night?.self ?? 0 } };
  m.userData = m.userData ?? {};
  m.userData.decayNight = nightU.decayNight;
  const hex = (h) => { const n = parseInt(h.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.min(1, (x / 255) * k0)); };
  const marks = [...team].map((i) => hex(file.palette[i]));
  const col = m.mesh.geometry.attributes.color, mask = new Float32Array(col.count);
  for (let i = 0; i < col.count; i++) {
    const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
    if (marks.some((c) => Math.abs(c[0] - r) < 1e-3 && Math.abs(c[1] - g) < 1e-3 && Math.abs(c[2] - b) < 1e-3)) mask[i] = 1;
  }
  m.mesh.geometry.setAttribute('decayMark', new THREE.BufferAttribute(mask, 1));
  const mat = m.mesh.material;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.decayMarkGlow = { value: k };
    Object.assign(shader.uniforms, nightU);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float decayMark;\nvarying float vDecayMark;\nvarying float vDecayRim;\nuniform float decayRimPow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDecayMark = decayMark;')
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvDecayRim = pow( 1.0 - abs( normalize( transformedNormal ).z ), decayRimPow );');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vDecayMark;\nvarying float vDecayRim;\nuniform float decayMarkGlow;\nuniform float decayNight;\nuniform vec3 decayRim;\nuniform float decayRimK;\nuniform float decaySelf;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vDecayMark * decayMarkGlow;\ntotalEmissiveRadiance += decayNight * ( decayRim * vDecayRim * decayRimK + diffuseColor.rgb * decaySelf );');
  };
  mat.customProgramCacheKey = () => 'decayMark';
  mat.needsUpdate = true;
}

/** Distance versions of a 3D soldier, finest first. */
const LEVELS = ['near', 'mid', 'far'];
/** Where each version takes over, in metres (rules/game.json graphics presets override). */
const LOD_DEFAULT = { near: 30, mid: 80, band: 0.1, buildsPerFrame: 2, keepMs: 15000 };

/** Roughly how tall a 3D soldier stands in each stance (the models' own heights), for sinking behind cover. */
const MODEL_HEIGHT = { stand: 1.8, crouch: 1.2, prone: 0.65 };

export class SoldierView {
  /**
   * models: unit id to its 3D model file (may fill in later); brighten: per team, every
   * model colour multiplied (the Legion's near black kit is lifted a little);
   * use3d: asked each frame, so the setting can change mid match; squadColour: your own
   * squad's map dots.
   */
  constructor(scene, sheets, teamColours, { models = new Map(), brighten = [], use3d = () => true, squadColour = null, lod = () => LOD_DEFAULT, baseFov = () => 75, markGlow = 0, night = null } = {}) {
    this.night = night;
    this.squadColour = squadColour;
    this.markGlow = markGlow;
    this.lod = lod;
    this.baseFov = baseFov;
    this.buildsLeft = 0;
    this.scene = scene;
    this.sheets = sheets;
    this.models = models;
    this.brighten = brighten;
    this.use3d = use3d;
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
    const kind = this.use3d() && this.models.has(s.unit) ? 'model' : 'sprite';
    if (v && v.unit === s.unit && v.kind === kind) return v;
    if (v) this.remove(s.id);
    if (kind === 'model') return this.ensureModel(s);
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
    v = { kind: 'sprite', unit: s.unit, sheet, group, mesh, mat, shadow, marker, anim: '', animStart: 0, flash: 0, wasAlive: s.alive };
    this.views.set(s.id, v);
    return v;
  }

  /** A 3D soldier: his own skinned mesh (so his own team colour), with the same shadow and marker as a sprite. */
  /**
   * A 3D soldier: an outer group we place and turn, holding whichever distance version is
   * showing. Each version is built the first time it is needed (a few a frame at most, so a
   * crowd coming into view never stalls a frame), kept while it is in use, and freed when it
   * has gone unused for a while. Each soldier builds his own, for his own team colour.
   */
  ensureModel(s) {
    const files = this.models.get(s.unit);
    const group = new THREE.Group();
    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: this.teamColours[s.team], fog: false, sizeAttenuation: false, depthWrite: false }));
    marker.scale.set(DOT_SIZE, DOT_SIZE, 1);
    this.scene.add(group, shadow, marker);
    const v = { kind: 'model', unit: s.unit, team: s.team, built: {}, usedAt: {}, level: '', model: null, group, mat: null, shadow, marker, anim: '', animStart: 0, flash: 0, warmth: 1, heat: false, wasAlive: s.alive };
    this.views.set(s.id, v);
    // The first version always builds at once (the coarsest loaded), so nobody is ever invisible.
    const first = [...LEVELS].reverse().find((l) => files[l]);
    this.showLevel(v, first, true);
    return v;
  }

  /** Build a distance version for this soldier (false if the frame's budget is spent and force is off). */
  buildLevel(v, level, force) {
    if (v.built[level]) return true;
    if (!force && this.buildsLeft <= 0) return false;
    this.buildsLeft--;
    const file = this.models.get(v.unit)[level], k0 = this.brighten[v.team] || 1;
    const m = buildModel(THREE, file, { teamColour: this.markGlow > 0 ? undefined : this.teamColours[v.team], brighten: k0 });
    m.mesh.material.emissive = m.mesh.material.emissive || new THREE.Color(0, 0, 0);
    if (this.markGlow > 0) { glowMarks(m, file, k0, this.markGlow, this.night, this.teamColours[v.team]); m.setTeamColour(this.teamColours[v.team]); }
    v.built[level] = m;
    return true;
  }

  /** Show a distance version in place of the current one, carrying over glow, heat and pose. */
  showLevel(v, level, force = false) {
    if (!level || level === v.level) return;
    if (!this.buildLevel(v, level, force)) return;
    const next = v.built[level], prev = v.model;
    if (prev) {
      v.group.remove(prev.object);
      next.mesh.material.emissive.copy(prev.mesh.material.emissive);
      next.mesh.material.color.copy(prev.mesh.material.color);
    }
    v.group.add(next.object);
    v.model = next; v.mat = next.mesh.material; v.level = level;
  }

  /**
   * Which version a soldier should show: by his distance from the camera, scaled by zoom (through
   * a scope a far soldier fills the view, so he gets the close version). A band either side of
   * each switch stops a soldier on the line flicking back and forth.
   */
  pickLevel(v, d, camera) {
    const L = { ...LOD_DEFAULT, ...this.lod() };
    const zoom = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((this.baseFov() * Math.PI) / 360);
    const seen = d * Math.min(1, zoom);
    const cur = LEVELS.indexOf(v.level);
    const edge = (i) => (i === 0 ? L.near : L.mid) * (1 + (cur > i ? -L.band : L.band));
    let want = seen < edge(0) ? 0 : seen < edge(1) ? 1 : 2;
    // A version not loaded yet (they arrive coarsest first): the nearest coarser one, else finer.
    const files = this.models.get(v.unit) ?? {};
    while (want < 2 && !files[LEVELS[want]]) want++;
    while (want > 0 && !files[LEVELS[want]]) want--;
    return LEVELS[want];
  }

  /** Free versions a soldier hasn't shown for a while (a crowd that passed close by). */
  trimLevels(v, nowMs) {
    const keep = (this.lod().keepMs ?? LOD_DEFAULT.keepMs);
    v.usedAt[v.level] = nowMs;
    for (const l of LEVELS) {
      if (l !== v.level && v.built[l] && nowMs - (v.usedAt[l] ?? 0) > keep) { v.built[l].dispose(); delete v.built[l]; }
    }
  }

  remove(id) {
    const v = this.views.get(id);
    if (!v) return;
    this.scene.remove(v.group, v.shadow, v.marker);
    if (v.beam) this.scene.remove(v.beam);
    if (v.glint) this.scene.remove(v.glint);
    if (v.kind === 'model') for (const m of Object.values(v.built)) m.dispose(); else v.mat.dispose();
    v.marker.material.dispose();
    this.views.delete(id);
  }

  /** Bodies as a thermal sight sees them (white hot), or back to normal; returns what to draw in the heat pass. */
  thermal(on) {
    const out = [];
    for (const v of this.views.values()) {
      if (v.kind === 'model') {
        // White hot from its own glow (colours off), cooling to grey after death.
        v.mat.color.setScalar(on ? 0.12 : 1);
        if (on) v.mat.emissive.setScalar(0.42 + 0.58 * v.warmth); else v.mat.emissive.setScalar(0);
      } else v.mat.uniforms.heat.value = on ? 1 : 0;
      out.push(v.group);
    }
    return out;
  }

  flash(id) { const v = this.views.get(id); if (v) v.flash = 1; }

  /** Draw every soldier for this frame. alpha blends between the last two ticks. */
  update(state, rules, camera, playerId, alpha, nowMs, dtMs) {
    const camX = camera.position.x, camZ = camera.position.z;
    this.buildsLeft = this.lod().buildsPerFrame ?? LOD_DEFAULT.buildsPerFrame;
    this.camera = camera;
    const me = state.soldiers.find((s) => s.id === playerId);
    for (const s of state.soldiers) {
      if (s.id === playerId) continue;
      const v = this.ensure(s);
      if (!v) continue;
      const deadFor = s.alive ? 0 : state.timeMs - s.deathMs;
      const visible = s.alive || deadFor < 6000;
      v.warmth = s.alive ? 1 : Math.max(0, 1 - deadFor / 6000);
      if (v.kind === 'sprite') v.mat.uniforms.warmth.value = v.warmth;
      v.group.visible = v.shadow.visible = visible;
      // Enemies your team has spotted (a drone, a recon ping, a perk) show a red marker too.
      const spotted = !!me && s.team !== me.team && s.alive && !s.downed && s.spottedUntil?.[me.team] > state.timeMs;
      v.marker.visible = visible && s.alive && me && s.team === me.team || (visible && s.alive && !!s.vip) || (visible && spotted);
      // Wounded allies' dots pulse red and white (medics also get a revive marker on the HUD).
      // Your own squad's dots are in the squad colour, the rest of your team in the team colour.
      const mine = this.squadColour && me && s.squad >= 0 && s.squad === me.squad;
      v.marker.material.color.set(s.downed ? (Math.floor(nowMs / 300) % 2 ? '#ff3b2a' : '#ffffff') : spotted ? '#ff3b2a' : mine ? this.squadColour : this.teamColours[s.team]);
      // The VIP's marker: gold and big enough to pick out at range.
      v.markerBase ??= v.marker.scale.clone();
      if (s.vip) { v.marker.material.color.set('#ffd24a'); v.marker.scale.set(DOT_SIZE * 2.6, DOT_SIZE * 2.6, 1); } else v.marker.scale.copy(v.markerBase);
      if (!visible) continue;
      const x = s.px + (s.x - s.px) * alpha, z = s.pz + (s.z - s.pz) * alpha;
      const feet = (s.py ?? s.y) + (s.y - (s.py ?? s.y)) * alpha;
      v.shadow.position.set(x, feet + 0.02, z);
      let tx = camX - x, tz = camZ - z;
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      if (v.kind === 'model') this.poseModel(v, s, state, rules, x, feet, z, nowMs);
      else this.poseSprite(v, s, state, rules, x, feet, z, tx, tz, nowMs);
      this.extras(v, s, state, rules, me, x, feet, z, tx, tz, camX, camZ, nowMs, dtMs);
    }
    for (const id of [...this.views.keys()]) if (!state.soldiers.some((s) => s.id === id)) this.remove(id);
  }

  /** A 3D soldier: placed, turned to his heading, animated, aiming where he looks. */
  poseModel(v, s, state, rules, x, feet, z, nowMs) {
    const cam = this.camera.position;
    this.showLevel(v, this.pickLevel(v, Math.hypot(x - cam.x, feet + 1 - cam.y, z - cam.z), this.camera));
    this.trimLevels(v, nowMs);
    // The sim's heading 0 faces -z; the models face +z.
    v.group.rotation.y = s.yaw + Math.PI;
    const { name, start, hold } = this.pickAnim(s, state, rules, v);
    if (name !== v.anim) { v.anim = name; v.animStart = start ?? nowMs; }
    const a = v.model.anims[name] ? name : 'idle';
    const info = v.model.anims[a];
    let t;
    if (hold !== undefined) t = (hold < 0 ? info.frames + hold : hold) * info.ms;
    else t = name === 'death' ? state.timeMs - (s.downed ? s.downAtMs : s.deathMs) : nowMs - v.animStart;
    v.model.setAim(s.alive && !s.downed ? s.pitch : 0);
    v.model.play(a, t);
    // Behind low cover the body sinks so only what the rules expose shows over it.
    const stood = MODEL_HEIGHT[s.stance] ?? MODEL_HEIGHT.stand;
    v.group.position.set(x, feet + (s.alive && s.cover > 0 ? Math.min(0, heightOf(rules, s) - stood) : 0), z);
  }

  /** A billboard soldier: the right facing and frame of his sheet. */
  poseSprite(v, s, state, rules, x, feet, z, tx, tz, nowMs) {
    {
      v.group.position.set(x, feet, z);
      v.group.rotation.y = Math.atan2(tx, tz);

      // Which facing: the soldier's heading measured against the line to the camera.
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
    }
  }

  /** What both kinds share: scope glint, hit flash, team marker, light and torch beam. */
  extras(v, s, state, rules, me, x, feet, z, tx, tz, camX, camZ, nowMs, dtMs) {
    {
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
      if (v.kind === 'sprite') v.mat.uniforms.flash.value = v.flash * 0.8;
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
      if (v.kind === 'sprite') v.mat.uniforms.shade.value = shade;
      else {
        // Decay at night: his rim and self-light switch on (dead bodies fade out with them).
        // It fades out close to the camera (nearFull metres and in), where he is big enough to see
        // anyway and a full rim washed him out to a pale block.
        const decayNight = v.model.userData?.decayNight;
        if (decayNight) {
          const n = this.night ?? {}, dCam = Math.hypot(x - camX, z - camZ);
          const near = Math.min(1, Math.max(0, (dCam - (n.nearFull ?? 3)) / Math.max(0.1, (n.farFull ?? 14) - (n.nearFull ?? 3))));
          decayNight.value = env.cond?.dark && s.alive ? (n.nearMin ?? 0.25) + (1 - (n.nearMin ?? 0.25)) * near : 0;
        }
        // A model is lit by the scene already; a torch or flare on him in the dark lifts him
        // the same amount as a sprite, and a hit flashes him pale.
        // The lift brightens his own colours (not a white glow, which flattened him to a cut-out).
        const lift = Math.max(0, shade - env.shade), f = v.flash * 0.6;
        // Decay's flat-coloured soldiers saturate sooner, so their lift has a ceiling (decay.json soldiers.night.liftMax).
        v.mat.color.setScalar(decayNight ? Math.min(1 + lift * 6, this.night?.liftMax ?? 2.5) : 1 + lift * 6);
        v.mat.emissive.setRGB(f + lift * 0.05, f * 0.95 + lift * 0.05, f * 0.85 + lift * 0.05);
      }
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
  }

  pickAnim(s, state, rules, v) {
    const has = (n) => (v.kind === 'model' ? !!v.model.anims[n] : !!v.sheet.meta.anims[n]);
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
      if (has('crouch')) return v.kind === 'model' ? { name: 'crouch' } : { name: 'crouch', hold: -1 };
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
