export type Point = readonly [x: number, y: number, z: number];

export const SIGMA = 10;
export const RHO = 28;
export const BETA = 8 / 3;
export const DT = 0.005;
export const LYAPUNOV = 0.906;
export const INITIAL: Point = [1, 1, 20];
export const PERTURBED: Point = [1.001, 1, 20];

const derivative = ([x, y, z]: Point): Point => [SIGMA * (y - x), x * (RHO - z) - y, x * y - BETA * z];
const offset = (a: Point, d: Point, h: number): Point => [a[0] + h * d[0], a[1] + h * d[1], a[2] + h * d[2]];

export function rk4(point: Point, h: number): Point {
  const a = derivative(point);
  const b = derivative(offset(point, a, h / 2));
  const c = derivative(offset(point, b, h / 2));
  const d = derivative(offset(point, c, h));
  const axis = (i: 0 | 1 | 2) => point[i] + h / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]);
  return [axis(0), axis(1), axis(2)];
}

export const separation = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function trajectories(duration: number) {
  let a = INITIAL;
  let b = PERTURBED;
  const samples = [{ t: 0, a, b, distance: separation(a, b) }];
  // Store one point every four integration steps. Playback is only a cursor
  // over this fixed experiment, so zoom and frame rate cannot change its result.
  for (let step = 1; step <= duration / DT; step++) {
    a = rk4(a, DT);
    b = rk4(b, DT);
    if (step % 4 === 0) samples.push({ t: step * DT, a, b, distance: separation(a, b) });
  }
  return samples;
}
