import { describe, expect, it } from 'vitest';
import {
  bubbleRiseSpeed,
  criticalOverpressureMpa,
  eruptionStyle,
  estimatedVei,
  log10Viscosity,
  magmaTempC,
} from './model';

describe('volcano magma rheology model', () => {
  it('increases viscosity and critical overpressure monotonically with SiO2', () => {
    expect(log10Viscosity(72)).toBeGreaterThan(log10Viscosity(48) + 5.5);
    expect(criticalOverpressureMpa(72)).toBeGreaterThan(criticalOverpressureMpa(50) * 2.5);
    expect(bubbleRiseSpeed(48)).toBeGreaterThan(bubbleRiseSpeed(72) * 4);
    expect(magmaTempC(48)).toBeGreaterThan(magmaTempC(72) + 300);
  });

  it('distinguishes Hawaiian effusive, Strombolian, and Plinian styles', () => {
    expect(eruptionStyle(49)).toBe('effusive');
    expect(eruptionStyle(59)).toBe('strombolian');
    expect(eruptionStyle(70)).toBe('plinian');
    expect(estimatedVei(70, 1.0)).toBeGreaterThan(estimatedVei(49, 1.0));
  });
});
