// Benford's law — leading-digit distribution P(d) = log10(1 + 1/d) for d = 1..9.
//
// Compares genuine scale-invariant sequences (powers of 2, Fibonacci via BigInt,
// log-normal financial sizes) against uniform / tampered counts using exact
// Pearson χ² (df = 8, α = 0.05 critical value 15.507) and Nigrini MAD.

import { mulberry32 } from '../../../lib/world/rng';

export type DatasetId = 'pow2' | 'fib' | 'lognorm' | 'uniform';

export const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Exact theoretical Benford probability P(d) = log10(1 + 1/d). */
export const BENFORD_EXPECTED: readonly number[] = DIGITS.map((d) => Math.log10(1 + 1 / d));

/** Critical Pearson χ² value for df = 8 at α = 0.05. */
export const CHI2_CRITICAL_05 = 15.507;

export function baseCounts(dataset: DatasetId): number[] {
  const counts = Array<number>(9).fill(0);
  if (dataset === 'pow2') {
    // Leading digit of 2^n via fractional part of n * log10(2), exact for n <= 300.
    const log10_2 = Math.log10(2);
    for (let n = 1; n <= 300; n += 1) {
      const frac = (n * log10_2) % 1;
      const d = Math.min(9, Math.max(1, Math.floor(10 ** frac)));
      counts[d - 1] += 1;
    }
    return counts;
  }
  if (dataset === 'fib') {
    let a = 1n;
    let b = 1n;
    for (let i = 0; i < 300; i += 1) {
      const d = Number(a.toString()[0]);
      counts[d - 1] += 1;
      const next = a + b;
      a = b;
      b = next;
    }
    return counts;
  }
  const rng = mulberry32(dataset === 'lognorm' ? 20260417 : 20260991);
  if (dataset === 'lognorm') {
    // Box-Muller log-normal with σ = 2.4 spans several orders of magnitude.
    for (let i = 0; i < 400; i += 1) {
      const u1 = Math.max(1e-9, rng());
      const u2 = rng();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      const val = Math.exp(2.4 * z + 5);
      const lead = Math.floor(val / 10 ** Math.floor(Math.log10(val)));
      const d = Math.min(9, Math.max(1, lead));
      counts[d - 1] += 1;
    }
    return counts;
  }
  // Fixed-range uniform numbers [100, 999]: violates scale invariance (~11.1% each).
  for (let i = 0; i < 360; i += 1) {
    const val = 100 + Math.floor(rng() * 900);
    const d = Math.floor(val / 100);
    counts[d - 1] += 1;
  }
  return counts;
}

export function evaluateBenford(counts: readonly number[]) {
  const total = counts.reduce((sum, c) => sum + c, 0);
  const proportions = counts.map((c) => (total > 0 ? c / total : 0));
  let chi2 = 0;
  let absDiff = 0;
  for (let i = 0; i < 9; i += 1) {
    const expected = BENFORD_EXPECTED[i] * total;
    const diff = counts[i] - expected;
    if (expected > 0) chi2 += (diff * diff) / expected;
    absDiff += Math.abs(proportions[i] - BENFORD_EXPECTED[i]);
  }
  const mad = absDiff / 9;
  const anomaly = chi2 > CHI2_CRITICAL_05;
  return { total, proportions, chi2, mad, anomaly };
}
