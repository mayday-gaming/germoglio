import { describe, expect, it } from 'vitest';
import { DAY_SECONDS } from '../src/sim/clock';
import { Sim } from '../src/sim/sim';
import { SPECIAL_BIOMES } from '../src/world/biomes';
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

describe('harbor', () => {
  it('a boat comes to a pier, offers two trades and swaps seeds', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    for (const k of Object.keys(sim.pouch) as (keyof typeof sim.pouch)[]) sim.pouch[k] = 20;
    const o = HOME * CHUNK;
    let pier: [number, number] | null = null;
    for (let y = o; y < o + CHUNK && !pier; y++)
      for (let x = o; x < o + CHUNK && !pier; x++) {
        const d = sim.pierDir(x, y);
        if (d && sim.canPlant(x, y, 'wood') === 'ok' && sim.isWaterTile(x + d[0] * 2, y + d[1] * 2))
          pier = [x, y];
      }
    expect(pier).not.toBeNull();
    sim.plant(pier![0], pier![1], 'wood');
    ripen(sim);
    expect(sim.plantAt(pier![0], pier![1])!.form).toBe('pier');
    run(sim, DAY_SECONDS * 0.6);
    const v = sim.harbor.visit!;
    expect(v).toBeTruthy();
    expect(v.offers).toHaveLength(2);
    const offer = v.offers[0]!;
    const [gk, gn] = Object.entries(offer.give)[0]!;
    const [rk, rn] = Object.entries(offer.get)[0]!;
    const before = { ...sim.pouch };
    expect(sim.harbor.trade(0)).toBe(true);
    expect(sim.pouch[gk as 'stone']).toBe(before[gk as 'stone'] - gn!);
    expect(sim.pouch[rk as 'stone']).toBe(before[rk as 'stone'] + rn!);
    expect(sim.harbor.trade(1)).toBe(false);
    expect(sim.stats.trades).toBe(1);
    run(sim, 40);
    expect(sim.harbor.visit).toBeNull();
  });

  it('the third land is always a special island', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    for (const k of Object.keys(sim.pouch) as (keyof typeof sim.pouch)[]) sim.pouch[k] = 99;
    (sim as unknown as { vitality: () => number }).vitality = () => 1e9;
    for (let i = 0; i < 3; i++) (sim as unknown as { revealNext: () => void }).revealNext();
    expect(sim.reveals).toHaveLength(3);
    expect(SPECIAL_BIOMES).toContain(sim.reveals[2]!.biome);
  });
});
