// Exact Binomial PMF, De Moivre-Laplace Gaussian density, and peg-lattice
// simulation for a 10-row Galton board (quincunx).

export const ROWS = 10;
export const BINS = ROWS + 1; // 11 bins: k = 0..10

export function binomialCoeff(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let res = 1;
  const m = Math.min(k, n - k);
  for (let i = 1; i <= m; i += 1) {
    res = (res * (n - m + i)) / i;
  }
  return res;
}

/** Exact Binomial(n, p) probability mass for k = 0..n. */
export function binomialPmf(n: number, p: number): number[] {
  const clamped = Math.max(0.01, Math.min(0.99, p));
  return Array.from({ length: n + 1 }, (_, k) => binomialCoeff(n, k) * clamped ** k * (1 - clamped) ** (n - k));
}

/** Continuous Gaussian approximation N(np, np(1-p)) evaluated at x. */
export function gaussianDensity(x: number, n: number, p: number): number {
  const mu = n * p;
  const sigma = Math.sqrt(Math.max(1e-6, n * p * (1 - p)));
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

/** Sample one bead's row-by-row right-step count trajectory of length ROWS + 1. */
export function sampleBeadPath(p: number, rand: () => number): number[] {
  const path: number[] = [0];
  let right = 0;
  for (let r = 0; r < ROWS; r += 1) {
    if (rand() < p) right += 1;
    path.push(right);
  }
  return path;
}

/** Sample mean and sample standard deviation of a bin count array. */
export function empiricalStats(counts: readonly number[]) {
  let total = 0;
  let sum = 0;
  for (let k = 0; k < counts.length; k += 1) {
    total += counts[k];
    sum += k * counts[k];
  }
  if (total === 0) return { total: 0, mean: 0, sd: 0 };
  const mean = sum / total;
  let sq = 0;
  for (let k = 0; k < counts.length; k += 1) {
    const d = k - mean;
    sq += counts[k] * d * d;
  }
  return { total, mean, sd: Math.sqrt(sq / total) };
}
