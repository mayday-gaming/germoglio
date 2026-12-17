import type { TerrainKind } from '../world/island';

/** Soft pastel palette (HSL) — will shift with time of day and seasons in M4. */
export const TERRAIN: Record<TerrainKind, [number, number, number]> = {
  deep: [198, 38, 64],
  water: [190, 42, 72],
  sand: [44, 58, 82],
  grass: [96, 34, 66],
  meadow: [108, 30, 58],
  rock: [32, 12, 66],
  snow: [40, 30, 94],
};

export const SEA_TOP = 'hsl(196, 40%, 68%)';
export const SEA_BOTTOM = 'hsl(204, 38%, 56%)';

export const hsl = (h: number, s: number, l: number, a = 1) =>
  `hsla(${h.toFixed(1)}, ${s.toFixed(1)}%, ${Math.max(0, Math.min(100, l)).toFixed(1)}%, ${a})`;
