import { expect, it } from 'vitest';
import { covariance, dot, principalAxis, trace, varianceAlong, type Vec } from './pca';

it('centres and recovers a closed-form eigensystem rotated by 45 degrees', () => {
  const s = Math.SQRT1_2;
  const axes: Vec[] = [[s, s, 0], [-s, s, 0], [0, 0, 1]];
  const values = [9, 4, 1];
  const offset = [8, -3, 12];
  const points = axes.flatMap((axis, i) => [-1, 1].map((sign) =>
    axis.map((v, j) => offset[j] + sign * Math.sqrt(5 * values[i] / 2) * v) as Vec));
  const c = covariance(points);
  const top = principalAxis(c);
  expect(top.value).toBeCloseTo(9, 12);
  expect(Math.abs(dot(top.axis, axes[0]))).toBeCloseTo(1, 12);
  expect(top.value / trace(c)).toBeCloseTo(9 / 14, 12);
  expect(varianceAlong(c, axes[1]) / trace(c)).toBeCloseTo(4 / 14, 12);
});

it('finds a leading axis orthogonal to the first seed', () => {
  const eig = principalAxis([[1, 0, 0], [0, 4, 0], [0, 0, 0]]);
  expect(eig).toEqual({ axis: [0, 1, 0], value: 4 });
});

it('returns a unit axis in the leading eigenspace when the maximum is repeated', () => {
  const top = principalAxis([[3, 1, 0], [1, 3, 0], [0, 0, 4]]);
  expect(dot(top.axis, top.axis)).toBeCloseTo(1, 12);
  expect(top.value).toBeCloseTo(4, 12);
  expect(top.axis[0]).toBeCloseTo(top.axis[1], 12);
});
