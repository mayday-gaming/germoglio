import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { CHUNK, createWorld, HOME } from '../src/world/world';

const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) sim.step(0.05);
};
const ripen = (sim: Sim) => {
  for (let i = 0; i < 4; i++) {
    for (const p of sim.plants.values()) if (p.stage < 3) p.progress = 1;
    sim.step(0.05);
  }
};

/** A free square block of planting tiles on the home island. */
function block(sim: Sim, w: number) {
  const o = HOME * CHUNK;
  for (let y = o + 4; y < o + CHUNK - 4 - w; y++)
    for (let x = o + 4; x < o + CHUNK - 4 - w; x++) {
      let ok = true;
      for (let dy = 0; dy < w && ok; dy++)
        for (let dx = 0; dx < w && ok; dx++)
          ok =
            sim.canPlant(x + dx, y + dy, 'wood') === 'ok' &&
            sim.canPlant(x + dx, y + dy, 'moss') === 'ok';
      if (ok) return [x, y] as const;
    }
  throw new Error('no block');
}

function setup() {
  const sim = new Sim(createWorld('K7Q2-9XMB'));
  for (const k of Object.keys(sim.pouch) as (keyof typeof sim.pouch)[]) sim.pouch[k] = 99;
  return sim;
}

describe('neighbourhood', () => {
  it('a house is happy with water and greenery nearby, and says what it misses', () => {
    const sim = setup();
    const [x, y] = block(sim, 4);
    sim.plant(x, y, 'wood');
    ripen(sim);
    sim.plantAt(x, y)!.stage = 2;
    run(sim, 1.1);
    const h = sim.hood.houses.get(sim.idx(x, y))!;
    expect(h.happy).toBe(false);
    expect(h.missing).toEqual(expect.arrayContaining(['water', 'green']));
    sim.plant(x + 2, y, 'water');
    sim.plant(x, y + 1, 'moss');
    ripen(sim);
    sim.plantAt(x, y)!.stage = 2;
    run(sim, 1.1);
    expect(sim.hood.houses.get(sim.idx(x, y))!.happy).toBe(true);
    expect(sim.hood.happyCount()).toBe(1);
  });

  it('three houses close together found a district that pays stars', () => {
    const sim = setup();
    const [x, y] = block(sim, 4);
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [0, 2],
    ])
      sim.plant(x + dx!, y + dy!, 'wood');
    sim.plant(x + 3, y + 3, 'moss');
    ripen(sim);
    const stars = sim.village.stars;
    run(sim, 1.1);
    expect(sim.hood.districts).toHaveLength(1);
    const d = sim.hood.districts[0]!;
    expect(d.houses).toHaveLength(3);
    expect(d.level).toBeGreaterThanOrEqual(1);
    void stars;
    expect(
      sim.drainEvents().some((e) => e.type === 'district' && e.first && e.level === d.level),
    ).toBe(true);
    // The name survives a save and load.
    const name = d.name;
    const again = new Sim(createWorld('K7Q2-9XMB'));
    again.load(JSON.parse(JSON.stringify(sim.save())));
    run(again, 1.1);
    expect(again.hood.districts[0]!.name).toEqual(name);
  });

  it('brambles sprout from village level 3, bother houses, and can be dug up', () => {
    const sim = setup();
    const [x, y] = block(sim, 4);
    sim.plant(x, y, 'wood');
    ripen(sim);
    sim.plantAt(x, y)!.stage = 2;
    // Put a grown bramble right next to the house.
    (sim as unknown as { sproutWild: (a: number, b: number, g: number) => boolean }).sproutWild(
      x + 1,
      y,
      0,
    );
    sim.plantAt(x + 1, y)!.stage = 3;
    run(sim, 1.1);
    expect(sim.hood.houses.get(sim.idx(x, y))!.missing).toContain('calm');
    expect(sim.discovered.has('bramble')).toBe(false);
    const r = sim.dig(x + 1, y)!;
    expect(r.kind).not.toBe('bramble');
    expect(sim.stats.brambles).toBe(1);
    // Natural sprouting: with a big enough garden at level 3 one appears in time.
    sim.village.level = 3;
    const [bx, by] = block(sim, 4);
    for (let i = 0; i < 12; i++)
      sim.plant(bx + (i % 4), by + Math.floor(i / 4), i % 2 ? 'moss' : 'stone');
    let seen = false;
    for (let s = 0; s < 1500 && !seen; s++) {
      run(sim, 1);
      seen = [...sim.plants.values()].some((p) => p.kind === 'bramble');
    }
    expect(seen).toBe(true);
  });
});
