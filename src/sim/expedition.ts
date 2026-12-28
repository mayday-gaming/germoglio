import { BASE_SEEDS, MAX_STAGE, type SeedKind } from './data/seeds';
import { landStage } from './journey';
import type { Sim } from './sim';

/**
 * New lands are not handed out: you set sail for them.
 *
 * Each expedition asks for three things, shown in the guide:
 *  1. island life high enough (the bar fills as plants grow and combine);
 *  2. supplies for the crossing: a few seeds that you give up when you sail;
 *  3. from the second land on, a pier to sail from, and from the fifth a
 *     beacon tower (crystal on a stone tower) to find the way back at night.
 * When all three are met the guide shows "Salpa" and a chip invites you.
 */

export interface Requirement {
  id: 'life' | 'supplies' | 'pier' | 'beacon' | 'stage';
  done: boolean;
  /** Progress for bars: [have, need]. */
  have: number;
  need: number;
}

export interface ExpeditionPlan {
  /** 0-based index of the land you would reach. */
  index: number;
  supplies: Partial<Record<SeedKind, number>>;
  reqs: Requirement[];
  ready: boolean;
  /** No more lands in the fog. */
  none: boolean;
}

/** Two base kinds each time, more of them for farther lands. */
export function suppliesFor(index: number, seed: number): Partial<Record<SeedKind, number>> {
  const a = BASE_SEEDS[(index * 2 + seed) % BASE_SEEDS.length]!;
  const b = BASE_SEEDS[(index * 2 + 1 + seed) % BASE_SEEDS.length]!;
  const n = 3 + index * 2;
  return a === b ? { [a]: n * 2 } : { [a]: n, [b]: n };
}

export function planExpedition(s: Sim): ExpeditionPlan {
  const index = s.reveals.length;
  const none = !s.nextLandAvailable();
  const supplies = suppliesFor(index, s.seed % 7);
  const life = Math.floor(s.vitality());
  const need = s.nextThreshold();
  // The journey leads the way: each land opens at its stage.
  const atStage = landStage(index);
  const reqs: Requirement[] = [];
  if (atStage > 0)
    reqs.push({
      id: 'stage',
      done: s.journey.stage >= atStage,
      have: Math.min(s.journey.stage + 1, atStage + 1),
      need: atStage + 1,
    });
  reqs.push({ id: 'life', done: life >= need, have: Math.min(life, need), need });
  const supNeed = Object.values(supplies).reduce((a, b) => a + (b ?? 0), 0);
  const supHave = Object.entries(supplies).reduce(
    (a, [k, n]) => a + Math.min(s.pouch[k as SeedKind], n ?? 0),
    0,
  );
  reqs.push({ id: 'supplies', done: supHave >= supNeed, have: supHave, need: supNeed });
  if (index >= 1) {
    const piers = [...s.plants.values()].some((p) => p.form === 'pier' && p.stage === MAX_STAGE);
    reqs.push({ id: 'pier', done: piers, have: piers ? 1 : 0, need: 1 });
  }
  if (index >= 4) {
    const beacon = [...s.plants.values()].some((p) => p.form === 'beacon' && p.stage >= 2);
    reqs.push({ id: 'beacon', done: beacon, have: beacon ? 1 : 0, need: 1 });
  }
  return { index, supplies, reqs, ready: !none && reqs.every((r) => r.done), none };
}
