import { expect, it } from 'vitest';
import { mulberry32 } from '../../../lib/world/rng';
import { hostDoor, montyProbabilities, simulateSwitch, switchDoor, wilson } from './game';

it('computes the Wilson 95% interval and handles all-win and all-loss samples', () => {
  const [lower, upper] = wilson(67, 100)!;
  expect(lower).toBeCloseTo(0.5730534, 6);
  expect(upper).toBeCloseTo(0.7543688, 6);
  expect(wilson(0, 0)).toBeNull();
  expect(wilson(0, 10)?.[0]).toBe(0);
  expect(wilson(10, 10)?.[1]).toBe(1);
});

it('gives the exact switch probability by enumerating both choices and the host reveal', () => {
  for (const n of [3, 4, 7, 12]) {
    let rate = 0;
    for (let prize = 0; prize < n; prize++) for (let pick = 0; pick < n; pick++) {
      const eligibleHostDoors = n - (prize === pick ? 1 : 2);
      for (let host = 0; host < eligibleHostDoors; host++) {
        const opened = hostDoor(n, prize, pick, () => (host + 0.5) / eligibleHostDoors);
        expect(opened).not.toBe(pick);
        expect(opened).not.toBe(prize);
        for (let i = 0; i < n - 2; i++) {
          const next = switchDoor(n, pick, opened, () => (i + 0.5) / (n - 2));
          if (next === prize) rate += 1 / (n ** 2 * eligibleHostDoors * (n - 2));
        }
      }
    }
    const exact = montyProbabilities(n);
    expect(rate).toBeCloseTo(exact.switchAfterOneReveal, 12);
    expect(exact.stay + exact.switchAfterAllButOne).toBeCloseTo(1, 12);
  }
  expect(montyProbabilities(3).switchAfterOneReveal).toBe(2 / 3);
  expect(montyProbabilities(4).switchAfterOneReveal).toBe(3 / 8);
  expect(Math.abs(simulateSwitch(3, 10_000, mulberry32(767)) / 10_000 - 2 / 3)).toBeLessThan(0.02);
});
