import { describe, expect, it } from 'vitest';
import { fbm, valueNoise } from '../src/core/noise';
import { hash2, mulberry32, randomSeedCode, seedFromString } from '../src/core/rng';

describe('rng', () => {
  it('is deterministic for the same seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
  it('stays in [0, 1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 10_000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('hashes coordinates deterministically', () => {
    expect(hash2(3, 9, 1)).toBe(hash2(3, 9, 1));
    expect(hash2(3, 9, 1)).not.toBe(hash2(9, 3, 1));
  });
  it('builds readable seed codes', () => {
    expect(randomSeedCode(mulberry32(1))).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/);
    expect(seedFromString('ABCD')).toBe(seedFromString('ABCD'));
  });
});

describe('noise', () => {
  it('is deterministic and bounded', () => {
    for (let i = 0; i < 500; i++) {
      const x = i * 0.37;
      const y = i * 0.11;
      const v = fbm(x, y, 99);
      expect(v).toBe(fbm(x, y, 99));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('is continuous', () => {
    const a = valueNoise(10.5, 4.25, 3);
    const b = valueNoise(10.5001, 4.25, 3);
    expect(Math.abs(a - b)).toBeLessThan(0.01);
  });
});
