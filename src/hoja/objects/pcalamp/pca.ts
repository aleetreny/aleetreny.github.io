export type Vec = [number, number, number];
type Matrix = [Vec, Vec, Vec];

export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: Vec): Vec => {
  const length = Math.hypot(...v);
  return length ? [v[0] / length, v[1] / length, v[2] / length] : [1, 0, 0];
};

export function centre(points: readonly Vec[]): Vec[] {
  const mean: Vec = [0, 0, 0];
  for (const p of points) {
    mean[0] += p[0] / points.length;
    mean[1] += p[1] / points.length;
    mean[2] += p[2] / points.length;
  }
  return points.map(([x, y, z]) => [x - mean[0], y - mean[1], z - mean[2]]);
}

export function covariance(points: readonly Vec[]): Matrix {
  const result: Matrix = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  if (points.length < 2) return result;
  for (const p of centre(points)) {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) result[i][j] += p[i] * p[j] / (points.length - 1);
    }
  }
  return result;
}

const apply = (c: Matrix, v: Vec): Vec => [dot(c[0], v), dot(c[1], v), dot(c[2], v)];
export const varianceAlong = (c: Matrix, v: Vec) => dot(v, apply(c, v));
export const trace = (c: Matrix) => c[0][0] + c[1][1] + c[2][2];

export function principalAxis(c: Matrix) {
  // One coordinate seed always has a nonzero projection onto the top eigenspace.
  const seeds: Vec[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  let best = { axis: seeds[0], value: 0 };
  for (let axis of seeds) {
    for (let i = 0; i < 96; i++) axis = unit(apply(c, axis));
    const value = varianceAlong(c, axis);
    if (value > best.value) best = { axis, value };
  }
  const pivot = best.axis.find((v) => Math.abs(v) > 1e-10) ?? 1;
  if (pivot < 0) best.axis = [-best.axis[0], -best.axis[1], -best.axis[2]];
  return best;
}
