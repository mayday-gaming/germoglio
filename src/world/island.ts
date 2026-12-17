import { fbm, valueNoise } from '../core/noise';
import { mulberry32, seedFromString } from '../core/rng';

export type TerrainKind = 'deep' | 'water' | 'sand' | 'grass' | 'meadow' | 'rock' | 'snow';

export interface Tile {
  kind: TerrainKind;
  /** Integer elevation level; water is 0. */
  level: number;
  /** Raw elevation in [0, 1], useful for subtle shading. */
  elevation: number;
  /** Per-tile colour jitter in [-1, 1]. */
  tint: number;
}

export interface Island {
  seedCode: string;
  size: number;
  tiles: Tile[];
  maxLevel: number;
}

export const isWater = (k: TerrainKind) => k === 'water' || k === 'deep';

export function tileAt(island: Island, x: number, y: number): Tile | undefined {
  if (x < 0 || y < 0 || x >= island.size || y >= island.size) return undefined;
  return island.tiles[y * island.size + x];
}

/** Procedural island: fractal noise shaped by a warped radial falloff. */
export function generateIsland(seedCode: string, size = 44): Island {
  const seed = seedFromString(seedCode);
  const rnd = mulberry32(seed);
  // Each island gets its own centre offset, scale and "personality".
  const cx = size / 2 + (rnd() - 0.5) * size * 0.08;
  const cy = size / 2 + (rnd() - 0.5) * size * 0.08;
  const freq = 0.07 + rnd() * 0.04;
  const radius = size * (0.31 + rnd() * 0.05);
  const ruggedness = 0.6 + rnd() * 0.3;

  const tiles: Tile[] = [];
  let maxLevel = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Domain warp makes coastlines organic instead of circular.
      const wx = x + (valueNoise(x * 0.09, y * 0.09, seed + 7) - 0.5) * 9;
      const wy = y + (valueNoise(x * 0.09, y * 0.09, seed + 11) - 0.5) * 9;
      const d = Math.hypot(wx - cx, wy - cy) / radius;
      const falloff = 1 - d * d;
      const n = fbm(x * freq, y * freq, seed, 5);
      const e = Math.max(0, Math.min(1, falloff * 0.6 + (n - 0.5) * ruggedness + 0.14));

      let kind: TerrainKind;
      if (e < 0.1) kind = 'deep';
      else if (e < 0.22) kind = 'water';
      else if (e < 0.28) kind = 'sand';
      else if (e < 0.5) kind = 'grass';
      else if (e < 0.64) kind = 'meadow';
      else if (e < 0.78) kind = 'rock';
      else kind = 'snow';

      const level = isWater(kind) ? 0 : 1 + Math.floor(Math.max(0, e - 0.28) / 0.085);
      maxLevel = Math.max(maxLevel, level);
      tiles.push({
        kind,
        level,
        elevation: e,
        tint: valueNoise(x * 0.6, y * 0.6, seed + 3) * 2 - 1,
      });
    }
  }
  return { seedCode, size, tiles, maxLevel };
}
