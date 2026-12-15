/**
 * Runtime geometry of a level from data/levels/*.json.
 * Platforms are top-surface lines (x1,y1)-(x2,y2) with a depth band below; slope angle is derived
 * from the endpoints (design-m1 4.1). Coordinates: origin top-left, +y down, feet-centre positions.
 */
export class LevelState {
  /** @param {any} levelData validated level JSON */
  constructor(levelData) {
    if (!levelData) throw new Error('LevelState: no level data');
    this.data = levelData;
    this.id = levelData.id;
    this.name = levelData.name;
    this.width = levelData.world.width;
    this.height = levelData.world.height;
    this.spawn = { x: levelData.playerSpawn.x, y: levelData.playerSpawn.y, facing: levelData.playerSpawn.facing };
    this.segments = levelData.platforms.map((p) => makeSegment(p));
  }
}

export function makeSegment(p) {
  const left = p.x1 <= p.x2 ? { x: p.x1, y: p.y1 } : { x: p.x2, y: p.y2 };
  const right = p.x1 <= p.x2 ? { x: p.x2, y: p.y2 } : { x: p.x1, y: p.y1 };
  const run = right.x - left.x;
  const slope = run === 0 ? 0 : (right.y - left.y) / run; // dy/dx, +y down
  return {
    id: p.id,
    surface: p.surface,
    oneWay: !!p.oneWay,
    depth: p.depth,
    xMin: left.x,
    xMax: right.x,
    yLeft: left.y,
    slope,
    angleDeg: Math.abs(Math.atan(slope)) * 180 / Math.PI,
    raw: p,
  };
}

/** Surface y of a segment at x (x clamped into the segment). */
export function surfaceY(seg, x) {
  const cx = Math.min(seg.xMax, Math.max(seg.xMin, x));
  return seg.yLeft + (cx - seg.xMin) * seg.slope;
}

export function containsX(seg, x) { return x >= seg.xMin && x <= seg.xMax; }

/**
 * Does the rectangle [ax,bx] x [y0,y1] overlap the segment's band (surface .. surface+depth)?
 * Exact for straight segments: the surface is linear over the overlap interval.
 */
export function bandOverlapsRect(seg, ax, bx, y0, y1) {
  const lo = Math.max(ax, seg.xMin);
  const hi = Math.min(bx, seg.xMax);
  if (lo > hi) return false;
  const ta = surfaceY(seg, lo);
  const tb = surfaceY(seg, hi);
  const tMin = Math.min(ta, tb);
  const tMax = Math.max(ta, tb);
  // need some t in [tMin,tMax] with t <= y1 and t + depth >= y0
  return tMin < y1 && tMax + seg.depth > y0;
}
