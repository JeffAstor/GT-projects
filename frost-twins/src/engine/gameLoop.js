/**
 * Fixed-timestep loop: simulation runs at simulation.fixedStepHz (gameplay.json), rendering runs on
 * requestAnimationFrame and gets an interpolation factor alpha in [0,1).
 */
export const MAX_FRAME_TIME = 0.25; // s; clamp after a stall/background tab so the sim never spirals (engine guard, not design)

export class GameLoop {
  /**
   * @param {{ hz: number, update: (dt: number) => void, render?: (alpha: number) => void, now?: () => number, raf?: (cb: FrameRequestCallback) => number, caf?: (id: number) => void }} o
   */
  constructor({ hz, update, render, now, raf, caf }) {
    if (!(hz > 0)) throw new Error('GameLoop: fixedStepHz must be > 0');
    this.dt = 1 / hz;
    this.update = update;
    this.render = render ?? (() => {});
    this.now = now ?? (() => performance.now() / 1000);
    this.raf = raf ?? ((cb) => requestAnimationFrame(cb));
    this.caf = caf ?? ((id) => cancelAnimationFrame(id));
    this.acc = 0;
    this.last = 0;
    this.running = false;
    this.steps = 0;
    this._id = 0;
    this._tick = () => {
      if (!this.running) return;
      const t = this.now();
      this.advance(t - this.last);
      this.last = t;
      this.render(this.acc / this.dt);
      this._id = this.raf(this._tick);
    };
  }

  /** Feed real elapsed seconds; runs as many fixed steps as fit. Returns steps run. */
  advance(elapsed) {
    this.acc += Math.min(Math.max(0, elapsed), MAX_FRAME_TIME);
    let n = 0;
    while (this.acc >= this.dt) {
      this.update(this.dt);
      this.acc -= this.dt;
      n++;
    }
    this.steps += n;
    return n;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = this.now();
    this.acc = 0;
    this._id = this.raf(this._tick);
  }

  stop() {
    this.running = false;
    this.caf(this._id);
  }

  /** Forget elapsed time (tab hidden / shown). */
  resync() { this.last = this.now(); this.acc = 0; }
}
