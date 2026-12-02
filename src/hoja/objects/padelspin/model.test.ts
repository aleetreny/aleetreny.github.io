import { describe, expect, it } from 'vitest';
import { SHOTS, simulateShot } from './model';

describe('padelspin aerodynamics & glass-bounce model', () => {
  it('clears the 3 m back glass wall (Por 3) on heavy topspin smash', () => {
    const por3 = SHOTS.find((s) => s.id === 'por3')!;
    const res = simulateShot(por3);
    expect(res.hitNet).toBe(false);
    expect(res.firstBounceX).toBeGreaterThan(10);
    expect(res.clearedPor3).toBe(true);
    expect(res.outcome).toBe('por3');
  });

  it('drops lower off the back glass wall with heavy slice (Víbora) than with topspin', () => {
    const vibora = SHOTS.find((s) => s.id === 'vibora')!;
    const sliceRes = simulateShot(vibora, -3000);
    const topRes = simulateShot(vibora, 3000);

    expect(sliceRes.hitGlass).toBe(true);
    // Slice stays lower after glass bounce than topspin at identical launch angle/speed
    const slicePeak = sliceRes.peakAfterGlassY ?? sliceRes.glassHitY ?? 0;
    const topPeak = topRes.clearedPor3 ? 3.5 : (topRes.peakAfterGlassY ?? topRes.glassHitY ?? 0);
    expect(slicePeak).toBeLessThan(topPeak);
  });

  it('produces finite valid trajectories for all four presets at extreme spin bounds', () => {
    for (const preset of SHOTS) {
      for (const spin of [-3600, 0, 3600]) {
        const sim = simulateShot(preset, spin);
        expect(sim.samples.length, `${preset.id}@${spin}`).toBeGreaterThan(5);
        for (const p of sim.samples) {
          expect(Number.isFinite(p.x)).toBe(true);
          expect(Number.isFinite(p.y)).toBe(true);
        }
      }
    }
  });
});
