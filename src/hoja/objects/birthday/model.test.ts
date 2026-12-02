import { describe, expect, it } from 'vitest';
import { drawRoom, exactCollisionProb, formatDay, pairCount, simulateBatch } from './model';

describe('birthday paradox model', () => {
  it('computes exact classic milestones (23 -> 50.73%, 50 -> 97.04%)', () => {
    expect(exactCollisionProb(1)).toBe(0);
    expect(exactCollisionProb(22)).toBeLessThan(0.5);
    expect(exactCollisionProb(23)).toBeCloseTo(0.50729723, 6);
    expect(exactCollisionProb(50)).toBeCloseTo(0.97037358, 6);
    expect(exactCollisionProb(366)).toBe(1);
    expect(pairCount(23)).toBe(253);
  });

  it('converges to exact probability in Monte Carlo batch simulation', () => {
    const { hits, trials } = simulateBatch(23, 2000, 202604);
    const rate = hits / trials;
    expect(Math.abs(rate - exactCollisionProb(23))).toBeLessThan(0.035);
  });

  it('detects collisions accurately and formats dates bilingually', () => {
    const room = drawRoom(65, 999);
    expect(room.days).toHaveLength(65);
    expect(room.hasCollision).toBe(true);
    expect(room.collisions[0].count).toBeGreaterThanOrEqual(2);
    expect(formatDay(0, 'es')).toBe('1 ENE');
    expect(formatDay(0, 'en')).toBe('JAN 1');
    expect(formatDay(364, 'en')).toBe('DEC 31');
  });
});
