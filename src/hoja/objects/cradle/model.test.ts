import { describe, expect, it } from 'vitest';
import { BALL_COUNT, cradleEnergy, createCradle, pullSphere, stepCradle } from './model';

describe('Newton cradle physics', () => {
  it('transfers momentum cleanly for 1, 2, and 3 pulled spheres', () => {
    for (const [pattern, count] of [['1', 1], ['2', 2], ['3', 3]] as const) {
      const s = createCradle(pattern);
      const e0 = cradleEnergy(s);
      // Half a swing takes ~0.55 s; step 0.65 s in fine substeps
      for (let i = 0; i < 240; i++) stepCradle(s, 1 / 360);
      const e1 = cradleEnergy(s);
      expect(Math.abs(e1 - e0) / e0).toBeLessThan(0.02);

      // Rightmost `count` balls should be swinging right (positive angle),
      // while the leftmost `BALL_COUNT - count` balls remain essentially still near 0.
      for (let i = 0; i < BALL_COUNT; i++) {
        if (i >= BALL_COUNT - count) {
          expect(s.angles[i], `${pattern} ball ${i}`).toBeGreaterThan(0.35);
        } else {
          expect(Math.abs(s.angles[i]), `${pattern} still ball ${i}`).toBeLessThan(0.08);
        }
      }
    }
  });

  it('keeps spheres non-overlapping when pulling an inner sphere outward', () => {
    const s = createCradle('1');
    s.angles.fill(0);
    pullSphere(s, 2, -0.8);
    expect(s.angles[0]).toBeCloseTo(-0.8, 6);
    expect(s.angles[1]).toBeCloseTo(-0.8, 6);
    expect(s.angles[2]).toBeCloseTo(-0.8, 6);
    expect(s.angles[3]).toBeCloseTo(0, 6);
  });
});
