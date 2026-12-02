// Exact Lagrangian double-pendulum physics integrated with 4th-order Runge–Kutta.
// Coordinates use standard mechanics angles: θ = 0 hangs straight down, +θ CCW.

export type DoublePendulumState = {
  t1: number;
  t2: number;
  w1: number;
  w2: number;
};

export type DoublePendulumParams = {
  l1: number; // metres (scaled for visual cadence)
  l2: number;
  m1: number; // kg
  m2: number;
  g: number;  // m/s²
};

export const DEFAULT_PARAMS: DoublePendulumParams = {
  l1: 1.0,
  l2: 0.9,
  m1: 1.2,
  m2: 1.0,
  g: 9.81,
};

export const TWIN_OFFSET_RAD = (0.1 * Math.PI) / 180; // 0.1° separation
const MAX_OMEGA = 26;

function clampOmega(w: number): number {
  if (!Number.isFinite(w)) return 0;
  return Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, w));
}

export function derivatives(s: DoublePendulumState, p: DoublePendulumParams = DEFAULT_PARAMS): DoublePendulumState {
  const { t1, t2, w1, w2 } = s;
  const { l1, l2, m1, m2, g } = p;
  const delta = t1 - t2;
  const sinD = Math.sin(delta);
  const cosD = Math.cos(delta);
  const denomBase = 2 * m1 + m2 - m2 * Math.cos(2 * delta);

  const dw1 = (
    -g * (2 * m1 + m2) * Math.sin(t1)
    - m2 * g * Math.sin(t1 - 2 * t2)
    - 2 * sinD * m2 * (w2 * w2 * l2 + w1 * w1 * l1 * cosD)
  ) / (l1 * denomBase);

  const dw2 = (
    2 * sinD * (
      w1 * w1 * l1 * (m1 + m2)
      + g * (m1 + m2) * Math.cos(t1)
      + w2 * w2 * l2 * m2 * cosD
    )
  ) / (l2 * denomBase);

  return { t1: w1, t2: w2, w1: dw1, w2: dw2 };
}

function addScaled(a: DoublePendulumState, b: DoublePendulumState, k: number): DoublePendulumState {
  return {
    t1: a.t1 + b.t1 * k,
    t2: a.t2 + b.t2 * k,
    w1: a.w1 + b.w1 * k,
    w2: a.w2 + b.w2 * k,
  };
}

export function stepRK4(
  s: DoublePendulumState,
  dt: number,
  p: DoublePendulumParams = DEFAULT_PARAMS,
): DoublePendulumState {
  const k1 = derivatives(s, p);
  const k2 = derivatives(addScaled(s, k1, dt * 0.5), p);
  const k3 = derivatives(addScaled(s, k2, dt * 0.5), p);
  const k4 = derivatives(addScaled(s, k3, dt), p);

  return {
    t1: s.t1 + (dt / 6) * (k1.t1 + 2 * k2.t1 + 2 * k3.t1 + k4.t1),
    t2: s.t2 + (dt / 6) * (k1.t2 + 2 * k2.t2 + 2 * k3.t2 + k4.t2),
    w1: clampOmega(s.w1 + (dt / 6) * (k1.w1 + 2 * k2.w1 + 2 * k3.w1 + k4.w1)),
    w2: clampOmega(s.w2 + (dt / 6) * (k1.w2 + 2 * k2.w2 + 2 * k3.w2 + k4.w2)),
  };
}

/** Total mechanical energy (kinetic + gravitational potential, zero at bottom). */
export function mechanicalEnergy(s: DoublePendulumState, p: DoublePendulumParams = DEFAULT_PARAMS) {
  const { t1, t2, w1, w2 } = s;
  const { l1, l2, m1, m2, g } = p;
  const v1Sq = (l1 * w1) ** 2;
  const v2Sq = v1Sq + (l2 * w2) ** 2 + 2 * l1 * l2 * w1 * w2 * Math.cos(t1 - t2);
  const kinetic = 0.5 * m1 * v1Sq + 0.5 * m2 * v2Sq;
  const y1 = l1 * (1 - Math.cos(t1));
  const y2 = y1 + l2 * (1 - Math.cos(t2));
  const potential = m1 * g * y1 + m2 * g * y2;
  return { kinetic, potential };
}

export function totalEnergy(s: DoublePendulumState, p: DoublePendulumParams = DEFAULT_PARAMS): number {
  const { kinetic, potential } = mechanicalEnergy(s, p);
  return kinetic + potential;
}

/** Planar joint positions in mm around the pivot (cx, cy). */
export function jointPositions(
  s: DoublePendulumState,
  cx: number,
  cy: number,
  arm1Mm: number,
  arm2Mm: number,
) {
  const x1 = cx + arm1Mm * Math.sin(s.t1);
  const y1 = cy + arm1Mm * Math.cos(s.t1);
  const x2 = x1 + arm2Mm * Math.sin(s.t2);
  const y2 = y1 + arm2Mm * Math.cos(s.t2);
  return { x1, y1, x2, y2 };
}

/** Shortest angular distance between two double-pendulum configurations, in degrees. */
export function angularSeparationDeg(a: DoublePendulumState, b: DoublePendulumState): number {
  const wrap = (d: number) => {
    let r = (d + Math.PI) % (2 * Math.PI);
    if (r < 0) r += 2 * Math.PI;
    return r - Math.PI;
  };
  const d1 = wrap(a.t1 - b.t1);
  const d2 = wrap(a.t2 - b.t2);
  return (Math.hypot(d1, d2) * 180) / Math.PI;
}

/** Iconic high-energy initial condition that exhibits rich loops and dramatic twin divergence. */
export function initialPreset(variant = 0): DoublePendulumState {
  const presets: DoublePendulumState[] = [
    { t1: 2.38, t2: 2.08, w1: 0, w2: 0 },
    { t1: Math.PI * 0.88, t2: -Math.PI * 0.42, w1: 0, w2: 0 },
    { t1: 1.92, t2: 2.75, w1: 0.4, w2: -0.6 },
  ];
  return { ...presets[((variant % presets.length) + presets.length) % presets.length] };
}
