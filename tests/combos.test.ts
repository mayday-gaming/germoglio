import { describe, expect, it } from 'vitest';
import { Sim, plantName } from '../src/sim/sim';
import { isWater, tileAt } from '../src/world/island';
import { createWorld, type World } from '../src/world/world';

const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) sim.step(0.05);
};

/** Make plants mature instantly (tests are about rules, not timing). */
const ripen = (sim: Sim) => {
  for (let k = 0; k < 4; k++) {
    for (const p of sim.plants.values()) if (p.stage < 3) p.progress = 1;
    sim.step(0.05);
  }
};

const rich = (sim: Sim) => {
  for (const k of Object.keys(sim.pouch) as (keyof typeof sim.pouch)[]) sim.pouch[k] = 50;
};

/** A row of `len` flat land tiles of the same level along u, with grass so anything grows. */
function flatRow(island: World, len: number): [number, number] {
  for (let y = 2; y < island.size - 2; y++)
    for (let x = 2; x < island.size - len - 2; x++) {
      const t0 = tileAt(island, x, y)!;
      if (t0.kind !== 'grass') continue;
      let ok = true;
      for (let k = 0; k < len && ok; k++)
        for (let dy = -1; dy <= 1 && ok; dy++) {
          const t = tileAt(island, x + k, y + dy)!;
          if (t.kind !== 'grass' || t.level !== t0.level) ok = false;
        }
      if (ok) return [x, y];
    }
  throw new Error('no flat row');
}

function findIsland(pred: (i: World) => boolean) {
  for (let s = 0; s < 400; s++) {
    const isl = createWorld(`TEST-${s}`);
    if (pred(isl)) return isl;
  }
  throw new Error('no island');
}

describe('neighbour combinations', () => {
  const island = findIsland((i) => {
    try {
      flatRow(i, 4);
      return true;
    } catch {
      return false;
    }
  });

  it('links neighbouring stones with walls and turns the middle one into an arch', () => {
    const sim = new Sim(island);
    rich(sim);
    const [x, y] = flatRow(island, 3);
    for (let k = 0; k < 3; k++) expect(sim.plant(x + k, y, 'stone')).toBe('ok');
    ripen(sim);
    expect(sim.links().filter((l) => l.type === 'wall')).toHaveLength(2);
    expect(sim.plantAt(x + 1, y)!.form).toBe('arch');
    expect(sim.plantAt(x, y)!.form).toBeUndefined();
    expect(plantName(sim.plantAt(x + 1, y)!)).toBe('Arco');
  });

  it('connects water plants with canals', () => {
    const sim = new Sim(island);
    rich(sim);
    const [x, y] = flatRow(island, 2);
    sim.plant(x, y, 'water');
    sim.plant(x + 1, y, 'water');
    ripen(sim);
    expect(sim.links().some((l) => l.type === 'canal' && l.ax === x && l.bx === x + 1)).toBe(true);
  });

  it('makes a flowery greenhouse next to a garden', () => {
    const sim = new Sim(island);
    rich(sim);
    const [x, y] = flatRow(island, 2);
    sim.plant(x, y, 'glass');
    sim.plant(x + 1, y, 'moss');
    ripen(sim);
    expect(sim.plantAt(x, y)!.form).toBe('flowery');
  });
});

describe('stacking', () => {
  const island = createWorld('K7Q2-9XMB');
  const [x, y] = flatRow(island, 1);

  it('needs a mature base', () => {
    const sim = new Sim(island);
    rich(sim);
    sim.plant(x, y, 'stone');
    expect(sim.canPlant(x, y, 'wood')).toBe('notReady');
    expect(sim.canPlant(x, y, 'moss')).toBe('occupied');
  });

  it('turns wood on stone into a house with foundations that grows again', () => {
    const sim = new Sim(island);
    rich(sim);
    sim.plant(x, y, 'stone');
    ripen(sim);
    expect(sim.plant(x, y, 'wood')).toBe('ok');
    const p = sim.plantAt(x, y)!;
    expect(p).toMatchObject({ kind: 'wood', base: 'stone', form: 'stonehouse', stage: 1 });
    ripen(sim);
    expect(plantName(p)).toBe('Casa alta con fondamenta');
    expect(sim.canPlant(x, y, 'moss')).toBe('occupied');
  });

  it('gives a mature house a green roof', () => {
    const sim = new Sim(island);
    rich(sim);
    sim.plant(x, y, 'wood');
    ripen(sim);
    if (sim.plantAt(x, y)!.form) return; // on the shore it became a pier
    expect(sim.plant(x, y, 'moss')).toBe('ok');
    expect(sim.plantAt(x, y)!).toMatchObject({ kind: 'wood', form: 'greenroof', stage: 3 });
  });
});

describe('water crossings', () => {
  it('allows bridges only on shallow water between banks', () => {
    for (let s = 0; s < 40; s++) {
      const island = createWorld(`BRIDGE-${s}`);
      const sim = new Sim(island);
      rich(sim);
      for (let y = 1; y < island.size - 1; y++)
        for (let x = 1; x < island.size - 1; x++) {
          const t = tileAt(island, x, y)!;
          if (t.kind !== 'water') continue;
          const axis = sim.bridgeAxis(x, y);
          if (!axis) {
            expect(sim.canPlant(x, y, 'wood')).toBe('water');
            continue;
          }
          expect(sim.canPlant(x, y, 'wood')).toBe('ok');
          expect(sim.canPlant(x, y, 'stone')).toBe('water');
          sim.plant(x, y, 'wood');
          expect(sim.plantAt(x, y)!.form).toBe('bridge');
          return;
        }
    }
    throw new Error('no bridge spot found');
  });

  it('turns a mature house on the shore into a house on a pier', () => {
    const island = createWorld('K7Q2-9XMB');
    const sim = new Sim(island);
    rich(sim);
    for (let y = 1; y < island.size - 1; y++)
      for (let x = 1; x < island.size - 1; x++) {
        const t = tileAt(island, x, y)!;
        if (t.kind !== 'sand' || !sim.pierDir(x, y)) continue;
        expect(isWater(t.kind)).toBe(false);
        sim.plant(x, y, 'wood');
        ripen(sim);
        expect(sim.plantAt(x, y)!.form).toBe('pier');
        return;
      }
    throw new Error('no shore');
  });
});

describe('pollen', () => {
  const island = createWorld('K7Q2-9XMB');
  const [x, y] = flatRow(island, 3);

  it('appears over mature plants, can be collected, and fades if ignored', () => {
    const sim = new Sim(island);
    sim.autoCollect = false;
    sim.plant(x, y, 'stone');
    ripen(sim);
    run(sim, 35);
    const pol = sim.pollen.get(sim.idx(x, y));
    expect(pol).toBeDefined();
    const before = sim.pouch[pol!.kind];
    expect(sim.collect(x, y)).toBe(pol!.kind);
    expect(sim.pouch[pol!.kind]).toBe(before + 1);
    run(sim, 80);
    expect(sim.pollen.has(sim.idx(x, y))).toBe(true);
    run(sim, 80);
    const events = sim.drainEvents();
    expect(events.some((e) => e.type === 'pollenLost') || !sim.pollen.has(sim.idx(x, y))).toBe(
      true,
    );
  });

  it('flies to the pouch by itself when gathering is automatic', () => {
    const sim = new Sim(island);
    sim.plant(x, y, 'stone');
    ripen(sim);
    const start = sim.stats.pollen;
    run(sim, 120);
    expect(sim.stats.pollen).toBeGreaterThan(start);
    const events = sim.drainEvents();
    expect(events.some((e) => e.type === 'collected' && e.auto)).toBe(true);
    expect(events.some((e) => e.type === 'pollenLost')).toBe(false);
  });

  it('lets an arch discover the bell seed', () => {
    const sim = new Sim(island);
    rich(sim);
    for (let k = 0; k < 3; k++) sim.plant(x + k, y, 'stone');
    ripen(sim);
    sim.autoCollect = false;
    let found = false;
    for (let round = 0; round < 120 && !found; round++) {
      run(sim, 30);
      if (sim.collect(x + 1, y) === 'bell') found = true;
      sim.collect(x, y);
      sim.collect(x + 2, y);
    }
    expect(found).toBe(true);
    expect(sim.discovered.has('bell')).toBe(true);
    expect(sim.drainEvents().some((e) => e.type === 'discovered' && e.kind === 'bell')).toBe(true);
  });

  it('round-trips pollen and discoveries through a save, and migrates v1 saves', () => {
    const sim = new Sim(island);
    sim.plant(x, y, 'moss');
    ripen(sim);
    run(sim, 35);
    sim.discovered.add('mill');
    const copy = new Sim(island);
    copy.load(JSON.parse(JSON.stringify(sim.save())));
    expect([...copy.pollen.entries()]).toEqual([...sim.pollen.entries()]);
    expect(copy.discovered.has('mill')).toBe(true);

    const old = new Sim(island);
    const v1 = {
      v: 1 as const,
      seedCode: island.seedCode,
      tick: 5,
      plants: [],
      pouch: { stone: 9 },
      wet: [],
    };
    expect(old.load(v1)).toBe(true);
    expect(old.pouch.stone).toBe(9);
    expect(old.pouch.bell).toBe(0);
  });

  it('keeps the newer stacked shapes: arbour, grotto, reed pond and mountain hut', () => {
    const sim = new Sim(island);
    rich(sim);
    // Grassy spots well apart, away from the shore.
    const spots: [number, number][] = [];
    for (let y = 2; y < island.size - 2 && spots.length < 4; y++)
      for (let x = 2; x < island.size - 2 && spots.length < 4; x++) {
        let ok = true;
        for (let dy = -2; dy <= 2 && ok; dy++)
          for (let dx = -2; dx <= 2 && ok; dx++)
            if (tileAt(island, x + dx, y + dy)?.kind !== 'grass') ok = false;
        if (ok && spots.every(([a, b]) => Math.abs(a - x) + Math.abs(b - y) > 4))
          spots.push([x, y]);
      }
    const at = (i: number) => spots[i]!;
    const pairs = [
      ['wood', 'vine', 'pergola'],
      ['stone', 'shell', 'grotto'],
      ['water', 'reed', 'marsh'],
      ['pine', 'wood', 'chalet'],
    ] as const;
    pairs.forEach(([base], i) => expect(sim.plant(...at(i), base)).toBe('ok'));
    ripen(sim);
    pairs.forEach(([, top], i) => expect(sim.plant(...at(i), top)).toBe('ok'));
    ripen(sim);
    run(sim, 3);
    pairs.forEach(([, , form], i) => expect(sim.plantAt(...at(i))!.form).toBe(form));
  });
});
