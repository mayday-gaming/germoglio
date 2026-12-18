import { describe, expect, it } from 'vitest';
import { clockAt, DAY_SECONDS, SEASON_DAYS, TICKS_PER_SECOND, weatherKind } from '../src/sim/clock';
import { Sim } from '../src/sim/sim';
import { isWater, tileAt } from '../src/world/island';
import { createWorld } from '../src/world/world';

const T = (seconds: number) => Math.round(seconds * TICKS_PER_SECOND);

describe('world clock', () => {
  it('starts in the morning and cycles through day and night', () => {
    const c0 = clockAt(0, 1);
    expect(c0.daylight).toBeGreaterThan(0.9);
    expect(c0.day).toBe(1);
    let sawNight = false;
    for (let s = 0; s < DAY_SECONDS; s += 5) if (clockAt(T(s), 1).daylight === 0) sawNight = true;
    expect(sawNight).toBe(true);
    expect(clockAt(T(DAY_SECONDS), 1).day).toBe(2);
  });

  it('walks through the four seasons', () => {
    const seen = new Set<string>();
    for (let d = 0; d < SEASON_DAYS * 4; d++) seen.add(clockAt(T(d * DAY_SECONDS), 3).season);
    expect([...seen]).toEqual(['spring', 'summer', 'autumn', 'winter']);
  });

  it('never snows in summer and never rains forever', () => {
    for (let c = 0; c < 500; c++) expect(weatherKind(c, 'summer', 9)).not.toBe('snow');
    const kinds = new Set(Array.from({ length: 200 }, (_, c) => weatherKind(c, 'spring', 9)));
    expect(kinds.size).toBeGreaterThan(2);
  });

  it('fades weather in and out smoothly', () => {
    const at = (s: number) => clockAt(T(s), 5).weather.intensity;
    for (let s = 0; s < 1200; s += 0.5) expect(Math.abs(at(s + 0.05) - at(s))).toBeLessThan(0.02);
  });
});

describe('clock in the simulation', () => {
  const island = createWorld('K7Q2-9XMB');

  it('rain makes the land wetter', () => {
    const sim = new Sim(island);
    // Find a rainy moment and compare moisture with the same island in a dry chunk.
    let rainy = -1;
    for (let c = 0; c < 400 && rainy < 0; c++) {
      const s = c * 150 + 75;
      const k = clockAt(T(s), sim.seed);
      if (k.weather.kind === 'rain' && k.weather.intensity > 0.5) rainy = s;
    }
    expect(rainy).toBeGreaterThan(0);
    const land = island.tiles.findIndex((t) => !isWater(t.kind));
    sim.tick = T(rainy - 40);
    for (let i = 0; i < T(40); i++) sim.step(0.05);
    expect(sim.moisture[land]!).toBeGreaterThan(sim.base[land]! + 0.1);
  });

  it('glass grows slower at night', () => {
    const sim = new Sim(island);
    let x = 0;
    let y = 0;
    for (let i = 0; i < island.tiles.length; i++)
      if (tileAt(island, i % island.size, Math.floor(i / island.size))!.kind === 'grass') {
        x = i % island.size;
        y = Math.floor(i / island.size);
        break;
      }
    sim.plant(x, y, 'glass');
    const p = sim.plantAt(x, y)!;
    sim.clock = { ...sim.clock, daylight: 1 };
    const day = sim.growthFactor(p);
    sim.clock = { ...sim.clock, daylight: 0 };
    expect(sim.growthFactor(p)).toBeLessThan(day * 0.5);
  });
});
