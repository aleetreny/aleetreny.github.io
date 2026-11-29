import { describe, expect, it } from 'vitest';
import {
  GOLDEN_ANGLE,
  SPECIMENS,
  buildLSystemSegments,
  buildPhyllotaxis,
  createInitialCells,
  expandLSystem,
  stepCell,
} from './model';

describe('garden botanical growth models', () => {
  it('expands L-system rules deterministically with balanced brackets', () => {
    const rules = { X: 'F[+X][-X]FX', F: 'FF' };
    const g0 = expandLSystem('X', rules, 0);
    const g1 = expandLSystem('X', rules, 1);
    const g2 = expandLSystem('X', rules, 2);
    expect(g0).toBe('X');
    expect(g1).toBe('F[+X][-X]FX');
    expect(g2.length).toBeGreaterThan(g1.length);

    const open = (g2.match(/\[/g) ?? []).length;
    const close = (g2.match(/\]/g) ?? []).length;
    expect(open).toBe(close);
    expect(open).toBeGreaterThan(0);
  });

  it('generates deterministic, bounded L-system geometry that grows monotonically with age', () => {
    const rosemary = SPECIMENS.find((s) => s.id === 'rosmarinus')!;
    const a = buildLSystemSegments(rosemary, 4242, 0.5, 16);
    const b = buildLSystemSegments(rosemary, 4242, 0.5, 16);
    const c = buildLSystemSegments(rosemary, 4243, 0.5, 16);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);

    const young = buildLSystemSegments(rosemary, 4242, 0.2, 16);
    const mature = buildLSystemSegments(rosemary, 4242, 0.9, 16);
    expect(mature.length).toBeGreaterThan(young.length);

    for (const seg of mature) {
      expect(Math.hypot(seg.x1, seg.y1)).toBeLessThanOrEqual(16.05);
      expect(Math.hypot(seg.x2, seg.y2)).toBeLessThanOrEqual(16.05);
    }
  });

  it('places phyllotaxis primordia at the exact golden angle and monotonic sqrt(n) radii', () => {
    const aeonium = SPECIMENS.find((s) => s.id === 'aeonium')!;
    const items = buildPhyllotaxis(aeonium, 1001, 0.85, 15);
    expect(items.length).toBeGreaterThan(30);

    // Consecutive primordia advance by exact golden angle (~137.507764°).
    expect((GOLDEN_ANGLE * 180) / Math.PI).toBeCloseTo(137.507764, 5);
    for (let i = 1; i < items.length; i += 1) {
      expect(items[i].angle - items[i - 1].angle).toBeCloseTo(GOLDEN_ANGLE, 8);
      expect(items[i].radius).toBeGreaterThan(items[i - 1].radius);
      expect(items[i].radius).toBeLessThanOrEqual(15);
    }

    // Determinism.
    expect(buildPhyllotaxis(aeonium, 1001, 0.85, 15)).toEqual(items);
  });

  it('integrates water-limited growth strictly inside [0, 1] and pauses when dt = 0', () => {
    const spec = SPECIMENS[0];
    const [cell] = createInitialCells(0);

    const frozen = stepCell(cell, spec, 0);
    expect(frozen).toEqual(cell);

    const dry = stepCell({ ...cell, moisture: 0.05 }, spec, 0.2);
    const wet = stepCell({ ...cell, moisture: 0.95 }, spec, 0.2);
    expect(wet.age - cell.age).toBeGreaterThan(dry.age - cell.age);
    expect(wet.moisture).toBeLessThan(0.95);

    // Long integration never exceeds maturity 1.0 or drops moisture below 0.
    let state = { ...cell, moisture: 1, age: 0.9 };
    for (let i = 0; i < 400; i += 1) {
      state = stepCell(state, spec, 0.1);
    }
    expect(state.age).toBeLessThanOrEqual(1);
    expect(state.age).toBeGreaterThan(0.9);
    expect(state.moisture).toBeGreaterThanOrEqual(0);
  });
  it('keeps the outer rosette blade tips within the annotated specimen radius', () => {
    for (const spec of SPECIMENS.filter((item) => item.phyllotaxis && item.phyllotaxis.form !== 'capitulum')) {
      for (const radius of [0.5, 15]) {
        const leaves = buildPhyllotaxis(spec, 123, 1, radius);
        expect(leaves.length).toBeGreaterThan(0);
        for (const leaf of leaves) expect(leaf.radius + 0.85 * leaf.length).toBeLessThanOrEqual(radius);
      }
    }
  });

});
