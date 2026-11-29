import { describe, expect, it } from 'vitest';
import { influence, ols, predict, theilSen } from './fit';

describe('regression estimates', () => {
  const points = [{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }, { x: 3, y: 7 }, { x: 8, y: -3 }];

  it('fits OLS and the median pairwise slope to the same sample', () => {
    const fit = ols(points)!;
    expect(fit.slope).toBeCloseTo(-66 / 97, 12);
    expect(fit.intercept).toBeCloseTo(437 / 97, 12);
    expect(fit.residuals.reduce((sum, e) => sum + e, 0)).toBeCloseTo(0, 12);
    expect(theilSen(points)).toEqual({ slope: 2, intercept: 1 });
  });

  it('computes leverage and the deleted-fit form of Cook distance', () => {
    const fit = ols(points)!;
    const reduced = ols(points.slice(0, -1))!;
    const diagnostics = influence(fit, points[4]);
    const sumSquares = points.reduce((sum, p) => sum + (predict(fit, p.x) - predict(reduced, p.x)) ** 2, 0);
    expect(diagnostics.leverage).toBeCloseTo(87 / 97, 12);
    expect(diagnostics.cook).toBeCloseTo(sumSquares / (2 * fit.mse), 12);
    const hatTrace = points.reduce((sum, p) => sum + influence(fit, p).leverage, 0);
    expect(hatTrace).toBeCloseTo(2, 12);
  });

  it('recognises an unidentified slope and undefined Cook distances', () => {
    const vertical = [{ x: 2, y: 0 }, { x: 2, y: 3 }];
    expect(ols(vertical)).toBeNull();
    expect(theilSen(vertical)).toBeNull();
    const fit = ols([{ x: 0, y: 0 }, { x: 1, y: 2 }, { x: 2, y: 4 }])!;
    expect(influence(fit, { x: 0, y: 0 }).cook).toBeNull();
  });
});
