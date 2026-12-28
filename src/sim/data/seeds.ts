import type { TerrainKind } from '../../world/island';

export type SeedKind =
  | 'stone'
  | 'wood'
  | 'moss'
  | 'glass'
  | 'water'
  | 'bell'
  | 'mill'
  | 'lighthouse'
  | 'tree'
  | 'flowers'
  | 'hive'
  | 'ember'
  | 'lumen'
  | 'mistbell'
  | 'wheat'
  | 'vine'
  | 'pumpkin'
  | 'reed'
  | 'mushroom'
  | 'shell'
  | 'pine'
  | 'observatory'
  | 'bramble';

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
  /** Rare seeds are found only through pollen of special combinations. */
  rare?: boolean;
  /** Grows mostly in daylight (glass charges up in the sun). */
  dayGrower?: boolean;
  /** Wild growth (brambles): never in the pouch, no pollen, no thirst. */
  wild?: boolean;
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
    reward: 1,
  },
  wood: {
    kind: 'wood',
    name: 'Legno',
    stages: ['Germoglio di legno', 'Capanno', 'Casa', 'Casa a più piani'],
    stageTime: 22,
    thirst: 0.45,
    soil: ['sand', 'grass', 'meadow', 'rock'],
    hue: 24,
    reward: 1,
  },
  moss: {
    kind: 'moss',
    name: 'Muschio',
    stages: ['Germoglio di muschio', 'Prato', 'Giardino', 'Boschetto'],
    stageTime: 16,
    thirst: 0.6,
    soil: ['grass', 'meadow'],
    hue: 110,
    reward: 1,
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
    reward: 1,
    dayGrower: true,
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
  bell: {
    kind: 'bell',
    name: 'Campana',
    stages: ['Germoglio di campana', 'Base del campanile', 'Campanile', 'Campanile con campana'],
    stageTime: 24,
    thirst: 0.2,
    soil: ['sand', 'grass', 'meadow', 'rock'],
    hue: 44,
    reward: 0,
    rare: true,
  },
  mill: {
    kind: 'mill',
    name: 'Mulino',
    stages: ['Germoglio di mulino', 'Torretta di legno', 'Mulino', 'Mulino a vento'],
    stageTime: 22,
    thirst: 0.35,
    soil: ['sand', 'grass', 'meadow'],
    hue: 14,
    reward: 0,
    rare: true,
  },
  lighthouse: {
    kind: 'lighthouse',
    name: 'Faro',
    stages: ['Germoglio di faro', 'Basamento', 'Torre a strisce', 'Faro'],
    stageTime: 26,
    thirst: 0.15,
    soil: ['sand', 'grass', 'rock'],
    hue: 0,
    reward: 0,
    rare: true,
  },
  tree: {
    kind: 'tree',
    name: 'Albero',
    stages: ['Germoglio d’albero', 'Alberello', 'Albero', 'Grande albero'],
    stageTime: 30,
    thirst: 0.45,
    soil: ['sand', 'grass', 'meadow'],
    hue: 120,
    reward: 1,
    wetness: [0, 0.04, 0.08, 0.12],
  },
  flowers: {
    kind: 'flowers',
    name: 'Fiori',
    stages: ['Germoglio di fiori', 'Boccioli', 'Aiuola', 'Aiuola in fiore'],
    stageTime: 12,
    thirst: 0.5,
    soil: ['grass', 'meadow'],
    hue: 330,
    reward: 1,
  },
  hive: {
    kind: 'hive',
    name: 'Alveare',
    stages: ['Germoglio d’alveare', 'Cassetta', 'Alveare', 'Alveare ronzante'],
    stageTime: 20,
    thirst: 0.2,
    soil: ['sand', 'grass', 'meadow'],
    hue: 42,
    reward: 0,
  },
  ember: {
    kind: 'ember',
    name: 'Brace',
    stages: ['Scintilla', 'Sasso di brace', 'Brace viva', 'Fiore di lava'],
    stageTime: 22,
    thirst: 0,
    soil: ['rock', 'sand', 'grass', 'snow'],
    hue: 18,
    reward: 0,
    rare: true,
  },
  lumen: {
    kind: 'lumen',
    name: 'Lucciolaia',
    stages: ['Germoglio luminoso', 'Boccioli lucenti', 'Lucciolaia', 'Lucciolaia in festa'],
    stageTime: 20,
    thirst: 0.45,
    soil: ['grass', 'meadow'],
    hue: 70,
    reward: 0,
    rare: true,
  },
  mistbell: {
    kind: 'mistbell',
    name: 'Campanula di nebbia',
    stages: ['Germoglio nebbioso', 'Campanula', 'Campanule', 'Cespo di nebbia'],
    stageTime: 18,
    thirst: 0.3,
    soil: ['sand', 'grass', 'meadow'],
    hue: 215,
    reward: 0,
    rare: true,
    wetness: [0, 0.05, 0.1, 0.16],
  },
  wheat: {
    kind: 'wheat',
    name: 'Grano',
    stages: ['Germoglio di grano', 'Spighe verdi', 'Campo di grano', 'Campo dorato'],
    stageTime: 26,
    thirst: 0.4,
    soil: ['grass', 'meadow'],
    hue: 46,
    reward: 1,
  },
  vine: {
    kind: 'vine',
    name: 'Vite',
    stages: ['Germoglio di vite', 'Tralcio', 'Pergolato', 'Pergola con l’uva'],
    stageTime: 30,
    thirst: 0.35,
    soil: ['sand', 'grass', 'meadow', 'rock'],
    hue: 285,
    reward: 1,
  },
  pumpkin: {
    kind: 'pumpkin',
    name: 'Zucca',
    stages: ['Germoglio di zucca', 'Fiore di zucca', 'Zucchette', 'Zucca gigante'],
    stageTime: 28,
    thirst: 0.55,
    soil: ['grass', 'meadow'],
    hue: 28,
    reward: 1,
  },
  reed: {
    kind: 'reed',
    name: 'Canna',
    stages: ['Germoglio di canna', 'Canne', 'Canneto', 'Canneto in fiore'],
    stageTime: 18,
    thirst: 0.65,
    soil: ['sand', 'grass', 'meadow'],
    hue: 75,
    reward: 1,
    wetness: [0, 0.05, 0.1, 0.15],
  },
  mushroom: {
    kind: 'mushroom',
    name: 'Fungo',
    stages: ['Spora', 'Funghetto', 'Fungaia', 'Cerchio delle fate'],
    stageTime: 24,
    thirst: 0.6,
    soil: ['grass', 'meadow'],
    hue: 5,
    reward: 1,
  },
  shell: {
    kind: 'shell',
    name: 'Conchiglia',
    stages: ['Granello di madreperla', 'Conchiglia', 'Nicchio', 'Grotta di conchiglie'],
    stageTime: 32,
    thirst: 0,
    soil: ['sand'],
    hue: 15,
    reward: 0,
  },
  pine: {
    kind: 'pine',
    name: 'Abete',
    stages: ['Germoglio d’abete', 'Abetino', 'Abete', 'Abete secolare'],
    stageTime: 38,
    thirst: 0.3,
    soil: ['grass', 'meadow', 'rock', 'snow'],
    hue: 150,
    reward: 1,
  },
  observatory: {
    kind: 'observatory',
    name: 'Osservatorio',
    stages: ['Germoglio di stelle', 'Basamento', 'Cupola', 'Osservatorio stellato'],
    stageTime: 40,
    thirst: 0.15,
    soil: ['sand', 'grass', 'meadow', 'rock', 'snow'],
    hue: 250,
    reward: 0,
    rare: true,
  },
  bramble: {
    kind: 'bramble',
    name: 'Rovo',
    stages: ['Rovo appena spuntato', 'Rovo', 'Groviglio di rovi', 'Roveto con le more'],
    stageTime: 35,
    thirst: 0,
    soil: ['sand', 'grass', 'meadow', 'rock'],
    hue: 290,
    reward: 0,
    wild: true,
  },
};

/**
 * Every stage time is stretched by this: plants grow slowly enough to be watched.
 * One knob for the whole garden.
 */
export const GROWTH_PACE = 1.5;

export const SEED_ORDER: SeedKind[] = [
  'stone',
  'wood',
  'moss',
  'glass',
  'water',
  'bell',
  'mill',
  'lighthouse',
  'tree',
  'flowers',
  'hive',
  'ember',
  'lumen',
  'mistbell',
  'wheat',
  'vine',
  'pumpkin',
  'reed',
  'mushroom',
  'shell',
  'pine',
  'observatory',
];
export const BASE_SEEDS: SeedKind[] = ['stone', 'wood', 'moss', 'glass', 'water'];
export const STARTING_POUCH: Record<SeedKind, number> = {
  stone: 6,
  wood: 6,
  moss: 5,
  glass: 4,
  water: 5,
  bell: 0,
  mill: 0,
  lighthouse: 0,
  tree: 0,
  flowers: 0,
  hive: 0,
  ember: 0,
  lumen: 0,
  mistbell: 0,
  wheat: 0,
  vine: 0,
  pumpkin: 0,
  reed: 0,
  mushroom: 0,
  shell: 0,
  pine: 0,
  observatory: 0,
  bramble: 0,
};
export const MAX_STAGE = 3;
