import { describe, expect, it } from 'vitest';
import {
  OVERTONE_NODE_U,
  OVERTONE_RATIO,
  cantileverShape,
  decayEnvelope,
  quadrupolePressure,
} from './model';

describe('tuning fork acoustics & Euler-Bernoulli beam model', () => {
  it('satisfies clamped-free boundary conditions and overtone node location', () => {
    expect(cantileverShape(0, 'fundamental')).toBeCloseTo(0, 6);
    expect(cantileverShape(1, 'fundamental')).toBeCloseTo(1, 6);
    expect(cantileverShape(0, 'overtone')).toBeCloseTo(0, 6);
    expect(cantileverShape(1, 'overtone')).toBeCloseTo(1, 6);
    // 2nd bending mode crosses zero near u ≈ 0.7834
    expect(Math.abs(cantileverShape(OVERTONE_NODE_U, 'overtone'))).toBeLessThan(0.03);
    expect(OVERTONE_RATIO).toBeCloseTo(6.267, 2);
  });

  it('produces exact acoustic silence along all four 45° diagonal quadrupole axes', () => {
    for (const [dx, dy] of [[20, 20], [-20, 20], [20, -20], [-20, -20]]) {
      expect(Math.abs(quadrupolePressure(dx, dy, 0.7, 1.1))).toBeLessThan(1e-12);
    }
    // Strong acoustic radiation along horizontal and vertical axes
    expect(Math.abs(quadrupolePressure(20, 0, 0.7, 0.3))).toBeGreaterThan(0.2);
  });

  it('decays overtone faster than fundamental', () => {
    expect(decayEnvelope(2, 'overtone')).toBeLessThan(decayEnvelope(2, 'fundamental'));
  });
});
