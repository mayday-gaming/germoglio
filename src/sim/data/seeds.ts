import type { TerrainKind } from '../../world/island';

export type SeedKind = 'stone' | 'wood' | 'moss' | 'glass' | 'water';

export interface SeedDef {
  kind: SeedKind;
  /** Display name of the seed. */
  name: string;
  /** Names of the four stages: sprout, young, grown, mature. */
  stages: [string, string, string, string];
  /** Seconds per stage at ideal moisture. */
  stageTime: number;
  /** Preferred moisture in [0, 1]: far below it growth slows down a lot. */
  thirst: number;
  /** Terrain where the seed takes root. */
  soil: TerrainKind[];
  /** Base hue for icons, sprouts and particles. */
  hue: number;
  /** Seeds returned to the pouch when a planted (not self-sown) seed matures. */
  reward: number;
  /** Moisture added around it per stage (water seeds). */
  wetness?: [number, number, number, number];
  /** Mature plants may sow copies of themselves nearby (moss). */
  spreads?: boolean;
}

const LAND: TerrainKind[] = ['sand', 'grass', 'meadow', 'rock', 'snow'];

/** Tuning lives here, not in the simulation code. */
export const SEEDS: Record<SeedKind, SeedDef> = {
  stone: {
    kind: 'stone',
    name: 'Pietra',
    stages: ['Germoglio di pietra', 'Pilastro', 'Muretto', 'Torretta'],
    stageTime: 32,
    thirst: 0.2,
    soil: LAND,
    hue: 30,
    reward: 2,
  },
  wood: {
    kind: 'wood',
    name: 'Legno',
    stages: ['Germoglio di legno', 'Capanno', 'Casa', 'Casa a più piani'],
    stageTime: 22,
    thirst: 0.45,
    soil: ['sand', 'grass', 'meadow', 'rock'],
    hue: 24,
    reward: 2,
  },
  moss: {
    kind: 'moss',
    name: 'Muschio',
    stages: ['Germoglio di muschio', 'Prato', 'Giardino', 'Boschetto'],
    stageTime: 16,
    thirst: 0.6,
    soil: ['grass', 'meadow'],
    hue: 110,
    reward: 2,
    spreads: true,
  },
  glass: {
    kind: 'glass',
    name: 'Vetro',
    stages: ['Germoglio di vetro', 'Cristallo', 'Lanterna', 'Serra'],
    stageTime: 26,
    thirst: 0.3,
    soil: ['sand', 'grass', 'meadow', 'rock', 'snow'],
    hue: 185,
    reward: 2,
  },
  water: {
    kind: 'water',
    name: 'Acqua',
    stages: ['Germoglio d’acqua', 'Pozza', 'Fontana', 'Laghetto'],
    stageTime: 10,
    thirst: 0,
    soil: ['sand', 'grass', 'meadow', 'rock'],
    hue: 200,
    reward: 1,
    wetness: [0.05, 0.25, 0.35, 0.45],
  },
};

export const SEED_ORDER: SeedKind[] = ['stone', 'wood', 'moss', 'glass', 'water'];
export const STARTING_POUCH: Record<SeedKind, number> = {
  stone: 4,
  wood: 4,
  moss: 4,
  glass: 3,
  water: 3,
};
export const MAX_STAGE = 3;
