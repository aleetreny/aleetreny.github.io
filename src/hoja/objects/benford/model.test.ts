import { describe, expect, it } from 'vitest';
import { BENFORD_EXPECTED, CHI2_CRITICAL_05, baseCounts, evaluateBenford } from './model';

describe('benford leading-digit law', () => {
  it('sums theoretical probabilities to 1 with P(1) ≈ 30.1% and P(9) ≈ 4.6%', () => {
    const total = BENFORD_EXPECTED.reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1, 12);
    expect(BENFORD_EXPECTED[0]).toBeCloseTo(Math.log10(2), 10);
    expect(BENFORD_EXPECTED[8]).toBeCloseTo(Math.log10(10 / 9), 10);
  });

  it('passes χ² for powers of 2, Fibonacci, and log-normal samples', () => {
    for (const id of ['pow2', 'fib', 'lognorm'] as const) {
      const stats = evaluateBenford(baseCounts(id));
      expect(stats.chi2).toBeLessThan(CHI2_CRITICAL_05);
      expect(stats.anomaly).toBe(false);
    }
  });

  it('flags uniform fabricated counts and tampered Benford counts as anomalies', () => {
    const uni = evaluateBenford(baseCounts('uniform'));
    expect(uni.anomaly).toBe(true);
    expect(uni.chi2).toBeGreaterThan(50);

    const tampered = [...baseCounts('fib')];
    tampered[6] += 45; // forge extra 7s
    expect(evaluateBenford(tampered).anomaly).toBe(true);
  });
});
