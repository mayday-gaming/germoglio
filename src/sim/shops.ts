import { TICKS_PER_SECOND } from './clock';
import { MAX_STAGE, type SeedKind } from './data/seeds';
import { emptyGoods, type Good } from './items';
import type { Sim } from './sim';

/**
 * Shops. A grown house with the right harvest around it opens a little
 * shop: the bakery next to wheat, the press next to a vine, and so on.
 * Each shop slowly makes one good, which the village keeps in a store.
 */

export type ShopId = 'bakery' | 'press' | 'honey' | 'lanterns' | 'herbs';

export interface ShopDef {
  id: ShopId;
  good: Good;
  /** Grown plants it needs within SHOP_RADIUS, and how many. */
  needs: SeedKind;
  count: number;
}

export const SHOPS: ShopDef[] = [
  { id: 'bakery', good: 'bread', needs: 'wheat', count: 2 },
  { id: 'press', good: 'juice', needs: 'vine', count: 1 },
  { id: 'honey', good: 'honey', needs: 'hive', count: 1 },
  { id: 'lanterns', good: 'lantern', needs: 'pumpkin', count: 2 },
  { id: 'herbs', good: 'tea', needs: 'flowers', count: 2 },
];
export const SHOP_RADIUS = 2;
/** Seconds for a shop to make one good (a market makes it faster). */
export const SHOP_EVERY = 150;
/** The store keeps at most this many of each good. */
export const GOODS_CAP = 30;

export interface Shop {
  k: number;
  id: ShopId;
  /** Tick of its next good. */
  next: number;
}

export interface ShopsState {
  shops: Shop[];
  goods: Record<Good, number>;
  made: number;
}

const T = TICKS_PER_SECOND;

export class Shops {
  shops = new Map<number, Shop>();
  goods = emptyGoods();
  /** Goods made in all. */
  made = 0;

  constructor(private sim: Sim) {}

  /** How many grown plants of a kind stand around a tile. */
  private around(gx: number, gy: number, kind: SeedKind) {
    const s = this.sim;
    let n = 0;
    for (let dy = -SHOP_RADIUS; dy <= SHOP_RADIUS; dy++)
      for (let dx = -SHOP_RADIUS; dx <= SHOP_RADIUS; dx++) {
        const p = s.plantAt(gx + dx, gy + dy);
        if (p && p.kind === kind && p.stage === MAX_STAGE && !p.form) n++;
      }
    return n;
  }

  /** Which shop a house could be, if any: the one it already is comes first. */
  private fit(k: number): ShopDef | null {
    const s = this.sim;
    const p = s.plants.get(k)!;
    const was = this.shops.get(k);
    const order = was ? [SHOPS.find((d) => d.id === was.id)!, ...SHOPS] : SHOPS;
    for (const d of order) if (this.around(p.gx, p.gy, d.needs) >= d.count) return d;
    return null;
  }

  speed() {
    return this.sim.projects.done('market') ? 1.5 : 1;
  }

  /** Once a second: open and close shops, and let them work. */
  update() {
    const s = this.sim;
    const keep = new Map<number, Shop>();
    for (const [k, p] of s.plants) {
      if (p.kind !== 'wood' || p.stage !== MAX_STAGE || !s.hood.houses.has(k)) continue;
      const d = this.fit(k);
      if (!d) continue;
      const was = this.shops.get(k);
      if (was && was.id === d.id) keep.set(k, was);
      else {
        keep.set(k, { k, id: d.id, next: s.tick + Math.round((SHOP_EVERY / this.speed()) * T) });
        s.events.push({ type: 'shopOpened', gx: p.gx, gy: p.gy, shop: d.id });
      }
    }
    this.shops = keep;
    for (const shop of this.shops.values()) {
      if (s.tick < shop.next) continue;
      shop.next = s.tick + Math.round((SHOP_EVERY / this.speed()) * T);
      const def = SHOPS.find((d) => d.id === shop.id)!;
      if (this.goods[def.good] >= GOODS_CAP) continue;
      this.goods[def.good]++;
      this.made++;
      const p = s.plants.get(shop.k)!;
      s.events.push({ type: 'produced', gx: p.gx, gy: p.gy, good: def.good });
    }
  }

  shopAt(k: number) {
    return this.shops.get(k);
  }

  save(): ShopsState {
    return {
      shops: [...this.shops.values()].map((x) => ({ ...x })),
      goods: { ...this.goods },
      made: this.made,
    };
  }

  load(raw: ShopsState | undefined) {
    if (!raw) return;
    this.shops = new Map(raw.shops.map((x) => [x.k, { ...x }]));
    this.goods = { ...emptyGoods(), ...raw.goods };
    this.made = raw.made;
  }
}
