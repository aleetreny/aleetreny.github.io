import { describe, expect, it } from 'vitest';
import { analyseSimpson, olsFit } from './model';

describe('simpson paradox model', () => {
  it('computes exact OLS slopes and intercepts', () => {
    const fit = olsFit([{ x: 0, y: 2 }, { x: 2, y: 5 }, { x: 4, y: 8 }]);
    expect(fit.slope).toBeCloseTo(1.5, 10);
    expect(fit.intercept).toBeCloseTo(2, 10);
    expect(fit.r).toBeCloseTo(1, 10);
  });

  it('exhibits a strict sign reversal at default confounding shift = 1', () => {
    const res = analyseSimpson(1);
    expect(res.reversed).toBe(true);
    expect(res.pooled.slope).toBeLessThan(-0.3);
    for (const g of res.groups) {
      expect(g.fit.slope).toBeGreaterThan(0.6);
    }
  });

  it('keeps every within-group slope invariant while the pooled slope flips with shift', () => {
    const none = analyseSimpson(0);
    const strong = analyseSimpson(1.2);
    expect(none.reversed).toBe(false);
    expect(none.pooled.slope).toBeGreaterThan(0);
    expect(strong.reversed).toBe(true);
    expect(strong.pooled.slope).toBeLessThan(0);
    for (let i = 0; i < 3; i += 1) {
      expect(strong.groups[i].fit.slope).toBeCloseTo(none.groups[i].fit.slope, 10);
    }
  });
});
