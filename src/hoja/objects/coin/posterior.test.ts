import { expect, it } from 'vitest';
import { betaCdf, betaPosterior, halfTurns } from './posterior';

it('uses the uniform prior and updates both shapes and the mean', () => {
  expect(betaPosterior(0, 0).mean).toBe(0.5);
  const result = betaPosterior(6, 8);
  expect(result).toMatchObject({ a: 7, b: 3, mean: 0.7 });
  expect(betaCdf(0.5, 7, 3)).toBeCloseTo(46 / 512, 12);
  expect(betaCdf(result.lower, 7, 3)).toBeCloseTo(0.025, 12);
  expect(betaCdf(result.upper, 7, 3)).toBeCloseTo(0.975, 12);
});

it('matches the closed-form equal-tailed quantiles of Beta(9,1) and Beta(1,9)', () => {
  const heads = betaPosterior(8, 8);
  const tails = betaPosterior(0, 8);
  expect(heads.lower).toBeCloseTo(0.025 ** (1 / 9), 12);
  expect(heads.upper).toBeCloseTo(0.975 ** (1 / 9), 12);
  expect(tails.lower).toBeCloseTo(1 - heads.upper, 12);
  expect(tails.upper).toBeCloseTo(1 - heads.lower, 12);
});

it('makes the parity of actual half-turns agree with the shown face', () => {
  for (const previous of [true, false]) for (const next of [true, false]) {
    expect(halfTurns(previous, next, 3) % 2 ? !previous : previous).toBe(next);
  }
});
