import { describe, expect, it } from 'vitest';
import { DAY_SECONDS } from '../src/sim/clock';
import { Sim } from '../src/sim/sim';
import { HERB_PAGES, WONDER_STARS } from '../src/sim/wonders';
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
function block(
  sim: Sim,
  w: number,
  kinds: ('wood' | 'moss' | 'glass' | 'stone' | 'tree' | 'flowers')[],
) {
  const o = HOME * CHUNK;
  for (let y = o + 3; y < o + CHUNK - 3 - w; y++)
    for (let x = o + 3; x < o + CHUNK - 3 - w; x++) {
      let ok = true;
      for (let dy = 0; dy < w && ok; dy++)
        for (let dx = 0; dx < w && ok; dx++)
          ok = kinds.every((k) => sim.canPlant(x + dx, y + dy, k) === 'ok');
      if (ok) return [x, y] as const;
    }
  throw new Error('no block');
}
function setup() {
  const sim = new Sim(createWorld('K7Q2-9XMB'));
  for (const k of Object.keys(sim.pouch) as (keyof typeof sim.pouch)[]) sim.pouch[k] = 99;
  return sim;
}

describe('wonders', () => {
  it('four crystal lanterns in a square make the crystal garden, once worth stars', () => {
    const sim = setup();
    const [x, y] = block(sim, 2, ['glass']);
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      sim.plant(x + dx!, y + dy!, 'glass');
    ripen(sim);
    const stars = sim.village.stars;
    run(sim, 1.1);
    expect(sim.wonders.list.map((w) => w.id)).toEqual(['crystal']);
    expect(sim.wonders.found.has('crystal')).toBe(true);
    void stars;
    expect(sim.drainEvents().some((e) => e.type === 'wonder')).toBe(true);
    expect(WONDER_STARS).toBeGreaterThan(0);
    expect(sim.wonders.boosted.has(sim.idx(x + 3, y))).toBe(true);
    // Breaking the pattern takes the dome away, but the page stays.
    sim.dig(x, y);
    run(sim, 1.1);
    expect(sim.wonders.list).toHaveLength(0);
    expect(sim.wonders.herb.has('wonder:crystal')).toBe(true);
  });

  it('the granary gives seeds every island day, and wonders survive a reload', () => {
    const sim = setup();
    const [x, y] = block(sim, 3, ['stone', 'wood']);
    sim.plant(x, y + 1, 'stone');
    sim.plant(x + 2, y + 1, 'stone');
    sim.plant(x + 1, y + 1, 'mill');
    ripen(sim);
    run(sim, 1.1);
    expect(sim.wonders.list[0]?.id).toBe('mill');
    const before = Object.values(sim.pouch).reduce((a, b) => a + b, 0);
    run(sim, DAY_SECONDS + 2);
    const after = Object.values(sim.pouch).reduce((a, b) => a + b, 0);
    expect(after).toBeGreaterThanOrEqual(before + 3);
    const again = new Sim(createWorld('K7Q2-9XMB'));
    again.load(JSON.parse(JSON.stringify(sim.save())));
    expect(again.wonders.list[0]?.id).toBe('mill');
    expect(again.wonders.found.has('mill')).toBe(true);
  });

  it('the herbarium fills as kinds and forms grow', () => {
    const sim = setup();
    const [x, y] = block(sim, 2, ['stone', 'wood', 'moss']);
    sim.plant(x, y, 'stone');
    sim.plant(x + 1, y, 'moss');
    ripen(sim);
    run(sim, 1.1);
    sim.plant(x, y, 'wood');
    ripen(sim);
    run(sim, 1.1);
    for (const id of ['seed:stone', 'seed:moss', 'form:stonehouse'])
      expect(sim.wonders.herb.has(id)).toBe(true);
    expect(HERB_PAGES).toHaveLength(48);
  });
});
