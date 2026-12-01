import { describe, expect, it } from 'vitest';
import {
  SAMPLE_SIZE,
  createSample,
  expectedCount,
  stepDecayProbability,
  stepSample,
} from './model';

describe('radioactive half-life decay model', () => {
  it('matches exact exponential halving law at integer half-lives', () => {
    expect(expectedCount(0)).toBe(100);
    expect(expectedCount(1)).toBeCloseTo(50, 8);
    expect(expectedCount(2)).toBeCloseTo(25, 8);
    expect(expectedCount(3)).toBeCloseTo(12.5, 8);
    expect(stepDecayProbability(1)).toBeCloseTo(0.5, 8);
  });

  it('decays stochastically around 50% per half-life and never resurrects decayed atoms', () => {
    let sumAtOne = 0;
    const trials = 40;
    for (let t = 0; t < trials; t += 1) {
      const s = createSample(1000 + t * 97);
      const before = s.remaining;
      stepSample(s, 1.0);
      expect(s.remaining).toBeLessThanOrEqual(before);
      sumAtOne += s.remaining;
    }
    const mean = sumAtOne / trials;
    expect(mean).toBeGreaterThan(42);
    expect(mean).toBeLessThan(58);
    expect(SAMPLE_SIZE).toBe(100);
  });
});
