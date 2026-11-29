import { clamp, type Basis, type Point } from './geometry';

export const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'] as const;
export type Corner = (typeof CORNERS)[number];
export const BOOKMARK_MM = 18;

export function cornerOf(w: number, h: number, corner: Corner): Point {
  return { x: corner.endsWith('left') ? 0 : w, y: corner.startsWith('top') ? 0 : h };
}

/** Endpoints stay on the sheet. The rectangle is a closed convex set, so
 * clamping the two independent coordinates is its nearest-point projection.
 * The bisector meets the sheet at the midpoint of CP, even for an axial drag. */
export function projectCorner(w: number, h: number, p: Point): Point {
  return { x: clamp(p.x, 0, w), y: clamp(p.y, 0, h) };
}

function signedDistance(p: Point, midpoint: Point, normal: Point): number {
  return (p.x - midpoint.x) * normal.x + (p.y - midpoint.y) * normal.y;
}

export function reflect(p: Point, midpoint: Point, normal: Point): Point {
  const distance = signedDistance(p, midpoint, normal);
  return { x: p.x - 2 * distance * normal.x, y: p.y - 2 * distance * normal.y };
}

function clip(polygon: Point[], distance: (p: Point) => number): Point[] {
  const result: Point[] = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const da = distance(a);
    const db = distance(b);
    if (da >= 0) result.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return result;
}

/** At angle 0 the sheet is intact. At π the moving half is its reflection.
 * The two halves are clipped in the same material coordinates. Depth is the
 * perpendicular distance from the corner to the hinge (half the drag). */
export function dogEarGeometry(w: number, h: number, corner: Corner, wanted: Point) {
  const c = cornerOf(w, h, corner);
  const target = projectCorner(w, h, wanted);
  const dx = target.x - c.x;
  const dy = target.y - c.y;
  const travel = Math.hypot(dx, dy);
  if (travel < 1e-7) return null;
  const normal = { x: dx / travel, y: dy / travel };
  const midpoint = { x: c.x + dx / 2, y: c.y + dy / 2 };
  const face = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
  const distance = (point: Point) => signedDistance(point, midpoint, normal);
  const stationary = clip(face, distance);
  const flap = clip(face, (point) => -distance(point));
  // Both hinge endpoints occur in the outline of the clipped flap.
  const hinge = flap.filter((point) => Math.abs(distance(point)) < 1e-7);
  return { c, target, normal, midpoint, stationary, flap, hinge, depth: travel / 2 };
}

/** With the bisector fixed, the orthographic tip reaches P at π. During
 * pickup its projection is between C and P; use smooth angular travel until
 * the turn completes. A 24 mm-deep flap has completed the turn. */
export function dogEarAngle(depth: number): number {
  const t = clamp(depth / 24, 0, 1);
  return Math.PI * t * t * (3 - 2 * t);
}

/** Rotate the moving material towards +z. The hinge stays fixed because its
 * tangent is in the null space of the normal's outer product. */
export function dogEarBasis(n: Point, theta: number): Basis {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  return {
    x: { x: 1 + (cos - 1) * n.x * n.x, y: (cos - 1) * n.x * n.y, z: -sin * n.x },
    y: { x: (cos - 1) * n.x * n.y, y: 1 + (cos - 1) * n.y * n.y, z: -sin * n.y },
    z: { x: sin * n.x, y: sin * n.y, z: cos },
  };
}
