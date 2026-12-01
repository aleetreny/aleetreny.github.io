// Exact 2D optical prism raytracer using Cauchy dispersion and Snell's law,
// including total internal reflection (TIR) and analytical minimum deviation.

export type GlassId = 'bk7' | 'sf11' | 'diamond';

export type GlassSpec = {
  id: GlassId;
  code: string;
  labelEs: string;
  labelEn: string;
  /** Cauchy A (dimensionless) and B (µm²): n(λ) = A + B / λ² */
  a: number;
  b: number;
};

export const GLASSES: Record<GlassId, GlassSpec> = {
  bk7: { id: 'bk7', code: 'BK7', labelEs: 'Crown BK7', labelEn: 'BK7 Crown', a: 1.5046, b: 0.0042 },
  sf11: { id: 'sf11', code: 'SF11', labelEs: 'Flint SF11', labelEn: 'SF11 Flint', a: 1.7385, b: 0.0159 },
  diamond: { id: 'diamond', code: 'C·Dia', labelEs: 'Diamante', labelEn: 'Diamond', a: 2.378, b: 0.0138 },
};

export type SpectralLine = {
  /** Wavelength in nm. */
  nm: number;
  /** Fraunhofer symbol. */
  symbol: string;
  /** Hidden in daylight, fluoresces in UV mode. */
  uvOnly?: boolean;
};

export const SPECTRAL_LINES: readonly SpectralLine[] = [
  { nm: 656, symbol: 'C' },
  { nm: 589, symbol: 'D' },
  { nm: 527, symbol: 'E' },
  { nm: 486, symbol: 'F' },
  { nm: 434, symbol: 'G' },
  { nm: 405, symbol: 'h' },
  { nm: 365, symbol: 'UV', uvOnly: true },
];

export type Vec = { x: number; y: number };

export type TracedRay = {
  line: SpectralLine;
  n: number;
  points: Vec[];
  /** Exit beam direction vector (unit) if it leaves the prism cleanly. */
  exitDir: Vec;
  /** Deflection angle in degrees relative to incoming +x horizontal ray (positive downward). */
  deviationDeg: number;
  /** True if the ray underwent at least one total internal reflection inside the prism. */
  tir: boolean;
};

/** Cauchy refractive index for wavelength `nm` in nanometres. */
export function refractiveIndex(glass: GlassSpec, nm: number): number {
  const um = nm / 1000;
  return glass.a + glass.b / (um * um);
}

/** Equilateral 60° prism vertices centred at (cx, cy) with circumradius R, rotated by `rotDeg`. */
export function prismVertices(cx: number, cy: number, circumR: number, rotDeg: number): [Vec, Vec, Vec] {
  const base = ((rotDeg - 90) * Math.PI) / 180;
  return [0, 1, 2].map((k) => {
    const a = base + (k * 2 * Math.PI) / 3;
    return { x: cx + circumR * Math.cos(a), y: cy + circumR * Math.sin(a) };
  }) as [Vec, Vec, Vec];
}

function dot(a: Vec, b: Vec) { return a.x * b.x + a.y * b.y; }
function sub(a: Vec, b: Vec): Vec { return { x: a.x - b.x, y: a.y - b.y }; }
function add(a: Vec, b: Vec): Vec { return { x: a.x + b.x, y: a.y + b.y }; }
function scale(v: Vec, k: number): Vec { return { x: v.x * k, y: v.y * k }; }
function norm(v: Vec): Vec {
  const m = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / m, y: v.y / m };
}

/** Ray-segment intersection: P(t) = orig + t * dir, t > eps, segment A->B with u in [0,1]. */
function hitSegment(orig: Vec, dir: Vec, a: Vec, b: Vec): { t: number; point: Vec; normal: Vec } | null {
  const e = sub(b, a);
  const denom = dir.x * e.y - dir.y * e.x;
  if (Math.abs(denom) < 1e-9) return null;
  const ap = sub(a, orig);
  const t = (ap.x * e.y - ap.y * e.x) / denom;
  const u = (ap.x * dir.y - ap.y * dir.x) / denom;
  if (t <= 1e-4 || u < -1e-6 || u > 1 + 1e-6) return null;
  // Outward-facing candidate normal, then orient opposing `dir`
  let n = norm({ x: e.y, y: -e.x });
  if (dot(n, dir) > 0) n = scale(n, -1);
  return { t, point: add(orig, scale(dir, t)), normal: n };
}

/** Snell's law refraction; returns null on total internal reflection. */
function refract(dir: Vec, normal: Vec, eta: number): Vec | null {
  const cosI = -dot(normal, dir);
  const sinT2 = eta * eta * (1 - cosI * cosI);
  if (sinT2 > 1) return null;
  const cosT = Math.sqrt(Math.max(0, 1 - sinT2));
  return norm(add(scale(dir, eta), scale(normal, eta * cosI - cosT)));
}

function reflect(dir: Vec, normal: Vec): Vec {
  const d = dot(dir, normal);
  return norm(sub(dir, scale(normal, 2 * d)));
}

/** Analytical minimum deviation prism rotation angle (in degrees) for horizontal +x beam hitting upper-left face. */
export function minDeviationRotationDeg(glass: GlassSpec, nm = 589): number {
  const n = refractiveIndex(glass, nm);
  const apexRad = Math.PI / 3; // 60°
  const sinI = Math.min(0.999, n * Math.sin(apexRad / 2));
  const iRad = Math.asin(sinI);
  // At rotDeg = 0, upper-left face has outward normal at -150° (30° above -x),
  // so a horizontal +x beam hits it at incidence i = 30°.
  // Rotating the prism by rotDeg increases incidence on that face by rotDeg (or decreases depending on sign).
  // Exact face normal for edge v2->v0 at rotDeg=0: v0=(0,-R), v2=(-R√3/2, R/2), edge=(+R√3/2, -3R/2),
  // outward normal=(-√3/2, -1/2) = angle -150°. Dot with (-1,0) is cos(30°) => incidence = 30° + rotDeg.
  return (iRad * 180) / Math.PI - 30;
}

/** Analytical minimum deviation angle δ_min in degrees for a 60° apex prism. */
export function theoreticalMinDeviationDeg(glass: GlassSpec, nm = 589): number {
  const n = refractiveIndex(glass, nm);
  const apex = Math.PI / 3;
  const sinHalf = Math.min(0.999, n * Math.sin(apex / 2));
  return ((2 * Math.asin(sinHalf) - apex) * 180) / Math.PI;
}

/** Trace a horizontal white-light beam entering from `beamStart` through a rotated 60° prism. */
export function traceSpectrum(
  cx: number,
  cy: number,
  circumR: number,
  rotDeg: number,
  glass: GlassSpec,
  beamStart: Vec,
  exitRadius: number,
): TracedRay[] {
  const verts = prismVertices(cx, cy, circumR, rotDeg);
  const edges: Array<[Vec, Vec]> = [
    [verts[0], verts[1]],
    [verts[1], verts[2]],
    [verts[2], verts[0]],
  ];
  const inDir: Vec = { x: 1, y: 0 };

  return SPECTRAL_LINES.map((line) => {
    const n = refractiveIndex(glass, line.nm);
    const points: Vec[] = [beamStart];

    // Find entry hit on prism
    let firstHit: { t: number; point: Vec; normal: Vec } | null = null;
    for (const [a, b] of edges) {
      const h = hitSegment(beamStart, inDir, a, b);
      if (h && (!firstHit || h.t < firstHit.t)) firstHit = h;
    }

    if (!firstHit) {
      // Beam missed prism: passes straight to exit boundary
      const end = { x: cx + exitRadius, y: beamStart.y };
      points.push(end);
      return { line, n, points, exitDir: inDir, deviationDeg: 0, tir: false };
    }

    points.push(firstHit.point);
    let curOrigin = firstHit.point;
    let curDir = refract(inDir, firstHit.normal, 1 / n) ?? inDir;
    let tir = false;

    // Propagate inside prism (up to 4 internal reflections) until refracting out
    for (let bounce = 0; bounce < 5; bounce++) {
      let exitHit: { t: number; point: Vec; normal: Vec } | null = null;
      for (const [a, b] of edges) {
        const h = hitSegment(curOrigin, curDir, a, b);
        if (h && (!exitHit || h.t < exitHit.t)) exitHit = h;
      }
      if (!exitHit) break;
      points.push(exitHit.point);
      const refracted = refract(curDir, exitHit.normal, n);
      if (refracted) {
        curOrigin = exitHit.point;
        curDir = refracted;
        break;
      }
      // Total internal reflection
      tir = true;
      curOrigin = exitHit.point;
      curDir = reflect(curDir, exitHit.normal);
    }

    // Extend exit ray until it hits the circular goniometer scale ring of radius `exitRadius`
    const rel = sub(curOrigin, { x: cx, y: cy });
    const bCoef = 2 * dot(rel, curDir);
    const cCoef = dot(rel, rel) - exitRadius * exitRadius;
    const disc = bCoef * bCoef - 4 * cCoef;
    const tExit = disc >= 0 ? (-bCoef + Math.sqrt(disc)) * 0.5 : 44;
    const clampedT = Math.max(8, Math.min(72, tExit));
    points.push(add(curOrigin, scale(curDir, clampedT)));

    const deviationDeg = (Math.atan2(curDir.y, curDir.x) * 180) / Math.PI;
    return { line, n, points, exitDir: curDir, deviationDeg, tir };
  });
}
