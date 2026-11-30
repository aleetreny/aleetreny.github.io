import { describe, expect, it } from 'vitest';
import { SHEET } from '../tokens';
import { restAngle, wear } from './crease';
import { CORNERS, cornerOf, dogEarAngle, dogEarBasis, dogEarGeometry, projectCorner, reflect } from './dogEarMath';
import { dot, type Point, type Vector } from './geometry';
import { popUpPose, type Matrix3d } from './popUpMath';
import { pointerMap } from './pointer';
import { firstLineAfter, rollerPose } from './rollerMath';

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const area = (polygon: Point[]) => Math.abs(polygon.reduce((sum, p, i) => {
  const next = polygon[(i + 1) % polygon.length];
  return sum + p.x * next.y - next.x * p.y;
}, 0)) / 2;
const transform = (m: Matrix3d, x: number, y: number): Vector => ({
  x: m[0] * x + m[4] * y,
  y: m[1] * x + m[5] * y,
  z: m[2] * x + m[6] * y,
});
const vectorLength = (v: Vector) => Math.hypot(v.x, v.y, v.z);

describe('dog-ear', () => {
  it('uses the nearest admissible endpoint, continuously and idempotently', () => {
    for (let x = -45; x < 130; x += 1.7) {
      for (let y = -50; y < 150; y += 2.1) {
        const p = { x, y };
        const q = projectCorner(84, 105, p);
        expect(projectCorner(84, 105, q)).toEqual(q);
        const near = { x: x + 0.013, y: y - 0.015 };
        expect(dist(q, projectCorner(84, 105, near))).toBeLessThanOrEqual(dist(p, near) + 1e-10);
        // Projection optimality: (p-q)·(r-q) ≤ 0 for each vertex r,
        // and thus for every convex combination of the vertices.
        for (const corner of CORNERS) {
          const r = cornerOf(84, 105, corner);
          expect((x - q.x) * (r.x - q.x) + (y - q.y) * (r.y - q.y)).toBeLessThanOrEqual(0);
        }
      }
    }
  });

  it.each(CORNERS)('conserves paper area and reflects isometrically at %s', (corner) => {
    const { faceW: w, faceH: h } = SHEET;
    const c = cornerOf(w, h, corner);
    const counts = new Set<number>();
    for (let ix = 0; ix <= 10; ix++) {
      for (let iy = 0; iy <= 10; iy++) {
        const target = { x: w * ix / 10, y: h * iy / 10 };
        const pose = dogEarGeometry(w, h, corner, target);
        if (!pose) {
          expect(target).toEqual(c);
          continue;
        }
        const { flap, stationary, midpoint, normal, hinge } = pose;
        const inverse = (p: Point) => reflect(p, midpoint, normal);
        const reflected = flap.map(inverse);
        counts.add(flap.length);
        expect(hinge).toHaveLength(2);
        for (const point of hinge) expect(dist(point, inverse(point))).toBeLessThan(1e-8);
        expect(dist(inverse(c), target)).toBeLessThan(1e-8);
        expect(area(flap) + area(stationary)).toBeCloseTo(w * h, 8);
        expect(area(reflected)).toBeCloseTo(area(flap), 8);
        reflected.forEach((p, i) => {
          const q = inverse(p);
          expect(q.x).toBeGreaterThanOrEqual(-1e-8);
          expect(q.y).toBeGreaterThanOrEqual(-1e-8);
          expect(q.x).toBeLessThanOrEqual(w + 1e-8);
          expect(q.y).toBeLessThanOrEqual(h + 1e-8);
          for (let j = 0; j < flap.length; j++) expect(dist(p, reflected[j])).toBeCloseTo(dist(flap[i], flap[j]), 8);
        });

        // The spatial preview is rigid, fixes the hinge and remains above
        // the plane of the static sheet at every angle.
        for (const theta of [0, dogEarAngle(pose.depth), Math.PI / 2, Math.PI]) {
          const basis = dogEarBasis(normal, theta);
          expect(dot(basis.x, basis.y)).toBeCloseTo(0, 10);
          expect(vectorLength(basis.x)).toBeCloseTo(1, 10);
          expect(vectorLength(basis.y)).toBeCloseTo(1, 10);
          for (const p of flap) {
            const x = p.x - midpoint.x;
            const y = p.y - midpoint.y;
            const z = basis.x.z * x + basis.y.z * y;
            expect(z).toBeGreaterThanOrEqual(-1e-8);
            if (theta === Math.PI) {
              const projected = { x: midpoint.x + basis.x.x * x + basis.y.x * y,
                y: midpoint.y + basis.x.y * x + basis.y.y * y };
              expect(dist(projected, inverse(p))).toBeLessThan(1e-8);
            }
          }
        }
      }
    }
    expect(counts).toEqual(new Set([3, 4]));
  });

  it('turns continuously, with no speed cusp at either end of the pickup', () => {
    expect(dogEarAngle(0)).toBe(0);
    expect(dogEarAngle(24)).toBe(Math.PI);
    let previous = 0;
    for (let depth = 0.001; depth <= 30; depth += 0.001) {
      const next = dogEarAngle(depth);
      expect(next - previous).toBeGreaterThanOrEqual(0);
      expect(next - previous).toBeLessThan(0.0002);
      previous = next;
    }
    for (const end of [0, 24]) expect((dogEarAngle(end + 1e-4) - dogEarAngle(end - 1e-4)) / 2e-4).toBeCloseTo(0, 5);
  });

  it('inverts a perspective-transformed face for pointer picking', () => {
    const project = (x: number, y: number) => ({ x: (83 + 0.9 * x - 0.15 * y) / (1 - 0.002 * x + 0.003 * y),
      y: (199 + 0.13 * x + 1.03 * y) / (1 - 0.002 * x + 0.003 * y) });
    const map = pointerMap([project(0, 0), project(84, 0), project(84, 105), project(0, 105)], 84, 105)!;
    for (let x = -10; x <= 95; x += 1.5) {
      for (let y = -10; y <= 115; y += 1.5) {
        expect(dist(map(project(x, y)), { x, y })).toBeLessThan(1e-9);
      }
    }
  });
});

describe('V-fold', () => {
  it('uses reverse glue lines to rise above a crease that folds under the sheet', () => {
    const a = 3 * Math.PI / 4;
    const { left, right, spine } = popUpPose(Math.PI / 2, { glueAngles: [a, a], lengthMm: 32 });
    expect(spine.z).toBeLessThan(-0.9);
    const leftTip = transform(left, Math.cos(a), -Math.sin(a));
    const rightTip = transform(right, Math.cos(a), Math.sin(a));
    expect(leftTip.x).toBeCloseTo(-0.5);
    expect(rightTip.x).toBeCloseTo(0.5);
    expect(leftTip.z).toBeCloseTo(0.5);
    expect(rightTip.z).toBeCloseTo(0.5);
  });

  it.each([15, 30, 44.999, 45, 45.001, 60, 75])('keeps both leaves and glue lines rigid (%s°)', (left) => {
    const a = left * Math.PI / 180;
    const b = Math.PI / 2 - a;
    const length = 53;
    const spec = { glueAngles: [a, b] as const, lengthMm: length };
    for (let i = 0; i <= 180; i++) {
      const phi = i * Math.PI / 180;
      const { left: l, right: r, spine } = popUpPose(phi, spec);
      const tip = transform(l, length, 0);
      const other = transform(r, length, 0);
      expect(Math.hypot(tip.x - other.x, tip.y - other.y, tip.z - other.z)).toBeLessThan(1e-10);
      expect(vectorLength(tip)).toBeCloseTo(length, 9);
      for (const [matrix, angle, sign] of [[l, a, -1], [r, b, 1]] as const) {
        const glue = transform(matrix, length * Math.cos(angle), sign * length * Math.sin(angle));
        const expected = {
          x: sign * length * Math.sin(angle) * Math.sin(phi / 2),
          y: length * Math.cos(angle),
          z: length * Math.sin(angle) * Math.cos(phi / 2),
        };
        for (const component of ['x', 'y', 'z'] as const) expect(glue[component]).toBeCloseTo(expected[component], 8);
        expect(vectorLength(glue)).toBeCloseTo(length, 9);
        expect(dot(glue, spine)).toBeCloseTo(length * Math.cos(angle), 8);
        expect(vectorLength({ x: glue.x - tip.x, y: glue.y - tip.y, z: glue.z - tip.z }))
          .toBeCloseTo(2 * length * Math.sin(angle / 2), 9);
      }
      if (i === 0) expect(tip.x).toBeCloseTo(0, 8);
      if (i === 90) expect(tip.z).toBeGreaterThan(length / 4);
      if (i === 180) expect(tip.z).toBeCloseTo(0, 8);
    }
  });
});

describe('roller', () => {
  it.each([6, 8, 10])('has C1 tangencies and preserves arc length at R=%s mm', (radius) => {
    const flat = 100;
    const epsilon = 1e-4;
    for (const s of [0, flat]) {
      const before = rollerPose(s - epsilon, flat, radius);
      const tangent = rollerPose(s, flat, radius);
      const after = rollerPose(s + epsilon, flat, radius);
      expect(tangent.y).toBe(s);
      expect(tangent.z).toBe(0);
      expect((tangent.y - before.y) / epsilon).toBeCloseTo(1, 8);
      expect((after.y - tangent.y) / epsilon).toBeCloseTo(1, 8);
      expect((after.z - tangent.z) / epsilon).toBeCloseTo((tangent.z - before.z) / epsilon, 4);
    }
    for (let s = -radius * Math.PI / 2; s < flat + radius * Math.PI / 2; s += 0.13) {
      const before = rollerPose(s - epsilon, flat, radius);
      const after = rollerPose(s + epsilon, flat, radius);
      expect(Math.hypot(after.y - before.y, after.z - before.z) / (2 * epsilon)).toBeCloseTo(1, 8);
      const sample = rollerPose(s, flat, radius);
      expect(Math.cos(sample.rotate)).toBeCloseTo((after.y - before.y) / (2 * epsilon), 7);
      expect(Math.sin(sample.rotate)).toBeCloseTo((after.z - before.z) / (2 * epsilon), 5);
    }
  });

  it('binary-searches the first strip including exact boundaries', () => {
    const lines = [12, 18, 24, 52].map((center) => ({ center }));
    expect([-3, 12, 18, 18.001, 49, 52, 53].map((offset) => firstLineAfter(lines, offset)))
      .toEqual([0, 0, 1, 2, 3, 3, 4]);
    expect(firstLineAfter([], 0)).toBe(0);
  });
});

it('models growing wear and residual angle with diminishing increments', () => {
  for (const [model, maximum] of [[wear, 1], [restAngle, Math.PI / 45]] as const) {
    expect(model(-10)).toBe(0);
    expect(model(0)).toBe(0);
    for (let n = 0; n < 100; n++) {
      expect(model(n + 1)).toBeGreaterThan(model(n));
      expect(model(n + 1) - model(n)).toBeLessThanOrEqual(model(n) - model(n - 1) || Infinity);
      expect(model(n)).toBeLessThan(maximum);
    }
    expect(model(1000)).toBeCloseTo(maximum, 14);
  }
});
