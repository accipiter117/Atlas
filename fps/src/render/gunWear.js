// Wear on your own gun: worked out in the gun's own space (so it stays put on the
// gun as it sways and recoils), from each spot's position and facing.
// - Fine grit and faint blotches, so no part is one flat colour.
// - Bare metal showing through on edges: the chamfered faces (the ones not
//   square to the gun) are where hands and holsters rub, so paint wears there.
// - Thin scratches running along the gun's length, catching the light.
// - Uneven sheen: some areas more handled (shinier) than others.
// Presentation only.

const NOISE = `
varying vec3 vGPos;
varying vec3 vGNorm;
uniform float uEdge;
uniform float uScuff;
uniform float uGrit;
uniform vec3 uBare;
float gHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gHash(i), gHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(gHash(i + vec3(0.0, 1.0, 0.0)), gHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(gHash(i + vec3(0.0, 0.0, 1.0)), gHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(gHash(i + vec3(0.0, 1.0, 1.0)), gHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
`;

const COLOUR = `
vec3 gP = vGPos; vec3 gN = normalize(vGNorm);
float gBlot = gNoise(gP * 14.0) * 0.6 + gNoise(gP * 37.0) * 0.4;
float gFine = gNoise(gP * 220.0) * 0.7 + gNoise(gP * 480.0) * 0.3;
float gSquare = max(abs(gN.x), max(abs(gN.y), abs(gN.z)));
float gEdge = smoothstep(0.97, 0.75, gSquare) * smoothstep(0.35, 0.7, gNoise(gP * 90.0) * 0.7 + gBlot * 0.5) * uEdge;
float gScratch = smoothstep(0.84, 0.9, gNoise(vec3(gP.x * 700.0, gP.y * 700.0, gP.z * 18.0))) * smoothstep(0.4, 0.7, gBlot) * (1.0 - smoothstep(0.5, 0.8, abs(gN.z))) * uScuff;
float gWorn = clamp(gEdge + gScratch * 0.8, 0.0, 1.0);
diffuseColor.rgb *= 1.0 + (gBlot - 0.5) * 0.22 * uGrit + (gFine - 0.5) * 0.1 * uGrit;
diffuseColor.rgb = mix(diffuseColor.rgb, uBare, gWorn);
`;

const ROUGH = `
roughnessFactor = clamp(roughnessFactor + (gBlot - 0.5) * 0.3 * uGrit - gWorn * 0.35, 0.05, 1.0);
`;
const METAL = `
metalnessFactor = mix(metalnessFactor, 0.85, gWorn);
`;

/** The gun's space for every worn material (one shared matrix, updated as the gun moves). */
export const gunSpace = { value: new THREE.Matrix4() };

/**
 * Adds wear to a MeshStandardMaterial. edge: bare metal on edges; scuff: scratches;
 * grit: blotches, fine grain and uneven sheen; bare: the colour underneath.
 */
export function wear(material, { edge = 0, scuff = 0, grit = 1, bare = '#9a9ea4' } = {}) {
  if (!material || material.userData.wear) return material;
  const u = { uEdge: { value: edge }, uScuff: { value: scuff }, uGrit: { value: grit }, uBare: { value: new THREE.Color(bare) } };
  material.userData.wear = u;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u, { uGunSpace: gunSpace });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uGunSpace;\nvarying vec3 vGPos;\nvarying vec3 vGNorm;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nmat4 gm = uGunSpace * modelMatrix;\nvGPos = (gm * vec4(transformed, 1.0)).xyz;\nvGNorm = normalize(mat3(gm) * objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${COLOUR}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${ROUGH}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${METAL}`);
  };
  material.needsUpdate = true;
  return material;
}
