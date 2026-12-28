import { describe, expect, it } from 'vitest';
import { planExpedition } from '../src/sim/expedition';
import { landStage, STAGES, UNLOCKS } from '../src/sim/journey';
import { HERB_PAGES } from '../src/sim/wonders';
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
    for (let y = o + 10; y < o + 30 && n < 6; y++)
      for (let x = o + 10; x < o + 30 && n < 6; x++) if (sim.plant(x, y, 'stone') === 'ok') n++;
    for (const p of [...sim.plants.values()].slice(0, 3)) sim.water(p.gx, p.gy);
    for (let i = 0; i < 4; i++) {
      for (const p of sim.plants.values()) if (p.stage < 3) p.progress = 1;
      sim.step(0.05);
    }
    const stars = sim.village.stars;
    run(sim, 1.2);
    const ev = sim.drainEvents().find((e) => e.type === 'stageDone');
    expect(ev).toBeDefined();
    expect(sim.journey.stage).toBe(1);
    void stars;
    expect(ev?.type === 'stageDone' && ev.stage.stars).toBe(STAGES[0]!.stars);
  });

  it('brings new seeds stage by stage, and lands open only at their stage', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    expect(sim.discovered.has('flowers')).toBe(false);
    // Pretend the second stage is done.
    sim.journey.stage = 1;
    sim.stats.pollen = 99;
    const o = HOME * CHUNK;
    let n = 0;
    for (let y = o + 10; y < o + 30 && n < 4; y++)
      for (let x = o + 10; x < o + 30 && n < 4; x += 2) if (sim.plant(x, y, 'wood') === 'ok') n++;
    for (let i = 0; i < 4; i++) {
      for (const p of sim.plants.values()) if (p.stage < 3) p.progress = 1;
      sim.step(0.05);
    }
    run(sim, 1.2);
    expect(sim.journey.stage).toBe(2);
    expect(sim.discovered.has('flowers')).toBe(true);
    expect(sim.drainEvents().some((e) => e.type === 'unlocked' && e.kind === 'flowers')).toBe(true);
    // Every unlock is a seed that exists, once, in journey order.
    const kinds = UNLOCKS.map((u) => u.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
    expect(UNLOCKS.map((u) => u.stage)).toEqual(
      [...UNLOCKS.map((u) => u.stage)].sort((a, b) => a - b),
    );
    // Lands wait for their stage.
    expect(landStage(0)).toBeGreaterThan(0);
    expect(planExpedition(sim).reqs.find((r) => r.id === 'stage')?.done).toBe(false);
  });

  it('asks for every herbarium page at the end', () => {
    const last = STAGES[STAGES.length - 1]!;
    const herb = last.objectives.find((o) => o.type === 'herb');
    expect(herb?.type === 'herb' && herb.count).toBe(HERB_PAGES.length);
    expect(STAGES.length).toBe(24);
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
    old.journey = { stage: 9 }; // the old, shorter journey: re-checked
    const fromOld = new Sim(createWorld('K7Q2-9XMB'));
    fromOld.load(old);
    expect(fromOld.journey.stage).toBe(1);
  });
});
