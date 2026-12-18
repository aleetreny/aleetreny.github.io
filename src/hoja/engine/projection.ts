import type { FaceId } from '../sheet/ids';
import type { Rect, Vec2 } from '../table/types';
import { SHEET } from '../tokens';
import type { Projection } from './camera';
import { area, bounds, contains, dot, intersection, overlaps, winding, type Quad, type Vec3 } from './geometry';

export type Surface = {
  id: FaceId;
  panel: number;
  quad: Quad<Vec3>;
  normal: Vec3;
  shade: number;
};
export type ProjectedFace = Surface & {
  screen: Quad<Vec3>;
  polygon: Quad<Vec3>;
  bounds: Rect;
  depth: number;
  at(p: Vec2): { u: number; v: number; depth: number };
};

export function projectFace(face: Surface, projection: Projection): ProjectedFace | undefined {
  if (dot(face.normal, projection.normal) < 0.00001) return;
  const screen = face.quad.map((p) => projection.project(p)) as Quad<Vec3>;
  const [o, x, , y] = screen;
  const xx = x.x - o.x;
  const xy = x.y - o.y;
  const yx = y.x - o.x;
  const yy = y.y - o.y;
  const xz = x.z - o.z;
  const yz = y.z - o.z;
  const determinant = xx * yy - xy * yx;
  if (Math.abs(determinant) < 1e-8) return;
  return {
    ...face, screen, polygon: winding(screen), bounds: bounds(screen), depth: o.z + (xz + yz) / 2,
    at(p) {
      const dx = p.x - o.x;
      const dy = p.y - o.y;
      const a = (dx * yy - dy * yx) / determinant;
      const b = (dy * xx - dx * xy) / determinant;
      return { u: a * SHEET.faceW, v: b * SHEET.faceH, depth: o.z + a * xz + b * yz };
    },
  };
}

/** Nearer follows farther only where the two projections actually meet. Since
 * the prisms do not cross, the depth sign is constant on their overlap. */
export function paintOrder(faces: ProjectedFace[]): ProjectedFace[] {
  const ordered = [...faces].sort((a, b) => a.depth - b.depth || a.panel - b.panel);
  const below = ordered.map(() => new Set<number>());
  for (let i = 0; i < ordered.length; i++) {
    const a = ordered[i];
    for (let j = i + 1; j < ordered.length; j++) {
      const b = ordered[j];
      if (!overlaps(a.bounds, b.bounds, -1e-7)) continue;
      let sample: Vec2;
      const aInside = a.screen.every((p) => contains(b.polygon, p));
      const bInside = !aInside && b.screen.every((p) => contains(a.polygon, p));
      if (!aInside && !bInside) {
        const shared = intersection(a.polygon, b.polygon);
        if (area(shared) < 1e-8) continue;
        sample = shared.reduce((p, q) => ({ x: p.x + q.x / shared.length, y: p.y + q.y / shared.length }), { x: 0, y: 0 });
      } else {
        const inside = aInside ? a : b;
        const [origin, , opposite] = inside.screen;
        sample = { x: (origin.x + opposite.x) / 2, y: (origin.y + opposite.y) / 2 };
      }
      if (a.at(sample).depth > b.at(sample).depth + 1e-8) below[i].add(j);
      else below[j].add(i);
    }
  }
  const result: ProjectedFace[] = [];
  const remaining = new Set(ordered.keys());
  while (remaining.size) {
    const next = [...remaining].find((i) => below[i].size === 0) ?? remaining.values().next().value!;
    result.push(ordered[next]);
    remaining.delete(next);
    below.forEach((dependencies) => dependencies.delete(next));
  }
  return result;
}

export function visibleFaces(surfaces: readonly Surface[], projection: Projection, view?: Rect, edgeTolerance = 0): ProjectedFace[] {
  const faces: ProjectedFace[] = [];
  for (const face of surfaces) {
    const projected = projectFace(face, projection);
    if (projected && (!view || overlaps(view, projected.bounds))) faces.push(projected);
  }
  if (faces.length <= 1) return faces;
  // Flat open sheets are coplanar and non-overlapping: skip O(n²) polygon
  // intersections and occlusion checks on every frame of a flat camera glide.
  const first = faces[0];
  let coplanar = true;
  for (let i = 1; i < faces.length; i++) {
    const f = faces[i];
    if (Math.abs(f.depth - first.depth) > 1e-4 || dot(f.normal, first.normal) < 0.9999) {
      coplanar = false;
      break;
    }
  }
  if (coplanar) return faces;
  const ordered = paintOrder(faces);
  return ordered.filter((face, i) => !ordered.slice(i + 1).some(
    (cover) => overlaps(face.bounds, cover.bounds) && face.screen.every((p) => contains(cover.polygon, p, edgeTolerance)),
  ));
}

export function hitFaces(faces: readonly ProjectedFace[], at: Vec2) {
  let best = -Infinity;
  let hit: { faceId: FaceId; u: number; v: number } | undefined;
  for (const face of faces) {
    if (!contains(face.polygon, at)) continue;
    const { u, v, depth } = face.at(at);
    if (depth <= best) continue;
    best = depth;
    hit = { faceId: face.id, u, v };
  }
  return hit;
}
