import { describe, expect, it } from 'vitest';
import {
  SIDEREAL_DAY_HOURS,
  STATIONS,
  bobHitsPeg,
  foucaultBobPosition,
  fullRotationHours,
  precessionDegPerHour,
} from './model';

describe('Foucault pendulum kinematics', () => {
  it('computes accurate precession rate and period for Málaga (36.72° N)', () => {
    const rate = precessionDegPerHour(STATIONS.malaga.latDeg);
    const period = fullRotationHours(STATIONS.malaga.latDeg);
    expect(rate).toBeCloseTo(8.994, 2);
    expect(period).toBeCloseTo(40.03, 1);
  });

  it('reverses precession in the Southern Hemisphere and stops at the Equator', () => {
    expect(precessionDegPerHour(STATIONS.equator.latDeg)).toBeCloseTo(0, 6);
    expect(fullRotationHours(STATIONS.equator.latDeg)).toBe(Infinity);
    expect(precessionDegPerHour(STATIONS.pole.latDeg)).toBeCloseTo(360 / SIDEREAL_DAY_HOURS, 4);
    expect(fullRotationHours(STATIONS.pole.latDeg)).toBeCloseTo(SIDEREAL_DAY_HOURS, 4);
    expect(precessionDegPerHour(STATIONS.ba.latDeg)).toBeLessThan(-8);
  });

  it('strikes the North peg when swinging along the meridian at peak amplitude', () => {
    const pos = foucaultBobPosition(0, 0, -Math.PI / 2, STATIONS.malaga.latDeg, 33.5);
    expect(bobHitsPeg(pos.x, pos.y, 0, 33.5)).toBe(true);
    expect(bobHitsPeg(pos.x, pos.y, 6, 33.5)).toBe(false);
  });
});
