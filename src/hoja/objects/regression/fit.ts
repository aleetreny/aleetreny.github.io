export type Point = { x: number; y: number };
type Line = { slope: number; intercept: number };

export const predict = (line: Line, x: number) => line.intercept + line.slope * x;

export function ols(points: readonly Point[]) {
  const n = points.length;
  if (n < 2) return null;
  const meanX = points.reduce((sum, p) => sum + p.x, 0) / n;
  const meanY = points.reduce((sum, p) => sum + p.y, 0) / n;
  const sxx = points.reduce((sum, p) => sum + (p.x - meanX) ** 2, 0);
  if (sxx === 0) return null;
  const slope = points.reduce((sum, p) => sum + (p.x - meanX) * (p.y - meanY), 0) / sxx;
  const intercept = meanY - slope * meanX;
  const line = { slope, intercept };
  const residuals = points.map((p) => p.y - predict(line, p.x));
  const mse = n > 2 ? residuals.reduce((sum, e) => sum + e * e, 0) / (n - 2) : 0;
  return { ...line, meanX, sxx, n, mse, residuals };
}

export function influence(fit: NonNullable<ReturnType<typeof ols>>, p: Point) {
  const leverage = Math.min(1, 1 / fit.n + (p.x - fit.meanX) ** 2 / fit.sxx);
  const residual = p.y - predict(fit, p.x);
  const cook = fit.mse > 0 && leverage < 1
    ? residual ** 2 * leverage / (2 * fit.mse * (1 - leverage) ** 2)
    : null;
  return { leverage, cook, residual };
}

function median(values: number[]) {
  values.sort((a, b) => a - b);
  const half = Math.floor(values.length / 2);
  return values.length % 2 ? values[half] : (values[half - 1] + values[half]) / 2;
}

export function theilSen(points: readonly Point[]): Line | null {
  const slopes = [];
  for (const [i, p] of points.entries()) {
    for (const q of points.slice(i + 1)) {
      if (q.x !== p.x) slopes.push((q.y - p.y) / (q.x - p.x));
    }
  }
  if (!slopes.length) return null;
  const slope = median(slopes);
  return { slope, intercept: median(points.map((p) => p.y - slope * p.x)) };
}
