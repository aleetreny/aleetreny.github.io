import { describe, expect, it } from 'vitest';
import { advance, createField, diffusionLimit, DT, DU, DV, REGIMES } from './model';

describe('Gray–Scott integration', () => {
  it('uses a positive nine-point diffusion stencil at the chosen step', () => {
    const limit = diffusionLimit(Math.max(DU, DV));
    expect(limit).toBeCloseTo(1.875);
    expect(DT).toBeLessThanOrEqual(limit);
    expect(1 - limit * DU * 20 / 6).toBeCloseTo(0);
  });

  it('conserves U + V with the feed and removal turned off', () => {
    const field = createField();
    const total = () => field.u.reduce((sum, u, i) => sum + u + field.v[i], 0);
    const initial = total();
    advance(field, { f: 0, k: 0 }, 160);
    expect(total()).toBeCloseTo(initial, 3);
  });

  it('keeps every mapped regime finite and nonnegative', () => {
    for (const regime of REGIMES) {
      const field = createField();
      advance(field, regime, 360);
      expect(field.u.every((u) => Number.isFinite(u) && u >= 0 && u <= 1)).toBe(true);
      expect(field.v.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    }
  });
});
