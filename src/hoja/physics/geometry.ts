// CSS coordinates: x right, y down, z towards the viewer. Lengths are mm.
export type Point = { x: number; y: number };
export type Vector = Point & { z: number };
export type Basis = { x: Vector; y: Vector; z: Vector };

export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const dot = (a: Vector, b: Vector) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: Vector, b: Vector): Vector => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
export const unit = (v: Vector): Vector => {
  const length = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / length, y: v.y / length, z: v.z / length };
};

export const lambert = (normal: Vector, light: Vector) => Math.max(0, dot(normal, unit(light)));
