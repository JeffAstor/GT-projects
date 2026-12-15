/**
 * Game world for M1-B2: level geometry, the female elf and the camera, stepped at a fixed rate.
 * DOM-free. Snowball, shove, Snow Imps and Ice Berries are later blocks (M1-B3/M1-B4) and are not simulated.
 */
import { buildMovementConfig } from '../core/tunables.js';
import { LevelState } from '../world/levelState.js';
import { Player } from '../world/player.js';
import { Camera } from '../world/camera.js';

export class Game {
  /**
   * @param {{ gameplay: any, level: any, viewWidth: number, viewHeight: number }} o
   */
  constructor({ gameplay, level, viewWidth, viewHeight }) {
    this.cfg = buildMovementConfig(gameplay);
    this.level = new LevelState(level);
    this.player = new Player(this.cfg, this.level);
    this.camera = new Camera(this.cfg.camera, {
      viewWidth, viewHeight, worldWidth: this.level.width, worldHeight: this.level.height,
    });
    this.camera.snap(this.player.y);
    this.time = 0;
    this.paused = false;
  }

  reset() {
    this.player.reset();
    this.camera.snap(this.player.y);
  }

  /**
   * @param {number} dt
   * @param {{ dir: number, jumpDown: boolean, jumpPressed: boolean, jumpReleased: boolean }} intent
   */
  step(dt, intent) {
    if (this.paused) return;
    this.time += dt;
    this.player.step(dt, intent);
    this.camera.update(dt, this.player.y);
  }
}
