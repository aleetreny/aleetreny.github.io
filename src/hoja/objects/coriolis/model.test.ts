import { describe, expect, it } from 'vitest';
import {
  coriolisParameterE4,
  inertialPosition,
  rotatingPosition,
  sampleTrajectory,
  type LaunchSpec,
} from './model';

describe('coriolis turntable kinematics', () => {
  const baseSpec: LaunchSpec = {
    r0: { x: 0, y: 0 },
    target: { x: 0, y: 1 }, // straight south from pole (down in screen coords)
    speed: 0.55,
    hemisphere: 'north',
    omegaMul: 1.0,
  };

  it('travels in a dead-straight line in the inertial frame and deflects right in North / left in South', () => {
    const inertEnd = inertialPosition(baseSpec, 1.2);
    expect(inertEnd.x).toBeCloseTo(0, 8);
    expect(inertEnd.y).toBeCloseTo(0.66, 6);

    // Moving downward (+y), "right of motion" is -x in screen coords!
    const rotNorth = rotatingPosition(baseSpec, 1.2);
    expect(rotNorth.x).toBeLessThan(-0.3);

    // Southern hemisphere reverses deflection to +x (left of downward motion)
    const rotSouth = rotatingPosition({ ...baseSpec, hemisphere: 'south' }, 1.2);
    expect(rotSouth.x).toBeCloseTo(-rotNorth.x, 6);
    expect(rotSouth.x).toBeGreaterThan(0.3);
  });

  it('produces zero deflection when planet rotation omega = 0 and correct f at 36 deg (Malaga)', () => {
    const still = sampleTrajectory({ ...baseSpec, omegaMul: 0 }, 1.5);
    for (const p of still.rot) {
      expect(Math.abs(p.x)).toBeLessThan(1e-9);
    }
    // f(36°N) ≈ 2 * 7.2921e-5 * sin(36°) ≈ 0.857e-4 s^-1
    expect(coriolisParameterE4(36, 'north', 1)).toBeCloseTo(0.857, 2);
    expect(coriolisParameterE4(0, 'north', 1)).toBeCloseTo(0, 6);
  });
});
