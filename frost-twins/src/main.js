/**
 * Frost Twins entry point.
 * M1-B1: viewport, data loading and live schema validation (status screen if anything fails).
 * M1-B2: once every data file passes, starts the fixed-step game: female elf movement in Level 1,
 *        vertical camera and one input layer (keyboard, joypad, touch) bound from input.json.
 */
import { Viewport } from './core/viewport.js';
import { loadAll, DEFAULT_MANIFEST } from './core/dataLoader.js';
import { renderBootstrap } from './core/canvasRenderer.js';
import { buildDisplayConfig } from './core/tunables.js';
import { GameLoop } from './engine/gameLoop.js';
import { Game } from './engine/game.js';
import { InputManager } from './input/inputManager.js';
import { renderGame, keyLabel } from './render/gameRenderer.js';

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('stage'));
const ctx = canvas.getContext('2d', { alpha: false });
const state = {
  phase: 'loading', load: null, manifestIds: DEFAULT_MANIFEST.map((m) => m.id),
  game: null, input: null, loop: null, display: null, validation: null, keyHint: '', error: null,
};

let drawQueued = false;
function requestDraw() {
  if (state.loop && state.loop.running) return; // the game loop draws every frame
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; drawFrame(0); });
}

function drawFrame(alpha) {
  if (!viewport.layout) return;
  if (state.phase === 'playing') {
    renderGame(ctx, {
      layout: viewport.layout, game: state.game, input: state.input, alpha,
      validation: state.validation, imageSmoothing: state.display.imageSmoothing,
      enemiesData: state.load.byId.enemies.data, keyHint: state.keyHint,
    });
  } else {
    renderBootstrap(ctx, { layout: viewport.layout, logicalSource: viewport.logicalSource, phase: state.phase === 'loading' ? 'loading' : 'done', load: state.load, manifestIds: state.manifestIds });
  }
}

const viewport = new Viewport({
  canvas,
  safeProbe: document.getElementById('safe-probe') ?? undefined,
  onChange: (layout) => { document.body.classList.toggle('portrait', !layout.isLandscape); requestDraw(); },
});

function keyHintFrom(input) {
  const a = input.config.actions;
  const k = (n) => a[n].keyboard.map(keyLabel).join('/');
  return k('move_left') + ' ' + k('move_right') + ' move · ' + k('jump') + ' jump · ' + k('reset_level') + ' reset · ' + k('pause') + ' pause';
}

function publishStatus() {
  const p = state.game && state.game.player;
  window.__frostTwinsStatus = {
    overall: state.load.overall,
    counts: state.load.counts,
    files: state.load.files.map((f) => ({ id: f.id, status: f.status, errors: f.errors })),
    phase: state.phase,
    error: state.error,
  };
  document.documentElement.dataset.validation = state.load.overall;
  document.documentElement.dataset.phase = state.phase;
}

function startGame() {
  const by = state.load.byId;
  state.display = buildDisplayConfig(by.gameplay.data);
  viewport.respectSafeArea = state.display.respectSafeArea;
  viewport.setLogicalSize({ width: state.display.logicalWidth, height: state.display.logicalHeight }, 'gameplay.json display');
  const game = new Game({ gameplay: by.gameplay.data, level: by.level_01.data, viewWidth: state.display.logicalWidth, viewHeight: state.display.logicalHeight });
  const input = new InputManager(by.input.data, state.display);
  input.attach({ keyTarget: window, pointerTarget: canvas, getLayout: () => viewport.layout });
  state.game = game; state.input = input; state.keyHint = keyHintFrom(input);
  state.validation = { ok: true, pass: state.load.counts.pass, total: state.load.counts.total };

  state.loop = new GameLoop({
    hz: game.cfg.fixedStepHz,
    update: (dt) => {
      input.update();
      if (input.wasPressed('pause')) game.paused = !game.paused;
      if (input.wasPressed('reset_level')) game.reset();
      // snowball, shove (M1-B3) and debug_toggle (M1-B5) are bound but have no behaviour yet.
      const screenX = game.player.x - game.camera.x;
      game.step(dt, {
        dir: input.moveDir(screenX),
        jumpDown: input.isDown('jump'),
        jumpPressed: input.wasPressed('jump'),
        jumpReleased: input.wasReleased('jump'),
      });
    },
    render: (alpha) => drawFrame(alpha),
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) state.loop.resync(); else input.clear(); });
  state.phase = 'playing';
  state.loop.start();

  // Read-only hook for automated browser checks.
  window.__frostTwins = {
    snapshot: () => {
      const p = game.player, c = game.camera;
      return { x: p.x, y: p.y, vx: p.vx, vy: p.vy, grounded: p.grounded, surface: p.surface, ground: p.ground && p.ground.id,
        facing: p.facing, cameraY: c.y, paused: game.paused, steps: state.loop.steps, touchUi: input.touchUiVisible, lastDevice: input.lastDevice };
    },
  };
}

async function boot() {
  state.phase = 'loading';
  requestDraw();
  state.load = await loadAll();
  const g = state.load.byId.gameplay;
  if (g && g.status === 'pass') {
    try {
      const d = buildDisplayConfig(g.data);
      viewport.respectSafeArea = d.respectSafeArea;
      viewport.setLogicalSize({ width: d.logicalWidth, height: d.logicalHeight }, 'gameplay.json display');
    } catch (e) { state.error = String(e.message || e); }
  }
  if (state.load.overall === 'valid' && !state.error) {
    try { startGame(); } catch (e) { state.error = String(e.message || e); state.phase = 'done'; console.error(e); }
  } else {
    state.phase = 'done';
  }
  publishStatus();
  requestDraw();
}

function start() {
  viewport.attach();
  boot();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
