import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../../lib/world/rng';
import { centroid, delaunay, inCircle, orient, voronoi, type Point } from './geometry';

const signedArea = (poly: Point[]) => poly.reduce((sum, p, i) => {
  const q = poly[(i + 1) % poly.length];
  return sum + p.x * q.y - p.y * q.x;
}, 0) / 2;

function circumcircle(a: Point, b: Point, c: Point) {
  const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
  const bb = bx * bx + by * by, cc = cx * cx + cy * cy;
  const d = 2 * (bx * cy - by * cx);
  const dx = (cy * bb - by * cc) / d, dy = (bx * cc - cx * bb) / d;
  return { x: a.x + dx, y: a.y + dy, r: Math.hypot(dx, dy) };
}

describe('Voronoi and its Delaunay dual', () => {
  it('covers the rectangle once, with each vertex closest to its own site', () => {
    const sites = [{ x: 1, y: 2 }, { x: 9, y: 5 }, { x: 2, y: 9 }, { x: 6, y: 4 }];
    const cells = voronoi(sites, 12, 10);
    expect(cells.reduce((sum, polygon) => sum + signedArea(polygon), 0)).toBeCloseTo(120, 9);
    for (const [i, polygon] of cells.entries()) {
      const distances = (p: Point) => sites.map((s) => Math.hypot(p.x - s.x, p.y - s.y));
      for (const vertex of polygon) {
        const ds = distances(vertex);
        expect(ds[i]).toBeCloseTo(Math.min(...ds), 9);
      }
    }
  });

  it('makes a single Lloyd step to each polygon centroid', () => {
    const sites = [{ x: 2, y: 2 }, { x: 8, y: 6 }];
    // Integrating x and y over x ≤ (46 − 4y)/6 for 0 ≤ y ≤ 8.
    const first = centroid(voronoi(sites, 10, 8)[0]);
    expect(first?.x).toBeCloseTo(739 / 270, 12);
    expect(first?.y).toBeCloseTo(148 / 45, 12);
    const symmetric = [{ x: 2, y: 4 }, { x: 8, y: 4 }];
    expect(voronoi(symmetric, 10, 8).map(centroid)).toEqual([{ x: 2.5, y: 4 }, { x: 7.5, y: 4 }]);
  });

  it('produces an empty circumcircle per triangle across seeded point sets', () => {
    const random = mulberry32(1908);
    for (let run = 0; run < 24; run++) {
      const sites = Array.from({ length: 24 }, () => ({ x: 1 + 60 * random(), y: 1 + 60 * random() }));
      const { triangles, edges } = delaunay(sites);
      expect(new Set(triangles.flat()).size).toBe(sites.length);
      expect(sites.length - edges.length + triangles.length).toBe(1);
      for (const triangle of triangles) {
        const [a, b, c] = triangle.map((i) => sites[i]);
        const circle = circumcircle(a, b, c);
        for (const [i, p] of sites.entries()) {
          if (!triangle.includes(i)) expect(Math.hypot(p.x - circle.x, p.y - circle.y) + 1e-8).toBeGreaterThanOrEqual(circle.r);
        }
      }
    }
  });

  it('handles duplicate, collinear, cocircular and nearly collinear sites', () => {
    const a = { x: 1, y: 1 }, b = { x: 2, y: 1 }, c = { x: 2, y: 2 }, d = { x: 1, y: 2 };
    expect(inCircle(a, b, c, d)).toBe(0);
    const square = delaunay([a, b, c, d]);
    expect(square.triangles).toHaveLength(2);
    expect(square.edges).toHaveLength(5);
    expect(delaunay([a, b, b, { x: 3, y: 1 }]).edges).toEqual([[0, 1], [1, 3]]);
    expect(voronoi([a, a], 20, 20).map(signedArea)).toEqual([400, 0]);
    expect(orient(a, b, { x: 3, y: 1 + Number.EPSILON })).toBe(1);
    expect(delaunay([a, b, { x: 3, y: 1 + Number.EPSILON }]).triangles).toHaveLength(1);
  });
});

it('gets the sign on either side of a cocircular tie at a one-ulp displacement', () => {
  const a = { x: 1, y: 1 }, b = { x: 2, y: 1 }, c = { x: 2, y: 2 };
  const inPoint = { x: 1 + Number.EPSILON, y: 2 };
  const outPoint = { x: 1 - Number.EPSILON, y: 2 };
  expect(inCircle(a, b, c, inPoint)).toBe(1);
  expect(inCircle(a, b, c, outPoint)).toBe(-1);
  expect(inCircle(b, a, c, inPoint)).toBe(-1);
});
