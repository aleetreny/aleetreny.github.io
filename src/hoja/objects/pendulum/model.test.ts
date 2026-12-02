import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PARAMS,
  TWIN_OFFSET_RAD,
  angularSeparationDeg,
  initialPreset,
  jointPositions,
  stepRK4,
  totalEnergy,
} from './model';

describe('double pendulum model', () => {
  it('conserves mechanical energy accurately under RK4 integration', () => {
    let s = initialPreset(0);
    const e0 = totalEnergy(s, DEFAULT_PARAMS);
    for (let i = 0; i < 2400; i++) {
      s = stepRK4(s, 1 / 240, DEFAULT_PARAMS);
    }
    const e1 = totalEnergy(s, DEFAULT_PARAMS);
    expect(Math.abs(e1 - e0) / e0).toBeLessThan(1e-4);
  });

  it('exhibits sensitive dependence: a 0.1° offset diverges dramatically', () => {
    let a = initialPreset(0);
    let b = { ...a, t2: a.t2 + TWIN_OFFSET_RAD };
    expect(angularSeparationDeg(a, b)).toBeCloseTo(0.1, 4);
    for (let i = 0; i < 2200; i++) {
      a = stepRK4(a, 1 / 240, DEFAULT_PARAMS);
      b = stepRK4(b, 1 / 240, DEFAULT_PARAMS);
    }
    expect(angularSeparationDeg(a, b)).toBeGreaterThan(25);
  });

  it('places hanging equilibrium straight below the pivot', () => {
    const pos = jointPositions({ t1: 0, t2: 0, w1: 0, w2: 0 }, 48, 49, 21, 19);
    expect(pos.x1).toBeCloseTo(48, 6);
    expect(pos.y1).toBeCloseTo(70, 6);
    expect(pos.x2).toBeCloseTo(48, 6);
    expect(pos.y2).toBeCloseTo(89, 6);
  });
});
