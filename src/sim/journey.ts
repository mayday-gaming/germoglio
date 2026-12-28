import type { FormId } from './data/combos';
import { MAX_STAGE, SEEDS, type SeedKind } from './data/seeds';
import { isHouse } from './neighbourhood';
import type { Sim } from './sim';

/**
 * The Journey: a path of stages that gives the island a direction.
 * Each stage has two or three objectives; finishing it pays stars and
 * seeds and opens the next one. Progress counts what the island has,
 * so things done early are not lost.
 */

export type Objective =
  | {
      type: 'stat';
      stat: 'planted' | 'watered' | 'matured' | 'pollen' | 'brambles' | 'trades' | 'honey';
      count: number;
    }
  | { type: 'houses'; count: number }
  | { type: 'forms'; count: number }
  | { type: 'form'; form: FormId; count: number }
  | { type: 'seed'; seed: SeedKind; count: number }
  | { type: 'kinds'; count: number }
  | { type: 'herb'; count: number }
  | { type: 'districts'; count: number }
  | { type: 'districtLevel'; level: number }
  | { type: 'happy'; count: number }
  | { type: 'lands'; count: number }
  | { type: 'level'; level: number }
  | { type: 'wonders'; count: number }
  | { type: 'special'; count: number };

export interface Stage {
  id: string;
  /** Act of the journey (1..4): a chapter title in the guide. */
  act: number;
  objectives: Objective[];
  stars: number;
  /** A new seed that this stage brings into the pouch for the first time. */
  unlock?: SeedKind;
  gift: Partial<Record<SeedKind, number>>;
}

/**
 * Tuned for a long, slow journey: the first stages take minutes, the last
 * ones a few hours each, about forty hours in all. After the last stage the
 * island is yours to shape freely, with everything unlocked.
 */
export const STAGES: Stage[] = [
  // ---- Act 1: the clearing ----
  {
    id: 'seed',
    act: 1,
    objectives: [
      { type: 'stat', stat: 'planted', count: 6 },
      { type: 'stat', stat: 'watered', count: 3 },
      { type: 'stat', stat: 'matured', count: 4 },
    ],
    stars: 1,
    gift: { stone: 2, wood: 2 },
  },
  {
    id: 'harvest',
    act: 1,
    objectives: [
      { type: 'stat', stat: 'pollen', count: 15 },
      { type: 'houses', count: 3 },
    ],
    stars: 1,
    unlock: 'flowers',
    gift: { flowers: 3, water: 2 },
  },
  {
    id: 'bloom',
    act: 1,
    objectives: [
      { type: 'seed', seed: 'flowers', count: 3 },
      { type: 'forms', count: 1 },
      { type: 'stat', stat: 'matured', count: 20 },
    ],
    stars: 1,
    unlock: 'tree',
    gift: { tree: 3, moss: 2 },
  },
  {
    id: 'hamlet',
    act: 1,
    objectives: [
      { type: 'districts', count: 1 },
      { type: 'happy', count: 3 },
      { type: 'level', level: 3 },
    ],
    stars: 2,
    gift: { wood: 3, water: 2 },
  },
  {
    id: 'fog',
    act: 1,
    objectives: [
      { type: 'lands', count: 1 },
      { type: 'seed', seed: 'tree', count: 3 },
      { type: 'herb', count: 10 },
    ],
    stars: 2,
    unlock: 'wheat',
    gift: { wheat: 4, glass: 2 },
  },
  // ---- Act 2: the hamlet ----
  {
    id: 'fields',
    act: 2,
    objectives: [
      { type: 'seed', seed: 'wheat', count: 6 },
      { type: 'stat', stat: 'matured', count: 50 },
      { type: 'herb', count: 14 },
    ],
    stars: 2,
    unlock: 'hive',
    gift: { hive: 2, flowers: 2 },
  },
  {
    id: 'honey',
    act: 2,
    objectives: [
      { type: 'stat', stat: 'honey', count: 15 },
      { type: 'level', level: 3 },
    ],
    stars: 2,
    unlock: 'reed',
    gift: { reed: 4, water: 2 },
  },
  {
    id: 'pier',
    act: 2,
    objectives: [
      { type: 'form', form: 'pier', count: 1 },
      { type: 'form', form: 'marsh', count: 1 },
      { type: 'happy', count: 6 },
    ],
    stars: 2,
    gift: { wood: 4, stone: 3 },
  },
  {
    id: 'second',
    act: 2,
    objectives: [
      { type: 'lands', count: 2 },
      { type: 'districtLevel', level: 2 },
    ],
    stars: 2,
    unlock: 'vine',
    gift: { vine: 3, wood: 2 },
  },
  {
    id: 'pergola',
    act: 2,
    objectives: [
      { type: 'form', form: 'pergola', count: 2 },
      { type: 'kinds', count: 10 },
      { type: 'stat', stat: 'pollen', count: 150 },
    ],
    stars: 2,
    unlock: 'pumpkin',
    gift: { pumpkin: 3, moss: 3 },
  },
  {
    id: 'wonder',
    act: 2,
    objectives: [
      { type: 'wonders', count: 1 },
      { type: 'herb', count: 22 },
      { type: 'level', level: 4 },
    ],
    stars: 3,
    gift: { stone: 4, glass: 4 },
  },
  // ---- Act 3: the town ----
  {
    id: 'autumn',
    act: 3,
    objectives: [
      { type: 'seed', seed: 'pumpkin', count: 6 },
      { type: 'stat', stat: 'matured', count: 180 },
    ],
    stars: 2,
    unlock: 'mushroom',
    gift: { mushroom: 3, tree: 2 },
  },
  {
    id: 'special',
    act: 3,
    objectives: [
      { type: 'lands', count: 3 },
      { type: 'special', count: 1 },
      { type: 'seed', seed: 'mushroom', count: 4 },
    ],
    stars: 3,
    gift: { moss: 4, wood: 4 },
  },
  {
    id: 'town',
    act: 3,
    objectives: [
      { type: 'districtLevel', level: 3 },
      { type: 'happy', count: 12 },
      { type: 'level', level: 5 },
    ],
    stars: 3,
    unlock: 'shell',
    gift: { shell: 3, stone: 3 },
  },
  {
    id: 'seashore',
    act: 3,
    objectives: [
      { type: 'form', form: 'grotto', count: 1 },
      { type: 'stat', stat: 'trades', count: 3 },
      { type: 'lands', count: 4 },
    ],
    stars: 3,
    unlock: 'pine',
    gift: { pine: 3, wood: 3 },
  },
  {
    id: 'mountain',
    act: 3,
    objectives: [
      { type: 'form', form: 'chalet', count: 2 },
      { type: 'seed', seed: 'pine', count: 6 },
      { type: 'herb', count: 32 },
    ],
    stars: 3,
    gift: { glass: 4, water: 4 },
  },
  {
    id: 'lights',
    act: 3,
    objectives: [
      { type: 'wonders', count: 2 },
      { type: 'form', form: 'beacon', count: 2 },
      { type: 'level', level: 6 },
    ],
    stars: 3,
    unlock: 'observatory',
    gift: { observatory: 1, glass: 3 },
  },
  // ---- Act 4: the archipelago ----
  {
    id: 'stars',
    act: 4,
    objectives: [
      { type: 'seed', seed: 'observatory', count: 1 },
      { type: 'stat', stat: 'pollen', count: 500 },
      { type: 'happy', count: 20 },
    ],
    stars: 3,
    gift: { flowers: 4, pumpkin: 3 },
  },
  {
    id: 'archipelago',
    act: 4,
    objectives: [
      { type: 'lands', count: 5 },
      { type: 'districts', count: 4 },
      { type: 'kinds', count: 18 },
    ],
    stars: 4,
    gift: { stone: 5, wood: 5 },
  },
  {
    id: 'city',
    act: 4,
    objectives: [
      { type: 'districtLevel', level: 4 },
      { type: 'level', level: 7 },
      { type: 'stat', stat: 'matured', count: 500 },
    ],
    stars: 4,
    gift: { vine: 3, wheat: 4 },
  },
  {
    id: 'riddles',
    act: 4,
    objectives: [
      { type: 'wonders', count: 3 },
      { type: 'herb', count: 42 },
      { type: 'stat', stat: 'trades', count: 10 },
    ],
    stars: 4,
    gift: { shell: 3, mushroom: 3 },
  },
  {
    id: 'far',
    act: 4,
    objectives: [
      { type: 'lands', count: 7 },
      { type: 'happy', count: 32 },
    ],
    stars: 4,
    gift: { pine: 4, reed: 4 },
  },
  {
    id: 'wonders',
    act: 4,
    objectives: [
      { type: 'wonders', count: 5 },
      { type: 'districtLevel', level: 5 },
      { type: 'level', level: 9 },
    ],
    stars: 5,
    gift: { bell: 1, lighthouse: 1 },
  },
  {
    id: 'dream',
    act: 4,
    objectives: [
      { type: 'level', level: 10 },
      { type: 'herb', count: 45 },
      { type: 'lands', count: 9 },
    ],
    stars: 6,
    gift: { observatory: 2, mill: 2 },
  },
];

/** Index of the first stage that asks for a given number of lands: until then you cannot sail there. */
export function landStage(landIndex: number) {
  const i = STAGES.findIndex((st) =>
    st.objectives.some((o) => o.type === 'lands' && o.count >= landIndex + 1),
  );
  return i < 0 ? STAGES.length : i;
}

/** Seeds that some stage brings for the first time, with the stage index. */
export const UNLOCKS: { kind: SeedKind; stage: number }[] = STAGES.flatMap((st, i) =>
  st.unlock ? [{ kind: st.unlock, stage: i }] : [],
);

const SPECIAL_SEEDS: SeedKind[] = ['ember', 'lumen', 'mistbell'];

export function objectiveProgress(s: Sim, o: Objective): [number, number] {
  const plants = [...s.plants.values()];
  const clamp = (n: number, need: number): [number, number] => [Math.min(n, need), need];
  switch (o.type) {
    case 'stat':
      return clamp(s.stats[o.stat], o.count);
    case 'houses':
      return clamp(plants.filter(isHouse).length, o.count);
    case 'forms':
      return clamp(plants.filter((p) => p.form && p.stage >= 2).length, o.count);
    case 'seed':
      return clamp(
        plants.filter((p) => p.kind === o.seed && p.stage === MAX_STAGE).length,
        o.count,
      );
    case 'kinds':
      return clamp(
        new Set(
          plants.filter((p) => p.stage === MAX_STAGE && !SEEDS[p.kind].wild).map((p) => p.kind),
        ).size,
        o.count,
      );
    case 'form':
      return clamp(
        plants.filter(
          (p) =>
            p.form === o.form &&
            p.stage >= (o.form === 'beacon' || o.form === 'bridge' ? 2 : MAX_STAGE),
        ).length,
        o.count,
      );
    case 'herb':
      return clamp(s.wonders.herb.size, o.count);
    case 'districts':
      return clamp(s.hood.districts.length, o.count);
    case 'districtLevel':
      return clamp(s.hood.topDistrict(), o.level);
    case 'happy':
      return clamp(s.hood.happyCount(), o.count);
    case 'lands':
      return clamp(s.reveals.length, o.count);
    case 'level':
      return clamp(s.village.level, o.level);
    case 'wonders':
      return clamp(s.wonders.found.size, o.count);
    case 'special':
      return clamp(
        plants.filter((p) => SPECIAL_SEEDS.includes(p.kind) && p.stage === MAX_STAGE).length,
        o.count,
      );
  }
}

export interface JourneyState {
  stage: number;
  /** 2 since the 24-stage journey; older saves are re-checked from the start. */
  v?: number;
}

export class Journey {
  /** Index of the current stage; STAGES.length when the journey is over. */
  stage = 0;

  constructor(private sim: Sim) {}

  get current() {
    return STAGES[this.stage] ?? null;
  }

  get finished() {
    return this.stage >= STAGES.length;
  }

  progress() {
    const st = this.current;
    return st ? st.objectives.map((o) => objectiveProgress(this.sim, o)) : [];
  }

  /** Once a second: at most one stage completes per check, so each gets its moment. */
  update() {
    const st = this.current;
    if (!st) return;
    if (!this.progress().every(([a, b]) => a >= b)) return;
    const s = this.sim;
    s.village.stars += st.stars;
    if (st.unlock) s.events.push({ type: 'unlocked', kind: st.unlock });
    for (const [k, n] of Object.entries(st.gift)) {
      s.pouch[k as SeedKind] += n!;
      if (!s.discovered.has(k as SeedKind)) {
        s.discovered.add(k as SeedKind);
        s.events.push({ type: 'discovered', kind: k as SeedKind });
      }
    }
    s.events.push({ type: 'stageDone', index: this.stage, stage: st });
    this.stage++;
  }

  /** For saves made before the journey existed: skip what is already done, quietly. */
  skipDone() {
    const s = this.sim;
    while (this.current && this.progress().every(([a, b]) => a >= b)) {
      const u = this.current.unlock;
      if (u && !s.discovered.has(u)) {
        s.discovered.add(u);
        s.pouch[u] += this.current.gift[u] ?? 1;
      }
      this.stage++;
    }
  }

  /** Has the journey brought this seed yet? Base seeds and found ones always count. */
  unlocked(kind: SeedKind) {
    const u = UNLOCKS.find((x) => x.kind === kind);
    return !u || this.stage > u.stage || this.sim.discovered.has(kind);
  }

  save(): JourneyState {
    return { stage: this.stage, v: 2 };
  }

  /** Returns false for saves of the older, shorter journey: the caller re-checks them. */
  load(raw: JourneyState | undefined) {
    if (!raw || raw.v !== 2) return false;
    this.stage = Math.min(raw.stage, STAGES.length);
    return true;
  }
}
