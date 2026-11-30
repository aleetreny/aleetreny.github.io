// Exact OLS regression and subgroup decomposition for Simpson's paradox.
//
// Three subgroups each have a strictly positive internal slope β_g > 0, while
// an adjustable confounding offset `shift` separates their centroids downward
// with increasing x. Beyond a critical shift, the pooled OLS slope reverses
// sign (β_all < 0) even though every subgroup remains strictly upward.

export type SimpsonPoint = { x: number; y: number; group: 0 | 1 | 2 };
export type LineFit = { slope: number; intercept: number; r: number };

const OFFSETS: readonly [number, number][] = [
  [-1.15, -0.78], [-0.90, -0.92], [-0.65, -0.35], [-0.38, -0.58], [-0.12, 0.14],
  [0.14, -0.18], [0.40, 0.56], [0.66, 0.30], [0.92, 0.94], [1.08, 0.87],
];

/** Generate 30 points (10 per subgroup) with confounding offset `shift ∈ [-0.4, 1.4]`. */
export function buildDataset(shift: number): SimpsonPoint[] {
  const points: SimpsonPoint[] = [];
  const centersX = [2.4, 5.2, 8.0];
  for (let g = 0 as 0 | 1 | 2; g < 3; g = (g + 1) as 0 | 1 | 2) {
    const cx = centersX[g];
    const cy = 5.4 - (g - 1) * 3.15 * shift;
    for (const [dx, dy] of OFFSETS) {
      points.push({ x: cx + dx, y: cy + dy, group: g });
    }
  }
  return points;
}

/** Exact ordinary least squares fit y = intercept + slope * x and Pearson r. */
export function olsFit(points: readonly { x: number; y: number }[]): LineFit {
  const n = points.length;
  if (n < 2) return { slope: 0, intercept: 0, r: 0 };
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
  }
  const mx = sx / n;
  const my = sy / n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of points) {
    const dx = p.x - mx;
    const dy = p.y - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  const slope = sxx > 0 ? sxy / sxx : 0;
  const intercept = my - slope * mx;
  const r = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  return { slope, intercept, r };
}

export function analyseSimpson(shift: number) {
  const points = buildDataset(shift);
  const pooled = olsFit(points);
  const groups = ([0, 1, 2] as const).map((g) => {
    const pts = points.filter((p) => p.group === g);
    const xs = pts.map((p) => p.x);
    return {
      group: g,
      points: pts,
      fit: olsFit(pts),
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
    };
  });
  const meanWithinSlope = groups.reduce((acc, g) => acc + g.fit.slope, 0) / groups.length;
  const reversed = groups.every((g) => g.fit.slope > 0.05) && pooled.slope < -0.05;
  return { points, pooled, groups, meanWithinSlope, reversed };
}
