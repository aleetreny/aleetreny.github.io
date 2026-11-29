import { describe, expect, it } from 'vitest';
import { GOLDEN_ANGLE, buildCorolla } from './botany';

describe('flower herbarium botanical geometry', () => {
  it('builds Fibonacci petal whorls and 34 golden-angle stamens cleanly across bloom states', () => {
    for (const bloom of [0, 0.35, 0.7, 1]) {
      const c = buildCorolla(bloom);
      expect(c.sepals).toHaveLength(5);
      expect(c.outerPetals).toHaveLength(5);
      expect(c.innerPetals).toHaveLength(8);
      expect(c.stamens).toHaveLength(34);

      for (const petal of [...c.sepals, ...c.outerPetals, ...c.innerPetals]) {
        expect(petal.outline.startsWith('M')).toBe(true);
        expect(petal.outline.endsWith('Z')).toBe(true);
        expect(petal.outline).not.toContain('NaN');
        expect(petal.veins.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('spaces stamens by the exact golden angle and expands radially when unpressing', () => {
    expect((GOLDEN_ANGLE * 180) / Math.PI).toBeCloseTo(137.507764, 5);
    const pressed = buildCorolla(0);
    const open = buildCorolla(1);

    for (let i = 1; i < open.stamens.length; i += 1) {
      expect(open.stamens[i].angle - open.stamens[i - 1].angle).toBeCloseTo(GOLDEN_ANGLE, 8);
    }

    const avgRadius = (list: typeof pressed.stamens) =>
      list.reduce((sum, s) => sum + Math.hypot(s.x1, s.y1), 0) / list.length;

    expect(avgRadius(open.stamens)).toBeGreaterThan(avgRadius(pressed.stamens) * 1.4);
  });

  it('opens outer petals into exact 5-fold rotational symmetry at bloom = 1', () => {
    const open = buildCorolla(1);
    for (let i = 1; i < open.outerPetals.length; i += 1) {
      const diffDeg = ((open.outerPetals[i].angle - open.outerPetals[i - 1].angle) * 180) / Math.PI;
      expect(diffDeg).toBeCloseTo(72, 5);
    }
  });
});
