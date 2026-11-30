import { describe, expect, it } from 'vitest';
import {
  DETENT_POS,
  createLeverBody,
  detentWarp,
  matchTotals,
  opponentMove,
  playRound,
  roundPayoff,
  stepLever,
  type RoundRecord,
} from './lever';

describe('dilemma weighted detent lever physics', () => {
  it('returns cleanly to armed rest when released before the detent ridge', () => {
    const body = createLeverBody();
    body.p = DETENT_POS - 0.1;
    body.v = 0;
    let moving = true;
    for (let i = 0; i < 240 && moving; i += 1) moving = stepLever(body, 1 / 60);
    expect(moving).toBe(false);
    expect(body.well).toBe(0);
    expect(body.p).toBe(0);
  });

  it('snaps decisively onto the lower stop once pulled past the detent ridge', () => {
    const body = createLeverBody();
    body.p = DETENT_POS + 0.05;
    body.v = 0.5;
    let moving = true;
    for (let i = 0; i < 240 && moving; i += 1) moving = stepLever(body, 1 / 60);
    expect(moving).toBe(false);
    expect(body.well).toBe(1);
    expect(body.p).toBe(1);
    expect(detentWarp(0)).toBe(0);
    expect(detentWarp(1)).toBe(1);
  });

  it('re-arms a thrown lever from the latched stop', () => {
    const body = { p: 1, v: -2.4, well: 0 as const, dragging: false };
    for (let i = 0; i < 120 && stepLever(body, 1 / 60); i += 1) {
      // Follow return spring.
    }
    expect(body).toMatchObject({ p: 0, v: 0, well: 0 });
  });
});

describe('iterated prisoner dilemma strategies', () => {
  it('honours the Axelrod inequality T > R > P > S and 2R > T + S', () => {
    const [r, r2] = roundPayoff('cooperate', 'cooperate');
    const [s, t] = roundPayoff('cooperate', 'betray');
    const [p, p2] = roundPayoff('betray', 'betray');
    expect(r).toBe(r2);
    expect(p).toBe(p2);
    expect(t).toBeGreaterThan(r);
    expect(r).toBeGreaterThan(p);
    expect(p).toBeGreaterThan(s);
    expect(2 * r).toBeGreaterThan(t + s);
  });

  it('plays exact Tit-for-Tat, Grim Trigger, Pavlov and Always Defect', () => {
    expect(opponentMove('tft', [])).toBe('cooperate');
    const r1 = playRound('tft', [], 'betray');
    expect(r1).toMatchObject({ opponent: 'cooperate', playerPayoff: 5, opponentPayoff: 0 });
    expect(opponentMove('tft', [r1])).toBe('betray');
    const r2 = playRound('tft', [r1], 'cooperate');
    expect(opponentMove('tft', [r1, r2])).toBe('cooperate');

    // Grim Trigger never forgives a single betrayal.
    const g1 = playRound('grim', [], 'betray');
    const g2 = playRound('grim', [g1], 'cooperate');
    expect(opponentMove('grim', [g1, g2])).toBe('betray');

    // Pavlov (Win-Stay Lose-Shift): switches after losing (S=0 or P=1), stays after winning (R=3 or T=5).
    const p1 = playRound('pavlov', [], 'betray'); // opp played C, got S=0 -> shifts to D
    expect(opponentMove('pavlov', [p1])).toBe('betray');
    const p2 = playRound('pavlov', [p1], 'betray'); // both D, got P=1 -> shifts back to C
    expect(opponentMove('pavlov', [p1, p2])).toBe('cooperate');

    // Always Defect defects from round 1.
    expect(opponentMove('defect', [])).toBe('betray');

    const history: RoundRecord[] = [r1, r2];
    expect(matchTotals(history)).toEqual({ rounds: 2, player: 5, opponent: 5, mutualCoopRate: 0 });
  });
});
