import { describe, expect, it } from 'vitest';
import { SEEDS, type SeedKind } from '../src/sim/data/seeds';
import { Sim } from '../src/sim/sim';
import { isWater, tileAt } from '../src/world/island';
import { createWorld } from '../src/world/world';

const island = createWorld('K7Q2-9XMB');

/** Land tiles that accept a given seed, sorted for stable tests. */
function spots(kind: SeedKind) {
  const out: [number, number][] = [];
  for (let y = 0; y < island.size; y++)
    for (let x = 0; x < island.size; x++) {
      const t = tileAt(island, x, y)!;
      if (!isWater(t.kind) && SEEDS[kind].soil.includes(t.kind)) out.push([x, y]);
    }
  return out;
}

const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) sim.step(0.05);
};

describe('simulation', () => {
  it('plants only on valid, free soil and spends seeds', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    const [x, y] = spots('moss')[0]!;
    const before = sim.pouch.moss;
    expect(sim.plant(x, y, 'moss')).toBe('ok');
    expect(sim.pouch.moss).toBe(before - 1);
    expect(sim.plant(x, y, 'wood')).toBe('occupied');
    expect(sim.plant(0, 0, 'wood')).toBe('water');
    const rock = spots('stone').find(([a, b]) => tileAt(island, a, b)!.kind === 'rock');
    if (rock) expect(sim.plant(rock[0], rock[1], 'moss')).toBe('soil');
  });

  it('grows plants through all stages and gives seeds back', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    const [x, y] = spots('water')[10]!;
    sim.plant(x, y, 'water');
    run(sim, 60);
    const p = sim.plants.get(sim.idx(x, y))!;
    expect(p.stage).toBe(3);
    // Quests and achievements may add more on top.
    expect(sim.pouch.water).toBeGreaterThanOrEqual(3 - 1 + SEEDS.water.reward);
  });

  it('grows faster with water', () => {
    const [x, y] = spots('moss')[20]!;
    const dry = new Sim(createWorld('K7Q2-9XMB'));
    const wet = new Sim(createWorld('K7Q2-9XMB'));
    dry.plant(x, y, 'moss');
    wet.plant(x, y, 'moss');
    for (let i = 0; i < 200; i++) {
      if (i % 40 === 0) wet.water(x, y);
      dry.step(0.05);
      wet.step(0.05);
    }
    const a = dry.plants.get(dry.idx(x, y))!;
    const b = wet.plants.get(wet.idx(x, y))!;
    expect(b.stage + b.progress).toBeGreaterThanOrEqual(a.stage + a.progress);
  });

  it('watering raises moisture, which then fades', () => {
    // Compared with an untouched twin, so rain and seasons don't matter.
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    const twin = new Sim(createWorld('K7Q2-9XMB'));
    const [x, y] = spots('stone')[5]!;
    const i = sim.idx(x, y);
    sim.water(x, y);
    run(sim, 8);
    run(twin, 8);
    expect(sim.moisture[i]! - twin.moisture[i]!).toBeGreaterThan(0.2);
    run(sim, 200);
    run(twin, 200);
    expect(sim.moisture[i]! - twin.moisture[i]!).toBeLessThan(0.05);
  });

  it('is deterministic for the same actions', () => {
    const script = (sim: Sim) => {
      spots('moss')
        .slice(0, 6)
        .forEach(([x, y], k) => sim.plant(x, y, (['moss', 'wood', 'water'] as const)[k % 3]!));
      run(sim, 240);
      const { savedAt: _ignored, ...rest } = sim.save();
      void _ignored;
      return rest;
    };
    expect(script(new Sim(createWorld('K7Q2-9XMB')))).toEqual(
      script(new Sim(createWorld('K7Q2-9XMB'))),
    );
  });

  it('round-trips through save and load', () => {
    const a = new Sim(createWorld('K7Q2-9XMB'));
    const [x, y] = spots('wood')[3]!;
    a.plant(x, y, 'wood');
    a.water(x, y);
    run(a, 30);
    const b = new Sim(createWorld('K7Q2-9XMB'));
    expect(b.load(JSON.parse(JSON.stringify(a.save())))).toBe(true);
    expect(b.plants.get(b.idx(x, y))).toEqual(a.plants.get(a.idx(x, y)));
    expect(b.pouch).toEqual(a.pouch);
  });

  it('lets mature moss sow itself nearby, but not forever', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    const [x, y] = spots('moss')[40]!;
    sim.plant(x, y, 'moss');
    for (let k = 0; k < 30; k++) {
      sim.water(x, y);
      run(sim, 20);
    }
    const moss = [...sim.plants.values()].filter((p) => p.kind === 'moss');
    expect(moss.length).toBeGreaterThan(1);
    expect(Math.max(...moss.map((p) => p.gen))).toBeLessThanOrEqual(2);
  });
});
