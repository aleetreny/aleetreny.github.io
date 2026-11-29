import type { Point } from './geometry';

/** Inverse projective map from a CSS-transformed quadrilateral into mm.
 * The four probes are ordered clockwise from the material's top-left. */
export function pointerMap(quad: readonly [Point, Point, Point, Point], w: number, h: number) {
  const [origin, right, opposite, bottom] = quad;
  const dx1 = right.x - opposite.x;
  const dx2 = bottom.x - opposite.x;
  const dy1 = right.y - opposite.y;
  const dy2 = bottom.y - opposite.y;
  const dx3 = origin.x - right.x + opposite.x - bottom.x;
  const dy3 = origin.y - right.y + opposite.y - bottom.y;
  const determinant = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(determinant) < 1e-8) return null;
  const g = (dx3 * dy2 - dx2 * dy3) / determinant;
  const j = (dx1 * dy3 - dx3 * dy1) / determinant;
  const a = right.x * (1 + g) - origin.x;
  const b = bottom.x * (1 + j) - origin.x;
  const c = right.y * (1 + g) - origin.y;
  const d = bottom.y * (1 + j) - origin.y;
  return ({ x, y }: Point): Point => {
    const p = x - origin.x;
    const q = y - origin.y;
    const ax = a - x * g;
    const bx = b - x * j;
    const cy = c - y * g;
    const dy = d - y * j;
    const det = ax * dy - bx * cy;
    return Math.abs(det) > 1e-8
      ? { x: w * (p * dy - q * bx) / det, y: h * (q * ax - p * cy) / det }
      : { x: 0, y: 0 };
  };
}
