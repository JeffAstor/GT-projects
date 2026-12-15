/**
 * One input layer for keyboard, joypad and touch. Every binding comes from data/input.json:
 * actions.<name>.keyboard (KeyboardEvent.code), actions.<name>.joypad.buttons / .axes (standard
 * Gamepad mapping), joypad.deadzone, touch.controls and touch.gestures.
 *
 * Call update() once per fixed simulation step; it latches edges so a quick tap between steps is not lost.
 * Game code only reads actions (down / pressed / released) and the tap-to-move target; it never sees devices.
 */
import { num } from '../core/tunables.js';
import { layoutTouchControls, controlAt } from './touchLayout.js';

export class InputManager {
  /**
   * @param {any} inputConfig validated data/input.json
   * @param {{ logicalWidth: number, logicalHeight: number }} logical
   */
  constructor(inputConfig, logical) {
    if (!inputConfig) throw new Error('InputManager: no input config');
    this.config = inputConfig;
    this.actionNames = Object.keys(inputConfig.actions);
    this.deadzone = num(inputConfig, 'joypad.deadzone');
    this.codeToActions = new Map();
    for (const [name, a] of Object.entries(inputConfig.actions)) {
      for (const code of a.keyboard) {
        if (!this.codeToActions.has(code)) this.codeToActions.set(code, []);
        this.codeToActions.get(code).push(name);
      }
    }
    const g = inputConfig.touch.gestures;
    this.tapToMove = { enabled: g.tapToMove.enabled, stopDistance: num(g, 'tapToMove.stopDistance') };
    this.swipeUpJump = { enabled: g.swipeUpJump.enabled, minDistance: num(g, 'swipeUpJump.minDistance') };
    this.touchControls = layoutTouchControls(inputConfig.touch.controls, logical.logicalWidth, logical.logicalHeight);

    /** @type {Record<string, {down:boolean, pressed:boolean, released:boolean}>} */
    this.state = {};
    for (const n of this.actionNames) this.state[n] = { down: false, pressed: false, released: false };
    this.keysDown = new Set();
    this.keyPressLatch = new Set(); // actions pressed since last update (keyboard + touch taps)
    this.touchPointers = new Map(); // pointerId -> { controlId|null, action|null, gesture?: {...} }
    this.moveTargetX = null;        // logical screen x set by tap-to-move, or null
    this.gestureJump = false;
    this.lastDevice = 'none';
    this.touchUiVisible = false;
    this.layout = null;
    this.getLayout = () => this.layout;
    this._listeners = [];
  }

  /** Map a client (CSS px) point to logical coordinates using the viewport layout. */
  toLogical(clientX, clientY) {
    const L = this.getLayout();
    if (!L) return null;
    return { x: (clientX - L.fitRect.x) / L.scale, y: (clientY - L.fitRect.y) / L.scale };
  }

  /**
   * @param {{ keyTarget: Window, pointerTarget: HTMLElement, getLayout: () => any }} o
   */
  attach({ keyTarget, pointerTarget, getLayout }) {
    this.getLayout = getLayout;
    const on = (t, ev, fn, opts) => { t.addEventListener(ev, fn, opts); this._listeners.push([t, ev, fn, opts]); };
    on(keyTarget, 'keydown', (e) => this._onKey(e, true));
    on(keyTarget, 'keyup', (e) => this._onKey(e, false));
    on(keyTarget, 'blur', () => this.clear());
    on(pointerTarget, 'pointerdown', (e) => this._onPointerDown(e), { passive: false });
    on(pointerTarget, 'pointermove', (e) => this._onPointerMove(e), { passive: false });
    on(pointerTarget, 'pointerup', (e) => this._onPointerUp(e));
    on(pointerTarget, 'pointercancel', (e) => this._onPointerUp(e));
    on(pointerTarget, 'contextmenu', (e) => e.preventDefault());
    if (keyTarget.matchMedia && keyTarget.matchMedia('(pointer: coarse)').matches) this.touchUiVisible = true;
    return this;
  }

  detach() {
    for (const [t, ev, fn, opts] of this._listeners) t.removeEventListener(ev, fn, opts);
    this._listeners = [];
  }

  clear() {
    this.keysDown.clear();
    this.keyPressLatch.clear();
    this.touchPointers.clear();
    this.moveTargetX = null;
    this.gestureJump = false;
  }

  _onKey(e, down) {
    const actions = this.codeToActions.get(e.code);
    if (!actions) return;
    e.preventDefault();
    this.lastDevice = 'keyboard';
    if (down) {
      if (!e.repeat && !this.keysDown.has(e.code)) for (const a of actions) this.keyPressLatch.add(a);
      this.keysDown.add(e.code);
      if (actions.includes('move_left') || actions.includes('move_right')) this.moveTargetX = null;
    } else {
      this.keysDown.delete(e.code);
    }
  }

  _isTouchLike(e) { return e.pointerType === 'touch' || e.pointerType === 'pen'; }

  _onPointerDown(e) {
    const touch = this._isTouchLike(e);
    if (touch) this.touchUiVisible = true;
    if (!touch && !this.touchUiVisible) return; // desktop mouse does nothing unless touch UI is shown
    e.preventDefault();
    const p = this.toLogical(e.clientX, e.clientY);
    if (!p) return;
    this.lastDevice = 'touch';
    try { e.target.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
    const ctrl = controlAt(this.touchControls, p.x, p.y);
    if (ctrl) {
      this.touchPointers.set(e.pointerId, { action: ctrl.action, controlId: ctrl.id });
      this.keyPressLatch.add(ctrl.action);
      if (ctrl.action === 'move_left' || ctrl.action === 'move_right') this.moveTargetX = null;
      return;
    }
    if (!touch) return;
    // Free area: gestures (a touch that starts on a control is consumed by the control).
    const gesture = { startX: p.x, startY: p.y, swiped: false };
    this.touchPointers.set(e.pointerId, { action: null, controlId: null, gesture });
    if (this.tapToMove.enabled) this.moveTargetX = p.x;
  }

  _onPointerMove(e) {
    const rec = this.touchPointers.get(e.pointerId);
    if (!rec) return;
    e.preventDefault();
    const p = this.toLogical(e.clientX, e.clientY);
    if (!p) return;
    if (rec.gesture) {
      const g = rec.gesture;
      if (!g.swiped && this.swipeUpJump.enabled && g.startY - p.y >= this.swipeUpJump.minDistance) {
        g.swiped = true;
        this.gestureJump = true;
        this.keyPressLatch.add('jump');
        this.moveTargetX = null;
      } else if (!g.swiped && this.tapToMove.enabled) {
        this.moveTargetX = p.x;
      }
      return;
    }
    // Sliding a thumb between buttons switches the held control.
    const ctrl = controlAt(this.touchControls, p.x, p.y);
    const action = ctrl ? ctrl.action : null;
    if (action !== rec.action) {
      rec.action = action; rec.controlId = ctrl ? ctrl.id : null;
      if (action) this.keyPressLatch.add(action);
    }
  }

  _onPointerUp(e) {
    const rec = this.touchPointers.get(e.pointerId);
    if (!rec) return;
    if (rec.gesture && rec.gesture.swiped) this.gestureJump = false;
    this.touchPointers.delete(e.pointerId);
  }

  _padActions() {
    const held = new Set();
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads || []) {
      if (!pad || !pad.connected) continue;
      for (const [name, a] of Object.entries(this.config.actions)) {
        const j = a.joypad;
        let on = j.buttons.some((i) => pad.buttons[i] && pad.buttons[i].pressed);
        if (!on) on = j.axes.some((ax) => (pad.axes[ax.index] ?? 0) * ax.direction > this.deadzone);
        if (on) held.add(name);
      }
    }
    if (held.size) this.lastDevice = 'joypad';
    return held;
  }

  /** Advance one simulation step: compute down / pressed / released per action. */
  update() {
    const pad = this._padActions();
    const touchHeld = new Set();
    for (const rec of this.touchPointers.values()) if (rec.action) touchHeld.add(rec.action);
    if (this.gestureJump) touchHeld.add('jump');
    for (const name of this.actionNames) {
      const st = this.state[name];
      const kb = this.config.actions[name].keyboard.some((c) => this.keysDown.has(c));
      const down = kb || pad.has(name) || touchHeld.has(name);
      const latched = this.keyPressLatch.has(name);
      st.pressed = (down && !st.down) || latched;
      st.released = (!down && st.down) || (latched && !down);
      st.down = down;
    }
    this.keyPressLatch.clear();
  }

  isDown(a) { return !!this.state[a]?.down; }
  wasPressed(a) { return !!this.state[a]?.pressed; }
  wasReleased(a) { return !!this.state[a]?.released; }

  /** Is a touch control currently held (for drawing)? */
  controlHeld(id) {
    for (const rec of this.touchPointers.values()) if (rec.controlId === id) return true;
    return false;
  }

  /**
   * Horizontal direction for the elf: buttons/keys/axes first, then tap-to-move toward moveTargetX.
   * @param {number} playerScreenX elf feet-centre x in logical screen coordinates
   */
  moveDir(playerScreenX) {
    const d = (this.isDown('move_right') ? 1 : 0) - (this.isDown('move_left') ? 1 : 0);
    if (this.isDown('move_left') || this.isDown('move_right')) return d;
    if (this.moveTargetX == null) return 0;
    const dx = this.moveTargetX - playerScreenX;
    const held = [...this.touchPointers.values()].some((r) => r.gesture && !r.gesture.swiped);
    if (Math.abs(dx) <= this.tapToMove.stopDistance) { if (!held) this.moveTargetX = null; return 0; }
    return Math.sign(dx);
  }
}
