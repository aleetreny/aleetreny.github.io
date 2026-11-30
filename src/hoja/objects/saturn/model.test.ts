import { describe, expect, it } from 'vitest';
import {
  CASSINI_RESONANCE_RS,
  MIMAS_RADIUS_RS,
  RING_BANDS,
  ROCHE_LIMIT_RS,
  createRingParticles,
  keplerOmega,
  orbitalPeriodHours,
  tidalDisruption,
} from './model';

describe('saturn rings, Cassini 2:1 resonance, and Roche limit physics', () => {
  it('places the 2:1 Mimas resonance right at the inner Cassini Division edge', () => {
    const tMimas = orbitalPeriodHours(MIMAS_RADIUS_RS);
    const tCassini = orbitalPeriodHours(CASSINI_RESONANCE_RS);
    expect(tMimas / tCassini).toBeCloseTo(2, 10);
    expect(CASSINI_RESONANCE_RS).toBeGreaterThan(1.9);
    expect(CASSINI_RESONANCE_RS).toBeLessThan(2.0);
  });

  it('obeys Keplerian differential rotation ω(r) ∝ r^(-3/2) and leaves the Cassini gap clear', () => {
    expect(keplerOmega(1.5)).toBeGreaterThan(keplerOmega(2.2));
    expect(keplerOmega(1.0) / keplerOmega(4.0)).toBeCloseTo(8, 10);

    const particles = createRingParticles(400);
    for (const p of particles) {
      const inGap = p.r > RING_BANDS.cassiniInner && p.r < RING_BANDS.cassiniOuter;
      expect(inGap).toBe(false);
    }
  });

  it('keeps an icy moonlet intact outside the Roche limit and disrupts it inside', () => {
    expect(ROCHE_LIMIT_RS).toBeCloseTo(2.21, 1);
    expect(tidalDisruption(2.8)).toBe(0);
    expect(tidalDisruption(ROCHE_LIMIT_RS)).toBe(0);
    expect(tidalDisruption(1.8)).toBeGreaterThan(0.8);
  });
});
