import { MAX_STAGE, type SeedKind } from './data/seeds';
import type { Sim } from './sim';

/**
 * The daily challenge: the same small island for everyone on a given day,
 * a counted handful of seeds and one goal. The score is how many seeds are
 * left when the goal is met.
 */

export type ChallengeGoal =
  | { type: 'happy'; count: number }
  | { type: 'district'; level: number }
  | { type: 'forms'; count: number }
  | { type: 'wonder'; id: 'crystal' | 'plaza' }
  | { type: 'vitality'; target: number }
  | { type: 'grown'; kind: SeedKind; count: number };

export interface Challenge {
  date: string;
  code: string;
  goal: ChallengeGoal;
  pouch: Partial<Record<SeedKind, number>>;
}

const LIST: Omit<Challenge, 'date' | 'code'>[] = [
  { goal: { type: 'happy', count: 3 }, pouch: { wood: 4, moss: 4, water: 3, stone: 2, glass: 2 } },
  { goal: { type: 'forms', count: 3 }, pouch: { stone: 5, wood: 4, moss: 3, glass: 3, water: 2 } },
  {
    goal: { type: 'district', level: 2 },
    pouch: { wood: 5, moss: 3, water: 3, stone: 3, glass: 2 },
  },
  {
    goal: { type: 'wonder', id: 'crystal' },
    pouch: { glass: 5, water: 3, stone: 2, moss: 2, wood: 2 },
  },
  {
    goal: { type: 'vitality', target: 45 },
    pouch: { stone: 4, wood: 4, moss: 4, water: 3, glass: 3 },
  },
  {
    goal: { type: 'grown', kind: 'moss', count: 8 },
    pouch: { moss: 3, water: 3, stone: 2, wood: 2, glass: 2 },
  },
];

const pad = (n: number) => String(n).padStart(2, '0');

export function todaysChallenge(now = new Date()): Challenge {
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const n = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  const pick = LIST[((n % LIST.length) + LIST.length) % LIST.length]!;
  const code = `DAY${String(now.getFullYear()).slice(2)}-${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  return { date, code, ...structuredClone(pick) };
}

export function challengeMet(s: Sim, g: ChallengeGoal) {
  switch (g.type) {
    case 'happy':
      return s.hood.happyCount() >= g.count;
    case 'district':
      return s.hood.topDistrict() >= g.level;
    case 'forms':
      return (
        new Set([...s.plants.values()].filter((p) => p.form && p.stage >= 2).map((p) => p.form))
          .size >= g.count
      );
    case 'wonder':
      return s.wonders.list.some((w) => w.id === g.id);
    case 'vitality':
      return s.vitality() >= g.target;
    case 'grown':
      return (
        [...s.plants.values()].filter((p) => p.kind === g.kind && p.stage === MAX_STAGE).length >=
        g.count
      );
  }
}

/** Progress for the HUD: [done, needed]. */
export function challengeProgress(s: Sim, g: ChallengeGoal): [number, number] {
  switch (g.type) {
    case 'happy':
      return [Math.min(s.hood.happyCount(), g.count), g.count];
    case 'district':
      return [Math.min(s.hood.topDistrict(), g.level), g.level];
    case 'forms': {
      const n = new Set(
        [...s.plants.values()].filter((p) => p.form && p.stage >= 2).map((p) => p.form),
      ).size;
      return [Math.min(n, g.count), g.count];
    }
    case 'wonder':
      return [s.wonders.list.some((w) => w.id === g.id) ? 1 : 0, 1];
    case 'vitality':
      return [Math.min(Math.floor(s.vitality()), g.target), g.target];
    case 'grown': {
      const n = [...s.plants.values()].filter(
        (p) => p.kind === g.kind && p.stage === MAX_STAGE,
      ).length;
      return [Math.min(n, g.count), g.count];
    }
  }
}

/** Set up a fresh simulation for a challenge. */
export function startChallenge(s: Sim, c: Challenge) {
  s.challenge = c.goal;
  for (const k of Object.keys(s.pouch) as SeedKind[]) s.pouch[k] = c.pouch[k] ?? 0;
  for (const k of Object.keys(c.pouch) as SeedKind[]) s.discovered.add(k);
}
