import { DAY_SECONDS, TICKS_PER_SECOND } from './clock';
import type { FormId } from './data/combos';
import { BASE_SEEDS, MAX_STAGE, SEED_ORDER, type SeedKind } from './data/seeds';
import { isHouse } from './neighbourhood';
import type { Plant, Sim } from './sim';

/**
 * Wonders: special arrangements of grown plants that become something more.
 * They are found by following riddles in the herbarium, never by chance
 * alone. While the arrangement stands, the wonder gives a gentle bonus.
 *
 * The herbarium records every kind, form and seasonal look the player has
 * grown, and every wonder found.
 */

export type WonderId = 'crystal' | 'ring' | 'mill' | 'plaza' | 'belfry';
export const WONDER_ORDER: WonderId[] = ['crystal', 'ring', 'mill', 'plaza', 'belfry'];

export interface Wonder {
  id: WonderId;
  /** Index of the anchor tile. */
  k: number;
  /** Centre of the arrangement in tile coordinates. */
  cx: number;
  cy: number;
  /** Tiles that take part. */
  tiles: number[];
  since: number;
  /** Last in-game day it gave its daily gift. */
  lastDay: number;
}

export interface WondersState {
  list: Wonder[];
  found: WonderId[];
  herb: string[];
}

/** Stars for the first wonder of each kind. */
export const WONDER_STARS = 5;
/** Growth boost under the crystal dome, and how far it reaches. */
export const CRYSTAL_BOOST = 1.35;
const CRYSTAL_R = 3;
const RING_R = 4;

const grown = (p: Plant | undefined, kind: SeedKind) =>
  !!p && p.kind === kind && p.stage === MAX_STAGE && !p.form;

type Test = (s: Sim, p: Plant) => { tiles: [number, number][]; cx: number; cy: number } | null;

const PATTERNS: Record<WonderId, { anchor: SeedKind; test: Test }> = {
  // Four crystal lanterns in a square.
  crystal: {
    anchor: 'glass',
    test: (s, p) => {
      const t: [number, number][] = [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ];
      return t.every(([dx, dy]) => {
        const n = s.plantAt(p.gx + dx, p.gy + dy);
        return !!n && n.kind === 'glass' && n.stage === MAX_STAGE;
      })
        ? { tiles: t, cx: p.gx + 0.5, cy: p.gy + 0.5 }
        : null;
    },
  },
  // Eight great trees around a pond.
  ring: {
    anchor: 'water',
    test: (s, p) => {
      if (!grown(p, 'water')) return null;
      const t: [number, number][] = [[0, 0]];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          if (!grown(s.plantAt(p.gx + dx, p.gy + dy), 'tree')) return null;
          t.push([dx, dy]);
        }
      return { tiles: t, cx: p.gx, cy: p.gy };
    },
  },
  // A mill between two stone towers, in a row.
  mill: {
    anchor: 'mill',
    test: (s, p) => {
      if (p.kind !== 'mill' || p.stage !== MAX_STAGE) return null;
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ] as const) {
        if (
          grown(s.plantAt(p.gx + dx, p.gy + dy), 'stone') &&
          grown(s.plantAt(p.gx - dx, p.gy - dy), 'stone')
        )
          return {
            tiles: [
              [0, 0],
              [dx, dy],
              [-dx, -dy],
            ],
            cx: p.gx,
            cy: p.gy,
          };
      }
      return null;
    },
  },
  // Four houses at the corners of a flowered square.
  plaza: {
    anchor: 'flowers',
    test: (s, p) => {
      if (p.kind !== 'flowers' || p.stage !== MAX_STAGE) return null;
      const t: [number, number][] = [[0, 0]];
      for (const [dx, dy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        const n = s.plantAt(p.gx + dx, p.gy + dy);
        if (!n || !isHouse(n)) return null;
        t.push([dx, dy]);
      }
      return { tiles: t, cx: p.gx, cy: p.gy };
    },
  },
  // A belfry with a stone tower on each side.
  belfry: {
    anchor: 'bell',
    test: (s, p) => {
      if (p.kind !== 'bell' || p.stage !== MAX_STAGE) return null;
      const t: [number, number][] = [[0, 0]];
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        if (!grown(s.plantAt(p.gx + dx, p.gy + dy), 'stone')) return null;
        t.push([dx, dy]);
      }
      return { tiles: t, cx: p.gx, cy: p.gy };
    },
  },
};

// ---------- Herbarium ----------

export const HERB_FORMS: FormId[] = [
  'arch',
  'bridge',
  'pier',
  'flowery',
  'greenroof',
  'stonehouse',
  'beacon',
  'treehouse',
  'park',
  'pergola',
  'grotto',
  'marsh',
  'chalet',
];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;

/** Every page of the herbarium, in order. */
export const HERB_PAGES: string[] = [
  ...SEED_ORDER.map((k) => `seed:${k}`),
  'seed:bramble',
  ...HERB_FORMS.map((f) => `form:${f}`),
  ...SEASONS.map((s) => `tree:${s}`),
  ...WONDER_ORDER.map((w) => `wonder:${w}`),
  'ancient:tree',
  'ancient:pine',
  'ancient:vine',
];

export class Wonders {
  list: Wonder[] = [];
  found = new Set<WonderId>();
  herb = new Set<string>();
  /** Tiles that grow faster under a crystal dome. */
  boosted = new Set<number>();
  /** Houses at the corners of a plaza: their district gets a level more. */
  plazaHouses = new Set<number>();

  constructor(private sim: Sim) {}

  update(silent = false) {
    const s = this.sim;
    const next: Wonder[] = [];
    const used = new Set<number>();
    const keys = [...s.plants.keys()].sort((a, b) => a - b);
    for (const id of WONDER_ORDER) {
      const pat = PATTERNS[id];
      for (const k of keys) {
        const p = s.plants.get(k)!;
        if (p.kind !== pat.anchor) continue;
        const hit = pat.test(s, p);
        if (!hit) continue;
        const tiles = hit.tiles.map(([dx, dy]) => s.idx(p.gx + dx, p.gy + dy));
        // A plant can belong to one wonder only.
        if (tiles.some((t) => used.has(t))) continue;
        for (const t of tiles) used.add(t);
        const old = this.list.find((w) => w.id === id && w.k === k);
        const w: Wonder = old ?? {
          id,
          k,
          cx: hit.cx,
          cy: hit.cy,
          tiles,
          since: s.tick,
          lastDay: Math.floor(s.tick / TICKS_PER_SECOND / DAY_SECONDS),
        };
        w.tiles = tiles;
        next.push(w);
        if (!old && !silent) {
          const first = !this.found.has(id);
          this.found.add(id);
          if (first) s.village.stars += WONDER_STARS;
          s.events.push({ type: 'wonder', wonder: w, first });
        }
        this.found.add(id);
      }
    }
    this.list = next;
    this.applyEffects(silent);
    this.updateHerb(silent);
  }

  private applyEffects(silent: boolean) {
    const s = this.sim;
    this.boosted.clear();
    this.plazaHouses.clear();
    const day = Math.floor(s.tick / TICKS_PER_SECOND / DAY_SECONDS);
    for (const w of this.list) {
      const cx = Math.round(w.cx);
      const cy = Math.round(w.cy);
      if (w.id === 'crystal')
        for (let dy = -CRYSTAL_R; dy <= CRYSTAL_R + 1; dy++)
          for (let dx = -CRYSTAL_R; dx <= CRYSTAL_R + 1; dx++)
            if (s.inside(cx + dx, cy + dy)) this.boosted.add(s.idx(cx + dx, cy + dy));
      if (w.id === 'ring')
        for (let dy = -RING_R; dy <= RING_R; dy++)
          for (let dx = -RING_R; dx <= RING_R; dx++) {
            if (!s.inside(cx + dx, cy + dy)) continue;
            const i = s.idx(cx + dx, cy + dy);
            s.wet[i] = Math.max(s.wet[i]!, 0.55);
          }
      if (w.id === 'plaza') for (const t of w.tiles) this.plazaHouses.add(t);
      if (day > w.lastDay) {
        w.lastDay = day;
        if (silent) continue;
        if (w.id === 'mill') {
          const gift: Partial<Record<SeedKind, number>> = {};
          for (let i = 0; i < 3; i++) {
            const k = BASE_SEEDS[(day * 7 + i * 3 + w.k) % BASE_SEEDS.length]!;
            gift[k] = (gift[k] ?? 0) + 1;
          }
          for (const [k, n] of Object.entries(gift)) s.pouch[k as SeedKind] += n;
          s.events.push({ type: 'wonderGift', wonder: w, gift, stars: 0 });
        } else if (w.id === 'belfry') {
          s.village.stars += 1;
          s.events.push({ type: 'wonderGift', wonder: w, gift: {}, stars: 1 });
        }
      }
    }
  }

  private updateHerb(silent: boolean) {
    const s = this.sim;
    const add = (id: string) => {
      if (this.herb.has(id)) return;
      this.herb.add(id);
      if (!silent) s.events.push({ type: 'herb', id });
      // A finished library pays a star for every new page.
      if (!silent && s.projects?.done('library')) s.village.stars += 1;
    };
    for (const p of s.plants.values()) {
      if (p.stage === MAX_STAGE && !p.form) add(`seed:${p.kind}`);
      if (p.form && p.stage >= 2) add(`form:${p.form}`);
      if (p.kind === 'tree' && p.stage === MAX_STAGE && !p.form) add(`tree:${s.clock.season}`);
      if (p.ancient) add(`ancient:${p.kind}`);
    }
    for (const w of this.found) add(`wonder:${w}`);
  }

  save(): WondersState {
    return { list: this.list.map((w) => ({ ...w })), found: [...this.found], herb: [...this.herb] };
  }

  load(raw: WondersState | undefined) {
    if (!raw) {
      this.update(true);
      return;
    }
    this.list = raw.list.map((w) => ({ ...w }));
    this.found = new Set(raw.found);
    this.herb = new Set(raw.herb);
    this.update(true);
  }
}
