import { describe, expect, it } from 'vitest';
import { splatGeometry, splatPath } from './splat';

describe('paintgun splatPath', () => {
  it('is strictly deterministic for identical seed and radius', () => {
    const a = splatPath(7919, 10);
    const b = splatPath(7919, 10);
    expect(a).toBe(b);
    expect(a.startsWith('M')).toBe(true);
    expect(a.endsWith('Z')).toBe(true);
    expect(a).not.toContain('NaN');
    expect(a).not.toContain('Infinity');
  });

  it('produces distinct shapes for distinct seeds', () => {
    expect(splatPath(17, 10)).not.toBe(splatPath(18, 10));
    expect(splatPath(1, 10)).not.toBe(splatPath(99999, 10));
  });

  it('stays within physically plausible radial bounds and scales linearly with r', () => {
    for (const seed of [1, 17, 42, 7919, 123456]) {
      const r = 12;
      const g = splatGeometry(seed, r);
      expect(g.core.length).toBeGreaterThanOrEqual(24);
      expect(g.satellites.length).toBeGreaterThanOrEqual(5);

      // Core encloses origin and stays within <= 2.3r.
      const maxCoreR = Math.max(...g.core.map(([x, y]) => Math.hypot(x, y)));
      const minCoreR = Math.min(...g.core.map(([x, y]) => Math.hypot(x, y)));
      expect(minCoreR).toBeGreaterThan(r * 0.4);
      expect(maxCoreR).toBeLessThan(r * 2.4);

      // Bounding box of full splat (including satellites) stays <= 3.0r.
      expect(Math.abs(g.bounds.minX)).toBeLessThanOrEqual(r * 3.0);
      expect(Math.abs(g.bounds.maxX)).toBeLessThanOrEqual(r * 3.0);
      expect(Math.abs(g.bounds.minY)).toBeLessThanOrEqual(r * 3.0);
      expect(Math.abs(g.bounds.maxY)).toBeLessThanOrEqual(r * 3.0);

      // Satellites are smaller than core and outside the inner core radius.
      for (const sat of g.satellites) {
        expect(sat.r).toBeGreaterThan(0);
        expect(sat.r).toBeLessThan(r * 0.45);
        expect(Math.hypot(sat.x, sat.y)).toBeGreaterThan(r * 1.0);
      }
    }

    // Scale linearity: doubling r doubles geometry bounds (within rounding).
    const small = splatGeometry(7919, 8);
    const large = splatGeometry(7919, 16);
    expect(large.bounds.maxX / small.bounds.maxX).toBeCloseTo(2, 1);
    expect(large.bounds.minY / small.bounds.minY).toBeCloseTo(2, 1);
  });

  it('handles non-positive or non-finite radii safely', () => {
    expect(splatPath(42, 0)).toBe('');
    expect(splatPath(42, -5)).toBe('');
    expect(splatPath(42, Number.NaN)).toBe('');
  });
  it('contains all emitted Bézier control points and stays within three radii across seeds', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      for (const radius of [4, 10, 20]) {
        const { bounds } = splatGeometry(seed, radius);
        const coords = splatPath(seed, radius).matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g);
        for (const [, x, y] of coords) {
          expect(Number(x)).toBeGreaterThanOrEqual(Math.max(bounds.minX, -3 * radius));
          expect(Number(x)).toBeLessThanOrEqual(Math.min(bounds.maxX, 3 * radius));
          expect(Number(y)).toBeGreaterThanOrEqual(Math.max(bounds.minY, -3 * radius));
          expect(Number(y)).toBeLessThanOrEqual(Math.min(bounds.maxY, 3 * radius));
        }
      }
    }
  });

});
