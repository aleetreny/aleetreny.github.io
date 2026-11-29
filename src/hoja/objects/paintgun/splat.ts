// Deterministic, physically plausible ink splat geometry in millimetres.
//
// Exported so both the paint gun lab and the full table shell render identical
// splats from `(seed, r)`:
//   1. An impact core with low-order surface-tension lobes, impact-direction
//      elongation, and Rayleigh–Taylor splash ligaments.
//   2. Detached satellite droplets ejected along the ligaments and forward
//      spray sector, tapering in radius with distance.

import { mulberry32 } from '../../../lib/world/rng';

export type SplatSatellite = {
  x: number;
  y: number;
  r: number;
  angle: number;
  /** Elongation along radial travel (1 = circular, >1 = teardrop). */
  stretch: number;
};

export type SplatGeometry = {
  angle: number;
  core: Array<[number, number]>;
  satellites: SplatSatellite[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Shortest signed angular distance on the circle, in [-π, π]. */
function wrapAngle(a: number): number {
  let d = (a + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  return d - Math.PI;
}

/** Compute the exact deterministic splat geometry around (0, 0) for radius `r` mm. */
function makeSplat(seed: number, r: number): Omit<SplatGeometry, 'bounds'> {
  if (!Number.isFinite(r) || r <= 0) {
    return {
      angle: 0,
      core: [],
      satellites: [],
    };
  }

  const normalizedSeed = (Math.floor(seed) >>> 0) || 1;
  const rand = mulberry32(normalizedSeed);

  const angle = rand() * Math.PI * 2;
  const stretch = 1.08 + rand() * 0.24;
  const lobeCount = 2 + Math.floor(rand() * 3); // 2..4 harmonic lobes
  const lobePhase = rand() * Math.PI * 2;
  const lobeAmp = 0.09 + rand() * 0.1;

  // 4..7 splash ligaments concentrated slightly toward impact direction.
  const ligamentCount = 4 + Math.floor(rand() * 4);
  const ligaments: Array<{ theta: number; amp: number; width: number }> = [];
  for (let i = 0; i < ligamentCount; i += 1) {
    const spread = i < 3
      ? angle + (rand() - 0.5) * 2.1
      : (i / ligamentCount) * Math.PI * 2 + (rand() - 0.5) * 0.7;
    ligaments.push({
      theta: spread,
      amp: 0.22 + rand() * 0.42,
      width: 0.1 + rand() * 0.09,
    });
  }

  const samples = 36;
  const core: Array<[number, number]> = [];
  for (let i = 0; i < samples; i += 1) {
    const theta = (i / samples) * Math.PI * 2;
    const harmonic = Math.sin(theta * lobeCount + lobePhase) * lobeAmp;
    const fine = (rand() - 0.5) * 0.08;

    let finger = 0;
    for (const lig of ligaments) {
      const d = wrapAngle(theta - lig.theta);
      finger += lig.amp * Math.exp(-(d * d) / (2 * lig.width * lig.width));
    }
    // Cap superposed fingers so core never exceeds plausible impact bounds.
    finger = Math.min(0.68, finger);

    const local = theta - angle;
    const dirScale = Math.hypot(Math.cos(local) * stretch, Math.sin(local) * 0.94);
    const radius = r * (0.82 + harmonic + fine + finger) * dirScale;
    const x = round2(Math.cos(theta) * radius);
    const y = round2(Math.sin(theta) * radius);
    core.push([x, y]);
  }

  // Detached satellite droplets: primary drops off ligament tips + fine forward mist.
  const satRand = mulberry32((normalizedSeed ^ 0x9e3779b9) >>> 0);
  const satellites: SplatSatellite[] = [];

  for (const lig of ligaments) {
    if (satRand() > 0.78) continue;
    const dNorm = 1.28 + satRand() * 0.72; // 1.28r .. 2.0r
    const theta = lig.theta + (satRand() - 0.5) * 0.14;
    const dist = r * dNorm;
    const dropR = round2(r * Math.max(0.055, (0.24 - (dNorm - 1.2) * 0.12) * (0.75 + satRand() * 0.45)));
    const x = round2(Math.cos(theta) * dist);
    const y = round2(Math.sin(theta) * dist);
    const dropStretch = round2(1.12 + satRand() * 0.42);
    satellites.push({ x, y, r: dropR, angle: theta, stretch: dropStretch });
  }

  const mistCount = 5 + Math.floor(satRand() * 6); // 5..10 fine satellites
  for (let i = 0; i < mistCount; i += 1) {
    // Power-law distance bias: denser near impact crown, sparser far out, bounded <= 2.55r.
    const u = satRand();
    const dNorm = 1.18 + u * u * 1.32;
    const theta = angle + (satRand() - 0.5) * 2.8;
    const dist = r * dNorm;
    // Radius decays with distance from core.
    const dropR = round2(r * (0.04 + (1 - u) * 0.1 * (0.6 + satRand() * 0.6)));
    const x = round2(Math.cos(theta) * dist);
    const y = round2(Math.sin(theta) * dist);
    const dropStretch = round2(1.0 + (1 - u) * 0.25);
    satellites.push({ x, y, r: dropR, angle: theta, stretch: dropStretch });
  }

  return { angle, core, satellites };
}

export function splatGeometry(seed: number, r: number): SplatGeometry {
  const { angle, core, satellites } = makeSplat(seed, r);
  // A cubic Bézier lies inside the convex hull of its control points. Use
  // the emitted coordinates, including the rounded control points, as bounds.
  const points = buildPath(core, satellites).match(/-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?/g) ?? [];
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  for (const point of points) {
    const [x, y] = point.split(',').map(Number);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { angle, core, satellites, bounds: { minX, maxX, minY, maxY } };
}

/** Closed Catmull-Rom spline converted to exact cubic Béziers. */
function closedCatmullRom(points: Array<[number, number]>): string {
  const n = points.length;
  if (n < 3) return '';
  const at = (i: number) => points[((i % n) + n) % n];
  let d = `M${round2(points[0][0])},${round2(points[0][1])}`;
  for (let i = 0; i < n; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${round2(c1x)},${round2(c1y)} ${round2(c2x)},${round2(c2y)} ${round2(p2[0])},${round2(p2[1])}`;
  }
  return `${d}Z`;
}

/** Smooth teardrop / elliptical satellite droplet aligned with radial flight. */
function dropletSubpath(sat: SplatSatellite): string {
  const { x, y, r, angle, stretch } = sat;
  if (r <= 0.01) return '';
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const px = -uy;
  const py = ux;

  // Slightly blunter leading head, slightly tapered trailing tail.
  const head = r * stretch;
  const tail = r * (0.88 + (stretch - 1) * 0.6);
  const side = r * 0.92;
  const k = 0.55228;

  const topX = x + ux * head;
  const topY = y + uy * head;
  const rightX = x + px * side;
  const rightY = y + py * side;
  const botX = x - ux * tail;
  const botY = y - uy * tail;
  const leftX = x - px * side;
  const leftY = y - py * side;

  return (
    `M${round2(topX)},${round2(topY)}`
    + `C${round2(topX + px * side * k)},${round2(topY + py * side * k)} `
    + `${round2(rightX + ux * head * k)},${round2(rightY + uy * head * k)} `
    + `${round2(rightX)},${round2(rightY)}`
    + `C${round2(rightX - ux * tail * k)},${round2(rightY - uy * tail * k)} `
    + `${round2(botX + px * side * k * 0.72)},${round2(botY + py * side * k * 0.72)} `
    + `${round2(botX)},${round2(botY)}`
    + `C${round2(botX - px * side * k * 0.72)},${round2(botY - py * side * k * 0.72)} `
    + `${round2(leftX - ux * tail * k)},${round2(leftY - uy * tail * k)} `
    + `${round2(leftX)},${round2(leftY)}`
    + `C${round2(leftX + ux * head * k)},${round2(leftY + uy * head * k)} `
    + `${round2(topX - px * side * k)},${round2(topY - py * side * k)} `
    + `${round2(topX)},${round2(topY)}Z`
  );
}

/**
 * Pure seeded SVG path for an ink splat centred at (0, 0) with characteristic
 * core radius `r` (in millimetres). Suitable for direct use in `<path d=... />`
 * or `new Path2D(splatPath(seed, r))`.
 */
export function splatPath(seed: number, r: number): string {
  const { core, satellites } = makeSplat(seed, r);
  return buildPath(core, satellites);
}

function buildPath(core: Array<[number, number]>, satellites: SplatSatellite[]): string {
  return closedCatmullRom(core) + satellites.map(dropletSubpath).join('');
}
