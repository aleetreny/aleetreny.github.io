import { expect, it } from 'vitest';
import { fieldFor, makeBed, MODES, vibrate, type Bed } from './model';

function energy({ grains, mode }: Bed) {
  const { n, m, sign } = MODES[mode];
  let total = 0;
  for (let i = 0; i < grains.length; i += 2) {
    const x = Math.PI * grains[i], y = Math.PI * grains[i + 1];
    total += (Math.cos(n * x) * Math.cos(m * y) + sign * Math.cos(m * x) * Math.cos(n * y)) ** 2;
  }
  return total / (grains.length / 2);
}

it('migrates a seeded bed toward the nodes after retuning', () => {
  const bed = makeBed();
  expect(energy(bed)).toBeLessThan(0.02);
  bed.mode = 5;
  bed.ticks = 0;
  const before = energy(bed);
  for (let i = 0; i < 150; i++) vibrate(bed);
  expect(energy(bed)).toBeLessThan(before / 10);
});

it('uses the cosine superpositions, with a diagonal node in the antisymmetric modes', () => {
  for (const [i, { n, m, sign, hz }] of MODES.entries()) {
    const field = fieldFor(i);
    for (const [x, y] of [[13, 67], [46, 46], [0, 95]]) {
      const a = Math.PI * x / 95, b = Math.PI * y / 95;
      expect(field[y * 96 + x]).toBeCloseTo((Math.cos(n * a) * Math.cos(m * b)
        + sign * Math.cos(m * a) * Math.cos(n * b)) / 2, 7);
      expect(field[y * 96 + x]).toBeCloseTo(sign * field[x * 96 + y], 7);
    }
    expect(hz).toBe(24 * (n * n + m * m));
  }
});
