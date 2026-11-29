import { expect, it } from 'vitest';
import { advance, createSites, PITCH, wavelength, WAVELENGTH_MM } from './model';

it('calculates the capillary onset wavelength and the hexagonal peak pitch', () => {
  expect(wavelength(0.025, 1000, 10)).toBeCloseTo(0.00993459, 7);
  expect(wavelength(0.1, 1000, 10)).toBeCloseTo(2 * wavelength(0.025, 1000, 10), 10);
  const sites = createSites();
  const center = sites.find((site) => site.x === 35 && site.y === 35)!;
  const distances = sites.filter((site) => site !== center).map((site) => Math.hypot(site.x - center.x, site.y - center.y));
  expect(Math.min(...distances)).toBeCloseTo(PITCH, 10);
  expect(distances.filter((d) => Math.abs(d - PITCH) < 1e-8)).toHaveLength(6);
  expect(PITCH * Math.sqrt(3) / 2).toBeCloseTo(WAVELENGTH_MM, 10);
});

it('raises only sites above threshold and returns to a flat surface', () => {
  const sites = createSites();
  advance(sites, { x: 35, y: 35 }, 1);
  const center = sites.find((site) => site.x === 35 && site.y === 35)!;
  expect(center.height).toBeGreaterThan(0);
  expect(sites.some((site) => site.height === 0)).toBe(true);
  expect(advance(sites, null, 2)).toBe(false);
  expect(sites.every((site) => site.height === 0)).toBe(true);
});
