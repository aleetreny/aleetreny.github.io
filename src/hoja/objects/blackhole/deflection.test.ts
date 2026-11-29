import { describe, expect, it } from 'vitest';
import { CRITICAL_B, deflection, integrateDeflection, PHOTON_SPHERE_RS, SHADOW_RS } from './deflection';

describe('Schwarzschild null deflection', () => {
  it('distinguishes the photon orbit from the shadow and captures critical rays', () => {
    expect(PHOTON_SPHERE_RS).toBe(1.5);
    expect(SHADOW_RS).toBeCloseTo(2.598076211, 8);
    expect(deflection(CRITICAL_B)).toBe(Infinity);
    expect(deflection(5)).toBe(Infinity);
  });

  it('matches independent elliptic-integral references in the strong and intermediate regimes', () => {
    // Darwin form evaluated independently (M = 1), e.g. r_min = 4 gives b = 4√2.
    expect(deflection(4 * Math.SQRT2)).toBeCloseTo(2.1841001877, 4);
    expect(deflection(10)).toBeCloseTo(0.5903957876, 5);
  });

  it('approaches the logarithmic divergence before the asymptotic fallback', () => {
    const at = (gap: number) => deflection(CRITICAL_B * (1 + gap));
    expect(at(1e-6)).toBeCloseTo(13.41528556, 4);
    expect(at(1e-6) - at(1e-5)).toBeCloseTo(Math.log(10), 3);
    expect(at(1e-10)).toBeGreaterThan(22);
  });

  it('approaches 4 M/b for a distant ray and interpolates across the table', () => {
    expect(deflection(1000) / (4 / 1000)).toBeCloseTo(1, 2);
    for (const r of [5.21, 5.5, 8, 17, 200, 1300]) {
      expect(Math.abs(deflection(r) / integrateDeflection(r) - 1)).toBeLessThan(2e-5);
    }
  });
});

it('preserves the critical offset at the next representable impact parameter and the weak second-order term', () => {
  const b = CRITICAL_B + 4 * Number.EPSILON;
  expect(deflection(b) + Math.log((b - CRITICAL_B) / CRITICAL_B)).toBeCloseTo(-0.400230039755, 10);
  const far = 1e5;
  expect((deflection(far) - 4 / far) * far ** 2).toBeCloseTo(15 * Math.PI / 4, 8);
  for (const logGap of [-15, 9]) {
    const edge = CRITICAL_B * (1 + Math.exp(logGap));
    expect(Math.abs(deflection(edge * (1 - 1e-10)) - deflection(edge * (1 + 1e-10)))).toBeLessThan(0.001);
  }
});
