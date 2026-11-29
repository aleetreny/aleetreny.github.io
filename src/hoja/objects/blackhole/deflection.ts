// G = c = M = 1. Impact parameters are in M, not in Schwarzschild radii.
export const CRITICAL_B = 3 * Math.sqrt(3);
export const PHOTON_SPHERE_RS = 1.5;
export const SHADOW_RS = CRITICAL_B / 2;
const LOG_MIN = -15;
const LOG_MAX = 9;
const SAMPLES = 2049;

function simpson(f: (x: number) => number, a: number, b: number, fa: number, fm: number, fb: number, tolerance: number, depth: number): number {
  const mid = (a + b) / 2;
  const fl = f((a + mid) / 2);
  const fr = f((mid + b) / 2);
  const whole = (b - a) * (fa + 4 * fm + fb) / 6;
  const left = (mid - a) * (fa + 4 * fl + fm) / 6;
  const right = (b - mid) * (fm + 4 * fr + fb) / 6;
  const correction = (left + right - whole) / 15;
  if (depth === 0 || Math.abs(correction) < tolerance) return left + right + correction;
  return simpson(f, a, mid, fa, fl, fm, tolerance / 2, depth - 1)
    + simpson(f, mid, b, fm, fr, fb, tolerance / 2, depth - 1);
}

/** Integrate the first integral of u″ + u = 3u² along the escaping orbit:
 *  (u′)² = b⁻² − u² + 2u³. At closest approach u = q, use
 *  u = q(1 − t²) to remove the turning-point singularity. */
export function integrateDeflection(b: number): number {
  if (b <= CRITICAL_B) return Infinity;
  let lo = 0;
  let hi = 1 / 3;
  const target = 1 / (b * b);
  for (let i = 0; i < 54; i++) {
    const u = (lo + hi) / 2;
    if (u * u * (1 - 2 * u) < target) lo = u;
    else hi = u;
  }
  const q = (lo + hi) / 2;
  const integrand = (t: number) => {
    const tt = t * t;
    return 2 / Math.sqrt(2 * (1 - 3 * q) + tt * (6 * q - 1 - 2 * q * tt));
  };
  return 2 * simpson(integrand, 0, 1, integrand(0), integrand(0.5), integrand(1), 1e-8, 24) - Math.PI;
}

let samples: Float64Array | undefined;

export function deflection(b: number): number {
  if (b <= CRITICAL_B) return Infinity;
  const logGap = Math.log((b - CRITICAL_B) / CRITICAL_B);
  if (logGap < LOG_MIN) return -logGap + Math.log(216 * (7 - 4 * Math.sqrt(3))) - Math.PI;
  if (logGap > LOG_MAX) return 4 / b + (15 * Math.PI / 4) / (b * b);
  samples ??= Float64Array.from({ length: SAMPLES }, (_, i) =>
    integrateDeflection(CRITICAL_B * (1 + Math.exp(LOG_MIN + i * (LOG_MAX - LOG_MIN) / (SAMPLES - 1)))));
  const index = (logGap - LOG_MIN) * (SAMPLES - 1) / (LOG_MAX - LOG_MIN);
  const base = Math.min(SAMPLES - 2, Math.max(0, Math.floor(index)));
  return samples[base] + (index - base) * (samples[base + 1] - samples[base]);
}
