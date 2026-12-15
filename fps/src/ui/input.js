// Keyboard and mouse (and the touch controls, which set the same fields). Turns what you
// press into the same command a bot sends.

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
    // Sprint: tap W twice quickly and keep holding it.
    this.sprintLatched = false;
    this.lastW = -1e9;
    // Aim: hold the right mouse button, or press E to aim and E again to stop (easier on a touchpad).
    this.adsMouse = false;
    this.adsToggle = false;
    this.onLook = null;
    this.onKey = null;
    this.enabled = false;

    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (!this.locked) { this.fire = false; this.adsMouse = false; } this.onLock?.(this.locked); });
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
      if (e.button === 2) this.adsMouse = true;
    });
    document.addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2) this.adsMouse = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // Mouse wheel (or two-finger swipe on a touchpad) swaps weapons, with a short guard so one swipe is one swap.
    this.slot = 0; this.wheelAt = 0;
    canvas.addEventListener('wheel', (e) => {
      if (!this.enabled || !this.locked || Math.abs(e.deltaY) < 4) return;
      // While aiming a sight with zoom levels, the wheel changes zoom instead (X does too).
      if (this.ads && this.onWheelAim?.(Math.sign(e.deltaY), e.timeStamp)) return;
      if (e.timeStamp - this.wheelAt > 350) { this.slot = 1 - this.slot; this.wheelAt = e.timeStamp; }
    }, { passive: true });
    document.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code === 'Tab') e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        const now = e.timeStamp;
        if (now - this.lastW < 300) this.sprintLatched = true;
        this.lastW = now;
      }
      if (e.code === 'KeyE') this.adsToggle = !this.adsToggle;
      if (e.code === 'Digit1') this.slot = 0;
      if (e.code === 'Digit2') this.slot = 1;
      if (e.code === 'KeyR') this.reload = true;
      if (e.code === 'KeyG') this.gadget = true;
      if (e.code === 'KeyT' && !e.repeat) this.torch = !this.torch;
      if (e.code === 'KeyX' && !e.repeat) this.zoomPress = true;
      if (e.code === 'KeyQ') this.ability = true;
      if (e.code === 'KeyC' || e.code === 'ControlLeft') this.stance = this.stance === 'crouch' ? 'stand' : 'crouch';
      if (e.code === 'KeyZ') this.stance = this.stance === 'prone' ? 'stand' : 'prone';
      // Space: stand up if low, otherwise jump (held for a second while wounded: give up).
      if (e.code === 'Space' && !e.repeat) {
        this.spaceAt = e.timeStamp;
        if (this.stance !== 'stand') this.stance = 'stand'; else this.jump = true;
      }
      this.onKey?.(e.code, true);
    });
    document.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyW' || e.code === 'ArrowUp') this.sprintLatched = false;
      this.onKey?.(e.code, false);
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.fire = false; this.adsMouse = false; this.sprintLatched = false; });
  }

  lock() {
    try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* not allowed here */ }
  }

  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  get ads() { return this.adsMouse || this.adsToggle; }
  set ads(on) { this.adsToggle = !!on; if (!on) this.adsMouse = false; }

  reset(yaw) { this.yaw = yaw; this.pitch = 0; this.stance = 'stand'; this.fire = false; this.ads = false; this.sprintLatched = false; this.reload = false; this.ability = false; this.gadget = false; this.jump = false; this.slot = 0; }

  /** The command for this tick; one-shot presses (reload, ability) are used up. */
  command() {
    const k = this.keys;
    let mz = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    let mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    // The touch move stick, when in use.
    if (this.touchMove) { mx = this.touchMove.mx; mz = this.touchMove.mz; }
    const cmd = {
      mx, mz, yaw: this.yaw, pitch: this.pitch, fire: this.fire, ads: this.ads,
      sprint: (this.sprintLatched || !!this.touchSprint) && mz > 0, stance: this.stance,
      reload: this.reload, ability: this.ability, gadget: this.gadget, slot: this.slot, jump: this.jump, torch: !!this.torch,
      revive: k.has('KeyF'),
      // Hold breath while aiming: Shift (or the touch Steady button).
      breath: k.has('ShiftLeft') || k.has('ShiftRight') || !!this.touchBreath,
      // Give up while wounded: hold Space for a second.
      giveUp: k.has('Space') && performance.now() - (this.spaceAt ?? Infinity) > 1000,
    };
    if (cmd.sprint && this.stance !== 'stand') { this.stance = 'stand'; cmd.stance = 'stand'; }
    // Sprinting drops your aim; aiming again stops the sprint.
    if (cmd.sprint && this.adsToggle) this.adsToggle = false;
    this.reload = false; this.ability = false; this.gadget = false; this.jump = false;
    return cmd;
  }
}
