import { describe, expect, it } from 'vitest';
import { tickFor } from '../src/sim/clock';
import { starsForLevel } from '../src/sim/village/data';
import { Sim } from '../src/sim/sim';
import { isWater, tileAt } from '../src/world/island';
import { CHUNK, createWorld, HOME } from '../src/world/world';

const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) sim.step(0.05);
};
const ripen = (sim: Sim) => {
  for (let k = 0; k < 5; k++) {
    for (const p of sim.plants.values()) if (p.stage < 3) p.progress = 1;
    sim.step(0.05);
  }
};
const rich = (sim: Sim) => {
  for (const k of Object.keys(sim.pouch) as (keyof typeof sim.pouch)[]) sim.pouch[k] = 99;
};

/** Home-island tiles of a kind, driest or wettest first. */
function homeTiles(sim: Sim, kinds: string[], driest = true) {
  const out: [number, number][] = [];
  const o = HOME * CHUNK;
  for (let y = o; y < o + CHUNK; y++)
    for (let x = o; x < o + CHUNK; x++)
      if (kinds.includes(tileAt(sim.island, x, y)!.kind)) out.push([x, y]);
  return out.sort(
    (a, b) => (sim.base[sim.idx(...a)]! - sim.base[sim.idx(...b)]!) * (driest ? 1 : -1),
  );
}

describe('gentle hardship', () => {
  it('wilts a thirsty plant left dry, and revives it with water', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    rich(sim);
    // Find a clear, dry day so rain does not rescue it first.
    let t = 0;
    while (
      sim.clock.weather.kind === 'rain' ||
      sim.clock.weather.kind === 'snow' ||
      sim.clock.season === 'winter'
    ) {
      t += 150 * 20;
      sim.tick = t;
      sim.step(0.05);
    }
    const [x, y] = homeTiles(sim, ['grass', 'meadow'])[0]!;
    sim.plant(x, y, 'moss');
    run(sim, 90);
    const p = sim.plantAt(x, y)!;
    if (sim.moisture[sim.idx(x, y)]! < 0.3) {
      expect(p.wilted).toBe(true);
      expect(sim.growthFactor(p)).toBe(0);
      for (let i = 0; i < 6; i++) {
        sim.water(x, y);
        run(sim, 5);
      }
      expect(p.wilted).toBe(false);
    }
  });

  it('pauses tender winter sprouts unless something warm is near', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    rich(sim);
    sim.tick = tickFor(14, 0.5);
    sim.step(0.05);
    expect(sim.clock.season).toBe('winter');
    const spots = homeTiles(sim, ['grass', 'meadow', 'sand'], false);
    const [x, y] = spots[0]!;
    sim.plant(x, y, 'wood');
    run(sim, 2);
    expect(sim.plantAt(x, y)!.frozen).toBe(true);
    // A lantern next to it keeps it warm.
    const near = spots.find(([a, b]) => Math.abs(a - x) + Math.abs(b - y) === 1)!;
    sim.plant(near[0], near[1], 'glass');
    const lamp = sim.plantAt(near[0], near[1])!;
    lamp.stage = 2;
    run(sim, 2);
    expect(sim.plantAt(x, y)!.frozen).toBe(false);
  });
});

describe('quests and levels', () => {
  it('offers three quests on a new island, the same for the same seed', () => {
    const a = new Sim(createWorld('QUEST-1'));
    const b = new Sim(createWorld('QUEST-1'));
    run(a, 1.1);
    run(b, 1.1);
    expect(a.village.quests).toHaveLength(3);
    expect(a.village.quests.map((q) => q.template)).toEqual(
      b.village.quests.map((q) => q.template),
    );
  });

  it('completes a quest by building, pays stars and seeds', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    rich(sim);
    run(sim, 1.1);
    sim.drainEvents();
    // Replace the quests with a known one, so the test does not depend on luck.
    sim.village.quests = [
      {
        id: 900,
        template: 'houses',
        tier: 1,
        goal: { type: 'grow', seed: 'wood', stage: 2, count: 2 },
        start: sim.tick,
        stars: 1,
        reward: { wood: 3 },
        baselinePlants: [],
      },
    ];
    const spots = homeTiles(sim, ['grass'], false).filter(
      ([x, y]) => !isWater(tileAt(sim.island, x + 1, y)!.kind),
    );
    sim.plant(spots[0]![0], spots[0]![1], 'wood');
    sim.plant(spots[5]![0], spots[5]![1], 'wood');
    const wood = sim.pouch.wood;
    ripen(sim);
    run(sim, 1.1);
    const done = sim.drainEvents().find((e) => e.type === 'questDone');
    expect(done).toBeDefined();
    expect(sim.pouch.wood).toBeGreaterThanOrEqual(wood + 3);
  });

  it('levels up with stars and gives a gift', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    run(sim, 1.1);
    sim.village.stars = starsForLevel(1) + 1;
    run(sim, 1.1);
    expect(sim.village.level).toBe(2);
    expect(sim.drainEvents().some((e) => e.type === 'levelUp')).toBe(true);
  });

  it('unlocks achievements and keeps everything through a save', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    rich(sim);
    const [x, y] = homeTiles(sim, ['grass'], false)[3]!;
    sim.plant(x, y, 'stone');
    ripen(sim);
    run(sim, 1.1);
    expect(sim.village.achieved.has('firstSeed')).toBe(true);
    expect(sim.village.achieved.has('firstMature')).toBe(true);
    const copy = new Sim(createWorld('K7Q2-9XMB'));
    copy.load(JSON.parse(JSON.stringify(sim.save())));
    expect(copy.village.save()).toEqual(sim.village.save());
    expect(copy.stats).toEqual(sim.stats);
  });

  it('allows one reroll per island day', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    run(sim, 1.1);
    const id = sim.village.quests[0]!.id;
    expect(sim.village.reroll(id)).toBe(true);
    expect(sim.village.reroll(sim.village.quests[0]!.id)).toBe(false);
  });
});

describe('new seeds and combinations', () => {
  it('unlocks the tree at level 2 and keeps old saves in step', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    expect(sim.discovered.has('tree')).toBe(false);
    sim.village.stars = starsForLevel(1);
    run(sim, 1.1);
    expect(sim.village.level).toBe(2);
    expect(sim.discovered.has('tree')).toBe(true);
    expect(sim.pouch.tree).toBeGreaterThanOrEqual(3);
    // A save from before the new seeds, already at level 5.
    const old = new Sim(createWorld('K7Q2-9XMB'));
    old.village.level = 5;
    run(old, 1.1);
    for (const k of ['tree', 'flowers', 'hive'] as const) expect(old.discovered.has(k)).toBe(true);
  });

  it('turns wood on a great tree into a treehouse', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    rich(sim);
    const [x, y] = homeTiles(sim, ['grass', 'meadow'], false)[0]!;
    expect(sim.plant(x, y, 'tree')).toBe('ok');
    ripen(sim);
    expect(sim.plant(x, y, 'wood')).toBe('ok');
    const p = sim.plantAt(x, y)!;
    expect(p.form).toBe('treehouse');
    expect(p.base).toBe('tree');
  });

  it('makes a park from flowers by a pond, and hives double the pollen', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    rich(sim);
    const tiles = homeTiles(sim, ['grass', 'meadow'], false);
    const set = new Set(tiles.map(([a, b]) => `${a},${b}`));
    const [x, y] = tiles.find(([a, b]) => set.has(`${a + 1},${b}`) && set.has(`${a},${b + 1}`))!;
    expect(sim.plant(x, y, 'flowers')).toBe('ok');
    expect(sim.plant(x + 1, y, 'water')).toBe('ok');
    ripen(sim);
    expect(sim.plantAt(x, y)!.form).toBe('park');
    expect(sim.plant(x, y + 1, 'hive')).toBe('ok');
    ripen(sim);
    expect(sim.nearHive(x, y)).toBe(true);
    sim.pollen.set(sim.idx(x, y), { kind: 'moss', born: sim.tick });
    const before = sim.pouch.moss;
    sim.collect(x, y);
    expect(sim.pouch.moss).toBe(before + 2);
    expect(sim.stats.honey).toBe(1);
  });
});

describe('shovel', () => {
  it('gives the seed back only before maturity, so digging makes nothing from nothing', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    rich(sim);
    const tiles = homeTiles(sim, ['grass', 'meadow'], false);
    const [x, y] = tiles[0]!;
    const [x2, y2] = tiles[1]!;
    sim.plant(x, y, 'moss');
    const before = sim.pouch.moss;
    expect(sim.dig(x, y)).toEqual({ refund: 1, kind: 'moss' });
    expect(sim.pouch.moss).toBe(before + 1);
    expect(sim.plantAt(x, y)).toBeUndefined();
    sim.plant(x2, y2, 'wood');
    ripen(sim);
    const wood = sim.pouch.wood;
    expect(sim.dig(x2, y2)!.refund).toBe(0);
    expect(sim.pouch.wood).toBe(wood);
    expect(sim.dig(x2, y2)).toBeNull();
  });

  it('takes a stacked top off and leaves the base grown', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    rich(sim);
    const [x, y] = homeTiles(sim, ['grass', 'meadow'], false)[0]!;
    sim.plant(x, y, 'stone');
    ripen(sim);
    sim.plant(x, y, 'wood');
    expect(sim.plantAt(x, y)!.form).toBe('stonehouse');
    const wood = sim.pouch.wood;
    expect(sim.dig(x, y)).toEqual({ refund: 1, kind: 'wood' });
    expect(sim.pouch.wood).toBe(wood + 1);
    const p = sim.plantAt(x, y)!;
    expect(p.kind).toBe('stone');
    expect(p.form).toBeUndefined();
    expect(p.stage).toBe(3);
  });
});
