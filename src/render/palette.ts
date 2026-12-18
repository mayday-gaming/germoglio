import type { TerrainKind } from '../world/island';

import type { Season } from '../sim/clock';

type HSL = [number, number, number];

/** Soft pastel palette (HSL), the spring look. Time of day is applied as a light pass on top. */
export const TERRAIN: Record<TerrainKind, HSL> = {
  deep: [198, 38, 64],
  water: [190, 42, 72],
  sand: [44, 58, 82],
  grass: [96, 34, 66],
  meadow: [108, 30, 58],
  rock: [32, 12, 66],
  snow: [40, 30, 94],
};

/** Per-season changes to the terrain palette. */
const SEASON_TERRAIN: Record<Season, Partial<Record<TerrainKind, HSL>>> = {
  spring: { grass: [98, 38, 66], meadow: [110, 34, 58] },
  summer: { grass: [78, 38, 66], meadow: [90, 32, 57], sand: [42, 62, 80] },
  autumn: { grass: [62, 34, 64], meadow: [40, 40, 63], rock: [28, 14, 62] },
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

export const SEA_TOP = 'hsl(196, 40%, 68%)';
export const SEA_BOTTOM = 'hsl(204, 38%, 56%)';

export const hsl = (h: number, s: number, l: number, a = 1) =>
  `hsla(${h.toFixed(1)}, ${s.toFixed(1)}%, ${Math.max(0, Math.min(100, l)).toFixed(1)}%, ${a})`;
