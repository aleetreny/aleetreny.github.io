import { describe, expect, it } from 'vitest';
import { applyTemperature, generateQuote, getChain, shannonEntropy } from './model';

describe('markovmic n-gram chain', () => {
  it('normalizes probabilities to 1 and increases entropy strictly with temperature', () => {
    const bucket = new Map<string, number>([
      ['algoritmo', 5],
      ['azar', 2],
      ['ascensor', 1],
    ]);
    const cold = applyTemperature(bucket, 0.4);
    const mid = applyTemperature(bucket, 1.0);
    const hot = applyTemperature(bucket, 2.2);

    for (const dist of [cold, mid, hot]) {
      const sum = dist.reduce((s, c) => s + c.prob, 0);
      expect(sum).toBeCloseTo(1, 8);
    }
    expect(cold[0].prob).toBeGreaterThan(mid[0].prob);
    expect(mid[0].prob).toBeGreaterThan(hot[0].prob);
    expect(shannonEntropy(hot)).toBeGreaterThan(shannonEntropy(mid));
    expect(shannonEntropy(mid)).toBeGreaterThan(shannonEntropy(cold));
  });

  it('has genuine multi-branch transitions in both languages and orders', () => {
    for (const lang of ['es', 'en'] as const) {
      for (const order of [1, 2] as const) {
        const chain = getChain(lang, order);
        const branchingStates = [...chain.values()].filter((m) => m.size >= 2).length;
        expect(branchingStates, `${lang} k=${order}`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('generates clean bounded bilingual sentences with full probability traces', () => {
    for (const lang of ['es', 'en'] as const) {
      for (const order of [1, 2] as const) {
        const q = generateQuote(lang, order, 1.0, 2026);
        expect(q.words.length, `${lang} k=${order}`).toBeGreaterThanOrEqual(5);
        expect(q.words.length, `${lang} k=${order}`).toBeLessThanOrEqual(12);
        expect(q.steps).toHaveLength(q.words.length);
        expect(q.sentence.endsWith('.')).toBe(true);
      }
    }
  });
});
