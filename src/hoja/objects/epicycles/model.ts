// Exact Complex Discrete Fourier Transform (DFT) and epicycle synthesis for
// closed 2D curves (built-in geometric shapes or visitor-drawn closed loops).
//
// Given N complex samples z_n = x_n + i y_n, computes coefficients:
//   c_k = (1/N) * sum_{n=0}^{N-1} z_n * exp(-i * 2π k n / N)
// for signed frequencies k ∈ [-floor(N/2), ceil(N/2) - 1], sorted by descending amplitude |c_k|
// so truncating to K harmonics retains the maximum Parseval energy.

export type Point2 = { x: number; y: number };

export type Harmonic = {
  /** Signed integer frequency k. */
  freq: number;
  re: number;
  im: number;
  amp: number;
  phase: number;
};

export type ShapePreset = 'square' | 'trefoil' | 'figure8';

export const SAMPLE_N = 64;

/** Resample an arbitrary closed polyline to `n` uniform arc-length samples centred at (0, 0). */
export function resampleClosed(points: readonly Point2[], n = SAMPLE_N): Point2[] {
  if (points.length < 2) return Array.from({ length: n }, () => ({ x: 0, y: 0 }));
  const closed = [...points, points[0]];
  const cum: number[] = [0];
  for (let i = 1; i < closed.length; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(closed[i].x - closed[i - 1].x, closed[i].y - closed[i - 1].y));
  }
  const totalLen = cum[cum.length - 1];
  if (totalLen < 1e-6) return Array.from({ length: n }, () => ({ x: 0, y: 0 }));

  const out: Point2[] = [];
  let seg = 0;
  for (let i = 0; i < n; i += 1) {
    const target = (i / n) * totalLen;
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg += 1;
    const span = cum[seg + 1] - cum[seg] || 1;
    const t = (target - cum[seg]) / span;
    out.push({
      x: closed[seg].x + (closed[seg + 1].x - closed[seg].x) * t,
      y: closed[seg].y + (closed[seg + 1].y - closed[seg].y) * t,
    });
  }
  return out;
}

/** Generate N uniform samples of one of the three built-in mathematical shapes. */
export function presetCurve(preset: ShapePreset, radius = 26, n = SAMPLE_N): Point2[] {
  if (preset === 'square') {
    const s = radius * 0.78;
    return resampleClosed(
      [
        { x: -s, y: -s },
        { x: s, y: -s },
        { x: s, y: s },
        { x: -s, y: s },
      ],
      n,
    );
  }
  if (preset === 'trefoil') {
    return Array.from({ length: n }, (_, i) => {
      const th = (i / n) * Math.PI * 2;
      const r = radius * (0.68 + 0.3 * Math.cos(3 * th));
      return { x: r * Math.cos(th), y: r * Math.sin(th) };
    });
  }
  // Asymmetric Lissajous figure-8 / lemniscate
  return Array.from({ length: n }, (_, i) => {
    const th = (i / n) * Math.PI * 2;
    return {
      x: radius * 0.92 * Math.sin(th),
      y: radius * 0.62 * Math.sin(2 * th) + radius * 0.2 * Math.cos(th),
    };
  });
}

/** Compute exact complex DFT sorted by descending amplitude |c_k|. */
export function computeDft(samples: readonly Point2[]): Harmonic[] {
  const n = samples.length;
  if (n === 0) return [];
  const half = Math.floor(n / 2);
  const harmonics: Harmonic[] = [];
  for (let idx = 0; idx < n; idx += 1) {
    const k = idx < n - half ? idx : idx - n;
    let re = 0;
    let im = 0;
    for (let m = 0; m < n; m += 1) {
      const angle = (-2 * Math.PI * k * m) / n;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const p = samples[m];
      re += p.x * cos - p.y * sin;
      im += p.x * sin + p.y * cos;
    }
    re /= n;
    im /= n;
    harmonics.push({
      freq: k,
      re,
      im,
      amp: Math.hypot(re, im),
      phase: Math.atan2(im, re),
    });
  }
  return harmonics.sort((a, b) => b.amp - a.amp);
}

/** Evaluate the epicycle chain for the top `count` harmonics at parameter t ∈ [0, 1). */
export function evaluateEpicycles(harmonics: readonly Harmonic[], count: number, t: number): {
  joints: Point2[];
  tip: Point2;
} {
  const k = Math.max(0, Math.min(harmonics.length, count));
  let x = 0;
  let y = 0;
  const joints: Point2[] = [{ x, y }];
  for (let i = 0; i < k; i += 1) {
    const h = harmonics[i];
    const angle = 2 * Math.PI * h.freq * t + h.phase;
    x += h.amp * Math.cos(angle);
    y += h.amp * Math.sin(angle);
    joints.push({ x, y });
  }
  return { joints, tip: { x, y } };
}

/** Fraction of total Parseval signal energy retained by the top `count` harmonics. */
export function energyCaptured(harmonics: readonly Harmonic[], count: number): number {
  let total = 0;
  let kept = 0;
  for (let i = 0; i < harmonics.length; i += 1) {
    const e = harmonics[i].amp * harmonics[i].amp;
    total += e;
    if (i < count) kept += e;
  }
  return total > 0 ? kept / total : 1;
}
