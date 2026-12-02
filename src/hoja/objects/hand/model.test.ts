import { describe, expect, it } from 'vitest';
import { FINGERS, GESTURES, solveFinger, totalExcursionMm } from './model';

describe('hand skeleton tendon-pulley biomechanics', () => {
  it('couples DIP flexion at ~0.67 of PIP flexion and yields physiological wrist excursion', () => {
    const middle = FINGERS[2];
    const open = solveFinger(middle, 0);
    const closed = solveFinger(middle, 1);

    expect(open.excursionMm).toBe(0);
    expect(open.segments).toHaveLength(3);
    expect(closed.anglesRad[2] / closed.anglesRad[1]).toBeCloseTo(0.67, 2);
    // Real middle finger flexor digitorum profundus excursion is ~20–26 mm
    expect(closed.excursionMm).toBeGreaterThan(18);
    expect(closed.excursionMm).toBeLessThan(28);
    // Curled fingertip moves back toward the palm (larger y than extended tip)
    expect(closed.tip.y).toBeGreaterThan(open.tip.y + 30);
  });

  it('produces zero excursion when open and maximum excursion in a full fist', () => {
    expect(totalExcursionMm(GESTURES.open)).toBeCloseTo(0, 6);
    const pinch = totalExcursionMm(GESTURES.pinch);
    const fist = totalExcursionMm(GESTURES.fist);
    expect(pinch).toBeGreaterThan(20);
    expect(fist).toBeGreaterThan(pinch * 2);
  });

  it('gives the thumb two phalanges and opposes it across the palm when flexed', () => {
    const thumb = FINGERS[0];
    const open = solveFinger(thumb, 0);
    const closed = solveFinger(thumb, 1);
    expect(open.segments).toHaveLength(2);
    // Opposition brings the thumb tip rightward across the palm
    expect(closed.tip.x).toBeGreaterThan(open.tip.x + 12);
  });
});
