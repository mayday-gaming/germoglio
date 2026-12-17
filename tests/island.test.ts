import { describe, expect, it } from 'vitest';
import { generateIsland, isWater, tileAt } from '../src/world/island';
import { toGrid, isoX, isoY } from '../src/render/iso';

describe('island generation', () => {
  it('produces the same island for the same seed', () => {
    expect(generateIsland('K7Q2-9XMB')).toEqual(generateIsland('K7Q2-9XMB'));
  });

  it('produces different islands for different seeds', () => {
    expect(generateIsland('AAAA-AAAA').tiles).not.toEqual(generateIsland('BBBB-BBBB').tiles);
  });

  it('always yields a real island surrounded by sea', () => {
    for (let i = 0; i < 60; i++) {
      const isl = generateIsland(`SEED-${i}`);
      const land = isl.tiles.filter((t) => !isWater(t.kind)).length / isl.tiles.length;
      expect(land).toBeGreaterThan(0.15);
      expect(land).toBeLessThan(0.6);
      // Corners are open sea.
      for (const [x, y] of [
        [0, 0],
        [isl.size - 1, 0],
        [0, isl.size - 1],
        [isl.size - 1, isl.size - 1],
      ]) {
        expect(isWater(tileAt(isl, x!, y!)!.kind)).toBe(true);
      }
    }
  });
});

describe('isometric projection', () => {
  it('round-trips grid coordinates', () => {
    for (const [gx, gy, lv] of [
      [0, 0, 0],
      [5, 12, 3],
      [30, 2, 1],
    ]) {
      const g = toGrid(isoX(gx!, gy!), isoY(gx!, gy!, lv!), lv!);
      expect(g.gx).toBeCloseTo(gx!);
      expect(g.gy).toBeCloseTo(gy!);
    }
  });
});
