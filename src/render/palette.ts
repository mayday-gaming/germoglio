import type { TerrainKind } from '../world/island';

import type { Season } from '../sim/clock';

type HSL = [number, number, number];

/** Soft pastel palette (HSL), the spring look. Time of day is applied as a light pass on top. */
export const TERRAIN: Record<TerrainKind, HSL> = {
  deep: [198, 44, 62],
  water: [186, 50, 70],
  sand: [42, 62, 81],
  grass: [94, 42, 63],
  meadow: [108, 38, 55],
  rock: [30, 14, 64],
  snow: [40, 30, 94],
};

/** Per-season changes to the terrain palette. */
const SEASON_TERRAIN: Record<Season, Partial<Record<TerrainKind, HSL>>> = {
  spring: { grass: [98, 46, 63], meadow: [112, 40, 55] },
  summer: { grass: [80, 46, 62], meadow: [92, 40, 54], sand: [40, 66, 79] },
  autumn: { grass: [58, 42, 60], meadow: [36, 50, 60], rock: [28, 16, 60] },
  winter: {
    grass: [190, 14, 90],
    meadow: [196, 12, 86],
    sand: [40, 20, 86],
    rock: [210, 8, 78],
    water: [192, 34, 78],
  },
};

export function terrainColour(kind: TerrainKind, season: Season): HSL {
  return SEASON_TERRAIN[season][kind] ?? TERRAIN[kind];
}

/** Foliage hue for bushes, trees and lawns by season. */
export const LEAF_HUE: Record<Season, number> = {
  spring: 104,
  summer: 88,
  autumn: 30,
  winter: 110,
};
/** Grass tuft colour by season. */
export const BLADE: Record<Season, HSL> = {
  spring: [100, 32, 44],
  summer: [82, 34, 42],
  autumn: [42, 40, 44],
  winter: [196, 10, 72],
};

export const SEA_TOP = 'hsl(190, 46%, 72%)';
export const SEA_MID = 'hsl(198, 48%, 60%)';
export const SEA_BOTTOM = 'hsl(212, 46%, 46%)';

export const hsl = (h: number, s: number, l: number, a = 1) =>
  `hsla(${h.toFixed(1)}, ${s.toFixed(1)}%, ${Math.max(0, Math.min(100, l)).toFixed(1)}%, ${a})`;
