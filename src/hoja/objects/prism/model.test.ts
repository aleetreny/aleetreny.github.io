import { describe, expect, it } from 'vitest';
import {
  GLASSES,
  minDeviationRotationDeg,
  refractiveIndex,
  theoreticalMinDeviationDeg,
  traceSpectrum,
} from './model';

describe('optical prism raytracer', () => {
  it('disperses shorter wavelengths through larger deflection angles (Cauchy law)', () => {
    const rot = minDeviationRotationDeg(GLASSES.sf11, 589);
    const rays = traceSpectrum(64, 42, 20, rot, GLASSES.sf11, { x: 24, y: 40 }, 42);
    const red = rays.find((r) => r.line.nm === 656)!;
    const yellow = rays.find((r) => r.line.nm === 589)!;
    const violet = rays.find((r) => r.line.nm === 405)!;
    const uv = rays.find((r) => r.line.nm === 365)!;

    expect(red.n).toBeLessThan(yellow.n);
    expect(yellow.n).toBeLessThan(violet.n);
    expect(violet.n).toBeLessThan(uv.n);

    expect(red.tir).toBe(false);
    expect(violet.tir).toBe(false);
    expect(red.deviationDeg).toBeLessThan(yellow.deviationDeg);
    expect(yellow.deviationDeg).toBeLessThan(violet.deviationDeg);
    expect(violet.deviationDeg).toBeLessThan(uv.deviationDeg);
  });

  it('matches analytical minimum deviation δ_min for BK7 crown glass', () => {
    const rot = minDeviationRotationDeg(GLASSES.bk7, 589);
    const expected = theoreticalMinDeviationDeg(GLASSES.bk7, 589);
    const rays = traceSpectrum(64, 42, 20, rot, GLASSES.bk7, { x: 24, y: 40 }, 42);
    const dLine = rays.find((r) => r.line.nm === 589)!;
    expect(dLine.deviationDeg).toBeCloseTo(expected, 1);
    expect(refractiveIndex(GLASSES.bk7, 589)).toBeCloseTo(1.5167, 3);
  });

  it('triggers total internal reflection in high-index diamond at grazing rotation', () => {
    const rays = traceSpectrum(64, 42, 20, -18, GLASSES.diamond, { x: 24, y: 40 }, 42);
    const dLine = rays.find((r) => r.line.nm === 589)!;
    expect(dLine.tir).toBe(true);
  });
});
