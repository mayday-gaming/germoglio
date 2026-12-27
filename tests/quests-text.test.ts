import { describe, expect, it } from 'vitest';
import { questText } from '../src/i18n/quests';
import type { Goal } from '../src/sim/village/data';

describe('quest texts', () => {
  it('uses the right Italian articles for the new seeds and forms', () => {
    const t = (g: Goal) => questText(g);
    expect(t({ type: 'grow', seed: 'flowers', stage: 3, count: 1 })).toBe('Fai crescere un’aiuola');
    expect(t({ type: 'grow', seed: 'tree', stage: 3, count: 1 })).toBe(
      'Fai crescere un grande albero',
    );
    expect(t({ type: 'form', form: 'treehouse', count: 1 })).toBe(
      'Costruisci una casa sull’albero',
    );
    expect(t({ type: 'form', form: 'park', count: 2 })).toBe('Costruisci 2 parchi');
    expect(t({ type: 'grow', seed: 'wood', stage: 2, count: 1 })).toBe('Fai crescere una casa');
  });
});
