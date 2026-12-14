// Things soldiers leave on the field: mines, ammo crates and rally beacons,
// drawn from the match state each frame. (Sandbag walls are map tiles, drawn
// by the world with the rest of the breakable cover.) Presentation only.

import { texture } from './textures.js';

export class Placed {
  constructor(scene, colours) {
    this.scene = scene;
    this.colours = colours;
    this.items = new Map();
    this.mats = {
      mine: new THREE.MeshLambertMaterial({ color: '#3a3f36' }),
      crate: new THREE.MeshLambertMaterial({ map: texture('crate', { tone: '#6d7059' }) }),
      pole: new THREE.MeshLambertMaterial({ color: '#2e3135' }),
      lights: colours.map((c) => new THREE.MeshBasicMaterial({ color: c })),
      red: new THREE.MeshBasicMaterial({ color: '#ff3b2a' }),
    };
    this.geo = {
      mine: new THREE.CylinderGeometry(0.16, 0.2, 0.08, 12),
      box: new THREE.BoxGeometry(0.8, 0.5, 0.55),
      pole: new THREE.CylinderGeometry(0.035, 0.05, 1.6, 6),
      light: new THREE.SphereGeometry(0.09, 10, 8),
    };
  }

  reset() {
    for (const o of this.items.values()) this.scene.remove(o.obj);
    this.items.clear();
  }

  sync(state, myTeam, now) {
    const live = new Set();
    const blink = Math.floor(now / 500) % 2 === 0;
    const make = (id, kind, build) => {
      live.add(id);
      let it = this.items.get(id);
      if (!it) { it = { kind, obj: build() }; this.scene.add(it.obj); this.items.set(id, it); }
      return it;
    };
    for (const m of state.mines) {
      const it = make(m.id, 'mine', () => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(this.geo.mine, this.mats.mine));
        const l = new THREE.Mesh(this.geo.light, m.team === myTeam ? this.mats.lights[m.team] : this.mats.red);
        l.scale.setScalar(0.35); l.position.y = 0.06; l.name = 'light';
        g.add(l);
        return g;
      });
      it.obj.position.set(m.x, (m.y ?? 0) + 0.04, m.z);
      it.obj.getObjectByName('light').visible = m.armMs <= 0 && (blink || m.fuseMs >= 0);
    }
    for (const c of state.crates) {
      const it = make(c.id, 'crate', () => { const b = new THREE.Mesh(this.geo.box, this.mats.crate); b.castShadow = true; return b; });
      it.obj.position.set(c.x, (c.y ?? 0) + 0.25, c.z);
    }
    for (const b of state.beacons) {
      const it = make(b.id, 'beacon', () => {
        const g = new THREE.Group();
        const p = new THREE.Mesh(this.geo.pole, this.mats.pole); p.position.y = 0.8; g.add(p);
        const l = new THREE.Mesh(this.geo.light, this.mats.lights[b.team]); l.position.y = 1.65; l.name = 'light'; g.add(l);
        return g;
      });
      it.obj.position.set(b.x, b.y ?? 0, b.z);
      it.obj.getObjectByName('light').visible = blink || b.team !== myTeam;
    }
    for (const [id, it] of this.items) if (!live.has(id)) { this.scene.remove(it.obj); this.items.delete(id); }
  }
}
