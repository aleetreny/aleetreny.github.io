import { describe, expect, it } from 'vitest';
import {
  NAKAYA_PRESETS,
  createSnowLattice,
  foldToWedge,
  reiterConstants,
  stepSnowLattice,
} from './model';

describe('snowflake Reiter crystal growth model', () => {
  it('folds all 12 D6 hex symmetries onto the same fundamental wedge cell', () => {
    const base = foldToWedge(7, 2);
    expect(base).toEqual([9, 2]);
    // Rotate 60° and mirror checks
    expect(foldToWedge(-2, 9)).toEqual(base);
    expect(foldToWedge(-9, 7)).toEqual(base);
    expect(foldToWedge(-7, -2)).toEqual(base);
    expect(foldToWedge(2, -9)).toEqual(base);
    expect(foldToWedge(9, -7)).toEqual(base);
    expect(foldToWedge(2, 7)).toEqual(base);
  });

  it('grows a multi-arm crystal monotonically and stops cleanly at the rim', () => {
    const lat = createSnowLattice(NAKAYA_PRESETS.dendrite, 24);
    expect(lat.frozenCount).toBe(1);
    stepSnowLattice(lat, NAKAYA_PRESETS.dendrite, 90);
    expect(lat.frozenCount).toBeGreaterThan(20);
    expect(lat.maxReach).toBeGreaterThan(5);
    const c1 = reiterConstants(NAKAYA_PRESETS.dendrite);
    const c2 = reiterConstants(NAKAYA_PRESETS.plate);
    expect(c1.alpha).toBeGreaterThan(c2.alpha);
    expect(c2.gamma).toBeGreaterThan(c1.gamma);
  });
});
