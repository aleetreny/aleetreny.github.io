// Pressure-like navy ink strokes with centripetal Catmull-Rom curve fitting
// and variable-width calligraphic SVG outline generation. Pure math, in mm.

import { clamp } from '../../../lib/world/rng';

export type RawStrokePoint = {
  /** Sheet-local X in millimetres. */
  x: number;
  /** Sheet-local Y in millimetres. */
  y: number;
  /** Monotonic timestamp in milliseconds. */
  t: number;
  /** Optional real stylus pressure (0..1); omitted or 0.5 for mouse/touch. */
  pressure?: number;
};

export type SmoothedSample = {
  x: number;
  y: number;
  /** Half-width (radius) of the ink stroke in millimetres. */
  r: number;
};

const MIN_STEP_MM = 0.35;
const MIN_RADIUS_MM = 0.2;
const MAX_RADIUS_MM = 0.56;

/** Filter raw pointer samples to remove sub-0.35 mm jitter clusters while
 *  always preserving the first and last point. */
export function filterStrokePoints(points: readonly RawStrokePoint[], minDist = MIN_STEP_MM): RawStrokePoint[] {
  if (points.length <= 1) return [...points];
  const out: RawStrokePoint[] = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = out[out.length - 1];
    const curr = points[i];
    if (Math.hypot(curr.x - prev.x, curr.y - prev.y) >= minDist) {
      out.push(curr);
    }
  }
  const last = points[points.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last.x - prev.x, last.y - prev.y) > 0.05) {
    out.push(last);
  }
  return out;
}

/** Map pointer velocity (mm/ms) and optional stylus pressure to a smooth nib
 *  radius in millimetres: deliberate slow strokes pool richer ink, quick flicks
 *  taper finely like a fountain pen or rollerball. */
export function computePointRadii(points: readonly RawStrokePoint[]): number[] {
  if (points.length === 0) return [];
  if (points.length === 1) return [0.34];

  const radii: number[] = [];
  let smoothed = 0.34;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    let target: number;
    if (p.pressure !== undefined && p.pressure > 0 && Math.abs(p.pressure - 0.5) > 0.02) {
      target = MIN_RADIUS_MM + (MAX_RADIUS_MM - MIN_RADIUS_MM) * clamp(p.pressure, 0.08, 1);
    } else if (i === 0) {
      target = 0.34;
    } else {
      const prev = points[i - 1];
      const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
      const dt = Math.max(1, p.t - prev.t);
      const speed = dist / dt; // mm per ms (typical writing: 0.04 .. 0.45 mm/ms)
      const k = clamp((speed - 0.03) / 0.38, 0, 1);
      target = MAX_RADIUS_MM - k * (MAX_RADIUS_MM - MIN_RADIUS_MM);
    }
    smoothed = i === 0 ? target : smoothed * 0.62 + target * 0.38;
    radii.push(smoothed);
  }

  // Subtle nib taper at the very tail of a stroke.
  const n = radii.length;
  if (n >= 3) {
    radii[n - 1] = Math.max(MIN_RADIUS_MM * 0.8, radii[n - 1] * 0.72);
    radii[n - 2] = Math.max(MIN_RADIUS_MM * 0.9, radii[n - 2] * 0.88);
  }
  return radii;
}

function catmullRomValue(p0: number, p1: number, p2: number, p3: number, t0: number, t1: number, t2: number, t3: number, t: number): number {
  const safe = (a: number, b: number, fa: number, fb: number) =>
    Math.abs(b - a) < 1e-6 ? fa : ((b - t) / (b - a)) * fa + ((t - a) / (b - a)) * fb;
  const A1 = safe(t0, t1, p0, p1);
  const A2 = safe(t1, t2, p1, p2);
  const A3 = safe(t2, t3, p2, p3);
  const B1 = safe(t0, t2, A1, A2);
  const B2 = safe(t1, t3, A2, A3);
  return safe(t1, t2, B1, B2);
}

/** Fit a centripetal Catmull-Rom spline (alpha = 0.5) through filtered pointer
 *  points to avoid cusps and loops within a segment, returning subdivided
 *  samples with interpolated pressure radii. */
export function fitSmoothCurve(rawPoints: readonly RawStrokePoint[], subdivisions = 4): SmoothedSample[] {
  const pts = filterStrokePoints(rawPoints);
  const divisions = Math.max(1, Math.round(subdivisions));
  if (pts.length === 0) return [];
  const radii = computePointRadii(pts);
  if (pts.length === 1) {
    return [{ x: pts[0].x, y: pts[0].y, r: radii[0] }];
  }
  if (pts.length === 2) {
    const out: SmoothedSample[] = [];
    for (let s = 0; s <= divisions; s += 1) {
      const k = s / divisions;
      out.push({
        x: pts[0].x + (pts[1].x - pts[0].x) * k,
        y: pts[0].y + (pts[1].y - pts[0].y) * k,
        r: radii[0] + (radii[1] - radii[0]) * k,
      });
    }
    return out;
  }

  // Mirror phantom endpoints so the curve enters and exits naturally.
  const extX = [2 * pts[0].x - pts[1].x, ...pts.map((p) => p.x), 2 * pts[pts.length - 1].x - pts[pts.length - 2].x];
  const extY = [2 * pts[0].y - pts[1].y, ...pts.map((p) => p.y), 2 * pts[pts.length - 1].y - pts[pts.length - 2].y];
  const extR = [radii[0], ...radii, radii[radii.length - 1]];

  const out: SmoothedSample[] = [];
  for (let i = 1; i < extX.length - 2; i += 1) {
    const d01 = Math.max(1e-4, Math.hypot(extX[i] - extX[i - 1], extY[i] - extY[i - 1]));
    const d12 = Math.max(1e-4, Math.hypot(extX[i + 1] - extX[i], extY[i + 1] - extY[i]));
    const d23 = Math.max(1e-4, Math.hypot(extX[i + 2] - extX[i + 1], extY[i + 2] - extY[i + 1]));
    // Centripetal knot parameterization: dt = dist^0.5
    const t0 = 0;
    const t1 = t0 + Math.sqrt(d01);
    const t2 = t1 + Math.sqrt(d12);
    const t3 = t2 + Math.sqrt(d23);

    const steps = Math.max(2, Math.min(8, Math.round((d12 / 1.4) * divisions)));
    const startStep = i === 1 ? 0 : 1;
    for (let s = startStep; s <= steps; s += 1) {
      const k = s / steps;
      const t = t1 + (t2 - t1) * k;
      out.push({
        x: catmullRomValue(extX[i - 1], extX[i], extX[i + 1], extX[i + 2], t0, t1, t2, t3, t),
        y: catmullRomValue(extY[i - 1], extY[i], extY[i + 1], extY[i + 2], t0, t1, t2, t3, t),
        r: clamp(extR[i] + (extR[i + 1] - extR[i]) * k, MIN_RADIUS_MM * 0.7, MAX_RADIUS_MM),
      });
    }
  }
  return out;
}

const fmt = (n: number) => n.toFixed(2);

/** Convert smoothed variable-width ink samples into a closed filled SVG path
 *  with rounded start and end caps. Renders razor-sharp at any zoom. */
export function buildInkRibbonPath(samples: readonly SmoothedSample[]): string {
  if (samples.length === 0) return '';
  if (samples.length === 1) {
    const { x, y, r } = samples[0];
    return `M${fmt(x - r)},${fmt(y)} A${fmt(r)},${fmt(r)} 0 1,0 ${fmt(x + r)},${fmt(y)} A${fmt(r)},${fmt(r)} 0 1,0 ${fmt(x - r)},${fmt(y)} Z`;
  }

  const left: Array<[number, number]> = [];
  const right: Array<[number, number]> = [];
  let lastTx = 1;
  let lastTy = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy);
    if (len > 1e-5) {
      lastTx = dx / len;
      lastTy = dy / len;
    }
    const nx = -lastTy;
    const ny = lastTx;
    const { x, y, r } = samples[i];
    left.push([x + nx * r, y + ny * r]);
    right.push([x - nx * r, y - ny * r]);
  }

  const start = samples[0];
  const end = samples[samples.length - 1];
  const parts: string[] = [`M${fmt(left[0][0])},${fmt(left[0][1])}`];

  for (let i = 1; i < left.length; i += 1) {
    parts.push(`L${fmt(left[i][0])},${fmt(left[i][1])}`);
  }
  // Semicircular end cap around `end`
  parts.push(`A${fmt(end.r)},${fmt(end.r)} 0 0,0 ${fmt(right[right.length - 1][0])},${fmt(right[right.length - 1][1])}`);
  for (let i = right.length - 2; i >= 0; i -= 1) {
    parts.push(`L${fmt(right[i][0])},${fmt(right[i][1])}`);
  }
  // Semicircular start cap around `start`
  parts.push(`A${fmt(start.r)},${fmt(start.r)} 0 0,0 ${fmt(left[0][0])},${fmt(left[0][1])} Z`);
  return parts.join(' ');
}

/** End-to-end helper: raw pointer points -> fitted Catmull-Rom variable-width SVG path. */
export function strokeToPath(rawPoints: readonly RawStrokePoint[]): string {
  return buildInkRibbonPath(fitSmoothCurve(rawPoints));
}
