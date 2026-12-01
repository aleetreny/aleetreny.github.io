import { describe, expect, it } from 'vitest';
import { blindSpotAngleDeg, isInBlindSpot, solveEyeOptics } from './model';

describe('human eye paraxial optics and Mariotte blind spot', () => {
  it('accommodates cleanly for a normal eye across near and far distances', () => {
    const far = solveEyeOptics(3.5, 'normal', 0);
    const near = solveEyeOptics(0.22, 'normal', 0);

    expect(far.inFocus).toBe(true);
    expect(near.inFocus).toBe(true);
    expect(near.accommodationD).toBeGreaterThan(far.accommodationD + 3.5);
    expect(near.lensBulge).toBeGreaterThan(far.lensBulge);
  });

  it('focuses in front of the retina in myopia and snaps sharp with -3 D concave glasses', () => {
    const uncorrected = solveEyeOptics(3.5, 'myopia', 0);
    const corrected = solveEyeOptics(3.5, 'myopia', -3);

    expect(uncorrected.inFocus).toBe(false);
    expect(uncorrected.focalRatio).toBeLessThan(0.9);
    expect(corrected.inFocus).toBe(true);
    expect(corrected.focalRatio).toBeCloseTo(1, 2);
  });

  it('detects the anatomical 15 deg optic-disc blind spot zone', () => {
    const angle = blindSpotAngleDeg(91, 340); // ~15 deg
    expect(angle).toBeGreaterThan(14);
    expect(angle).toBeLessThan(16);
    expect(isInBlindSpot(angle)).toBe(true);
    expect(isInBlindSpot(5)).toBe(false);
  });
});
