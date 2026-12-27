import { DAY_SECONDS, TICKS_PER_SECOND } from './clock';
import { BASE_SEEDS, SEEDS, type SeedKind } from './data/seeds';
import type { Sim } from './sim';

/**
 * Boats. Once the island has a pier, a boat sometimes ties up there for a
 * while and offers two trades: seeds you have plenty of for seeds you lack,
 * or for something rare from far away. You pick one, or none.
 */

export type Bag = Partial<Record<SeedKind, number>>;

export interface Offer {
  give: Bag;
  get: Bag;
}

export interface Visit {
  id: number;
  /** Pier tile and the water tile where the boat waits. */
  pier: number;
  dock: [number, number];
  dir: [number, number];
  arrive: number;
  leave: number;
  offers: Offer[];
  traded: boolean;
  /** Which boat: name and colours. */
  boat: number;
}

export interface HarborState {
  visit: Visit | null;
  next: number;
  count: number;
}

export const BOAT_COUNT = 6;
/** Seconds a boat sails in or out. */
export const SAIL_TIME = 8;
const STAY = DAY_SECONDS * 0.9;
const GAP: [number, number] = [DAY_SECONDS * 0.8, DAY_SECONDS * 1.6];
const RARES: SeedKind[] = ['bell', 'mill', 'lighthouse', 'ember', 'lumen', 'mistbell'];

const T = TICKS_PER_SECOND;

export class Harbor {
  visit: Visit | null = null;
  /** Tick of the next possible arrival. */
  next = Math.round(DAY_SECONDS * 0.5 * T);
  count = 0;

  constructor(private sim: Sim) {}

  private piers() {
    const out: number[] = [];
    for (const [k, p] of this.sim.plants) if (p.form === 'pier' && p.stage === 3) out.push(k);
    return out.sort((a, b) => a - b);
  }

  /** The water tile in front of a pier, if there is one. */
  private dockFor(k: number): Pick<Visit, 'dock' | 'dir'> | null {
    const s = this.sim;
    const gx = k % s.size;
    const gy = Math.floor(k / s.size);
    const dir = s.pierDir(gx, gy);
    if (!dir) return null;
    for (const step of [2, 1]) {
      const x = gx + dir[0] * step;
      const y = gy + dir[1] * step;
      if (!s.inside(x, y) || !s.isWaterTile(x, y) || s.plants.has(s.idx(x, y))) continue;
      // It sails in from ten tiles out: every tile on the way must be water.
      let open = true;
      for (let k = 1; k <= 10 && open; k++) {
        const ax = x + dir[0] * k;
        const ay = y + dir[1] * k;
        open = s.inside(ax, ay) && s.isWaterTile(ax, ay) && !s.plants.has(s.idx(ax, ay));
      }
      if (open) return { dock: [x, y], dir };
    }
    return null;
  }

  private pick<T>(arr: readonly T[]) {
    return arr[Math.floor(this.sim.random() * arr.length)]!;
  }

  /** Two different offers built from what the player has and lacks. */
  makeOffers(): Offer[] {
    const s = this.sim;
    const owned = [...s.discovered]
      .filter((k) => !SEEDS[k].wild)
      .sort((a, b) => s.pouch[b] - s.pouch[a] || a.localeCompare(b));
    const surplus = owned[0] ?? 'stone';
    const second = owned[1] ?? 'wood';
    const scarce = [...BASE_SEEDS]
      .filter((k) => k !== surplus && k !== second)
      .sort((a, b) => s.pouch[a] - s.pouch[b] || a.localeCompare(b));
    const offers: Offer[] = [];
    // Plenty for something rare.
    offers.push({ give: { [surplus]: 5 }, get: { [this.pick(RARES)]: 1 } });
    // Plenty for a mix of what runs low.
    const r = s.random();
    if (r < 0.15) offers.push({ give: {}, get: { [scarce[0]!]: 1, [scarce[1]!]: 1 } });
    else if (r < 0.55)
      offers.push({ give: { [second]: 4 }, get: { [scarce[0]!]: 2, [scarce[1]!]: 2 } });
    else offers.push({ give: { [surplus]: 3, [second]: 2 }, get: { [scarce[0]!]: 4 } });
    return offers;
  }

  canAfford(o: Offer) {
    return Object.entries(o.give).every(([k, n]) => this.sim.pouch[k as SeedKind] >= n!);
  }

  update() {
    const s = this.sim;
    const v = this.visit;
    if (v) {
      if (s.tick >= v.leave + SAIL_TIME * T) {
        this.visit = null;
        this.next = s.tick + Math.round((GAP[0] + (GAP[1] - GAP[0]) * s.random()) * T);
      } else if (s.tick >= v.leave && s.tick - T < v.leave)
        s.events.push({ type: 'boatLeaving', visit: v });
      return;
    }
    if (s.tick < this.next) return;
    const piers = this.piers();
    if (!piers.length) {
      this.next = s.tick + 30 * T;
      return;
    }
    const pier = this.pick(piers);
    const dock = this.dockFor(pier);
    if (!dock) {
      this.next = s.tick + 30 * T;
      return;
    }
    this.count++;
    this.visit = {
      id: this.count,
      pier,
      ...dock,
      arrive: s.tick,
      leave: s.tick + Math.round(STAY * T),
      offers: this.makeOffers(),
      traded: false,
      boat: Math.floor(s.random() * BOAT_COUNT),
    };
    s.events.push({ type: 'boatArrived', visit: this.visit });
  }

  /** Accept an offer. Returns false if it cannot be done. */
  trade(i: number) {
    const s = this.sim;
    const v = this.visit;
    if (!v || v.traded || s.tick >= v.leave) return false;
    const o = v.offers[i];
    if (!o || !this.canAfford(o)) return false;
    for (const [k, n] of Object.entries(o.give)) s.pouch[k as SeedKind] -= n!;
    for (const [k, n] of Object.entries(o.get)) {
      s.pouch[k as SeedKind] += n!;
      if (!s.discovered.has(k as SeedKind)) {
        s.discovered.add(k as SeedKind);
        s.events.push({ type: 'discovered', kind: k as SeedKind });
      }
    }
    v.traded = true;
    // After a deal the boat lingers a little, then sets sail.
    v.leave = Math.min(v.leave, s.tick + 25 * T);
    s.stats.trades++;
    s.events.push({ type: 'traded', visit: v, offer: o });
    return true;
  }

  save(): HarborState {
    return {
      visit: this.visit ? structuredClone(this.visit) : null,
      next: this.next,
      count: this.count,
    };
  }

  load(raw: HarborState | undefined) {
    if (!raw) return;
    this.visit = raw.visit ? structuredClone(raw.visit) : null;
    this.next = raw.next;
    this.count = raw.count;
  }
}
