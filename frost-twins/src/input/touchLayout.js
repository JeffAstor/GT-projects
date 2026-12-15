/**
 * Touch control rectangles in logical coordinates from input.json touch.controls.
 * anchor + offsetX/offsetY are measured from that corner of the logical frame to the control's near edges.
 */
export function layoutTouchControls(controls, W, H) {
  return (controls || []).map((c) => {
    const right = c.anchor.endsWith('right');
    const bottom = c.anchor.startsWith('bottom');
    const x = right ? W - c.offsetX - c.width : c.offsetX;
    const y = bottom ? H - c.offsetY - c.height : c.offsetY;
    return { id: c.id, action: c.action, shape: c.shape, x, y, w: c.width, h: c.height };
  });
}

export function hitTouchControl(ctrl, px, py) {
  if (ctrl.shape === 'circle') {
    const rx = ctrl.w / 2, ry = ctrl.h / 2;
    const dx = (px - (ctrl.x + rx)) / rx, dy = (py - (ctrl.y + ry)) / ry;
    return dx * dx + dy * dy <= 1;
  }
  return px >= ctrl.x && px <= ctrl.x + ctrl.w && py >= ctrl.y && py <= ctrl.y + ctrl.h;
}

/** Topmost control under a point, or null. */
export function controlAt(laidOut, px, py) {
  for (let i = laidOut.length - 1; i >= 0; i--) if (hitTouchControl(laidOut[i], px, py)) return laidOut[i];
  return null;
}
