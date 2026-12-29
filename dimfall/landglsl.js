'use strict';
// For the shaders: how high the ground stands under a point, less where you stand
const GLSL_LAND = `uniform sampler2D tLand; uniform vec4 uLand; uniform vec3 uLandO; float landAt(vec2 p){ return texture2D(tLand,(p+uLandO.xy-uLand.xy+.5)/uLand.zw).r; } float lift(vec3 p){ return uLandO.z<-900.?0.:(landAt(p.xz)-uLandO.z)*clamp(1.-(p.y-14.)/30.,0.,1.); }`;
// Shared by every material: the map of heights, where it lies, and where you are on it. The third number is a long way down when there is no hill country
const LANDU = { tLand: { value: null }, uLand: { value: new THREE.Vector4(0, 0, 1, 1) }, uLandO: { value: new THREE.Vector3(0, 0, -1000) } };
