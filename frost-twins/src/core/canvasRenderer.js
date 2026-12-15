/**
 * Canvas 2D renderer for the M1-B1 bootstrap screen.
 * Draws everything in logical coordinates, so the same screen scales from HD monitors to 4K and phones.
 * Layout is proportional to the logical size (u = 1 at 1280x720).
 */

const COLORS = {
  bg: '#0b1628', panel: '#10213b', panelEdge: '#2a4a7a', text: '#eaf4ff', dim: '#8fb0d6',
  pass: '#3ddc84', fail: '#ff5c6c', missing: '#ffb454', info: '#4aa3ff', guide: '#4aa3ff',
};

function pill(ctx, x, y, w, h, fill, label, font, textColor = '#06101e') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.font = font;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textAlign = 'left';
}

function ellipsize(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0; let hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) lo = mid; else hi = mid - 1;
  }
  return text.slice(0, lo) + '…';
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} s
 * @param {ReturnType<import('./viewport.js').computeLayout>} s.layout
 * @param {string|null} s.logicalSource  where the logical size came from (null = built-in default)
 * @param {'loading'|'done'} s.phase
 * @param {Awaited<ReturnType<import('./dataLoader.js').loadAll>>|null} s.load
 * @param {string[]} s.manifestIds  ids to list while loading
 */
export function renderBootstrap(ctx, s) {
  const L = s.layout;
  const W = L.logicalWidth;
  const H = L.logicalHeight;
  const u = Math.min(W / 1280, H / 720);

  // 1. Device-pixel clear of the whole canvas (includes letterbox bars).
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // 2. Logical space: logical px -> backing px.
  const kx = L.pixelRatioX * L.scale;
  const ky = L.pixelRatioY * L.scale;
  ctx.setTransform(kx, 0, 0, ky, L.fitRect.x * L.pixelRatioX, L.fitRect.y * L.pixelRatioY);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#12274a');
  grad.addColorStop(1, '#0b1628');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  drawGuides(ctx, W, H, u);

  const font = (px, weight = '400') => weight + ' ' + Math.round(px * u) + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const mono = (px) => '500 ' + Math.round(px * u) + 'px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  // Content area = inside the 5% title-safe frame, with a little padding.
  const mx = W * 0.05 + 24 * u;
  const top = H * 0.05 + 20 * u;
  const right = W - mx;

  ctx.fillStyle = COLORS.text;
  ctx.font = font(34, '700');
  ctx.fillText('FROST TWINS — M1-B1 FOUNDATIONS', mx, top + 34 * u);
  ctx.fillStyle = COLORS.dim;
  ctx.font = font(17);
  ctx.fillText('Plain Canvas 2D bootstrap · data loading + schema validation', mx, top + 62 * u);

  // ---- Telemetry panel (left)
  const panelTop = top + 88 * u;
  const panelH = H - panelTop - (H * 0.05 + 20 * u);
  const leftW = Math.min(360 * u, (right - mx) * 0.32);
  panel(ctx, mx, panelTop, leftW, panelH, u);
  ctx.fillStyle = COLORS.info;
  ctx.font = font(16, '700');
  ctx.fillText('VIEWPORT & SCALING', mx + 18 * u, panelTop + 30 * u);
  const rows = [
    ['Logical', L.logicalWidth + ' × ' + L.logicalHeight + (s.logicalSource ? '  (' + s.logicalSource + ')' : '  (default)')],
    ['CSS viewport', Math.round(L.viewportWidth) + ' × ' + Math.round(L.viewportHeight)],
    ['Backing store', L.backingWidth + ' × ' + L.backingHeight],
    ['DPR', L.rawDpr.toFixed(2) + (L.dpr !== L.rawDpr ? '  (capped ' + L.dpr.toFixed(2) + ')' : '')],
    ['Scale', L.scale.toFixed(3) + ' css px / unit'],
    ['Device scale', (L.scale * L.pixelRatioX).toFixed(3) + ' px / unit'],
    ['Orientation', L.isLandscape ? 'LANDSCAPE' : 'PORTRAIT — rotate'],
  ];
  let y = panelTop + 62 * u;
  for (const [k, v] of rows) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = font(15);
    ctx.fillText(k, mx + 18 * u, y);
    ctx.fillStyle = k === 'Orientation' ? (L.isLandscape ? COLORS.pass : COLORS.missing) : COLORS.text;
    ctx.font = mono(15);
    ctx.fillText(ellipsize(ctx, v, leftW - 36 * u), mx + 18 * u, y + 20 * u);
    y += 50 * u;
  }

  // ---- Data table (right)
  const tx = mx + leftW + 24 * u;
  const tw = right - tx;
  panel(ctx, tx, panelTop, tw, panelH, u);
  ctx.fillStyle = COLORS.info;
  ctx.font = font(16, '700');
  ctx.fillText('DATA LOADING & SCHEMA VALIDATION', tx + 18 * u, panelTop + 30 * u);

  const load = s.load;
  const entries = load ? load.files : s.manifestIds.map((id) => ({ id, status: 'loading', errors: [], dataPath: '' }));
  const badgeH = 56 * u;
  const tableTop = panelTop + 48 * u;
  const tableBottom = panelTop + panelH - badgeH - 28 * u;
  const rowH = Math.min(62 * u, (tableBottom - tableTop) / Math.max(1, entries.length));
  entries.forEach((e, i) => {
    const ry = tableTop + i * rowH;
    ctx.strokeStyle = 'rgba(74,163,255,0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tx + 18 * u, ry); ctx.lineTo(tx + tw - 18 * u, ry); ctx.stroke();
    const label = e.status === 'pass' ? 'PASS' : e.status === 'fail' ? 'FAIL' : e.status === 'missing' ? (e.optional ? 'ABSENT' : 'MISSING') : '…';
    const color = e.status === 'pass' ? COLORS.pass : e.status === 'fail' ? COLORS.fail : e.status === 'missing' ? COLORS.missing : COLORS.dim;
    pill(ctx, tx + 18 * u, ry + 12 * u, 92 * u, 26 * u, color, label, font(14, '700'));
    ctx.fillStyle = COLORS.text;
    ctx.font = font(18, '600');
    ctx.fillText(e.id, tx + 126 * u, ry + 31 * u);
    ctx.fillStyle = COLORS.dim;
    ctx.font = mono(13);
    const pathX = tx + 276 * u;
    ctx.fillText(ellipsize(ctx, e.dataPath || '', tx + tw - 18 * u - pathX), pathX, ry + 31 * u);
    if (e.errors && e.errors.length) {
      ctx.fillStyle = e.status === 'pass' ? COLORS.missing : color;
      ctx.font = mono(13);
      const extra = e.errors.length > 1 ? '  (+' + (e.errors.length - 1) + ' more)' : '';
      ctx.fillText(ellipsize(ctx, e.errors[0] + extra, tw - 144 * u), tx + 126 * u, ry + 51 * u);
    }
  });

  // ---- Overall badge
  const by = panelTop + panelH - badgeH - 16 * u;
  const bx = tx + 18 * u;
  const bw = tw - 36 * u;
  let badge;
  if (!load) badge = { color: COLORS.info, text: 'LOADING DATA…' };
  else if (load.overall === 'valid') badge = { color: COLORS.pass, text: 'ALL DATA VALID' };
  else if (load.overall === 'invalid') badge = { color: COLORS.fail, text: 'VALIDATION FAILED — ' + load.counts.fail + ' of ' + load.counts.total + ' files invalid' };
  else badge = { color: COLORS.missing, text: 'DATA INCOMPLETE — ' + load.files.filter((f) => f.status === 'missing' && !f.optional).length + ' file(s) missing' };
  pill(ctx, bx, by, bw, badgeH, badge.color, badge.text, font(24, '800'));

  ctx.restore();
}

function panel(ctx, x, y, w, h, u) {
  ctx.fillStyle = 'rgba(16,33,59,0.88)';
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14 * u);
  ctx.fill();
  ctx.stroke();
}

/** Frame guides: logical bounds, action-safe (2.5%), title-safe (5%), corner ticks, centre cross. */
function drawGuides(ctx, W, H, u) {
  ctx.lineWidth = Math.max(2, 3 * u);
  ctx.strokeStyle = COLORS.guide;
  ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, W - ctx.lineWidth, H - ctx.lineWidth);

  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.setLineDash([10 * u, 8 * u]);
  ctx.strokeStyle = 'rgba(74,163,255,0.55)';
  ctx.strokeRect(W * 0.025, H * 0.025, W * 0.95, H * 0.95);
  ctx.strokeStyle = 'rgba(61,220,132,0.55)';
  ctx.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
  ctx.setLineDash([]);

  ctx.strokeStyle = COLORS.guide;
  ctx.lineWidth = Math.max(2, 3 * u);
  const t = 28 * u;
  for (const [cx, cy, dx, dy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * t, cy + dy * 6 * u); ctx.lineTo(cx + dx * 6 * u, cy + dy * 6 * u); ctx.lineTo(cx + dx * 6 * u, cy + dy * t);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(74,163,255,0.25)';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.beginPath();
  ctx.moveTo(W / 2 - 14 * u, H / 2); ctx.lineTo(W / 2 + 14 * u, H / 2);
  ctx.moveTo(W / 2, H / 2 - 14 * u); ctx.lineTo(W / 2, H / 2 + 14 * u);
  ctx.stroke();
}
