import { clamp, cross, dot, unit, type Basis, type Vector } from './geometry';

export type PopUpSpec = {
  /** Angles from the base crease to the left and right glue lines, radians.
   * Each angle is strictly between 0 and π. Obtuse returns let the spine
   * rise on the outside of an underfold while the glue stays on the panels. */
  glueAngles: readonly [left: number, right: number];
  lengthMm: number;
};

export type Matrix3d = [number, number, number, number, number, number, number, number,
  number, number, number, number, number, number, number, number];

function matrix({ x, y, z }: Basis): Matrix3d {
  return [x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, 0, 0, 0, 1];
}

function leaf(spine: Vector, glue: Vector, angle: number, side: 1 | -1): Basis {
  const cosine = Math.cos(angle);
  const across = unit({
    x: side * (glue.x - cosine * spine.x),
    y: side * (glue.y - cosine * spine.y),
    z: side * (glue.z - cosine * spine.z),
  });
  return { x: spine, y: across, z: cross(spine, across) };
}

/**
 * The base hinge is e = (0, 1, 0). The two panels open symmetrically
 * through φ, with transverse axes t± = (±sin(φ/2), 0, cos(φ/2)).
 * Each glued edge gᵢ = cos(aᵢ)e + sin(aᵢ)tᵢ stays on its panel.
 *
 * The two rigid leaves share the unit spine v. Their sector angles equal
 * the glue angles, so v·gᵢ = cos(aᵢ) and v·v = 1. One solution is e.
 * Reflect e across span(gₗ, gᵣ) to obtain the lifted solution
 * v = e − 2(e·n)n, with n = unit(gₗ × gᵣ). Reflection preserves both
 * constraints and fixes both glue axes. Every point in a leaf then moves
 * by an orthonormal matrix, with local +x along v and glue at ±aᵢ.
 * At φ = π, n is perpendicular to e; at φ = 0 the limiting v is
 * coplanar with both closed panels. For equal angles, factor sin(φ/2)
 * out of the cross product so the closed limit remains well-defined.
 */
export function popUpPose(phi: number, spec: PopUpSpec) {
  const [a, b] = spec.glueAngles;
  const half = clamp(phi, 0, Math.PI) / 2;
  const s = Math.sin(half);
  const c = Math.cos(half);
  const sa = Math.sin(a);
  const sb = Math.sin(b);
  const leftGlue = { x: -sa * s, y: Math.cos(a), z: sa * c };
  const rightGlue = { x: sb * s, y: Math.cos(b), z: sb * c };
  const n = unit(a === b
    ? { x: 0, y: sa * c, z: -Math.cos(a) }
    : { x: Math.sin(b - a) * c, y: 2 * sa * sb * c * s, z: -Math.sin(a + b) * s });
  const spine = { x: -2 * n.y * n.x, y: 1 - 2 * n.y * n.y, z: -2 * n.y * n.z };
  const left = leaf(spine, leftGlue, a, -1);
  const right = leaf(spine, rightGlue, b, 1);
  return { left: matrix(left), right: matrix(right), leftNormal: left.z, rightNormal: right.z, spine };
}

/** Outward-facing paper normal (the side seen from z+) for the sheet light. */
export function visibleLambert(normal: Vector, light: Vector): number {
  return clamp(Math.sign(normal.z || 1) * dot(normal, unit(light)), 0, 1);
}
