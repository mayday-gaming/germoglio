import { landStage } from '../src/sim/journey';
import { describe, expect, it } from 'vitest';
import { revealThreshold } from '../src/sim/data/progress';
import { planExpedition } from '../src/sim/expedition';
import { Sim } from '../src/sim/sim';
import { generateIsland, isWater, tileAt } from '../src/world/island';
import {
  CHUNK,
  chunkKey,
  chunkXY,
  createWorld,
  frontier,
  HOME,
  revealChunk,
} from '../src/world/world';

const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) sim.step(0.05);
};
const ripen = (sim: Sim) => {
  for (let k = 0; k < 5; k++) {
    for (const p of sim.plants.values()) if (p.stage < 3) p.progress = 1;
    sim.step(0.05);
  }
};

describe('chunked world', () => {
  it('keeps the original island in the home chunk', () => {
    const world = createWorld('K7Q2-9XMB');
    const isl = generateIsland('K7Q2-9XMB', CHUNK);
    for (let y = 0; y < CHUNK; y += 3)
      for (let x = 0; x < CHUNK; x += 3)
        expect(tileAt(world, x + HOME * CHUNK, y + HOME * CHUNK)).toEqual(tileAt(isl, x, y));
    expect(frontier(world)).toHaveLength(4);
  });

  it('reveals islets that never touch their chunk edges, with shallows toward the parent', () => {
    for (const biome of ['meadow', 'cliffs', 'marsh', 'birch', 'snowy'] as const) {
      const world = createWorld('WORLD-1');
      const [cx, cy] = [HOME + 1, HOME];
      revealChunk(world, cx, cy, biome, [HOME, HOME]);
      let land = 0;
      for (let y = cy * CHUNK; y < (cy + 1) * CHUNK; y++)
        for (let x = cx * CHUNK; x < (cx + 1) * CHUNK; x++) {
          const t = tileAt(world, x, y)!;
          if (!isWater(t.kind)) {
            land++;
            const lx = x - cx * CHUNK;
            const ly = y - cy * CHUNK;
            expect(lx >= 2 && ly >= 2 && lx < CHUNK - 2 && ly < CHUNK - 2).toBe(true);
          }
        }
      expect(land, biome).toBeGreaterThan(60);
      // The border column between the chunks now has shallow water.
      let shallow = 0;
      for (let y = cy * CHUNK; y < (cy + 1) * CHUNK; y++)
        if (tileAt(world, cx * CHUNK, y)!.kind === 'water') shallow++;
      expect(shallow, biome).toBeGreaterThan(0);
    }
  });
});

describe('new lands', () => {
  const grow = (sim: Sim) => {
    for (const k of Object.keys(sim.pouch) as (keyof typeof sim.pouch)[]) sim.pouch[k] = 99;
    const isl = sim.island;
    let planted = 0;
    for (let y = HOME * CHUNK; y < (HOME + 1) * CHUNK && planted < 14; y += 2)
      for (let x = HOME * CHUNK; x < (HOME + 1) * CHUNK && planted < 14; x += 2) {
        const t = tileAt(isl, x, y)!;
        if (t.kind === 'grass' && sim.plant(x, y, 'stone') === 'ok') planted++;
      }
    ripen(sim);
  };

  it('opens a new land only when you set sail, after meeting its needs', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    expect(sim.progress()).toBe(0);
    expect(sim.nextLand()).not.toBeNull();
    // The journey must have reached the stage of the first land.
    expect(planExpedition(sim).reqs[0]!.id).toBe('stage');
    sim.journey.stage = landStage(0);
    // Not lively enough yet: nothing happens, even with time.
    expect(sim.explore()).toBe(false);
    grow(sim);
    expect(sim.vitality()).toBeGreaterThanOrEqual(revealThreshold(0));
    run(sim, 2);
    // Lively enough, but the fog stays until you decide to sail.
    expect(sim.reveals).toHaveLength(0);
    expect(sim.drainEvents().some((e) => e.type === 'expeditionReady')).toBe(true);
    const plan = planExpedition(sim);
    expect(plan.ready).toBe(true);
    const pouchBefore = { ...sim.pouch };
    expect(sim.explore()).toBe(true);
    const ev = sim.drainEvents().find((e) => e.type === 'revealed');
    expect(ev).toBeDefined();
    if (ev?.type !== 'revealed') return;
    expect(sim.island.revealed.size).toBe(2);
    for (const [k, n] of Object.entries(ev.gift))
      expect(sim.pouch[k as keyof typeof sim.pouch]).toBe(
        pouchBefore[k as keyof typeof sim.pouch] +
          n -
          (plan.supplies[k as keyof typeof plan.supplies] ?? 0),
      );
    expect(sim.reveals).toHaveLength(1);
    expect(sim.nextThreshold()).toBe(revealThreshold(1));
    // The second land needs a pier to sail from.
    expect(planExpedition(sim).reqs.map((r) => r.id)).toContain('pier');
  });

  it('rebuilds the same world from a save', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    grow(sim);
    run(sim, 2);
    const save = JSON.parse(JSON.stringify(sim.save()));
    const copy = new Sim(createWorld('K7Q2-9XMB'));
    expect(copy.load(save)).toBe(true);
    expect([...copy.island.revealed.entries()]).toEqual([...sim.island.revealed.entries()]);
    expect(copy.island.tiles).toEqual(sim.island.tiles);
    expect(copy.plants.size).toBe(sim.plants.size);
  });

  it('moves old single-island saves into the home chunk', () => {
    const v2 = {
      v: 2 as const,
      seedCode: 'K7Q2-9XMB',
      tick: 100,
      plants: [
        { kind: 'moss' as const, gx: 20, gy: 21, stage: 3, progress: 0, variant: 1, gen: 0 },
      ],
      pouch: { moss: 5 },
      wet: Array.from({ length: 44 * 44 }, (_, i) => (i === 21 * 44 + 20 ? 0.5 : 0)),
      pollen: [[21 * 44 + 20, { kind: 'moss' as const, born: 90 }]] as [
        number,
        { kind: 'moss'; born: number },
      ][],
      discovered: [],
    };
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    expect(sim.load(v2)).toBe(true);
    const gx = 20 + HOME * CHUNK;
    const gy = 21 + HOME * CHUNK;
    expect(sim.plantAt(gx, gy)?.kind).toBe('moss');
    expect(sim.wet[sim.idx(gx, gy)]).toBeCloseTo(0.5);
    expect(sim.pollen.has(sim.idx(gx, gy))).toBe(true);
  });

  it('chooses the next land deterministically', () => {
    const a = new Sim(createWorld('SAME-SEED')).nextLand();
    const b = new Sim(createWorld('SAME-SEED')).nextLand();
    expect(a).toEqual(b);
    expect(chunkXY(chunkKey(a!.cx, a!.cy))).toEqual([a!.cx, a!.cy]);
  });
});
