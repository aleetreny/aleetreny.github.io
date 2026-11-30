import { describe, expect, it } from 'vitest';
import { SHELL_MORPHS, buildShellGeometry, chamberVolumeRatio, growthConstant, spiralAngleDeg } from './model';

describe('nautilus logarithmic spiral morphology', () => {
  it('computes exact whorl expansion growth constant b = ln(W) / 2π and spiral angle α', () => {
    const bNaut = growthConstant(SHELL_MORPHS.nautilus.whorlRate);
    expect(Math.exp(2 * Math.PI * bNaut)).toBeCloseTo(3.1, 10);
    expect(spiralAngleDeg(SHELL_MORPHS.nautilus.whorlRate)).toBeCloseTo(79.79, 1);

    // Golden spiral has W = φ^4 ≈ 6.854 and α ≈ 72.97°, distinct from real Nautilus.
    expect(SHELL_MORPHS.golden.whorlRate).toBeCloseTo(6.8541, 3);
    expect(spiralAngleDeg(SHELL_MORPHS.golden.whorlRate)).toBeCloseTo(72.97, 1);
  });

  it('produces positive chamber volume growth and multiple concave septa for every morph', () => {
    for (const morph of Object.values(SHELL_MORPHS)) {
      const geom = buildShellGeometry(morph);
      expect(geom.septa.length).toBeGreaterThanOrEqual(8);
      expect(chamberVolumeRatio(morph.whorlRate, morph.chambersPerWhorl)).toBeGreaterThan(1.05);
      expect(geom.outerSpiral.startsWith('M')).toBe(true);
      expect(geom.siphunclePath.startsWith('M')).toBe(true);
    }
  });
});
