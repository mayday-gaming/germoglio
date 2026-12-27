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
  | 'park';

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
};

/** Seconds between pollen bubbles of a mature plant, and how long a bubble waits. */
export const POLLEN_EVERY: [number, number] = [40, 75];
/** At most this share of mature plants shows a bubble at the same time (never fewer than 3). */
export const POLLEN_SHARE = 1 / 3;
export const POLLEN_LIFETIME = 75;
