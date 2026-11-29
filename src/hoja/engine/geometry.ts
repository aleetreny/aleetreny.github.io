import type { Rect, Vec2 } from '../table/types';

export type Vec3 = Vec2 & { z: number };
export type Axis = 'x' | 'y' | 'z';
export type Quad<T> = [T, T, T, T];

/** Orthonormal columns and translation. Coordinates and translations are in mm. */
export type Rigid = { x: Vec3; y: Vec3; z: Vec3; at: Vec3 };

export const vec = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
export const add = (a: Vec3, b: Vec3) => vec(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a: Vec3, b: Vec3) => vec(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a: Vec3, k: number) => vec(a.x * k, a.y * k, a.z * k);
export const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

export const AXES = { x: vec(1), y: vec(0, 1), z: vec(0, 0, 1) };
export const translation = (at = vec()): Rigid => ({ ...AXES, at });

export function direction(m: Rigid, v: Vec3): Vec3 {
  return vec(
    m.x.x * v.x + m.y.x * v.y + m.z.x * v.z,
    m.x.y * v.x + m.y.y * v.y + m.z.y * v.z,
    m.x.z * v.x + m.y.z * v.y + m.z.z * v.z,
  );
}

export const point = (m: Rigid, v: Vec3) => add(m.at, direction(m, v));
export function unpoint(m: Rigid, p: Vec3): Vec3 {
  const delta = sub(p, m.at);
  return vec(dot(delta, m.x), dot(delta, m.y), dot(delta, m.z));
}

export function compose(a: Rigid, b: Rigid): Rigid {
  return { x: direction(a, b.x), y: direction(a, b.y), z: direction(a, b.z), at: point(a, b.at) };
}

export function inverse(m: Rigid): Rigid {
  return {
    x: vec(m.x.x, m.y.x, m.z.x),
    y: vec(m.x.y, m.y.y, m.z.y),
    z: vec(m.x.z, m.y.z, m.z.z),
    at: unpoint(m, vec()),
  };
}

export function rotate(axis: Axis, angle: number, pivot = vec()): Rigid {
  const c = angle === 0 ? 1 : Math.abs(angle) === Math.PI ? -1 : Math.cos(angle);
  const s = angle === 0 || Math.abs(angle) === Math.PI ? 0 : Math.sin(angle);
  const m = translation();
  if (axis === 'x') {
    m.y = vec(0, c, s);
    m.z = vec(0, -s, c);
  } else if (axis === 'y') {
    m.x = vec(c, 0, -s);
    m.z = vec(s, 0, c);
  } else {
    m.x = vec(c, s);
    m.y = vec(-s, c);
  }
  m.at = sub(pivot, direction(m, pivot));
  return m;
}

export function bounds(points: readonly Vec2[]): Rect {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const { x, y } of points) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}

export function union(a: Rect, b: Rect): Rect {
  return bounds([a, b, { x: a.x + a.w, y: a.y + a.h }, { x: b.x + b.w, y: b.y + b.h }]);
}

export const rectQuad = ({ x, y, w, h }: Rect): Quad<Vec2> => [
  { x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h },
];

export function overlaps(a: Rect, b: Rect, margin = 0): boolean {
  return a.x < b.x + b.w + margin && b.x < a.x + a.w + margin &&
    a.y < b.y + b.h + margin && b.y < a.y + a.h + margin;
}

const cross2 = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
export const winding = <T extends Vec2>(q: Quad<T>): Quad<T> =>
  cross2(q[0], q[1], q[2]) < 0 ? [q[0], q[3], q[2], q[1]] : q;

export function contains(q: Quad<Vec2>, p: Vec2, tolerance = 0): boolean {
  return q.every((a, i) => {
    const b = q[(i + 1) % 4];
    const side = cross2(a, b, p);
    return side >= -1e-6 || (tolerance > 0 && side >= -tolerance * Math.hypot(b.x - a.x, b.y - a.y));
  });
}

/** Clip convex, consistently wound polygons. A shared edge alone has no area. */
export function intersection(a: readonly Vec2[], clip: Quad<Vec2>): Vec2[] {
  let points = [...a];
  for (let i = 0; i < 4 && points.length; i++) {
    const u = clip[i];
    const v = clip[(i + 1) % 4];
    const next: Vec2[] = [];
    let p = points[points.length - 1];
    let dp = cross2(u, v, p);
    for (const q of points) {
      const dq = cross2(u, v, q);
      if ((dq < 0) !== (dp < 0)) {
        const t = dp / (dp - dq);
        next.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      }
      if (dq >= 0) next.push(q);
      p = q;
      dp = dq;
    }
    points = next;
  }
  return points;
}

export function area(points: readonly Vec2[]): number {
  let twiceArea = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    twiceArea += p.x * q.y - q.x * p.y;
  }
  return Math.abs(twiceArea) / 2;
}
