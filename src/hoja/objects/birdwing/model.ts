// Aerodynamic lift, induced drag, critical stall, and leading-edge alula slot
// reattachment model for a true-size (148 × 86 mm) Málaga Common Swift
// (*Apus apus*) wing specimen.

export const WING_W = 148;
export const WING_H = 86;

export const MIN_ALPHA_DEG = -4;
export const MAX_ALPHA_DEG = 26;
export const DEFAULT_ALPHA_DEG = 8;

/** High aspect ratio of a Common Swift (*Apus apus*) scimitar wing. */
export const ASPECT_RATIO = 9.4;
const OSWALD_E = 0.84;
const CD0 = 0.022;
const ZERO_LIFT_ALPHA_DEG = -3.2; // cambered avian airfoil produces lift even at 0°

export type AeroState = {
  alphaDeg: number;
  alulaOpen: boolean;
  /** Critical stall angle (degrees): ~15° closed, ~23.5° with alula slot open */
  stallDeg: number;
  /** Lift coefficient C_L */
  cl: number;
  /** Drag coefficient C_D */
  cd: number;
  /** Glide / lift-to-drag ratio L/D */
  ld: number;
  /** Flow separation fraction 0 (cleanly attached) .. 1 (fully stalled wake) */
  separation: number;
  stalled: boolean;
};

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/** Evaluate cambered avian airfoil aerodynamics with optional alula slot. */
export function evaluateWingAero(rawAlphaDeg: number, alulaOpen: boolean): AeroState {
  const alphaDeg = Math.max(MIN_ALPHA_DEG, Math.min(MAX_ALPHA_DEG, rawAlphaDeg));
  const stallDeg = alulaOpen ? 23.5 : 15.0;

  // Thin-airfoil attached lift slope corrected for finite aspect ratio:
  // a = 2π / (1 + 2 / (e · AR))
  const alphaRad = ((alphaDeg - ZERO_LIFT_ALPHA_DEG) * Math.PI) / 180;
  const slope = (2 * Math.PI) / (1 + 2 / (OSWALD_E * ASPECT_RATIO));
  const clAttached = slope * alphaRad * (alulaOpen ? 1.04 : 1.0);

  // Smooth onset of trailing-edge separation past critical angle of attack
  const overStall = alphaDeg - stallDeg;
  const separation = overStall <= -2.5 ? 0 : sigmoid(overStall * 0.92);

  // Post-stall flat-plate bluff lift drops sharply while pressure drag surges
  const clSeparated = 0.72 * Math.sin((2 * Math.max(0, alphaDeg) * Math.PI) / 180);
  const cl = clAttached * (1 - separation) + clSeparated * separation;

  // Profile + induced drag + alula slot tiny parasitic penalty + separation pressure drag
  const alulaDrag = alulaOpen ? 0.008 : 0;
  const induced = (cl * cl) / (Math.PI * OSWALD_E * ASPECT_RATIO);
  const stallDrag = separation * (0.28 + 0.018 * Math.max(0, alphaDeg - 10));
  const cd = Math.max(0.018, CD0 + alulaDrag + induced + stallDrag);
  const ld = cl / cd;

  return {
    alphaDeg,
    alulaOpen,
    stallDeg,
    cl,
    cd,
    ld,
    separation,
    stalled: separation > 0.45,
  };
}
