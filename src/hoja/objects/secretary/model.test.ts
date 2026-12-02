import { describe, expect, it } from 'vitest';
import { DECK_SIZE, ONE_OVER_E, createDeck, exactWinProb, optimalCutoff, relativeRank, simulateCutoff } from './model';

describe('secretary optimal stopping model', () => {
  it('peaks at r* = 7 for N = 20 with exact win probability ~38.42% > 1/e', () => {
    const rStar = optimalCutoff(DECK_SIZE);
    expect(rStar).toBe(7);
    const pStar = exactWinProb(rStar, DECK_SIZE);
    expect(pStar).toBeCloseTo(0.384209, 5);
    expect(pStar).toBeGreaterThan(ONE_OVER_E);
    expect(exactWinProb(0, DECK_SIZE)).toBeCloseTo(1 / DECK_SIZE, 8);
    expect(exactWinProb(19, DECK_SIZE)).toBeCloseTo(1 / DECK_SIZE, 8);
  });

  it('converges to exactWinProb in Monte Carlo simulation', () => {
    const r = 7;
    const { wins, trials } = simulateCutoff(r, 2500, 1337);
    expect(Math.abs(wins / trials - exactWinProb(r, DECK_SIZE))).toBeLessThan(0.03);
  });

  it('computes accurate relative ranks over a valid permutation deck', () => {
    const deck = createDeck(42, DECK_SIZE);
    expect([...deck].sort((a, b) => a - b)).toEqual(Array.from({ length: DECK_SIZE }, (_, i) => i + 1));
    expect(relativeRank(deck, 0)).toBe(1);
    const champIdx = deck.indexOf(DECK_SIZE);
    expect(relativeRank(deck, champIdx)).toBe(1);
  });
});
