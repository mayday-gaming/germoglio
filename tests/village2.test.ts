import { describe, expect, it } from 'vitest';
import { DAY_SECONDS } from '../src/sim/clock';
import { ANCIENT_DAYS, Sim } from '../src/sim/sim';
import { tileAt } from '../src/world/island';
import { CHUNK, createWorld, HOME, type World } from '../src/world/world';

const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) sim.step(0.05);
};
/** Fast-forward in big steps (rules that work once a second). */
const skip = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds; i++) sim.step(1);
};
const ripen = (sim: Sim) => {
  for (let k = 0; k < 4; k++) {
    for (const p of sim.plants.values()) if (p.stage < 3) p.progress = 1;
    sim.step(0.05);
  }
};
const rich = (sim: Sim) => {
  for (const k of Object.keys(sim.pouch) as (keyof typeof sim.pouch)[]) sim.pouch[k] = 80;
};

/** A square of grass around (x, y) with radius r, all one level, in the home chunk. */
function meadow(w: World, r: number): [number, number] {
  const o = HOME * CHUNK;
  for (let y = o + r; y < o + CHUNK - r; y++)
    for (let x = o + r; x < o + CHUNK - r; x++) {
      const t0 = tileAt(w, x, y)!;
      let ok = true;
      for (let dy = -r; dy <= r && ok; dy++)
        for (let dx = -r; dx <= r && ok; dx++) {
          const t = tileAt(w, x + dx, y + dy)!;
          if ((t.kind !== 'grass' && t.kind !== 'meadow') || Math.abs(t.level - t0.level) > 1)
            ok = false;
        }
      if (ok) return [x, y];
    }
  throw new Error('no meadow');
}

function world(r: number) {
  for (let s = 0; s < 300; s++) {
    const w = createWorld(`VIL2-${s}`);
    try {
      meadow(w, r);
      return w;
    } catch {
      /* try the next */
    }
  }
  throw new Error('no island');
}

const w4 = world(4);

describe('shops and goods', () => {
  it('a grown house next to wheat opens a bakery that bakes bread', () => {
    const sim = new Sim(w4);
    rich(sim);
    const [x, y] = meadow(w4, 4);
    expect(sim.plant(x, y, 'wood')).toBe('ok');
    expect(sim.plant(x + 1, y, 'wheat')).toBe('ok');
    expect(sim.plant(x, y + 1, 'wheat')).toBe('ok');
    ripen(sim);
    run(sim, 1.2);
    const shop = sim.shops.shopAt(sim.idx(x, y));
    expect(shop?.id).toBe('bakery');
    // Keep everything watered while the oven works.
    for (let i = 0; i < 6; i++) {
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [0, 1],
      ])
        sim.water(x + dx!, y + dy!);
      skip(sim, 30);
    }
    expect(sim.shops.goods.bread).toBeGreaterThan(0);
  });
});

describe('village projects', () => {
  it('builds a fountain phase by phase and it waters nearby houses', () => {
    const sim = new Sim(w4);
    rich(sim);
    sim.village.level = 2;
    const [x, y] = meadow(w4, 4);
    expect(sim.projects.canStart('market')).toBe('level');
    expect(sim.projects.start('fountain', x, y)).toBe('ok');
    expect(sim.plant(x, y, 'stone')).toBe('occupied');
    expect(sim.projects.start('belltower', x + 2, y)).toBe('busy');
    for (let i = 0; i < 3; i++) expect(sim.projects.donate()).toBeGreaterThan(0);
    expect(sim.projects.done('fountain')).toBe(true);
    // A house three tiles away now has water without any pond.
    expect(sim.plant(x + 3, y, 'wood')).toBe('ok');
    ripen(sim);
    run(sim, 1.2);
    const house = sim.hood.houses.get(sim.idx(x + 3, y))!;
    expect(house.missing).not.toContain('water');
  });
});

describe('paths', () => {
  it('a path carries a pond to a house at the other end', () => {
    const sim = new Sim(w4);
    rich(sim);
    const [x, y] = meadow(w4, 4);
    // House at one end, pond at the other, five tiles apart.
    expect(sim.plant(x - 4, y, 'wood')).toBe('ok');
    expect(sim.plant(x + 4, y + 1, 'water')).toBe('ok');
    ripen(sim);
    run(sim, 1.2);
    expect(sim.hood.houses.get(sim.idx(x - 4, y))!.missing).toContain('water');
    for (let k = -3; k <= 4; k++) expect(sim.paths.lay(x + k, y)).toBe('ok');
    expect(sim.plant(x, y, 'stone')).toBe('occupied');
    run(sim, 1.2);
    expect(sim.hood.houses.get(sim.idx(x - 4, y))!.missing).not.toContain('water');
    // Lifting a stretch breaks the link.
    expect(sim.paths.lift(x, y)).toBe(true);
    run(sim, 1.2);
    expect(sim.hood.houses.get(sim.idx(x - 4, y))!.missing).toContain('water');
  });
});

describe('animals', () => {
  it('a fox comes to the wheat, stays in the album, and leaves gifts', () => {
    const sim = new Sim(w4);
    rich(sim);
    const [x, y] = meadow(w4, 4);
    for (let k = 0; k < 4; k++) expect(sim.plant(x + k, y, 'wheat')).toBe('ok');
    ripen(sim);
    const before = sim.pouch.wheat;
    skip(sim, 260);
    expect(sim.animals.animals.has('fox')).toBe(true);
    expect(sim.animals.present('fox')).toBe(true);
    skip(sim, Math.round(DAY_SECONDS * 2.4));
    expect(sim.pouch.wheat).toBeGreaterThan(before);
    // Saved and loaded, it is still there.
    const copy = new Sim(w4);
    copy.load(sim.save());
    expect(copy.animals.animals.has('fox')).toBe(true);
  });
});

describe('named villagers', () => {
  it('Nina moves in, and her first wish is met by a pond nearby', () => {
    const sim = new Sim(w4);
    rich(sim);
    sim.village.level = 2;
    const [x, y] = meadow(w4, 4);
    expect(sim.plant(x, y, 'wood')).toBe('ok');
    ripen(sim);
    skip(sim, 2);
    const nina = sim.folk.residents.get('nina');
    expect(nina?.house).toBe(sim.idx(x, y));
    skip(sim, 12);
    expect(sim.folk.current(nina!)?.ask.type).toBe('near');
    expect(sim.plant(x + 1, y + 1, 'water')).toBe('ok');
    ripen(sim);
    skip(sim, 2);
    expect(nina!.chapter).toBe(1);
  });
});

describe('ancient plants', () => {
  it('a tree becomes monumental after many days and gets an herbarium page', () => {
    const sim = new Sim(w4);
    rich(sim);
    const [x, y] = meadow(w4, 4);
    expect(sim.plant(x, y, 'tree')).toBe('ok');
    ripen(sim);
    skip(sim, ANCIENT_DAYS * DAY_SECONDS + 5);
    expect(sim.plantAt(x, y)!.ancient).toBe(true);
    expect(sim.wonders.herb.has('ancient:tree')).toBe(true);
  });
});
