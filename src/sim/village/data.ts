import type { FormId } from '../data/combos';
import type { SeedKind } from '../data/seeds';
import type { Biome } from '../../world/biomes';

/**
 * Quests, levels and achievements: plain data, so they are easy to tune.
 * Texts come in Italian and English, built from the quest's parameters.
 */

export type Tier = 1 | 2 | 3;

/** What a quest asks for. */
export type Goal =
  | { type: 'grow'; seed: SeedKind; stage: number; count: number; biome?: Biome }
  | { type: 'form'; form: FormId; count: number }
  | { type: 'stat'; stat: 'pollen' | 'wishes' | 'planted' | 'watered' | 'brambles'; count: number }
  | { type: 'happy'; count: number }
  | { type: 'district'; level: number }
  | { type: 'herb'; count: number }
  | { type: 'lands'; count: number }
  | { type: 'events'; count: number }
  | { type: 'vitality'; target: number };

export interface QuestTemplate {
  id: string;
  /** Lowest village level at which it may appear. */
  minLevel: number;
  /** Build the goal for a tier; return null if it cannot make sense right now. */
  goal: (tier: Tier, ctx: QuestContext) => Goal | null;
}

export interface QuestContext {
  discovered: Set<SeedKind>;
  /** Biomes found so far (except home). */
  biomes: Biome[];
  vitality: number;
  frontier: boolean;
  pick: <T>(arr: readonly T[]) => T;
}

const by = <T>(tier: Tier, values: [T, T, T]): T => values[tier - 1]!;

export const QUESTS: QuestTemplate[] = [
  {
    id: 'houses',
    minLevel: 1,
    goal: (t) => ({ type: 'grow', seed: 'wood', stage: 2, count: by(t, [2, 4, 6]) }),
  },
  {
    id: 'gardens',
    minLevel: 1,
    goal: (t) => ({ type: 'grow', seed: 'moss', stage: 2, count: by(t, [2, 4, 7]) }),
  },
  {
    id: 'lanterns',
    minLevel: 1,
    goal: (t) => ({ type: 'grow', seed: 'glass', stage: 2, count: by(t, [1, 2, 4]) }),
  },
  {
    id: 'towers',
    minLevel: 1,
    goal: (t) => ({ type: 'grow', seed: 'stone', stage: 3, count: by(t, [1, 2, 3]) }),
  },
  {
    id: 'ponds',
    minLevel: 1,
    goal: (t) => ({ type: 'grow', seed: 'water', stage: 3, count: by(t, [1, 2, 3]) }),
  },
  {
    id: 'pollen',
    minLevel: 1,
    goal: (t) => ({ type: 'stat', stat: 'pollen', count: by(t, [4, 10, 18]) }),
  },
  {
    id: 'watering',
    minLevel: 1,
    goal: (t) => ({ type: 'stat', stat: 'watered', count: by(t, [5, 12, 25]) }),
  },
  {
    id: 'arch',
    minLevel: 2,
    goal: (t) => ({ type: 'form', form: 'arch', count: by(t, [1, 1, 2]) }),
  },
  {
    id: 'bridge',
    minLevel: 2,
    goal: (t) => ({ type: 'form', form: 'bridge', count: by(t, [1, 3, 5]) }),
  },
  {
    id: 'greenroof',
    minLevel: 2,
    goal: (t) => ({ type: 'form', form: 'greenroof', count: by(t, [1, 2, 3]) }),
  },
  {
    id: 'pier',
    minLevel: 2,
    goal: (t) => ({ type: 'form', form: 'pier', count: by(t, [1, 1, 2]) }),
  },
  {
    id: 'flowery',
    minLevel: 3,
    goal: (t) => ({ type: 'form', form: 'flowery', count: by(t, [1, 1, 2]) }),
  },
  {
    id: 'stonehouse',
    minLevel: 3,
    goal: (t) => ({ type: 'form', form: 'stonehouse', count: by(t, [1, 2, 3]) }),
  },
  { id: 'beacon', minLevel: 4, goal: () => ({ type: 'form', form: 'beacon', count: 1 }) },
  {
    id: 'wishes',
    minLevel: 2,
    goal: (t) => ({ type: 'stat', stat: 'wishes', count: by(t, [1, 2, 3]) }),
  },
  { id: 'events', minLevel: 2, goal: (t) => ({ type: 'events', count: by(t, [3, 6, 10]) }) },
  {
    id: 'vitality',
    minLevel: 2,
    goal: (t, c) => ({
      type: 'vitality',
      target: Math.ceil(c.vitality * by(t, [1.15, 1.3, 1.5]) + by(t, [4, 8, 14])),
    }),
  },
  { id: 'land', minLevel: 2, goal: (_t, c) => (c.frontier ? { type: 'lands', count: 1 } : null) },
  {
    id: 'biome',
    minLevel: 2,
    goal: (t, c) =>
      c.biomes.length
        ? {
            type: 'grow',
            seed: c.pick(['wood', 'moss', 'glass'] as const),
            stage: 2,
            count: by(t, [1, 2, 3]),
            biome: c.pick(c.biomes),
          }
        : null,
  },
  {
    id: 'rare',
    minLevel: 3,
    goal: (_t, c) => {
      const rare = (['mill', 'bell', 'lighthouse'] as const).filter((k) => c.discovered.has(k));
      return rare.length ? { type: 'grow', seed: c.pick(rare), stage: 3, count: 1 } : null;
    },
  },
  {
    id: 'happy',
    minLevel: 2,
    goal: (t) => ({ type: 'happy', count: by(t, [2, 4, 8]) }),
  },
  {
    id: 'district',
    minLevel: 3,
    goal: (t) => ({ type: 'district', level: by(t, [2, 3, 4]) }),
  },
  {
    id: 'brambles',
    minLevel: 4,
    goal: (t) => ({ type: 'stat', stat: 'brambles', count: by(t, [2, 4, 6]) }),
  },
  {
    id: 'herb',
    minLevel: 2,
    goal: (t) => ({ type: 'herb', count: by(t, [1, 2, 3]) }),
  },
  {
    id: 'trees',
    minLevel: 2,
    goal: (t, c) =>
      c.discovered.has('tree')
        ? { type: 'grow', seed: 'tree', stage: 3, count: by(t, [1, 3, 5]) }
        : null,
  },
  {
    id: 'flowerbeds',
    minLevel: 3,
    goal: (t, c) =>
      c.discovered.has('flowers')
        ? { type: 'grow', seed: 'flowers', stage: 3, count: by(t, [2, 4, 8]) }
        : null,
  },
  {
    id: 'hives',
    minLevel: 5,
    goal: (t, c) =>
      c.discovered.has('hive')
        ? { type: 'grow', seed: 'hive', stage: 2, count: by(t, [1, 2, 3]) }
        : null,
  },
  {
    id: 'treehouse',
    minLevel: 3,
    goal: (t, c) =>
      c.discovered.has('tree')
        ? { type: 'form', form: 'treehouse', count: by(t, [1, 1, 2]) }
        : null,
  },
  {
    id: 'park',
    minLevel: 4,
    goal: (t, c) =>
      c.discovered.has('flowers') ? { type: 'form', form: 'park', count: by(t, [1, 2, 3]) } : null,
  },
];

/** Chance that a quest comes with a deadline (and an extra star). */
export const TIMED_CHANCE = 0.3;
/** Days of island time a timed quest lasts. */
export const TIMED_DAYS = 1.5;

/** Stars needed to go from level L to L + 1. */
/**
 * Grows by about half each level: the first levels come in an evening,
 * the last ones after many days of play.
 */
export const starsForLevel = (level: number) => Math.round(6 * Math.pow(1.5, level - 1));

export const LEVEL_TITLES = {
  it: [
    'Radura',
    'Borgo',
    'Villaggio',
    'Paese',
    'Cittadina',
    'Città dei germogli',
    'Città dei venti',
    'Città delle lanterne',
    'Arcipelago in fiore',
    'Arcipelago dei sogni',
  ],
  en: [
    'Clearing',
    'Hamlet',
    'Village',
    'Small town',
    'Town',
    'City of sprouts',
    'City of winds',
    'City of lanterns',
    'Blooming archipelago',
    'Archipelago of dreams',
  ],
};

/** Quest slots by level. */
export const slotsFor = (level: number) => 3 + (level >= 4 ? 1 : 0) + (level >= 8 ? 1 : 0);

/** Which quest tiers a level may draw, with weights. */
export const tiersFor = (level: number): [Tier, number][] =>
  level <= 2
    ? [[1, 1]]
    : level <= 5
      ? [
          [1, 2],
          [2, 2],
        ]
      : [
          [1, 1],
          [2, 2],
          [3, 2],
        ];

// ---------- Achievements ----------

export interface AchievementDef {
  id: string;
  stars: number;
  it: [string, string];
  en: [string, string];
}

/** Checks live in the Village class (they need the simulation); here only names and rewards. */
export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'firstSeed',
    stars: 1,
    it: ['Primo seme', 'Pianta il tuo primo seme'],
    en: ['First seed', 'Plant your first seed'],
  },
  {
    id: 'firstMature',
    stars: 1,
    it: ['Prima fioritura', 'Fai maturare una pianta'],
    en: ['First bloom', 'Grow a plant to maturity'],
  },
  {
    id: 'firstCombo',
    stars: 1,
    it: ['Buoni vicini', 'Ottieni la prima combinazione'],
    en: ['Good neighbours', 'Make your first combination'],
  },
  {
    id: 'firstBridge',
    stars: 2,
    it: ['Da riva a riva', 'Completa un ponte'],
    en: ['Shore to shore', 'Finish a bridge'],
  },
  {
    id: 'arch',
    stars: 1,
    it: ['La porta del villaggio', 'Costruisci un arco'],
    en: ['Village gate', 'Build an arch'],
  },
  {
    id: 'rare1',
    stars: 1,
    it: ['Seme raro', 'Scopri un seme raro'],
    en: ['Rare seed', 'Find a rare seed'],
  },
  {
    id: 'rare3',
    stars: 3,
    it: ['Collezionista', 'Scopri tutti e tre i semi rari'],
    en: ['Collector', 'Find all three rare seeds'],
  },
  {
    id: 'lands3',
    stars: 2,
    it: ['Oltre la nebbia', 'Scopri 3 nuove terre'],
    en: ['Beyond the fog', 'Find 3 new lands'],
  },
  {
    id: 'lands8',
    stars: 3,
    it: ['Esploratore', 'Scopri 8 nuove terre'],
    en: ['Explorer', 'Find 8 new lands'],
  },
  {
    id: 'houses10',
    stars: 2,
    it: ['Dieci tetti', 'Abbi 10 case'],
    en: ['Ten roofs', 'Have 10 houses'],
  },
  {
    id: 'plants50',
    stars: 2,
    it: ['Giardiniere', 'Abbi 50 piante'],
    en: ['Gardener', 'Have 50 plants'],
  },
  {
    id: 'pollen50',
    stars: 2,
    it: ['Mani di polline', 'Raccogli 50 pollini'],
    en: ['Pollen hands', 'Collect 50 pollen'],
  },
  {
    id: 'pollen200',
    stars: 3,
    it: ['Ape instancabile', 'Raccogli 200 pollini'],
    en: ['Tireless bee', 'Collect 200 pollen'],
  },
  {
    id: 'wishes5',
    stars: 2,
    it: ['Buon vicino', 'Esaudisci 5 desideri'],
    en: ['Kind neighbour', 'Grant 5 wishes'],
  },
  {
    id: 'wishes20',
    stars: 3,
    it: ['Il cuore del villaggio', 'Esaudisci 20 desideri'],
    en: ['Heart of the village', 'Grant 20 wishes'],
  },
  {
    id: 'kinds10',
    stars: 2,
    it: ['Occhi aperti', 'Vedi 10 tipi di eventi'],
    en: ['Eyes open', 'See 10 kinds of events'],
  },
  {
    id: 'legendary',
    stars: 3,
    it: ['Leggenda', 'Assisti a un evento leggendario'],
    en: ['Legend', 'Witness a legendary event'],
  },
  {
    id: 'cliffLight',
    stars: 2,
    it: ['Guardiano della scogliera', 'Un faro sulla Scogliera'],
    en: ['Cliff keeper', 'A lighthouse on the Cliffs'],
  },
  {
    id: 'birchMill',
    stars: 2,
    it: ['Pane del bosco', 'Un mulino nel Bosco di betulle'],
    en: ['Woodland bread', 'A windmill in the Birch wood'],
  },
  {
    id: 'snowBell',
    stars: 2,
    it: ['Campana di neve', 'Un campanile sull’Altopiano innevato'],
    en: ['Snow bell', 'A bell tower on the Snowy plateau'],
  },
  {
    id: 'marshGlass',
    stars: 2,
    it: ['Serra nella nebbia', 'Una serra nella Palude'],
    en: ['Greenhouse in the mist', 'A greenhouse in the Marsh'],
  },
  {
    id: 'winterWarm',
    stars: 2,
    it: ['Inverno tiepido', 'Tieni al caldo 3 germogli d’inverno'],
    en: ['Warm winter', 'Keep 3 sprouts warm in winter'],
  },
  {
    id: 'level5',
    stars: 0,
    it: ['Paese', 'Raggiungi il livello 5'],
    en: ['Small town', 'Reach level 5'],
  },
  {
    id: 'firstTree',
    stars: 1,
    it: ['Ombra fresca', 'Fai crescere un grande albero'],
    en: ['Cool shade', 'Grow a great tree'],
  },
  {
    id: 'forest',
    stars: 3,
    it: ['Il bosco', 'Fai crescere 10 grandi alberi'],
    en: ['The woods', 'Grow 10 great trees'],
  },
  {
    id: 'treehouse',
    stars: 2,
    it: ['Lassù', 'Costruisci una casa sull’albero'],
    en: ['Up there', 'Build a treehouse'],
  },
  {
    id: 'park',
    stars: 2,
    it: ['Una panchina al sole', 'Crea un parco'],
    en: ['A bench in the sun', 'Make a park'],
  },
  {
    id: 'meadow',
    stars: 2,
    it: ['Prato in fiore', 'Fai fiorire 12 aiuole'],
    en: ['Meadow in bloom', 'Bring 12 flower beds into bloom'],
  },
  {
    id: 'hive',
    stars: 2,
    it: ['Ronzio', 'Fai crescere un alveare'],
    en: ['Buzz', 'Grow a beehive'],
  },
  {
    id: 'honey',
    stars: 3,
    it: ['Dolce raccolto', 'Raccogli 30 pollini vicino agli alveari'],
    en: ['Sweet harvest', 'Gather 30 pollen near the beehives'],
  },
  {
    id: 'happyHome',
    stars: 1,
    it: ['Casa dolce casa', 'Rendi felice una casa'],
    en: ['Home sweet home', 'Make a house happy'],
  },
  {
    id: 'happyTen',
    stars: 3,
    it: ['Tutti contenti', 'Tieni felici 10 case insieme'],
    en: ['Everyone’s content', 'Keep 10 houses happy at once'],
  },
  {
    id: 'district',
    stars: 2,
    it: ['Un nome sulla mappa', 'Fai nascere un quartiere'],
    en: ['A name on the map', 'Found a district'],
  },
  {
    id: 'districtTop',
    stars: 4,
    it: ['Il cuore del paese', 'Porta un quartiere al livello 5'],
    en: ['Heart of the town', 'Bring a district to level 5'],
  },
  {
    id: 'gardener',
    stars: 2,
    it: ['Giardiniere', 'Togli 20 rovi'],
    en: ['Gardener', 'Dig up 20 brambles'],
  },
  {
    id: 'wonderFirst',
    stars: 2,
    it: ['Meraviglia', 'Scopri una meraviglia'],
    en: ['Wonder', 'Discover a wonder'],
  },
  {
    id: 'wonderAll',
    stars: 6,
    it: ['Le cinque meraviglie', 'Scopri tutte le meraviglie'],
    en: ['The five wonders', 'Discover every wonder'],
  },
  {
    id: 'herbHalf',
    stars: 2,
    it: ['Botanico', 'Riempi metà dell’erbario'],
    en: ['Botanist', 'Fill half the herbarium'],
  },
  {
    id: 'herbAll',
    stars: 6,
    it: ['L’erbario completo', 'Riempi ogni pagina dell’erbario'],
    en: ['The complete herbarium', 'Fill every page of the herbarium'],
  },
  {
    id: 'firstTrade',
    stars: 1,
    it: ['Buon affare', 'Fai uno scambio con una barca'],
    en: ['A good deal', 'Trade with a boat'],
  },
  {
    id: 'merchant',
    stars: 3,
    it: ['Mercante del molo', 'Fai 10 scambi con le barche'],
    en: ['Harbour merchant', 'Make 10 trades with boats'],
  },
  {
    id: 'farIsles',
    stars: 4,
    it: ['Isole lontane', 'Scopri le tre isole speciali'],
    en: ['Faraway isles', 'Discover the three special islands'],
  },
  {
    id: 'lavaFlower',
    stars: 2,
    it: ['Fiore di lava', 'Fai fiorire una brace'],
    en: ['Lava flower', 'Bring an ember to bloom'],
  },
  {
    id: 'glowNight',
    stars: 2,
    it: ['Notte di lucciole', 'Fai crescere tre lucciolaie'],
    en: ['Night of fireflies', 'Grow three glowblooms'],
  },
  {
    id: 'stormHeld',
    stars: 2,
    it: ['Argine', 'Supera una mareggiata senza danni'],
    en: ['Sea wall', 'Weather a storm surge unharmed'],
  },
  {
    id: 'droughtPassed',
    stars: 2,
    it: ['Acqua per tutti', 'Supera una siccità senza piante appassite'],
    en: ['Water for all', 'Get through a drought with no wilted plants'],
  },
  {
    id: 'festival',
    stars: 2,
    it: ['Luci d’inverno', 'Accendi la festa d’inverno'],
    en: ['Winter lights', 'Light up the winter festival'],
  },
  {
    id: 'level10',
    stars: 0,
    it: ['Arcipelago', 'Raggiungi il livello 10'],
    en: ['Archipelago', 'Reach level 10'],
  },
];
