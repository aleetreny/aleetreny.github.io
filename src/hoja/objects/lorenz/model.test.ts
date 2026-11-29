import { describe, expect, it } from 'vitest';
import { INITIAL, PERTURBED, rk4, separation, trajectories } from './model';

describe('Lorenz experiment', () => {
  it('converges at fourth order on a short, well-conditioned interval', () => {
    const solve = (steps: number) => {
      let point = INITIAL;
      for (let i = 0; i < steps; i++) point = rk4(point, 0.4 / steps);
      return point;
    };
    const reference = solve(8192);
    const coarse = separation(solve(40), reference);
    const fine = separation(solve(80), reference);
    expect(coarse / fine).toBeGreaterThan(15);
    expect(coarse / fine).toBeLessThan(17);
  });

  it('starts exactly one thousandth apart and resolves the later separation', () => {
    expect(separation(INITIAL, PERTURBED)).toBeCloseTo(0.001, 12);
    const sequence = trajectories(24);
    expect(sequence[0].distance).toBeCloseTo(0.001, 12);
    expect(sequence.at(-1)?.t).toBe(24);
    expect(sequence.at(-1)?.distance).toBeGreaterThan(10);
  });
});
