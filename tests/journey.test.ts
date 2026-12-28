import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/sim/journey';
import { Sim } from '../src/sim/sim';
import { CHUNK, createWorld, HOME } from '../src/world/world';

const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) sim.step(0.05);
};

describe('journey', () => {
  it('starts at the first stage and completes it by planting, watering and growing', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    expect(sim.journey.stage).toBe(0);
    const o = HOME * CHUNK;
    let n = 0;
    for (let y = o + 10; y < o + 30 && n < 3; y++)
      for (let x = o + 10; x < o + 30 && n < 3; x++) if (sim.plant(x, y, 'stone') === 'ok') n++;
    const first = [...sim.plants.values()][0]!;
    sim.water(first.gx, first.gy);
    for (let i = 0; i < 4; i++) {
      for (const p of sim.plants.values()) if (p.stage < 3) p.progress = 1;
      sim.step(0.05);
    }
    const stars = sim.village.stars;
    run(sim, 1.2);
    const ev = sim.drainEvents().find((e) => e.type === 'stageDone');
    expect(ev).toBeDefined();
    expect(sim.journey.stage).toBe(1);
    expect(sim.village.stars).toBeGreaterThanOrEqual(stars + STAGES[0]!.stars);
  });

  it('keeps its place through a save, and old saves skip what is already done', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    sim.journey.stage = 4;
    const again = new Sim(createWorld('K7Q2-9XMB'));
    again.load(JSON.parse(JSON.stringify(sim.save())));
    expect(again.journey.stage).toBe(4);
    const old = JSON.parse(JSON.stringify(sim.save()));
    delete old.journey;
    old.stats.planted = 10;
    old.stats.watered = 3;
    old.stats.matured = 5;
    const fromOld = new Sim(createWorld('K7Q2-9XMB'));
    fromOld.load(old);
    expect(fromOld.journey.stage).toBe(1);
  });
});
