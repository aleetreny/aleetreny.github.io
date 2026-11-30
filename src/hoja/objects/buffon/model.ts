// Buffon's needle geometric probability model (short-needle regime L <= t).
//
// Needles of length L = ratio * t dropped uniformly across an exact integer
// number of parallel plank intervals spaced t apart cross a line with exact
// probability P = 2 * ratio / π, giving the estimator π̂ = 2 * ratio * N / C.

export type Needle = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  crosses: boolean;
};

export const PLANK_SPACING = 8; // mm
export const PLANK_OFFSET = 6; // mm top margin (> L_max / 2 = 4 mm so needles never clip)
export const PLANK_BANDS = 4; // 4 exact intervals: lines at y = 6, 14, 22, 30, 38 mm

/** Exact Buffon crossing probability for L <= t. */
export function exactCrossingProb(ratio: number): number {
  return (2 * ratio) / Math.PI;
}

/** Drop a single uniform random needle across the exact integer plank bands. */
export function dropNeedle(width: number, ratio: number, rand: () => number): Needle {
  const length = ratio * PLANK_SPACING;
  const marginX = length * 0.52;
  const cx = marginX + rand() * Math.max(1, width - 2 * marginX);
  // Sample cy uniformly over an exact integer multiple of PLANK_SPACING so
  // distance modulo PLANK_SPACING is strictly Uniform[0, t) with zero edge bias.
  const cy = PLANK_OFFSET + rand() * (PLANK_BANDS * PLANK_SPACING);
  const theta = rand() * Math.PI;
  const dx = (length / 2) * Math.cos(theta);
  const dy = (length / 2) * Math.sin(theta);
  const y1 = cy - dy;
  const y2 = cy + dy;
  const crosses = Math.floor((y1 - PLANK_OFFSET) / PLANK_SPACING) !== Math.floor((y2 - PLANK_OFFSET) / PLANK_SPACING);
  return { x1: cx - dx, y1, x2: cx + dx, y2, crosses };
}

/** Estimate π from `crossings` out of `total` needles at length/spacing `ratio`. */
export function estimatePi(total: number, crossings: number, ratio: number): number | null {
  if (total <= 0 || crossings <= 0) return null;
  return (2 * ratio * total) / crossings;
}
