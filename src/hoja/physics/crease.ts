const radians = Math.PI / 180;

// Each fold fatigues a fraction of the fibres still resisting. The remaining
// fraction decays exponentially: the first folds have the largest effect.
export function wear(n: number): number {
  return -Math.expm1(-Math.max(0, n) / 6);
}

/** Residual opening away from nominally flat, in radians. */
export function restAngle(n: number): number {
  return 4 * radians * -Math.expm1(-Math.max(0, n) / 9);
}
