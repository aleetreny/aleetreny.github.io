import { describe, expect, it } from 'vitest';
import { DESTINATIONS, computeRoute } from './model';

describe('geodesic spherical route model', () => {
  it('shows Málaga to Tokyo arching far north and saving over 1500 km vs the flat-map line', () => {
    const tokyo = DESTINATIONS.find((d) => d.id === 'tokyo')!;
    const route = computeRoute(tokyo);
    expect(route.geodesicKm).toBeGreaterThan(10_700);
    expect(route.geodesicKm).toBeLessThan(11_200);
    // Both Málaga (~36.7°N) and Tokyo (~35.7°N) sit near 36°N, yet the great circle arcs near 68°N!
    expect(route.maxLatDeg).toBeGreaterThan(64);
    expect(route.savedKm).toBeGreaterThan(1_500);
  });

  it('guarantees great-circle distance never exceeds the rhumb line for every destination', () => {
    for (const dest of DESTINATIONS) {
      const r = computeRoute(dest);
      expect(r.geodesicKm, dest.id).toBeGreaterThan(1_000);
      expect(r.rhumbKm, dest.id).toBeGreaterThanOrEqual(r.geodesicKm);
      expect(r.savedKm, dest.id).toBeGreaterThanOrEqual(0);
      expect(r.initialBearingDeg, dest.id).toBeGreaterThanOrEqual(0);
      expect(r.initialBearingDeg, dest.id).toBeLessThan(360);
      expect(r.geodesicPoints.length).toBeGreaterThan(10);
      expect(r.rhumbPoints.length).toBeGreaterThan(10);
    }
  });
});
