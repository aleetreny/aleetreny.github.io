import { describe, expect, it } from 'vitest';
import { BASELINE_TIME, TOTAL_FLOW, solveBraess } from './model';

describe('braess paradox Wardrop equilibrium solver', () => {
  it('splits traffic symmetrically at 65 min when the shortcut is closed', () => {
    const closed = solveBraess(false, 0, 'selfish');
    expect(closed.upper).toBe(2000);
    expect(closed.lower).toBe(2000);
    expect(closed.shortcut).toBe(0);
    expect(closed.avgTime).toBeCloseTo(BASELINE_TIME, 10);
    expect(closed.paradox).toBe(false);
  });

  it('produces the exact 65 -> 80 min Braess paradox for a zero-cost bridge', () => {
    const open = solveBraess(true, 0, 'selfish');
    expect(open.shortcut).toBe(TOTAL_FLOW);
    expect(open.avgTime).toBeCloseTo(80, 10);
    expect(open.deltaMin).toBeCloseTo(15, 10);
    expect(open.paradox).toBe(true);
  });

  it('equalizes used path latencies in the interior equilibrium (5 < c < 25) and vanishes at c >= 25', () => {
    const mid = solveBraess(true, 15, 'selfish');
    const outerPath = mid.latency.sa + mid.latency.at;
    const shortPath = mid.latency.sa + mid.latency.ab + mid.latency.bt;
    expect(outerPath).toBeCloseTo(shortPath, 10);
    expect(mid.avgTime).toBeCloseTo(75, 10);
    expect(mid.paradox).toBe(true);

    const high = solveBraess(true, 25, 'selfish');
    expect(high.shortcut).toBe(0);
    expect(high.avgTime).toBeCloseTo(65, 10);
    expect(high.paradox).toBe(false);

    const social = solveBraess(true, 0, 'social');
    expect(social.shortcut).toBe(500);
    expect(social.upper).toBe(1750);
    expect(social.avgTime).toBeCloseTo(64.6875, 10);
    expect(social.priceOfAnarchy).toBeCloseTo(1, 10);
    expect(solveBraess(true, 0, 'selfish').priceOfAnarchy).toBeCloseTo(80 / 64.6875, 10);
    expect(solveBraess(true, 3, 'social').shortcut).toBe(200);
    expect(solveBraess(true, 5, 'social').shortcut).toBe(0);
  });
});
