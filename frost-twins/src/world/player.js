/**
 * Female elf movement (M1-B2): run, accelerate, jump (coyote, buffer, jump cut), gravity, landing,
 * flat and sloped platforms, one-way platforms, snow traction and ice momentum.
 * DOM-free so it runs the same in the browser and in node tests.
 * Every number comes from buildMovementConfig(gameplay.json); see src/core/tunables.js.
 */
import { surfaceY, containsX, bandOverlapsRect } from './levelState.js';

const EPS = 0.5; // px; geometric contact tolerance (not a design value)

function approach(v, target, maxDelta) {
  if (v < target) return Math.min(target, v + maxDelta);
  if (v > target) return Math.max(target, v - maxDelta);
  return v;
}

export class Player {
  /**
   * @param {ReturnType<import('../core/tunables.js').buildMovementConfig>} cfg
   * @param {import('./levelState.js').LevelState} level
   */
  constructor(cfg, level) {
    this.cfg = cfg;
    this.level = level;
    this.tanMax = Math.tan(cfg.maxWalkableSlope * Math.PI / 180);
    // Lower part of the body ignored by side collision, so walkable slopes under the feet never count as walls.
    this.sideSkin = (cfg.width / 2) * this.tanMax + 1;
    this.reset();
  }

  reset() {
    const s = this.level.spawn;
    this.x = s.x; this.y = s.y;
    this.prevX = this.x; this.prevY = this.y;
    this.vx = 0; this.vy = 0;
    this.facing = s.facing === 'left' ? -1 : 1;
    this.ground = null;
    this.coyoteT = 0;
    this.bufferT = 0;
    this.jumping = false;
    this.jumpCut = false;
    this.events = [];
    // Settle onto the spawn surface.
    const g = this._groundAt(this.x, this.y, EPS + 1, EPS + 1);
    if (g) { this.ground = g.seg; this.y = g.y; }
  }

  get grounded() { return this.ground !== null; }
  get surface() { return this.ground ? this.ground.surface : null; }

  _walkable(seg) { return seg.angleDeg <= this.cfg.maxWalkableSlope + 1e-9; }

  /** Highest walkable surface at x within [feetY - rise, feetY + drop]. */
  _groundAt(x, feetY, rise, drop) {
    let best = null;
    for (const seg of this.level.segments) {
      if (!containsX(seg, x) || !this._walkable(seg)) continue;
      const sy = surfaceY(seg, x);
      if (sy < feetY - rise || sy > feetY + drop) continue;
      if (!best || sy < best.y) best = { seg, y: sy };
    }
    return best;
  }

  /** Solid (not one-way) bands overlapping the body, minus the bottom skin. */
  _sideBlocked(x, feetY) {
    const hw = this.cfg.width / 2;
    const top = feetY - this.cfg.height;
    const bottom = feetY - this.sideSkin;
    for (const seg of this.level.segments) {
      if (seg.oneWay) continue;
      if (bandOverlapsRect(seg, x - hw, x + hw, top, bottom)) return true;
    }
    return false;
  }

  _clampX(x) {
    const hw = this.cfg.width / 2;
    const lo = hw, hi = this.level.width - hw; // solid walls at x = 0 and x = world.width (design-m1 4.1)
    if (x < lo) return { x: lo, hit: true };
    if (x > hi) return { x: hi, hit: true };
    return { x, hit: false };
  }

  /**
   * One fixed step.
   * @param {number} dt seconds
   * @param {{ dir: number, jumpDown: boolean, jumpPressed: boolean, jumpReleased: boolean }} intent
   */
  step(dt, intent) {
    const c = this.cfg;
    this.events.length = 0;
    this.prevX = this.x; this.prevY = this.y;
    const dir = Math.sign(intent.dir || 0);
    if (dir) this.facing = dir;

    // Forgiving input timers.
    if (intent.jumpPressed) this.bufferT = c.jumpBuffer; else this.bufferT = Math.max(0, this.bufferT - dt);
    if (this.grounded) this.coyoteT = c.coyoteTime; else this.coyoteT = Math.max(0, this.coyoteT - dt);

    // Horizontal acceleration by surface.
    if (this.grounded) {
      const s = c.surfaces[this.ground.surface] || c.surfaces.snow;
      this.vx = dir ? approach(this.vx, dir * c.runSpeed, s.accel * dt) : approach(this.vx, 0, s.decel * dt);
    } else if (dir) {
      this.vx = approach(this.vx, dir * c.runSpeed, c.airAccel * dt);
    } // no input in the air: horizontal momentum is kept (no air drag value in the data)

    // Jump start (buffer + coyote).
    if (this.bufferT > 0 && this.coyoteT > 0) {
      this.vy = -c.jumpSpeed;
      this.ground = null;
      this.bufferT = 0; this.coyoteT = 0;
      this.jumping = true; this.jumpCut = false;
      this.events.push('jump');
      if (!intent.jumpDown) { this.vy *= c.jumpCutMultiplier; this.jumpCut = true; }
    } else if (this.jumping && !this.jumpCut && this.vy < 0 && (intent.jumpReleased || !intent.jumpDown)) {
      this.vy *= c.jumpCutMultiplier; // releasing jump early cuts the rise
      this.jumpCut = true;
    }

    if (this.grounded) this._moveGrounded(dt);
    else this._moveAir(dt);
  }

  _moveGrounded(dt) {
    const cl = this._clampX(this.x + this.vx * dt);
    let nx = cl.x;
    if (cl.hit) this.vx = 0;
    if (this._sideBlocked(nx, this.y)) { nx = this.x; this.vx = 0; }
    const reach = Math.abs(nx - this.x) * this.tanMax + EPS;
    const g = this._groundAt(nx, this.y, reach, reach);
    this.x = nx;
    if (g) { this.y = g.y; this.ground = g.seg; this.vy = 0; }
    else { this.ground = null; this.vy = 0; this.jumping = false; this.events.push('leave_ground'); }
  }

  _moveAir(dt) {
    const c = this.cfg;
    this.vy = Math.min(this.vy + c.gravity * dt, c.maxFallSpeed);
    const cl = this._clampX(this.x + this.vx * dt);
    let nx = cl.x;
    if (cl.hit) this.vx = 0;
    if (this._sideBlocked(nx, this.y)) { nx = this.x; this.vx = 0; }
    let ny = this.y + this.vy * dt;

    // Head bump against the underside of solid platforms.
    if (this.vy < 0) {
      const headPrev = this.y - c.height;
      let headNew = ny - c.height;
      for (const seg of this.level.segments) {
        if (seg.oneWay || !containsX(seg, nx)) continue;
        const under = surfaceY(seg, nx) + seg.depth;
        if (headPrev >= under - EPS && headNew < under) { headNew = under; this.vy = 0; this.events.push('bump'); }
      }
      ny = headNew + c.height;
    }

    // Landing (from above only; one-way platforms can be jumped up through).
    if (this.vy >= 0) {
      const tol = Math.abs(nx - this.x) * this.tanMax + EPS;
      let best = null;
      for (const seg of this.level.segments) {
        if (!containsX(seg, nx) || !this._walkable(seg)) continue;
        const sy = surfaceY(seg, nx);
        if (this.y <= sy + tol && ny >= sy && (!best || sy < best.y)) best = { seg, y: sy };
      }
      if (best) {
        this.x = nx; this.y = best.y; this.vy = 0;
        this.ground = best.seg; this.jumping = false; this.jumpCut = false;
        this.events.push('land');
        return;
      }
    }
    this.x = nx; this.y = ny;
  }
}
