/**
 * Responsive landscape letterbox/fit scaling.
 *
 * The game draws in a fixed *logical* landscape resolution. The canvas element covers the whole
 * viewport (so the letterbox bars are just backdrop), and the logical rectangle is scaled uniformly
 * to fit inside the safe area. The backing store is sized in device pixels so it stays crisp on
 * HD, 4K and high-DPR phone screens.
 */

/** Used only until a display config has been loaded. */
export const DEFAULT_LOGICAL_SIZE = Object.freeze({ width: 1280, height: 720 });

/** Cap on backing-store size per side; DPR is reduced if the viewport would exceed it. */
export const MAX_BACKING_SIDE = 8192;

/**
 * Read a logical resolution from a loaded display config. Tolerates the common shapes so the
 * loader does not depend on one key spelling. Returns null if no usable size is found.
 * @param {unknown} display
 * @returns {{width:number,height:number}|null}
 */
export function extractLogicalSize(display) {
  if (!display || typeof display !== 'object') return null;
  const d = /** @type {Record<string, any>} */ (display);
  const candidates = [
    d, d.logical, d.logicalResolution, d.logical_resolution, d.logicalSize, d.logical_size,
    d.resolution, d.canvas, d.size,
  ];
  for (const c of candidates) {
    if (!c || typeof c !== 'object') continue;
    const w = c.width ?? c.w ?? c.logicalWidth ?? c.logical_width;
    const h = c.height ?? c.h ?? c.logicalHeight ?? c.logical_height;
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) return { width: w, height: h };
  }
  return null;
}

/**
 * Pure layout calculator (no DOM access), so it can be unit-tested in Node.
 * @param {object} p
 * @param {number} p.viewportWidth  CSS px
 * @param {number} p.viewportHeight CSS px
 * @param {number} [p.dpr=1]
 * @param {number} p.logicalWidth
 * @param {number} p.logicalHeight
 * @param {{top:number,right:number,bottom:number,left:number}} [p.insets] safe-area insets, CSS px
 * @param {number} [p.maxBackingSide]
 */
export function computeLayout(p) {
  const insets = p.insets ?? { top: 0, right: 0, bottom: 0, left: 0 };
  const vw = Math.max(1, p.viewportWidth);
  const vh = Math.max(1, p.viewportHeight);
  const rawDpr = p.dpr && p.dpr > 0 ? p.dpr : 1;
  const maxSide = p.maxBackingSide ?? MAX_BACKING_SIDE;
  const dpr = Math.min(rawDpr, maxSide / vw, maxSide / vh);

  const areaX = insets.left;
  const areaY = insets.top;
  const areaW = Math.max(1, vw - insets.left - insets.right);
  const areaH = Math.max(1, vh - insets.top - insets.bottom);

  const scale = Math.min(areaW / p.logicalWidth, areaH / p.logicalHeight);
  const w = p.logicalWidth * scale;
  const h = p.logicalHeight * scale;
  const x = areaX + (areaW - w) / 2;
  const y = areaY + (areaH - h) / 2;

  const backingWidth = Math.max(1, Math.round(vw * dpr));
  const backingHeight = Math.max(1, Math.round(vh * dpr));
  return {
    logicalWidth: p.logicalWidth,
    logicalHeight: p.logicalHeight,
    viewportWidth: vw,
    viewportHeight: vh,
    rawDpr,
    dpr,
    backingWidth,
    backingHeight,
    /** Backing pixels per CSS pixel (exact, after rounding). */
    pixelRatioX: backingWidth / vw,
    pixelRatioY: backingHeight / vh,
    /** CSS px per logical unit. */
    scale,
    /** Rectangle of the logical canvas in CSS px. */
    fitRect: { x, y, width: w, height: h },
    insets: { ...insets },
    orientation: vw >= vh ? 'landscape' : 'portrait',
    isLandscape: vw >= vh,
  };
}

/** Binds a canvas to the window: keeps size, DPR and layout current. */
export class Viewport {
  /**
   * @param {object} o
   * @param {HTMLCanvasElement} o.canvas
   * @param {HTMLElement} [o.safeProbe] element whose padding is env(safe-area-inset-*)
   * @param {(layout: ReturnType<typeof computeLayout>) => void} [o.onChange]
   */
  constructor({ canvas, safeProbe, onChange }) {
    this.canvas = canvas;
    this.safeProbe = safeProbe ?? null;
    this.onChange = onChange ?? (() => {});
    this.logical = { ...DEFAULT_LOGICAL_SIZE };
    this.logicalSource = null;
    /** display.respectSafeArea (gameplay.json); when false the safe-area insets are ignored. */
    this.respectSafeArea = true;
    this.layout = null;
    this._dprQuery = null;
    this._onResize = () => this.refresh();
    this._onDprChange = () => { this._watchDpr(); this.refresh(); };
  }

  /** Set the logical resolution; `source` is a label shown in telemetry. Ignored if not a positive size. */
  setLogicalSize(size, source = 'config') {
    if (!size || !(size.width > 0) || !(size.height > 0)) return false;
    this.logical = { width: size.width, height: size.height };
    this.logicalSource = source;
    this.refresh();
    return true;
  }

  attach() {
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', this._onResize);
    this._watchDpr();
    this.refresh();
    return this;
  }

  detach() {
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', this._onResize);
    this._unwatchDpr();
  }

  /** Browser zoom or moving between monitors changes devicePixelRatio without a resize event. */
  _watchDpr() {
    this._unwatchDpr();
    if (!window.matchMedia) return;
    this._dprQuery = window.matchMedia('(resolution: ' + window.devicePixelRatio + 'dppx)');
    this._dprQuery.addEventListener?.('change', this._onDprChange);
  }

  _unwatchDpr() {
    this._dprQuery?.removeEventListener?.('change', this._onDprChange);
    this._dprQuery = null;
  }

  _readInsets() {
    if (!this.safeProbe || !this.respectSafeArea) return { top: 0, right: 0, bottom: 0, left: 0 };
    const cs = getComputedStyle(this.safeProbe);
    const px = (v) => Number.parseFloat(v) || 0;
    return { top: px(cs.paddingTop), right: px(cs.paddingRight), bottom: px(cs.paddingBottom), left: px(cs.paddingLeft) };
  }

  /** Recompute layout, resize the canvas if needed, notify listener. */
  refresh() {
    const vv = window.visualViewport;
    const viewportWidth = Math.round(vv?.width ?? window.innerWidth);
    const viewportHeight = Math.round(vv?.height ?? window.innerHeight);
    const layout = computeLayout({
      viewportWidth,
      viewportHeight,
      dpr: window.devicePixelRatio || 1,
      logicalWidth: this.logical.width,
      logicalHeight: this.logical.height,
      insets: this._readInsets(),
    });
    const c = this.canvas;
    // Assigning width/height clears the canvas, so only do it on a real change.
    if (c.width !== layout.backingWidth) c.width = layout.backingWidth;
    if (c.height !== layout.backingHeight) c.height = layout.backingHeight;
    c.style.width = viewportWidth + 'px';
    c.style.height = viewportHeight + 'px';
    this.layout = layout;
    this.onChange(layout);
    return layout;
  }
}
