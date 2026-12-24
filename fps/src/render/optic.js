// What you see through your sight. Red dot, holographic and ring sights draw
// their reticle crisply inside the sight's own window (projected from the gun
// model), so each one looks like what it is. Magnified optics (prism, scopes,
// a flipped magnifier) are seen through an eyepiece: the world inside is
// magnified, the world around it stays in view at normal size, blurred and
// darkened behind the dark ring of the scope tube, and the eyepiece drifts a
// little with your movement and breathing while the reticle stays on the aim
// point. Thermal and night scopes change the picture inside the eyepiece.
// Every look comes from rules/loadouts.json optics. Presentation only: none
// of this changes the match.

const DEG = Math.PI / 180;

const QUAD_VERT = `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const QUAD_FRAG = `
uniform sampler2D wide;
uniform sampler2D scope;
uniform vec2 res;
uniform vec2 wideTexel;
uniform vec2 aim;
uniform vec2 centre;
uniform float radius;
uniform float side;
uniform float ring;
uniform float darken;
uniform float picture;
uniform float time;
uniform float grain;
uniform float gain;
uniform vec3 tint;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 uv = p / res;
  // Around the scope: the unmagnified world, soft and dim (a small blur on a quarter size picture).
  vec3 bg = vec3(0.0);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) bg += texture2D(wide, uv + vec2(float(i), float(j)) * wideTexel * 1.5).rgb;
  bg = bg / 9.0 * darken;
  // Inside the eyepiece: the magnified world, fixed to the aim point.
  vec2 su = (p - aim) / side + 0.5;
  if (picture > 0.5 && picture < 1.5) su = (floor(su * 220.0) + 0.5) / 220.0;
  vec3 sc = texture2D(scope, su).rgb;
  float n = hash(floor(p / 2.0) + fract(time * 7.13)) - 0.5;
  if (picture > 0.5 && picture < 1.5) {
    sc = vec3(clamp(sc.r + n * grain, 0.0, 1.0));
  } else if (picture > 1.5) {
    float l = dot(sc, vec3(0.3, 0.55, 0.15)) * gain;
    l = l / (1.0 + l * 0.3) + n * grain;
    sc = clamp(tint * l, 0.0, 1.0);
  }
  // The eye box: shift your eye and a dark crescent creeps in from one side.
  vec2 off = centre - aim;
  float pupil = 1.0 - smoothstep(radius * 0.8, radius * 1.02, length(p - centre - off * 1.6));
  sc *= mix(0.04, 1.0, pupil);
  float d = length(p - centre);
  float lens = 1.0 - smoothstep(radius - 1.5, radius + 1.0, d);
  float tube = 1.0 - smoothstep(radius * (1.0 + ring), radius * (1.0 + ring * 1.8), d);
  vec3 outside = mix(bg, vec3(0.018, 0.018, 0.02), tube);
  // A faint highlight on the tube's rim, lit from the top left like the rest of the map.
  float rim = smoothstep(radius * 1.004, radius * 1.02, d) * (1.0 - smoothstep(radius * 1.02, radius * 1.05, d));
  outside += rim * 0.08 * max(0.0, dot(normalize(p - centre), normalize(vec2(-1.0, 1.0))));
  gl_FragColor = vec4(mix(outside, sc, lens), 1.0);
}`;

// Thermal: the world in cool greys (surfaces facing up a little warmer from the sun), fading with distance.
const THERMAL_VERT = `
#include <common>
varying vec3 vN;
varying float vD;
void main() {
  vec3 objectNormal = vec3(normal);
  #include <defaultnormal_vertex>
  vN = normalize(transformedNormal);
  #include <begin_vertex>
  #include <project_vertex>
  vD = -mvPosition.z;
}`;
const THERMAL_FRAG = `
uniform float cold;
uniform mat3 viewUp;
varying vec3 vN;
varying float vD;
void main() {
  vec3 n = normalize(viewUp * vN);
  float g = cold + 0.16 * clamp(n.y, 0.0, 1.0) + 0.07 * clamp(-n.x, 0.0, 1.0) + 0.03 * clamp(n.z, 0.0, 1.0);
  g *= mix(1.0, 0.75, clamp(vD / 160.0, 0.0, 1.0));
  gl_FragColor = vec4(vec3(g), 1.0);
}`;

/** A reticle shape list drawn into a 2D context already moved to the aim point and scaled to reticle units. */
function drawShapes(ctx, ret, unit) {
  const minW = 1 / unit;
  for (const sh of ret.shapes) {
    const c = sh.c ?? ret.colour;
    ctx.fillStyle = c; ctx.strokeStyle = c;
    const glow = sh.glow ?? ret.glow;
    ctx.shadowColor = glow ? c : 'transparent';
    ctx.shadowBlur = glow ? 6 : 0;
    ctx.beginPath();
    if (sh.t === 'dot') { ctx.arc(0, 0, sh.r, 0, Math.PI * 2); ctx.fill(); }
    else if (sh.t === 'ring') { ctx.lineWidth = Math.max(minW, sh.w); ctx.arc(0, 0, sh.r, 0, Math.PI * 2); ctx.stroke(); }
    else if (sh.t === 'line') { ctx.lineWidth = Math.max(minW, sh.w); ctx.moveTo(sh.a[0], sh.a[1]); ctx.lineTo(sh.b[0], sh.b[1]); ctx.stroke(); }
    else if (sh.t === 'poly') { sh.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); }
    else if (sh.t === 'dots') {
      for (let i = 0; i < sh.n; i++) {
        const x = sh.from[0] + sh.step[0] * i, y = sh.from[1] + sh.step[1] * i;
        if (Math.hypot(x, y) < 1) continue;
        ctx.moveTo(x + sh.r, y); ctx.arc(x, y, sh.r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }
  ctx.shadowBlur = 0;
}

export class OpticView {
  /** canvas: the 2D overlay the reticles are drawn on; optics: rules.loadouts.optics. */
  constructor(canvas, optics) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.optics = optics;
    this.wideRT = null; this.scopeRT = null;
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.Camera();
    const b = optics.blur;
    this.uniforms = {
      wide: { value: null }, scope: { value: null }, res: { value: new THREE.Vector2() }, wideTexel: { value: new THREE.Vector2() },
      aim: { value: new THREE.Vector2() }, centre: { value: new THREE.Vector2() }, radius: { value: 1 }, side: { value: 1 },
      ring: { value: b.ring }, darken: { value: b.darken }, picture: { value: 0 }, time: { value: 0 },
      grain: { value: 0 }, gain: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) },
    };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: QUAD_VERT, fragmentShader: QUAD_FRAG, depthTest: false, depthWrite: false }));
    quad.frustumCulled = false;
    this.quadScene.add(quad);
    this.thermalMat = new THREE.ShaderMaterial({ uniforms: { cold: { value: optics.pictures.thermal.cold }, viewUp: { value: new THREE.Matrix3() } }, vertexShader: THERMAL_VERT, fragmentShader: THERMAL_FRAG });
    this.size = new THREE.Vector2();
    this.drawn = false;
  }

  /** How a sight looks: its entry in optics.sights (with any magnified zoom step folded in), or null for plain irons. */
  sightOf(model, step = 0) {
    const o = this.optics.sights[model.sight];
    if (!o) return null;
    const out = { ...o, reticle: (model.sight === 'scope' && model.reticle) || o.reticle };
    if (o.magnified && step > 0) Object.assign(out, o.magnified);
    return out;
  }

  /** The zoom levels this sight offers (one level unless it has steps). */
  steps(model, baseZoom) {
    return this.optics.sights[model.sight]?.steps ?? [baseZoom];
  }

  resize(w, h, dpr) {
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr;
  }

  clear() {
    if (!this.drawn) return;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawn = false;
  }

  /**
   * Draw the magnified view through an eyepiece. scene and camera are the
   * world's; baseFov is your normal field of view; sway is the eyepiece's
   * drift in screen heights; soldiers gives the thermal hooks.
   */
  renderScoped(renderer, scene, camera, o) {
    const { sight, zoom, baseFov, sway, timeS, soldiers } = o;
    if (o.target) this.size.set(o.target.width, o.target.height); else renderer.getDrawingBufferSize(this.size);
    const W = this.size.x, H = this.size.y;
    const R = sight.porthole / 100 * H;
    const side = Math.ceil(R * 2.5);
    const b = this.optics.blur;
    const ww = Math.max(16, Math.round(W * b.scale)), wh = Math.max(16, Math.round(H * b.scale));
    if (!this.wideRT || this.wideRT.width !== ww || this.wideRT.height !== wh) { this.wideRT?.dispose(); this.wideRT = new THREE.WebGLRenderTarget(ww, wh); }
    if (!this.scopeRT || this.scopeRT.width !== side) { this.scopeRT?.dispose(); this.scopeRT = new THREE.WebGLRenderTarget(side, side); }
    const fov = camera.fov, aspect = camera.aspect, auto = renderer.shadowMap.autoUpdate;
    // The world around the scope, at (nearly) normal size.
    camera.fov = baseFov / b.wideZoom; camera.aspect = W / H; camera.updateProjectionMatrix();
    renderer.setRenderTarget(this.wideRT); renderer.clear(); renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = false;
    // The magnified world: the square picture behind the eyepiece, side pixels across.
    const half = Math.tan(baseFov * DEG / 2) / zoom * (side / H);
    camera.fov = 2 * Math.atan(half) / DEG; camera.aspect = 1; camera.updateProjectionMatrix();
    renderer.setRenderTarget(this.scopeRT);
    if (sight.picture === 'thermal') this.thermalPass(renderer, scene, camera, soldiers);
    else { renderer.clear(); renderer.render(scene, camera); }
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = auto;
    camera.fov = fov; camera.aspect = aspect; camera.updateProjectionMatrix();
    // Put it together on screen.
    const u = this.uniforms;
    u.wide.value = this.wideRT.texture; u.scope.value = this.scopeRT.texture;
    u.res.value.set(W, H); u.wideTexel.value.set(1 / ww, 1 / wh);
    u.aim.value.set(W / 2, H / 2);
    u.centre.value.set(W / 2 + sway.x * H, H / 2 - sway.y * H);
    u.radius.value = R; u.side.value = side; u.time.value = timeS;
    const pic = sight.picture ? this.optics.pictures[sight.picture] : null;
    u.picture.value = sight.picture === 'thermal' ? 1 : sight.picture === 'night' ? 2 : 0;
    u.grain.value = pic?.grain ?? 0; u.gain.value = pic?.gain ?? 1;
    if (pic?.tint) u.tint.value.set(...pic.tint);
    // The finished picture goes to the screen, or to o.target when a look wants to finish it
    // itself (Decay grades the scope picture at a finer grid than the world around it).
    renderer.setRenderTarget(o.target ?? null);
    renderer.clear();
    renderer.render(this.quadScene, this.quadCam);
  }

  /** A thermal picture: the world flat and cool with no fog, smoke or weather, then every body white hot on top. */
  thermalPass(renderer, scene, camera, soldiers) {
    const fog = scene.fog, bg = scene.background;
    const t = this.optics.pictures.thermal;
    scene.fog = null;
    scene.background = new THREE.Color(t.cold * 0.5, t.cold * 0.5, t.cold * 0.5);
    const hidden = [];
    scene.traverse((ob) => { if (ob.visible && (ob.isSprite || ob.isPoints || ob.isLine)) { ob.visible = false; hidden.push(ob); } });
    const bodies = soldiers.thermal(true);
    const bodyVis = bodies.map((g) => g.visible);
    for (const g of bodies) g.visible = false;
    camera.updateMatrixWorld();
    this.thermalMat.uniforms.viewUp.value.setFromMatrix4(camera.matrixWorld);
    scene.overrideMaterial = this.thermalMat;
    renderer.clear(); renderer.render(scene, camera);
    scene.overrideMaterial = null;
    // Bodies on top, still hidden behind walls (the depth from the first pass is kept).
    const top = scene.children.map((c) => c.visible);
    scene.children.forEach((c) => { if (!c.isLight) c.visible = false; });
    bodies.forEach((g, i) => { g.visible = bodyVis[i]; });
    scene.background = null;
    renderer.render(scene, camera);
    scene.children.forEach((c, i) => { c.visible = top[i]; });
    bodies.forEach((g, i) => { g.visible = bodyVis[i]; });
    soldiers.thermal(false);
    for (const ob of hidden) ob.visible = true;
    scene.fog = fog; scene.background = bg;
  }

  /**
   * Draw a reticle on the overlay. at: the aim point in CSS pixels; clip: a
   * circle { x, y, r } or a polygon [[x, y], ...] it is seen through, in CSS
   * pixels; scale grows it (a magnifier); alpha fades it in.
   */
  reticle(name, at, clip, scale = 1, alpha = 1) {
    const ret = this.optics.reticles[name];
    if (!ret || alpha <= 0) return;
    const ctx = this.ctx, dpr = this.dpr ?? 1;
    const unit = (this.canvas.height / dpr) / 100 * scale;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    if (Array.isArray(clip)) clip.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    else if (clip.rx) ctx.ellipse(clip.x, clip.y, clip.rx, clip.ry, 0, 0, Math.PI * 2);
    else ctx.arc(clip.x, clip.y, clip.r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.translate(at.x, at.y);
    ctx.scale(unit, unit);
    drawShapes(ctx, ret, unit * dpr);
    ctx.restore();
    this.drawn = true;
  }
}
