import { expect, it } from 'vitest';
import { makeBed, MODES, vibrate, type Bed } from './model';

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
