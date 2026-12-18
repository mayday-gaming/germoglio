import { isWater, tileAt, type Island } from '../world/island';
import { isoX, isoY, LEVEL_H, TILE_H, TILE_W, WATER_DROP } from './iso';
import type { Season } from '../sim/clock';
import { hsl, terrainColour } from './palette';

/** Season used by drawTile; the renderer sets it before drawing. */
let currentSeason: Season = 'spring';
export const setTerrainSeason = (s: Season) => (currentSeason = s);

export interface TerrainBounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export function terrainBounds(island: Island): TerrainBounds {
  const n = island.size;
  const minX = isoX(0, n - 1) - TILE_W / 2;
  const maxX = isoX(n - 1, 0) + TILE_W / 2;
  const minY = isoY(0, 0, island.maxLevel) - TILE_H;
  const maxY = isoY(n - 1, n - 1) + TILE_H + LEVEL_H * 2;
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

/** Surface height in world pixels for a tile (water sits a bit lower). */
export const surfaceLevel = (level: number, water: boolean) =>
  water ? -WATER_DROP / LEVEL_H : level;

/**
 * Renders the static terrain into an offscreen canvas at `scale`.
 * Called rarely (new island, or when zoom settles at a new resolution).
 */
export function renderTerrain(
  island: Island,
  scale: number,
  season: Season = currentSeason,
): HTMLCanvasElement {
  const previous = currentSeason;
  currentSeason = season;
  const b = terrainBounds(island);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(b.width * scale);
  canvas.height = Math.ceil(b.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, -b.minX * scale, -b.minY * scale);
  ctx.lineJoin = 'round';

  const n = island.size;
  // Painter's order: back (small gx+gy) to front.
  for (let s = 0; s <= 2 * (n - 1); s++) {
    for (let gx = Math.max(0, s - n + 1); gx <= Math.min(n - 1, s); gx++)
      drawTile(ctx, island, gx, s - gx);
  }
  currentSeason = previous;
  return canvas;
}

/** Draws one terrain tile (top face, visible sides, bevel) in world coordinates. */
export function drawTile(ctx: CanvasRenderingContext2D, island: Island, gx: number, gy: number) {
  const tile = tileAt(island, gx, gy)!;
  if (tile.kind === 'deep') return; // open sea is drawn live as background
  const water = isWater(tile.kind);
  const lvl = surfaceLevel(tile.level, water);
  const [h, sat, l0] = terrainColour(tile.kind, currentSeason);

  // Light comes from the top-left: slopes facing it get brighter.
  const back = tileAt(island, gx - 1, gy);
  const backY = tileAt(island, gx, gy - 1);
  let light = tile.tint * 2.2;
  if (!water) {
    if (back && back.level < tile.level) light += 3;
    if (backY && backY.level < tile.level) light += 2;
    if (back && back.level > tile.level) light -= 3;
  }
  const l = l0 + light;

  const cx = isoX(gx, gy);
  const cy = isoY(gx, gy, lvl);
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;

  // Side faces: down to the front neighbours' height (or sea level).
  const frontL = tileAt(island, gx, gy + 1);
  const frontR = tileAt(island, gx + 1, gy);
  const baseOf = (t: typeof frontL) =>
    t ? surfaceLevel(t.level, isWater(t.kind)) : -WATER_DROP / LEVEL_H;
  const dropL = (lvl - baseOf(frontL)) * LEVEL_H;
  const dropR = (lvl - baseOf(frontR)) * LEVEL_H;
  if (dropL > 0.5) {
    ctx.fillStyle = hsl(h, sat * 0.9, l - 12);
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh + dropL);
    ctx.lineTo(cx - hw, cy + dropL);
    ctx.closePath();
    ctx.fill();
  }
  if (dropR > 0.5) {
    ctx.fillStyle = hsl(h, sat * 0.85, l - 20);
    ctx.beginPath();
    ctx.moveTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh + dropR);
    ctx.lineTo(cx + hw, cy + dropR);
    ctx.closePath();
    ctx.fill();
  }

  // Top face, with a tiny overdraw to hide seams.
  ctx.fillStyle = hsl(h, sat, l, water ? 0.92 : 1);
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh - 0.4);
  ctx.lineTo(cx + hw + 0.6, cy);
  ctx.lineTo(cx, cy + hh + 0.4);
  ctx.lineTo(cx - hw - 0.6, cy);
  ctx.closePath();
  ctx.fill();

  // Soft top-edge highlight on land for a painterly bevel.
  if (!water) {
    ctx.strokeStyle = hsl(h, sat * 0.8, l + 7, 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - hw + 2, cy);
    ctx.lineTo(cx, cy - hh + 1);
    ctx.lineTo(cx + hw - 2, cy);
    ctx.stroke();
  }
}
