import { describe, expect, it } from 'vitest';
import { tickFor } from '../src/sim/clock';
import { challengeMet, startChallenge, todaysChallenge } from '../src/sim/challenge';
import { Sim } from '../src/sim/sim';
import { CHUNK, createWorld, HOME } from '../src/world/world';

const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) sim.step(0.05);
};

describe('seasonal events', () => {
  it('a storm warns, shelters coast plants by stone towers and pays stars', () => {
    const sim = new Sim(createWorld('K7Q2-9XMB'));
    for (const k of Object.keys(sim.pouch) as (keyof typeof sim.pouch)[]) sim.pouch[k] = 30;
    sim.village.level = 2;
    // Two moss plants on the shore, one with a stone tower beside it.
    const o = HOME * CHUNK;
    const shore: [number, number][] = [];
    for (let y = o; y < o + CHUNK; y++)
      for (let x = o; x < o + CHUNK; x++)
        if (
          sim.canPlant(x, y, 'moss') === 'ok' &&
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => sim.isWaterTile(x + dx!, y + dy!))
        )
          shore.push([x, y]);
    const [a, b] = [shore[0]!, shore[shore.length - 1]!];
    sim.plant(a[0], a[1], 'moss');
    sim.plant(b[0], b[1], 'moss');
    const tower = [
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ]
      .map(([dx, dy]) => [a[0] + dx!, a[1] + dy!] as const)
      .find(([x, y]) => sim.canPlant(x, y, 'stone') === 'ok')!;
    sim.plant(tower[0], tower[1], 'stone');
    for (const p of sim.plants.values()) p.stage = 3;
    // Jump to the day before the storm (autumn, day 2 of the season = day 10).
    sim.tick = tickFor(10, 0.8);
    run(sim, 1.1);
    expect(sim.seasons.active?.kind).toBe('storm');
    expect(sim.seasons.active?.phase).toBe('warn');
    sim.tick = tickFor(11, 0.36);
    run(sim, 1.1);
    expect(sim.seasons.isOn('storm')).toBe(true);
    expect(sim.plantAt(a[0], a[1])!.battered).toBeFalsy();
    expect(sim.plantAt(b[0], b[1])!.battered).toBe(true);
    expect(sim.clock.weather.kind).toBe('rain');
    const stars = sim.village.stars;
    run(sim, 105);
    expect(sim.seasons.active).toBeNull();
    expect(sim.plantAt(b[0], b[1])!.battered).toBe(false);
    expect(sim.village.stars).toBeGreaterThan(stars);
  });
});

describe('daily challenge', () => {
  it('is the same for everyone on a day, and different the next day', () => {
    const a = todaysChallenge(new Date(2026, 11, 27, 9));
    const b = todaysChallenge(new Date(2026, 11, 27, 22));
    const c = todaysChallenge(new Date(2026, 11, 28, 9));
    expect(a).toEqual(b);
    expect(a.code).not.toBe(c.code);
    expect(a.date).toBe('2026-12-27');
  });

  it('starts with counted seeds, never reveals lands, and notices the goal', () => {
    const c = todaysChallenge(new Date(2026, 11, 27));
    const sim = new Sim(createWorld(c.code));
    startChallenge(sim, c);
    const total = Object.values(sim.pouch).reduce((x, y) => x + y, 0);
    expect(total).toBe(Object.values(c.pouch).reduce((x, y) => x + (y ?? 0), 0));
    (sim as unknown as { vitality: () => number }).vitality = () => 1e9;
    run(sim, 40);
    expect(sim.reveals).toHaveLength(0);
    sim.challenge = { type: 'vitality', target: 10 };
    expect(challengeMet(sim, sim.challenge)).toBe(true);
    run(sim, 1.1);
    expect(sim.challengeDone).toBe(true);
  });
});
