// Keyboard and mouse. Turns what you press into the same command a bot sends.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.fire = false; this.ads = false;
    this.yaw = 0; this.pitch = 0;
    this.stance = 'stand';
    this.reload = false; this.ability = false;
    this.sens = 1; this.zoom = 1;
    this.locked = false;
    this.onLook = null;
    this.onKey = null;
    this.enabled = false;

    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (!this.locked) { this.fire = false; this.ads = false; } this.onLock?.(this.locked); });
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled || !this.locked) return;
      const k = 0.0022 * this.sens / this.zoom;
      this.yaw -= e.movementX * k;
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - e.movementY * k));
      this.onLook?.(e.movementX, e.movementY);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (!this.locked) { this.lock(); return; }
      if (e.button === 0) this.fire = true;
      if (e.button === 2) this.ads = true;
    });
    document.addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2) this.ads = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code === 'Tab') e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyR') this.reload = true;
      if (e.code === 'KeyQ' || e.code === 'KeyG') this.ability = true;
      if (e.code === 'KeyC' || e.code === 'ControlLeft') this.stance = this.stance === 'crouch' ? 'stand' : 'crouch';
      if (e.code === 'KeyZ') this.stance = this.stance === 'prone' ? 'stand' : 'prone';
      if (e.code === 'Space') this.stance = 'stand';
      this.onKey?.(e.code, true);
    });
    document.addEventListener('keyup', (e) => { this.keys.delete(e.code); this.onKey?.(e.code, false); });
    window.addEventListener('blur', () => { this.keys.clear(); this.fire = false; this.ads = false; });
  }

  lock() {
    try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* not allowed here */ }
  }

  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  reset(yaw) { this.yaw = yaw; this.pitch = 0; this.stance = 'stand'; this.fire = false; this.ads = false; this.reload = false; this.ability = false; }

  /** The command for this tick; one-shot presses (reload, ability) are used up. */
  command() {
    const k = this.keys;
    const mz = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const cmd = {
      mx, mz, yaw: this.yaw, pitch: this.pitch, fire: this.fire, ads: this.ads,
      sprint: k.has('ShiftLeft') || k.has('ShiftRight'), stance: this.stance,
      reload: this.reload, ability: this.ability,
    };
    if (cmd.sprint && mz > 0 && this.stance !== 'stand') { this.stance = 'stand'; cmd.stance = 'stand'; }
    this.reload = false; this.ability = false;
    return cmd;
  }
}
