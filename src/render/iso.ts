/** Isometric projection constants and helpers (world pixels). */
export const TILE_W = 64;
export const TILE_H = 32;
/** Pixel height of one elevation level. */
export const LEVEL_H = 12;
/** Water surface sits slightly below land level 0. */
export const WATER_DROP = 4;

export const isoX = (gx: number, gy: number) => (gx - gy) * (TILE_W / 2);
export const isoY = (gx: number, gy: number, level = 0) =>
  (gx + gy) * (TILE_H / 2) - level * LEVEL_H;

/** Inverse projection at a given elevation level (fractional grid coords). */
export function toGrid(wx: number, wy: number, level = 0): { gx: number; gy: number } {
  const y = wy + level * LEVEL_H;
  const a = wx / (TILE_W / 2);
  const b = y / (TILE_H / 2);
  return { gx: (a + b) / 2, gy: (b - a) / 2 };
}
