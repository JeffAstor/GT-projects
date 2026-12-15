/**
 * Reads gameplay values out of the validated JSON. Every tunable in data/*.json is stored as
 * { value, min, max, step, unit }; this module turns the ones M1-B2 needs into plain numbers.
 * A missing or non-numeric value throws (it is a data/schema gap, never filled with a guess).
 */

/** Value at a dotted path; unwraps { value } tunables. Throws if missing or not a finite number. */
export function num(root, path) {
  let node = root;
  for (const key of path.split('.')) {
    if (node == null || typeof node !== 'object' || !(key in node)) throw new Error('data gap: ' + path + ' is missing');
    node = node[key];
  }
  const v = node && typeof node === 'object' && 'value' in node ? node.value : node;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('data gap: ' + path + ' is not a number');
  return v;
}

/** Boolean at a dotted path (fixed settings, not sliders). */
export function flag(root, path) {
  let node = root;
  for (const key of path.split('.')) {
    if (node == null || typeof node !== 'object' || !(key in node)) throw new Error('data gap: ' + path + ' is missing');
    node = node[key];
  }
  if (typeof node !== 'boolean') throw new Error('data gap: ' + path + ' is not a boolean');
  return node;
}

/**
 * Movement, camera and simulation config from gameplay.json. Field-by-field source is listed so the
 * report and the debug window (M1-B5) can trace every number back to the data.
 * @param {any} g validated gameplay.json
 */
export function buildMovementConfig(g) {
  return {
    fixedStepHz: num(g, 'simulation.fixedStepHz'),
    gravity: num(g, 'physics.gravity'),
    width: num(g, 'player.width'),
    height: num(g, 'player.height'),
    runSpeed: num(g, 'player.runSpeed'),
    airAccel: num(g, 'player.airAccel'),
    jumpSpeed: num(g, 'player.jumpSpeed'),
    jumpCutMultiplier: num(g, 'player.jumpCutMultiplier'),
    coyoteTime: num(g, 'player.coyoteTime'),
    jumpBuffer: num(g, 'player.jumpBuffer'),
    maxFallSpeed: num(g, 'player.maxFallSpeed'),
    maxWalkableSlope: num(g, 'player.maxWalkableSlope'),
    surfaces: {
      // Snow: steering uses player.groundAccel, no input uses surfaces.snow.decel (design-m1 2.1 / 3.1).
      snow: { accel: num(g, 'player.groundAccel'), decel: num(g, 'surfaces.snow.decel') },
      // Ice: steering uses surfaces.ice.accel, no input uses surfaces.ice.decel (design-m1 2.2).
      ice: { accel: num(g, 'surfaces.ice.accel'), decel: num(g, 'surfaces.ice.decel') },
    },
    camera: {
      followScreenYRatio: num(g, 'camera.followScreenYRatio'),
      smoothingTime: num(g, 'camera.smoothingTime'),
      deadzoneHeight: num(g, 'camera.deadzoneHeight'),
    },
  };
}

/** Display settings from gameplay.json display (fixed settings, schema-validated). */
export function buildDisplayConfig(g) {
  const d = g && g.display;
  if (!d) throw new Error('data gap: display is missing');
  if (d.scaleMode !== 'fit_letterbox') throw new Error('unsupported display.scaleMode: ' + d.scaleMode);
  return {
    logicalWidth: num(g, 'display.logicalWidth'),
    logicalHeight: num(g, 'display.logicalHeight'),
    scaleMode: d.scaleMode,
    respectSafeArea: flag(g, 'display.respectSafeArea'),
    imageSmoothing: flag(g, 'display.imageSmoothing'),
  };
}
