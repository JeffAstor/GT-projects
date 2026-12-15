/**
 * Vertical-scrolling camera (design-m1 4.1): keeps the elf's feet at camera.followScreenYRatio of the
 * view height, with a vertical deadzone of camera.deadzoneHeight centred on that line and exponential
 * smoothing with time constant camera.smoothingTime, clamped to the level bounds. Horizontal is fixed.
 */
export class Camera {
  /**
   * @param {{followScreenYRatio:number, smoothingTime:number, deadzoneHeight:number}} cfg
   * @param {{viewWidth:number, viewHeight:number, worldWidth:number, worldHeight:number}} dims
   */
  constructor(cfg, dims) {
    this.cfg = cfg;
    Object.assign(this, dims);
    // Horizontal camera stays fixed: left edge if the world is at least as wide as the view, else centred.
    this.x = this.worldWidth >= this.viewWidth ? 0 : (this.worldWidth - this.viewWidth) / 2;
    this.y = 0; this.prevY = 0; this.targetY = 0;
  }

  _clampY(y) { return Math.min(Math.max(0, this.worldHeight - this.viewHeight), Math.max(0, y)); }

  /** Jump straight to the follow position (spawn, reset). */
  snap(feetY) {
    this.targetY = this._clampY(feetY - this.cfg.followScreenYRatio * this.viewHeight);
    this.y = this.prevY = this.targetY;
  }

  update(dt, feetY) {
    const c = this.cfg;
    this.prevY = this.y;
    const line = c.followScreenYRatio * this.viewHeight;
    const half = c.deadzoneHeight / 2;
    const screenFeet = feetY - this.targetY;
    if (screenFeet > line + half) this.targetY = feetY - line - half;
    else if (screenFeet < line - half) this.targetY = feetY - line + half;
    this.targetY = this._clampY(this.targetY);
    const k = c.smoothingTime > 0 ? 1 - Math.exp(-dt / c.smoothingTime) : 1;
    this.y = this._clampY(this.y + (this.targetY - this.y) * k);
  }
}
