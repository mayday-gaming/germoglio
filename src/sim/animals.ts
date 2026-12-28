import { DAY_SECONDS, TICKS_PER_SECOND } from './clock';
import type { FormId } from './data/combos';
import { MAX_STAGE, type SeedKind } from './data/seeds';
import type { Sim } from './sim';

/**
 * Wild animals. Each kind comes when the island offers its home: frogs to a
 * reed pond, deer among firs, a fox in the wheat. Once settled, they now and
 * then leave a small gift of seeds near their home. All are kept in an album.
 */

export type Species =
  'frog' | 'deer' | 'fox' | 'hedgehog' | 'owl' | 'fireflies' | 'heron' | 'squirrel';

export interface Habitat {
  /** Grown plants of these kinds (or forms) needed across the island. */
  needs: { kind?: SeedKind; form?: FormId; count: number }[];
  /** Seeds it leaves as a gift. */
  gift: SeedKind;
  /** Comes out only at night. */
  night?: boolean;
}

export const SPECIES: Record<Species, Habitat> = {
  frog: { needs: [{ form: 'marsh', count: 1 }], gift: 'reed' },
  hedgehog: {
    needs: [
      { kind: 'flowers', count: 3 },
      { kind: 'moss', count: 3 },
    ],
    gift: 'flowers',
  },
  fox: { needs: [{ kind: 'wheat', count: 4 }], gift: 'wheat' },
  squirrel: {
    needs: [
      { kind: 'tree', count: 3 },
      { kind: 'pine', count: 2 },
    ],
    gift: 'tree',
  },
  heron: { needs: [{ kind: 'reed', count: 4 }], gift: 'water' },
  owl: { needs: [{ kind: 'tree', count: 5 }], gift: 'tree', night: true },
  fireflies: { needs: [{ kind: 'mushroom', count: 3 }], gift: 'mushroom', night: true },
  deer: { needs: [{ kind: 'pine', count: 4 }], gift: 'pine' },
};
export const SPECIES_ORDER = Object.keys(SPECIES) as Species[];

/** Seconds between noticing a home and the animal arriving. */
const ARRIVE: [number, number] = [60, 220];
/** Days between gifts. */
const GIFT_DAYS: [number, number] = [1.2, 2.2];

export interface Animal {
  species: Species;
  /** Home tile (a plant of its habitat). */
  gx: number;
  gy: number;
  arrived: number;
  nextGift: number;
}

export interface AnimalsState {
  animals: Animal[];
  waiting: [Species, number][];
}

const T = TICKS_PER_SECOND;

export class Animals {
  animals = new Map<Species, Animal>();
  /** Species whose home is ready, with the tick they arrive. */
  private waiting = new Map<Species, number>();

  constructor(private sim: Sim) {}

  /** A plant that fits the first need, for the animal's home; null if the habitat is not there. */
  private home(sp: Species): { gx: number; gy: number } | null {
    const s = this.sim;
    const h = SPECIES[sp];
    const counts = h.needs.map(() => 0);
    const spots: { gx: number; gy: number }[] = [];
    const keys = [...s.plants.keys()].sort((a, b) => a - b);
    for (const k of keys) {
      const p = s.plants.get(k)!;
      if (p.stage !== MAX_STAGE) continue;
      h.needs.forEach((n, i) => {
        const ok = n.form ? p.form === n.form : p.kind === n.kind && !p.form;
        if (ok) {
          counts[i]!++;
          if (i === 0 && !spots.length) spots.push({ gx: p.gx, gy: p.gy });
        }
      });
    }
    return h.needs.every((n, i) => counts[i]! >= n.count) ? (spots[0] ?? null) : null;
  }

  /** Can the habitat hold it now? (for the album) */
  ready(sp: Species) {
    return !!this.home(sp);
  }

  /** Once a second. */
  update() {
    const s = this.sim;
    for (const sp of SPECIES_ORDER) {
      const a = this.animals.get(sp);
      const home = this.home(sp);
      if (a) {
        // It follows its home if the old one is gone.
        if (home && !this.stillHome(a)) {
          a.gx = home.gx;
          a.gy = home.gy;
        }
        if (home && s.tick >= a.nextGift) {
          a.nextGift = s.tick + this.giftGap();
          const n = 2;
          s.pouch[SPECIES[sp].gift] += n;
          s.events.push({
            type: 'animalGift',
            species: sp,
            gx: a.gx,
            gy: a.gy,
            kind: SPECIES[sp].gift,
            amount: n,
          });
        }
        continue;
      }
      if (!home) {
        this.waiting.delete(sp);
        continue;
      }
      const at = this.waiting.get(sp);
      if (at === undefined) {
        this.waiting.set(
          sp,
          s.tick + Math.round((ARRIVE[0] + (ARRIVE[1] - ARRIVE[0]) * s.random()) * T),
        );
        continue;
      }
      if (s.tick < at) continue;
      this.waiting.delete(sp);
      this.animals.set(sp, {
        species: sp,
        ...home,
        arrived: s.tick,
        nextGift: s.tick + this.giftGap(),
      });
      s.events.push({ type: 'animalArrived', species: sp, gx: home.gx, gy: home.gy });
    }
  }

  private stillHome(a: Animal) {
    const p = this.sim.plantAt(a.gx, a.gy);
    const n = SPECIES[a.species].needs[0]!;
    return !!p && p.stage === MAX_STAGE && (n.form ? p.form === n.form : p.kind === n.kind);
  }

  /** Is it at home now (its habitat still there)? */
  present(sp: Species) {
    const a = this.animals.get(sp);
    return !!a && this.stillHome(a);
  }

  private giftGap() {
    const d = GIFT_DAYS[0] + (GIFT_DAYS[1] - GIFT_DAYS[0]) * this.sim.random();
    return Math.round(d * DAY_SECONDS * T);
  }

  save(): AnimalsState {
    return {
      animals: [...this.animals.values()].map((a) => ({ ...a })),
      waiting: [...this.waiting.entries()],
    };
  }

  load(raw: AnimalsState | undefined) {
    this.animals = new Map((raw?.animals ?? []).map((a) => [a.species, { ...a }]));
    this.waiting = new Map(raw?.waiting ?? []);
  }
}
