// Biomechanical tendon-pulley finger kinematics for a true-size (105 × 150 mm)
// human hand skeleton specimen.
//
// Human fingers contain zero intrinsic muscles along the phalanges: flexor
// digitorum profundus / superficialis tendons run from the forearm through the
// carpal tunnel and annular A1–A4 pulleys. Flexion couples MCP, PIP and DIP
// joints (DIP ≈ 0.67 · PIP) and retracts the tendon by Landsmeer's moment-arm
// excursion ΔL = Σ r_i · θ_i.

export const HAND_W = 105;
export const HAND_H = 150;

export type FingerId = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
export type GestureId = 'open' | 'pinch' | 'fist' | 'peace';

export type FingerSpec = {
  id: FingerId;
  es: string;
  en: string;
  /** Carpal base of metacarpal (mm) */
  carpal: readonly [number, number];
  /** MCP knuckle joint (mm) */
  mcp: readonly [number, number];
  /** Unit axis angle from MCP toward fingertip (radians, -π/2 is straight up) */
  angleRad: number;
  /** Phalanx lengths in mm: [proximal, middle, distal] (thumb has middle=0) */
  phalanges: readonly [number, number, number];
  /** Bone half-widths in mm */
  widths: readonly [number, number, number];
  /** Flexor moment arms (mm) for Landsmeer tendon excursion */
  momentArms: readonly [number, number, number];
  /** Carpal tunnel exit coordinate for tendon routing (mm) */
  tunnelX: number;
  /** True if innervated by the median nerve (for UV innervation map) */
  medianNerve: 'full' | 'radial-half' | 'none';
};

export const FINGERS: readonly FingerSpec[] = [
  {
    id: 'thumb',
    es: 'Pulgar',
    en: 'Thumb',
    carpal: [36, 98],
    mcp: [23, 76],
    angleRad: -2.28,
    phalanges: [19, 0, 14],
    widths: [3.2, 0, 2.5],
    momentArms: [6.2, 0, 4.1],
    tunnelX: 46.5,
    medianNerve: 'full',
  },
  {
    id: 'index',
    es: 'Índice',
    en: 'Index',
    carpal: [43, 94],
    mcp: [35.5, 56],
    angleRad: -1.71,
    phalanges: [21, 13.5, 10.5],
    widths: [2.75, 2.35, 1.95],
    momentArms: [6.8, 4.6, 2.9],
    tunnelX: 49.5,
    medianNerve: 'full',
  },
  {
    id: 'middle',
    es: 'Corazón',
    en: 'Middle',
    carpal: [52, 93],
    mcp: [51.5, 51.5],
    angleRad: -1.57,
    phalanges: [23.5, 15, 11],
    widths: [2.85, 2.45, 2.0],
    momentArms: [7.2, 4.9, 3.1],
    tunnelX: 52.5,
    medianNerve: 'full',
  },
  {
    id: 'ring',
    es: 'Anular',
    en: 'Ring',
    carpal: [60.5, 94],
    mcp: [67, 55.5],
    angleRad: -1.43,
    phalanges: [21.5, 13.8, 10.5],
    widths: [2.7, 2.3, 1.9],
    momentArms: [6.7, 4.5, 2.8],
    tunnelX: 55.5,
    medianNerve: 'radial-half',
  },
  {
    id: 'pinky',
    es: 'Meñique',
    en: 'Pinky',
    carpal: [68, 96],
    mcp: [81, 63.5],
    angleRad: -1.26,
    phalanges: [17, 10.8, 9],
    widths: [2.3, 1.95, 1.65],
    momentArms: [5.4, 3.8, 2.4],
    tunnelX: 58.5,
    medianNerve: 'none',
  },
];

export const GESTURES: Record<GestureId, readonly [number, number, number, number, number]> = {
  open: [0, 0, 0, 0, 0],
  pinch: [0.82, 0.72, 0.14, 0.18, 0.24],
  fist: [0.86, 0.96, 0.98, 0.96, 0.94],
  peace: [0.76, 0.04, 0.04, 0.94, 0.92],
};

export type JointSegment = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Out-of-plane elevation above palm (mm) — drives depth shading */
  z0: number;
  z1: number;
  width: number;
};

export type FingerKinematics = {
  /** Joint angles in radians [MCP, PIP, DIP] */
  anglesRad: readonly [number, number, number];
  /** Flexor tendon retraction at the wrist in mm (Landsmeer relation) */
  excursionMm: number;
  /** Top-down orthographic foreshortened bone segments */
  segments: JointSegment[];
  tip: { x: number; y: number; z: number };
};

/** Compute top-down orthographic projection of a curling finger (flex ∈ [0, 1]). */
export function solveFinger(spec: FingerSpec, rawFlex: number): FingerKinematics {
  const f = Math.max(0, Math.min(1, rawFlex));
  const isThumb = spec.id === 'thumb';

  // Biomechanical flexion angles (radians)
  const theta1 = f * (isThumb ? 1.08 : 1.38); // MCP (or thumb CMC+MCP opposition)
  const theta2 = isThumb ? 0 : f * 1.62; // PIP
  const theta3 = isThumb ? f * 1.18 : theta2 * 0.67; // DIP coupled ~0.67 * PIP

  // Landsmeer tendon excursion ΔL = Σ r_i * θ_i
  const excursionMm =
    spec.momentArms[0] * theta1 + spec.momentArms[1] * theta2 + spec.momentArms[2] * theta3;

  // Thumb swings inward across the palm as it opposes; other fingers curl along their ray
  const swingAngle = isThumb ? spec.angleRad + f * 1.02 : spec.angleRad;
  const ux = Math.cos(swingAngle);
  const uy = Math.sin(swingAngle);

  // Cumulative elevation angle φ out of the palm plane (starts at 0 flat on table, curls up & back toward palm)
  const lengths = spec.phalanges;
  const widths = spec.widths;
  const jointAngles = [theta1, theta2, theta3];

  const segments: JointSegment[] = [];
  let x = spec.mcp[0];
  let y = spec.mcp[1];
  let z = 0;
  let pitch = 0;

  for (let i = 0; i < 3; i += 1) {
    const len = lengths[i];
    if (len <= 0) continue;
    pitch += jointAngles[i];
    const proj = len * Math.cos(pitch);
    const dz = len * Math.sin(pitch);
    const nx = x + ux * proj;
    const ny = y + uy * proj;
    const nz = z + dz;
    segments.push({ x0: x, y0: y, x1: nx, y1: ny, z0: z, z1: nz, width: widths[i] });
    x = nx;
    y = ny;
    z = nz;
  }

  return {
    anglesRad: [theta1, theta2, theta3],
    excursionMm,
    segments,
    tip: { x, y, z },
  };
}

/** Total combined tendon excursion across all five fingers (mm). */
export function totalExcursionMm(flexes: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < FINGERS.length; i += 1) {
    sum += solveFinger(FINGERS[i], flexes[i] ?? 0).excursionMm;
  }
  return sum;
}
