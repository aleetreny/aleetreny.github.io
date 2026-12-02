import { describe, expect, it } from 'vitest';
import { evaluateWingAero } from './model';

describe('swift wing aerodynamics and alula stall delay', () => {
  it('generates positive lift at 0 deg due to avian camber and high glide ratio at cruise', () => {
    const zero = evaluateWingAero(0, false);
    const cruise = evaluateWingAero(6, false);
    expect(zero.cl).toBeGreaterThan(0.2);
    expect(cruise.stalled).toBe(false);
    expect(cruise.ld).toBeGreaterThan(10);
  });

  it('stalls cleanly past 15 deg with alula closed and reattaches when alula opens', () => {
    const closed = evaluateWingAero(20, false);
    const open = evaluateWingAero(20, true);

    expect(closed.stalled).toBe(true);
    expect(closed.separation).toBeGreaterThan(0.8);
    expect(open.stalled).toBe(false);
    expect(open.separation).toBeLessThan(0.15);
    expect(open.cl).toBeGreaterThan(closed.cl * 1.4);
    expect(open.cd).toBeLessThan(closed.cd * 0.7);
  });
});
