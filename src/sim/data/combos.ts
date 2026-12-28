import type { SeedKind } from './seeds';

/**
 * Special forms a plant can take because of its neighbours or because
 * something was planted on top of it. Plain data: the simulation decides
 * when they apply, the renderer decides how they look.
 */
export type FormId =
  | 'arch'
  | 'bridge'
  | 'pier'
  | 'flowery'
  | 'greenroof'
  | 'stonehouse'
  | 'beacon'
  | 'treehouse'
  | 'park'
  | 'pergola'
  | 'grotto'
  | 'marsh'
  | 'chalet';

/** Names by stage (index 0..3). A single string names the mature form only. */
export const FORM_NAMES: Record<FormId, string | [string, string, string, string]> = {
  arch: 'Arco',
  bridge: ['Germoglio sull’acqua', 'Pali nell’acqua', 'Passerella', 'Ponte'],
  pier: 'Casa sul pontile',
  flowery: 'Serra fiorita',
  greenroof: 'Casa col tetto verde',
  stonehouse: [
    'Germoglio sulla pietra',
    'Capanno sulla pietra',
    'Casa con fondamenta',
    'Casa alta con fondamenta',
  ],
  beacon: ['Germoglio sulla torre', 'Torre col cristallo', 'Torre con lanterna', 'Torre-faro'],
  treehouse: [
    'Germoglio sull’albero',
    'Piattaforma sull’albero',
    'Capanna sull’albero',
    'Casa sull’albero',
  ],
  park: 'Parco',
  pergola: 'Casa col pergolato',
  grotto: 'Grotta marina',
  marsh: 'Stagno con le canne',
  chalet: ['Germoglio sotto l’abete', 'Legnaia', 'Baita', 'Baita fumante'],
};

/** Planting a seed on top of a mature plant. */
export interface StackRule {
  base: SeedKind;
  top: SeedKind;
  form: FormId;
  /** Kind of the plant after stacking. */
  becomes: SeedKind;
  /** Restart growth from the first stage (true) or keep the mature form (false). */
  restart: boolean;
}

export const STACKS: StackRule[] = [
  { base: 'stone', top: 'wood', form: 'stonehouse', becomes: 'wood', restart: true },
  { base: 'stone', top: 'glass', form: 'beacon', becomes: 'glass', restart: true },
  { base: 'wood', top: 'moss', form: 'greenroof', becomes: 'wood', restart: false },
  { base: 'tree', top: 'wood', form: 'treehouse', becomes: 'wood', restart: true },
  { base: 'wood', top: 'vine', form: 'pergola', becomes: 'wood', restart: false },
  { base: 'stone', top: 'shell', form: 'grotto', becomes: 'stone', restart: false },
  { base: 'water', top: 'reed', form: 'marsh', becomes: 'water', restart: false },
  { base: 'pine', top: 'wood', form: 'chalet', becomes: 'wood', restart: true },
];

/** Pollen rules for rare seeds. Probabilities are per pollen bubble. */
export const RARE_POLLEN = {
  /** A stone arch sometimes gives a bell seed. */
  archToBell: 0.4,
  /** A tower with a lantern on top sometimes gives a lighthouse seed. */
  beaconToLighthouse: 0.45,
  /** A mature house next to a garden sometimes gives a windmill seed. */
  houseByGardenToMill: 0.35,
  /** Otherwise, pollen may carry a neighbour's kind instead of its own. */
  crossPollination: 0.3,
  /** A sea grotto sometimes brings a rare seed washed ashore. */
  grottoToRare: 0.25,
  /** A tower-lantern on a clear night sometimes gives an observatory seed. */
  beaconToObservatory: 0.08,
};

/** Seconds between pollen bubbles of a mature plant, and how long a bubble waits. */
export const POLLEN_EVERY: [number, number] = [70, 130];
/**
 * The whole island makes pollen at a pace that grows slowly with its size:
 * seconds between two bubbles = POLLEN_GAP / sqrt(mature plants), clamped.
 * About 1.5 seeds a minute for a first garden, 4–5 for a big town.
 */
export const POLLEN_GAP = 100;
export const POLLEN_GAP_RANGE: [number, number] = [13, 50];
/** A planted seed gives itself back when it matures only this often. */
export const MATURE_REFUND = 0.3;
/** At most this share of mature plants shows a bubble at the same time (never fewer than 3). */
export const POLLEN_SHARE = 1 / 6;
export const POLLEN_LIFETIME = 75;
