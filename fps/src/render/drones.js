// Recon drones in the air: a small code-drawn quadcopter for each, in its team's colour,
// rotors spinning and a blinking light, eased between rules ticks. Presentation only.

const V3 = THREE.Vector3;

function quad(colour) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: 0.6, metalness: 0.3 });
  const team = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.5 });
  const rotorMat = new THREE.MeshBasicMaterial({ color: '#c9ccd2', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.34), body));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.02, 0.12), team);
  stripe.position.y = 0.05; g.add(stripe);
  // A camera pod under the nose.
  const cam = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), body);
  cam.position.set(0, -0.06, -0.14); g.add(cam);
  const rotors = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.3), body);
    arm.position.set(sx * 0.12, 0.02, sz * 0.12);
    arm.rotation.y = Math.atan2(sx, sz);
    g.add(arm);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 8), body);
    motor.position.set(sx * 0.22, 0.04, sz * 0.22); g.add(motor);
    const rotor = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), rotorMat);
    rotor.rotation.x = -Math.PI / 2;
    rotor.position.set(sx * 0.22, 0.075, sz * 0.22);
    g.add(rotor); rotors.push(rotor);
  }
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), new THREE.MeshBasicMaterial({ color: '#ff3b2a' }));
  light.position.set(0, -0.03, 0.17); g.add(light);
  g.scale.setScalar(1.4);
  return { group: g, rotors, light };
}

export class DroneView {
  constructor(scene, teamColours) {
    this.scene = scene;
    this.teamColours = teamColours;
    this.views = new Map();
  }

  /** Match the drones in the rules; alpha eases between the last two ticks. */
  update(state, alpha, nowMs) {
    const live = new Set();
    for (const d of state.drones ?? []) {
      live.add(d.id);
      let v = this.views.get(d.id);
      if (!v) {
        v = quad(this.teamColours[d.team]);
        v.prev = new V3(d.x, d.y, d.z); v.cur = new V3(d.x, d.y, d.z);
        this.scene.add(v.group);
        this.views.set(d.id, v);
      }
      if (v.cur.x !== d.x || v.cur.y !== d.y || v.cur.z !== d.z) { v.prev.copy(v.cur); v.cur.set(d.x, d.y, d.z); }
      v.group.position.lerpVectors(v.prev, v.cur, alpha);
      v.group.rotation.y = d.yaw;
      // Lean into the way it is going.
      const dx = v.cur.x - v.prev.x, dz = v.cur.z - v.prev.z;
      const fwd = -(dx * Math.sin(d.yaw) + dz * Math.cos(d.yaw)), side = dx * Math.cos(d.yaw) - dz * Math.sin(d.yaw);
      v.group.rotation.x += ((-fwd * 2.2) - v.group.rotation.x) * 0.2;
      v.group.rotation.z += ((-side * 2.2) - v.group.rotation.z) * 0.2;
      for (const [i, r] of v.rotors.entries()) r.rotation.z = nowMs * 0.05 * (i % 2 ? 1 : -1);
      v.light.visible = Math.floor(nowMs / 400) % 2 === 0;
    }
    for (const [id, v] of this.views) {
      if (live.has(id)) continue;
      this.scene.remove(v.group);
      this.views.delete(id);
    }
  }

  /** Where a drone is drawn now (for flying it from its camera). */
  at(id) { return this.views.get(id)?.group.position ?? null; }
}
