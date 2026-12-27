import type { SeedKind } from '../sim/data/seeds';

export type Biome = 'home' | 'meadow' | 'cliffs' | 'marsh' | 'birch' | 'snowy';

export interface BiomeDef {
  name: string;
  /** "Of this place", for sentences: "della Palude". */
  of: string;
  /** Seeds given when the land appears. */
  gift: Partial<Record<SeedKind, number>>;
  /** Island shape: size of the land, overall height, roughness. */
  radius: number;
  lift: number;
  rugged: number;
  /** Inland lakes (marsh). */
  lakes: number;
  /** Everything above grass level turns to snow and rock. */
  frozen: boolean;
  /** Decorative birch trees on grass. */
  birches: number;
}

export const BIOMES: Record<Biome, BiomeDef> = {
  home: {
    name: 'Isola di casa',
    of: 'dell’isola di casa',
    gift: {},
    radius: 0.33,
    lift: 0,
    rugged: 0.75,
    lakes: 0,
    frozen: false,
    birches: 0,
  },
  meadow: {
    name: 'Prateria',
    of: 'della Prateria',
    gift: { moss: 3, wood: 2 },
    radius: 0.27,
    lift: -0.02,
    rugged: 0.5,
    lakes: 0,
    frozen: false,
    birches: 0,
  },
  cliffs: {
    name: 'Scogliera',
    of: 'della Scogliera',
    gift: { stone: 3, lighthouse: 1 },
    radius: 0.25,
    lift: 0.16,
    rugged: 0.95,
    lakes: 0,
    frozen: false,
    birches: 0,
  },
  marsh: {
    name: 'Palude',
    of: 'della Palude',
    gift: { water: 3, glass: 2 },
    radius: 0.3,
    lift: -0.05,
    rugged: 0.45,
    lakes: 0.42,
    frozen: false,
    birches: 0,
  },
  birch: {
    name: 'Bosco di betulle',
    of: 'del Bosco di betulle',
    gift: { wood: 3, mill: 1 },
    radius: 0.28,
    lift: 0.03,
    rugged: 0.6,
    lakes: 0,
    frozen: false,
    birches: 0.22,
  },
  snowy: {
    name: 'Altopiano innevato',
    of: 'dell’Altopiano innevato',
    gift: { glass: 2, bell: 1 },
    radius: 0.26,
    lift: 0.2,
    rugged: 0.7,
    lakes: 0,
    frozen: true,
    birches: 0,
  },
};

export const WILD_BIOMES: Biome[] = ['meadow', 'cliffs', 'marsh', 'birch', 'snowy'];
