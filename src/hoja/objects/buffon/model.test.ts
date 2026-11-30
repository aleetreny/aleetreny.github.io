import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../lib/world/rng';
import { dropNeedle, estimatePi, exactCrossingProb } from './model';

describe('buffon needle geometric π estimator', () => {
  it('computes exact crossing probability P = 2(L/t)/π', () => {
    expect(exactCrossingProb(1)).toBeCloseTo(2 / Math.PI, 12);
    expect(exactCrossingProb(0.5)).toBeCloseTo(1 / Math.PI, 12);
  });

  it('converges to π across large seeded drops', () => {
    const rng = mulberry32(3141592);
    const ratio = 0.85;
    let crossings = 0;
    const n = 20000;
    for (let i = 0; i < n; i += 1) {
      if (dropNeedle(66, 48, ratio, rng).crosses) crossings += 1;
    }
    const piHat = estimatePi(n, crossings, ratio);
    expect(piHat).not.toBeNull();
    expect(Math.abs(piHat! - Math.PI)).toBeLessThan(0.05);
  });

  it('returns null when no crossings have occurred yet', () => {
    expect(estimatePi(0, 0, 0.8)).toBeNull();
    expect(estimatePi(10, 0, 0.8)).toBeNull();
  });
});
