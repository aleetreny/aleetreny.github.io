import { describe, expect, it } from 'vitest';
import { ARRAY_LEN, createRace, isSorted, stepRace } from './model';

describe('sortrace algorithms', () => {
  it('sorts random, nearly-sorted, and reversed datasets identically across all four lanes', () => {
    for (const kind of ['random', 'nearly', 'reversed'] as const) {
      const lanes = createRace(kind, 123);
      let guard = 0;
      while (stepRace(lanes, 1) && guard < 2000) guard++;
      expect(guard, kind).toBeLessThan(2000);
      for (const lane of lanes) {
        expect(lane.done, `${kind}/${lane.id}`).toBe(true);
        expect(isSorted(lane.values), `${kind}/${lane.id}`).toBe(true);
        expect(lane.values).toHaveLength(ARRAY_LEN);
        expect(lane.rank).not.toBeNull();
      }
    }
  });

  it('shows O(n log n) beating Bubble Sort on random and reversed inputs', () => {
    for (const kind of ['random', 'reversed'] as const) {
      const lanes = createRace(kind, 77);
      while (stepRace(lanes, 1)) {
        // run to completion
      }
      const byId = Object.fromEntries(lanes.map((l) => [l.id, l]));
      expect(byId.quick.comparisons).toBeLessThan(byId.bubble.comparisons);
      expect(byId.merge.comparisons).toBeLessThan(byId.bubble.comparisons);
      expect(byId.quick.rank!).toBeLessThanOrEqual(2);
      expect(byId.merge.rank!).toBeLessThanOrEqual(2);
      expect(byId.bubble.rank!).toBeGreaterThanOrEqual(3);
    }
  });

  it('shows Insertion Sort winning on nearly-sorted input', () => {
    const lanes = createRace('nearly', 99);
    while (stepRace(lanes, 1)) {
      // run to completion
    }
    const byId = Object.fromEntries(lanes.map((l) => [l.id, l]));
    expect(byId.insertion.rank).toBe(1);
    expect(byId.insertion.comparisons).toBeLessThan(byId.merge.comparisons);
    expect(byId.insertion.comparisons).toBeLessThan(byId.quick.comparisons);
  });
});
