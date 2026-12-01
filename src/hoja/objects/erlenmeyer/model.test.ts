import { describe, expect, it } from 'vitest';
import {
  ACID_VOL_ML,
  DROP_ML,
  indicatorBasicFraction,
  titrationPh,
  titrationZone,
} from './model';

describe('erlenmeyer titration chemistry', () => {
  it('computes exact strong-acid/strong-base pH and equivalence cliff', () => {
    expect(titrationPh(0)).toBeCloseTo(1.0, 2);
    expect(titrationPh(ACID_VOL_ML)).toBeCloseTo(7.0, 4);
    // Two drops across the equivalence point jump 6 pH units
    const before = titrationPh(ACID_VOL_ML - DROP_ML);
    const after = titrationPh(ACID_VOL_ML + DROP_ML);
    expect(before).toBeLessThan(4.1);
    expect(after).toBeGreaterThan(9.9);
    expect(after - before).toBeGreaterThan(5.8);
  });

  it('transitions Bromothymol Blue smoothly around pKa 7.1', () => {
    expect(indicatorBasicFraction(2.0)).toBeLessThan(0.001);
    expect(indicatorBasicFraction(7.1)).toBeCloseTo(0.5, 4);
    expect(indicatorBasicFraction(12.0)).toBeGreaterThan(0.999);
    expect(titrationZone(2.5)).toBe('acid');
    expect(titrationZone(7.0)).toBe('equiv');
    expect(titrationZone(10.5)).toBe('base');
  });
});
