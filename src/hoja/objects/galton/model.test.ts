import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../lib/world/rng';
import { BINS, ROWS, binomialPmf, empiricalStats, gaussianDensity, sampleBeadPath } from './model';

describe('galton board binomial & CLT model', () => {
  it('computes symmetric exact binomial probabilities summing to 1', () => {
    const pmf = binomialPmf(ROWS, 0.5);
    expect(pmf).toHaveLength(BINS);
    expect(pmf.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(pmf[0]).toBeCloseTo(1 / 1024, 12);
    expect(pmf[5]).toBeCloseTo(252 / 1024, 12);
    for (let k = 0; k < BINS; k += 1) {
      expect(pmf[k]).toBeCloseTo(pmf[ROWS - k], 12);
    }
  });

  it('puts all probability in one bin for deterministic rebounds', () => {
    expect(binomialPmf(ROWS, 0)).toEqual([1, ...Array(ROWS).fill(0)]);
    expect(binomialPmf(ROWS, 1)).toEqual([...Array(ROWS).fill(0), 1]);
  });

  it('matches the De Moivre-Laplace Gaussian peak closely at n = 10, p = 0.5', () => {
    const pmf = binomialPmf(ROWS, 0.5);
    const peak = gaussianDensity(5, ROWS, 0.5);
    expect(Math.abs(peak - pmf[5])).toBeLessThan(0.01);
  });

  it('converges empirical bead mean and sd toward theoretical np and sqrt(npq)', () => {
    const rng = mulberry32(42019);
    const p = 0.65;
    const bins = Array<number>(BINS).fill(0);
    for (let i = 0; i < 4000; i += 1) {
      const path = sampleBeadPath(p, rng);
      expect(path).toHaveLength(ROWS + 1);
      bins[path[ROWS]] += 1;
    }
    const stats = empiricalStats(bins);
    expect(stats.total).toBe(4000);
    expect(stats.mean).toBeCloseTo(ROWS * p, 1);
    expect(stats.sd).toBeCloseTo(Math.sqrt(ROWS * p * (1 - p)), 1);
  });
});
