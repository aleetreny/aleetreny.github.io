import { describe, expect, it } from 'vitest';
import {
  CRITICAL_LOG_P,
  CRITICAL_T,
  TRIPLE_LOG_P,
  TRIPLE_T,
  classifyPhase,
  meltingTempC,
  sublimationLogP,
  vaporizationLogP,
} from './model';

describe('water phase diagram thermodynamics', () => {
  it('anchors triple point, normal boiling point, and critical point accurately', () => {
    expect(vaporizationLogP(TRIPLE_T)).toBeCloseTo(TRIPLE_LOG_P, 1);
    // At 100 °C, vapour pressure is ~101.3 kPa -> log10(101325) ≈ 5.006
    expect(vaporizationLogP(100)).toBeCloseTo(5.006, 1);
    expect(vaporizationLogP(CRITICAL_T)).toBeCloseTo(CRITICAL_LOG_P, 3);
    expect(sublimationLogP(-40)).toBeLessThan(TRIPLE_LOG_P);
  });

  it('reproduces water anomalous negative-slope melting line and all five phase regions', () => {
    expect(meltingTempC(8.3)).toBeLessThan(-10);
    expect(classifyPhase(-30, 5.0)).toBe('solid');
    expect(classifyPhase(25, 5.0)).toBe('liquid');
    expect(classifyPhase(150, 4.0)).toBe('gas');
    expect(classifyPhase(TRIPLE_T, TRIPLE_LOG_P)).toBe('triple');
    expect(classifyPhase(400, 7.8)).toBe('supercritical');
  });
});
