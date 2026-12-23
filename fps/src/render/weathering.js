// Weathering: a small addition to the world's materials that breaks up the clean,
// computer-drawn look. Worked out from each spot's position in the world, so the
// same prefab panel looks different on every building and nothing repeats:
// - patches of lighter and darker paint or soil (large and small),
// - fine grit that fades out with distance (so far surfaces never shimmer),
// - rain streaks down walls, grime rising from the ground at the foot of walls,
// - the map's dust settled on anything facing up (roofs, crate lids, rocks).
// The ground gets its own mix: soil patches, darker damp hollows and pebble specks.
// Strengths come from rules/game.json (look.weathering). Presentation only.

const shared = {
  uDust: { value: new THREE.Color('#b07a52') },
  uFloorY: { value: 0 },
};

const NOISE = `
varying vec3 vWPos;
varying vec3 vWNorm;
varying float vWDist;
uniform vec3 uDust;
uniform float uFloorY;
uniform float uMode;
uniform float uVar;
uniform float uGrit;
uniform float uStreak;
uniform float uGrime;
uniform float uDustTop;
float wHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wHash(i), wHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(wHash(i + vec3(0.0, 1.0, 0.0)), wHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(wHash(i + vec3(0.0, 0.0, 1.0)), wHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(wHash(i + vec3(0.0, 1.0, 1.0)), wHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
`;

const SURFACE = `
{
  vec3 P = vWPos; vec3 N = normalize(vWNorm);
  float near = 1.0 - smoothstep(12.0, 45.0, vWDist);
  vec3 col = diffuseColor.rgb;
  if (uMode < 0.5) {
    float big = wNoise(P * 0.23) * 0.6 + wNoise(P * 0.61) * 0.4;
    float grit = (wNoise(P * 7.0) * 0.5 + wNoise(P * 19.0) * 0.5 - 0.5) * near;
    float side = 1.0 - abs(N.y);
    float up = max(N.y, 0.0);
    float streak = wNoise(vec3((P.x + P.z) * 2.7, P.y * 0.18, (P.x - P.z) * 0.05));
    col *= mix(1.0, 0.84 + 0.32 * big, uVar);
    col *= 1.0 + 0.22 * grit * uGrit;
    col *= 1.0 - uStreak * side * smoothstep(0.5, 0.85, streak) * 0.42 * (0.4 + 0.6 * big) * smoothstep(-0.5, 2.0, P.y - uFloorY);
    float grime = (1.0 - smoothstep(0.0, 0.3 + 1.1 * big, P.y - uFloorY)) * side;
    col = mix(col, uDust * 0.6, clamp(grime * uGrime * 0.7, 0.0, 1.0));
    float dusty = up * smoothstep(0.4, 0.75, big + grit * 0.3);
    col = mix(col, uDust * 1.05, clamp(dusty * uDustTop * 0.6, 0.0, 1.0));
  } else {
    vec3 Q = vec3(P.x, 0.0, P.z);
    float b1 = wNoise(Q * 0.045), b2 = wNoise(Q * 0.17 + 7.0), m = wNoise(Q * 0.9 + 3.0);
    float f1 = wNoise(Q * 4.5), f2 = wNoise(Q * 23.0 + 11.0);
    col *= 1.0 + uVar * (0.3 * (b1 - 0.5) + 0.14 * (b2 - 0.5) + 0.1 * (m - 0.5));
    col = mix(col, uDust * 0.55, smoothstep(0.62, 0.9, b2) * 0.22 * uGrime);
    col = mix(col, uDust * 1.1, smoothstep(0.7, 0.95, b1) * 0.18 * uDustTop);
    float specks = (smoothstep(0.8, 0.9, f2) * -0.1 + smoothstep(0.9, 0.97, f1) * 0.08 + (f1 - 0.5) * 0.14 + (f2 - 0.5) * 0.08) * near;
    col *= 1.0 + specks * uGrit;
  }
  diffuseColor.rgb = col;
}
`;

function patch(shader, u) {
  Object.assign(shader.uniforms, shared, u);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNorm;\nvarying float vWDist;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNorm = normalize(mat3(modelMatrix) * objectNormal);\nvWDist = -mvPosition.z;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${NOISE}`)
    .replace('#include <map_fragment>', `#include <map_fragment>\n${SURFACE}`);
}

/** The settings for one kind of surface from look.weathering (a preset name), as shader values. */
function valuesFor(look, preset) {
  const p = look?.weathering?.[preset] ?? look?.weathering?.surface ?? {};
  return {
    uMode: { value: preset === 'ground' ? 1 : 0 },
    uVar: { value: p.patches ?? 0 },
    uGrit: { value: p.grit ?? 0 },
    uStreak: { value: p.streaks ?? 0 },
    uGrime: { value: p.grime ?? 0 },
    uDustTop: { value: p.dust ?? 0 },
  };
}

/**
 * Adds weathering to a Lambert or Phong material (once). The preset's numbers can change
 * between maps: they live on the material and are refreshed by setWeathering.
 */
// Another look can switch weathering off (the Decay look bakes its own wear into textures and corners).
let enabled = true;
/** Weathering on or off for every material made from now on. Presentation only. */
export function setWeatherEnabled(on) { enabled = !!on; }

export function weather(material, preset, look) {
  if (!enabled || !material || material.userData.weather) return material;
  const u = valuesFor(look, preset);
  material.userData.weather = { preset, u };
  material.onBeforeCompile = (shader) => patch(shader, material.userData.weather.u);
  material.needsUpdate = true;
  return material;
}

/** The map's dust colour and the strengths from the rules, for every weathered material. */
export function setWeathering(dust, look, materials) {
  shared.uDust.value.set(dust);
  for (const m of materials) {
    const w = m.userData.weather;
    if (!w) continue;
    const fresh = valuesFor(look, w.preset);
    for (const k of Object.keys(fresh)) w.u[k].value = fresh[k].value;
  }
}
