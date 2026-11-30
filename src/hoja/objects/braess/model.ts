// Exact Wardrop User Equilibrium (Nash) and Social Optimum for Braess's Paradox.
//
// 4-node directed network S -> {A, B} -> T with N = 4000 commuters:
//   t(S->A) = f / 100,   t(B->T) = f / 100
//   t(S->B) = 45 min,    t(A->T) = 45 min
//   optional shortcut A->B with constant latency c ∈ [0, 30] min.
//
// Without A->B: symmetric split (2000, 2000) → 65 min for everyone.
// With A->B open (selfish Wardrop equilibrium):
//   c <= 5  : all 4000 take S->A->B->T → latency 80 + c min (80 min at c=0, 85 min at c=5).
//   5<c<25  : interior split x3 = 200*(25-c) → latency 90 - c min (> 65 min!).
//   c >= 25 : shortcut unused (x3 = 0) → latency 65 min.

export const TOTAL_FLOW = 4000;
export const FIXED_TIME = 45;
export const BASELINE_TIME = 65; // 2000/100 + 45

export type RoutingRegime = 'selfish' | 'social';

export type BraessSolution = {
  /** Flow on S->A->T (upper-right outer path). */
  upper: number;
  /** Flow on S->B->T (lower-left outer path). */
  lower: number;
  /** Flow on S->A->B->T (shortcut path). */
  shortcut: number;
  /** Edge flows. */
  edges: { sa: number; bt: number; sb: number; at: number; ab: number };
  /** Edge latencies in minutes. */
  latency: { sa: number; bt: number; sb: number; at: number; ab: number };
  /** Average commuter travel time in minutes (equals every used path in Wardrop eq). */
  avgTime: number;
  /** Penalty compared to closed-bridge 65 min baseline (positive = Braess paradox!). */
  deltaMin: number;
  /** Selected regime's ratio to the open/closed network's optimum. */
  priceOfAnarchy: number;
  paradox: boolean;
};

export function solveBraess(bridgeOpen: boolean, bridgeCost: number, regime: RoutingRegime): BraessSolution {
  const c = Math.max(0, Math.min(30, bridgeCost));
  // For shortcut flow x, symmetry gives outer flows (N-x)/2.
  // Total latency is (N+x)²/200 + 45(N-x) + c*x, a convex quadratic.
  const optimalShortcut = bridgeOpen ? Math.max(0, 100 * (FIXED_TIME - c) - TOTAL_FLOW) : 0;
  let shortcut = optimalShortcut;

  if (bridgeOpen && regime === 'selfish') {
    if (c <= 5) {
      shortcut = TOTAL_FLOW;
    } else if (c < 25) {
      shortcut = 200 * (25 - c);
    } else {
      shortcut = 0;
    }
  }
  const upper = (TOTAL_FLOW - shortcut) / 2;
  const lower = upper;
  const sa = upper + shortcut;
  const bt = lower + shortcut;
  const sb = lower;
  const at = upper;
  const ab = shortcut;

  const lSa = sa / 100;
  const lBt = bt / 100;
  const lSb = FIXED_TIME;
  const lAt = FIXED_TIME;
  const lAb = c;

  const totalCost = sa * lSa + bt * lBt + sb * lSb + at * lAt + ab * lAb;
  const avgTime = totalCost / TOTAL_FLOW;
  const deltaMin = avgTime - BASELINE_TIME;
  const optimalTime = BASELINE_TIME - optimalShortcut ** 2 / (200 * TOTAL_FLOW);
  return {
    upper,
    lower,
    shortcut,
    edges: { sa, bt, sb, at, ab },
    latency: { sa: lSa, bt: lBt, sb: lSb, at: lAt, ab: lAb },
    avgTime,
    deltaMin,
    priceOfAnarchy: avgTime / optimalTime,
    paradox: deltaMin > 0,
  };
}
