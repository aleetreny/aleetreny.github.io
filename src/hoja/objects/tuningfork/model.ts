// Euler-Bernoulli cantilever beam modes and 2D acoustic quadrupole pressure field
// for a symmetric machined steel tuning fork.

export type ForkMode = 'fundamental' | 'overtone';

export type PitchSpec = {
  id: 'c4' | 'a4' | 'e5';
  label: string;
  hz: number;
};

export const PITCHES: readonly PitchSpec[] = [
  { id: 'c4', label: 'C4', hz: 261.63 },
  { id: 'a4', label: 'A4', hz: 440.0 },
  { id: 'e5', label: 'E5', hz: 659.25 },
];

/** Frequency ratio of the 2nd cantilever bending mode ("clang" overtone) to the fundamental: (β₂/β₁)². */
export const OVERTONE_RATIO = (4.694091 / 1.875104) ** 2; // ≈ 6.2669

/** Normalized stationary node position u ∈ (0, 1) from root to tip in the 2nd bending mode. */
export const OVERTONE_NODE_U = 0.7834;

const BETA_1 = 1.87510407;
const SIGMA_1 = 0.73409551;
const BETA_2 = 4.69409113;
const SIGMA_2 = 1.01846732;

/**
 * Exact clamped-free Euler-Bernoulli cantilever mode shape W(u) for u ∈ [0, 1]
 * (u = 0 at the U-yoke root, u = 1 at the free prong tip), normalized so W(1) = 1.
 */
export function cantileverShape(u: number, mode: ForkMode): number {
  const clamped = Math.max(0, Math.min(1, u));
  const beta = mode === 'fundamental' ? BETA_1 : BETA_2;
  const sigma = mode === 'fundamental' ? SIGMA_1 : SIGMA_2;
  const raw = (x: number) =>
    Math.cosh(beta * x) - Math.cos(beta * x) - sigma * (Math.sinh(beta * x) - Math.sin(beta * x));
  return raw(clamped) / raw(1);
}

/**
 * Far-field / near-field acoustic quadrupole pressure amplitude at point (dx, dy)
 * relative to the midpoint between the two counter-oscillating prongs.
 * Because the two prongs move symmetrically in opposite phase (breathing mode),
 * pressure cancels cleanly along the four diagonal axes θ = ±45°, ±135° (cos(2θ) = 0).
 */
export function quadrupolePressure(dx: number, dy: number, k: number, phaseRad: number): number {
  const r = Math.hypot(dx, dy);
  if (r < 2) return 0;
  const theta = Math.atan2(dy, dx);
  const directivity = Math.cos(2 * theta);
  const decay = 1 / Math.sqrt(r * 0.08 + 1);
  return directivity * Math.sin(k * r - phaseRad) * decay;
}

/** Exponential ring-down amplitude after `elapsedSec` seconds. */
export function decayEnvelope(elapsedSec: number, mode: ForkMode): number {
  const rate = mode === 'fundamental' ? 0.36 : 0.72;
  return Math.exp(-rate * Math.max(0, elapsedSec));
}
