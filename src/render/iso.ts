/** Isometric projection constants and helpers (world pixels). */
export const TILE_W = 64;
export const TILE_H = 32;
/** Pixel height of one elevation level. */
export const LEVEL_H = 12;
/** Water surface sits slightly below land level 0. */
export const WATER_DROP = 4;

/**
 * The view can turn in quarter steps. Grid coordinates (gx, gy) belong to
 * the world; "view" coordinates (vx, vy) are the same grid as seen on
 * screen, where +vx runs down-right and +vy down-left.
 */
let rot = 0;
let span = 0;

/** Set the quarter turn (0..3) and the world size in tiles. */
export function setRotation(r: number, size: number) {
  rot = ((r % 4) + 4) % 4;
  span = size - 1;
}
export const rotation = () => rot;

export function toView(gx: number, gy: number): [number, number] {
  switch (rot) {
    case 1:
      return [span - gy, gx];
    case 2:
      return [span - gx, span - gy];
    case 3:
      return [gy, span - gx];
    default:
      return [gx, gy];
  }
}

export function fromView(vx: number, vy: number): [number, number] {
  switch (rot) {
    case 1:
      return [vy, span - vx];
    case 2:
      return [span - vx, span - vy];
    case 3:
      return [span - vy, vx];
    default:
      return [vx, vy];
  }
}

/** A grid direction as it points on screen (for walls, bridges, piers). */
export function viewDir(dx: number, dy: number): [number, number] {
  switch (rot) {
    case 1:
      return [-dy, dx];
    case 2:
      return [-dx, -dy];
    case 3:
      return [dy, -dx];
    default:
      return [dx, dy];
  }
}

/** The world tile one view step away: (1, 0) is the neighbour down-right on screen. */
export function viewNeighbour(gx: number, gy: number, dvx: number, dvy: number): [number, number] {
  const [vx, vy] = toView(gx, gy);
  return fromView(vx + dvx, vy + dvy);
}

/** Painter's depth: larger is nearer the viewer. */
export const depth = (gx: number, gy: number) => {
  const [vx, vy] = toView(gx, gy);
  return vx + vy;
};

export const isoX = (gx: number, gy: number) => {
  const [vx, vy] = toView(gx, gy);
  return (vx - vy) * (TILE_W / 2);
};
export const isoY = (gx: number, gy: number, level = 0) => {
  const [vx, vy] = toView(gx, gy);
  return (vx + vy) * (TILE_H / 2) - level * LEVEL_H;
};

/** Inverse projection at a given elevation level (fractional grid coords). */
export function toGrid(wx: number, wy: number, level = 0): { gx: number; gy: number } {
  const y = wy + level * LEVEL_H;
  const a = wx / (TILE_W / 2);
  const b = y / (TILE_H / 2);
  const [gx, gy] = fromView((a + b) / 2, (b - a) / 2);
  return { gx, gy };
}
