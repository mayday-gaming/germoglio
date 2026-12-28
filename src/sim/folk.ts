import { DAY_SECONDS, TICKS_PER_SECOND } from './clock';
import type { FormId } from './data/combos';
import { MAX_STAGE, type SeedKind } from './data/seeds';
import type { Species } from './animals';
import { countOf, isGood, type Bag, type Item } from './items';
import type { ProjectId } from './projects';
import type { Sim } from './sim';

/**
 * Named villagers. Some people come to live on the island when the time is
 * right: a painter, a baker, a grandmother. Each moves into a house and has
 * a small story told in three requests; helping them brings gifts and stars.
 */

export type FolkId = 'nina' | 'bruno' | 'lia' | 'teo' | 'elsa' | 'martino';

export type Request =
  | { type: 'near'; kind?: SeedKind; form?: FormId; count: number; r: number }
  | { type: 'give'; item: Item; count: number }
  | { type: 'form'; form: FormId; count: number }
  | { type: 'project'; id: ProjectId }
  | { type: 'animal'; species: Species };

export interface Chapter {
  ask: Request;
  gift: Bag;
  stars: number;
}

export interface FolkDef {
  id: FolkId;
  /** Hat colour, so they can be told apart. */
  hue: number;
  arrives: (s: Sim) => boolean;
  chapters: Chapter[];
}

const hasPier = (s: Sim) =>
  [...s.plants.values()].some((p) => p.form === 'pier' && p.stage === MAX_STAGE);

export const FOLK: FolkDef[] = [
  {
    id: 'nina',
    hue: 330,
    arrives: (s) => s.village.level >= 2,
    chapters: [
      { ask: { type: 'near', kind: 'water', count: 1, r: 2 }, gift: { flowers: 3 }, stars: 1 },
      { ask: { type: 'near', kind: 'flowers', count: 4, r: 3 }, gift: { glass: 3 }, stars: 1 },
      { ask: { type: 'form', form: 'pier', count: 1 }, gift: { lumen: 1 }, stars: 2 },
    ],
  },
  {
    id: 'bruno',
    hue: 30,
    arrives: (s) => [...s.shops.shops.values()].some((x) => x.id === 'bakery'),
    chapters: [
      { ask: { type: 'near', kind: 'wheat', count: 6, r: 3 }, gift: { wheat: 4 }, stars: 1 },
      { ask: { type: 'give', item: 'bread', count: 5 }, gift: { mill: 1 }, stars: 3 },
      { ask: { type: 'project', id: 'market' }, gift: { bell: 1 }, stars: 3 },
    ],
  },
  {
    id: 'lia',
    hue: 280,
    arrives: (s) => s.village.level >= 3 && s.discovered.has('pumpkin'),
    chapters: [
      { ask: { type: 'near', kind: 'pumpkin', count: 2, r: 2 }, gift: { pumpkin: 3 }, stars: 1 },
      { ask: { type: 'near', kind: 'tree', count: 1, r: 1 }, gift: { tree: 2 }, stars: 1 },
      { ask: { type: 'give', item: 'tea', count: 3 }, gift: { flowers: 4 }, stars: 3 },
    ],
  },
  {
    id: 'teo',
    hue: 200,
    arrives: (s) => hasPier(s) && s.discovered.has('reed'),
    chapters: [
      { ask: { type: 'form', form: 'marsh', count: 1 }, gift: { reed: 4 }, stars: 1 },
      { ask: { type: 'give', item: 'lantern', count: 2 }, gift: { water: 4 }, stars: 2 },
      { ask: { type: 'project', id: 'greatlight' }, gift: { lighthouse: 1 }, stars: 4 },
    ],
  },
  {
    id: 'elsa',
    hue: 50,
    arrives: (s) => s.village.level >= 3 && s.discovered.has('hive'),
    chapters: [
      { ask: { type: 'near', kind: 'hive', count: 1, r: 2 }, gift: { hive: 1 }, stars: 1 },
      { ask: { type: 'give', item: 'honey', count: 4 }, gift: { flowers: 4 }, stars: 2 },
      { ask: { type: 'animal', species: 'hedgehog' }, gift: { hive: 2 }, stars: 3 },
    ],
  },
  {
    id: 'martino',
    hue: 240,
    arrives: (s) => s.discovered.has('observatory'),
    chapters: [
      { ask: { type: 'near', kind: 'observatory', count: 1, r: 3 }, gift: { glass: 4 }, stars: 1 },
      { ask: { type: 'animal', species: 'owl' }, gift: { observatory: 1 }, stars: 2 },
      { ask: { type: 'project', id: 'library' }, gift: { lumen: 2 }, stars: 4 },
    ],
  },
];

/** A pause between one request and the next. */
const CHAPTER_GAP = DAY_SECONDS * 0.4;

export interface Resident {
  id: FolkId;
  /** Index of the house they live in. */
  house: number;
  chapter: number;
  /** The next request shows from this tick. */
  readyAt: number;
}

export interface FolkState {
  residents: Resident[];
}

const T = TICKS_PER_SECOND;

export class Folk {
  residents = new Map<FolkId, Resident>();

  constructor(private sim: Sim) {}

  def(id: FolkId) {
    return FOLK.find((f) => f.id === id)!;
  }

  residentAt(k: number) {
    for (const r of this.residents.values()) if (r.house === k) return r;
    return undefined;
  }

  /** The request they are waiting for now, or null (resting or story told). */
  current(r: Resident): Chapter | null {
    if (this.sim.tick < r.readyAt) return null;
    return this.def(r.id).chapters[r.chapter] ?? null;
  }

  finished(r: Resident) {
    return r.chapter >= this.def(r.id).chapters.length;
  }

  /** [have, need] for a request. */
  progress(r: Resident, ask: Request): [number, number] {
    const s = this.sim;
    const home = s.plants.get(r.house);
    switch (ask.type) {
      case 'near': {
        if (!home) return [0, ask.count];
        let n = 0;
        for (let dy = -ask.r; dy <= ask.r; dy++)
          for (let dx = -ask.r; dx <= ask.r; dx++) {
            if (!dx && !dy) continue;
            const p = s.plantAt(home.gx + dx, home.gy + dy);
            if (!p || p.stage < 2) continue;
            if (ask.form ? p.form === ask.form : p.kind === ask.kind && p.stage === MAX_STAGE) n++;
          }
        return [Math.min(n, ask.count), ask.count];
      }
      case 'give':
        return [Math.min(countOf(s.pouch, s.shops.goods, ask.item), ask.count), ask.count];
      case 'form': {
        const n = [...s.plants.values()].filter(
          (p) => p.form === ask.form && p.stage === MAX_STAGE,
        ).length;
        return [Math.min(n, ask.count), ask.count];
      }
      case 'project':
        return [s.projects.done(ask.id) ? 1 : 0, 1];
      case 'animal':
        return [s.animals.animals.has(ask.species) ? 1 : 0, 1];
    }
  }

  private free(k: number) {
    return !this.residentAt(k);
  }

  /** Once a second: newcomers arrive, stories move on by themselves. */
  update() {
    const s = this.sim;
    const houses = [...s.hood.houses.keys()]
      .filter((k) => s.plants.get(k)?.stage === MAX_STAGE)
      .sort((a, b) => a - b);
    for (const r of this.residents.values()) {
      // Their house is gone: they move to another free one.
      if (!s.hood.houses.has(r.house)) {
        const k = houses.find((h) => this.free(h));
        if (k !== undefined) r.house = k;
      }
      const ch = this.current(r);
      if (ch && ch.ask.type !== 'give') {
        const [have, need] = this.progress(r, ch.ask);
        if (have >= need) this.complete(r);
      }
    }
    for (const f of FOLK) {
      if (this.residents.has(f.id) || !f.arrives(s)) continue;
      const k = houses.find((h) => this.free(h));
      if (k === undefined) break;
      this.residents.set(f.id, { id: f.id, house: k, chapter: 0, readyAt: s.tick + 10 * T });
      const p = s.plants.get(k)!;
      s.events.push({ type: 'folkArrived', id: f.id, gx: p.gx, gy: p.gy });
      // One newcomer at a time.
      break;
    }
  }

  /** Hand over the goods or seeds asked for. */
  give(id: FolkId) {
    const s = this.sim;
    const r = this.residents.get(id);
    const ch = r && this.current(r);
    if (!r || !ch || ch.ask.type !== 'give') return false;
    const [have, need] = this.progress(r, ch.ask);
    if (have < need) return false;
    const item = ch.ask.item;
    if (isGood(item)) s.shops.goods[item] -= need;
    else s.pouch[item] -= need;
    this.complete(r);
    return true;
  }

  private complete(r: Resident) {
    const s = this.sim;
    const ch = this.def(r.id).chapters[r.chapter]!;
    for (const [k, n] of Object.entries(ch.gift) as [Item, number][]) {
      if (isGood(k)) s.shops.goods[k] += n;
      else {
        s.pouch[k] += n;
        if (!s.discovered.has(k)) {
          s.discovered.add(k);
          s.events.push({ type: 'discovered', kind: k });
        }
      }
    }
    s.village.stars += ch.stars;
    const p = s.plants.get(r.house);
    s.events.push({
      type: 'folkChapter',
      id: r.id,
      chapter: r.chapter,
      gx: p?.gx ?? 0,
      gy: p?.gy ?? 0,
      gift: ch.gift,
      stars: ch.stars,
    });
    r.chapter++;
    r.readyAt = s.tick + Math.round(CHAPTER_GAP * T);
  }

  save(): FolkState {
    return { residents: [...this.residents.values()].map((r) => ({ ...r })) };
  }

  load(raw: FolkState | undefined) {
    this.residents = new Map((raw?.residents ?? []).map((r) => [r.id, { ...r }]));
  }
}
