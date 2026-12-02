import { describe, expect, it } from 'vitest';
import { OBJECTS } from '../registry';
import { DIAMETER_OFFSET, diameterGeometry, linearGeometry } from './Dimensions';

function segmentMinDistanceToPoint(
  a: { x: number; y: number },
  b: { x: number; y: number },
  p: { x: number; y: number },
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

describe('diameterGeometry', () => {
  it('places the dimension line and both extension lines strictly outside the circle', () => {
    for (const angle of [-Math.PI / 2, 0, Math.PI / 2, Math.PI, -0.57, 0.73]) {
      const centre: [number, number] = [45, 45];
      const r = 35;
      const g = diameterGeometry({ kind: 'diameter', centre, r, angle, label: 'Ø 70 mm' });
      const c = { x: centre[0], y: centre[1] };

      expect(Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y)).toBeCloseTo(2 * r, 8);
      expect(segmentMinDistanceToPoint(g.a, g.b, c)).toBeCloseTo(r + DIAMETER_OFFSET, 8);
      expect(segmentMinDistanceToPoint(g.ext1Start, g.ext1End, c)).toBeGreaterThan(r);
      expect(segmentMinDistanceToPoint(g.ext2Start, g.ext2End, c)).toBeGreaterThan(r);
    }
  });

  it('draws a horizontal top dimension above the circle at angle = -π/2', () => {
    const g = diameterGeometry({ kind: 'diameter', centre: [45, 45], r: 45, angle: -Math.PI / 2, label: 'Ø 90 mm' });
    expect(g.a.x).toBeCloseTo(0, 8);
    expect(g.b.x).toBeCloseTo(90, 8);
    expect(g.a.y).toBeCloseTo(-DIAMETER_OFFSET, 8);
    expect(g.b.y).toBeCloseTo(-DIAMETER_OFFSET, 8);
  });
});

it('places every registered linear dimension and its extension lines outside the footprint', () => {
  for (const { meta } of OBJECTS) {
    const { w, h } = meta.size;
    for (const d of meta.dims) {
      if (d.kind !== 'linear') continue;
      for (const [a, b] of linearGeometry(d).segments) {
        const outside = Math.max(a.x, b.x) <= 0 || Math.min(a.x, b.x) >= w
          || Math.max(a.y, b.y) <= 0 || Math.min(a.y, b.y) >= h;
        expect(outside, `${meta.kind} ${d.label}`).toBe(true);
      }
    }
  }
});

it('keeps every dimension clear of the table label printed under the footprint', () => {
  for (const { meta } of OBJECTS) {
    const { h } = meta.size;
    for (const d of meta.dims) {
      const points = d.kind === 'linear'
        ? linearGeometry(d).segments.flat()
        : d.kind === 'diameter'
          ? (({ a, b, ext1End, ext2End }) => [a, b, ext1End, ext2End])(diameterGeometry(d))
          : [];
      for (const p of points) expect(p.y, `${meta.kind} ${d.label}`).toBeLessThanOrEqual(h + 0.5);
    }
  }
});
