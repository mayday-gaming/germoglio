import { hash2, seedFromString } from '../core/rng';
import { isWater, type Island } from '../world/island';
import { MAX_STAGE, SEEDS, STARTING_POUCH, type SeedKind } from './data/seeds';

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
}

export type SimEvent =
  | { type: 'planted'; gx: number; gy: number; kind: SeedKind }
  | { type: 'grew'; gx: number; gy: number; kind: SeedKind; stage: number }
  | { type: 'sown'; gx: number; gy: number; kind: SeedKind }
  | { type: 'reward'; gx: number; gy: number; kind: SeedKind; amount: number }
  | { type: 'watered'; gx: number; gy: number };

export type PlantResult = 'ok' | 'occupied' | 'water' | 'soil' | 'empty';

export interface SimSave {
  v: 1;
  seedCode: string;
  tick: number;
  plants: Plant[];
  pouch: Record<SeedKind, number>;
  wet: number[];
}

const MOISTURE_EASE = 3; // seconds to settle toward the target moisture
const WET_HALF_LIFE = 40; // seconds for watering to fade
const SPREAD_EVERY = 6; // seconds between spread attempts of a mature moss

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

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
  pouch: Record<SeedKind, number> = { ...STARTING_POUCH };
  events: SimEvent[] = [];
  private salt = 0;

  constructor(readonly island: Island) {
    this.size = island.size;
    this.seed = seedFromString(island.seedCode);
    const n = this.size * this.size;
    this.moisture = new Float32Array(n);
    this.base = new Float32Array(n);
    this.wet = new Float32Array(n);
    this.computeBaseMoisture();
    this.moisture.set(this.base);
  }

  idx(gx: number, gy: number) {
    return gy * this.size + gx;
  }

  inside(gx: number, gy: number) {
    return gx >= 0 && gy >= 0 && gx < this.size && gy < this.size;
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
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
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

  canPlant(gx: number, gy: number, kind: SeedKind): PlantResult {
    if (!this.inside(gx, gy)) return 'water';
    const tile = this.island.tiles[this.idx(gx, gy)]!;
    if (isWater(tile.kind)) return 'water';
    if (this.plants.has(this.idx(gx, gy))) return 'occupied';
    if (!SEEDS[kind].soil.includes(tile.kind)) return 'soil';
    if (this.pouch[kind] <= 0) return 'empty';
    return 'ok';
  }

  plant(gx: number, gy: number, kind: SeedKind): PlantResult {
    const r = this.canPlant(gx, gy, kind);
    if (r !== 'ok') return r;
    this.pouch[kind]--;
    this.addPlant(gx, gy, kind, 0);
    this.events.push({ type: 'planted', gx, gy, kind });
    return 'ok';
  }

  private addPlant(gx: number, gy: number, kind: SeedKind, gen: number) {
    const variant = Math.floor(hash2(gx, gy, this.seed ^ 0x5bd1e995) * 4);
    this.plants.set(this.idx(gx, gy), { kind, gx, gy, stage: 0, progress: 0, variant, gen });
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

  /** Growth speed multiplier from moisture: thirsty plants slow down but never stop. */
  growthFactor(p: Plant) {
    const def = SEEDS[p.kind];
    if (def.thirst <= 0) return 1;
    const m = this.moisture[this.idx(p.gx, p.gy)]!;
    return 0.22 + 0.78 * smoothstep(def.thirst - 0.35, def.thirst + 0.05, m);
  }

  step(dt: number) {
    this.tick++;
    this.salt = 0;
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
          this.events.push({ type: 'grew', gx: p.gx, gy: p.gy, kind: p.kind, stage: p.stage });
          if (p.stage === MAX_STAGE) {
            const amount = p.gen === 0 ? SEEDS[p.kind].reward : p.gen === 1 ? 1 : 0;
            if (amount > 0) {
              this.pouch[p.kind] += amount;
              this.events.push({ type: 'reward', gx: p.gx, gy: p.gy, kind: p.kind, amount });
            }
          }
        }
      } else if (SEEDS[p.kind].spreads && p.gen < 2) {
        this.trySpread(p, dt);
      }
    }
  }

  private trySpread(p: Plant, dt: number) {
    if (this.rand() > dt / SPREAD_EVERY) return;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const;
    const [dx, dy] = dirs[Math.floor(this.rand() * 4)]!;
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
    for (let i = 0; i < n * n; i++) {
      this.wet[i] = this.wet[i]! * decay;
      const target = Math.min(1, this.base[i]! + source[i]! + this.wet[i]!);
      this.moisture[i] = this.moisture[i]! + (target - this.moisture[i]!) * ease;
    }
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  save(): SimSave {
    return {
      v: 1,
      seedCode: this.island.seedCode,
      tick: this.tick,
      plants: [...this.plants.values()].map((p) => ({ ...p })),
      pouch: { ...this.pouch },
      wet: Array.from(this.wet, (w) => Math.round(w * 1000) / 1000),
    };
  }

  load(s: SimSave) {
    if (s.v !== 1 || s.seedCode !== this.island.seedCode) return false;
    this.tick = s.tick;
    this.plants.clear();
    for (const p of s.plants) this.plants.set(this.idx(p.gx, p.gy), { ...p });
    this.pouch = { ...STARTING_POUCH, ...s.pouch };
    s.wet.forEach((w, i) => (this.wet[i] = w));
    // Let moisture settle instantly to the loaded state.
    for (let k = 0; k < 40; k++) this.updateMoisture(0.25, false);
    return true;
  }
}
