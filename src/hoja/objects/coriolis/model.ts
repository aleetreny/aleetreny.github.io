// Exact analytical kinematics of a frictionless parcel on a rotating turntable
// (polar projection of Earth's Northern or Southern hemisphere).
//
// In the inertial (Space) frame, a launched parcel travels in a straight line:
//   r_inert(t) = r0 + v_inert * t
// In the co-rotating (Earth) frame, the same point is rotated by -omega * t:
//   r_rot(t) = R(-omega * t) * r_inert(t)
// Northern hemisphere viewed from above North Pole rotates counter-clockwise
// (in screen y-down coordinates: screen angular velocity = -omegaRad),
// deflecting moving parcels to the RIGHT of motion; Southern hemisphere flips sign.

export type Hemisphere = 'north' | 'south';
export type RefFrame = 'earth' | 'space';

export type Vec2 = { x: number; y: number };

export type LaunchSpec = {
  /** Start point on unit disc (radius <= 1), screen coords (x right, y down). */
  r0: Vec2;
  /** Desired initial target direction on unit disc. */
  target: Vec2;
  /** Launch speed in disc radii per second. */
  speed: number;
  /** Hemisphere sign: north = +1 (CCW planet, deflects right), south = -1 (CW planet, deflects left). */
  hemisphere: Hemisphere;
  /** Dimensionless spin multiplier omegaMul in [0..2], 1.0 = canonical turntable spin. */
  omegaMul: number;
};

const BASE_OMEGA = 0.85; // rad/s visual turntable spin at 1.0x Earth

/** Signed screen-coordinate angular velocity (y-down: negative = CCW, positive = CW). */
export function screenOmega(hemisphere: Hemisphere, omegaMul: number): number {
  const clamped = Math.max(0, Math.min(2, omegaMul));
  return (hemisphere === 'north' ? -1 : 1) * BASE_OMEGA * clamped;
}

/** Exact straight-line inertial position at time t >= 0 (in unit-disc coordinates). */
export function inertialPosition(spec: LaunchSpec, t: number): Vec2 {
  const dx = spec.target.x - spec.r0.x;
  const dy = spec.target.y - spec.r0.y;
  const len = Math.hypot(dx, dy) || 1;
  // Launch radially/straight in inertial space from r0 toward target
  const vx = (dx / len) * spec.speed;
  const vy = (dy / len) * spec.speed;
  return {
    x: spec.r0.x + vx * t,
    y: spec.r0.y + vy * t,
  };
}

/** Exact rotating-frame (Earth) position at time t >= 0 by rotating inertial
 *  coordinates backwards by the turntable angle theta = screenOmega * t. */
export function rotatingPosition(spec: LaunchSpec, t: number): Vec2 {
  const p = inertialPosition(spec, t);
  const theta = -screenOmega(spec.hemisphere, spec.omegaMul) * t;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return {
    x: p.x * c - p.y * s,
    y: p.x * s + p.y * c,
  };
}

/** Coriolis parameter f = 2 * Omega_Earth * sin(lat) in 10^-4 s^-1 for educational readout. */
export function coriolisParameterE4(latDeg: number, hemisphere: Hemisphere, omegaMul: number): number {
  const sign = hemisphere === 'north' ? 1 : -1;
  const omegaEarth = 7.2921e-5 * Math.max(0, Math.min(2, omegaMul));
  return sign * 2 * omegaEarth * Math.sin((latDeg * Math.PI) / 180) * 1e4;
}

/** Sample a complete trajectory up to tMax (stopping at unit-disc rim r = 0.98). */
export function sampleTrajectory(
  spec: LaunchSpec,
  tMax: number,
  steps = 72,
): { inert: Vec2[]; rot: Vec2[]; hitTime: number } {
  const inert: Vec2[] = [];
  const rot: Vec2[] = [];
  let hitTime = tMax;
  for (let i = 0; i <= steps; i += 1) {
    const t = (tMax * i) / steps;
    const pi = inertialPosition(spec, t);
    const pr = rotatingPosition(spec, t);
    inert.push(pi);
    rot.push(pr);
    if (Math.hypot(pi.x, pi.y) >= 0.97 && i > 2) {
      hitTime = t;
      break;
    }
  }
  return { inert, rot, hitTime };
}
