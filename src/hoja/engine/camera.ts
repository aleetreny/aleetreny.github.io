import type { Rect, Vec2 } from '../table/types';
import { SPRING } from '../tokens';
import { bounds, dot, rectQuad, vec, type Vec3 } from './geometry';
import { clamp, Spring } from './spring';

export type Viewport = { w: number; h: number };
export type Insets = { top: number; right: number; bottom: number; left: number };
const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Orthographic camera, expressed in CSS pixels per real millimetre. */
export class Camera {
  readonly x = new Spring(0, SPRING.glide);
  readonly y = new Spring(0, SPRING.glide);
  readonly z = new Spring(0, SPRING.glide);
  readonly logScale = new Spring(0, SPRING.glide);
  readonly pitch = new Spring(0, SPRING.glide);
  readonly lean = new Spring(0, SPRING.glide);
  private readonly springs = [this.x, this.y, this.z, this.logScale, this.pitch, this.lean];
  viewport: Viewport = { w: 1, h: 1 };
  insets: Insets = NO_INSETS;

  get pxPerMm() { return Math.exp(this.logScale.value); }
  get moving() { return this.springs.some((spring) => spring.moving); }
  get scaleRatio() { return (96 / 25.4) / this.pxPerMm; }

  resize(viewport: Viewport, insets = NO_INSETS) {
    this.viewport = viewport;
    this.insets = insets;
  }

  private opticalCentre(): Vec2 {
    return {
      x: (this.viewport.w + this.insets.left - this.insets.right) / 2,
      y: (this.viewport.h + this.insets.top - this.insets.bottom) / 2,
    };
  }

  frame(rect: Rect, options: { height?: number; margin?: number; zoom?: number; pitch?: number; lean?: number } = {}) {
    const margin = options.margin ?? 0;
    const frameW = this.viewport.w - this.insets.left - this.insets.right - margin * 2;
    const frameH = this.viewport.h - this.insets.top - this.insets.bottom - margin * 2;
    const zoom = Math.min(frameW / Math.max(1, rect.w), frameH / Math.max(1, rect.h), options.zoom ?? 3);
    this.x.target = rect.x + rect.w / 2;
    this.y.target = rect.y + rect.h / 2;
    this.z.target = options.height ?? 0;
    this.logScale.target = Math.log(clamp(zoom, 0.12, 12));
    this.pitch.target = options.pitch ?? 0;
    this.lean.target = options.lean ?? 0;
  }

  /** A spring target can lag a wide swing. Keep its live silhouette inside
   * the frame while retaining the spring's velocity along the boundary. */
  keepInView(points: readonly Vec3[], padding: number) {
    const { w, h } = this.viewport;
    const { left, top, right, bottom } = this.insets;
    const projection = this.projection();
    const box = bounds(points.map((p) => projection.project(p)));
    const factor = Math.min(1, (w - left - right - 2 * padding) / box.w, (h - top - bottom - 2 * padding) / box.h);
    if (factor <= 0) return;
    const { x, y } = projection.screen;
    const x0 = x + (box.x - x) * factor;
    const y0 = y + (box.y - y) * factor;
    const dx = clamp(0, left + padding - x0, w - right - padding - x0 - box.w * factor);
    const dy = clamp(0, top + padding - y0, h - bottom - padding - y0 - box.h * factor);
    if (factor === 1 && dx === 0 && dy === 0) return;
    this.logScale.value += Math.log(factor);
    const view = this.projection();
    const shifted = view.table({ x: x - dx, y: y - dy });
    const origin = view.table(view.screen);
    this.x.value += shifted.x - origin.x;
    this.y.value += shifted.y - origin.y;
  }

  step(dt: number) {
    // Stop once the remainder is well under a quarter of a pixel so an
    // invisible asymptotic tail does not hold layers or transitions open.
    const posTol = Math.max(0.05, 0.15 / Math.max(0.4, this.pxPerMm));
    this.x.step(dt, posTol);
    this.y.step(dt, posTol);
    this.logScale.step(dt, 0.0012);
    this.pitch.step(dt, 0.002);
    this.lean.step(dt, 0.002);
    // In an orthographic view, centre.z only affects screen x/y via tilt.
    if (!this.pitch.moving && !this.lean.moving && this.pitch.value === 0 && this.lean.value === 0) {
      this.z.set(this.z.target);
    } else {
      const tilt = Math.max(Math.abs(this.pitch.value), Math.abs(this.lean.value));
      this.z.step(dt, posTol / Math.max(0.08, tilt));
    }
  }

  finish() {
    for (const spring of this.springs) spring.set(spring.target);
  }

  projection(target = false): Projection {
    const read = (spring: Spring) => target ? spring.target : spring.value;
    return new Projection(
      this.opticalCentre(), vec(read(this.x), read(this.y), read(this.z)), Math.exp(read(this.logScale)),
      read(this.pitch), read(this.lean),
    );
  }

  zoomAt(at: Vec2, factor: number) {
    const before = this.projection(true).table(at);
    this.logScale.target = clamp(this.logScale.target + Math.log(factor), Math.log(0.12), Math.log(12));
    const after = this.projection(true).table(at);
    this.x.target += before.x - after.x;
    this.y.target += before.y - after.y;
  }

  pan(dx: number, dy: number) {
    const frame = this.projection();
    const at = frame.table({ x: dx, y: dy });
    const from = frame.table({ x: 0, y: 0 });
    this.x.target -= at.x - from.x;
    this.y.target -= at.y - from.y;
  }

  view(): Rect {
    return this.projection().view(this.viewport);
  }
}

export class Projection {
  readonly right: Vec3;
  readonly down: Vec3;
  readonly normal: Vec3;

  constructor(
    readonly screen: Vec2, readonly centre: Vec3, readonly scale: number, pitch = 0, lean = 0,
  ) {
    const cx = Math.cos(pitch);
    const sx = Math.sin(pitch);
    const cy = Math.cos(lean);
    const sy = Math.sin(lean);
    this.right = vec(cy, 0, sy);
    this.down = vec(sx * sy, cx, -sx * cy);
    this.normal = vec(-cx * sy, sx, cx * cy);
  }

  project(p: Vec3): Vec3 {
    const relative = vec(p.x - this.centre.x, p.y - this.centre.y, p.z - this.centre.z);
    return vec(
      this.screen.x + dot(this.right, relative) * this.scale,
      this.screen.y + dot(this.down, relative) * this.scale,
      dot(this.normal, relative),
    );
  }

  table(p: Vec2): Vec2 {
    const at = this.project(vec());
    const a = (p.x - at.x) / this.scale;
    const b = (p.y - at.y) / this.scale;
    const determinant = this.right.x * this.down.y - this.right.y * this.down.x;
    return {
      x: (a * this.down.y - b * this.right.y) / determinant,
      y: (b * this.right.x - a * this.down.x) / determinant,
    };
  }

  view(viewport: Viewport): Rect {
    return bounds(rectQuad({ x: 0, y: 0, ...viewport }).map((p) => this.table(p)));
  }
}

export const TABLE_VIEW = new Projection({ x: 0, y: 0 }, vec(), 1);
