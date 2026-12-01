// Five-sphere Newton's cradle physics with exact elastic momentum & energy conservation.
// Each sphere hangs at length L from its own pivot spaced by sphere diameter D = 2R.

export const BALL_COUNT = 5;
export const BALL_R = 5.4; // mm
export const BALL_D = BALL_R * 2; // 10.8 mm spacing
export const CORD_L = 40; // mm
export const PIVOT_Y = 9.5; // mm
export const CENTER_X = 57; // mm
export const GRAVITY_OMEGA_SQ = 34; // g / L in rad/s² (snappy desk cadence)
export const MAX_ANGLE = 1.08; // ~62°

export type CradleState = {
  /** Angle in radians for each sphere (0 = vertical, negative = left, positive = right). */
  angles: number[];
  /** Angular velocities in rad/s. */
  omegas: number[];
  /** Most recent impact intensity (0..1) and contact index (0..3) for visual pulse. */
  flashIntensity: number;
  flashPair: number;
  /** Total elastic collision count. */
  impacts: number;
};

export function pivotX(index: number): number {
  return CENTER_X + (index - (BALL_COUNT - 1) / 2) * BALL_D;
}

export function ballCenter(index: number, angle: number): { x: number; y: number } {
  return {
    x: pivotX(index) + CORD_L * Math.sin(angle),
    y: PIVOT_Y + CORD_L * Math.cos(angle),
  };
}

export function createCradle(pattern: '1' | '2' | '3' | '4' | 'sym' = '1'): CradleState {
  const angles = new Array<number>(BALL_COUNT).fill(0);
  const omegas = new Array<number>(BALL_COUNT).fill(0);
  const lift = 0.72;
  if (pattern === '1') {
    angles[0] = -lift;
  } else if (pattern === '2') {
    angles[0] = -lift;
    angles[1] = -lift;
  } else if (pattern === '3') {
    angles[0] = -lift;
    angles[1] = -lift;
    angles[2] = -lift;
  } else if (pattern === '4') {
    angles[0] = -lift;
    angles[1] = -lift;
    angles[2] = -lift;
    angles[3] = -lift;
  } else {
    angles[0] = -lift;
    angles[BALL_COUNT - 1] = lift;
  }
  return { angles, omegas, flashIntensity: 0, flashPair: 0, impacts: 0 };
}

/** Mechanical energy (dimensionless, proportional to joules: Σ [0.5 ω² + (g/L)(1 - cos θ)]). */
export function cradleEnergy(s: CradleState): number {
  let e = 0;
  for (let i = 0; i < BALL_COUNT; i++) {
    e += 0.5 * s.omegas[i] * s.omegas[i] + GRAVITY_OMEGA_SQ * (1 - Math.cos(s.angles[i]));
  }
  return e;
}

/** Total angular momentum proxy Σ ω_i. */
export function totalMomentum(s: CradleState): number {
  let p = 0;
  for (let i = 0; i < BALL_COUNT; i++) p += s.omegas[i];
  return p;
}

/** Advance Newton's cradle by `dt` seconds with exact pairwise elastic contact resolution. */
export function stepCradle(s: CradleState, dt: number, damping = 0): void {
  // Semi-implicit Euler in fine substeps (dt ~ 1/360) for crisp symplectic stability
  for (let i = 0; i < BALL_COUNT; i++) {
    const acc = -GRAVITY_OMEGA_SQ * Math.sin(s.angles[i]) - damping * s.omegas[i];
    s.omegas[i] += acc * dt;
    s.angles[i] += s.omegas[i] * dt;
    if (s.angles[i] < -MAX_ANGLE) {
      s.angles[i] = -MAX_ANGLE;
      if (s.omegas[i] < 0) s.omegas[i] = 0;
    } else if (s.angles[i] > MAX_ANGLE) {
      s.angles[i] = MAX_ANGLE;
      if (s.omegas[i] > 0) s.omegas[i] = 0;
    }
  }

  // Resolve adjacent sphere collisions iteratively so wave propagates through touching balls
  // in exact Newton order (equal masses -> exact velocity exchange when approaching).
  let maxHit = 0;
  let hitPair = s.flashPair;
  let countedImpact = false;

  for (let iter = 0; iter < 12; iter++) {
    let anyResolved = false;
    for (let i = 0; i < BALL_COUNT - 1; i++) {
      // Since pivots are spaced by BALL_D, spheres touch when θ_i >= θ_{i+1}
      if (s.angles[i] >= s.angles[i + 1] - 1e-6) {
        const rel = s.omegas[i] - s.omegas[i + 1];
        if (rel > 1e-6) {
          // Equal-mass perfectly elastic collision exchanges angular velocities
          const tmp = s.omegas[i];
          s.omegas[i] = s.omegas[i + 1];
          s.omegas[i + 1] = tmp;
          if (rel > maxHit) {
            maxHit = rel;
            hitPair = i;
          }
          countedImpact = true;
          anyResolved = true;
        }
        if (s.angles[i] > s.angles[i + 1]) {
          const mid = 0.5 * (s.angles[i] + s.angles[i + 1]);
          s.angles[i] = mid;
          s.angles[i + 1] = mid;
        }
      }
    }
    if (!anyResolved) break;
  }

  if (countedImpact && maxHit > 0.35) {
    s.impacts += 1;
    s.flashIntensity = Math.min(1, Math.max(s.flashIntensity, maxHit / 5.5));
    s.flashPair = hitPair;
  }
  s.flashIntensity = Math.max(0, s.flashIntensity - dt * 4.5);
}

/** Pull sphere `index` to `targetAngle`, carrying adjacent spheres along so no interpenetration occurs. */
export function pullSphere(s: CradleState, index: number, targetAngle: number): void {
  const clamped = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, targetAngle));
  s.angles[index] = clamped;
  s.omegas[index] = 0;
  if (clamped < 0) {
    for (let j = index - 1; j >= 0; j--) {
      if (s.angles[j] > clamped) {
        s.angles[j] = clamped;
        s.omegas[j] = 0;
      }
    }
  } else if (clamped > 0) {
    for (let j = index + 1; j < BALL_COUNT; j++) {
      if (s.angles[j] < clamped) {
        s.angles[j] = clamped;
        s.omegas[j] = 0;
      }
    }
  }
}
