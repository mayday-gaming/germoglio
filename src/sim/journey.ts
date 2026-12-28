import { MAX_STAGE, type SeedKind } from './data/seeds';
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
      stat: 'planted' | 'watered' | 'matured' | 'pollen' | 'brambles' | 'trades';
      count: number;
    }
  | { type: 'houses'; count: number }
  | { type: 'forms'; count: number }
  | { type: 'form'; form: 'pier' | 'beacon' | 'bridge'; count: number }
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
  objectives: Objective[];
  stars: number;
  gift: Partial<Record<SeedKind, number>>;
}

export const STAGES: Stage[] = [
  {
    id: 'seed',
    objectives: [
      { type: 'stat', stat: 'planted', count: 3 },
      { type: 'stat', stat: 'watered', count: 1 },
      { type: 'stat', stat: 'matured', count: 1 },
    ],
    stars: 1,
    gift: { stone: 2, wood: 2 },
  },
  {
    id: 'harvest',
    objectives: [
      { type: 'stat', stat: 'pollen', count: 3 },
      { type: 'houses', count: 2 },
    ],
    stars: 2,
    gift: { moss: 3, water: 2 },
  },
  {
    id: 'combine',
    objectives: [
      { type: 'forms', count: 1 },
      { type: 'herb', count: 5 },
    ],
    stars: 2,
    gift: { glass: 2, stone: 2 },
  },
  {
    id: 'hamlet',
    objectives: [
      { type: 'districts', count: 1 },
      { type: 'happy', count: 1 },
    ],
    stars: 3,
    gift: { wood: 3, water: 2 },
  },
  {
    id: 'fog',
    objectives: [{ type: 'lands', count: 1 }],
    stars: 3,
    gift: { moss: 2, glass: 2 },
  },
  {
    id: 'pier',
    objectives: [
      { type: 'form', form: 'pier', count: 1 },
      { type: 'level', level: 3 },
    ],
    stars: 3,
    gift: { wood: 3, stone: 3 },
  },
  {
    id: 'second',
    objectives: [
      { type: 'lands', count: 2 },
      { type: 'happy', count: 4 },
    ],
    stars: 4,
    gift: { glass: 3, water: 3 },
  },
  {
    id: 'wonder',
    objectives: [
      { type: 'wonders', count: 1 },
      { type: 'herb', count: 14 },
    ],
    stars: 5,
    gift: { stone: 4, glass: 4 },
  },
  {
    id: 'special',
    objectives: [
      { type: 'lands', count: 3 },
      { type: 'special', count: 1 },
    ],
    stars: 5,
    gift: { moss: 4, wood: 4 },
  },
  {
    id: 'town',
    objectives: [
      { type: 'districtLevel', level: 3 },
      { type: 'happy', count: 8 },
      { type: 'level', level: 6 },
    ],
    stars: 6,
    gift: { water: 4, glass: 4 },
  },
  {
    id: 'archipelago',
    objectives: [
      { type: 'lands', count: 5 },
      { type: 'form', form: 'beacon', count: 1 },
    ],
    stars: 6,
    gift: { stone: 5, wood: 5 },
  },
  {
    id: 'wonders',
    objectives: [
      { type: 'wonders', count: 5 },
      { type: 'districtLevel', level: 5 },
    ],
    stars: 10,
    gift: { bell: 1, lighthouse: 1 },
  },
];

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
    case 'form':
      return clamp(
        plants.filter((p) => p.form === o.form && p.stage >= (o.form === 'pier' ? MAX_STAGE : 2))
          .length,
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
    while (this.current && this.progress().every(([a, b]) => a >= b)) this.stage++;
  }

  save(): JourneyState {
    return { stage: this.stage };
  }

  load(raw: JourneyState | undefined) {
    if (raw) this.stage = raw.stage;
  }
}
