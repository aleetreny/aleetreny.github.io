// Beverloo granular discharge physics & blown-glass bulb geometry for a
// 60 × 120 mm laboratory hourglass tuned to 60.0 s per run.
//
// Beverloo law (1961):
//   Q = C · √g · (D − k·d)^(5/2)
// Granular flow rate is independent of sand-head height (Janssen screening)
// until the final thin layer approaches the orifice scale.

export const HG_W = 60; // mm
export const HG_H = 120; // mm
export const HG_CX = HG_W / 2; // 30 mm
export const NECK_Y = HG_H / 2; // 60 mm
export const CAP_H = 10; // mm machined end-cap thickness
export const BULB_TOP_Y = CAP_H; // 10 mm
export const BULB_BOT_Y = HG_H - CAP_H; // 110 mm
export const BULB_HALF_H = NECK_Y - BULB_TOP_Y; // 50 mm
export const GLASS_WALL = 1.1; // mm borosilicate wall thickness

export const REPOSE_DEG = 34;
export const REPOSE_RAD = (REPOSE_DEG * Math.PI) / 180;
export const TAN_REPOSE = Math.tan(REPOSE_RAD); // ≈ 0.6745

export type BeverlooParams = {
  /** Gravity in mm/s² (9810 = 9.81 m/s²). */
  g: number;
  /** Dimensionless empirical discharge coefficient (assumed 0.58). */
  C: number;
  /** Dimensionless empirical empty-annulus coefficient (assumed 1.4). */
  k: number;
  /** Mean grain diameter in mm. */
  grainDiameter: number;
  /** Neck orifice diameter in mm. */
  orificeDiameter: number;
  /** Total sand volume charge in mm³ (18 000 mm³ = 18 cm³). */
  totalVolume: number;
  /** Final depletion threshold fraction where head drops below ~1.5 D. */
  tailFraction: number;
};

export const TARGET_DURATION_S = 60;

const BASE_G = 9810; // mm/s²
const BASE_C = 0.58;
const BASE_K = 1.4;
const BASE_GRAIN_D = 0.25; // mm
const BASE_VOLUME = 18_000; // mm³
const BASE_TAIL = 0.015;

// Exact orifice diameter tuned so the integrated run duration (steady phase +
// √-tapered tail) equals exactly 60.000 s.
// Steady rate r0 = Q / V_total; total time T = (1 + tailFraction) / r0.
const TARGET_Q = (BASE_VOLUME * (1 + BASE_TAIL)) / TARGET_DURATION_S;
const TUNED_ORIFICE_D =
  BASE_K * BASE_GRAIN_D + Math.pow(TARGET_Q / (BASE_C * Math.sqrt(BASE_G)), 2 / 5);

export const DEFAULT_BEVERLOO: BeverlooParams = {
  g: BASE_G,
  C: BASE_C,
  k: BASE_K,
  grainDiameter: BASE_GRAIN_D,
  orificeDiameter: TUNED_ORIFICE_D, // ≈ 2.299 mm
  totalVolume: BASE_VOLUME,
  tailFraction: BASE_TAIL,
};

/** Volumetric Beverloo discharge in mm³/s. The mass-rate law multiplies
 *  this expression by bulk density. Both coefficients depend on the grains
 *  and container, and the depletion taper is a separate modelling choice. */
export function beverlooRate(params: BeverlooParams = DEFAULT_BEVERLOO): number {
  const effectiveD = params.orificeDiameter - params.k * params.grainDiameter;
  if (effectiveD <= 0 || params.g <= 0 || params.C <= 0) return 0;
  return params.C * Math.sqrt(params.g) * Math.pow(effectiveD, 2.5);
}

/** Instantaneous fractional drain rate df/dt (positive number, s⁻¹) for remaining
 *  upper sand fraction f ∈ [0, 1]. Constant across almost the entire run (Janssen
 *  effect), with a smooth √(f / f_tail) taper over the final ~1.5%. */
export function fractionalFlowRate(fraction: number, params: BeverlooParams = DEFAULT_BEVERLOO): number {
  if (fraction <= 0) return 0;
  const r0 = beverlooRate(params) / params.totalVolume;
  if (fraction >= params.tailFraction) return r0;
  return r0 * Math.sqrt(fraction / params.tailFraction);
}

/** Exact remaining time in seconds for upper sand fraction f ∈ [0, 1]. */
export function remainingSeconds(fraction: number, params: BeverlooParams = DEFAULT_BEVERLOO): number {
  const f = Math.max(0, Math.min(1, fraction));
  const r0 = beverlooRate(params) / params.totalVolume;
  if (f <= 0) return 0;
  if (r0 <= 0) return Infinity;
  const ft = params.tailFraction;
  if (f <= ft) {
    return (2 * Math.sqrt(f * ft)) / r0;
  }
  return (f - ft + 2 * ft) / r0;
}

/** Step upper sand fraction forward by dtSec under Beverloo discharge (or
 *  briefly upward when `reverse` is true). Exact analytical substep inside
 *  the √-tail avoids Euler undershoot near f = 0. */
export function stepSandFraction(
  fraction: number,
  dtSec: number,
  params: BeverlooParams = DEFAULT_BEVERLOO,
  reverse = false,
): number {
  if (dtSec <= 0) return fraction;
  const r0 = beverlooRate(params) / params.totalVolume;
  if (r0 <= 0) return fraction;

  if (reverse) {
    // Gentle reversed flow (entropy easter egg)
    return Math.min(1, fraction + r0 * 2.2 * dtSec);
  }

  let f = Math.max(0, Math.min(1, fraction));
  if (f <= 0) return 0;

  let rem = dtSec;
  const ft = params.tailFraction;

  // Steady Beverloo region: constant df/dt = -r0
  if (f > ft) {
    const timeToTail = (f - ft) / r0;
    if (rem <= timeToTail) {
      return f - r0 * rem;
    }
    f = ft;
    rem -= timeToTail;
  }

  if (ft <= 0) return 0;

  // Analytical tail solution: √f(t) = √f0 − (r0 / (2√ft)) · t
  const root = Math.sqrt(f) - (r0 / (2 * Math.sqrt(ft))) * rem;
  return root <= 0 ? 0 : root * root;
}

// ------------------------------------------------ blown-glass bulb geometry

/** Inner bore half-width in mm at vertical coordinate y ∈ [10, 110].
 *  Symmetric about NECK_Y = 60, peaking at 18.4 mm (outer Ø 39 mm) near y = 29 / 91. */
export function innerRadiusAt(y: number): number {
  const s = Math.min(1, Math.max(0, Math.abs(y - NECK_Y) / BULB_HALF_H));
  const profile = Math.sin(Math.pow(s, 0.88) * Math.PI * 0.74);
  const neckRadius = DEFAULT_BEVERLOO.orificeDiameter / 2;
  return neckRadius + (18.4 - neckRadius) * profile;
}

/** Outer borosilicate glass radius in mm at y ∈ [10, 110]. */
export function outerRadiusAt(y: number): number {
  return innerRadiusAt(y) + GLASS_WALL;
}

/** Build a smooth closed SVG path for the inner or outer glass silhouette. */
export function glassPath(outer: boolean): string {
  const radius = outer ? outerRadiusAt : innerRadiusAt;
  const steps = 44;
  const rightPts: Array<[number, number]> = [];
  const leftPts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const y = BULB_TOP_Y + (i / steps) * (BULB_BOT_Y - BULB_TOP_Y);
    const r = radius(y);
    rightPts.push([HG_CX + r, y]);
    leftPts.push([HG_CX - r, y]);
  }
  const cmds: string[] = [`M${rightPts[0][0].toFixed(2)},${rightPts[0][1].toFixed(2)}`];
  for (let i = 1; i < rightPts.length; i += 1) {
    cmds.push(`L${rightPts[i][0].toFixed(2)},${rightPts[i][1].toFixed(2)}`);
  }
  for (let i = leftPts.length - 1; i >= 0; i -= 1) {
    cmds.push(`L${leftPts[i][0].toFixed(2)},${leftPts[i][1].toFixed(2)}`);
  }
  cmds.push('Z');
  return cmds.join(' ');
}

// Compute maximum 2D cross-section area of the sand charge in one bulb
// (fills roughly 78% of the bulb height so there is realistic headspace at 100%).
const FULL_SAND_HEIGHT = 38.5; // mm from neck/floor
const AREA_SAMPLES = 80;

function bulbCapacityArea(): number {
  let area = 0;
  const dy = FULL_SAND_HEIGHT / AREA_SAMPLES;
  for (let i = 0; i < AREA_SAMPLES; i += 1) {
    const y = NECK_Y - (i + 0.5) * dy;
    area += 2 * innerRadiusAt(y) * dy;
  }
  return area;
}

export const SAND_CAPACITY_AREA = bulbCapacityArea();

/** Lower bulb: compute apex Y of a 34° angle-of-repose sand cone clipped to the
 *  glass walls whose cross-sectional area matches `fraction * SAND_CAPACITY_AREA`. */
export function lowerHeapApexY(fraction: number): number {
  const f = Math.max(0, Math.min(1, fraction));
  if (f === 0) return BULB_BOT_Y;
  const target = f * SAND_CAPACITY_AREA;

  const areaForHeight = (hApex: number): number => {
    const yApex = BULB_BOT_Y - hApex;
    const steps = 48;
    const dy = hApex / steps;
    let a = 0;
    for (let i = 0; i < steps; i += 1) {
      const y = yApex + (i + 0.5) * dy;
      const coneR = (y - yApex) / TAN_REPOSE;
      const r = Math.min(innerRadiusAt(y), coneR);
      a += 2 * Math.max(0, r) * dy;
    }
    return a;
  };

  let lo = 0;
  let hi = BULB_HALF_H;
  for (let iter = 0; iter < 18; iter += 1) {
    const mid = 0.5 * (lo + hi);
    if (areaForHeight(mid) < target) lo = mid;
    else hi = mid;
  }
  return BULB_BOT_Y - 0.5 * (lo + hi);
}

/** Upper bulb: compute outer wall rim Y and crater slope for the draining cone
 *  with a central 34° funnel crater leading into the neck. */
export function upperCraterGeometry(fraction: number): {
  rimY: number;
  centerY: number;
  craterTan: number;
} {
  const f = Math.max(0, Math.min(1, fraction));
  if (f === 0) {
    return { rimY: NECK_Y, centerY: NECK_Y, craterTan: TAN_REPOSE };
  }
  // Crater deepens smoothly from gentle dimple at f=1 to full 34° funnel by f=0.96
  const craterMix = Math.min(1, 0.28 + (1 - f) * 18);
  const craterTan = TAN_REPOSE * craterMix;
  const target = f * SAND_CAPACITY_AREA;

  const areaForRim = (rimY: number): number => {
    const h = NECK_Y - rimY;
    if (h <= 0) return 0;
    const rimR = innerRadiusAt(rimY);
    const steps = 48;
    const dy = h / steps;
    let a = 0;
    for (let i = 0; i < steps; i += 1) {
      const y = rimY + (i + 0.5) * dy;
      const wallR = innerRadiusAt(y);
      // Crater wall sits at radius r_c(y) = rimR - (y - rimY) / craterTan
      const holeR = Math.max(0, rimR - (y - rimY) / craterTan);
      const band = Math.max(0, wallR - holeR);
      a += 2 * band * dy;
    }
    return a;
  };

  let lo = BULB_TOP_Y;
  let hi = NECK_Y;
  for (let iter = 0; iter < 18; iter += 1) {
    const mid = 0.5 * (lo + hi);
    if (areaForRim(mid) > target) lo = mid;
    else hi = mid;
  }
  const rimY = 0.5 * (lo + hi);
  const rimR = innerRadiusAt(rimY);
  const centerY = Math.min(NECK_Y, rimY + rimR * craterTan);
  return { rimY, centerY, craterTan };
}

/** Surface Y of upper draining sand at horizontal offset `absX` from centre. */
export function upperSurfaceY(absX: number, rimY: number, craterTan: number): number {
  const rimR = innerRadiusAt(rimY);
  const dxFromWall = Math.max(0, rimR - absX);
  return Math.min(NECK_Y, rimY + dxFromWall * craterTan);
}

/** Surface Y of lower 34° sand heap at horizontal offset `absX` from centre. */
export function lowerSurfaceY(absX: number, apexY: number): number {
  return Math.min(BULB_BOT_Y, apexY + absX * TAN_REPOSE);
}
