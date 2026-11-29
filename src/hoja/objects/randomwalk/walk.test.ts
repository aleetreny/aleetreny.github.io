import { expect, it } from 'vitest';
import { mulberry32 } from '../../../lib/world/rng';
import { boxMuller, walk } from './walk';

function moments(samples: number[]) {
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const variance = samples.reduce((sum, v) => sum + (v - mean) ** 2, 0) / samples.length;
  return { mean, variance };
}

it('uses the two Box–Muller normals with zero means and unit variances', () => {
  const rng = mulberry32(591);
  const pairs = Array.from({ length: 40_000 }, () => boxMuller(rng));
  for (const i of [0, 1]) {
    const { mean, variance } = moments(pairs.map((p) => p[i]));
    expect(Math.abs(mean)).toBeLessThan(0.015);
    expect(Math.abs(variance - 1)).toBeLessThan(0.025);
  }
  const crossMoment = pairs.reduce((sum, [a, b]) => sum + a * b, 0) / pairs.length;
  expect(Math.abs(crossMoment)).toBeLessThan(0.02);
  expect(Math.hypot(...boxMuller(() => 0))).toBe(0);
});

it('produces endpoints with drift μt and variance σ²t without reflection or clipping', () => {
  const rng = mulberry32(8999);
  const steps = 37;
  const drift = 0.3;
  const sigma = 1.1;
  const endpoints = Array.from({ length: 40_000 }, () => walk(rng, steps, drift, sigma)[steps]);
  const { mean, variance } = moments(endpoints);
  expect(Math.abs(mean - drift * steps)).toBeLessThan(0.16);
  expect(Math.abs(variance - sigma ** 2 * steps)).toBeLessThan(1.4);
});
