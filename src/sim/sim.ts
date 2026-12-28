import { hash2, seedFromString } from '../core/rng';
import { hash2 as hashXY } from '../core/rng';
import { BIOMES, SPECIAL_AT, SPECIAL_BIOMES, type Biome } from '../world/biomes';
import { isWater } from '../world/island';
import {
  biomeFor,
  CHUNK,
  chunkKey,
  chunkRange,
  chunkXY,
  frontier,
  HOME,
  inWorld,
  revealChunk,
  type World,
} from '../world/world';
import { revealThreshold, VITALITY } from './data/progress';
import { Director, type DirectorState, type Happening, type Wish } from './events/director';
import { Village, type Quest, type VillageState } from './village/village';
import { HAPPY_POLLEN, Neighbourhood, type DistrictName, type HoodState } from './neighbourhood';
import { Seasons, DROUGHT_THIRST, type SeasonalKind, type SeasonsState } from './seasons';
import { challengeMet, type ChallengeGoal } from './challenge';
import { planExpedition } from './expedition';
import { Journey, type JourneyState, type Stage } from './journey';
import { Harbor, type HarborState, type Offer, type Visit } from './harbor';
import { CRYSTAL_BOOST, Wonders, type Wonder, type WondersState } from './wonders';
import {
  FORM_NAMES,
  POLLEN_EVERY,
  POLLEN_GAP,
  POLLEN_GAP_RANGE,
  MATURE_REFUND,
  POLLEN_LIFETIME,
  POLLEN_SHARE,
  RARE_POLLEN,
  STACKS,
  type FormId,
  type StackRule,
} from './data/combos';
import { clockAt, DAY_SECONDS, SEASON_GROWTH, type Clock } from './clock';
import { Shops, type ShopId, type ShopsState } from './shops';
import { Projects, type ProjectId, type ProjectsState } from './projects';
import { Paths, type PathsState } from './paths';
import { Animals, type AnimalsState, type Species } from './animals';
import { Folk, type FolkId, type FolkState } from './folk';
import type { Bag, Good } from './items';
import {
  BASE_SEEDS,
  GROWTH_PACE,
  MAX_STAGE,
  SEEDS,
  STARTING_POUCH,
  type SeedKind,
} from './data/seeds';

export interface Plant {
  kind: SeedKind;
  gx: number;
  gy: number;
  stage: number;
  /** Progress toward the next stage, in [0, 1). */
  progress: number;
  /** Small integer that varies the look of each plant. */
  variant: number;
  /** Self-sown generation (0 = planted by the player). */
  gen: number;
  /** Special shape from neighbours or stacking. */
  form?: FormId;
  /** What it was planted on top of, if anything. */
  base?: SeedKind;
  /** Tick at which the next pollen bubble may appear. */
  pollenTick?: number;
  /** Seconds spent too dry; past a limit the plant wilts until watered. */
  dry?: number;
  /** Too dry to grow: it recovers as soon as it gets water. Never dies. */
  wilted?: boolean;
  /** A winter sprout with no warmth nearby: it waits for spring or a lamp. */
  frozen?: boolean;
  /** Hit by the sea in a storm: rests until the storm is over. */
  battered?: boolean;
  /** Tick it reached full size (old trees become monumental with time). */
  matureAt?: number;
  /** A monumental, ancient plant. */
  ancient?: boolean;
}

export interface Stats {
  planted: number;
  pollen: number;
  wishes: number;
  matured: number;
  watered: number;
  /** Pollen gathered near a beehive. */
  honey: number;
  /** Brambles dug up. */
  brambles: number;
  /** Trades made with boats. */
  trades: number;
  /** Seasonal events passed with full marks. */
  stormsHeld: number;
  droughtsPassed: number;
  festivals: number;
}

export interface Pollen {
  kind: SeedKind;
  born: number;
}

export type LinkType = 'wall' | 'canal';
/** A connection drawn between two neighbouring tiles. */
export interface Link {
  type: LinkType;
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export type SimEvent =
  | { type: 'planted'; gx: number; gy: number; kind: SeedKind }
  | { type: 'stacked'; gx: number; gy: number; kind: SeedKind; form: FormId }
  /** Dug up with the shovel: `gone` is a copy of what was removed (whole plant or top floor). */
  | {
      type: 'dug';
      gx: number;
      gy: number;
      kind: SeedKind;
      refund: number;
      gone: Plant;
      whole: boolean;
    }
  | { type: 'grew'; gx: number; gy: number; kind: SeedKind; stage: number }
  | { type: 'transformed'; gx: number; gy: number; kind: SeedKind; form: FormId | undefined }
  | { type: 'sown'; gx: number; gy: number; kind: SeedKind }
  | { type: 'reward'; gx: number; gy: number; kind: SeedKind; amount: number }
  | { type: 'pollen'; gx: number; gy: number; kind: SeedKind }
  | { type: 'collected'; gx: number; gy: number; kind: SeedKind; amount: number; auto?: boolean }
  | { type: 'pollenLost'; gx: number; gy: number; kind: SeedKind }
  | { type: 'discovered'; kind: SeedKind }
  | { type: 'unlocked'; kind: SeedKind }
  | { type: 'shopOpened'; gx: number; gy: number; shop: ShopId }
  | { type: 'produced'; gx: number; gy: number; good: Good }
  | { type: 'projectStarted'; id: ProjectId; gx: number; gy: number }
  | {
      type: 'projectPhase';
      id: ProjectId;
      gx: number;
      gy: number;
      phase: number;
      finished: boolean;
    }
  | { type: 'pathLaid'; gx: number; gy: number }
  | { type: 'pathLifted'; gx: number; gy: number }
  | { type: 'animalArrived'; species: Species; gx: number; gy: number }
  | { type: 'animalGift'; species: Species; gx: number; gy: number; kind: SeedKind; amount: number }
  | { type: 'folkArrived'; id: FolkId; gx: number; gy: number }
  | {
      type: 'folkChapter';
      id: FolkId;
      chapter: number;
      gx: number;
      gy: number;
      gift: Bag;
      stars: number;
    }
  | { type: 'ancient'; gx: number; gy: number; kind: SeedKind }
  | { type: 'happening'; ev: Happening }
  | { type: 'wish'; wish: Wish }
  | { type: 'wishGranted'; wish: Wish; text: string }
  | { type: 'chain'; text: string }
  | { type: 'wilted'; gx: number; gy: number; kind: SeedKind }
  | { type: 'questNew'; quest: Quest }
  | { type: 'questDone'; quest: Quest }
  | { type: 'questExpired'; quest: Quest }
  | { type: 'levelUp'; level: number; gift: Partial<Record<SeedKind, number>> }
  | { type: 'achievement'; id: string }
  | { type: 'revived'; gx: number; gy: number; kind: SeedKind }
  | {
      type: 'revealed';
      cx: number;
      cy: number;
      biome: Biome;
      /** Chunks whose tiles changed (the new one and the one the shallows reach). */
      changed: number[];
      gift: Partial<Record<SeedKind, number>>;
    }
  | { type: 'watered'; gx: number; gy: number }
  | { type: 'happy'; gx: number; gy: number }
  | { type: 'district'; id: number; name: DistrictName; level: number; first: boolean }
  | { type: 'bramble'; gx: number; gy: number; first: boolean }
  | { type: 'wonder'; wonder: Wonder; first: boolean }
  | {
      type: 'wonderGift';
      wonder: Wonder;
      gift: Partial<Record<SeedKind, number>>;
      stars: number;
    }
  | { type: 'herb'; id: string }
  | { type: 'boatArrived'; visit: Visit }
  | { type: 'boatLeaving'; visit: Visit }
  | { type: 'traded'; visit: Visit; offer: Offer }
  | {
      type: 'seasonal';
      kind: SeasonalKind;
      phase: 'warn' | 'start' | 'end';
      stars: number;
      ok: boolean;
    }
  | { type: 'challengeDone'; left: number }
  | { type: 'expeditionReady' }
  | { type: 'stageDone'; index: number; stage: Stage };

export type PlantResult = 'ok' | 'stack' | 'occupied' | 'water' | 'soil' | 'empty' | 'notReady';

/** A land that appeared, in order, so loading rebuilds the same world. */
export interface Reveal {
  key: number;
  biome: Biome;
  parent: number;
}

export interface SimSave {
  v: 3;
  seedCode: string;
  tick: number;
  plants: Plant[];
  pouch: Record<SeedKind, number>;
  /** Only tiles with noticeable watering: [index, amount]. */
  wet: [number, number][];
  pollen: [number, Pollen][];
  discovered: SeedKind[];
  reveals: Reveal[];
  /** Events, diary and wishes (absent in early v3 saves). */
  director?: DirectorState;
  /** Wall-clock time of the save, for growth while away. */
  savedAt?: number;
  /** Quests, level and achievements, and running totals (absent in older saves). */
  village?: VillageState;
  hood?: HoodState;
  wonders?: WondersState;
  harbor?: HarborState;
  seasons?: SeasonsState;
  journey?: JourneyState;
  shops?: ShopsState;
  projects?: ProjectsState;
  paths?: PathsState;
  animals?: AnimalsState;
  folk?: FolkState;
  stats?: Stats;
}

interface SimSaveV2 {
  v: 2;
  seedCode: string;
  tick: number;
  plants: Plant[];
  pouch: Partial<Record<SeedKind, number>>;
  wet: number[];
  pollen: [number, Pollen][];
  discovered: SeedKind[];
}

interface SimSaveV1 {
  v: 1;
  seedCode: string;
  tick: number;
  plants: Plant[];
  pouch: Partial<Record<SeedKind, number>>;
  wet: number[];
}

const TICKS_PER_SECOND = 20;
const RAIN_WETNESS = 0.3; // moisture a full rain adds to every tile
const SNOW_WETNESS = 0.08;
const MOISTURE_EASE = 3; // seconds to settle toward the target moisture
const WET_HALF_LIFE = 40; // seconds for watering to fade
const SPREAD_EVERY = 18; // seconds between spread attempts of a mature moss
const MAX_BRIDGE_REACH = 3; // water tiles a bridge may look across for a bank
const WILT_AFTER = 75; // seconds too dry before wilting
const WILT_MARGIN = 0.3; // how far below its liking moisture must fall to count as too dry
const WARM_RADIUS = 2; // tiles a lamp, greenhouse or chimney keeps frost away
/** Seeds whose young plants fear the frost (stone and glass do not mind). */
const FROST_TENDER = new Set<SeedKind>([
  'wood',
  'moss',
  'water',
  'mill',
  'bell',
  'lighthouse',
  'flowers',
  'wheat',
  'vine',
  'pumpkin',
  'reed',
  'mushroom',
]);
/** Plants that grow monumental with age, and after how many days at full size. */
export const ANCIENT_KINDS = new Set<SeedKind>(['tree', 'pine', 'vine']);
export const ANCIENT_DAYS = 24;

/** Forms made by planting on top without restarting growth: they never come undone by themselves. */
const STACKED_FORMS = new Set<FormId>(STACKS.filter((r) => !r.restart).map((r) => r.form));
/** Flower beds nearby make pollen come this much sooner. */
const FLOWER_POLLEN = 0.6;
/** Brambles: from which village level, chance per second to sprout, seconds to creep, slowdown. */
const BRAMBLE_LEVEL = 3;
const BRAMBLE_CHANCE = 1 / 150;
const BRAMBLE_CREEP = 120;
const BRAMBLE_SLOW = 0.6;
/** The daily challenge grows twice as fast, so a round fits a coffee break. */
const CHALLENGE_SPEED = 2;
/** Seconds a bubble waits for a tap before flying to the pouch on its own. */
const AUTO_COLLECT = 4;
/** Beehives double the pollen gathered within this many tiles. */
const HIVE_RADIUS = 2;
const MAX_CAUSEWAY = 60; // how far a bridge may follow shallows toward a distant shore
/** Old saves used a single 44×44 island: it now sits in the home chunk. */
const OLD_SIZE = 44;

const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Readable name of a plant in its current shape and stage. */
export function plantName(p: Plant): string {
  if (p.form) {
    const n = FORM_NAMES[p.form];
    if (typeof n !== 'string') return n[p.stage]!;
    if (p.stage === MAX_STAGE) return n;
  }
  return SEEDS[p.kind].stages[p.stage]!;
}

/**
 * Deterministic simulation: same island + same actions at the same ticks
 * → same world. Randomness is a pure hash of (tick, salt, seed), so it
 * survives saving and loading without carrying RNG state around.
 */
export class Sim {
  readonly size: number;
  readonly seed: number;
  tick = 0;
  /** Live moisture per tile, in [0, 1]. */
  readonly moisture: Float32Array;
  /** Moisture coming from the terrain itself (distance to the sea). */
  readonly base: Float32Array;
  /** Extra moisture from the watering can, fading over time. */
  readonly wet: Float32Array;
  readonly plants = new Map<number, Plant>();
  readonly pollen = new Map<number, Pollen>();
  /** No new bubble anywhere before this tick (the island's pollen pace). */
  nextBubble = 0;
  /** Mature plants that make pollen, counted once a second. */
  matureCount = 0;
  discovered = new Set<SeedKind>(BASE_SEEDS);
  pouch: Record<SeedKind, number> = { ...STARTING_POUCH };
  events: SimEvent[] = [];
  private salt = 0;
  private dirty = true;
  private linkCache: Link[] = [];
  /** Time, season and weather for the current tick. */
  clock: Clock;

  /** Lands that appeared, in order. */
  reveals: Reveal[] = [];
  /** Events, wishes and the diary. */
  director: Director;
  /** Quests, stars, level and achievements. */
  village: Village;
  /** Running totals, for quests and achievements. */
  stats: Stats = {
    planted: 0,
    pollen: 0,
    wishes: 0,
    matured: 0,
    watered: 0,
    honey: 0,
    brambles: 0,
    trades: 0,
    stormsHeld: 0,
    droughtsPassed: 0,
    festivals: 0,
  };
  /** Boats and trades at the pier. */
  harbor: Harbor;
  /** Drought, storm surge and winter festival. */
  seasons: Seasons;
  /** The path of stages. */
  journey: Journey;
  shops: Shops;
  projects: Projects;
  paths: Paths;
  animals: Animals;
  folk: Folk;
  /** Set for the daily challenge: a small island with counted seeds and one goal. */
  challenge: ChallengeGoal | null = null;
  challengeDone = false;
  /** Pollen goes to the pouch by itself (a setting; tapping still works). */
  autoCollect = true;
  /** Houses, their wishes and districts. */
  hood: Neighbourhood;
  /** Wonders and the herbarium. */
  wonders: Wonders;
  /** Persistent scratch buffer for moisture sources (no per-tick allocation). */
  private source: Float32Array;

  constructor(readonly island: World) {
    this.size = island.size;
    this.seed = seedFromString(island.seedCode);
    const n = this.size * this.size;
    this.moisture = new Float32Array(n);
    this.base = new Float32Array(n);
    this.wet = new Float32Array(n);
    this.source = new Float32Array(n);
    for (const key of island.revealed.keys()) this.computeBaseMoisture(key);
    this.moisture.set(this.base);
    this.clock = clockAt(0, this.seed);
    this.director = new Director(this);
    this.village = new Village(this);
    this.hood = new Neighbourhood(this);
    this.wonders = new Wonders(this);
    this.harbor = new Harbor(this);
    this.seasons = new Seasons(this);
    this.journey = new Journey(this);
    this.shops = new Shops(this);
    this.projects = new Projects(this);
    this.paths = new Paths(this);
    this.animals = new Animals(this);
    this.folk = new Folk(this);
  }

  idx(gx: number, gy: number) {
    return gy * this.size + gx;
  }

  inside(gx: number, gy: number) {
    return gx >= 0 && gy >= 0 && gx < this.size && gy < this.size;
  }

  plantAt(gx: number, gy: number) {
    return this.inside(gx, gy) ? this.plants.get(this.idx(gx, gy)) : undefined;
  }

  tileKind(gx: number, gy: number) {
    return this.inside(gx, gy) ? this.island.tiles[this.idx(gx, gy)]!.kind : 'deep';
  }

  private isLand(gx: number, gy: number) {
    return !isWater(this.tileKind(gx, gy));
  }

  /** Deterministic randomness for helpers (harbor, village). */
  random() {
    return this.rand();
  }

  isWaterTile(gx: number, gy: number) {
    return this.inside(gx, gy) && isWater(this.island.tiles[this.idx(gx, gy)]!.kind);
  }

  private rand() {
    return hash2(this.tick, this.salt++, this.seed);
  }

  /** Breadth-first distance from the sea within one chunk: the coast is damp, the heights are dry. */
  private computeBaseMoisture(key: number) {
    const [cx, cy] = chunkXY(key);
    const { x0, y0, x1, y1 } = chunkRange(cx, cy);
    const dist = new Int32Array(CHUNK * CHUNK).fill(-1);
    const local = (x: number, y: number) => (y - y0) * CHUNK + (x - x0);
    const queue: [number, number][] = [];
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++)
        if (isWater(this.tileKind(x, y))) {
          dist[local(x, y)] = 0;
          queue.push([x, y]);
        }
    for (let q = 0; q < queue.length; q++) {
      const [x, y] = queue[q]!;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < x0 || ny < y0 || nx >= x1 || ny >= y1) continue;
        const j = local(nx, ny);
        if (dist[j]! >= 0) continue;
        dist[j] = dist[local(x, y)]! + 1;
        queue.push([nx, ny]);
      }
    }
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = this.idx(x, y);
        const t = this.island.tiles[i]!;
        if (isWater(t.kind)) this.base[i] = 1;
        else {
          const d = Math.max(0, dist[local(x, y)]!);
          this.base[i] = Math.max(0.08, Math.min(0.72, 0.78 - d * 0.09 - t.level * 0.03));
        }
        this.moisture[i] = Math.max(this.moisture[i]!, this.base[i]!);
      }
  }

  /**
   * Axis along which a shallow-water tile can carry a bridge: there must be
   * land on both sides within a few tiles of water. Returns null otherwise.
   */
  bridgeAxis(gx: number, gy: number): 'u' | 'v' | null {
    if (this.tileKind(gx, gy) !== 'water') return null;
    const reach = (dx: number, dy: number) => {
      for (let k = 1; k <= MAX_BRIDGE_REACH; k++) {
        const kind = this.tileKind(gx + dx * k, gy + dy * k);
        if (!isWater(kind)) return k;
        if (kind === 'deep') return 0;
      }
      return 0;
    };
    const u = reach(1, 0) && reach(-1, 0) ? reach(1, 0) + reach(-1, 0) : 99;
    const v = reach(0, 1) && reach(0, -1) ? reach(0, 1) + reach(0, -1) : 99;
    if (u !== 99 || v !== 99) return u <= v ? 'u' : 'v';
    // Long crossings: start next to a shore or a bridge, and follow shallows to land.
    const anchored = (dx: number, dy: number) => {
      const kind = this.tileKind(gx + dx, gy + dy);
      const p = this.plantAt(gx + dx, gy + dy);
      return !isWater(kind) || p?.form === 'bridge';
    };
    const shallowsTo = (dx: number, dy: number) => {
      for (let k = 1; k <= MAX_CAUSEWAY; k++) {
        const kind = this.tileKind(gx + dx * k, gy + dy * k);
        if (kind === 'deep') return false;
        if (!isWater(kind)) return true;
      }
      return false;
    };
    for (const [axis, dx, dy] of [
      ['u', 1, 0],
      ['v', 0, 1],
    ] as const)
      if ((anchored(dx, dy) && shallowsTo(-dx, -dy)) || (anchored(-dx, -dy) && shallowsTo(dx, dy)))
        return axis;
    // Corners of an L-shaped ribbon: a bridge on one side and shallows turning away on the other.
    for (const [axis, dx, dy] of [
      ['u', 1, 0],
      ['v', 0, 1],
    ] as const) {
      const other = axis === 'u' ? ([0, 1] as const) : ([1, 0] as const);
      const bridgeHere = anchored(dx, dy) || anchored(-dx, -dy);
      const turns = shallowsTo(other[0], other[1]) || shallowsTo(-other[0], -other[1]);
      if (bridgeHere && turns) return axis;
    }
    return null;
  }

  /** Direction (toward water) a house on the shore would build its pier. */
  pierDir(gx: number, gy: number): [number, number] | null {
    if (!this.isLand(gx, gy)) return null;
    // Prefer directions facing the viewer so the deck is visible.
    for (const [dx, dy] of DIRS)
      if (this.tileKind(gx + dx, gy + dy) !== 'deep' && isWater(this.tileKind(gx + dx, gy + dy)))
        return [dx, dy];
    for (const [dx, dy] of DIRS) if (isWater(this.tileKind(gx + dx, gy + dy))) return [dx, dy];
    return null;
  }

  stackRule(p: Plant, top: SeedKind): StackRule | undefined {
    if (p.base) return undefined; // one floor of stacking is enough
    return STACKS.find((r) => r.base === p.kind && r.top === top && !(p.form && r.restart));
  }

  canPlant(gx: number, gy: number, kind: SeedKind): PlantResult {
    if (!this.inside(gx, gy)) return 'water';
    if (this.paths?.has(gx, gy) || this.projects?.siteAt(gx, gy)) return 'occupied';
    const existing = this.plantAt(gx, gy);
    if (existing) {
      const rule = this.stackRule(existing, kind);
      if (!rule || (rule.form === 'greenroof' && existing.form)) return 'occupied';
      if (existing.stage < MAX_STAGE) return 'notReady';
      if (this.pouch[kind] <= 0) return 'empty';
      return 'stack';
    }
    const tile = this.island.tiles[this.idx(gx, gy)]!;
    if (isWater(tile.kind)) {
      if (kind !== 'wood' || !this.bridgeAxis(gx, gy)) return 'water';
    } else if (!SEEDS[kind].soil.includes(tile.kind)) return 'soil';
    if (this.pouch[kind] <= 0) return 'empty';
    return 'ok';
  }

  plant(gx: number, gy: number, kind: SeedKind): PlantResult {
    const r = this.canPlant(gx, gy, kind);
    if (r === 'stack') {
      const p = this.plantAt(gx, gy)!;
      const rule = this.stackRule(p, kind)!;
      this.pouch[kind]--;
      if (rule.restart) {
        p.base = p.kind;
        p.kind = rule.becomes;
        p.stage = 1;
        p.progress = 0;
      }
      p.form = rule.form;
      p.pollenTick = undefined;
      this.pollen.delete(this.idx(gx, gy));
      this.dirty = true;
      this.events.push({ type: 'stacked', gx, gy, kind: p.kind, form: rule.form });
      this.stats.planted++;
      return 'ok';
    }
    if (r !== 'ok') return r;
    this.pouch[kind]--;
    this.addPlant(gx, gy, kind, 0);
    if (isWater(this.tileKind(gx, gy))) this.plantAt(gx, gy)!.form = 'bridge';
    this.events.push({ type: 'planted', gx, gy, kind });
    this.stats.planted++;
    return 'ok';
  }

  /**
   * Dig up what grows on a tile. A stacked top comes off first and the base
   * stays as it was. The seed goes back to the pouch only if the plant had
   * not matured yet (a mature plant already paid its seed back), so digging
   * never makes seeds out of nothing. Self-sown plants give nothing.
   */
  dig(gx: number, gy: number): { refund: number; kind: SeedKind } | null {
    if (!this.inside(gx, gy)) return null;
    const k = this.idx(gx, gy);
    const p = this.plants.get(k);
    if (!p) return null;
    const gone = structuredClone(p);
    let refund: number;
    let kind: SeedKind = p.kind;
    let whole = true;
    if (p.form === 'greenroof') {
      // Moss on a roof never grows on its own: always give it back.
      kind = 'moss';
      refund = 1;
      p.form = undefined;
      whole = false;
    } else if (p.form && STACKED_FORMS.has(p.form)) {
      // A top that did not restart growth comes off and leaves the base as it was.
      const rule = STACKS.find((r) => r.form === p.form)!;
      kind = rule.top;
      refund = 0;
      p.kind = rule.base;
      p.form = undefined;
      whole = false;
    } else if (p.base) {
      const rule = STACKS.find((r) => r.base === p.base && r.form === p.form);
      kind = rule?.top ?? p.kind;
      refund = p.stage < MAX_STAGE && !SEEDS[kind].rare ? 1 : 0;
      p.kind = p.base;
      p.base = undefined;
      p.form = undefined;
      p.stage = MAX_STAGE;
      p.progress = 0;
      p.wilted = p.frozen = false;
      p.dry = 0;
      whole = false;
    } else if (p.kind === 'bramble') {
      // Brambles can hide berries, and berries hide a seed.
      this.stats.brambles++;
      refund = p.stage >= 2 && this.rand() < 0.6 ? 1 : 0;
      kind = BASE_SEEDS[Math.floor(this.rand() * BASE_SEEDS.length)]!;
      this.plants.delete(k);
    } else {
      refund = p.gen === 0 && p.stage < MAX_STAGE ? 1 : 0;
      this.plants.delete(k);
    }
    p.pollenTick = undefined;
    this.pollen.delete(k);
    this.pouch[kind] += refund;
    this.dirty = true;
    this.events.push({ type: 'dug', gx, gy, kind, refund, gone, whole });
    return { refund, kind };
  }

  private addPlant(gx: number, gy: number, kind: SeedKind, gen: number) {
    const variant = Math.floor(hash2(gx, gy, this.seed ^ 0x5bd1e995) * 4);
    this.plants.set(this.idx(gx, gy), { kind, gx, gy, stage: 0, progress: 0, variant, gen });
    this.dirty = true;
  }

  water(gx: number, gy: number) {
    if (!this.inside(gx, gy)) return;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!this.inside(gx + dx, gy + dy)) continue;
        const i = this.idx(gx + dx, gy + dy);
        const add = dx === 0 && dy === 0 ? 0.5 : dx === 0 || dy === 0 ? 0.3 : 0.18;
        this.wet[i] = Math.min(0.8, this.wet[i]! + add);
      }
    this.events.push({ type: 'watered', gx, gy });
    this.stats.watered++;
  }

  /** Collect the pollen bubble floating over a tile. */
  collect(gx: number, gy: number, auto = false): SeedKind | null {
    const i = this.idx(gx, gy);
    const pol = this.pollen.get(i);
    if (!pol) return null;
    this.pollen.delete(i);
    const src = this.plantAt(gx, gy);
    const amount =
      (this.nearHive(gx, gy) || (pol.kind === 'wheat' && this.nearMill(gx, gy)) ? 2 : 1) *
      (src?.ancient ? 2 : 1);
    this.pouch[pol.kind] += amount;
    this.stats.pollen += amount;
    if (amount > 1) this.stats.honey++;
    this.events.push({ type: 'collected', gx, gy, kind: pol.kind, amount, auto });
    if (!this.discovered.has(pol.kind)) {
      this.discovered.add(pol.kind);
      this.events.push({ type: 'discovered', kind: pol.kind });
    }
    return pol.kind;
  }

  /** True when a windmill turns within reach: it grinds wheat pollen into double seeds. */
  nearMill(gx: number, gy: number) {
    for (let dy = -HIVE_RADIUS; dy <= HIVE_RADIUS; dy++)
      for (let dx = -HIVE_RADIUS; dx <= HIVE_RADIUS; dx++) {
        const n = this.plantAt(gx + dx, gy + dy);
        if (n && n.kind === 'mill' && n.stage === MAX_STAGE) return true;
      }
    return false;
  }

  /** True when a grown beehive buzzes within reach of a tile. */
  nearHive(gx: number, gy: number) {
    for (let dy = -HIVE_RADIUS; dy <= HIVE_RADIUS; dy++)
      for (let dx = -HIVE_RADIUS; dx <= HIVE_RADIUS; dx++) {
        const n = this.plantAt(gx + dx, gy + dy);
        if (n && n.kind === 'hive' && n.stage >= 2) return true;
      }
    return false;
  }

  /** Growth speed multiplier from moisture: thirsty plants slow down but never stop. */
  growthFactor(p: Plant) {
    if (p.wilted || p.frozen || p.battered) return 0;
    const def = SEEDS[p.kind];
    let f = SEASON_GROWTH[this.clock.season] * (this.challenge ? CHALLENGE_SPEED : 1);
    if (this.wonders?.boosted.has(this.idx(p.gx, p.gy))) f *= CRYSTAL_BOOST;
    if (!def.wild && this.neighbours(p).some((n) => n.kind === 'bramble' && n.stage >= 2))
      f *= BRAMBLE_SLOW;
    if (def.dayGrower) f *= 0.2 + 0.8 * this.clock.daylight;
    if (def.thirst <= 0 || p.form === 'bridge') return f;
    const m = this.moisture[this.idx(p.gx, p.gy)]!;
    return f * (0.22 + 0.78 * smoothstep(def.thirst - 0.35, def.thirst + 0.05, m));
  }

  /** Thirst alone, without season or daylight (for the inspect card). */
  thirstFactor(p: Plant) {
    const def = SEEDS[p.kind];
    if (def.thirst <= 0 || p.form === 'bridge') return 1;
    const m = this.moisture[this.idx(p.gx, p.gy)]!;
    return 0.22 + 0.78 * smoothstep(def.thirst - 0.35, def.thirst + 0.05, m);
  }

  step(dt: number) {
    // Normally one tick per step; bigger steps (fast-forward) move the clock further.
    const prevTick = this.tick;
    this.tick += Math.max(1, Math.round(dt * TICKS_PER_SECOND));
    this.salt = 0;
    this.clock = clockAt(this.tick, this.seed);
    // Seasonal events set the sky: a storm brings rain, a drought clears it.
    if (this.seasons?.isOn('storm'))
      this.clock = { ...this.clock, weather: { kind: 'rain', intensity: 1 } };
    else if (this.seasons?.isOn('drought'))
      this.clock = { ...this.clock, weather: { kind: 'clear', intensity: 1 } };
    this.updateMoisture(dt);

    // Iterate in index order so the result never depends on insertion order.
    const keys = [...this.plants.keys()].sort((a, b) => a - b);
    for (const k of keys) {
      const p = this.plants.get(k)!;
      if (p.stage < MAX_STAGE) {
        p.progress += (dt / (SEEDS[p.kind].stageTime * GROWTH_PACE)) * this.growthFactor(p);
        if (p.progress >= 1) {
          p.progress = 0;
          p.stage++;
          this.dirty = true;
          this.events.push({ type: 'grew', gx: p.gx, gy: p.gy, kind: p.kind, stage: p.stage });
          if (p.stage === MAX_STAGE) {
            p.matureAt = this.tick;
            if (p.gen === 0) this.stats.matured++;
            const reward = SEEDS[p.kind].reward;
            // Half the time the seed gives itself back: planting is a choice, not free.
            const amount = p.gen === 0 && this.rand() < MATURE_REFUND ? reward : 0;
            if (amount > 0) {
              this.pouch[p.kind] += amount;
              this.events.push({ type: 'reward', gx: p.gx, gy: p.gy, kind: p.kind, amount });
            }
          }
        }
      } else {
        if (SEEDS[p.kind].spreads && p.gen < 2) this.trySpread(p, dt);
        this.tickPollen(p, k);
      }
    }
    this.expirePollen();
    if (this.dirty) this.refreshForms();
    if (Math.floor(prevTick / TICKS_PER_SECOND) !== Math.floor(this.tick / TICKS_PER_SECOND)) {
      this.updateHardship();
      let mature = 0;
      for (const p of this.plants.values())
        if (p.stage === MAX_STAGE && p.gen === 0 && !SEEDS[p.kind].wild) mature++;
      this.matureCount = mature;
      this.wonders.update();
      this.paths.update();
      this.hood.update();
      this.updateAncient();
      this.director.update();
      if (this.challenge) this.checkChallenge();
      else {
        this.updateBrambles();
        this.harbor.update();
        this.seasons.update();
        this.checkReveal();
        this.shops.update();
        this.animals.update();
        this.folk.update();
        this.village.update();
        this.journey.update();
      }
    }
  }

  /** Old trees, firs and vines become monumental after many seasons. */
  private updateAncient() {
    for (const p of this.plants.values()) {
      if (p.ancient || p.form || p.stage !== MAX_STAGE || !ANCIENT_KINDS.has(p.kind)) continue;
      if (p.matureAt === undefined) p.matureAt = this.tick;
      if (this.tick - p.matureAt < ANCIENT_DAYS * DAY_SECONDS * TICKS_PER_SECOND) continue;
      p.ancient = true;
      this.events.push({ type: 'ancient', gx: p.gx, gy: p.gy, kind: p.kind });
    }
  }

  /** Tiles kept warm in winter by lamps, greenhouses, chimneys and lighthouses. */
  warmTiles() {
    const warm = new Set<number>();
    for (const p of this.plants.values()) {
      const source =
        (p.kind === 'glass' && p.stage >= 2) ||
        (p.kind === 'wood' && p.form !== 'bridge' && p.stage === MAX_STAGE) ||
        (p.kind === 'lighthouse' && p.stage === MAX_STAGE) ||
        (p.kind === 'ember' && p.stage >= 2);
      if (!source) continue;
      for (let dy = -WARM_RADIUS; dy <= WARM_RADIUS; dy++)
        for (let dx = -WARM_RADIUS; dx <= WARM_RADIUS; dx++)
          if (this.inside(p.gx + dx, p.gy + dy)) warm.add(this.idx(p.gx + dx, p.gy + dy));
    }
    return warm;
  }

  /** The warm volcano never freezes. */
  private onVolcano(p: Plant) {
    return (
      this.island.revealed.get(chunkKey(Math.floor(p.gx / CHUNK), Math.floor(p.gy / CHUNK))) ===
      'volcano'
    );
  }

  /** Once a second: dryness and frost. Gentle: plants pause, never die. */
  private updateHardship() {
    const winter = this.clock.season === 'winter';
    const warm = winter ? this.warmTiles() : null;
    const keys = [...this.plants.keys()].sort((a, b) => a - b);
    for (const k of keys) {
      const p = this.plants.get(k)!;
      const def = SEEDS[p.kind];
      const thirsty = def.thirst > 0 && p.form !== 'bridge';
      if (thirsty) {
        const drought = this.seasons.isOn('drought') ? DROUGHT_THIRST : 0;
        const tooDry = this.moisture[k]! < def.thirst - WILT_MARGIN + drought;
        p.dry = tooDry ? (p.dry ?? 0) + 1 : Math.max(0, (p.dry ?? 0) - 4);
        const was = !!p.wilted;
        p.wilted = was ? p.dry > 40 : p.dry >= WILT_AFTER;
        if (p.wilted && !was)
          this.events.push({ type: 'wilted', gx: p.gx, gy: p.gy, kind: p.kind });
        if (!p.wilted && was)
          this.events.push({ type: 'revived', gx: p.gx, gy: p.gy, kind: p.kind });
      }
      p.frozen =
        !!warm &&
        !this.onVolcano(p) &&
        p.stage < 2 &&
        FROST_TENDER.has(p.kind) &&
        p.form !== 'bridge' &&
        !warm.has(k);
    }
  }

  private trySpread(p: Plant, dt: number) {
    if (this.rand() > dt / SPREAD_EVERY) return;
    const [dx, dy] = DIRS[Math.floor(this.rand() * 4)]!;
    const gx = p.gx + dx;
    const gy = p.gy + dy;
    if (!this.inside(gx, gy)) return;
    const i = this.idx(gx, gy);
    const tile = this.island.tiles[i]!;
    if (this.plants.has(i) || !SEEDS[p.kind].soil.includes(tile.kind)) return;
    if (this.moisture[i]! < 0.35) return;
    this.addPlant(gx, gy, p.kind, p.gen + 1);
    this.events.push({ type: 'sown', gx, gy, kind: p.kind });
  }

  // ---------- Daily challenge ----------

  private checkChallenge() {
    if (this.challengeDone || !this.challenge) return;
    if (!challengeMet(this, this.challenge)) return;
    this.challengeDone = true;
    const left = Object.values(this.pouch).reduce((a, b) => a + b, 0);
    this.events.push({ type: 'challengeDone', left });
  }

  // ---------- Brambles ----------

  private brambleCount() {
    let n = 0;
    for (const p of this.plants.values()) if (p.kind === 'bramble') n++;
    return n;
  }

  /**
   * From village level 3, brambles sometimes sprout near the garden and,
   * once grown, creep onto free tiles. They slow neighbours and bother houses
   * until dug up. Never more than a handful, so it stays a chore, not a war.
   */
  private updateBrambles() {
    if (this.village.level < BRAMBLE_LEVEL) return;
    const count = this.brambleCount();
    const planted = this.plants.size - count;
    const cap = Math.max(2, Math.floor(planted / 18));
    const keys = [...this.plants.keys()].sort((a, b) => a - b);
    if (count < cap && this.rand() < BRAMBLE_CHANCE && planted > 8) {
      const host = this.plants.get(keys[Math.floor(this.rand() * keys.length)]!)!;
      for (let tries = 0; tries < 8; tries++) {
        const gx = host.gx + Math.floor(this.rand() * 7) - 3;
        const gy = host.gy + Math.floor(this.rand() * 7) - 3;
        if (this.sproutWild(gx, gy, 0)) {
          this.events.push({
            type: 'bramble',
            gx,
            gy,
            first: this.stats.brambles === 0 && count === 0,
          });
          break;
        }
      }
    }
    if (count >= cap * 2) return;
    for (const k of keys) {
      const p = this.plants.get(k)!;
      if (p.kind !== 'bramble' || p.stage < MAX_STAGE || p.gen >= 4) continue;
      if (this.rand() > 1 / BRAMBLE_CREEP) continue;
      const [dx, dy] = DIRS[Math.floor(this.rand() * 4)]!;
      if (this.sproutWild(p.gx + dx, p.gy + dy, p.gen + 1)) break;
    }
  }

  private sproutWild(gx: number, gy: number, gen: number) {
    if (!this.inside(gx, gy)) return false;
    const i = this.idx(gx, gy);
    const tile = this.island.tiles[i]!;
    if (this.plants.has(i) || !SEEDS.bramble.soil.includes(tile.kind)) return false;
    if (!this.island.revealed.has(chunkKey(Math.floor(gx / CHUNK), Math.floor(gy / CHUNK))))
      return false;
    this.addPlant(gx, gy, 'bramble', gen);
    this.events.push({ type: 'sown', gx, gy, kind: 'bramble' });
    return true;
  }

  // ---------- Pollen ----------

  private nextPollenTick(p?: Plant) {
    const [a, b] = POLLEN_EVERY;
    const near =
      p &&
      p.kind !== 'flowers' &&
      this.neighbours(p).some((n) => n.kind === 'flowers' && n.stage >= 2);
    const happy = p && this.hood?.houses.get(this.idx(p.gx, p.gy))?.happy;
    const k = (near ? FLOWER_POLLEN : 1) * (happy ? HAPPY_POLLEN : 1);
    return this.tick + Math.round((a + (b - a) * this.rand()) * k * TICKS_PER_SECOND);
  }

  private tickPollen(p: Plant, k: number) {
    if (p.gen > 0 || p.wilted || p.battered || SEEDS[p.kind].wild) return; // self-sown moss stays quiet, or meadows would flood the pouch
    if (p.pollenTick === undefined) {
      // First bubble comes a bit sooner, so maturing feels rewarding.
      p.pollenTick = this.tick + Math.round((8 + this.rand() * 22) * TICKS_PER_SECOND);
      return;
    }
    if (this.pollen.has(k) || this.tick < p.pollenTick) return;
    // The island as a whole makes pollen at a slow, steady pace.
    if (this.tick < this.nextBubble) {
      p.pollenTick = this.nextBubble + Math.round(this.rand() * 4 * TICKS_PER_SECOND);
      return;
    }
    // Keep the sky calm: only a few bubbles at a time, the others wait their turn.
    if (this.pollen.size >= Math.max(2, Math.min(8, Math.floor(this.plants.size * POLLEN_SHARE)))) {
      p.pollenTick = this.tick + Math.round((5 + this.rand() * 10) * TICKS_PER_SECOND);
      return;
    }
    const kind = this.pollenKind(p);
    this.pollen.set(k, { kind, born: this.tick });
    p.pollenTick = this.nextPollenTick(p);
    const [lo, hi] = POLLEN_GAP_RANGE;
    const gap = Math.min(hi, Math.max(lo, POLLEN_GAP / Math.sqrt(Math.max(1, this.matureCount))));
    this.nextBubble = this.tick + Math.round(gap * TICKS_PER_SECOND);
    this.events.push({ type: 'pollen', gx: p.gx, gy: p.gy, kind });
  }

  private neighbours(p: Plant) {
    const out: Plant[] = [];
    for (const [dx, dy] of DIRS) {
      const n = this.plantAt(p.gx + dx, p.gy + dy);
      if (n) out.push(n);
    }
    return out;
  }

  /** What a pollen bubble carries: rare seeds from special combinations, sometimes a neighbour's kind. */
  private pollenKind(p: Plant): SeedKind {
    const r = this.rand();
    // Glowblooms carry far-travelled pollen: sometimes a rare seed.
    if (p.kind === 'lumen' && r < 0.35)
      return (['bell', 'mill', 'lighthouse'] as const)[Math.floor(this.rand() * 3)]!;
    if (p.ancient && r < 0.1)
      return (['lighthouse', 'bell', 'mill', 'lumen'] as const)[Math.floor(this.rand() * 4)]!;
    if (p.form === 'grotto' && r < RARE_POLLEN.grottoToRare)
      return (['lighthouse', 'bell', 'ember', 'lumen', 'mistbell'] as const)[
        Math.floor(this.rand() * 5)
      ]!;
    if (
      p.form === 'beacon' &&
      this.clock.daylight < 0.4 &&
      this.discovered.has('observatory') &&
      r < RARE_POLLEN.beaconToObservatory
    )
      return 'observatory';
    if (p.form === 'arch' && r < RARE_POLLEN.archToBell) return 'bell';
    if (p.form === 'beacon' && r < RARE_POLLEN.beaconToLighthouse) return 'lighthouse';
    if (
      p.kind === 'wood' &&
      p.form !== 'bridge' &&
      r < RARE_POLLEN.houseByGardenToMill &&
      this.neighbours(p).some((n) => n.kind === 'moss' && n.stage >= 2)
    )
      return 'mill';
    const others = this.neighbours(p).filter(
      (n) => n.kind !== p.kind && n.stage >= 2 && !SEEDS[n.kind].wild,
    );
    if (others.length && this.rand() < RARE_POLLEN.crossPollination)
      return others[Math.floor(this.rand() * others.length)]!.kind;
    return p.kind;
  }

  private expirePollen() {
    const limit = POLLEN_LIFETIME * TICKS_PER_SECOND;
    for (const [k, pol] of [...this.pollen.entries()].sort((a, b) => a[0] - b[0])) {
      // Bubbles nobody taps drift into the pouch by themselves after a few seconds.
      if (
        this.autoCollect &&
        this.plants.has(k) &&
        this.tick - pol.born >= AUTO_COLLECT * TICKS_PER_SECOND
      ) {
        this.collect(k % this.size, (k / this.size) | 0, true);
        continue;
      }
      if (this.tick - pol.born < limit && this.plants.has(k)) continue;
      this.pollen.delete(k);
      this.events.push({
        type: 'pollenLost',
        gx: k % this.size,
        gy: (k / this.size) | 0,
        kind: pol.kind,
      });
    }
  }

  // ---------- Neighbour forms and links ----------

  /** Forms that depend on neighbours: arches, piers, flowery greenhouses. */
  private refreshForms() {
    this.dirty = false;
    const keys = [...this.plants.keys()].sort((a, b) => a - b);
    for (const k of keys) {
      const p = this.plants.get(k)!;
      // Stacked shapes stay as they are: only neighbour-made forms change here.
      if (p.base || p.form === 'bridge' || (p.form && STACKED_FORMS.has(p.form))) continue;
      let form: FormId | undefined;
      if (p.stage === MAX_STAGE) {
        if (p.kind === 'stone') {
          const s = (dx: number, dy: number) => {
            const n = this.plantAt(p.gx + dx, p.gy + dy);
            return !!n && n.kind === 'stone' && n.stage >= 2 && !n.base;
          };
          const alongU = s(1, 0) && s(-1, 0) && !s(0, 1) && !s(0, -1);
          const alongV = s(0, 1) && s(0, -1) && !s(1, 0) && !s(-1, 0);
          if (alongU || alongV) form = 'arch';
        } else if (p.kind === 'wood' && this.pierDir(p.gx, p.gy)) form = 'pier';
        else if (
          p.kind === 'glass' &&
          this.neighbours(p).some((n) => n.kind === 'moss' && n.stage >= 2)
        )
          form = 'flowery';
        else if (
          p.kind === 'flowers' &&
          this.neighbours(p).some((n) => n.kind === 'water' && n.stage >= 2)
        )
          form = 'park';
      }
      if (form !== p.form) {
        p.form = form;
        this.events.push({ type: 'transformed', gx: p.gx, gy: p.gy, kind: p.kind, form });
      }
    }
    this.linkCache = this.computeLinks();
  }

  /** Walls between neighbouring stones, canals between waters (and out to the sea). */
  private computeLinks(): Link[] {
    const links: Link[] = [];
    const keys = [...this.plants.keys()].sort((a, b) => a - b);
    const level = (x: number, y: number) => this.island.tiles[this.idx(x, y)]!.level;
    for (const k of keys) {
      const p = this.plants.get(k)!;
      // Only look forward (+u, +v) so each pair is linked once.
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ] as const) {
        const n = this.plantAt(p.gx + dx, p.gy + dy);
        if (!n || level(p.gx, p.gy) !== level(n.gx, n.gy)) continue;
        const isStone = (q: Plant) => q.kind === 'stone' && !q.base && q.stage >= 2;
        if (isStone(p) && isStone(n))
          links.push({ type: 'wall', ax: p.gx, ay: p.gy, bx: n.gx, by: n.gy });
        const isWet = (q: Plant) => q.kind === 'water' && q.stage >= 1;
        if (isWet(p) && isWet(n))
          links.push({ type: 'canal', ax: p.gx, ay: p.gy, bx: n.gx, by: n.gy });
      }
      // A grown water plant by the shore opens a little canal to the sea.
      if (p.kind === 'water' && p.stage >= 2) {
        for (const [dx, dy] of DIRS) {
          const kind = this.tileKind(p.gx + dx, p.gy + dy);
          if (kind === 'water') {
            links.push({ type: 'canal', ax: p.gx, ay: p.gy, bx: p.gx + dx, by: p.gy + dy });
            break;
          }
        }
      }
    }
    return links;
  }

  links() {
    if (this.dirty) this.refreshForms();
    return this.linkCache;
  }

  /** Whether any wall or canal touches the plant on this tile. */
  linkedDirs(gx: number, gy: number, type: LinkType): [number, number][] {
    const out: [number, number][] = [];
    for (const l of this.links()) {
      if (l.type !== type) continue;
      if (l.ax === gx && l.ay === gy) out.push([l.bx - gx, l.by - gy]);
      else if (l.bx === gx && l.by === gy) out.push([l.ax - gx, l.ay - gy]);
    }
    return out;
  }

  // ---------- Moisture ----------

  private updateMoisture(dt: number, fadeWater = true) {
    const decay = fadeWater ? Math.pow(0.5, dt / WET_HALF_LIFE) : 1;
    const ease = 1 - Math.exp(-dt / MOISTURE_EASE);
    const source = this.source;
    const ranges = [...this.island.revealed.keys()].map((k) => chunkRange(...chunkXY(k)));
    for (const r of ranges)
      for (let y = r.y0; y < r.y1; y++) source.fill(0, y * this.size + r.x0, y * this.size + r.x1);
    for (const p of this.plants.values()) {
      const w = SEEDS[p.kind].wetness;
      if (!w) continue;
      const amount =
        w[p.stage]! + (w[Math.min(MAX_STAGE, p.stage + 1)]! - w[p.stage]!) * p.progress;
      const r = 1 + p.stage;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const x = p.gx + dx;
          const y = p.gy + dy;
          if (!this.inside(x, y)) continue;
          const d = Math.hypot(dx, dy);
          if (d > r + 0.01) continue;
          const i = this.idx(x, y);
          source[i] = Math.max(source[i]!, amount * (1 - d / (r + 1)));
        }
    }
    const w = this.clock.weather;
    const sky =
      w.kind === 'rain'
        ? RAIN_WETNESS * w.intensity
        : w.kind === 'snow'
          ? SNOW_WETNESS * w.intensity
          : 0;
    const wet = this.wet;
    const base = this.base;
    const moist = this.moisture;
    for (const r of ranges)
      for (let y = r.y0; y < r.y1; y++)
        for (let i = y * this.size + r.x0, end = y * this.size + r.x1; i < end; i++) {
          wet[i] = wet[i]! * decay;
          const target = Math.min(1, base[i]! + source[i]! + wet[i]! + sky);
          moist[i] = moist[i]! + (target - moist[i]!) * ease;
        }
  }

  // ---------- Vitality and new lands ----------

  /** How alive the village is: grown plants, combinations and rare plants all count. */
  vitality() {
    let v = 0;
    for (const p of this.plants.values()) {
      if (SEEDS[p.kind].wild) continue;
      v += VITALITY.stage[p.stage]!;
      if (p.form && p.stage >= 2) v += VITALITY.form;
      if (SEEDS[p.kind].rare && p.stage === MAX_STAGE) v += VITALITY.rare;
    }
    return v;
  }

  /** Vitality needed for the next land, and how far along we are (0..1). */
  nextThreshold() {
    return revealThreshold(this.reveals.length);
  }

  progress() {
    const prev = this.reveals.length === 0 ? 0 : revealThreshold(this.reveals.length - 1);
    const next = this.nextThreshold();
    // Progress counts from the previous threshold, so the bar starts empty after each reveal.
    return Math.max(0, Math.min(1, (this.vitality() - prev * 0.5) / (next - prev * 0.5)));
  }

  /** The next land to appear: fixed by the seed, so the fog over it can thin as you get close. */
  nextLand(): { cx: number; cy: number; parent: [number, number] } | null {
    const options = frontier(this.island);
    if (!options.length) return null;
    // Prefer lands next to the most lively island, then let the seed decide.
    const life = new Map<number, number>();
    for (const p of this.plants.values()) {
      const k = chunkKey(Math.floor(p.gx / CHUNK), Math.floor(p.gy / CHUNK));
      life.set(k, (life.get(k) ?? 0) + VITALITY.stage[p.stage]!);
    }
    let best: { cx: number; cy: number; parent: [number, number] } | null = null;
    let bestScore = -Infinity;
    for (const [cx, cy] of options) {
      let parent: [number, number] | null = null;
      let parentLife = -1;
      for (const [dx, dy] of DIRS) {
        const px = cx + dx;
        const py = cy + dy;
        if (!inWorld(px, py) || !this.island.revealed.has(chunkKey(px, py))) continue;
        const l = life.get(chunkKey(px, py)) ?? 0;
        if (l > parentLife) {
          parentLife = l;
          parent = [px, py];
        }
      }
      if (!parent) continue;
      const score = Math.floor(parentLife / 4) + hashXY(cx, cy, this.seed ^ 0xbeef) * 0.99;
      if (score > bestScore) {
        bestScore = score;
        best = { cx, cy, parent };
      }
    }
    return best;
  }

  /** Tell the player once when an expedition becomes possible. */
  private checkReveal() {
    const ready = planExpedition(this).ready;
    if (ready && !this.expeditionReady) this.events.push({ type: 'expeditionReady' });
    this.expeditionReady = ready;
  }

  /** True if the fog still hides another land. */
  nextLandAvailable() {
    return !!this.nextLand();
  }

  /**
   * Set sail: spend the supplies and reveal the next land. Only when every
   * requirement of the plan is met (see expedition.ts).
   */
  explore() {
    const plan = planExpedition(this);
    if (!plan.ready) return false;
    for (const [k, n] of Object.entries(plan.supplies)) this.pouch[k as SeedKind] -= n!;
    this.revealNext();
    this.expeditionReady = false;
    return true;
  }

  private revealNext() {
    const land = this.nextLand();
    if (!land) return;
    const parentBiome = this.island.revealed.get(chunkKey(...land.parent)) ?? 'home';
    const slot = SPECIAL_AT.indexOf(this.reveals.length);
    const biome =
      slot >= 0
        ? SPECIAL_BIOMES[(slot + (this.seed % SPECIAL_BIOMES.length)) % SPECIAL_BIOMES.length]!
        : biomeFor(this.island, land.cx, land.cy, parentBiome);
    this.applyReveal(
      { key: chunkKey(land.cx, land.cy), biome, parent: chunkKey(...land.parent) },
      true,
    );
  }

  /** Whether the last check found an expedition ready (for the HUD chip). */
  expeditionReady = false;

  private applyReveal(r: Reveal, gifts: boolean) {
    const [cx, cy] = chunkXY(r.key);
    const changed = revealChunk(this.island, cx, cy, r.biome, chunkXY(r.parent));
    for (const k of changed) this.computeBaseMoisture(k);
    this.reveals.push(r);
    const gift = BIOMES[r.biome].gift;
    if (gifts) {
      for (const [k, n] of Object.entries(gift) as [SeedKind, number][]) {
        this.pouch[k] += n;
        if (!this.discovered.has(k)) {
          this.discovered.add(k);
          this.events.push({ type: 'discovered', kind: k });
        }
      }
      this.events.push({ type: 'revealed', cx, cy, biome: r.biome, changed, gift });
    }
  }

  /**
   * Growth while the player was away, in coarse half-second steps.
   * Events produced meanwhile stay in the queue for the summary.
   */
  fastForward(seconds: number) {
    const steps = Math.floor(seconds / 0.5);
    for (let i = 0; i < steps; i++) this.step(0.5);
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  // ---------- Saving ----------

  save(): SimSave {
    const wet: [number, number][] = [];
    this.wet.forEach((w, i) => {
      if (w > 0.005) wet.push([i, Math.round(w * 1000) / 1000]);
    });
    return {
      v: 3,
      seedCode: this.island.seedCode,
      tick: this.tick,
      plants: [...this.plants.values()].map((p) => ({ ...p })),
      pouch: { ...this.pouch },
      wet,
      pollen: [...this.pollen.entries()].map(([k, p]) => [k, { ...p }]),
      discovered: [...this.discovered],
      reveals: this.reveals.map((r) => ({ ...r })),
      director: this.director.save(),
      village: this.village.save(),
      hood: this.hood.save(),
      wonders: this.wonders.save(),
      harbor: this.harbor.save(),
      seasons: this.seasons.save(),
      journey: this.journey.save(),
      shops: this.shops.save(),
      projects: this.projects.save(),
      paths: this.paths.save(),
      animals: this.animals.save(),
      folk: this.folk.save(),
      stats: { ...this.stats },
      savedAt: Date.now(),
    };
  }

  /**
   * Load any save version. v1/v2 saves come from the single-island era:
   * their coordinates move into the home chunk.
   */
  load(raw: SimSave | SimSaveV2 | SimSaveV1) {
    if (raw.seedCode !== this.island.seedCode) return false;
    if (raw.v !== 1 && raw.v !== 2 && raw.v !== 3) return false;
    const old = raw.v !== 3;
    const off = old ? HOME * CHUNK : 0;
    const moveIdx = (i: number) =>
      old ? this.idx((i % OLD_SIZE) + off, Math.floor(i / OLD_SIZE) + off) : i;

    this.tick = raw.tick;
    this.clock = clockAt(this.tick, this.seed);
    if (raw.v === 3)
      for (const r of raw.reveals) if (!this.island.revealed.has(r.key)) this.applyReveal(r, false);
    this.plants.clear();
    for (const p of raw.plants) {
      const q = { ...p, gx: p.gx + off, gy: p.gy + off };
      this.plants.set(this.idx(q.gx, q.gy), q);
    }
    this.pouch = { ...STARTING_POUCH, ...raw.pouch };
    this.wet.fill(0);
    if (raw.v === 3) for (const [i, w] of raw.wet) this.wet[i] = w;
    else raw.wet.forEach((w, i) => (this.wet[moveIdx(i)] = w));
    this.pollen.clear();
    this.discovered = new Set(BASE_SEEDS);
    if (raw.v !== 1) {
      for (const [k, p] of raw.pollen) this.pollen.set(moveIdx(k), { ...p });
      for (const k of raw.discovered) this.discovered.add(k);
    }
    // Anything already in the pouch or in the ground has obviously been found.
    for (const [k, n] of Object.entries(this.pouch)) if (n > 0) this.discovered.add(k as SeedKind);
    for (const p of this.plants.values()) if (!SEEDS[p.kind].wild) this.discovered.add(p.kind);
    if (raw.v === 3 && raw.director) this.director.load(raw.director);
    if (raw.v === 3 && raw.village) this.village.load(raw.village);
    if (raw.v === 3) this.hood.load(raw.hood);
    this.wonders.load(raw.v === 3 ? raw.wonders : undefined);
    if (raw.v === 3) this.harbor.load(raw.harbor);
    if (raw.v === 3) this.seasons.load(raw.seasons);
    if (raw.v === 3 && raw.stats) this.stats = { ...this.stats, ...raw.stats };
    const v3 = raw.v === 3 ? raw : null;
    this.shops.load(v3?.shops);
    this.projects.load(v3?.projects);
    this.paths.load(v3?.paths);
    this.animals.load(v3?.animals);
    this.folk.load(v3?.folk);
    // Grown plants from before ages were kept start ageing now.
    for (const p of this.plants.values())
      if (p.stage === MAX_STAGE && p.matureAt === undefined) p.matureAt = this.tick;
    this.dirty = true;
    this.refreshForms();
    if (!(raw.v === 3 && this.journey.load(raw.journey))) {
      this.hood.update();
      this.journey.skipDone();
    }
    this.events = [];
    // Let moisture settle instantly to the loaded state.
    for (let k = 0; k < 40; k++) this.updateMoisture(0.25, false);
    return true;
  }
}
