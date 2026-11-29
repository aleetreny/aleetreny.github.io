import { describe, expect, it } from 'vitest';
import { DETENT_POS, createLeverBody, detentWarp, stepLever } from './lever';

describe('dilemma weighted detent lever physics', () => {
  it('returns cleanly to armed rest when released before the detent ridge', () => {
    const body = createLeverBody();
    body.p = DETENT_POS - 0.1;
    body.v = 0;

    let moving = true;
    for (let i = 0; i < 240 && moving; i += 1) {
      moving = stepLever(body, 1 / 60);
    }
    expect(moving).toBe(false);
    expect(body.well).toBe(0);
    expect(body.p).toBe(0);
  });

  it('snaps decisively onto the lower stop once pulled past the detent ridge', () => {
    const body = createLeverBody();
    body.p = DETENT_POS + 0.05;
    body.v = 0.5;

    let moving = true;
    for (let i = 0; i < 240 && moving; i += 1) {
      moving = stepLever(body, 1 / 60);
    }
    expect(moving).toBe(false);
    expect(body.well).toBe(1);
    expect(body.p).toBe(1);
    expect(detentWarp(0)).toBe(0);
    expect(detentWarp(1)).toBe(1);
  });
});
