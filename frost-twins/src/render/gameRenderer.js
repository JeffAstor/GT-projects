/**
 * Placeholder-art renderer for M1-B2 (final art is M1-B6). Draws in logical coordinates inside the
 * letterboxed frame: backdrop, platforms (snow / ice), inert level markers, the female elf, a small
 * status line and the touch controls from input.json.
 */
const C = {
  bars: '#0b1628', skyTop: '#2a5d9f', skyBottom: '#bfe3ff',
  snowTop: '#ffffff', snowBody: '#cfe6fb', snowEdge: '#8fb8e0',
  iceTop: '#e6fbff', iceBody: '#7fd8f5', iceEdge: '#3aa9d6', iceGloss: 'rgba(255,255,255,0.75)',
  vest: '#ff7fbf', vestTrim: '#ffffff', skin: '#ffe0cc', hair: '#c9f3ff', hairEdge: '#6fc9ee', boots: '#5a3d7a',
  text: '#06223f', pass: '#1f9d55', fail: '#d6334a',
};

function lerp(a, b, t) { return a + (b - a) * t; }

let flakes = null;
function getFlakes(w, h) {
  if (flakes && flakes.w === w && flakes.h === h) return flakes.list;
  let s = 1234567;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const list = [];
  for (let i = 0; i < Math.round((w * h) / 9000); i++) list.push({ x: rnd() * w, y: rnd() * h, r: 1 + rnd() * 2.5 });
  flakes = { w, h, list };
  return list;
}

function drawSegment(ctx, seg) {
  const p = seg.raw;
  const x1 = seg.xMin, x2 = seg.xMax;
  const y1 = seg.yLeft, y2 = seg.yLeft + (x2 - x1) * seg.slope;
  const ice = seg.surface === 'ice';
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 + p.depth); ctx.lineTo(x1, y1 + p.depth); ctx.closePath();
  ctx.fillStyle = ice ? C.iceBody : C.snowBody; ctx.fill();
  ctx.strokeStyle = ice ? C.iceEdge : C.snowEdge; ctx.lineWidth = 2; ctx.stroke();
  // top cap
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = ice ? C.iceTop : C.snowTop; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke();
  if (ice) {
    ctx.strokeStyle = C.iceGloss; ctx.lineWidth = 2;
    for (let x = x1 + 18; x < x2 - 18; x += 46) {
      const y = y1 + (x - x1) * seg.slope;
      ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x + 14, y + 6 + 10); ctx.stroke();
    }
  }
}

function drawElf(ctx, x, y, w, h, facing, grounded) {
  const left = x - w / 2, top = y - h;
  // boots
  ctx.fillStyle = C.boots;
  ctx.fillRect(left + 4, y - 10, w / 2 - 6, 10);
  ctx.fillRect(x + 2, y - 10, w / 2 - 6, 10);
  // puffy vest body
  ctx.fillStyle = C.vest;
  ctx.beginPath(); ctx.roundRect(left, top + h * 0.38, w, h * 0.5, 10); ctx.fill();
  ctx.fillStyle = C.vestTrim;
  ctx.fillRect(left + 2, top + h * 0.38 + h * 0.5 - 7, w - 4, 6);
  ctx.fillRect(x - 2, top + h * 0.40, 4, h * 0.44);
  // head
  ctx.fillStyle = C.skin;
  ctx.beginPath(); ctx.arc(x, top + h * 0.24, w * 0.42, 0, Math.PI * 2); ctx.fill();
  // icy hair
  ctx.fillStyle = C.hair; ctx.strokeStyle = C.hairEdge; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x - facing * 3, top + h * 0.2, w * 0.44, Math.PI * 1.05, Math.PI * 1.95); ctx.lineTo(x - facing * w * 0.5, top + h * 0.34); ctx.closePath(); ctx.fill(); ctx.stroke();
  // pointy ear on the facing side
  ctx.fillStyle = C.skin;
  ctx.beginPath(); ctx.moveTo(x + facing * w * 0.36, top + h * 0.22); ctx.lineTo(x + facing * w * 0.62, top + h * 0.14); ctx.lineTo(x + facing * w * 0.36, top + h * 0.3); ctx.fill();
  // eye
  ctx.fillStyle = '#1b2a4a';
  ctx.beginPath(); ctx.arc(x + facing * w * 0.18, top + h * 0.26, 3, 0, Math.PI * 2); ctx.fill();
  if (!grounded) { // little motion hint in the air
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(left - 4, y - 4); ctx.lineTo(left - 10, y + 4); ctx.moveTo(left + w + 4, y - 4); ctx.lineTo(left + w + 10, y + 4); ctx.stroke();
  }
}

function drawInertMarkers(ctx, level, enemiesData) {
  // Snow Imps and Ice Berries are M1-B4: drawn as inert, translucent markers only (no behaviour, no pickup).
  const imp = enemiesData && enemiesData.enemies && enemiesData.enemies.snow_imp;
  const iw = imp ? imp.width.value : 0, ih = imp ? imp.height.value : 0;
  ctx.save();
  ctx.globalAlpha = 0.35;
  if (iw && ih) for (const e of level.data.enemies) {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#5a7fa8'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.roundRect(e.x - iw / 2, e.y - ih, iw, ih, 12); ctx.fill(); ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const b of level.data.collectables) {
    ctx.fillStyle = '#7a5cff'; ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawTouch(ctx, input) {
  ctx.save();
  ctx.font = '600 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const labels = { move_left: '◀', move_right: '▶', jump: 'JUMP', snowball: 'BALL', shove: 'SHOVE', pause: 'II', debug_toggle: 'DBG' };
  const live = new Set(['move_left', 'move_right', 'jump', 'pause']);
  for (const c of input.touchControls) {
    const held = input.controlHeld(c.id);
    ctx.globalAlpha = live.has(c.action) ? (held ? 0.75 : 0.45) : 0.2;
    ctx.fillStyle = held ? '#ffffff' : '#0d2a4d'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath();
    if (c.shape === 'circle') ctx.ellipse(c.x + c.w / 2, c.y + c.h / 2, c.w / 2, c.h / 2, 0, 0, Math.PI * 2);
    else ctx.roundRect(c.x, c.y, c.w, c.h, 14);
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = live.has(c.action) ? 0.95 : 0.4;
    ctx.fillStyle = held ? '#0d2a4d' : '#ffffff';
    ctx.font = (c.action.startsWith('move') ? '700 40px' : '700 18px') + ' system-ui, sans-serif';
    ctx.fillText(labels[c.action] || c.action, c.x + c.w / 2, c.y + c.h / 2 + 1);
  }
  ctx.restore();
}

const KEY_NAMES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', Escape: 'Esc', Delete: 'Del', Backquote: '\x60' };
export function keyLabel(code) { return KEY_NAMES[code] || code.replace(/^Key/, '').replace(/^Digit/, ''); }

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} s
 */
export function renderGame(ctx, s) {
  const L = s.layout, W = L.logicalWidth, H = L.logicalHeight;
  const { game, alpha, input } = s;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = s.imageSmoothing;
  ctx.fillStyle = C.bars; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(L.pixelRatioX * L.scale, 0, 0, L.pixelRatioY * L.scale, L.fitRect.x * L.pixelRatioX, L.fitRect.y * L.pixelRatioY);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();

  const cam = game.camera, pl = game.player, level = game.level;
  const camY = lerp(cam.prevY, cam.y, alpha);
  const camX = cam.x;
  // Backdrop: sky gradient that shifts with height in the level.
  const t = level.height > H ? camY / (level.height - H) : 1;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, lerp(0, 1, t) > 0.5 ? '#3b78bf' : C.skyTop);
  g.addColorStop(1, C.skyBottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (const f of getFlakes(level.width, level.height)) {
    const sy = f.y - camY * 0.5; // light parallax
    const yy = ((sy % H) + H) % H;
    ctx.beginPath(); ctx.arc(f.x - camX, yy, f.r, 0, Math.PI * 2); ctx.fill();
  }

  ctx.save();
  ctx.translate(-camX, -camY);
  for (const seg of level.segments) drawSegment(ctx, seg);
  drawInertMarkers(ctx, level, s.enemiesData);
  const px = lerp(pl.prevX, pl.x, alpha), py = lerp(pl.prevY, pl.y, alpha);
  drawElf(ctx, px, py, pl.cfg.width, pl.cfg.height, pl.facing, pl.grounded);
  ctx.restore();

  // Status line (unobtrusive): validation result + movement readout.
  ctx.font = '600 15px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const v = s.validation;
  const label = v.ok ? 'DATA VALID ' + v.pass + '/' + v.total : 'DATA INVALID';
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = v.ok ? C.pass : C.fail;
  ctx.beginPath(); ctx.roundRect(16, 14, ctx.measureText(label).width + 24, 26, 13); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillText(label, 28, 28);
  ctx.fillStyle = 'rgba(6,34,63,0.85)'; ctx.font = '500 14px ui-monospace, Menlo, Consolas, monospace';
  const info = level.name + ' · ' + game.cfg.fixedStepHz + ' Hz · ' + (pl.surface || 'air') + ' · vx ' + Math.round(pl.vx) + ' · y ' + Math.round(pl.y);
  ctx.fillText(info, 16, 54);
  if (s.keyHint && !input.touchUiVisible) ctx.fillText(s.keyHint, 16, 74);
  ctx.globalAlpha = 1;

  if (input.touchUiVisible) drawTouch(ctx, input);

  if (game.paused) {
    ctx.fillStyle = 'rgba(6,20,40,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 56px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2);
  }
  ctx.restore();
}
