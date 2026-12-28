import { isWater, tileAt, type Island } from '../world/island';
import {
  fromView,
  isoX,
  isoY,
  LEVEL_H,
  rotation,
  TILE_H,
  TILE_W,
  toView,
  viewNeighbour,
  WATER_DROP,
} from './iso';
import type { Season } from '../sim/clock';
import { hsl, terrainColour } from './palette';
import { hash2 } from '../core/rng';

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
  return rangeBounds(island, { x0: 0, y0: 0, x1: n, y1: n });
}

/** Tile one view step away from (gx, gy). */
const near = (island: Island, gx: number, gy: number, dvx: number, dvy: number) => {
  const [x, y] = viewNeighbour(gx, gy, dvx, dvy);
  return tileAt(island, x, y);
};

/** The range's tiles in painter's order (back to front, as the view stands). */
function* painterOrder(r: { x0: number; y0: number; x1: number; y1: number }) {
  const corners = [
    toView(r.x0, r.y0),
    toView(r.x1 - 1, r.y0),
    toView(r.x0, r.y1 - 1),
    toView(r.x1 - 1, r.y1 - 1),
  ];
  const vx0 = Math.min(...corners.map((c) => c[0]));
  const vy0 = Math.min(...corners.map((c) => c[1]));
  const w = Math.max(...corners.map((c) => c[0])) - vx0 + 1;
  const h = Math.max(...corners.map((c) => c[1])) - vy0 + 1;
  for (let s = 0; s <= w + h - 2; s++)
    for (let lx = Math.max(0, s - h + 1); lx <= Math.min(w - 1, s); lx++) {
      const [gx, gy] = fromView(vx0 + lx, vy0 + s - lx);
      yield [Math.round(gx), Math.round(gy)] as const;
    }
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
  // Painter's order: back to front.
  for (const [gx, gy] of painterOrder({ x0: 0, y0: 0, x1: n, y1: n }))
    drawTile(ctx, island, gx, gy);
  currentSeason = previous;
  return canvas;
}

/** Smooth value noise over the grid: big soft patches of colour across the land. */
function patchNoise(gx: number, gy: number, cell: number, seed: number) {
  const x = gx / cell;
  const y = gy / cell;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Colour of the side of a tile: earth under grass, darker stone under rock and snow. */
function sideColour(kind: string, h: number, s: number, l: number): [number, number, number] {
  switch (kind) {
    case 'grass':
    case 'meadow':
      return [28, 32, 44];
    case 'sand':
      return [h, s * 0.8, l - 8];
    case 'snow':
    case 'rock':
      return [30, 9, currentSeason === 'winter' ? 64 : 56];
    default:
      return [h, s, l - 10];
  }
}

/** One face of a tile's side, with strata, a shadowed foot and a lip of the top material. */
function sideFace(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  drop: number,
  col: [number, number, number],
  shade: number,
  kind: string,
  top: [number, number, number],
  dir: 1 | -1,
) {
  const [a, b] = pts as [[number, number], [number, number]];
  const g = ctx.createLinearGradient(0, a[1], 0, a[1] + drop + TILE_H / 2);
  g.addColorStop(0, hsl(col[0], col[1], col[2] - shade + 4));
  g.addColorStop(1, hsl(col[0], col[1], col[2] - shade - 12));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(b[0], b[1] + drop);
  ctx.lineTo(a[0], a[1] + drop);
  ctx.closePath();
  ctx.fill();
  // Strata in rock and earth.
  if (drop > 8 && kind !== 'sand') {
    ctx.strokeStyle = hsl(col[0], col[1], col[2] - shade - 10, 0.35);
    ctx.lineWidth = 0.8;
    for (let z = 7; z < drop - 2; z += 6 + ((z * 7) % 3)) {
      ctx.beginPath();
      ctx.moveTo(a[0], a[1] + z);
      ctx.lineTo(b[0], b[1] + z);
      ctx.stroke();
    }
  }
  // The top material hangs over the edge a little (grass, snow).
  if (kind === 'grass' || kind === 'meadow' || kind === 'snow') {
    const lip = Math.min(drop, kind === 'snow' ? 4 : 3);
    ctx.fillStyle = hsl(top[0], top[1], top[2] - shade * 0.6 - 6);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    const steps = 6;
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      ctx.lineTo(x, y + lip + (i % 2 ? 1.6 : 0) * dir * dir);
    }
    ctx.closePath();
    ctx.fill();
  }
}

/** Draws one terrain tile (top face, visible sides, bevel) in world coordinates. */
export function drawTile(ctx: CanvasRenderingContext2D, island: Island, gx: number, gy: number) {
  const tile = tileAt(island, gx, gy)!;
  if (tile.kind === 'deep') return; // open sea is drawn live as background
  const water = isWater(tile.kind);
  const lvl = surfaceLevel(tile.level, water);
  const [h0, sat, l0] = terrainColour(tile.kind, currentSeason);
  const seed = island.size * 131 + island.seedCode.length;

  // Light comes from the top-left: slopes facing it get brighter.
  const back = near(island, gx, gy, -1, 0);
  const backY = near(island, gx, gy, 0, -1);
  let light = tile.tint * 2.2;
  if (!water) {
    if (back && back.level < tile.level) light += 3;
    if (backY && backY.level < tile.level) light += 2;
    if (back && back.level > tile.level) light -= 3;
  }
  // Soft patches across the land, so it never looks tiled.
  const n = patchNoise(gx, gy, 5, seed);
  const lush = tile.kind === 'grass' || tile.kind === 'meadow';
  const h = h0 + (lush ? (n - 0.5) * 14 : (n - 0.5) * 4);
  const l = l0 + light + (n - 0.5) * (water ? 3 : 7);

  const cx = isoX(gx, gy);
  const cy = isoY(gx, gy, lvl);
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;

  // Side faces: down to the front neighbours' height (or sea level).
  const frontL = near(island, gx, gy, 0, 1);
  const frontR = near(island, gx, gy, 1, 0);
  const baseOf = (t: typeof frontL) =>
    t ? surfaceLevel(t.level, isWater(t.kind)) : -WATER_DROP / LEVEL_H;
  const dropL = (lvl - baseOf(frontL)) * LEVEL_H;
  const dropR = (lvl - baseOf(frontR)) * LEVEL_H;
  const side = sideColour(tile.kind, h, sat, l);
  if (dropL > 0.5)
    sideFace(
      ctx,
      [
        [cx - hw, cy],
        [cx, cy + hh],
      ],
      dropL,
      side,
      4,
      tile.kind,
      [h, sat, l],
      1,
    );
  if (dropR > 0.5)
    sideFace(
      ctx,
      [
        [cx, cy + hh],
        [cx + hw, cy],
      ],
      dropR,
      side,
      14,
      tile.kind,
      [h, sat, l],
      -1,
    );

  // Top face, with a tiny overdraw to hide seams.
  ctx.fillStyle = hsl(h, sat, l, water ? 0.92 : 1);
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh - 0.4);
  ctx.lineTo(cx + hw + 0.6, cy);
  ctx.lineTo(cx, cy + hh + 0.4);
  ctx.lineTo(cx - hw - 0.6, cy);
  ctx.closePath();
  ctx.fill();

  if (water) {
    // Shallows: paler toward the shore, deeper in the middle.
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, hw);
    g.addColorStop(0, 'rgba(30,90,120,0.08)');
    g.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = g;
    ctx.fill();
    return;
  }

  // Light falls from the top-left across the face.
  const lg = ctx.createLinearGradient(cx - hw * 0.5, cy - hh * 0.5, cx + hw * 0.5, cy + hh * 0.5);
  lg.addColorStop(0, 'rgba(255,250,235,0.10)');
  lg.addColorStop(1, 'rgba(40,30,20,0.06)');
  ctx.fillStyle = lg;
  ctx.fill();

  // Soft shadow where a taller neighbour stands behind.
  const shadow = (edge: [number, number, number, number], inward: [number, number]) => {
    const [x1, y1, x2, y2] = edge;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const g = ctx.createLinearGradient(mx, my, mx + inward[0], my + inward[1]);
    g.addColorStop(0, 'rgba(30,25,20,0.13)');
    g.addColorStop(1, 'rgba(30,25,20,0)');
    ctx.save();
    ctx.clip();
    ctx.fillStyle = g;
    ctx.fillRect(cx - hw, cy - hh, hw * 2, hh * 2);
    ctx.restore();
  };
  if (back && back.level > tile.level) shadow([cx - hw, cy, cx, cy - hh], [hw * 0.22, hh * 0.22]);
  if (backY && backY.level > tile.level)
    shadow([cx, cy - hh, cx + hw, cy], [-hw * 0.22, hh * 0.22]);

  // A few details of the material, the same every time for the same tile.
  const r = (i: number) => hash2(gx * 7 + i, gy * 13 - i, seed);
  const spot = (i: number) => {
    const u = r(i) - 0.5;
    const v = r(i + 50) - 0.5;
    return [cx + (u - v) * hw * 0.85, cy + (u + v) * hh * 0.85] as const;
  };
  switch (tile.kind) {
    case 'grass':
    case 'meadow': {
      for (let i = 0; i < 9; i++) {
        const [x, y] = spot(i);
        ctx.fillStyle = hsl(h + (r(i + 9) - 0.5) * 20, sat + 6, l + (i % 2 ? -9 : 6), 0.55);
        ctx.fillRect(x, y, 1.2, 2.2);
      }
      if (tile.kind === 'meadow' && currentSeason !== 'winter')
        for (let i = 0; i < 3; i++) {
          if (r(i + 30) < 0.5) continue;
          const [x, y] = spot(i + 30);
          ctx.fillStyle = hsl([50, 340, 260][i]!, 70, 78, 0.85);
          ctx.fillRect(x, y, 1.6, 1.6);
        }
      break;
    }
    case 'sand': {
      for (let i = 0; i < 10; i++) {
        const [x, y] = spot(i);
        ctx.fillStyle = hsl(h, sat - 10, l + (i % 3 === 0 ? 7 : -8), 0.5);
        ctx.fillRect(x, y, 1, 1);
      }
      // Ripples left by the wind.
      ctx.strokeStyle = hsl(h, sat, l - 6, 0.35);
      ctx.lineWidth = 0.7;
      for (let i = 0; i < 2; i++) {
        const [x, y] = spot(i + 20);
        ctx.beginPath();
        ctx.arc(x, y + 6, 7, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      break;
    }
    case 'rock': {
      ctx.strokeStyle = hsl(h, sat, l - 14, 0.45);
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 2; i++) {
        const [x, y] = spot(i);
        ctx.beginPath();
        ctx.moveTo(x - 4, y);
        ctx.lineTo(x, y + 1.5);
        ctx.lineTo(x + 3, y - 1);
        ctx.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const [x, y] = spot(i + 10);
        ctx.fillStyle = hsl(h, sat, l + (i % 2 ? 8 : -10), 0.6);
        ctx.beginPath();
        ctx.ellipse(x, y, 2.2, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'snow': {
      for (let i = 0; i < 4; i++) {
        const [x, y] = spot(i);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(x, y, 1, 1);
      }
      break;
    }
  }

  // Soft top-edge highlight on land for a painterly bevel.
  ctx.strokeStyle = hsl(h, sat * 0.8, l + 9, 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - hw + 2, cy);
  ctx.lineTo(cx, cy - hh + 1);
  ctx.lineTo(cx + hw - 2, cy);
  ctx.stroke();
  // And a darker line where the face meets its sides.
  if (dropL > 0.5 || dropR > 0.5) {
    ctx.strokeStyle = hsl(h, sat, l - 18, 0.35);
    ctx.beginPath();
    ctx.moveTo(cx - hw + 1, cy + 0.5);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx + hw - 1, cy + 0.5);
    ctx.stroke();
  }
}

/**
 * The same tile from a small cache: used when a tile must be drawn again
 * over a plant (taller ground in front), many times a second.
 */
const tileSprites = new Map<string, { c: HTMLCanvasElement; x: number; y: number } | null>();
let spriteOwner = '';
const SPRITE_SCALE = 2;

export function drawTileCached(
  ctx: CanvasRenderingContext2D,
  island: Island,
  gx: number,
  gy: number,
) {
  const owner = `${island.seedCode}|${currentSeason}|${rotation()}`;
  if (owner !== spriteOwner) {
    tileSprites.clear();
    spriteOwner = owner;
  }
  const key = `${gx},${gy}`;
  let hit = tileSprites.get(key);
  if (hit === undefined) {
    const tile = tileAt(island, gx, gy);
    if (!tile || tile.kind === 'deep') hit = null;
    else {
      const lvl = surfaceLevel(tile.level, isWater(tile.kind));
      const x = isoX(gx, gy) - TILE_W / 2 - 2;
      const y = isoY(gx, gy, lvl) - TILE_H / 2 - 3;
      const w = TILE_W + 4;
      const h = TILE_H + (lvl + 2) * LEVEL_H + WATER_DROP + 10;
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * SPRITE_SCALE);
      c.height = Math.ceil(h * SPRITE_SCALE);
      const g = c.getContext('2d')!;
      g.setTransform(SPRITE_SCALE, 0, 0, SPRITE_SCALE, -x * SPRITE_SCALE, -y * SPRITE_SCALE);
      g.lineJoin = 'round';
      drawTile(g, island, gx, gy);
      hit = { c, x, y };
    }
    if (tileSprites.size > 4000) tileSprites.clear();
    tileSprites.set(key, hit);
  }
  if (hit)
    ctx.drawImage(hit.c, hit.x, hit.y, hit.c.width / SPRITE_SCALE, hit.c.height / SPRITE_SCALE);
}

/** A soft turquoise halo on open sea near land: the shallow shelf around an island. */
function drawShelf(ctx: CanvasRenderingContext2D, island: Island, gx: number, gy: number) {
  let best = 9;
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      const t = tileAt(island, gx + dx, gy + dy);
      if (t && t.kind !== 'deep') best = Math.min(best, Math.max(Math.abs(dx), Math.abs(dy)));
    }
  if (best > 2) return;
  const cx = isoX(gx, gy);
  const cy = isoY(gx, gy, surfaceLevel(0, true)) + 2;
  ctx.fillStyle = `rgba(150,225,225,${(0.32 - best * 0.12).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(cx, cy - TILE_H / 2 - 0.5);
  ctx.lineTo(cx + TILE_W / 2 + 0.6, cy);
  ctx.lineTo(cx, cy + TILE_H / 2 + 0.5);
  ctx.lineTo(cx - TILE_W / 2 - 0.6, cy);
  ctx.closePath();
  ctx.fill();
}

/** World-pixel bounds of one chunk's tiles (x0..x1, y0..y1 exclusive). */
export function rangeBounds(
  island: Island,
  r: { x0: number; y0: number; x1: number; y1: number },
): TerrainBounds {
  const cs = [
    [r.x0, r.y0],
    [r.x1 - 1, r.y0],
    [r.x0, r.y1 - 1],
    [r.x1 - 1, r.y1 - 1],
  ] as const;
  const minX = Math.min(...cs.map(([x, y]) => isoX(x, y))) - TILE_W / 2;
  const maxX = Math.max(...cs.map(([x, y]) => isoX(x, y))) + TILE_W / 2;
  const minY = Math.min(...cs.map(([x, y]) => isoY(x, y, island.maxLevel))) - TILE_H;
  const maxY = Math.max(...cs.map(([x, y]) => isoY(x, y))) + TILE_H + LEVEL_H * 2;
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

/** Paint one chunk of terrain into its own offscreen canvas. */
export function renderRange(
  island: Island,
  r: { x0: number; y0: number; x1: number; y1: number },
  scale: number,
  season: Season,
): HTMLCanvasElement {
  const previous = currentSeason;
  currentSeason = season;
  const b = rangeBounds(island, r);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(b.width * scale);
  canvas.height = Math.ceil(b.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, -b.minX * scale, -b.minY * scale);
  ctx.lineJoin = 'round';
  for (const [gx, gy] of painterOrder(r)) {
    if (tileAt(island, gx, gy)!.kind === 'deep') {
      drawShelf(ctx, island, gx, gy);
      continue;
    }
    drawTile(ctx, island, gx, gy);
  }
  currentSeason = previous;
  return canvas;
}
