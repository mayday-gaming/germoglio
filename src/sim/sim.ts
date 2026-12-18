import { hash2, seedFromString } from '../core/rng';
import { isWater, type Island } from '../world/island';
import {
  FORM_NAMES,
  POLLEN_EVERY,
  POLLEN_LIFETIME,
  POLLEN_SHARE,
  RARE_POLLEN,
  STACKS,
  type FormId,
  type StackRule,
} from './data/combos';
import { clockAt, SEASON_GROWTH, type Clock } from './clock';
import { BASE_SEEDS, MAX_STAGE, SEEDS, STARTING_POUCH, type SeedKind } from './data/seeds';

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
  | { type: 'grew'; gx: number; gy: number; kind: SeedKind; stage: number }
  | { type: 'transformed'; gx: number; gy: number; kind: SeedKind; form: FormId | undefined }
  | { type: 'sown'; gx: number; gy: number; kind: SeedKind }
  | { type: 'reward'; gx: number; gy: number; kind: SeedKind; amount: number }
  | { type: 'pollen'; gx: number; gy: number; kind: SeedKind }
  | { type: 'collected'; gx: number; gy: number; kind: SeedKind }
  | { type: 'pollenLost'; gx: number; gy: number; kind: SeedKind }
  | { type: 'discovered'; kind: SeedKind }
  | { type: 'watered'; gx: number; gy: number };

export type PlantResult = 'ok' | 'stack' | 'occupied' | 'water' | 'soil' | 'empty' | 'notReady';

export interface SimSave {
  v: 2;
  seedCode: string;
  tick: number;
  plants: Plant[];
  pouch: Record<SeedKind, number>;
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
const SPREAD_EVERY = 6; // seconds between spread attempts of a mature moss
const MAX_BRIDGE_REACH = 3; // water tiles a bridge may look across for a bank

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
  discovered = new Set<SeedKind>(BASE_SEEDS);
  pouch: Record<SeedKind, number> = { ...STARTING_POUCH };
  events: SimEvent[] = [];
  private salt = 0;
  private dirty = true;
  private linkCache: Link[] = [];
  /** Time, season and weather for the current tick. */
  clock: Clock;

  constructor(readonly island: Island) {
    this.size = island.size;
    this.seed = seedFromString(island.seedCode);
    const n = this.size * this.size;
    this.moisture = new Float32Array(n);
    this.base = new Float32Array(n);
    this.wet = new Float32Array(n);
    this.computeBaseMoisture();
    this.moisture.set(this.base);
    this.clock = clockAt(0, this.seed);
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

  private tileKind(gx: number, gy: number) {
    return this.inside(gx, gy) ? this.island.tiles[this.idx(gx, gy)]!.kind : 'deep';
  }

  private isLand(gx: number, gy: number) {
    return !isWater(this.tileKind(gx, gy));
  }

  private rand() {
    return hash2(this.tick, this.salt++, this.seed);
  }

  /** Breadth-first distance from the sea: the coast is damp, the heights are dry. */
  private computeBaseMoisture() {
    const n = this.size;
    const dist = new Int32Array(n * n).fill(-1);
    const queue: number[] = [];
    this.island.tiles.forEach((t, i) => {
      if (isWater(t.kind)) {
        dist[i] = 0;
        queue.push(i);
      }
    });
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q]!;
      const x = i % n;
      const y = (i / n) | 0;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (!this.inside(nx, ny)) continue;
        const j = this.idx(nx, ny);
        if (dist[j]! >= 0) continue;
        dist[j] = dist[i]! + 1;
        queue.push(j);
      }
    }
    this.island.tiles.forEach((t, i) => {
      if (isWater(t.kind)) this.base[i] = 1;
      else {
        const d = dist[i]!;
        const height = t.level * 0.03;
        this.base[i] = Math.max(0.08, Math.min(0.72, 0.78 - d * 0.09 - height));
      }
    });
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
    if (u === 99 && v === 99) return null;
    return u <= v ? 'u' : 'v';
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
      return 'ok';
    }
    if (r !== 'ok') return r;
    this.pouch[kind]--;
    this.addPlant(gx, gy, kind, 0);
    if (isWater(this.tileKind(gx, gy))) this.plantAt(gx, gy)!.form = 'bridge';
    this.events.push({ type: 'planted', gx, gy, kind });
    return 'ok';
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
  }

  /** Collect the pollen bubble floating over a tile. */
  collect(gx: number, gy: number): SeedKind | null {
    const i = this.idx(gx, gy);
    const pol = this.pollen.get(i);
    if (!pol) return null;
    this.pollen.delete(i);
    this.pouch[pol.kind]++;
    this.events.push({ type: 'collected', gx, gy, kind: pol.kind });
    if (!this.discovered.has(pol.kind)) {
      this.discovered.add(pol.kind);
      this.events.push({ type: 'discovered', kind: pol.kind });
    }
    return pol.kind;
  }

  /** Growth speed multiplier from moisture: thirsty plants slow down but never stop. */
  growthFactor(p: Plant) {
    const def = SEEDS[p.kind];
    let f = SEASON_GROWTH[this.clock.season];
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
    this.tick++;
    this.salt = 0;
    this.clock = clockAt(this.tick, this.seed);
    this.updateMoisture(dt);

    // Iterate in index order so the result never depends on insertion order.
    const keys = [...this.plants.keys()].sort((a, b) => a - b);
    for (const k of keys) {
      const p = this.plants.get(k)!;
      if (p.stage < MAX_STAGE) {
        p.progress += (dt / SEEDS[p.kind].stageTime) * this.growthFactor(p);
        if (p.progress >= 1) {
          p.progress = 0;
          p.stage++;
          this.dirty = true;
          this.events.push({ type: 'grew', gx: p.gx, gy: p.gy, kind: p.kind, stage: p.stage });
          if (p.stage === MAX_STAGE) {
            const reward = SEEDS[p.kind].reward;
            const amount = p.gen === 0 ? reward : 0;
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

  // ---------- Pollen ----------

  private nextPollenTick() {
    const [a, b] = POLLEN_EVERY;
    return this.tick + Math.round((a + (b - a) * this.rand()) * TICKS_PER_SECOND);
  }

  private tickPollen(p: Plant, k: number) {
    if (p.gen > 0) return; // self-sown moss stays quiet, or meadows would flood the pouch
    if (p.pollenTick === undefined) {
      // First bubble comes a bit sooner, so maturing feels rewarding.
      p.pollenTick = this.tick + Math.round((8 + this.rand() * 22) * TICKS_PER_SECOND);
      return;
    }
    if (this.pollen.has(k) || this.tick < p.pollenTick) return;
    // Keep the sky calm: only a few bubbles at a time, the others wait their turn.
    if (this.pollen.size >= Math.max(3, Math.floor(this.plants.size * POLLEN_SHARE))) {
      p.pollenTick = this.tick + Math.round((5 + this.rand() * 10) * TICKS_PER_SECOND);
      return;
    }
    const kind = this.pollenKind(p);
    this.pollen.set(k, { kind, born: this.tick });
    p.pollenTick = this.nextPollenTick();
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
    if (p.form === 'arch' && r < RARE_POLLEN.archToBell) return 'bell';
    if (p.form === 'beacon' && r < RARE_POLLEN.beaconToLighthouse) return 'lighthouse';
    if (
      p.kind === 'wood' &&
      p.form !== 'bridge' &&
      r < RARE_POLLEN.houseByGardenToMill &&
      this.neighbours(p).some((n) => n.kind === 'moss' && n.stage >= 2)
    )
      return 'mill';
    const others = this.neighbours(p).filter((n) => n.kind !== p.kind && n.stage >= 2);
    if (others.length && this.rand() < RARE_POLLEN.crossPollination)
      return others[Math.floor(this.rand() * others.length)]!.kind;
    return p.kind;
  }

  private expirePollen() {
    const limit = POLLEN_LIFETIME * TICKS_PER_SECOND;
    for (const [k, pol] of [...this.pollen.entries()].sort((a, b) => a[0] - b[0])) {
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
      if (p.base || p.form === 'bridge' || p.form === 'greenroof') continue;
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
    const n = this.size;
    const decay = fadeWater ? Math.pow(0.5, dt / WET_HALF_LIFE) : 1;
    const ease = 1 - Math.exp(-dt / MOISTURE_EASE);
    const source = new Float32Array(n * n);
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
    for (let i = 0; i < n * n; i++) {
      this.wet[i] = this.wet[i]! * decay;
      const target = Math.min(1, this.base[i]! + source[i]! + this.wet[i]! + sky);
      this.moisture[i] = this.moisture[i]! + (target - this.moisture[i]!) * ease;
    }
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  // ---------- Saving ----------

  save(): SimSave {
    return {
      v: 2,
      seedCode: this.island.seedCode,
      tick: this.tick,
      plants: [...this.plants.values()].map((p) => ({ ...p })),
      pouch: { ...this.pouch },
      wet: Array.from(this.wet, (w) => Math.round(w * 1000) / 1000),
      pollen: [...this.pollen.entries()].map(([k, p]) => [k, { ...p }]),
      discovered: [...this.discovered],
    };
  }

  load(raw: SimSave | SimSaveV1) {
    if (raw.seedCode !== this.island.seedCode) return false;
    if (raw.v !== 1 && raw.v !== 2) return false;
    this.tick = raw.tick;
    this.clock = clockAt(this.tick, this.seed);
    this.plants.clear();
    for (const p of raw.plants) this.plants.set(this.idx(p.gx, p.gy), { ...p });
    this.pouch = { ...STARTING_POUCH, ...raw.pouch };
    raw.wet.forEach((w, i) => (this.wet[i] = w));
    this.pollen.clear();
    this.discovered = new Set(BASE_SEEDS);
    if (raw.v === 2) {
      for (const [k, p] of raw.pollen) this.pollen.set(k, { ...p });
      for (const k of raw.discovered) this.discovered.add(k);
    }
    // Anything already in the pouch or in the ground has obviously been found.
    for (const [k, n] of Object.entries(this.pouch)) if (n > 0) this.discovered.add(k as SeedKind);
    for (const p of this.plants.values()) this.discovered.add(p.kind);
    this.dirty = true;
    this.refreshForms();
    this.events = [];
    // Let moisture settle instantly to the loaded state.
    for (let k = 0; k < 40; k++) this.updateMoisture(0.25, false);
    return true;
  }
}
