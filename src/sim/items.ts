import type { SeedKind } from './data/seeds';
import { SEEDS } from './data/seeds';

/**
 * Goods: what the shops make from the harvest. They live beside the seed
 * pouch, and the village spends them on projects, boats and requests.
 */
export type Good = 'bread' | 'juice' | 'honey' | 'lantern' | 'tea';
export const GOODS: Good[] = ['bread', 'juice', 'honey', 'lantern', 'tea'];

/** A seed or a good. */
export type Item = SeedKind | Good;
export type Bag = Partial<Record<Item, number>>;

export const isGood = (i: string): i is Good => (GOODS as string[]).includes(i);
export const isSeed = (i: string): i is SeedKind => i in SEEDS;

export const bagEntries = (b: Bag) =>
  (Object.entries(b) as [Item, number][]).filter(([, n]) => n > 0);

/** How many of an item there are, from the pouch or the store. */
export function countOf(pouch: Record<SeedKind, number>, goods: Record<Good, number>, item: Item) {
  return isGood(item) ? goods[item] : pouch[item];
}

export const emptyGoods = (): Record<Good, number> => ({
  bread: 0,
  juice: 0,
  honey: 0,
  lantern: 0,
  tea: 0,
});
