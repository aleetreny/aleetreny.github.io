import { describe, expect, it } from 'vitest';
import { INNER_PLANETS, isMarsRetrograde, planetPosition, solveKepler } from './model';

describe('mechanical orrery Keplerian solver', () => {
  it('solves Kepler equation accurately even for Mercury high eccentricity', () => {
    const e = 0.2056;
    for (const M of [0, 0.5, 1.7, 3.14, 5.2]) {
      const E = solveKepler(M, e);
      expect(E - e * Math.sin(E)).toBeCloseTo(M, 7);
    }
  });

  it('matches Mercury perihelion and aphelion distances to a(1 ± e)', () => {
    const mercury = INNER_PLANETS[0];
    let minR = Infinity;
    let maxR = 0;
    for (let d = 0; d < mercury.periodDays; d += 0.5) {
      const p = planetPosition(mercury, d);
      const r = Math.hypot(p.auX, p.auY);
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
    }
    expect(minR).toBeCloseTo(mercury.aAu * (1 - mercury.e), 3);
    expect(maxR).toBeCloseTo(mercury.aAu * (1 + mercury.e), 3);
  });

  it('produces Mars apparent retrograde motion near Earth–Mars opposition (~780 day synodic cycle)', () => {
    let retroDays = 0;
    let progradeDays = 0;
    for (let d = 0; d < 780; d += 2) {
      if (isMarsRetrograde(d)) retroDays += 2;
      else progradeDays += 2;
    }
    // Mars is retrograde roughly 65–80 days out of every ~780-day synodic cycle
    expect(retroDays).toBeGreaterThan(55);
    expect(retroDays).toBeLessThan(95);
    expect(progradeDays).toBeGreaterThan(680);
  });
});
