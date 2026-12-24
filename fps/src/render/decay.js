// The Decay look: Frontier Strike as if it came off a 1997 console disc.
// Presentation only. The rules, bots and maps are the standard ones; this file
// changes how the same world is drawn, from the numbers in rules/looks/decay.json:
// - the world is drawn small (about 426 x 240) into a hidden picture, then
//   enlarged to the screen with hard pixel edges;
// - every corner of every model jumps to a coarse screen grid, so things
//   wobble as they move;
// - textures warp across each triangle (no perspective correction), are
//   shrunk and drawn without smoothing;
// - smooth-lit materials are lit at their corners (Gouraud) instead of per pixel;
// - colours are cut to a few steps per channel with an ordered dither, after a
//   colour grade;
// - a short, coloured fog hides a short draw distance, and lamps and signs
//   glow through it with a soft neon bloom;
// - animated film grain, in clumps of low-resolution pixels, dithered with the rest;
// - optional scanlines and a curved screen (off by default).
// The standard look never loads any of this: the shader changes are made once at
// page load, before anything is drawn, and only when the Decay look is chosen.

/** Which look this page shows: ?look= first, then decay.html, then the saved choice. */
export function lookOf(params, saved) {
  const asked = params.get('look');
  if (asked === 'decay' || asked === 'standard') return asked;
  if (/decay\.html$/.test(location.pathname)) return 'decay';
  return saved === 'decay' ? 'decay' : 'standard';
}

const num = (x) => Number(x).toFixed(4);

/**
 * Change three.js's shared shader pieces for the Decay look: corners snap to the low
 * resolution grid (perspective cameras only, so shadows and full-screen quads are left
 * alone), and texture coordinates are carried without perspective correction.
 * Must run before the first frame is drawn.
 */
export function patchShaders(cfg) {
  const C = THREE.ShaderChunk;
  if (C.project_vertex.includes('decayGrid')) return;
  const H = num(cfg.resolution.height), cell = num(Math.max(0.25, cfg.snap ?? 1)), affine = num(cfg.affine ?? 1);
  C.uv_pars_vertex = C.uv_pars_vertex.replace(/(#else\s*)varying vec2 vUv;/, '$1vec2 vUv;\n\t\tvarying vec3 vUvA;');
  C.uv_pars_fragment = C.uv_pars_fragment.replace('varying vec2 vUv;', 'varying vec3 vUvA;\n\t#define vUv ( vUvA.xy / vUvA.z )');
  // Shaders that never reach the snapping step (sprites) keep ordinary perspective texturing.
  C.uv_vertex += '\n#if defined( USE_UV ) && ! defined( UVS_VERTEX_ONLY )\n\tvUvA = vec3( vUv, 1.0 );\n#endif\n';
  C.project_vertex += `
if ( projectionMatrix[ 3 ][ 3 ] < 0.5 && gl_Position.w > 0.0 ) {
	vec2 decayGrid = vec2( ${H} * projectionMatrix[ 1 ][ 1 ] / projectionMatrix[ 0 ][ 0 ], ${H} ) * 0.5 / ${cell};
	gl_Position.xy = floor( gl_Position.xy / gl_Position.w * decayGrid + 0.5 ) / decayGrid * gl_Position.w;
}
#if defined( USE_UV ) && ! defined( UVS_VERTEX_ONLY )
	{ float decayK = mix( 1.0, gl_Position.w, ${affine} ); vUvA = vec3( vUv * decayK, decayK ); }
#endif
`;
}

/** Merge two theme objects one level deep (sun and hemi are objects of their own). */
function mergeTheme(a, b) {
  if (!b) return a;
  const out = { ...a, ...b };
  for (const k of ['sun', 'hemi']) if (a[k] || b[k]) out[k] = { ...a[k], ...b[k] };
  return out;
}

/**
 * The map's theme as the Decay look draws it: Decay's '*' and per-map overrides, then its
 * per-weather colours. Where the weather's own fog (already in theme) is shorter than the
 * Decay fog, the weather's wins, so Decay never hides more than the standard look does.
 */
/**
 * The lighter Decay for weak devices (decay.json weak): a shorter fog (so a shorter draw
 * distance too), no bloom pass, and less dressing. Returns a new settings object.
 */
export function weakLook(cfg) {
  const w = cfg.weak ?? {};
  const out = { ...cfg, fogScale: w.fogScale ?? 1, glow: { ...cfg.glow, strength: (cfg.glow?.strength ?? 0) * (w.glow ?? 1) } };
  const k = w.dressScale ?? 1, dress = cfg.art?.dress;
  if (dress && k !== 1) {
    const scale = (d) => {
      const o = { ...d };
      for (const key of ['signs', 'strips', 'ac', 'pipes', 'posters', 'cables', 'boards', 'puddles']) if (typeof o[key] === 'number') o[key] *= k;
      if (o.caps) o.caps = Object.fromEntries(Object.entries(o.caps).map(([n, v]) => [n, Math.round(v * k)]));
      return o;
    };
    out.art = { ...cfg.art, dress: { ...scale(dress), maps: Object.fromEntries(Object.entries(dress.maps ?? {}).map(([m, d]) => [m, scale(d)])) } };
  }
  return out;
}

export function decayTheme(theme, mapId, condId, cfg) {
  const perMap = cfg.themes?.[mapId] ?? {};
  const { conditions: mapConds, ...mapTheme } = perMap;
  const themed = mergeTheme(mergeTheme(mergeTheme(mergeTheme(theme, cfg.themes?.['*']), mapTheme), cfg.conditions?.[condId]), mapConds?.[condId]);
  const own = theme.fog;
  if (themed.fog && (cfg.fogScale ?? 1) !== 1) themed.fog = themed.fog.map((v) => v * cfg.fogScale);
  const mine = themed.fog;
  if (own && mine && own[1] < mine[1]) themed.fog = own;
  // Kept so a raised scope can see as far as the standard look does, and never further.
  themed.standardFog = own;
  // The sky is the fog colour beyond the draw distance, as on the old consoles.
  themed.sky = themed.sky ?? themed.haze;
  return themed;
}

const QUAD_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';

const BRIGHT_FRAG = `
uniform sampler2D tScene; uniform float threshold; varying vec2 vUv;
void main() {
  vec3 c = texture2D( tScene, vUv ).rgb;
  float l = max( c.r, max( c.g, c.b ) );
  gl_FragColor = vec4( c * smoothstep( threshold, 1.0, l ), 1.0 );
}`;

const BLUR_FRAG = `
uniform sampler2D tIn; uniform vec2 step; varying vec2 vUv;
void main() {
  vec3 c = texture2D( tIn, vUv ).rgb * 0.227;
  c += ( texture2D( tIn, vUv + step * 1.385 ).rgb + texture2D( tIn, vUv - step * 1.385 ).rgb ) * 0.316;
  c += ( texture2D( tIn, vUv + step * 3.231 ).rgb + texture2D( tIn, vUv - step * 3.231 ).rgb ) * 0.070;
  gl_FragColor = vec4( c, 1.0 );
}`;

const FINAL_FRAG = `
uniform sampler2D tScene; uniform sampler2D tBloom; uniform vec2 lowSize;
uniform float levels; uniform float dither; uniform float contrast; uniform float saturation; uniform float gamma;
uniform vec3 shadowTint; uniform float shadowAmount; uniform vec3 highlightTint; uniform float highlightAmount;
uniform float glowStrength; uniform float scan; uniform float curve; uniform float vignette;
uniform float grain; uniform float grainSize; uniform float grainColour; uniform float grainSeed; uniform float exposure;
varying vec2 vUv;
float grainHash( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
float bayer( vec2 p ) {
  int x = int( mod( p.x, 4.0 ) ), y = int( mod( p.y, 4.0 ) ), i = x + y * 4;
  float m[ 16 ];
  m[ 0 ] = 0.0; m[ 1 ] = 8.0; m[ 2 ] = 2.0; m[ 3 ] = 10.0; m[ 4 ] = 12.0; m[ 5 ] = 4.0; m[ 6 ] = 14.0; m[ 7 ] = 6.0;
  m[ 8 ] = 3.0; m[ 9 ] = 11.0; m[ 10 ] = 1.0; m[ 11 ] = 9.0; m[ 12 ] = 15.0; m[ 13 ] = 7.0; m[ 14 ] = 13.0; m[ 15 ] = 5.0;
  float v = 0.0;
  for ( int k = 0; k < 16; k++ ) if ( k == i ) v = m[ k ];
  return ( v + 0.5 ) / 16.0;
}
void main() {
  vec2 uv = vUv;
  if ( curve > 0.0 ) {
    vec2 c = uv * 2.0 - 1.0;
    c *= 1.0 + curve * dot( c, c );
    uv = c * 0.5 + 0.5;
    if ( uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ) { gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 ); return; }
  }
  vec2 px = floor( uv * lowSize );
  vec3 col = texture2D( tScene, ( px + 0.5 ) / lowSize ).rgb;
  col += texture2D( tBloom, uv ).rgb * glowStrength;
  col *= exposure;
  float l = dot( col, vec3( 0.299, 0.587, 0.114 ) );
  col = mix( vec3( l ), col, saturation );
  col = ( col - 0.5 ) * contrast + 0.5;
  col = mix( col, shadowTint, shadowAmount * ( 1.0 - smoothstep( 0.0, 0.4, l ) ) );
  col += highlightTint * highlightAmount * smoothstep( 0.55, 1.0, l );
  col = pow( clamp( col, 0.0, 1.0 ), vec3( gamma ) );
  // Film grain: a new speckle pattern several times a second, in clumps of low-resolution
  // pixels, strongest in the mid tones (as on film), before the palette so it is dithered too.
  if ( grain > 0.0 ) {
    vec2 g = floor( px / grainSize ) + grainSeed * vec2( 37.0, 91.0 );
    float n = grainHash( g ) + grainHash( g + 19.7 ) - 1.0;
    vec3 c3 = vec3( grainHash( g + 3.1 ), grainHash( g + 7.3 ), grainHash( g + 11.9 ) ) - 0.5;
    float w = 0.45 + 0.55 * ( 1.0 - abs( l - 0.45 ) * 1.6 );
    col = clamp( col + ( n + c3 * grainColour ) * grain * max( w, 0.25 ), 0.0, 1.0 );
  }
  float d = ( bayer( px ) - 0.5 ) * dither;
  col = clamp( floor( col * ( levels - 1.0 ) + 0.5 + d ) / ( levels - 1.0 ), 0.0, 1.0 );
  if ( scan > 0.0 ) col *= 1.0 - scan * step( 0.5, fract( uv.y * lowSize.y ) );
  if ( vignette > 0.0 ) { vec2 v = uv - 0.5; col *= 1.0 - vignette * dot( v, v ) * 1.6; }
  gl_FragColor = vec4( col, 1.0 );
}`;

export class DecayView {
  /** cfg: rules/looks/decay.json. Takes over where the renderer draws "the screen". */
  constructor(renderer, cfg) {
    this.r = renderer;
    this.cfg = cfg;
    this.crt = false;
    const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false };
    this.low = new THREE.WebGLRenderTarget(4, 4, nearest);
    const soft = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };
    this.bloomA = new THREE.WebGLRenderTarget(4, 4, soft);
    this.bloomB = new THREE.WebGLRenderTarget(4, 4, soft);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    const g = cfg.grade ?? {}, p = cfg.palette ?? {}, glow = cfg.glow ?? {};
    const shader = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.bright = shader(BRIGHT_FRAG, { tScene: { value: this.low.texture }, threshold: { value: glow.threshold ?? 0.75 } });
    this.blur = shader(BLUR_FRAG, { tIn: { value: null }, step: { value: new THREE.Vector2() } });
    this.final = shader(FINAL_FRAG, {
      tScene: { value: this.low.texture }, tBloom: { value: this.bloomA.texture }, lowSize: { value: new THREE.Vector2(4, 4) },
      levels: { value: p.levels ?? 16 }, dither: { value: p.dither ?? 1 },
      contrast: { value: g.contrast ?? 1 }, saturation: { value: g.saturation ?? 1 }, gamma: { value: g.gamma ?? 1 },
      shadowTint: { value: new THREE.Color(g.shadowTint ?? '#000000') }, shadowAmount: { value: g.shadowAmount ?? 0 },
      highlightTint: { value: new THREE.Color(g.highlightTint ?? '#ffffff') }, highlightAmount: { value: g.highlightAmount ?? 0 },
      glowStrength: { value: glow.strength ?? 0 }, scan: { value: 0 }, curve: { value: 0 }, vignette: { value: 0 },
      grain: { value: cfg.grain?.strength ?? 0 }, grainSize: { value: Math.max(1, cfg.grain?.size ?? 1) },
      grainColour: { value: cfg.grain?.colour ?? 0 }, grainSeed: { value: 0 }, exposure: { value: 1 },
    });
    // Through a raised scope: a full-size picture of its own (see scopeTarget and present).
    const crisp = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false };
    this.scopeRT = new THREE.WebGLRenderTarget(4, 4, crisp);
    this.scopedFrame = false;
    this.still = false;
    // From here on, "draw to the screen" means "draw to the small picture"; present() puts
    // the small picture on the real screen at the end of each frame.
    this.toScreen = renderer.setRenderTarget.bind(renderer);
    renderer.setRenderTarget = (target, ...rest) => this.toScreen(target ?? this.low, ...rest);
    this.done = new WeakSet();
  }

  /** The small picture's size for a screen of w by h: the configured height, the screen's shape. */
  resize(w, h) {
    const H = Math.max(60, Math.round(this.cfg.resolution.height));
    const W = Math.max(80, Math.round((H * w) / Math.max(1, h)));
    if (this.low.width === W && this.low.height === H) return;
    this.low.setSize(W, H);
    const bw = Math.max(8, Math.round(W / 2)), bh = Math.max(8, Math.round(H / 2));
    this.bloomA.setSize(bw, bh);
    this.bloomB.setSize(bw, bh);
    this.final.uniforms.lowSize.value.set(W, H);
  }

  /** Scanlines, screen curve and vignette on or off (Settings). */
  setCrt(on) {
    this.crt = !!on;
    const c = this.cfg.crt ?? {};
    this.final.uniforms.scan.value = on ? c.scanlines ?? 0.25 : 0;
    this.final.uniforms.curve.value = on ? c.curve ?? 0.05 : 0;
    this.final.uniforms.vignette.value = on ? c.vignette ?? 0.3 : 0;
  }

  /** Reduced motion: the grain holds still instead of flickering. */
  setStill(on) { this.still = !!on; }

  /** Your own shot: the fog round you flashes warm for a moment (decay.json muzzleFog). */
  muzzleFlash(strength = 1) { this.flashAt = performance.now(); this.flashK = Math.min(1.5, strength); }

  /**
   * A raised magnified scope, for this frame: the eyepiece picture is drawn at full size into
   * its own target (returned, for OpticView.renderScoped), and the fog is pushed back towards
   * the standard look's (decay.json scope.fogScale), never past it, so a scope sees as far as
   * it does in the standard look and the soldier at 60 m is not lost in the haze.
   */
  scopeTarget(w, h, camera) {
    if (this.scopeRT.width !== w || this.scopeRT.height !== h) this.scopeRT.setSize(w, h);
    this.scopedFrame = true;
    const sc = this.cfg.scope ?? {}, fog = this.scene?.fog, std = this.standardFog;
    if (fog && !this.scopeFogWas) {
      this.scopeFogWas = [fog.near, fog.far, camera.far];
      const k = sc.fogScale ?? 1;
      fog.near = Math.max(fog.near, std ? Math.min(fog.near * k, std[0]) : fog.near * k);
      fog.far = std ? Math.min(Math.max(fog.far, fog.far * k), Math.max(fog.far, std[1])) : fog.far * k;
      camera.far = Math.max(camera.far, fog.far * (this.cfg.fogDraw ?? 1.1));
      camera.updateProjectionMatrix();
      this.scopeCam = camera;
    }
    return this.scopeRT;
  }

  /** Start of a frame: everything drawn goes into the small picture. */
  begin() {
    this.scopedFrame = false;
    // A muzzle flash lights the fog: its colour leans warm for a moment, undone in present().
    const mf = this.cfg.muzzleFog, fog = this.scene?.fog;
    this.fogWas = null;
    if (mf && fog && this.flashAt) {
      const t = (performance.now() - this.flashAt) / (mf.ms ?? 90);
      if (t < 1) {
        this.fogWas = fog.color.clone();
        this.flashColour ??= new THREE.Color(mf.colour ?? '#ffb060');
        fog.color.lerp(this.flashColour, (mf.amount ?? 0.3) * this.flashK * (1 - t));
        if (this.scene.background?.isColor) { this.bgWas = this.scene.background.clone(); this.scene.background.copy(fog.color); }
      }
    }
    // The painted sky stays centred on the camera (it is "infinitely" far away).
    if (this.sky && this.camera) this.sky.position.copy(this.camera.position);
    this.toScreen(this.low);
  }

  /** End of a frame: the neon bloom, then the small picture onto the screen, graded and dithered. */
  present() {
    const r = this.r, auto = r.autoClear;
    // The grain changes grain.fps times a second (film ran at 24 frames), not every frame drawn.
    if (!this.still) this.final.uniforms.grainSeed.value = Math.floor((performance.now() / 1000) * (this.cfg.grain?.fps ?? 24)) % 997;
    r.autoClear = false;
    const pass = (mat, target) => { this.quad.material = mat; this.toScreen(target); r.clear(); r.render(this.quadScene, this.cam); };
    if ((this.cfg.glow?.strength ?? 0) > 0) {
      pass(this.bright, this.bloomA);
      this.blur.uniforms.tIn.value = this.bloomA.texture; this.blur.uniforms.step.value.set(1 / this.bloomA.width, 0);
      pass(this.blur, this.bloomB);
      this.blur.uniforms.tIn.value = this.bloomB.texture; this.blur.uniforms.step.value.set(0, 1 / this.bloomA.height);
      pass(this.blur, this.bloomA);
    }
    if (this.scopedFrame) {
      // The scope picture, graded like the world but on a finer grid, with lighter dither and
      // grain and a little more light, so you can see clearly through the glass (decay.json scope).
      const u = this.final.uniforms, sc = this.cfg.scope ?? {};
      const was = [u.tScene.value, u.lowSize.value.clone(), u.dither.value, u.grain.value, u.glowStrength.value, u.exposure.value];
      const H = Math.min(this.scopeRT.height, sc.height ?? 540);
      u.tScene.value = this.scopeRT.texture;
      u.lowSize.value.set(Math.round((H * this.scopeRT.width) / this.scopeRT.height), H);
      u.dither.value *= sc.dither ?? 0.35; u.grain.value *= sc.grain ?? 0.4; u.glowStrength.value = 0; u.exposure.value = sc.exposure ?? 1.15;
      pass(this.final, null);
      [u.tScene.value] = was; u.lowSize.value.copy(was[1]); [, , u.dither.value, u.grain.value, u.glowStrength.value, u.exposure.value] = was;
    } else pass(this.final, null);
    r.autoClear = auto;
    if (this.scopeFogWas && this.scene?.fog) {
      [this.scene.fog.near, this.scene.fog.far, this.scopeCam.far] = this.scopeFogWas;
      this.scopeCam.updateProjectionMatrix();
      this.scopeFogWas = null;
    }
    if (this.fogWas && this.scene?.fog) { this.scene.fog.color.copy(this.fogWas); if (this.bgWas) this.scene.background.copy(this.bgWas); this.fogWas = this.bgWas = null; }
  }

  /**
   * After a map is built: smooth-lit materials become corner-lit, textures shrink and lose
   * their smoothing, glowing materials shine through the fog, and the camera stops at the
   * fog's far edge. Materials are shared between maps, so each is changed once.
   */
  afterWorld(root, scene, camera, map = null, theme = null, mapId = '') {
    this.scene = scene;
    const swaps = new Map();
    const convert = () => root.traverse((o) => {
      if (!o.material) return;
      const list = [].concat(o.material).map((m) => this.material(m, swaps));
      o.material = Array.isArray(o.material) ? list : list[0];
    });
    convert();
    if (theme) this.standardFog = theme.standardFog ?? null;
    if (scene.fog) {
      camera.far = Math.max(camera.near * 10, scene.fog.far * (this.cfg.fogDraw ?? 1.1));
      camera.updateProjectionMatrix();
      scene.background = scene.fog.color.clone();
    }
    // Decay's own art (decayArt.js): dressing, the painted sky, ground detail and baked corner light.
    if (this.art && map) {
      if (theme) { this.theme = theme; this.mapId = mapId.split(':')[0]; }
      const sky = this.art.decorate(root, map, this.theme ?? theme, this.cfg, this.mapId ?? mapId, camera);
      if (sky) this.sky = sky;
      this.camera = camera;
      convert(); // the dressing's glowing signs shine through the fog too
    }
  }

  /**
   * The capture point markers: their letters stay clear of the fog (like a HUD marker), so
   * A, B and C read from anywhere on the map as they do in the standard look.
   */
  afterPoints(groups) {
    for (const g of groups) g.traverse((o) => { if (o.isSprite) { o.material.fog = false; o.material.needsUpdate = true; } });
  }

  material(m, swaps) {
    if (this.cfg.gouraud && m.isMeshPhongMaterial) {
      if (!m.userData.decayLambert) {
        const l = new THREE.MeshLambertMaterial({
          color: m.color, map: m.map, vertexColors: m.vertexColors, side: m.side, transparent: m.transparent,
          opacity: m.opacity, emissive: m.emissive, emissiveMap: m.emissiveMap, alphaTest: m.alphaTest, fog: m.fog,
        });
        l.userData = m.userData;
        l.userData.flat = !!m.flatShading; // rocks: Decay's art gives them a rock texture
        if (m.userData.weather || m.userData.wear) l.onBeforeCompile = m.onBeforeCompile;
        m.userData.decayLambert = l;
      }
      swaps.set(m, m.userData.decayLambert);
      m = m.userData.decayLambert;
    }
    if (this.done.has(m)) return m;
    this.done.add(m);
    for (const key of ['map', 'emissiveMap']) if (m[key]) this.texture(m[key]);
    // Glowing things (unlit materials and additive glows) keep most of their light through the fog.
    const glowing = (m.isMeshBasicMaterial && m.userData.noShadow) || (m.isSpriteMaterial && m.blending === THREE.AdditiveBlending);
    // Lamp halos are dimmed (glow.haloOpacity): the bloom already spreads their light, and a
    // lamp beside the camera otherwise filled a corner of the screen.
    if (m.isSpriteMaterial && m.blending === THREE.AdditiveBlending) m.opacity *= this.cfg.glow?.haloOpacity ?? 1;
    if (glowing && !m.onBeforeCompile.toString().includes('decayFog')) {
      const keep = num(this.cfg.glow?.fogKeep ?? 0.4);
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `/* decayFog */
#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fogDepth * fogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, fogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor * ${keep} );
#endif`);
      };
      m.needsUpdate = true;
    }
    return m;
  }

  /** A texture drawn small and without smoothing, as the old consoles did. */
  texture(tex) {
    if (tex.userData?.decay) return;
    tex.userData = { ...tex.userData, decay: true };
    const t = this.cfg.textures ?? {};
    const img = tex.image;
    // Decay's own painted textures are already small; only the standard ones are shrunk.
    if (img && img.width && img.getContext && !img.decayArt && (t.scale ?? 1) < 1) {
      const w = Math.max(t.minSize ?? 16, Math.round(img.width * t.scale)), h = Math.max(t.minSize ?? 16, Math.round(img.height * t.scale));
      if (w < img.width) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        tex.image = c;
      }
    }
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.anisotropy = 1;
    tex.needsUpdate = true;
  }
}
