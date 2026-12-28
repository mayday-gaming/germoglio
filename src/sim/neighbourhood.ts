import { hash2 } from '../core/rng';
import { MAX_STAGE, type SeedKind } from './data/seeds';
import type { Plant, Sim } from './sim';

/**
 * Houses and what they would like nearby. A house with everything it wants
 * is happy: it makes pollen sooner and its people come out to chat. Houses
 * close together form a district with a name and a level that grows with
 * the variety around it. Nothing here ever punishes: an unhappy house only
 * shows a small wish bubble.
 */

export type Need = 'water' | 'green' | 'light' | 'calm';
export const NEED_ORDER: Need[] = ['calm', 'water', 'green', 'light'];

export interface House {
  k: number;
  needs: Need[];
  missing: Need[];
  happy: boolean;
  district?: number;
}

/** Name parts stay fixed once given, so a district keeps its name. */
export interface DistrictName {
  prefix: number;
  feature: SeedKind | 'none';
}

export interface District {
  id: number;
  name: DistrictName;
  houses: number[];
  level: number;
  happy: number;
  /** Centre in tile coordinates, for the label. */
  cx: number;
  cy: number;
}

export interface HoodState {
  names: [number, DistrictName][];
  best: [number, number][];
}

/** Pollen comes this much sooner from a happy house. */
export const HAPPY_POLLEN = 0.7;
/** Plants that count as greenery for a house. */
const GREEN = new Set<SeedKind>([
  'moss',
  'tree',
  'flowers',
  'wheat',
  'vine',
  'pumpkin',
  'reed',
  'mushroom',
  'pine',
]);
const DISTRICT_LINK = 2;
const DISTRICT_MIN = 3;
const FEATURES: SeedKind[] = [
  'observatory',
  'lighthouse',
  'bell',
  'mill',
  'hive',
  'water',
  'glass',
  'flowers',
  'tree',
  'wheat',
  'vine',
  'pine',
  'mushroom',
  'moss',
  'stone',
];

/** What a plant beside a path brings to the houses along it. */
export const NEED_SOURCES: Record<Exclude<Need, 'calm'>, (n: Plant) => boolean> = {
  water: (n) => n.kind === 'water' && n.stage >= 2,
  green: (n) => GREEN.has(n.kind) && n.stage >= 2,
  light: (n) =>
    (n.kind === 'glass' && n.stage >= 2) ||
    ((n.kind === 'ember' ||
      n.kind === 'lumen' ||
      n.kind === 'mushroom' ||
      n.kind === 'observatory') &&
      n.stage >= 2) ||
    n.form === 'beacon' ||
    (n.kind === 'lighthouse' && n.stage === MAX_STAGE),
};

export function isHouse(p: Plant) {
  return p.kind === 'wood' && p.stage >= 2 && p.form !== 'bridge' && p.form !== 'pier' && !p.wilted;
}

export class Neighbourhood {
  houses = new Map<number, House>();
  districts: District[] = [];
  private names = new Map<number, DistrictName>();
  private best = new Map<number, number>();

  constructor(private sim: Sim) {}

  private near(p: Plant, r: number, test: (n: Plant) => boolean) {
    const s = this.sim;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (!dx && !dy) continue;
        const n = s.plantAt(p.gx + dx, p.gy + dy);
        if (n && test(n)) return true;
      }
    return false;
  }

  needsOf(p: Plant): Need[] {
    const needs: Need[] = ['calm', 'water', 'green'];
    if (p.stage === MAX_STAGE) needs.push('light');
    return needs;
  }

  private has(p: Plant, need: Need) {
    const s = this.sim;
    if (this.hasOwn(p, need)) return true;
    // A finished project nearby, or a path that carries it from farther along.
    return s.projects.provides(p.gx, p.gy, need) || s.paths.provides(p.gx, p.gy, need);
  }

  private hasOwn(p: Plant, need: Need) {
    switch (need) {
      case 'calm':
        return !this.near(p, 1, (n) => n.kind === 'bramble' && n.stage >= 1);
      case 'water':
        return this.near(p, 3, (n) => n.kind === 'water' && n.stage >= 2);
      case 'green':
        return (
          p.form === 'greenroof' ||
          p.form === 'pergola' ||
          p.form === 'chalet' ||
          p.form === 'treehouse' ||
          this.near(p, 2, (n) => GREEN.has(n.kind) && n.stage >= 2)
        );
      case 'light':
        return this.near(
          p,
          3,
          (n) =>
            (n.kind === 'glass' && n.stage >= 2) ||
            ((n.kind === 'ember' || n.kind === 'lumen' || n.kind === 'mushroom') && n.stage >= 2) ||
            (n.kind === 'observatory' && n.stage >= 2) ||
            n.form === 'beacon' ||
            (n.kind === 'lighthouse' && n.stage === MAX_STAGE),
        );
    }
  }

  update() {
    const s = this.sim;
    const houses = new Map<number, House>();
    const keys = [...s.plants.keys()].sort((a, b) => a - b);
    for (const k of keys) {
      const p = s.plants.get(k)!;
      if (!isHouse(p)) continue;
      const needs = this.needsOf(p);
      const missing = needs.filter((n) => !this.has(p, n));
      houses.set(k, { k, needs, missing, happy: missing.length === 0 });
    }
    // Happy houses that just became so make a little noise.
    for (const [k, h] of houses) {
      const before = this.houses.get(k);
      if (h.happy && before && !before.happy) {
        const p = s.plants.get(k)!;
        s.events.push({ type: 'happy', gx: p.gx, gy: p.gy });
      }
    }
    this.houses = houses;
    this.groupDistricts();
  }

  private groupDistricts() {
    const s = this.sim;
    const list = [...this.houses.keys()];
    const parent = new Map(list.map((k) => [k, k]));
    const find = (k: number): number => {
      let r = k;
      while (parent.get(r)! !== r) r = parent.get(r)!;
      parent.set(k, r);
      return r;
    };
    for (const k of list) {
      const p = s.plants.get(k)!;
      for (let dy = -DISTRICT_LINK; dy <= DISTRICT_LINK; dy++)
        for (let dx = -DISTRICT_LINK; dx <= DISTRICT_LINK; dx++) {
          const o = s.idx(p.gx + dx, p.gy + dy);
          if (o !== k && this.houses.has(o)) {
            const a = find(k);
            const b = find(o);
            if (a !== b) parent.set(Math.max(a, b), Math.min(a, b));
          }
        }
    }
    const groups = new Map<number, number[]>();
    for (const k of list) {
      const r = find(k);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r)!.push(k);
    }

    const districts: District[] = [];
    for (const [id, members] of groups) {
      if (members.length < DISTRICT_MIN) continue;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let sx = 0;
      let sy = 0;
      for (const k of members) {
        const p = s.plants.get(k)!;
        minX = Math.min(minX, p.gx);
        maxX = Math.max(maxX, p.gx);
        minY = Math.min(minY, p.gy);
        maxY = Math.max(maxY, p.gy);
        sx += p.gx;
        sy += p.gy;
      }
      // Variety around the houses sets the level.
      const kinds = new Map<SeedKind, number>();
      for (let y = minY - 2; y <= maxY + 2; y++)
        for (let x = minX - 2; x <= maxX + 2; x++) {
          const p = s.plantAt(x, y);
          if (!p || p.stage < 2 || p.kind === 'bramble') continue;
          kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
          if (p.base) kinds.set(p.base, (kinds.get(p.base) ?? 0) + 1);
        }
      const happy = members.filter((k) => this.houses.get(k)!.happy).length;
      const plaza = members.some((k) => s.wonders?.plazaHouses.has(k)) ? 1 : 0;
      const level = Math.max(
        1,
        Math.min(5, Math.floor(kinds.size / 2) + (happy / members.length >= 0.6 ? 1 : 0) + plaza),
      );
      let name = this.names.get(id);
      if (!name) {
        let feature: SeedKind | 'none' = 'none';
        let bestCount = 0;
        for (const f of FEATURES) {
          const c = kinds.get(f) ?? 0;
          if (c > bestCount) {
            bestCount = c;
            feature = f;
          }
        }
        name = { prefix: Math.floor(hash2(id, 3, s.seed) * 5), feature };
        this.names.set(id, name);
      }
      const d: District = {
        id,
        name,
        houses: members,
        level,
        happy,
        cx: sx / members.length,
        cy: sy / members.length,
      };
      for (const k of members) this.houses.get(k)!.district = id;
      districts.push(d);
      const best = this.best.get(id) ?? 0;
      if (level > best) {
        this.best.set(id, level);
        s.village.stars += level - best;
        s.events.push({ type: 'district', id, name, level, first: best === 0 });
      }
    }
    this.districts = districts.sort((a, b) => a.id - b.id);
  }

  happyCount() {
    let n = 0;
    for (const h of this.houses.values()) if (h.happy) n++;
    return n;
  }

  topDistrict() {
    return this.districts.reduce((m, d) => Math.max(m, d.level), 0);
  }

  save(): HoodState {
    return { names: [...this.names], best: [...this.best] };
  }

  load(raw: HoodState | undefined) {
    if (!raw) return;
    this.names = new Map(raw.names);
    this.best = new Map(raw.best);
  }
}
