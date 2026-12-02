// Exact combinatorics and simulation for the Secretary / Optimal Stopping Problem.
//
// Given N hidden candidates arriving in uniformly random order (ranks 1 = worst .. N = best):
// Under the "reject first r, then pick the first candidate better than all seen so far
// (or the last candidate if none beats them)" strategy:
//   P(win | r = 0) = 1 / N
//   P(win | r >= 1) = (r / N) * sum_{k = r + 1}^{N} 1 / (k - 1)
// As N -> ∞, optimal r*/N -> 1/e ≈ 0.36788 and P(win) -> 1/e ≈ 36.79%.

export const DECK_SIZE = 20;
export const ONE_OVER_E = 1 / Math.E;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Exact probability of picking the single best candidate (#N) out of `n` using cutoff `r`. */
export function exactWinProb(r: number, n = DECK_SIZE): number {
  const k = Math.max(0, Math.min(n - 1, Math.floor(r)));
  if (n <= 0) return 0;
  if (k === 0) return 1 / n;
  let harmonic = 0;
  for (let i = k + 1; i <= n; i++) {
    harmonic += 1 / (i - 1);
  }
  return (k / n) * harmonic;
}

/** Optimal cutoff r* maximizing exactWinProb(r, n). */
export function optimalCutoff(n = DECK_SIZE): number {
  let bestR = 0;
  let bestP = -1;
  for (let r = 0; r < n; r++) {
    const p = exactWinProb(r, n);
    if (p > bestP) {
      bestP = p;
      bestR = r;
    }
  }
  return bestR;
}

/** Generate a shuffled deck of hidden quality scores 1..n (where n is the true #1 champion). */
export function createDeck(seed: number, n = DECK_SIZE): number[] {
  const arr = Array.from({ length: n }, (_, i) => i + 1);
  const rand = mulberry32(seed);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/** Relative rank of card at `index` among cards `0..index` (1 = best seen so far). */
export function relativeRank(deck: readonly number[], index: number): number {
  const val = deck[index];
  let better = 0;
  for (let i = 0; i < index; i++) {
    if (deck[i] > val) better++;
  }
  return better + 1;
}

/** Execute the look-then-leap rule with cutoff `r` on a single deck. Returns chosen index. */
export function runStrategy(deck: readonly number[], r: number): number {
  const n = deck.length;
  const k = Math.max(0, Math.min(n - 1, Math.floor(r)));
  let benchmark = -Infinity;
  for (let i = 0; i < k; i++) {
    if (deck[i] > benchmark) benchmark = deck[i];
  }
  for (let i = k; i < n - 1; i++) {
    if (deck[i] > benchmark) return i;
  }
  return n - 1;
}

/** Run `trials` independent Monte Carlo decks for cutoff `r`. */
export function simulateCutoff(
  r: number,
  trials: number,
  seed: number,
  n = DECK_SIZE,
): { wins: number; trials: number } {
  const rand = mulberry32(seed);
  const deck = Array.from({ length: n }, (_, i) => i + 1);
  let wins = 0;
  for (let t = 0; t < trials; t++) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    const picked = runStrategy(deck, r);
    if (deck[picked] === n) wins++;
  }
  return { wins, trials };
}
