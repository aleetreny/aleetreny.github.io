import { expect, it } from 'vitest';
import { centreline, defaultStart, gradient, initialState, loss, rotate, step, type Vec } from './optimise';

it('takes hand-computed GD and momentum steps', () => {
  const init = initialState([2, -3]);
  const gd = step(init, [1, -2], 'GD', 0.1, 0.3);
  const momentum = step(init, [1, -2], 'Momentum', 0.1, 0.3);
  expect(gd.point).toEqual([1.9, -2.8]);
  expect(momentum.point).toEqual(gd.point);
  expect(step(momentum, [0, 0], 'Momentum', 0.1, 0.3).point[0]).toBeCloseTo(1.81, 12);
});

it('takes the hand-computed first Adam step with coupled regularisation', () => {
  const next = step(initialState([2, -3]), [1, -2], 'Adam', 0.1, 0.25);
  expect(next.first[0]).toBeCloseTo(0.15, 12);
  expect(next.second[0]).toBeCloseTo(0.00225, 12);
  expect(next.point[0]).toBeCloseTo(2 - 0.1 * 1.5 / (1.5 + 1e-8), 12);
  expect(next.point[1]).toBeCloseTo(-3 + 0.1 * 2.75 / (2.75 + 1e-8), 12);
});

it('takes two hand-computed Adam/AdamW steps, bias correction and decay included', () => {
  const init = initialState([2, -3]);
  for (const method of ['Adam', 'AdamW'] as const) {
    const decay = method === 'AdamW' ? 0.2 : 0;
    const a = step(init, [1, -2], method, 0.1, decay);
    const first = method === 'AdamW' ? 1.96 : 2;
    expect(a.first[0]).toBeCloseTo(0.1, 12);
    expect(a.second[0]).toBeCloseTo(0.001, 12);
    expect(a.point[0]).toBeCloseTo(first - 0.1 / (1 + 1e-8), 12);
    const b = step(a, [2, 3], method, 0.1, decay);
    expect(b.first[0]).toBeCloseTo(0.29, 12);
    expect(b.second[0]).toBeCloseTo(0.004999, 12);
    const expected = (0.29 / 0.19) / (Math.sqrt(0.004999 / 0.001999) + 1e-8);
    expect(b.point[0]).toBeCloseTo(a.point[0] * (1 - 0.1 * decay) - 0.1 * expected, 12);
  }
});

it('differentiates the rotated contours and has a strict local trap', () => {
  const point: Vec = [0.1, 0.7];
  const angle = Math.PI / 4;
  const h = 1e-5;
  const g = gradient(point, angle);
  for (const i of [0, 1] as const) {
    const hi: Vec = [...point];
    const lo: Vec = [...point];
    hi[i] += h;
    lo[i] -= h;
    expect(g[i]).toBeCloseTo((loss(hi, angle) - loss(lo, angle)) / (2 * h), 7);
  }
  const trap = rotate([-1, centreline(-1)], angle);
  const best = rotate([1, centreline(1)], angle);
  expect(Math.hypot(...gradient(trap, angle))).toBeLessThan(1e-12);
  expect(loss(trap, angle)).toBeGreaterThan(loss(best, angle));
  for (const x of [-1.01, -0.99]) expect(loss(rotate([x, centreline(x)], angle), angle)).toBeGreaterThan(loss(trap, angle));
});

it('changes the AdamW trajectory upon rotation while GD commutes with rotation', () => {
  const point: Vec = [0.18, 0.88];
  const angle = Math.PI / 4;
  const rotated = rotate(point, angle);
  for (const method of ['GD', 'AdamW'] as const) {
    const a = rotate(step(initialState(point), gradient(point, 0), method, 0.016, 0.12).point, angle);
    const b = step(initialState(rotated), gradient(rotated, angle), method, 0.016, 0.12).point;
    const error = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (method === 'GD') expect(error).toBeLessThan(1e-12);
    else expect(error).toBeGreaterThan(0.005);
  }
});

it('reaches different basins with AdamW after reorienting the default start and landscape', () => {
  function run(angle: number) {
    let state = initialState(rotate(defaultStart, angle));
    for (let i = 0; i < 180; i++) state = step(state, gradient(state.point, angle), 'AdamW', 0.016, 0.12);
    return rotate(state.point, -angle);
  }
  expect(run(0)[0]).toBeLessThan(-0.9);
  expect(run(Math.PI / 4)[0]).toBeGreaterThan(0.9);
});
